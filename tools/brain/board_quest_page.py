"""The status board's main quest drawing (#501; #507 draws the quest look: icons, the chain-and-lock barrier, the
treasure chest, tooltips): the "Main quest" banner, the milestone's name, the current objective (board_now) and the
paths side by side, each step with its number, full title and what to do, each barrier with the steps behind it.

Draws the snapshot's `quest` (board_snapshot.py; samples board_samples.QUEST and FOUR_PATHS).
"""
import math

import board_now
import board_snapshot as bs
from board_words import e, say

def _star(cx, cy, outer, inner):
    """A five-pointed star's path, its first point up."""
    pts = []
    for i in range(10):
        r, a = (outer, inner)[i % 2], math.radians(-90 + 36 * i)
        pts.append(f'{cx + r * math.cos(a):.1f} {cy + r * math.sin(a):.1f}')
    return 'M' + 'L'.join(pts) + 'Z'


def _svg(body, cls='ic'):
    return f'<svg class="{cls}" viewBox="0 0 24 24" aria-hidden="true">{body}</svg>'


_WHITE = 'stroke="#ffffff" stroke-width="3" stroke-linecap="round" fill="none"'

# each state its own shape and colour, drawn inline (#501, story 20; nothing fetched, no web font, no emoji)
ICON = {
    # a gold coin with a star, like a medal
    bs.DONE: _svg('<circle cx="12" cy="12" r="11" fill="var(--gold-mid)" stroke="var(--gold-deep)" stroke-width="1.2"/>'
                  '<circle cx="12" cy="12" r="8.6" fill="none" stroke="var(--gold-light)" stroke-width="1"/>'
                  f'<path d="{_star(12, 12.4, 6.2, 2.6)}" fill="var(--gold-light)" stroke="var(--gold-deep)" '
                  'stroke-width=".8" stroke-linejoin="round"/>'),
    # a blue sword: blade, guard, grip and pommel
    bs.WORKING: _svg('<path d="M20.6 3.4 19.9 7 10 16.9 7.1 14 17 4.1z" fill="var(--bg)" stroke="var(--blue)" '
                     'stroke-width="1.4" stroke-linejoin="round"/>'
                     '<path d="M5.3 12.2 11.8 18.7M8 16 4.3 19.7" stroke="var(--blue)" stroke-width="2.6" stroke-linecap="round"/>'
                     '<circle cx="3.9" cy="20.1" r="1.7" fill="var(--blue)"/>'),
    # a treasure map: a folded sheet, a dotted trail and an X
    bs.FREE: _svg('<path d="M2.5 6 8.5 3.8 15.5 6 21.5 3.8V18L15.5 20.2 8.5 18 2.5 20.2z" fill="var(--bg)" '
                  'stroke="var(--green)" stroke-width="1.4" stroke-linejoin="round"/>'
                  '<path d="M8.5 3.8V18M15.5 6V20.2" stroke="var(--green)" stroke-width=".9" opacity=".45"/>'
                  '<path d="M5 16.5C7.5 15 8 12.5 10.5 12.5S13.5 11 15 9.8" fill="none" stroke="var(--green)" '
                  'stroke-width="1.5" stroke-dasharray="1.6 1.6" stroke-linecap="round"/>'
                  '<path d="M16.3 6.5 19.3 9.5M19.3 6.5 16.3 9.5" stroke="var(--green)" stroke-width="2" stroke-linecap="round"/>'),
    # needs you: a magenta "!"
    bs.NEEDS_YOU: _svg('<circle cx="12" cy="12" r="11" fill="var(--magenta)"/>'
                       f'<path d="M12 6.3V13.6" {_WHITE}/><circle cx="12" cy="17.4" r="1.7" fill="#ffffff"/>'),
    # held back: a padlock
    bs.HELD: _svg('<path d="M7.6 10.6V7.9a4.4 4.4 0 0 1 8.8 0v2.7" fill="none" stroke="var(--muted)" stroke-width="2.5"/>'
                  '<rect x="4.4" y="10.2" width="15.2" height="11.6" rx="2.4" fill="var(--muted)"/>'
                  '<circle cx="12" cy="15.2" r="1.8" fill="var(--bg)"/>'
                  '<path d="M12 15.8V18.6" stroke="var(--bg)" stroke-width="1.8" stroke-linecap="round"/>'),
    # stuck: a red ✕
    bs.STUCK: _svg('<circle cx="12" cy="12" r="11" fill="var(--red)"/>'
                   f'<path d="M8.4 8.4 15.6 15.6M15.6 8.4 8.4 15.6" {_WHITE}/>'),
    # not a ticket yet: a question mark in a dotted circle
    bs.NOT_A_TICKET: _svg('<circle cx="12" cy="12" r="10.4" fill="var(--bg)" stroke="var(--muted)" stroke-width="1.8" '
                          'stroke-dasharray="2.4 2.2"/>'
                          '<path d="M9.2 9.5a2.8 2.8 0 1 1 3.9 2.6c-.8.4-1.1.9-1.1 1.7v.5" fill="none" stroke="var(--muted)" '
                          'stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="17.2" r="1.2" fill="var(--muted)"/>'),
}


def _step(st):
    name = f'#{st["number"]} {st["title"]}' if st['number'] else st['title']
    head = f'<a href="{e(st["url"])}" target="_blank" rel="noopener">{e(name)}</a>' if st['url'] else e(name)
    waits = ', '.join(f'#{w["number"]} {w["title"]}' for w in st['waits_on'])
    return (f'<li class="step" data-state="{e(st["state"])}"><span class="seat">{ICON.get(st["state"], "")}</span>'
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
        return head + board_now.objective_html(snap) + '<p class="quiet">No milestone is set.</p>' + tail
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
.seat{flex:none;width:34px;height:34px;border-radius:50%;background:var(--bg);display:grid;place-items:center}
.ic{display:block;width:30px;height:30px}
.barrier{margin:10px 0;padding:8px 0 0 10px;border-left:3px solid var(--muted)}
.barrier[data-lifted]{border-left-color:var(--gold)}.barrier .bar{font-weight:700;margin:0 0 4px}
.barrier[data-lifted]>.bar{color:var(--gold)}
.chest{margin-top:18px;font-weight:700;color:var(--gold)}
'''
