"""The status board's main quest drawing (#501, #507): the "Main quest" banner, the milestone's name, the current
objective (board_now) and the paths as columns side by side, up to four a row, flowing into one gold line that ends at a
treasure chest with the milestone's name.

Each path is one trail, top to bottom: each step's icon (its own shape and colour, ICON) sits on a round seat, the line
running icon centre to icon centre, gold where done; a barrier (a steel chain with a padlock) comes just before the steps
behind it, and once lifted stays in place, gold, the chain fallen apart and the lock open, animating once when its step
closed in the last 24 hours (the page script keeps it from playing again at each swap). Each step shows its number, full
title and what to do; hovering or focusing it shows its tooltip. Everything is drawn inline: nothing is fetched.

Draws the snapshot's `quest` (board_snapshot.py; samples board_samples.QUEST and FOUR_PATHS).
"""
import datetime
import math

import board_now
import board_quest
import board_snapshot as bs
from board_words import e, say, when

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


def _then(text):
    """A held step's "Then: …" split off its words: (True, the words), or (False, the words as they are)."""
    held = text.startswith('Then:')
    return held, text[len('Then:'):].strip() if held else text


def _names(refs):
    return ', '.join(f'#{w["number"]} {w["title"]}' if w['number'] else w['title'] for w in refs)


def _tip(st, waiters):
    """The tooltip: what it is, what it waits on (or what waits on it), how it got here, what to do; nothing more."""
    lines = [f'<b>{e(st["purpose"] or st["title"])}</b>']
    if st['waits_on'] and st['state'] in (bs.HELD, bs.NOT_A_TICKET):
        lines.append(f'Waits on: {e(_names(st["waits_on"]))}.')
    elif waiters.get(st['number']) and st['state'] != bs.DONE:
        lines.append(f'Waiting on it: {e(_names(waiters[st["number"]]))}.')
    if st['story']:
        lines.append(f'How it got here: {e(st["story"])}')
    if st['what_to_do'] and st['state'] != bs.DONE:
        held, words = _then(st['what_to_do'])
        lines.append(f'{"Once it opens" if held else "What to do"}: {say(words)}')
    return '<div class="tip" role="tooltip">' + ''.join(f'<span>{x}</span>' for x in lines) + '</div>'


def _step(st, waiters):
    name = f'#{st["number"]} {st["title"]}' if st['number'] else st['title']
    head = f'<a href="{e(st["url"])}" target="_blank" rel="noopener">{e(name)}</a>' if st['url'] else e(name)
    todo = ''
    if st['what_to_do'] and st['state'] != bs.DONE:
        held, words = _then(st['what_to_do'])
        todo = f'<p class="todo">{"<b>Then:</b>" if held else "▸"} {say(words)}</p>'
    return (f'<li class="step" data-state="{e(st["state"])}" data-number="{st["number"] or "none"}" tabindex="0">'
            f'<span class="seat">{ICON.get(st["state"], "")}</span>'
            f'<div><b>{head}</b> <span class="hint">{e(bs.STATES.get(st["state"], st["state"]))}</span>'
            + (f'<p class="waits">Waits on {e(_names(st["waits_on"]))}.</p>'
               if st['waits_on'] and st['state'] in (bs.HELD, bs.NOT_A_TICKET) else '')
            + todo + '</div>' + _tip(st, waiters) + '</li>')


# the milestone: a treasure chest (rather than a trophy), gold with its lid, bands, lock and a glint
CHEST = _svg('<path d="M2.5 11.5h19v8.6a1.9 1.9 0 0 1-1.9 1.9H4.4a1.9 1.9 0 0 1-1.9-1.9z" fill="var(--gold)" '
             'stroke="var(--gold-deep)" stroke-width="1.1" stroke-linejoin="round"/>'
             '<path d="M2.5 11.5V9.6A5.6 5.6 0 0 1 8.1 4h7.8a5.6 5.6 0 0 1 5.6 5.6v1.9z" fill="var(--gold-mid)" '
             'stroke="var(--gold-deep)" stroke-width="1.1" stroke-linejoin="round"/>'
             '<path d="M2.5 11.5h19M7.5 4.3V22M16.5 4.3V22" stroke="var(--gold-light)" stroke-width="1.4"/>'
             '<rect x="10" y="9.6" width="4" height="4.6" rx="1" fill="var(--gold-light)" stroke="var(--gold-deep)" stroke-width=".8"/>'
             '<path d="M12 .6v2M4.6 1.6 5.8 3.2M19.4 1.6 18.2 3.2" stroke="var(--gold-mid)" stroke-width="1.2" stroke-linecap="round"/>',
             cls='ic chest-ic')

FRESH = datetime.timedelta(hours=24)  # a barrier lifted this recently animates once as it opens (#501, story 16)
_STEEL, _STEEL_EDGE = '#9aa3ad', '#3d434b'


def _chain(x0, x1, fill, edge):
    """Chain links from x0 to x1, an oval seen flat then one seen side on, in turn."""
    out, x, flat = [], x0, True
    while x <= x1:
        out.append(f'<rect x="{x - 9}" y="19" width="18" height="10" rx="5" fill="none" stroke="{fill}" stroke-width="3.4"/>'
                   if flat else f'<rect x="{x - 2.2}" y="17.5" width="4.4" height="13" rx="2.2" fill="{fill}" '
                   f'stroke="{edge}" stroke-width=".7"/>')
        x, flat = x + 14, not flat
    return ''.join(out)


def _barrier_art(lifted):
    """A chain across the path with a padlock in its middle; lifted: gold, the chain fallen apart, the lock open and
    glowing (where each part ends up is the CSS's, so a fresh one can move there)."""
    fill, edge = ('var(--gold-mid)', 'var(--gold-deep)') if lifted else (_STEEL, _STEEL_EDGE)
    glow = ('<g class="glow"><circle cx="120" cy="30" r="21" fill="var(--gold-light)" opacity=".75"/>'
            '<path d="M120 1v6M105 6l4 4M135 6l-4 4" stroke="var(--gold-mid)" stroke-width="2" stroke-linecap="round"/></g>'
            if lifted else '')
    return (f'<svg class="chain" viewBox="0 0 240 50" preserveAspectRatio="xMidYMid meet" aria-hidden="true">{glow}'
            f'<g class="left">{_chain(10, 94, fill, edge)}</g><g class="right">{_chain(146, 230, fill, edge)}</g>'
            f'<g class="lock"><path class="shackle" d="M112 22v-8a8 8 0 0 1 16 0v8" fill="none" stroke="{fill}" '
            f'stroke-width="4.2" stroke-linecap="round"/>'
            f'<rect x="106" y="20" width="28" height="24" rx="5" fill="{fill}" stroke="{edge}" stroke-width="1.4"/>'
            f'<circle cx="120" cy="30" r="3" fill="{edge}"/><path d="M120 31l-1.8 6h3.6z" fill="{edge}"/></g></svg>')


def _barrier(it, taken):
    h, lifted = it['holder'], it['lifted']
    closed, now = when(it.get('closed_at')), when(taken)
    fresh = lifted and closed and now and datetime.timedelta(0) <= now - closed < FRESH
    cls = 'barrier' + (' lifted' if lifted else '') + (' fresh' if fresh else '')
    words = (f'<b>Barrier lifted</b> · #{h["number"]} {e(h["title"])} is done' if lifted
             else f'<b>Barrier</b> · lifts when #{h["number"]} {e(h["title"])} is done')
    return (f'<li class="{cls}" data-holder="{h["number"]}" data-once="barrier-{h["number"]}">{_barrier_art(lifted)}'
            f'<p class="bar">{words}</p></li>')


def _items(items, taken, waiters):
    """A path's items as one trail, top to bottom: a barrier comes just before the steps behind it."""
    out = []
    for it in items:
        if it['kind'] == 'barrier':
            out.append(_barrier(it, taken) + _items(it['items'], taken, waiters))
        else:
            out.append(_step(it, waiters))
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
    waiters = {}  # a step's number: the steps that wait on it
    for st in (st for p in q['paths'] for st in bs.steps(p['items'])):
        for w in st['waits_on']:
            waiters.setdefault(w['number'], []).append(st)
    paths = ''.join(f'<div class="path" data-path="{p["n"]}"><h3>Path {p["n"]}</h3>'
                    f'<ol class="trail">{_items(p["items"], snap["taken"], waiters)}</ol></div>' for p in q['paths'])
    cols = f'style="--n:{max(1, min(len(q["paths"]), 4))}"'  # up to four paths a row; more wrap
    drops = '<i></i>' * max(1, min(len(q['paths']), 4))
    return (head + f'<h2 class="qname"><a href="{e(m["url"])}" target="_blank" rel="noopener">{e(m["title"])}</a></h2>'
            + board_now.objective_html(snap) + f'<div class="paths" {cols}>{paths}</div>'
            + f'<div class="flow" {cols}>{drops}</div><!--flow-->'
            + f'<div class="chest">{CHEST}<b>{e(m["title"])}</b></div>' + tail)


CSS = '''
.banner{display:inline-block;background:var(--ink);color:var(--bg);font-weight:800;letter-spacing:.14em;text-transform:uppercase;
font-size:15px;padding:5px 26px;clip-path:polygon(0 0,100% 0,calc(100% - 12px) 50%,100% 100%,0 100%,12px 50%)}
.qname{margin-top:8px}
.paths,.flow{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:20px}
@media(max-width:900px){.paths,.flow{grid-template-columns:repeat(min(var(--n),2),minmax(0,1fr))}.flow i:nth-child(n+3){display:none}
.flow i:nth-child(2)::after{display:none}}
.path{border:1.5px solid var(--rule);border-radius:12px;padding:10px 14px 0}
.path h3{font-size:14px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.flow i{position:relative;display:block;height:30px}
.flow i::before{content:"";position:absolute;left:calc(50% - 2px);top:0;bottom:0;width:4px;background:var(--gold-mid)}
.flow i::after{content:"";position:absolute;left:50%;right:calc(-50% - 20px);bottom:0;height:4px;background:var(--gold-mid)}
.flow i:last-child::after{display:none}
.chest{display:flex;flex-direction:column;align-items:center;font-size:22px;font-weight:800;color:var(--gold);text-align:center}
.chest::before{content:"";width:4px;height:22px;background:var(--gold-mid)}
.chest-ic{width:56px;height:56px;margin:2px 0 4px}
.trail{list-style:none;padding:0;margin:0}
.seat{position:relative;z-index:1;flex:none;width:34px;height:34px;border-radius:50%;background:var(--bg);display:grid;place-items:center}
.ic{display:block;width:30px;height:30px}
.trail>li::before{content:"";position:absolute;left:15px;top:17px;bottom:-17px;width:4px;border-radius:2px;background:var(--rule)}
.trail>li:last-child::before{display:none}
.trail>li[data-state=done]::before,.trail>li.lifted::before{background:var(--gold-mid)}
.step{position:relative;display:flex;gap:10px;padding:0 0 18px}.step p{margin:2px 0}.step:focus{outline:none}
.step:focus-visible .seat{outline:3px solid var(--blue);outline-offset:2px}
.tip{display:none;position:absolute;z-index:20;top:calc(100% - 12px);left:0;right:0;background:var(--ink);color:var(--bg);
border-radius:10px;padding:12px 14px;font-size:18px;line-height:1.45;box-shadow:0 8px 30px rgb(0 0 0 / .2);pointer-events:none}
.tip span{display:block}.tip span+span{margin-top:6px}.tip code{color:var(--ink)}
.step:hover>.tip,.step:focus-within>.tip{display:block}
.barrier{position:relative;padding:0 0 18px}
.chain{display:block;width:100%;height:50px;overflow:visible;position:relative}
.chain .left,.chain .right,.chain .shackle{transform-box:fill-box}
.chain .left{transform-origin:0 50%}.chain .right{transform-origin:100% 50%}.chain .shackle{transform-origin:100% 100%}
.lifted .chain .left{transform:translate(-4px,10px) rotate(-10deg)}.lifted .chain .right{transform:translate(4px,10px) rotate(10deg)}
.lifted .chain .shackle{transform:translateY(-5px) rotate(28deg)}
.lifted .chain .lock{filter:drop-shadow(0 0 4px var(--gold-mid))}
.barrier .bar{position:relative;margin:4px 0 0;padding-left:44px;font-size:16px}.lifted .bar{color:var(--gold)}
.fresh .chain .left,.fresh .chain .right{animation:kf-fall 1.4s .6s ease-in backwards}
.fresh .chain .shackle{animation:kf-fall .8s .6s ease-out backwards}
.fresh .chain .glow{animation:kf-glow 1.2s 1.4s ease-out backwards}
@keyframes kf-fall{from{transform:none}}@keyframes kf-glow{from{opacity:0}}
'''
