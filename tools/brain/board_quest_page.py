"""The status board's main quest drawing (#501; #507 draws the quest look: icons, the chain-and-lock barrier, the
treasure chest, tooltips): the "Main quest" banner, the milestone's name, the current objective (board_now) and the
paths side by side, each step with its number, full title and what to do, each barrier with the steps behind it.

Draws the snapshot's `quest` (board_snapshot.py; samples board_samples.QUEST and FOUR_PATHS); plain icons until #507.
"""
import board_now
import board_quest
import board_snapshot as bs
from board_words import e, say

# plain text marks (no emoji: they draw in their own colours) until #507 draws each icon inline
ICON = {bs.DONE: '★', bs.WORKING: '⚔\ufe0e', bs.NEEDS_YOU: '!', bs.HELD: '⊘', bs.NOT_A_TICKET: '?', bs.FREE: '→', bs.STUCK: '✕'}


def _step(st):
    name = f'#{st["number"]} {st["title"]}' if st['number'] else st['title']
    head = f'<a href="{e(st["url"])}" target="_blank" rel="noopener">{e(name)}</a>' if st['url'] else e(name)
    waits = ', '.join(f'#{w["number"]} {w["title"]}' for w in st['waits_on'])
    return (f'<li class="step" data-state="{e(st["state"])}"><span class="icon" aria-hidden="true">{ICON.get(st["state"], "")}</span>'
            f'<div><b>{head}</b> <span class="hint">{e(bs.STATES.get(st["state"], st["state"]))}</span>'
            + (f'<p class="for">{e(st["purpose"])}</p>' if st['purpose'] and st['state'] != bs.DONE else '')
            + (f'<p class="waits">Waits on {e(waits)}.</p>' if waits and st['state'] in (bs.HELD, bs.NOT_A_TICKET) else '')
            + (f'<p class="todo">{say(st["what_to_do"])}</p>' if st['what_to_do'] and st['state'] != bs.DONE else '')
            + '</div></li>')


def _items(items):
    out = []
    for it in items:
        if it['kind'] == 'barrier':
            h = it['holder']
            words = (f'Barrier lifted · #{h["number"]} {h["title"]} is done' if it['lifted']
                     else f'Barrier · lifts when #{h["number"]} {h["title"]} is done')
            out.append(f'<li class="barrier"{" data-lifted" if it["lifted"] else ""}><p class="bar">{e(words)}</p>'
                       f'<ol class="items">{_items(it["items"])}</ol></li>')
        else:
            out.append(_step(it))
    return ''.join(out)


def section(snap):
    q = snap.get('quest')
    head = '<section id="quest" class="sec quest"><span class="banner">Main quest</span>'
    tail = '</section><!--quest-->'
    if q is None:
        return head + board_now.objective_html(snap) + '<p class="quiet">The milestone is not read yet.</p>' + tail
    if not q['milestone']:
        return head + board_now.objective_html(snap) + f'<p class="quiet">{say(board_quest.NO_MILESTONE_SAY)}</p>' + tail
    m = q['milestone']
    paths = ''.join(f'<div class="path" data-path="{p["n"]}"><h3>Path {p["n"]}</h3><ol class="items">{_items(p["items"])}</ol></div>'
                    for p in q['paths'])
    return (head + f'<h2 class="qname"><a href="{e(m["url"])}" target="_blank" rel="noopener">{e(m["title"])}</a></h2>'
            + board_now.objective_html(snap) + f'<div class="paths">{paths}</div>'
            + f'<p class="chest">All paths lead to: <b>{e(m["title"])}</b></p>' + tail)


CSS = '''
.banner{display:inline-block;background:var(--ink);color:var(--bg);font-weight:800;letter-spacing:.12em;text-transform:uppercase;
font-size:15px;padding:4px 16px;border-radius:4px}
.qname{margin-top:8px}
.paths{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:20px}
@media(min-width:1000px){.paths{grid-template-columns:repeat(4,minmax(0,1fr))}}
.items{list-style:none;padding:0;margin:0}
.step{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid var(--rule)}.step p{margin:2px 0}
.step .icon{flex:none;width:1.6em;text-align:center;font-weight:800}
.step[data-state=done] .icon{color:var(--gold)}.step[data-state=working] .icon{color:var(--blue)}
.step[data-state=needs-you] .icon{color:var(--magenta)}.step[data-state=free] .icon{color:var(--green)}
.step[data-state=stuck] .icon{color:var(--red)}.step[data-state=held] .icon,.step[data-state=not-a-ticket] .icon{color:var(--muted)}
.barrier{margin:10px 0;padding:8px 0 0 10px;border-left:3px solid var(--muted)}
.barrier[data-lifted]{border-left-color:var(--gold)}.barrier .bar{font-weight:700;margin:0 0 4px}
.barrier[data-lifted]>.bar{color:var(--gold)}
.chest{margin-top:18px;font-weight:700;color:var(--gold)}
'''
