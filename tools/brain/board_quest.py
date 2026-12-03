"""The status board's main quest facts (#501, #506): the map the owner labelled `milestone:current`, its steps
(sub-issues, the issues blocking them, its "Not yet specified" pieces), worked out into paths and barriers, each
step's state, "What to do" and "How you got here", and the objective when no session leads.

Snapshot fact: `quest`, a Quest or None (board_snapshot.py; samples board_samples.QUEST, FOUR_PATHS, NO_MILESTONE).
Its part of the tracker's one GraphQL call goes in graphql() (statusboard.tracker_query), read back from the answer
in gather (ctx.tracker).
"""
import json
import re

import board_agents
import board_now
import board_snapshot as bs
from board_words import purpose, section_of

# what the main quest says when no map is labelled `milestone:current` (only the owner sets it: rules.md "Only the owner
# sets the Milestone"; commands in backticks, board_words.say)
NO_MILESTONE_SAY = ('No milestone is set. Only you set one: say in any session `make map #<n> the current milestone` '
                    '(it labels that map `milestone:current`).')
OWNER_LABELS = {'wayfinder:grilling', 'ready-for-human', 'needs-info'}  # a step the owner starts in a session
AGENT_LABELS = {'ready-for-agent'}  # a step an agent does


def _order(key):
    """Tickets by number, then pieces (not a ticket yet) by name."""
    return (isinstance(key, str), key)


def _acyclic(links):
    """The links, less any that would close a loop (a loop in the tracker must not hang the board)."""
    held_by = {}

    def reaches(a, b):
        seen, todo = set(), [a]
        while todo:
            x = todo.pop()
            if x == b:
                return True
            if x not in seen:
                seen.add(x)
                todo += [h for h, held in kept if held == x]
        return False
    kept = []
    for h, held in sorted(set(links), key=lambda link: (_order(link[0]), _order(link[1]))):
        if h != held and not reaches(h, held):  # would held then (transitively) hold h?
            kept.append((h, held))
    for h, held in kept:
        held_by.setdefault(held, []).append(h)
    return kept, held_by


def _keys(items):
    """Every step key of a path's items, barriers opened, in order."""
    for it in items:
        if it['kind'] == 'barrier':
            yield from _keys(it['items'])
        else:
            yield it['key']


def _no_empty(items):
    """The items less any barrier left holding nothing (a step moved out of it, owner-2)."""
    out = []
    for it in items:
        if it['kind'] == 'barrier':
            it = dict(it, items=_no_empty(it['items']))
            if not it['items']:
                continue
        out.append(it)
    return out


def _where(items, key):
    """The list holding a step's item, and its index there."""
    for i, it in enumerate(items):
        if it['kind'] == 'step' and it['key'] == key:
            return items, i
        if it['kind'] == 'barrier':
            got = _where(it['items'], key)
            if got:
                return got
    return None


def paths(steps, links, done=(), first=None):
    """The paths from blocking links alone: `steps` the keys (ticket numbers, or a piece's name), `links` (holder,
    held) pairs, `done` the keys that are done, `first` the objective's key (its path comes first). Steps linked
    together are a path, except that a step waiting on two or more paths of two steps or more joins none of them to
    the others: it sits on one path, behind its barrier (below). A path is a list of items: {'kind': 'step', 'key'}
    or {'kind': 'barrier', 'holder', 'lifted', 'items'}. Inside a path: done steps, then steps nothing in it holds, then a barrier for each step that holds
    another, with the steps behind it, nested. A step held by several sits behind an open holder's barrier (the
    deepest, then the highest), so a step never shows behind a lifted barrier while something open holds it."""
    done = set(done)
    keys = set(steps) | {k for link in links for k in link}
    links, held_by = _acyclic(links)

    depth = {}

    def deep(k):
        if k not in depth:
            depth[k] = 1 + max((deep(h) for h in held_by.get(k, [])), default=-1)
        return depth[k]

    parent = {}
    for k, holders in held_by.items():
        parent[k] = max(holders, key=lambda h: (h not in done, deep(h), _order(h)))

    def container(members):
        members = sorted(members, key=lambda k: (k not in done, _order(k)))
        items = [{'kind': 'step', 'key': k} for k in members]
        for k in members:
            behind = [m for m, p in parent.items() if p == k]
            if not behind:
                continue
            inner = container(behind)
            if k in done:
                items.append({'kind': 'barrier', 'holder': k, 'lifted': True, 'items': inner})
                continue
            # a closed barrier sits above the first step it still holds: the done ones it held stay above it, with
            # what they hold; one that holds nothing open is not drawn (owner-2)
            above = [it for it in inner if it['kind'] == 'step' and it['key'] in done]
            ks = {it['key'] for it in above}
            above += [it for it in inner if it['kind'] == 'barrier' and it['holder'] in ks]
            rest = [it for it in inner if it not in above]
            items += above
            if any(key not in done for key in _keys(rest)):
                items.append({'kind': 'barrier', 'holder': k, 'lifted': False, 'items': rest})
            else:
                items += rest
        return items

    def after_its_holders(items):
        """A step whose holders on its path are all done comes after every one of them (owner-2): moved, with its own
        barrier, to just after the last of them drawn."""
        for k in list(_keys(items)):
            hs = [h for h in held_by.get(k, []) if h in set(_keys(items))]
            if len(hs) < 2 or any(h not in done for h in hs):
                continue
            order = list(_keys(items))
            last = max(hs, key=order.index)
            if order.index(k) > order.index(last):
                continue
            home, at = _where(items, k)
            moved = [home.pop(at)]
            if at < len(home) and home[at]['kind'] == 'barrier' and home[at]['holder'] == k:
                moved.append(home.pop(at))
            there, i = _where(items, last)
            there[i + 1:i + 1] = moved
        return _no_empty(items)

    # the paths, grown holders first: a step joins its holders' paths, unless it waits on two or more paths that are
    # chains already (two steps or more): then it sits on its barrier's holder's path alone and merges nothing (#501,
    # story 19: no step "where the paths meet")
    group = {k: k for k in keys}

    def root(k):
        while group[k] != k:
            group[k] = group[group[k]]
            k = group[k]
        return k
    size = {k: 1 for k in keys}
    for k in sorted(keys, key=lambda k: (deep(k), _order(k))):
        roots = {root(h) for h in held_by.get(k, [])}
        if sum(size[r] > 1 for r in roots) > 1:
            roots = {root(parent[k])}
        for r in roots:
            a, b = root(k), r
            if a != b:
                group[a] = b
                size[b] += size[a]
    sets = {}
    for k in keys:
        sets.setdefault(root(k), set()).add(k)
    ordered = sorted(sets.values(), key=lambda ks: (first not in ks, min(_order(k) for k in ks)))
    return [after_its_holders(container([k for k in ks if k not in parent])) for ks in ordered]


def clean(title):
    """A title without its "(spec #n)" or "(map #n)" part (a step never seems held back by itself)."""
    return ' '.join(re.sub(r'\s*\((?:spec|map) #\d+\)', '', title or '', flags=re.I).split())


def milestone_name(title):
    """The milestone's name only: the map's title less "Map:", "the Road to" (the Road is the work, the Milestone
    its destination: GLOSSARY) and any part in brackets at its end, its first letter a capital."""
    name = re.sub(r'\s*\([^()]*\)\s*$', '', re.sub(r'^\s*map:\s*', '', clean(title), flags=re.I)).strip()
    name = re.sub(r'^the road to\s+', '', name, flags=re.I)
    return name[:1].upper() + name[1:]


def pieces(body):
    """The map body's "Not yet specified" pieces: [{'title', 'waits': [n], 'line'}], each waiting on the tickets its
    "(waits on #n)" names, `line` its words after the name (the one line the page shows, #512)."""
    out = []
    for item in re.split(r'^[-*]\s+', section_of(body, 'Not yet specified'), flags=re.M)[1:]:
        text = ' '.join(item.split())
        bold = re.match(r'\*\*(.+?)\*\*', text)
        title = (bold.group(1) if bold else re.split(r'(?<=[.:])\s', text)[0]).strip().rstrip(':.').strip()
        waits = [int(n) for w in re.findall(r'\(waits on ([^)]*)\)', text, re.I) for n in re.findall(r'#(\d+)', w)]
        rest = text[bold.end():] if bold else text[len(title):]
        line = ' '.join(re.sub(r'\(waits on [^)]*\)', '', rest, flags=re.I).lstrip(' :.').split())
        if title:
            out.append({'title': title, 'waits': waits, 'line': line[:1].upper() + line[1:]})
    return out


def piece_numbers(maps):
    """The tickets the current map's pieces wait on (some may be on no path: fetched apart, gather)."""
    return sorted({n for m in maps[:1] for p in pieces(m.get('body')) for n in p['waits']})


def _what_to_do(node):
    """A step's own "What to do": its body's `## What to do`, else from its labels."""
    own = ' '.join(re.sub(r'^\s*([-*]|\d+\.)\s+', '', ln) for ln in section_of(node.get('body'), 'What to do').splitlines()
                   if ln.strip())
    if own:
        return ' '.join(own.split())
    labels = {x['name'] for x in (node.get('labels') or {}).get('nodes', [])}
    if labels & AGENT_LABELS:
        return 'An agent does it.'
    return f"Type in a new session: `/kf #{node['number']}`" + (' (a grilling)' if 'wayfinder:grilling' in labels else '')


def after(numbers):
    """"after #1, #2 and #3": finished prerequisites by number only (the tooltip stays short, review-all-1)."""
    refs = [f'#{n}' for n in sorted(numbers)]
    return 'after ' + (', '.join(refs[:-1]) + ' and ' + refs[-1] if len(refs) > 1 else refs[0])


def read_quest(maps, extra=None, now=None, agents=()):
    """The Quest from the tracker's answer: `maps` the open issues labelled `milestone:current` (the lowest number is
    the milestone), `extra` {n: issue} the tickets its pieces wait on that are on no path, `now` the lead's now-file,
    `agents` the agents (a live one names the ticket it works on). A ticket the lead, a live agent or an assignee has
    claimed is being worked on."""
    if not maps:
        return {'milestone': None, 'paths': [], 'objective': None}
    m = sorted(maps, key=lambda x: x['number'])[0]
    name = milestone_name(m['title'])
    on_map = f"On {'the ' + name[4:] if name.startswith('The ') else 'the ' + name}'s map (#{m['number']})"
    nodes, links = {}, set()
    for sub in m['subIssues']['nodes']:
        nodes[sub['number']] = sub
    for sub in m['subIssues']['nodes']:
        for b in sub['blockedBy']['nodes']:
            nodes.setdefault(b['number'], b)
            links.add((b['number'], sub['number']))
    parts = pieces(m.get('body'))
    for p in parts:
        for n in p['waits']:
            if n not in nodes and n in (extra or {}):
                nodes[n] = extra[n]
            links.add((n, p['title']))
    for n, node in nodes.items():  # links between steps through a blocker's own blockers
        for b in (node.get('blockedBy') or {}).get('nodes', []):
            if b['number'] in nodes:
                links.add((b['number'], n))
    links = {(h, held) for h, held in links if h in nodes}
    done = {n for n, node in nodes.items() if node['state'] == 'CLOSED'}

    def title(n):
        return clean(nodes[n]['title'])

    def blockers(key):
        """Every blocker of a step, as {'number', 'title', 'open'}."""
        if isinstance(key, str):
            p = next(p for p in parts if p['title'] == key)
            return [{'number': n, 'title': title(n) if n in nodes else '', 'open': n not in done} for n in p['waits']]
        return [{'number': b['number'], 'title': clean(b['title']), 'open': b['state'] != 'CLOSED'}
                for b in (nodes[key].get('blockedBy') or {}).get('nodes', [])]

    lead = now.get('ticket') if now else None
    on_it = {a['ticket']: a['name'] for a in agents or () if a.get('ticket') and a.get('status') != 'finished'}
    # a session idle on it and not building: Agent activity leaves it out, so the step says where to go (#512)
    idle = {a['ticket'] for a in agents or () if a.get('ticket') and a.get('status') == 'idle' and not a.get('report')}
    # claimed (assigned: rules.md "Ticket first, order in the tracker") with no one on it now: it waits its turn (#540)
    claimed = {n for n, node in nodes.items() if (node.get('assignees') or {}).get('nodes')}

    def state(key):
        if isinstance(key, str):
            return bs.NOT_A_TICKET
        if key in done:
            return bs.DONE
        if key == lead or key in on_it or key in claimed:
            return bs.WORKING
        return bs.HELD if any(b['open'] for b in blockers(key)) else bs.FREE

    def make(key):
        st = state(key)
        bl = blockers(key)
        waits = [{'number': b['number'], 'title': b['title']} for b in bl if b['open']]  # not done only (owner-2)
        if isinstance(key, str):
            own = f"Type in a new session: `/kf #{m['number']}` to make it a ticket."
            line = next(p['line'] for p in parts if p['title'] == key)
            return {'kind': 'step', 'number': None, 'title': key, 'purpose': line, 'url': '', 'state': st,
                    'what_to_do': own,
                    'story': f'{on_map}, not a ticket yet.', 'waits_on': waits, 'closed_at': None}
        node = nodes[key]
        own = _what_to_do(node)
        if st == bs.WORKING:
            todo = ((now.get('how') or own) if key == lead else
                    f'Say `go` in the `{on_it[key]}` session, or type `/kf #{key}` in a new one.' if key in idle else
                    f'An agent ({on_it[key]}) is on it.' if key in on_it else 'Claimed: waits for its session.')
        else:
            todo = '' if st == bs.DONE else own
        done_bl = [b['number'] for b in bl if not b['open']]
        on = any(sub['number'] == key for sub in m['subIssues']['nodes'])
        story = (on_map + (f', {after(done_bl)}' if done_bl else '') + '.') if on else ''
        return {'kind': 'step', 'number': key, 'title': title(key), 'purpose': purpose(node.get('body')),
                'url': node.get('url') or '', 'state': st, 'what_to_do': todo, 'story': story, 'waits_on': waits,
                'closed_at': node.get('closedAt')}

    keys = list(nodes) + [p['title'] for p in parts]
    steps = {k: make(k) for k in keys}

    order = [k for path in paths(keys, links, done) for k in _keys(path)]
    def labelled(ks, labels):
        return [k for k in ks if {x['name'] for x in nodes[k]['labels']['nodes']} & labels]
    free = [k for k in order if steps[k]['state'] == bs.FREE]
    working = [k for k in order if steps[k]['state'] == bs.WORKING]
    owner = labelled(free, OWNER_LABELS)
    # the first free step labelled for the owner, else the first an agent can do, else the first free one, else the
    # first being worked on, the owner's first (the box is never empty while work exists, #501 story 7)
    pick = (owner or labelled(free, AGENT_LABELS) or free or labelled(working, OWNER_LABELS) or working or [None])[0]
    if pick is not None and not (now and now.get('ticket')) and pick in owner:
        steps[pick]['state'] = bs.NEEDS_YOU

    def build(items):
        out = []
        for it in items:
            if it['kind'] == 'barrier':
                h = it['holder']
                out.append({'kind': 'barrier', 'holder': {'number': h, 'title': title(h)}, 'lifted': it['lifted'],
                            'closed_at': nodes[h].get('closedAt') if it['lifted'] else None, 'items': build(it['items'])})
            else:
                out.append(steps[it['key']])
        return out
    first = lead if lead in nodes else pick
    return {'milestone': {'number': m['number'], 'title': name, 'url': m['url']},
            'paths': [{'n': i, 'items': build(p)} for i, p in enumerate(paths(keys, links, done, first), 1)],
            'objective': steps[pick] if pick is not None else None}


ISSUE = 'number title url state closedAt body labels(first:20){nodes{name}} assignees(first:5){nodes{login}}'
MAP = (f'{ISSUE} subIssues(first:100){{nodes{{{ISSUE} blockedBy(first:20){{nodes{{{ISSUE} '
       f'blockedBy(first:20){{nodes{{number title state}}}}}}}}}}}}')


def _repository(repo):
    owner, name = repo.split('/')
    return f'repository(owner:{json.dumps(owner)},name:{json.dumps(name)})'


def graphql(repo):
    """This part's fields of the tracker's one GraphQL query (statusboard.tracker_query), under its alias `quest`: the
    open maps labelled `milestone:current`, their sub-issues and the issues blocking them."""
    return f'quest: {_repository(repo)}{{issues(labels:["milestone:current"],states:OPEN,first:2){{nodes{{{MAP}}}}}}}'


def _extra(ctx, maps):
    """The tickets the pieces wait on that are on no path: one small gh call per tracker read (kept between)."""
    steps = {sub['number'] for m in maps[:1] for sub in m['subIssues']['nodes']} | {
        b['number'] for m in maps[:1] for sub in m['subIssues']['nodes'] for b in sub['blockedBy']['nodes']}
    wanted = [n for n in piece_numbers(maps) if n not in steps]
    kept = ctx.kept.get('quest-extra')
    if not wanted:
        return {}
    if kept and kept[0] == (ctx.read_at, wanted):
        return kept[1]
    fields = ' '.join(f'i{n}: {_repository(ctx.repo)}{{issue(number:{n}){{{ISSUE} blockedBy(first:20){{nodes{{number title '
                      f'state}}}}}}}}' for n in wanted)
    answer = json.loads(ctx.run_gh(['api', 'graphql', '-f', f'query=query{{ {fields} }}']))['data']
    got = {n: (answer.get(f'i{n}') or {}).get('issue') for n in wanted}
    got = {n: v for n, v in got.items() if v}
    ctx.kept['quest-extra'] = ((ctx.read_at, wanted), got)
    return got


def _read_before(ctx, part, fact):
    """A fact a part read before this one (statusboard.PARTS order), as the snapshot shows it."""
    got = (getattr(ctx, 'last', {}) or {}).get(part)
    return got[0].get(fact) if got else None


def gather(ctx):
    if ctx.tracker is None:
        return {}  # not read yet: keep what the snapshot has
    maps = sorted(ctx.tracker['quest']['issues']['nodes'], key=lambda m: m['number'])
    out = {'quest': read_quest(maps, _extra(ctx, maps), now=_read_before(ctx, board_now, 'now'),
                               agents=_read_before(ctx, board_agents, 'agents') or ())}
    if len(maps) > 1:
        out['errors'] = [f'Two maps are labelled milestone:current ({", ".join(f"#{m["number"]}" for m in maps)}): '
                         f'showing #{maps[0]["number"]}; only the owner moves the label.']
    return out
