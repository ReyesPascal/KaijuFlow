"""The status board's now-file part (#501; #505 builds it out): the lead session's now-file (written by `kf-now`,
rules.md "The lead session says what it is doing") and the current objective box it heads the main quest with.

Snapshot fact: `now`, a NowFile or None (board_snapshot.py). Until #505 adds `kf-now` and its reader, gather finds
none, and the objective falls back to the paths' (the quest's `objective`).
"""
import board_snapshot as bs
from board_words import e, say


def gather(ctx):
    return {'now': None}


def _title(snap, number):
    quest = snap.get('quest') or {}
    for path in quest.get('paths') or []:
        for st in bs.steps(path['items']):
            if st['number'] == number:
                return st['title'], st['url']
    return '', f"https://github.com/{snap['repo']}/issues/{number}" if snap.get('repo') else ''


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
    return {'number': st['number'], 'title': st['title'], 'url': st['url'], 'doing': '', 'story': st['story'],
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
            + (f'<p><b>How you got here:</b> {e(o["story"])}</p>' if o['story'] else '')
            + (f'<p><b>What to do:</b> {say(o["how"])}</p>' if o['how'] else '') + lead + '</div>')


CSS = '''
.objective{margin:16px 0 18px;border-left:6px solid var(--blue);padding:10px 16px;background:var(--panel);border-radius:0 10px 10px 0}
.objective[data-you]{border-left-color:var(--magenta)}.objective p{margin:4px 0}
.objective .big{font-size:24px;font-weight:800;line-height:1.3}
'''
