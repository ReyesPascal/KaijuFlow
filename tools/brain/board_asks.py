"""The status board's row under the main quest (#501; #510 builds it out): Waits on you (and the magenta strip at the
very top whenever anything does), Side quests and When you have a minute; and the open PRs read from the tracker.

Snapshot facts: `side_quests`, `chores` and `prs` (board_snapshot.py); Waits on you is worked out from `agents`,
`now`, the objective (board_now.objective) and `sources` (a fix only the owner can make, #511). Until #510 reads
`chore` and `side-quest` issues and stuck PRs, gather gives the open PRs only.
"""
import json

import board_now
from board_words import e, purpose, say

PRS = ('pullRequests(states:OPEN,first:30,orderBy:{field:UPDATED_AT,direction:DESC}){nodes{number title body isDraft '
       'headRefName baseRefName mergeable updatedAt url closingIssuesReferences(first:5){nodes{number title}} '
       'commits(last:1){nodes{commit{statusCheckRollup{state}}}}}}')


def graphql(repo):
    """This part's fields of the tracker's one GraphQL query (statusboard.tracker_query), under its alias `asks`."""
    owner, name = repo.split('/')
    return f'asks: repository(owner:{json.dumps(owner)},name:{json.dumps(name)}){{{PRS}}}'



def read_prs(repository):
    """The open PRs of the tracker's answer (this part's `repository`)."""
    prs = []
    for p in repository['pullRequests']['nodes']:
        commits = p['commits']['nodes']
        rollup = commits[0]['commit']['statusCheckRollup'] if commits else None
        prs.append({'number': p['number'], 'title': p['title'], 'draft': p['isDraft'], 'head': p['headRefName'],
                    'base': p['baseRefName'], 'mergeable': p['mergeable'], 'ci': rollup['state'] if rollup else None,
                    'updated': p['updatedAt'], 'purpose': purpose(p.get('body')), 'url': p['url'],
                    'closes': [{'number': c['number'], 'title': c['title']} for c in p['closingIssuesReferences']['nodes']]})
    return prs


def gather(ctx):
    if ctx.tracker is None:
        return {}  # not read yet: keep what the snapshot has
    return {'prs': read_prs(ctx.tracker['asks'])}


def waits(snap):
    """What stops work until the owner acts, first first: [{'what', 'say'}] (`say` with commands in backticks)."""
    out = []
    for s in (snap.get('sources') or {}).values():
        if s.get('owner_fix'):
            out.append({'what': f"{s['name']} cannot be read: {s.get('error') or 'it needs you'}", 'say': s['owner_fix']})
    now = snap.get('now')
    if now and now.get('paused'):
        out.append({'what': f"{now['paused']}: paused by you: say go to carry on", 'say': 'Say `go` in the lead session.'})
    if now and now.get('waits_on') == 'owner':
        out.append({'what': f"The lead session waits on you: {now['doing']}", 'say': now['how']})
    for a in snap.get('agents') or []:
        if a['status'] == 'asking':
            out.append({'what': f"Agent {a['name']} is asking you: {a['doing']}", 'say': 'Its herdr pane holds the question.'})
    o = board_now.objective(snap)
    if o and o['needs_owner'] and not o['lead']:
        out.append({'what': f"#{o['number']} {o['title']}" if o['number'] else o['title'], 'say': o['how']})
    return out


def strip_html(snap):
    """The magenta strip across the very top: the first thing that waits on the owner; nothing when nothing does."""
    w = waits(snap)
    if not w:
        return ''
    more = f' <span class="more">(and {len(w) - 1} more below)</span>' if len(w) > 1 else ''
    return (f'<div class="strip" role="alert"><b>Waits on you:</b> {e(w[0]["what"])}. {say(w[0]["say"])}{more}</div>'
            '<!--strip-->')


def _waits_html(snap):
    items = ''.join(f'<li><b>{e(i["what"])}</b><span class="hint">{say(i["say"])}</span></li>' for i in waits(snap))
    body = f'<ul class="asks">{items}</ul>' if items else '<p class="quiet">Nothing right now.</p>'
    return f'<section id="waits" class="sec box"><h2>Waits on you</h2>{body}</section><!--waits-->'


def _side_html(snap):
    rows = []
    for q in snap.get('side_quests') or []:
        link = f'<a href="{e(q["url"])}" target="_blank" rel="noopener">'
        if q['kind'] == 'pr':
            head = f'{link}Fix PR #{q["number"]}: {e(q["why"])}.</a>'
        else:
            head = f'{link}#{q["number"]} {e(q["title"])}</a>'
        rows.append(f'<li{" data-done" if q["done"] else ""}>{head}'
                    + (f' <span class="say">Say: <code>{e(q["say"])}</code></span>' if q['say'] and not q['done'] else '')
                    + '</li>')
    body = f'<ul class="asks">{"".join(rows)}</ul>' if rows else '<p class="quiet">No side quest right now.</p>'
    return f'<section id="side" class="sec box"><h2>Side quests</h2>{body}</section><!--side-->'


def _chores_html(snap):
    rows = ''.join(f'<li><a href="{e(c["url"])}" target="_blank" rel="noopener">{e(c["title"])}</a> '
                   f'<span class="say">Say: <code>{e(c["say"])}</code></span></li>' for c in snap.get('chores') or [])
    body = f'<ul class="asks">{rows}</ul>' if rows else '<p class="quiet">No chore right now.</p>'
    return f'<section id="chores" class="sec box"><h2>When you have a minute</h2>{body}</section><!--chores-->'


def section(snap):
    """The row: Waits on you, Side quests, When you have a minute."""
    return f'<div class="row">{_waits_html(snap)}{_side_html(snap)}{_chores_html(snap)}</div>'


CSS = '''
.strip{background:var(--magenta-bg);border-bottom:3px solid var(--magenta);padding:10px max(3vw,16px);font-weight:600}
.row{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:20px 28px}
.row .sec{margin-top:36px}
.asks{list-style:none;padding:0;margin:0}.asks li{padding:8px 0;border-bottom:1px solid var(--rule);overflow-wrap:anywhere}
.asks li[data-done]{color:var(--gold)}.say{display:block}
#waits h2{color:var(--magenta)}
'''
