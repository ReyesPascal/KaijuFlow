"""The status board's now-file part (#501; #505 builds it out): the lead session's now-file (written by `kf-now`,
rules.md "The lead session says what it is doing") and the current objective box it heads the main quest with.

Snapshot fact: `now`, a NowFile or None (board_snapshot.py): the newest now-file (`kf-now`, kf_now.py, one per
session in `<notes>/now/`) whose session herdr still lists. With none, the objective falls back to the paths' (the
quest's `objective`) and the box says no session is leading.
"""
import json
import os

import board_snapshot as bs
import kf_now
from board_words import e, say

FIELDS = ('session', 'at', 'doing', 'ticket', 'next', 'waits_on', 'story', 'how', 'paused')


def live_sessions(listing):
    """The names of the sessions herdr lists (its agent list)."""
    return {a.get('name') for a in (listing.get('result') or {}).get('agents', []) if a.get('name')}


def read_now(notes, live):
    """The lead's NowFile: the newest now-file whose session is live; None when none is. Returns (now, errors): a
    now-file that cannot be read is skipped and said in one line."""
    found, errors = [], []
    try:
        names = sorted(os.listdir(kf_now.folder(notes)))
    except FileNotFoundError:
        return None, []
    for name in names:
        if not name.endswith('.json'):
            continue
        try:
            with open(os.path.join(kf_now.folder(notes), name)) as f:
                d = json.load(f)
            now = {k: d.get(k) for k in FIELDS}
            if not now['session'] or not now['at']:
                raise ValueError('no session or time in it')
        except (OSError, ValueError, AttributeError) as ex:
            errors.append(f'The now-file {name}: could not read ({ex})')
            continue
        if now['session'] in live:
            found.append(now)
    return (max(found, key=lambda n: n['at']) if found else None), errors


def gather(ctx):
    """The lead's now-file. When herdr cannot be read, which sessions are live is not known: the last lead stays, and
    herdr's failure is said once, by Agent activity (board_agents)."""
    try:
        live = live_sessions(ctx.list_agents())
    except Exception:  # noqa: BLE001  (herdr unreadable, as board_agents reports it)
        return {'now': ctx.kept.get('now')}
    now, errors = read_now(ctx.notes, live)
    ctx.kept['now'] = now
    return {'now': now, 'errors': errors}


def _title(snap, number):
    quest = snap.get('quest') or {}
    for path in quest.get('paths') or []:
        for st in bs.steps(path['items']):
            if st['number'] == number:
                return st['title'], st['url']
    return '', f"https://github.com/{snap['repo']}/issues/{number}" if snap.get('repo') else ''


def _next(snap, number):
    """The first step behind a step's barrier (what comes after it), or None."""
    for path in (snap.get('quest') or {}).get('paths') or []:
        for b in bs.barriers(path['items']):
            if number is not None and b['holder']['number'] == number:
                return next(bs.steps(b['items']), None)
    return None


def objective(snap):
    """The current objective: the lead's now-file when one leads, else the paths' first step that needs the owner or
    an agent can do; None when neither. {'number', 'title', 'url', 'doing', 'story', 'how', 'needs_owner', 'lead'}"""
    now = snap.get('now')
    if now:
        title, url = _title(snap, now['ticket']) if now.get('ticket') else ('', '')
        return {'number': now.get('ticket'), 'title': title, 'url': url, 'doing': now['doing'], 'story': now['story'],
                'how': now['how'], 'needs_owner': now.get('waits_on') == 'owner' or bool(now.get('paused')), 'lead': now}
    st = (snap.get('quest') or {}).get('objective')
    if not st:
        return None
    after = _next(snap, st['number'])
    doing = bs.STATES.get(st['state'], st['state']).capitalize() + '.' + (
        f" Next: #{after['number']} {after['title']}." if after and after['number'] else
        f" Next: {after['title']}." if after else '')
    return {'number': st['number'], 'title': st['title'], 'url': st['url'], 'doing': doing, 'story': st['story'],
            'how': st['what_to_do'], 'needs_owner': st['state'] == bs.NEEDS_YOU, 'lead': None}


def objective_html(snap):
    o = objective(snap)
    if not o:
        return '<div class="objective" data-state="objective"><p class="quiet">No session is leading, and no step is open.</p></div>'
    name = f'#{o["number"]} {o["title"]}'.strip() if o['number'] else o['title']
    head = f'<a href="{e(o["url"])}" target="_blank" rel="noopener">{e(name)}</a>' if o['url'] else e(name)
    lead = '' if o['lead'] else '<p class="hint">No session is leading.</p>'
    return (f'<div class="objective" data-state="objective"{" data-you" if o["needs_owner"] else ""}>'
            f'<span class="kicker">Current objective</span><p class="big">{head}</p>'
            + (f'<p class="doing">{e(o["doing"])}</p>' if o['doing'] else '')
            + (f'<p class="paused"><b>Paused by you:</b> {e(o["lead"]["paused"])}. Say <code>go</code> to carry on.</p>'
               if o['lead'] and o['lead'].get('paused') else '')
            + (f'<p><b>How you got here:</b> {e(o["story"])}</p>' if o['story'] else '')
            + (f'<p><b>What to do:</b> {say(o["how"])}</p>' if o['how'] else '') + lead + '</div>')


CSS = '''
.objective{margin:16px 0 18px;border-left:6px solid var(--blue);padding:10px 16px;background:var(--panel);border-radius:0 10px 10px 0}
.objective[data-you]{border-left-color:var(--magenta)}.objective p{margin:4px 0}
.objective .paused{color:var(--magenta);font-weight:600}.objective .big{font-size:24px;font-weight:800;line-height:1.3}
'''
