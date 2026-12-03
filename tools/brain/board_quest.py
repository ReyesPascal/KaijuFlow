"""The status board's main quest facts (#501, #506): the map the owner labelled `milestone:current`, its steps
(sub-issues, the issues blocking them, its "Not yet specified" pieces), worked out into paths and barriers, each
step's state, "What to do" and "How you got here", and the objective when no session leads.

Snapshot fact: `quest`, a Quest or None (board_snapshot.py; samples board_samples.QUEST, FOUR_PATHS, NO_MILESTONE).
Its part of the tracker's one GraphQL call goes in graphql() (statusboard.tracker_query), read back from the answer
in gather (ctx.tracker).
"""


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


def paths(steps, links, done=(), first=None):
    """The paths from blocking links alone: `steps` the keys (ticket numbers, or a piece's name), `links` (holder,
    held) pairs, `done` the keys that are done, `first` the objective's key (its path comes first). Each connected
    set of steps is a path, a list of items: {'kind': 'step', 'key'} or {'kind': 'barrier', 'holder', 'lifted',
    'items'}. Inside a path: done steps, then steps nothing in it holds, then a barrier for each step that holds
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
            if behind:
                items.append({'kind': 'barrier', 'holder': k, 'lifted': k in done, 'items': container(behind)})
        return items

    # connected sets, by the links either way
    group = {k: k for k in keys}

    def root(k):
        while group[k] != k:
            group[k] = group[group[k]]
            k = group[k]
        return k
    for h, held in links:
        group[root(h)] = root(held)
    sets = {}
    for k in keys:
        sets.setdefault(root(k), set()).add(k)
    ordered = sorted(sets.values(), key=lambda ks: (first not in ks, min(_order(k) for k in ks)))
    return [container([k for k in ks if k not in parent]) for ks in ordered]


def graphql(repo):
    """This part's top-level fields of the tracker's GraphQL query (none yet)."""
    return ''


def gather(ctx):
    return {'quest': None}
