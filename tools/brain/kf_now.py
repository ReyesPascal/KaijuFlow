"""kf-now: the lead session says what it is doing (rules.md, "The lead session says what it is doing"; #501, #505).
It writes one small JSON file per session in the notes (never in the KaijuFlow repo), `~/kaijuflow-notes/now/<session>.json`,
with the session's name (its herdr agent name) and the time; the status board shows the newest one from a live session
as the current objective, and the magenta strip when it waits on the owner or the owner paused something.

    kf-now "<doing>" --ticket <n> --next "<next>" --waits-on owner|agent|<n> --story "<how you got here>" --how "<what to type>"
    kf-now pause "<what the owner paused>"     # "paused by you: say go to carry on", until the next kf-now "<doing>"
    kf-now clear                               # this session leads no more

Each `kf-now "<doing>"` says the whole state: what it leaves out is empty, and a pause ends (the owner said go).
Write commands in backticks in --how ("Type in a new session: `/kf #493`"); the board shows them as code.
Run it at each step: before starting one, when waiting on the owner or an agent, and when the owner pauses or says go.
"""
import argparse
import datetime
import json
import os
import re
import subprocess
import sys
import time

NOTES = os.path.expanduser('~/kaijuflow-notes')
FOLDER = 'now'  # under the notes


def folder(notes=NOTES):
    return os.path.join(notes, FOLDER)


def herdr_session():
    """This session's name: the herdr agent in this pane (HERDR_PANE_ID), else the pane's id; None outside herdr."""
    pane = os.environ.get('HERDR_PANE_ID')
    if not pane:
        return None
    try:
        done = subprocess.run(['herdr', 'agent', 'list'], capture_output=True, text=True, timeout=10)
        agents = json.loads(done.stdout)['result']['agents'] if done.returncode == 0 else []
    except (OSError, subprocess.TimeoutExpired, ValueError, KeyError, TypeError):
        agents = []
    return next((a['name'] for a in agents if a.get('pane_id') == pane and a.get('name')), pane)


def _waits_on(text):
    t = text.strip().lower()
    if t in ('owner', 'agent'):
        return t
    m = re.fullmatch(r'#?(\d+)', t)
    if not m:
        raise argparse.ArgumentTypeError(f'--waits-on is owner, agent or a ticket number, not {text!r}')
    return int(m.group(1))


def _ticket(text):
    m = re.fullmatch(r'#?(\d+)', text.strip())
    if not m:
        raise argparse.ArgumentTypeError(f'--ticket is a ticket number, not {text!r}')
    return int(m.group(1))


def path_of(notes, session):
    safe = re.sub(r'[^A-Za-z0-9._-]', '_', session)
    return os.path.join(folder(notes), f'{safe}.json')


def read(notes, session):
    try:
        with open(path_of(notes, session)) as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def write(notes, session, now):
    """Write the now-file whole (a temporary file renamed over it, so the board never reads half of one)."""
    os.makedirs(folder(notes), exist_ok=True)
    ignore = os.path.join(folder(notes), '.gitignore')
    if not os.path.exists(ignore):  # live state, not notes: never committed to the notes repo
        with open(ignore, 'w') as f:
            f.write('*\n')
    path = path_of(notes, session)
    tmp = f'{path}.tmp{os.getpid()}'
    with open(tmp, 'w') as f:
        json.dump(now, f, indent=1)
        f.write('\n')
    os.replace(tmp, path)
    return path


def _iso(epoch):
    return datetime.datetime.fromtimestamp(epoch, datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def parser():
    ap = argparse.ArgumentParser(prog='kf-now', description=__doc__.splitlines()[0],
                                 formatter_class=argparse.RawDescriptionHelpFormatter, epilog='\n'.join(__doc__.splitlines()[4:]))
    ap.add_argument('doing', help='what the session is doing now; or `pause "<what>"`, or `clear`')
    ap.add_argument('what', nargs='?', help='with pause: what the owner paused')
    ap.add_argument('--ticket', type=_ticket, help='the ticket (or spec) it is on')
    ap.add_argument('--next', default='', help='what comes next')
    ap.add_argument('--waits-on', type=_waits_on, help='owner, agent or a ticket number')
    ap.add_argument('--story', default='', help='"How you got here", one plain sentence')
    ap.add_argument('--how', default='', help='"What to do": the words or command to type, commands in backticks')
    ap.add_argument('--session', help="this session's name (default: its herdr agent name)")
    return ap


def main(argv=None, notes=NOTES, session=None, clock=time.time):
    ap = parser()
    a = ap.parse_args(argv)
    session = a.session or session or herdr_session()
    if not session:
        ap.error('no session name: run it inside herdr, or give --session NAME')
    at = _iso(clock())
    if a.doing == 'clear' and a.what is None:
        try:
            os.remove(path_of(notes, session))
        except FileNotFoundError:
            pass
        print(f'kf-now: {session} leads no more')
        return 0
    if a.doing == 'pause':
        if not a.what:
            ap.error('pause needs what the owner paused: kf-now pause "<what>"')
        now = read(notes, session) or {'session': session, 'doing': '', 'ticket': None, 'next': '', 'waits_on': None,
                                       'story': '', 'how': ''}
        now.update(session=session, at=at, paused=a.what)
        write(notes, session, now)
        print(f'kf-now: {session}: {a.what}: paused by you: say go to carry on')
        return 0
    if a.what is not None:
        ap.error(f'one "<doing>" only (quote it); got also {a.what!r}')
    if not a.doing.strip():
        ap.error('say what the session is doing')
    write(notes, session, {'session': session, 'at': at, 'doing': a.doing.strip(), 'ticket': a.ticket, 'next': a.next,
                           'waits_on': a.waits_on, 'story': a.story, 'how': a.how, 'paused': None})
    print(f'kf-now: {session}: {a.doing.strip()}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
