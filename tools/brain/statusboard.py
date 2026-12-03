"""The status board (#479, rebuilt by #501): a page on this laptop, open in a browser tab, that is a quest log for the
current Milestone: the main quest (the current objective and the milestone's paths and barriers), then one row of
Waits on you, Side quests and When you have a minute, then Agent activity and Checks. It keeps itself up to date with
no AI usage: a plain script reads herdr, the processes and the notes folder every 10 s and the tracker every two
minutes; the open tab swaps in new contents in place, keeping its scroll.

    python3 -I tools/brain/statusboard.py serve [--port 8479] [--open]   # serve on http://127.0.0.1:8479/
    python3 -I tools/brain/statusboard.py once [--out FILE]              # gather once and write the page (default: print)
    python3 -I tools/brain/statusboard.py install                        # start it at login (a systemd user service)

The board has two halves, the gatherer (every source into one snapshot, board_snapshot.py its written shape) and the
page builder (snapshot in, page out, no I/O), and one part per section and source, each a module with its own tests:

    board_now.py         the lead session's now-file and the current objective       (#505)
    board_quest.py       the milestone, its paths and barriers, each step's words    (#506)
    board_quest_page.py  the main quest drawn: icons, barriers, the treasure chest   (#507)
    board_checks.py      the running check, the allowance, the quick and full cards  (#496, #508)
    board_agents.py      Agent activity                                              (#509)
    board_asks.py        the strip, Waits on you, Side quests, When you have a minute (#510)
    board_sources.py     a source that cannot be read, and fixing it                 (#511)
    board_words.py       shared words: times (12-hour, US Central), escaping, what to say

This file is the shell: the Gatherer runs each part's `gather` (through board_sources.Keeper: a part that fails keeps its
last facts and its section says since when), one GraphQL call every two minutes made of each part's `graphql` fields, the page made of each
part's `section` and `CSS`, the in-place update and the server. Served on 127.0.0.1 only; the page holds tracker titles
and the notes' lines, never a key or a login.
"""
import argparse
import hashlib
import http.server
import json
import os
import subprocess
import sys
import threading
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # python3 -I leaves it off sys.path
import board_agents  # noqa: E402
import board_asks  # noqa: E402
import board_checks  # noqa: E402
import board_now  # noqa: E402
import board_quest  # noqa: E402
import board_quest_page  # noqa: E402
import board_snapshot as bs  # noqa: E402
import board_sources  # noqa: E402
from board_words import clock, e, iso  # noqa: E402
from common import DEFAULT_TEST_DIR  # noqa: E402

REPO_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
NOTES = os.path.expanduser('~/kaijuflow-notes')
RUNS = os.path.join(NOTES, 'brain-runs')
PORT = 8479
TRACKER_EVERY = 120  # seconds between gh calls (#501: GitHub every 2 minutes)
LOCAL_EVERY = 10  # seconds between reads of herdr, processes and notes (#501: every 10 seconds)
SERVICE = os.path.expanduser('~/.config/systemd/user/kf-statusboard.service')

# the parts the gatherer runs, in order (a later part may read what an earlier one put in the snapshot), and what each
# is called when it cannot be read
PARTS = (board_now, board_agents, board_quest, board_asks, board_checks)  # the quest reads the now-file and agents
SOURCE = {board_now: 'the now-file', board_quest: 'the milestone', board_agents: 'herdr', board_asks: 'the PRs',
          board_checks: 'the checks'}
FIX = {board_agents: 'read herdr again'}  # the board's own fix for a part, said on the page (else "read <it> again")


# ---------------------------------------------------------------------------------------------------------- gather

class GhError(Exception):
    pass


def gh(args, timeout=60):
    try:
        done = subprocess.run(['gh', *args], capture_output=True, text=True, timeout=timeout, cwd=REPO_DIR)
    except (OSError, subprocess.TimeoutExpired) as ex:
        raise GhError(str(ex)) from ex
    if done.returncode:
        raise GhError((done.stderr or done.stdout).strip()[:200] or f'gh exited {done.returncode}')
    return done.stdout


def repo_name(run_gh=gh):
    d = json.loads(run_gh(['repo', 'view', '--json', 'owner,name']))
    return f"{d['owner']['login']}/{d['name']}"


def tracker_query(repo, parts=PARTS):
    """The tracker's one GraphQL query: each part's top-level fields (`graphql(repo)`, each under its own alias)."""
    fields = ' '.join(f for p in parts if hasattr(p, 'graphql') for f in [p.graphql(repo)] if f)
    return f'query{{ {fields} rateLimit{{cost remaining}} }}'


def read_tracker(repo, run_gh=gh, parts=PARTS):
    """The tracker's answer (its `data`), each part's fields under its alias, in one gh GraphQL call."""
    try:
        answer = json.loads(run_gh(['api', 'graphql', '-f', f'query={tracker_query(repo, parts)}']))
    except json.JSONDecodeError as ex:
        raise GhError(f'gh did not print JSON ({ex})') from ex
    if answer.get('errors') and not answer.get('data'):
        raise GhError('; '.join(x.get('message', '?') for x in answer['errors'])[:200])
    return answer['data']


class Gatherer:
    """gather(): one snapshot (board_snapshot.py) of everything the board shows. gh is asked at most once every
    TRACKER_EVERY seconds. Every read goes through `keep` (board_sources.Keeper, #511): a source that fails keeps its
    last good facts, is said with since when in the `sources` fact, gets the board's own fix once, and an unknown
    cause a fixing agent (`start_agent`, its record in `fixes`; None: none). Each part's
    gather(ctx) reads this object: `tracker` (the last GraphQL answer, None before the first), `read_at` (when it
    was read), `clock`, `list_agents`,
    `list_worktrees` (the KaijuFlow repo's checkouts), `notes`, `runs`, `proc`, `test_dir`, and `kept` (a dict a part may keep its own last facts in)."""

    def __init__(self, run_gh=gh, clock=time.time, list_agents=None, notes=NOTES, runs=RUNS, proc='/proc',
                 test_dir=DEFAULT_TEST_DIR, parts=PARTS, list_worktrees=None, fixes=None, start_agent=None):
        self.run_gh, self.clock, self.list_agents = run_gh, clock, list_agents or board_agents.herdr_agents
        self.list_worktrees = list_worktrees or board_agents.worktrees
        self.notes, self.runs, self.proc, self.test_dir, self.parts = notes, runs, proc, test_dir, parts
        self.repo, self.tracker, self.tried_at, self.read_at = None, None, None, None
        self.kept, self.last = {}, {}
        self.keep = board_sources.Keeper(clock, state=fixes, start_agent=start_agent)

    def _tracker(self):
        if self.tried_at is not None and self.clock() - self.tried_at < TRACKER_EVERY:
            return
        self.tried_at = self.clock()

        def read():
            self.repo = self.repo or repo_name(self.run_gh)
            return read_tracker(self.repo, self.run_gh, self.parts)

        def restart():  # the board's own GitHub reader, afresh: the repository asked again
            self.repo = None
        try:
            self.tracker = self.keep.read('GitHub', read, restart, fix='restarted its GitHub reader', plain=(GhError,))
            self.read_at = self.tried_at
        except board_sources.Unread:
            pass  # the last answer stays

    def __call__(self):
        self._tracker()
        snap = bs.empty(iso(self.clock()), self.repo or '')
        errors = []
        for part in self.parts:
            name = SOURCE.get(part, part.__name__)
            try:
                got = self.keep.read(name, lambda: part.gather(self), fix=FIX.get(part))
                self.last[part] = (got, self.clock())
            except board_sources.Unread:
                got = self.last.get(part, ({}, None))[0]
            errors += got.get('errors', [])
            snap.update({k: v for k, v in got.items() if k != 'errors'})
        snap['errors'], snap['sources'] = errors, self.keep.fact()
        return snap


def service_gatherer():
    """The Gatherer the service runs: fixing agents started through kf-agent, recorded in the board's own state."""
    return Gatherer(fixes=board_sources.FIXES, start_agent=board_sources.kf_agent)


# ---------------------------------------------------------------------------------------------------------- the page

# the one palette (#501: light only; no orange, no yellow, no purple; gold only for what is done)
PALETTE = {'bg': '#ffffff', 'ink': '#14181f', 'muted': '#56606b', 'rule': '#d5dbe1', 'panel': '#f4f7f9',
           'gold': '#8a5a00', 'blue': '#1d4ed8', 'green': '#1b7a3a', 'magenta': '#b0168f', 'magenta-bg': '#fde6f5',
           'red': '#c01f3e',
           # the coin's, the lifted barrier's and the chest's golds (#507)
           'gold-deep': '#6b4500', 'gold-mid': '#d9a21b', 'gold-light': '#fbe7a1'}
GOLDS = {'8a5a00', '6b4500', 'd9a21b', 'fbe7a1'}  # the gold hues (orange-yellow hue, kept for done things only)

CSS = (':root{color-scheme:light;' + ''.join(f'--{k}:{v};' for k, v in PALETTE.items()) + '}' + '''
*{box-sizing:border-box;min-width:0}html,body{margin:0;overflow-x:clip}
body{background:var(--bg);color:var(--ink);font:18px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:inherit;text-decoration:underline;text-decoration-color:var(--muted);text-decoration-thickness:1px;text-underline-offset:3px}
code{font:16px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:var(--panel);border:1px solid var(--rule);
border-radius:5px;padding:1px 6px;overflow-wrap:anywhere}
.page{max-width:1320px;margin:0 auto;padding:20px max(3vw,16px) 64px}
h2{font-size:28px;line-height:1.2;margin:0 0 10px;font-weight:800}h3{font-size:20px;margin:0 0 8px}
small{font-size:.75em;color:var(--muted);font-weight:600;margin-left:.3em}
.quiet{color:var(--muted);font-style:italic}.hint{display:block;color:var(--muted);margin-top:3px}
.for{color:var(--ink);overflow-wrap:anywhere}.lede{color:var(--muted);margin:0 0 14px}
.kicker{display:block;font-size:15px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.sec{margin-top:44px;border-top:2px solid var(--ink);padding-top:16px}.quest{margin-top:16px;border-top:0}
.made{border-top:1px solid var(--rule);color:var(--muted);padding-top:12px;margin-top:56px}
''')
PART_CSS = ''.join(p.CSS for p in (board_quest_page, board_now, board_asks, board_agents, board_checks, board_sources))

# the page asks for news every 10 s and, when the facts changed, swaps the board's contents in place, keeping the
# scroll (#501, story 24); window.kfNews is the hook the tests call. Something that animates once ([data-once], class
# fresh: a barrier just lifted, #507) and was already on the page does not play again after a swap
SCRIPT = '''<script>
let stamp=%s;
window.kfNews=async function(){try{const r=await fetch('/stamp',{cache:'no-store'});const s=await r.json();
if(s.stamp===stamp)return false;const b=await fetch('/board',{cache:'no-store'});if(!b.ok)return false;const t=await b.text();
const x=window.scrollX,y=window.scrollY,seen=new Set([...document.querySelectorAll('[data-once]')].map(e=>e.dataset.once));
document.getElementById('board').innerHTML=t;window.scrollTo(x,y);stamp=s.stamp;tick();
document.querySelectorAll('[data-once].fresh').forEach(e=>{if(seen.has(e.dataset.once))e.classList.remove('fresh')});
return true}catch(e){return false}};
setInterval(window.kfNews,10000);
function dur(s){const p=n=>String(n).padStart(2,'0');return s<60?s+' s':s<3600?Math.floor(s/60)+' min '+p(s%%60)+' s':
Math.floor(s/3600)+' h '+p(Math.floor(s%%3600/60))+' min'}
function tick(){document.querySelectorAll('[data-since]').forEach(e=>{const t=Date.parse(e.dataset.since);
if(!isNaN(t))e.textContent=dur(Math.max(0,Math.floor((Date.now()-t)/1000)))});
document.querySelectorAll('[data-until]').forEach(e=>{const t=Date.parse(e.dataset.until);
if(!isNaN(t))e.textContent=dur(Math.max(0,Math.floor((t-Date.now())/1000)))})}
setInterval(tick,1000);
</script>'''


def board_html(snap):
    """The board's contents (what the page swaps in): the strip, any source not read, the sections, the facts' time."""
    said = board_sources.said  # each section says its sources not read, with since when (#511)
    return (board_asks.strip_html(snap) + '<div class="page">' + board_sources.errors_html(snap) + '<main>'
            + said(snap, ('GitHub', 'the now-file', 'the milestone'), board_quest_page.section(snap))
            + said(snap, ('GitHub', 'the PRs'), board_asks.section(snap))
            + said(snap, ('herdr',), board_agents.section(snap)) + said(snap, ('the checks',), board_checks.section(snap))
            + '</main>'
            + f'<p class="made">Facts as of {e(clock(snap["taken"]))}; the page asks for news every 10 s. Drawn by '
            'tools/brain/statusboard.py from gh, herdr and ~/kaijuflow-notes, with no AI usage. Served on this laptop only.'
            '</p></div>')


def page(snap, stamp=''):
    """The whole page from one snapshot: one HTML document, no outside files; no I/O."""
    return ('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width, initial-scale=1"><title>KaijuFlow status board</title>'
            f'<style>{CSS}{PART_CSS}</style></head><body><div id="board">{board_html(snap)}</div>'
            + SCRIPT % json.dumps(stamp) + '</body></html>')


# ---------------------------------------------------------------------------------------------------------- serving

class LivePage:
    """The latest page, its contents alone (for the in-place swap) and its stamp (a hash of the facts, the time left
    out), redrawn by refresh()."""

    def __init__(self, gather):
        self.gather, self.lock = gather, threading.Lock()
        self.html, self.board, self.stamp, self.taken = '', '', '', ''

    def refresh(self):
        snap = self.gather()
        facts = json.dumps({k: v for k, v in snap.items() if k != 'taken'}, sort_keys=True, default=str)
        stamp = hashlib.sha1(facts.encode()).hexdigest()[:16]
        doc, contents = page(snap, stamp), board_html(snap)
        with self.lock:
            self.html, self.board, self.stamp, self.taken = doc, contents, stamp, clock(snap['taken'])

    def loop(self, every=LOCAL_EVERY):
        while True:
            time.sleep(every)
            try:
                self.refresh()
            except Exception as ex:  # a bad minute must not stop the board; the next refresh tries again
                print(f'statusboard: refresh failed: {ex!r}', file=sys.stderr)


def make_server(live, port=PORT):
    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            host = (self.headers.get('Host') or '').rsplit(':', 1)[0]
            if host not in ('127.0.0.1', 'localhost'):  # another site's page reaching it through a renamed address
                self.send_error(403)
                return
            with live.lock:
                if self.path in ('/', '/index.html'):
                    body, kind = live.html.encode(), 'text/html; charset=utf-8'
                elif self.path == '/board':
                    body, kind = live.board.encode(), 'text/html; charset=utf-8'
                elif self.path == '/stamp':
                    body, kind = json.dumps({'stamp': live.stamp, 'taken': live.taken}).encode(), 'application/json'
                else:
                    self.send_error(404)
                    return
            self.send_response(200)
            self.send_header('Content-Type', kind)
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args):
            pass
    return http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler)


UNIT = '''[Unit]
Description=KaijuFlow status board (#479), http://127.0.0.1:{port}/

[Service]
ExecStart={python} -I {script} serve --port {port}
WorkingDirectory={repo}
Environment=PATH={path}
Restart=on-failure
RestartSec=30

[Install]
WantedBy=default.target
'''


def install(port):
    """Write and start a systemd user service that serves the board from this checkout at login."""
    os.makedirs(os.path.dirname(SERVICE), exist_ok=True)
    with open(SERVICE, 'w') as f:
        f.write(UNIT.format(port=port, python=sys.executable, script=os.path.abspath(__file__), repo=REPO_DIR,
                            path=os.environ.get('PATH', '/usr/bin:/bin')))
    for args in (['daemon-reload'], ['enable', '--now', 'kf-statusboard.service'], ['restart', 'kf-statusboard.service']):
        subprocess.run(['systemctl', '--user', *args], check=True)
    print(f'statusboard: installed {SERVICE}; serving http://127.0.0.1:{port}/ from {REPO_DIR}')


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = ap.add_subparsers(dest='cmd', required=True)
    s = sub.add_parser('serve', help='serve the board on 127.0.0.1 and keep it up to date')
    s.add_argument('--port', type=int, default=PORT)
    s.add_argument('--open', action='store_true', help='open it in the browser too')
    o = sub.add_parser('once', help='gather once and write the page')
    o.add_argument('--out', help='file to write (default: print it)')
    i = sub.add_parser('install', help='start it at login (systemd user service)')
    i.add_argument('--port', type=int, default=PORT)
    a = ap.parse_args(argv)
    if a.cmd == 'install':
        install(a.port)
        return 0
    live = LivePage(service_gatherer())
    live.refresh()
    if a.cmd == 'once':
        if a.out:
            with open(a.out, 'w') as f:
                f.write(live.html)
        else:
            sys.stdout.write(live.html)
        return 0
    try:
        server = make_server(live, a.port)
    except OSError as e:
        print(f'statusboard: cannot listen on 127.0.0.1:{a.port} ({e}); is it already running? '
              f'(systemctl --user status kf-statusboard)', file=sys.stderr)
        return 1
    threading.Thread(target=live.loop, daemon=True).start()
    url = f'http://127.0.0.1:{a.port}/'
    print(f'statusboard: serving {url}', flush=True)
    if a.open:
        subprocess.Popen(['xdg-open', url], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    server.serve_forever()


if __name__ == '__main__':
    sys.exit(main())
