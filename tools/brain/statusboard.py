"""The status board (#479): a page on this laptop, open in a browser tab, that says in diagrams what waits on the owner,
what is running, what is held back and by what, where each open PR stands, each spec's tickets, the Road to the Beta
(map #484), the latest real-use checks and what happened today. It keeps itself up to date with no AI usage: a plain
script reads herdr and the notes folder every 15 s and the tracker every two minutes, and redraws the page; the open tab reloads
itself when the facts change.

    python3 -I tools/brain/statusboard.py serve [--port 8479] [--open]   # serve on http://127.0.0.1:8479/
    python3 -I tools/brain/statusboard.py once [--out FILE]              # gather once and write the page (default: print)
    python3 -I tools/brain/statusboard.py install                        # start it at login (a systemd user service)

It reads only: `gh` (one GraphQL batch every two minutes: the build map #183 and the Road #484 with their sub-issues and
blocking links, open specs, open PRs and their CI, today's merges and closings), `herdr agent list`, the running
processes' command lines and start times, ~/kaijuflow-notes (the handoff note, progress files, check folders with a
running check's progress.log, #496, and the stand-in's logs), and in the test folder the key file's daily limits and
KaijuFlow's indexer switches (the allowance, as `brainrun.py usage` reads it: never a request to an indexer, never a
key on the page). No model, no Claude session. Served on 127.0.0.1 only; the page holds tracker titles and the note's lines, never a key or a login.
When a source cannot be read the page says so and keeps that source's last good facts.
"""
import argparse
import datetime
import hashlib
import html
import http.server
import json
import os
import re
import subprocess
import sys
import threading
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # python3 -I leaves it off sys.path
import allowance  # noqa: E402
import brainrun  # noqa: E402
import checkkinds  # noqa: E402
from common import DEFAULT_TEST_DIR  # noqa: E402

REPO_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
NOTES = os.path.expanduser('~/kaijuflow-notes')
NOTE = os.path.join(NOTES, 'NEXT_SESSION.md')
RUNS = os.path.join(NOTES, 'brain-runs')
PORT = 8479
BUILD_MAP = 183  # the build map (frontier.DEFAULT_PARENT)
ROAD_MAP = 484  # the Road to the Beta (Wayfinder map)
TRACKER_EVERY = 120  # seconds between gh batches: one costs about 23 of GraphQL's 5000 points an hour
LOCAL_EVERY = 15  # seconds between reads of herdr, processes and notes
PROGRESS_AGE = 12 * 3600  # a progress file older than this belongs to no running agent
OWNER_LABELS = {'ready-for-human': 'a live step: needs your go', 'wayfinder:grilling': 'a grilling: you talk it through',
                'needs-info': 'needs your answer', 'needs-triage': 'needs sorting (triage)'}
IDEA = 'idea'  # the label of an owner's "note to self" idea (rules.md)
SERVICE = os.path.expanduser('~/.config/systemd/user/kf-statusboard.service')


# ---------------------------------------------------------------------------------------------------------- words

def plain(md):
    """Markdown to plain words: links to their text, emphasis and code marks dropped, spaces folded."""
    s = re.sub(r'!?\[([^\]]*)\]\([^)]*\)', r'\1', md)
    s = re.sub(r'[*_`]{1,3}', '', s)
    return ' '.join(s.split())


def first_sentence(text, limit=160):
    """The first sentence of three words or more (a lone label such as "KaijuFlow." is skipped), cut at `limit`."""
    parts = re.split(r'(?<=[.!?])\s+(?=[A-Z"“(#])', text)
    s = next((x for x in parts if len(x.split()) >= 3), parts[0])
    return s if len(s) <= limit else s[:limit].rstrip() + '…'


def purpose(body, limit=160):
    """What a ticket is for, in one sentence: the first paragraph under a "What" heading (or that list's first item),
    else the first plain paragraph (a "Part of #…" line, other lists, tables and code left out)."""
    text = re.sub(r'<!--.*?-->', '', body or '', flags=re.S)
    found, heading = [], None
    for para in re.split(r'\n\s*\n', text):
        lines = [ln for ln in para.strip().splitlines() if ln.strip()]
        while lines and lines[0].lstrip().startswith('#'):
            heading = lines.pop(0).lstrip('#').strip().lower()
        if not lines or lines[0].lstrip().startswith(('|', '```', '>')):
            continue
        if lines[0].lstrip().startswith(('- ', '* ', '1. ')):
            if not (heading or '').startswith('what'):
                continue
            lines = [re.sub(r'^\s*([-*]|1\.)\s+', '', lines[0])]
        p = plain(' '.join(lines))
        if len(p.split()) < 3 or re.match(r'(Part of|From the retro|Parent)\b', p):
            continue
        found.append((heading or '', p))
    pick = next((p for h, p in found if h.startswith('what')), None) or (found[0][1] if found else '')
    return first_sentence(pick, limit) if pick else ''


def section_of(body, name):
    """The text under a `## name` heading of a markdown body, up to the next `## `."""
    m = re.search(rf'^##\s+{re.escape(name)}\s*$(.*?)(?=^##\s|\Z)', body or '', re.M | re.S)
    return m.group(1).strip() if m else ''


def when(iso):
    """A UTC ISO time as a datetime in local time (None when unreadable)."""
    try:
        return datetime.datetime.fromisoformat(str(iso).replace('Z', '+00:00')).astimezone()
    except ValueError:
        return None


def hm(iso):
    t = when(iso)
    return t.strftime('%H:%M') if t else ''


def ago(iso, now_iso):
    t, now = when(iso), when(now_iso)
    if not t or not now:
        return ''
    m = int((now - t).total_seconds() // 60)
    return 'just now' if m < 1 else f'{m} min ago' if m < 60 else f'{m // 60} h ago' if m < 48 * 60 else f'{m // 1440} days ago'


# ---------------------------------------------------------------------------------------------------------- gather

class GhError(Exception):
    pass


def gh(args, timeout=60):
    try:
        done = subprocess.run(['gh', *args], capture_output=True, text=True, timeout=timeout, cwd=REPO_DIR)
    except (OSError, subprocess.TimeoutExpired) as e:
        raise GhError(str(e)) from e
    if done.returncode:
        raise GhError((done.stderr or done.stdout).strip()[:200] or f'gh exited {done.returncode}')
    return done.stdout


TICKET = ('number title body state url closedAt labels(first:10){nodes{name}} assignees(first:3){nodes{login}} '
          'blockedBy(first:10){nodes{number title state}}')
QUERY = '''query($owner:String!,$name:String!,$build:Int!,$road:Int!,$specs:String!,$info:String!,$loose:String!,
$merged:String!,$closed:String!){
 repository(owner:$owner,name:$name){
  build: issue(number:$build){%(t)s subIssues(first:100){nodes{%(t)s}}}
  road: issue(number:$road){%(t)s subIssues(first:100){nodes{%(t)s}}}
  pullRequests(states:OPEN,first:30,orderBy:{field:UPDATED_AT,direction:DESC}){nodes{number title body isDraft
   headRefName baseRefName mergeable updatedAt url closingIssuesReferences(first:5){nodes{number title}}
   commits(last:1){nodes{commit{statusCheckRollup{state}}}}}}
 }
 specs: search(type:ISSUE,query:$specs,first:10){nodes{...on Issue{%(t)s subIssues(first:50){nodes{%(t)s}}}}}
 info: search(type:ISSUE,query:$info,first:20){nodes{...on Issue{%(t)s}}}
 loose: search(type:ISSUE,query:$loose,first:40){nodes{...on Issue{%(t)s}}}
 merged: search(type:ISSUE,query:$merged,first:50){nodes{...on PullRequest{number title mergedAt}}}
 closed: search(type:ISSUE,query:$closed,first:50){nodes{...on Issue{number title closedAt stateReason}}}
 rateLimit{cost remaining}
}''' % {'t': TICKET}


def normalise_issue(n):
    """A GraphQL issue as the board reads it (states lower case, nested nodes flattened)."""
    return {'number': n['number'], 'title': n['title'], 'state': n['state'].lower(),
            'labels': [lb['name'] for lb in n['labels']['nodes']], 'assignees': [a['login'] for a in n['assignees']['nodes']],
            'blocked_by': [{'number': b['number'], 'title': b['title'], 'state': b['state'].lower()}
                           for b in n['blockedBy']['nodes']],
            'purpose': purpose(n.get('body')), 'body': n.get('body') or '', 'url': n['url'], 'closed_at': n.get('closedAt'),
            'sub_issues': [normalise_issue(s) for s in (n.get('subIssues') or {}).get('nodes', [])]}


def read_tracker(repo, run_gh=gh, today=None):
    """maps, specs, others (needs-info issues and open issues on no map), prs and today's merges and closings, in one gh
    GraphQL call."""
    owner, name = repo.split('/')
    today = today or datetime.datetime.now().astimezone().replace(hour=0, minute=0, second=0, microsecond=0).isoformat()
    args = ['api', 'graphql', '-f', f'query={QUERY}', '-f', f'owner={owner}', '-f', f'name={name}',
            '-F', f'build={BUILD_MAP}', '-F', f'road={ROAD_MAP}', '-f', f'specs=repo:{repo} is:issue is:open label:spec',
            '-f', f'info=repo:{repo} is:issue is:open label:needs-info',
            '-f', f'loose=repo:{repo} is:issue is:open no:parent-issue -label:spec',
            '-f', f'merged=repo:{repo} is:pr is:merged merged:>={today}',
            '-f', f'closed=repo:{repo} is:issue is:closed closed:>={today}']
    try:
        answer = json.loads(run_gh(args))
    except json.JSONDecodeError as e:
        raise GhError(f'gh did not print JSON ({e})') from e
    if answer.get('errors') and not answer.get('data'):
        raise GhError('; '.join(e.get('message', '?') for e in answer['errors'])[:200])
    data = answer['data']
    r = data['repository']
    maps = {str(BUILD_MAP): normalise_issue(r['build'])} if r.get('build') else {}
    specs = [normalise_issue(n) for n in data['specs']['nodes'] if n]
    if r.get('road') and not any(s['number'] == ROAD_MAP for s in specs):
        specs.append(normalise_issue(r['road']))
    prs = []
    for p in r['pullRequests']['nodes']:
        commits = p['commits']['nodes']
        rollup = commits[0]['commit']['statusCheckRollup'] if commits else None
        prs.append({'number': p['number'], 'title': p['title'], 'draft': p['isDraft'], 'head': p['headRefName'],
                    'base': p['baseRefName'], 'mergeable': p['mergeable'], 'ci': rollup['state'] if rollup else None,
                    'updated': p['updatedAt'], 'purpose': purpose(p.get('body')), 'url': p['url'],
                    'closes': [{'number': c['number'], 'title': c['title']} for c in p['closingIssuesReferences']['nodes']]})
    events = [{'when': n['mergedAt'], 'kind': 'merged', 'number': n['number'], 'title': n['title']}
              for n in data['merged']['nodes'] if n]
    events += [{'when': n['closedAt'], 'kind': 'closed' if n.get('stateReason') != 'NOT_PLANNED' else 'dropped',
                'number': n['number'], 'title': n['title']} for n in data['closed']['nodes'] if n]
    others = {n['number']: normalise_issue(n) for n in data['info']['nodes'] + data['loose']['nodes'] if n}
    return {'maps': maps, 'specs': specs, 'others': list(others.values()),
            'prs': prs, 'today_gh': events, 'rate': data.get('rateLimit')}


def read_note(text):
    """The handoff note's headline (its title's last part), "Next command" and "For the owner" lines."""
    first = text.splitlines()[0] if text else ''
    m = re.search(r'\(([^)]*)\)\s*$', first)
    headline = m.group(1).split(';')[-1].strip() if m else ''
    code = re.search(r'```[^\n]*\n(.*?)```', section_of(text, 'Next command'), re.S)
    owner = [plain(m.group(2)) if m.group(1).lower().rstrip(':') == 'for the owner' else plain(f'{m.group(1)} {m.group(2)}')
             for m in re.finditer(r'^\s*[-*]\s+\*\*([^*]*\bfor the owner\b[^*]*?):?\*\*:?\s*(.+)$', text, re.M | re.I)]
    return {'headline': headline, 'next_command': code.group(1).strip() if code else '', 'for_owner': owner}


def read_checks(root=RUNS, limit=20):
    """The newest real-use check folders, newest first: kind, start, verdict and the report's first line."""
    try:
        names = sorted(os.listdir(root), reverse=True)
    except OSError:
        return []
    out = []
    for name in names:
        folder = os.path.join(root, name)
        try:
            with open(os.path.join(folder, 'meta.json')) as f:
                meta = json.load(f)
        except (OSError, ValueError):
            continue
        if not isinstance(meta, dict) or meta.get('kind') not in checkkinds.NAMES:
            continue
        line = ''
        try:
            with open(os.path.join(folder, 'report.md')) as f:
                line = next((plain(ln) for ln in f if ln.strip() and not ln.startswith('#')), '')
        except OSError:
            pass
        out.append({'folder': name, 'kind': meta['kind'], 'started': meta.get('started') or '',
                    'verdict': meta.get('verdict'), 'line': line})
        if len(out) >= limit:
            break
    return out


SKIP_DIRS = {'.git', 'brain-runs', 'recordings', 'sources', 'node_modules', 'archive'}


def read_progress(root=NOTES, max_age_s=PROGRESS_AGE, now=None):
    """Progress files (`<name>-progress.md`, rules.md "Long agents keep a progress file") changed lately: file, time,
    last line."""
    now = now or time.time()
    out = []
    for top, dirs, files in os.walk(root):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS and top.count(os.sep) - root.count(os.sep) < 3]
        for f in files:
            if not f.endswith('-progress.md'):
                continue
            path = os.path.join(top, f)
            try:
                mtime = os.path.getmtime(path)
                if now - mtime > max_age_s:
                    continue
                with open(path, errors='replace') as fh:
                    lines = [ln for ln in fh.read().splitlines() if ln.strip()]
            except OSError:
                continue
            last = plain(re.sub(r'^\s*([-*]|\d+\.)\s+', '', lines[-1])) if lines else ''
            out.append({'file': f, 'updated': datetime.datetime.fromtimestamp(mtime, datetime.timezone.utc)
                        .strftime('%Y-%m-%dT%H:%M:%SZ'), 'last': first_sentence(last, 200)})
    return sorted(out, key=lambda p: p['updated'], reverse=True)


def agents_from(listing, progress):
    """herdr's agents with each one's task (its terminal title) and its progress file, when one is named after it."""
    out = []
    for a in (listing.get('result') or {}).get('agents', []):
        name = a.get('name') or ''
        prog = next((p for p in progress if p['file'][:-len('-progress.md')] == name), None) or next(
            (p for p in progress if name and (name in p['file'] or p['file'][:-len('-progress.md')] in name)), None)
        out.append({'name': name, 'status': a.get('agent_status') or '', 'task': a.get('terminal_title_stripped') or '',
                    'cwd': a.get('cwd') or '', 'progress': prog})
    return out


# --------------------------------------------------------------------------- a running check (#496)

PROGRESS = brainrun.PROGRESS  # a check's lines as it goes, in its folder (formats.md, "Check folder")
CLK_TCK = os.sysconf('SC_CLK_TCK')  # /proc/<pid>/stat counts a process's start in these after boot
CHECK_CMD = re.compile(r'^\S*python3?\S* .*brainrun\.py (check|drill)\b(.*)')
IMAGE_BUILD = re.compile(rf'^\S*docker build .*-t {re.escape(brainrun.IMAGE)}(?!\S)')  # brainrun.build_image (--rebuild-image)
LINE = re.compile(r'^(\d\d):(\d\d):(\d\d) \[(\d+)/(\d+|\?)\] (.*)$')  # brainrun.line_prefix and the text
STEPS = sorted(brainrun.PROGRESS_STEPS, key=len, reverse=True)  # longest first: a `> ` line names one
FOLDER_START = re.compile(r'^(\d{4}-\d\d-\d\dT\d{6}Z)-')  # brainreport.create_run_dir's name
ENDED_SHOWN = 12 * 3600  # how long the board shows a check that ended (or was cut off) in Right now


def processes(proc='/proc'):
    """[(pid, command line)] of the running processes, this one left out."""
    out = []
    try:
        pids = [p for p in os.listdir(proc) if p.isdigit() and int(p) != os.getpid()]
    except OSError:
        return out
    for pid in pids:
        try:
            with open(os.path.join(proc, pid, 'cmdline'), 'rb') as f:
                out.append((pid, f.read().replace(b'\0', b' ').decode(errors='replace').strip()))
        except OSError:
            continue
    return out


def started_at(proc, pid):
    """When a process started (an epoch), from its stat and the boot time; None when it cannot be read."""
    try:
        with open(os.path.join(proc, pid, 'stat')) as f:
            ticks = int(f.read().rsplit(')', 1)[1].split()[19])
        with open(os.path.join(proc, 'stat')) as f:
            boot = int(next(ln.split()[1] for ln in f if ln.startswith('btime ')))
    except (OSError, ValueError, IndexError, StopIteration):
        return None
    return boot + ticks / CLK_TCK


def _iso(t):
    return datetime.datetime.fromtimestamp(t, datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def _folder_start(name):
    """When a check folder was made, from its name (an aware datetime); None when its name's time is no date."""
    m = FOLDER_START.match(name)
    try:
        return datetime.datetime.strptime(m.group(1), '%Y-%m-%dT%H%M%SZ').replace(tzinfo=datetime.timezone.utc) if m else None
    except ValueError:
        return None


def _no_progress():
    """What read_progress_log gives before a check's first line: nothing done, no step, no ending."""
    return {'folder': None, 'kind': None, 'done': 0, 'planned': None, 'titles_done': 0, 'titles_drawn': None, 'title': None,
            'step': None, 'step_at': None, 'lines': [], 'result': None, 'exit': None, 'ended': None, 'ended_at': None,
            'folder_started': None}


def read_progress_log(folder):
    """A check folder's progress file (#496) read: kind, plays done and planned, drawn titles done and drawn
    (brainrun.titles_line), the step running now with its title and the time it started, the finished lines (newest
    first) and, once it ended, its result, exit and headline. A line's time is the UTC clock time; its date is the
    folder's start date, a day later once the clock went past midnight. None when the folder has no progress file."""
    try:
        with open(os.path.join(folder, PROGRESS), errors='replace') as f:
            raw = f.read().splitlines()
    except OSError:
        return None
    start = _folder_start(os.path.basename(folder))
    out = dict(_no_progress(), folder=os.path.basename(folder), folder_started=_iso(start.timestamp()) if start else None)
    day = start
    for line in raw:
        m = LINE.match(line)
        if not m:
            continue
        h, mi, se, done, planned, text = m.groups()
        at = None
        if day:
            at = day.replace(hour=int(h), minute=int(mi), second=int(se))
            if at < day - datetime.timedelta(minutes=1):  # past midnight
                at += datetime.timedelta(days=1)
            day = at
        out['done'], out['planned'] = int(done), None if planned == '?' else int(planned)
        line_at = _iso(at.timestamp()) if at else None
        started = ' ' + brainrun.STARTED
        if text.endswith(started) and text[:-len(started)] in checkkinds.NAMES:
            out['kind'] = text[:-len(started)]
        elif text.startswith(brainrun.STEP):
            rest = text[len(brainrun.STEP):]
            name = next((n for n in STEPS if rest == n or rest.startswith(n + ': ')), None)
            out['step'], out['title'] = (name, rest[len(name) + 2:] or None) if name else (rest, None)
            out['step_at'] = line_at
        elif titles := brainrun.read_titles(text):
            out['titles_done'], out['titles_drawn'] = titles
        elif ending := brainrun.read_ended(text):
            out['result'], out['exit'], out['ended'] = ending
            out['ended_at'], out['step'], out['title'], out['step_at'] = line_at, None, None, None
        else:
            out['lines'].insert(0, line)
    return out


def read_check(runs=RUNS, proc='/proc', now=None):
    """The check running now, or the last one if it ended lately (#496), for Right now: its `state`
    (`starting`: its command runs and its folder is not made yet, in its `preflight` or its `image build`; `running`;
    `ended`; `cut off`: its command is gone and no ending was written), `kind`, `folder`, `started` (the command's start,
    else the folder's), what read_progress_log reads. None when no check runs and none ended in the last ENDED_SHOWN."""
    now = now or time.time()
    procs = processes(proc)
    cmd = next(((pid, m) for pid, c in procs for m in [CHECK_CMD.search(c)] if m), None)
    newest = None
    try:
        names = sorted((n for n in os.listdir(runs) if FOLDER_START.match(n)), reverse=True)
    except OSError:
        names = []
    for name in names:
        newest = read_progress_log(os.path.join(runs, name))
        if newest:
            break
    if cmd:
        pid, m = cmd
        began = started_at(proc, pid)
        args = m.group(2).split()
        kind = checkkinds.DRILL if m.group(1) == 'drill' else checkkinds.FULL if '--full' in args else checkkinds.QUICK
        # the newest folder is this check's when it was made after the command started; when either time cannot be read,
        # when it has no ending yet
        made = newest and _folder_start(newest['folder'])
        mine = newest and (newest['ended'] is None if began is None or made is None else made.timestamp() >= began - 5)
        if not mine:
            building = any(IMAGE_BUILD.search(c) for _, c in procs)
            return dict(_no_progress(), state='starting', kind=kind, started=_iso(began) if began else None,
                        step='image build' if building else 'preflight')
        return dict(newest, state='running', kind=newest['kind'] or kind,
                    started=_iso(began) if began else newest['folder_started'])
    if not newest:
        return None
    try:
        changed = os.path.getmtime(os.path.join(runs, newest['folder'], PROGRESS))
    except OSError:
        return None
    if now - changed > ENDED_SHOWN:
        return None
    return dict(newest, state='ended' if newest['ended'] is not None else 'cut off', started=newest['folder_started'])


# --------------------------------------------------------------------------- the indexer allowance (#496)

def _reset_words(row):
    if row['reset'] == allowance.ROLLING:
        return 'rolling: the last 24 hours'
    return f"daily at {row['reset']} {row['timezone']}, last at {_iso(row['since'].timestamp())}"


def _frees(row):
    """A rolling allowance's {kind: when its oldest counted request turns 24 hours old and one frees up (an ISO time), or
    None when none is counted}; None for one that resets at a clock time (all of it frees up then)."""
    if row['reset'] != allowance.ROLLING:
        return None
    return {kind: _iso((t + datetime.timedelta(hours=24)).timestamp()) if t else None for kind, t in row['oldest'].items()}


def read_allowance(test_dir=DEFAULT_TEST_DIR, runs=RUNS, now=None):
    """The indexer allowance as `brainrun.py usage` reads it (allowance.rows: the key file's limits and the stand-in's
    requests since each indexer's reset, from files alone: no request to any indexer), for the indexers switched on in
    KaijuFlow's test copy (all of the key file's when its config cannot be read), each backup marked; and what a quick
    and a full check need (brainrun.check_need) with whether each fits, as the preflight judges it
    (brainrun.allowance_problems: its sentences when not)."""
    now = datetime.datetime.fromtimestamp(now or time.time(), datetime.timezone.utc)
    cfg = {'test_dir': test_dir, 'runs_root': runs, 'key_file': None}
    found, problem = allowance.rows(cfg, now)
    io = brainrun.RealIO(cfg)
    rep, readable, _ = brainrun.setup_problems(cfg, io)
    on = {allowance.norm(slug) for s in readable for slug in rep['enabled'][s]} if readable else None
    backups = {allowance.norm(slug) for slug in brainrun.backup_slugs(rep, readable)}
    shown = [dict({k: v for k, v in r.items() if k not in ('since', 'timezone', 'oldest')}, reset=_reset_words(r),
                  frees=_frees(r), backup=r['slug'] in backups) for r in found or [] if on is None or r['slug'] in on]
    left = {r['slug']: {kind: r[kind]['left'] for kind in allowance.KINDS} for r in found or []}

    class Left:  # the allowance just read, as the preflight asks for it
        def allowance_left(self):
            return (None, problem) if problem else (left, None)
    needs = []
    for kind, full in ((checkkinds.QUICK, False), (checkkinds.FULL, True)):
        want, as_backup = brainrun.check_need({'full_check': full})
        why = brainrun.allowance_problems({'full_check': full}, Left(), rep, readable)
        needs.append({'kind': kind, 'search': want['search'], 'download': want['download'], 'backup': as_backup,
                      'fits': not why, 'why': [str(w) for w in why]})
    return {'rows': shown, 'problem': problem, 'needs': needs, 'switched': on is not None}


RUNNING = (  # (a pattern of a command line, what the board calls it)
    (CHECK_CMD, 'A real-use check (brainrun.py)'),
    (re.compile(r'^\S*bash \S*tests/integration/run-ci\.sh'), 'Integration suites'),
    (re.compile(r'^\S*bash \S*tests/a4/run-ci\.sh'), 'A4 suites'),
    (re.compile(r'^\S*bash \S*tools/brain/check\.sh'), 'Brain tools check'),
)


def running_now(proc='/proc'):
    """Checks and suites running now, from the processes' command lines (one line per kind)."""
    seen = {}
    for _, cmd in processes(proc):
        for pattern, what in RUNNING:
            m = pattern.search(cmd)
            if m and what not in seen:
                seen[what] = {'what': what, 'detail': ' '.join(m.groups()).strip()[:80] if m.groups() else ''}
    return list(seen.values())


def herdr_agents():
    done = subprocess.run(['herdr', 'agent', 'list'], capture_output=True, text=True, timeout=10)
    if done.returncode:
        raise OSError((done.stderr or done.stdout).strip()[:200] or 'herdr agent list failed')
    return json.loads(done.stdout)


def repo_name(run_gh=gh):
    d = json.loads(run_gh(['repo', 'view', '--json', 'owner,name']))
    return f"{d['owner']['login']}/{d['name']}"


class Gatherer:
    """gather(): one snapshot of everything the board shows. gh is asked at most once every TRACKER_EVERY seconds; a source that
    fails keeps its last good facts and adds one line to `errors`."""

    def __init__(self, run_gh=gh, clock=time.time, list_agents=None, note=NOTE, notes=NOTES, runs=RUNS, proc='/proc',
                 test_dir=DEFAULT_TEST_DIR):
        self.run_gh, self.clock, self.list_agents = run_gh, clock, list_agents or herdr_agents
        self.note, self.notes, self.runs, self.proc, self.test_dir = note, notes, runs, proc, test_dir
        self.repo, self.tracker, self.tried_at, self.read_at, self.tracker_error = None, None, None, None, None
        self.check, self.check_at = None, None  # the running check as last read, and when (#496)

    def _tracker(self):
        if self.tried_at is not None and self.clock() - self.tried_at < TRACKER_EVERY:
            return
        self.tried_at = self.clock()
        try:
            self.repo = self.repo or repo_name(self.run_gh)
            self.tracker, self.read_at, self.tracker_error = read_tracker(self.repo, self.run_gh), self.tried_at, None
        except (GhError, KeyError, TypeError, ValueError) as e:
            had = f'; showing what it said at {time.strftime("%H:%M", time.localtime(self.read_at))}' if self.tracker else ''
            self.tracker_error = f'GitHub: could not read ({e}){had}'

    def __call__(self):
        self._tracker()
        errors = [self.tracker_error] if self.tracker_error else []
        progress = read_progress(self.notes, now=self.clock())
        agents = []
        try:
            agents = agents_from(self.list_agents(), progress)
        except (OSError, ValueError, subprocess.TimeoutExpired) as e:
            errors.append(f'herdr: could not list the agents ({e})')
        note = {'headline': '', 'next_command': '', 'for_owner': []}
        try:
            with open(self.note) as f:
                note = read_note(f.read())
        except OSError as e:
            errors.append(f'Handoff note: {e}')
        checks = read_checks(self.runs)
        try:
            limits = read_allowance(self.test_dir, self.runs, self.clock())
        except Exception as e:  # noqa: BLE001  (a test folder half written must not stop the board)
            limits = None
            errors.append(f'Indexer allowance: could not read ({type(e).__name__}: {e})')
        try:
            self.check, self.check_at = read_check(self.runs, self.proc, self.clock()), self.clock()
        except Exception as e:  # noqa: BLE001  (a check folder half written or oddly named must not stop the board)
            had = f'; showing what it said at {time.strftime("%H:%M", time.localtime(self.check_at))}' if self.check_at else ''
            errors.append(f'Running check: could not read ({type(e).__name__}: {e}){had}')
        t = self.tracker or {'maps': {}, 'specs': [], 'others': [], 'prs': [], 'today_gh': []}
        now = datetime.datetime.fromtimestamp(self.clock()).astimezone()
        midnight = now.replace(hour=0, minute=0, second=0, microsecond=0)
        today = list(t['today_gh']) + [
            {'when': c['started'], 'kind': 'check', 'number': None, 'title': f"{checkkinds.NAMES[c['kind']]}: {c['line']}"}
            for c in checks if (when(c['started']) or midnight) > midnight]
        return {'taken': now.astimezone(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
                'repo': self.repo or '', 'maps': t['maps'], 'specs': t['specs'], 'others': t['others'],
                'prs': t['prs'], 'today': today, 'agents': agents, 'running': running_now(self.proc), 'checks': checks,
                'check': self.check, 'allowance': limits,
                'note': note, 'errors': errors}


# ---------------------------------------------------------------------------------------------------------- the board

def is_spec(t):
    return 'spec' in t['labels']


def open_blockers(t):
    return [b for b in t['blocked_by'] if b['state'] == 'open']


def owner_label(t):
    return next((OWNER_LABELS[lb] for lb in t['labels'] if lb in OWNER_LABELS), None)


def ticket_state(t):
    """done, blocked, working, owner or ready."""
    if t['state'] != 'open':
        return 'done'
    if open_blockers(t):
        return 'blocked'
    if t['assignees']:
        return 'working'
    return 'owner' if owner_label(t) else 'ready'


STATE_WORDS = {'done': 'done', 'blocked': 'held back', 'working': 'being worked on', 'owner': 'needs you',
               'ready': 'free to start', 'outside': 'from another map', 'pending': 'not yet specified',
               'goal': 'the destination'}  # the one home of a box's state words: graphs, key and cards


def all_tickets(snap):
    """Every ticket the snapshot knows, by number: the maps' and specs' sub-issues, the specs, and the others (needs-info
    issues and open issues on no map)."""
    out = {}

    def add(t):
        if t['number'] not in out or not out[t['number']].get('sub_issues'):
            out[t['number']] = t
        for s in t.get('sub_issues') or []:
            if s['number'] not in out:
                out[s['number']] = s
    for m in snap.get('maps', {}).values():
        add(m)
    for s in snap.get('specs', []):
        add(s)
    for t in snap.get('others', []):
        add(t)
    return out


def pr_stage(pr):
    """(stage, reasons it is stuck): building (a draft: building, review, fix-up), ci, or merge."""
    stuck = []
    if pr['mergeable'] == 'CONFLICTING':
        stuck.append(f"conflicts with {pr['base']}: needs {pr['base']} merged in")
    if pr['ci'] in ('FAILURE', 'ERROR'):
        stuck.append('CI is red')
    if pr['draft']:
        return 'building', stuck
    if pr['ci'] == 'SUCCESS' and pr['mergeable'] != 'CONFLICTING':
        return 'merge', stuck
    return ('ci' if pr['ci'] != 'SUCCESS' else 'merge'), stuck


def board(snap):
    """What the page shows, worked out from one snapshot; no I/O."""
    tickets = all_tickets(snap)
    # an owner's idea (`idea`, rules.md "Note to self is an idea for later") is no work until the owner picks it up
    work = [t for t in tickets.values() if t['state'] == 'open' and not is_spec(t) and IDEA not in t['labels']]
    prs_for = {}
    for pr in snap.get('prs', []):
        for c in pr['closes']:
            prs_for.setdefault(c['number'], pr)

    def where(n):
        """A blocker's own state in a few words."""
        t = tickets.get(n)
        pr = prs_for.get(n)
        if pr:
            stage, stuck = pr_stage(pr)
            return f"PR #{pr['number']}: " + ('; '.join(stuck) if stuck else {'building': 'being built',
                                                                              'ci': 'CI running', 'merge': 'ready to merge'}[stage])
        if not t:
            return ''
        if t['state'] != 'open':
            return 'done'
        if is_spec(t) and t.get('sub_issues'):
            subs = t['sub_issues']
            return f"a spec: {sum(1 for x in subs if x['state'] != 'open')} of {len(subs)} tickets done"
        held = open_blockers(t)
        if held:
            return 'itself held back by ' + ', '.join(f"#{b['number']}" for b in held)
        return 'being worked on' if t['assignees'] else (owner_label(t) or 'free to start')

    owner = []
    for a in snap.get('agents', []):
        if a['status'] == 'blocked':
            owner.append({'kind': 'agent', 'head': f"Agent {a['name']} is waiting for your answer",
                          'text': a['task'], 'hint': 'Its herdr pane holds the question.'})
    seen = set()
    for t in sorted(work, key=lambda t: t['number']):
        if ticket_state(t) == 'owner' and t['number'] not in seen:
            seen.add(t['number'])
            owner.append({'kind': 'ticket', 'head': f"#{t['number']} {t['title']}", 'text': t['purpose'],
                          'hint': owner_label(t), 'url': t['url']})
    for line in snap.get('note', {}).get('for_owner', []):
        owner.append({'kind': 'note', 'head': 'From the handoff note', 'text': line, 'hint': ''})
    nxt = snap.get('note', {}).get('next_command')

    gates = {}
    for t in work:
        held = open_blockers(t)
        if held:
            key = tuple(sorted(b['number'] for b in held))
            g = gates.setdefault(key, {'blockers': [{'number': b['number'], 'title': (tickets.get(b['number']) or b)['title'],
                                                     'where': where(b['number'])} for b in sorted(held, key=lambda b: b['number'])],
                                       'held': []})
            g['held'].append(t)
    held_n = {t['number'] for t in work if open_blockers(t)}
    spec_of = {sub['number']: s['number'] for s in snap.get('specs', []) if s['number'] != ROAD_MAP
               for sub in s.get('sub_issues') or []}
    links = []  # a ticket held only by held tickets of its own spec: a link further along that spec's chain, drawn under Specs
    for key in list(gates):
        t = gates[key]['held'][0]
        if (len(gates[key]['held']) == 1 and all(n in held_n for n in key) and t['number'] in spec_of
                and all(spec_of.get(n) == spec_of[t['number']] for n in key)):
            links.append((gates.pop(key)['held'][0], key))
    gates = sorted(gates.values(), key=lambda g: (-len(g['held']), g['blockers'][0]['number']))
    for g in gates:
        g['held'].sort(key=lambda t: t['number'])
    links.sort(key=lambda link: link[0]['number'])
    working = sorted((t for t in work if ticket_state(t) == 'working'), key=lambda t: t['number'])
    free = sorted((t for t in work if ticket_state(t) == 'ready'), key=lambda t: t['number'])
    yours = sorted((t for t in work if ticket_state(t) == 'owner'), key=lambda t: t['number'])

    prs = []
    for pr in sorted(snap.get('prs', []), key=lambda p: p['number']):
        stage, stuck = pr_stage(pr)
        brings = '; '.join(f"#{c['number']} {c['title']}" for c in pr['closes']) or pr['purpose']
        prs.append(dict(pr, stage=stage, stuck=stuck, brings=brings))
    watched = [p for p in prs if p['ci'] in ('PENDING', 'EXPECTED') or (p['stage'] == 'ci' and not p['ci'])]

    road_n = ROAD_MAP
    specs = [s for s in snap.get('specs', []) if s['number'] not in (road_n, BUILD_MAP) and s.get('sub_issues')
             and s['state'] == 'open']  # the build map's own tickets are the Held back section
    road = next((s for s in snap.get('specs', []) if s['number'] == road_n), None)
    today = []
    for e in sorted(snap.get('today', []), key=lambda e: e['when'] or ''):
        e = dict(e, also=[])
        merge = next((m for m in reversed(today) if m['kind'] == 'merged' and when(m['when']) and when(e['when'])
                      and abs((when(e['when']) - when(m['when'])).total_seconds()) <= 90), None)
        if e['kind'] == 'closed' and merge:
            merge['also'].append(e)
        else:
            today.append(e)
    today.reverse()  # newest first
    return {'taken': snap.get('taken', ''), 'repo': snap.get('repo', ''), 'errors': snap.get('errors', []),
            'note': snap.get('note', {}), 'owner': owner, 'next_command': nxt, 'agents': snap.get('agents', []),
            'running': snap.get('running', []), 'watched': watched, 'gates': gates, 'links': links, 'working': working, 'free': free,
            'yours': yours, 'prs': prs, 'specs': [spec_graph(s, tickets) for s in specs],
            'road': road_graph(road, tickets) if road else None, 'checks': snap.get('checks', []), 'today': today,
            'check': snap.get('check'), 'allowance': snap.get('allowance')}


def node(t, n=None, title=''):
    """A box of a graph: a ticket the snapshot knows, or a number and title from a blocking link only ("outside")."""
    if t:
        return {'n': t['number'], 'title': t['title'], 'purpose': t['purpose'], 'state': ticket_state(t), 'url': t['url']}
    return {'n': n, 'title': title, 'purpose': '', 'state': 'outside', 'url': ''}


def spec_graph(spec, tickets, all_done=False):
    """Nodes and edges of a spec: its tickets, plus any open blocker from outside it, blockers on the left. A done
    ticket is drawn only when it holds an open one back (or every one, with all_done)."""
    nodes = {t['number']: node(t) for t in spec['sub_issues']}
    edges = []
    for t in spec['sub_issues']:
        for b in t['blocked_by']:
            if b['number'] not in nodes:
                if b['state'] != 'open':
                    continue
                nodes[b['number']] = node(tickets.get(b['number']), b['number'], b['title'])
            edges.append((b['number'], t['number']))
    done = sum(1 for t in spec['sub_issues'] if t['state'] != 'open')
    if not all_done:
        to_open = {a for a, b in edges if nodes[b]['state'] != 'done'}
        nodes = {n: v for n, v in nodes.items() if v['state'] != 'done' or n in to_open}
        edges = [(a, b) for a, b in edges if a in nodes and b in nodes]
    return {'n': spec['number'], 'title': spec['title'], 'url': spec['url'], 'done': done, 'total': len(spec['sub_issues']),
            'nodes': list(nodes.values()), 'edges': edges, 'hidden': done - sum(1 for v in nodes.values() if v['state'] == 'done')}


def road_graph(road, tickets):
    """The Road (map #484): its tickets and the open blockers they wait on (followed back through tickets the snapshot
    knows), the "Not yet specified" pieces, and the Beta at the end."""
    g = spec_graph(road, tickets, all_done=True)
    nodes = {n['n']: n for n in g['nodes']}
    edges = list(g['edges'])
    todo = [n for n in nodes if n not in {t['number'] for t in road['sub_issues']}]
    while todo:  # an outside blocker's own open blockers, as far as the snapshot knows them
        t = tickets.get(todo.pop())
        for b in open_blockers(t) if t else []:
            if b['number'] not in nodes:
                nodes[b['number']] = node(tickets.get(b['number']), b['number'], b['title'])
                todo.append(b['number'])
            edges.append((b['number'], t['number']))
    pending = []
    for m in re.finditer(r'^\s*[-*]\s+\*\*(.+?)\*\*:?\s*(.*)$', section_of(road['body'], 'Not yet specified'), re.M):
        pending.append({'n': f'todo{len(pending)}', 'title': plain(m.group(1)).rstrip(':'),
                        'purpose': first_sentence(plain(m.group(2)), 120), 'state': 'pending', 'url': ''})
    beta = next((first_sentence(plain(p)) for p in re.split(r'\n\s*\n', section_of(road['body'], 'Destination'))
                 if p.strip().startswith('**The Beta:**')), '')
    goal = {'n': 'beta', 'title': 'The Beta', 'purpose': re.sub(r'^The Beta:\s*', '', beta), 'state': 'goal', 'url': ''}
    blocking = {a for a, _ in edges}
    ends = [n for n, v in nodes.items() if v['state'] != 'done' and n not in blocking]
    edges += [(n, 'beta') for n in ends] + [(p['n'], 'beta') for p in pending]
    return dict(g, nodes=list(nodes.values()) + pending + [goal], edges=edges)


# ---------------------------------------------------------------------------------------------------------- drawing

def _e(s):
    return html.escape(str(s if s is not None else ''), quote=True)


def wrap(text, width, lines):
    """Words into at most `lines` lines of about `width` characters, the last one cut with an ellipsis."""
    out, cur = [], ''
    for w in str(text).split():
        if len(cur) + len(w) + (1 if cur else 0) <= width:
            cur = f'{cur} {w}' if cur else w
            continue
        if cur:
            out.append(cur)
        cur = w
        if len(out) == lines:
            break
    if cur and len(out) < lines:
        out.append(cur)
    used = sum(len(x.split()) for x in out)
    if used < len(str(text).split()) and out:
        out[-1] = out[-1][:max(1, width - 1)].rstrip() + '…'
    return out


W, GAP_X, GAP_Y, PAD = 236, 64, 14, 12


def layers(nodes, edges):
    """Longest path from the nodes nothing blocks: each node's column."""
    ids = [n['n'] for n in nodes]
    preds = {i: [a for a, b in edges if b == i and a in ids] for i in ids}
    col, busy = {}, set()

    def depth(i):
        if i in col:
            return col[i]
        if i in busy:  # a loop of blocking links: cut it here
            return 0
        busy.add(i)
        col[i] = max((depth(p) + 1 for p in preds[i]), default=0)
        busy.discard(i)
        return col[i]
    for i in ids:
        depth(i)
    return col, preds


def dag_svg(nodes, edges, label):
    """A left-to-right drawing of tickets and their blocking links: each box a ticket with what it is for."""
    if not nodes:
        return ''
    col, preds = layers(nodes, edges)
    pend = [n['n'] for n in nodes if n['state'] == 'pending']
    goal = [n['n'] for n in nodes if n['state'] == 'goal']
    last = max([col[n['n']] for n in nodes if n['state'] not in ('pending', 'goal')], default=-1)
    for i in pend:  # pieces not yet specified stand just before the destination
        col[i] = last + 1
    for i in goal:
        col[i] = last + (2 if pend else 1)
    by_col = {}
    for n in nodes:
        by_col.setdefault(col[n['n']], []).append(n)
    pos, boxes = {}, {}
    for c in sorted(by_col):
        def rank(n):
            ps = [pos[p][1] for p in preds[n['n']] if p in pos]
            return (sum(ps) / len(ps) if ps else -1, str(n['n']))
        y = PAD
        for n in sorted(by_col[c], key=rank):
            done = n['state'] == 'done'
            title = wrap(n['title'], 27, 2 if done else 3)
            purp = wrap(n['purpose'], 34, 3) if n['purpose'] and not done else []
            h = 30 + 17 * len(title) + 15 * len(purp) + 10
            pos[n['n']] = (PAD + c * (W + GAP_X), y, h)
            boxes[n['n']] = (title, purp)
            y += h + GAP_Y
    width = max(x for x, _, _ in pos.values()) + W + PAD
    height = max(y + h for _, y, h in pos.values()) + PAD
    fit = ' fit' if width <= 1700 else ''  # up to about five columns shrink to the page; wider ones scroll
    out = [f'<svg class="dag{fit}" viewBox="0 0 {width} {height}" width="{width}" height="{height}" role="img" '
           f'aria-label="{_e(label)}" xmlns="http://www.w3.org/2000/svg">',
           '<defs><marker id="arw" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" '
           'orient="auto-start-reverse"><path d="M0,1 L10,5 L0,9 z" fill="currentColor"/></marker></defs>']
    state = {n['n']: n['state'] for n in nodes}
    for a, b in edges:
        if a not in pos or b not in pos:
            continue
        x1, y1, h1 = pos[a]
        x2, y2, h2 = pos[b]
        sx, sy, ex, ey = x1 + W, y1 + h1 / 2, x2 - 3, y2 + h2 / 2
        mid = (sx + ex) / 2
        open_link = 'done' if state.get(a) == 'done' else 'open'
        out.append(f'<path class="edge" data-link="{open_link}" d="M{sx:.0f},{sy:.0f} C{mid:.0f},{sy:.0f} {mid:.0f},{ey:.0f} '
                   f'{ex:.0f},{ey:.0f}" marker-end="url(#arw)"/>')
    for n in nodes:
        x, y, h = pos[n['n']]
        title, purp = boxes[n['n']]
        numbered = isinstance(n['n'], int)
        attrs = f'class="node" data-n="{n["n"]}" data-state="{n["state"]}"' if numbered else \
            f'class="node goal" data-state="{n["state"]}"'
        head = (f'#{n["n"]} · ' if numbered else '') + STATE_WORDS.get(n['state'], '')
        g = [f'<g {attrs}>', f'<title>{_e(n["title"])}{" — " + _e(n["purpose"]) if n["purpose"] else ""}</title>',
             f'<rect x="{x}" y="{y}" width="{W}" height="{h}" rx="8"/>',
             f'<text class="nh" x="{x + 12}" y="{y + 20}">{_e(head)}</text>']
        ty = y + 20
        for ln in title:
            ty += 17
            g.append(f'<text class="nt" x="{x + 12}" y="{ty}">{_e(ln)}</text>')
        for ln in purp:
            ty += 15
            g.append(f'<text class="np" x="{x + 12}" y="{ty}">{_e(ln)}</text>')
        g.append('</g>')
        if n.get('url'):
            g = [f'<a href="{_e(n["url"])}" target="_blank" rel="noopener">'] + g + ['</a>']
        out.extend(g)
    out.append('</svg>')
    return '\n'.join(out)


KEY = ('<ul class="key">' + ''.join(f'<li><i data-state="{s}"></i>{STATE_WORDS[s]}</li>' for s in (
    'done', 'working', 'ready', 'owner', 'blocked', 'outside', 'pending')) + '</ul>')


def _card(t, extra=''):
    return (f'<li class="card" data-state="{ticket_state(t)}" title="{_e(t["purpose"])}"><a href="{_e(t["url"])}" target="_blank" rel="noopener">'
            f'<b>#{t["number"]}</b> {_e(t["title"])}</a>'
            + (f'<span class="for">{_e(t["purpose"])}</span>' if t['purpose'] else '') + extra + '</li>')


def _owner_html(m):
    items = ''.join(
        f'<li class="ask" data-kind="{i["kind"]}">'
        + (f'<a href="{_e(i["url"])}" target="_blank" rel="noopener"><b>{_e(i["head"])}</b></a>' if i.get('url')
           else f'<b>{_e(i["head"])}</b>')
        + (f'<span class="for">{_e(i["text"])}</span>' if i['text'] else '')
        + (f'<span class="hint">{_e(i["hint"])}</span>' if i['hint'] else '') + '</li>' for i in m['owner'])
    nxt = (f'<div class="next"><span>What to type next, when no session is running</span><code>{_e(m["next_command"])}'
           '</code></div>') if m['next_command'] else ''
    body = f'<ul class="asks">{items}</ul>' if items else '<p class="quiet">Nothing waits on you right now.</p>'
    return (f'<section id="owner" class="sec owner"><h2>Waits on you <small>{len(m["owner"])}</small></h2>'
            f'{body}{nxt}</section>')


def duration(seconds):
    """A time so far in words, as the page's ticker writes it (RELOAD's dur)."""
    s = max(0, int(seconds))
    return f'{s} s' if s < 60 else f'{s // 60} min {s % 60:02d} s' if s < 3600 else f'{s // 3600} h {s % 3600 // 60:02d} min'


def _since(iso, taken):
    """A time so far that the page keeps ticking (data-since), worked out first from when the facts were taken."""
    t, now = when(iso), when(taken)
    return f'<span class="since" data-since="{_e(iso)}">{duration((now - t).total_seconds()) if t and now else ""}</span>'


CHECK_STEPS = {'preflight': 'the preflight: the setup check before anything is drawn (its folder is made once it passes)',
               'image build': f"building the {brainrun.IMAGE} image (the preflight's --rebuild-image)"}


def _check_html(m):
    """The check running now, or the one that ended lately (#496), from read_check."""
    c = m.get('check')
    if not c:
        return ''
    name = checkkinds.NAMES.get(c['kind'], c['kind'] or 'A check')
    lines = ''.join(f'<li>{_e(ln)}</li>' for ln in c['lines'])
    lines = (f'<p class="hint">What it printed, newest first (its clock is UTC):</p><ol class="lines">{lines}</ol>'
             if lines else '')
    folder = f'<span class="hint">Folder {_e(c["folder"])}</span>' if c.get('folder') else ''
    if c['state'] == 'ended':
        took = ''
        if when(c.get('started')) and when(c.get('ended_at')):
            took = f' after {duration((when(c["ended_at"]) - when(c["started"])).total_seconds())}'
        return (f'<div class="check" data-state="ended" data-result="{_e(c["result"])}"><h3>{_e(name)} ended: {_e(c["result"])}, '
                f'exit {_e(c["exit"])}: {_e(c["ended"])}</h3><span class="hint">At {_e(hm(c["ended_at"]))}{_e(took)}; '
                f'its report is under <a href="#checks">Checks</a>.</span>{folder}{lines}</div>')
    planned, done = c.get('planned'), c.get('done') or 0
    if c['state'] == 'starting':
        head = f'{_e(name)} <small>starting</small>'
        far = ''
        step = f'<p class="step-now"><b>Now:</b> {_e(CHECK_STEPS.get(c["step"], c["step"]))}</p>'
    else:
        head = f'{_e(name)} <small>{"running" if c["state"] == "running" else "stopped without writing its ending"}</small>'
        drawn, titles = c.get('titles_drawn'), c.get('titles_done') or 0
        if drawn:  # titles done out of those drawn (#496), the plays beside (a next episode, a play stopped early)
            said, pct = f'{titles} of {drawn} titles done', round(100 * titles / drawn)
            said_more = f'{said} · {done} of {planned} plays' if planned else said
        else:  # a check from before its progress file counted titles
            said = said_more = f'{done} of {planned} plays done'
            pct = round(100 * done / planned) if planned else 0
        far = (f'<div class="meter" role="img" aria-label="{_e(said)}"><i style="width:{pct}%"></i></div>'
               f'<span class="hint">{_e(said_more)}</span>' if drawn or planned else
               '<span class="hint">Its titles are not drawn yet.</span>')
        at = f' <span class="hint">for {_since(c["step_at"], m["taken"])}</span>' if c.get('step_at') and c['state'] == 'running' else ''
        what = ' · '.join(_e(x) for x in (c.get('step'), c.get('title')) if x)
        step = f'<p class="step-now"><b>{"Now" if c["state"] == "running" else "Last step"}:</b> {what or "starting"}{at}</p>'
        if c['state'] == 'cut off':
            step += ('<p class="hint">Its command is gone and it stopped without writing its ending: no report, no verdict '
                     '(killed, or the machine stopped).</p>')
    since = (f'<span class="hint">Running for {_since(c["started"], m["taken"])}, since {_e(hm(c["started"]))}</span>'
             if c.get('started') and c['state'] != 'cut off' else '')
    return (f'<div class="check" data-state="{_e(c["state"])}"><h3>{head}</h3>{since}{folder}{far}{step}{lines}</div>')


def _now_html(m):
    agents = ''.join(
        f'<li class="agent" data-status="{_e(a["status"])}"><span class="dot"></span><b>{_e(a["name"])}</b>'
        f'<span class="st">{_e(a["status"])}</span><span class="for">{_e(a["task"]) or "no task title yet"}</span>'
        + (f'<span class="prog">Progress {_e(ago(a["progress"]["updated"], m["taken"]))}: {_e(a["progress"]["last"])}</span>'
           if a.get('progress') else '') + '</li>' for a in m['agents'])
    running = ''.join(f'<li class="run"><b>{_e(r["what"])}</b> <span class="for">{_e(r["detail"])}</span></li>'
                      for r in m['running'])
    watched = ''.join(f'<li class="run"><b>CI on PR #{p["number"]}</b> <span class="for">{_e(p["title"])}: '
                      f'{"no check started yet" if not p["ci"] else "running"}</span></li>' for p in m['watched'])
    return (f'<section id="now" class="sec"><h2>Right now</h2><div class="cols">'
            f'<div><h3>Agents in herdr <small>{len(m["agents"])}</small></h3>'
            + (f'<ul class="agents">{agents}</ul>' if agents else '<p class="quiet">No agent is open.</p>') + '</div>'
            '<div><h3>Checks, suites and CI</h3>'
            + (f'<ul class="runs">{running}{watched}</ul>' if running or watched else
               '<p class="quiet">No check, suite or CI is running.</p>') + '</div></div>' + _check_html(m) + '</section>')


def _until(iso, taken):
    """A time left that the page keeps counting down (data-until), worked out first from when the facts were taken."""
    t, now = when(iso), when(taken)
    return f'<span class="until" data-until="{_e(iso)}">{duration((t - now).total_seconds()) if t and now else ""}</span>'


def _frees_html(frees, taken):
    """When a rolling allowance frees up: as its oldest counted search and download turn 24 hours old (#496)."""
    if not frees:
        return ''
    if not any(frees.values()):
        return '; nothing counted in them'
    said, none = [], []
    for kind in allowance.KINDS:
        if frees[kind]:
            said.append(f'the oldest counted {kind}{" frees up" if not said else ""} in {_until(frees[kind], taken)} '
                        f'at {_e(hm(frees[kind]))}')
        else:
            none.append(f'no {kind} counted')
    return '; ' + ', '.join(said) + ''.join(f'; {n}' for n in none)


def _allowance_html(m):
    """Each switched-on indexer's searches and downloads, and whether a quick and a full check fit (#496)."""
    a = m.get('allowance')
    head = '<section id="allowance" class="sec"><h2>Indexer allowance</h2>'
    if not a:
        return head + '<p class="quiet">The allowance could not be read yet.</p></section>'
    if a['problem']:
        return head + f'<p class="errors">{_e(a["problem"])}</p></section>'
    rows = []
    for r in a['rows']:
        name = _e(r['name']) + (' <span class="hint">(a backup indexer)</span>' if r['backup'] else '')
        for i, kind in enumerate(allowance.KINDS):
            c = r[kind]
            low = ' data-low' if c['limit'] and c['left'] < c['limit'] / 10 else ''
            reset = _e(r['reset']) + _frees_html(r.get('frees'), m.get('taken'))
            rows.append(f'<tr{low}>' + (f'<th rowspan="2">{name}<span class="hint">{reset}</span></th>' if i == 0 else '')
                        + f'<td>{allowance.KIND_NAMES[kind]}</td><td class="n">{c["used"]}</td><td class="n">{c["limit"]}</td><td class="n">{c["left"]}</td>'
                        + f'<td><div class="meter" aria-hidden="true"><i style="width:{min(100, round(100 * c["used"] / c["limit"])) if c["limit"] else 100}%">'
                        '</i></div></td></tr>')
    table = ('<table class="allow"><thead><tr><th>Indexer</th><th>What</th><th>Used</th><th>Limit</th><th>Left</th><th></th></tr>'
             f'</thead><tbody>{"".join(rows)}</tbody></table>' if rows else '<p class="quiet">No switched-on indexer has limits.</p>')
    needs, backup = [], any(r['backup'] for r in a['rows'])
    for n in a['needs']:
        name = checkkinds.NAMES[n['kind']]
        need = (f"it may need {n['search']} searches of each indexer and {n['download']} downloads between them"
                + (f" ({n['backup']['search']} searches and {n['backup']['download']} downloads of a backup indexer)" if backup else ''))
        needs.append(f'<li data-fits="{"yes" if n["fits"] else "no"}">' + (f'<b>A {_e(name.lower())} fits:</b> {need}.' if n['fits'] else
                     f'<b>A {_e(name.lower())} does not fit:</b> ' + ' '.join(_e(w) for w in n['why'])
                     + f' <span class="hint">({need[0].upper() + need[1:]}.)</span>') + '</li>')
    which = ('The indexers switched on in KaijuFlow\'s test copy' if a['switched'] else
             "KaijuFlow's test copy could not be read, so every indexer of the key file")
    return (head + f'<p class="lede">{which}: what each has used since it last reset, as <code>brainrun.py usage</code> '
            'counts it (read from files, spending no request), and whether a check fits, as the preflight judges it.</p>'
            + table + f'<ul class="needs">{"".join(needs)}</ul><p class="hint">{_e(allowance.COLUMNS)} {_e(allowance.CAVEAT)}</p></section>')


def _held_html(m):
    gates = []
    for g in m['gates']:
        blk = ''.join(f'<div class="blocker"><b>#{b["number"]}</b> {_e(b["title"])}'
                      + (f'<span class="hint">{_e(b["where"])}</span>' if b['where'] else '') + '</div>' for b in g['blockers'])
        held = ''.join(_card(t) for t in g['held'])
        gates.append(f'<div class="gate" data-blocker="{g["blockers"][0]["number"]}"><div class="gate-l">'
                     f'<span class="gk">waiting on</span>{blk}</div><div class="arrow" aria-hidden="true"></div>'
                     f'<div class="gate-r"><span class="gk">{len(g["held"])} held back</span><ul class="cards">{held}</ul>'
                     '</div></div><!--gate-->')
    col = (lambda title, ts, note: f'<div class="lane"><h3>{title} <small>{len(ts)}</small></h3>'
           + (f'<ul class="cards">{"".join(_card(t) for t in ts)}</ul>' if ts else f'<p class="quiet">{note}</p>') + '</div>')
    return ('<section id="held" class="sec"><h2>Held back, and free to go</h2>'
            '<p class="lede">Left: what holds work back. Right: what it holds. Below: what can go now, '
            'independently of everything held back.</p>'
            + (''.join(gates) or '<p class="quiet">Nothing is held back.</p>')
            + (f'<p class="links"><span class="gk">{len(m["links"])} more, further along a spec\'s chain (drawn under Specs)</span>'
               + ' · '.join(f'<a href="{_e(t["url"])}" target="_blank" rel="noopener" title="{_e(t["title"])}"><b>#{t["number"]}'
                            f'</b></a> waits on ' + ', '.join(f'#{n}' for n in key) for t, key in m['links']) + '</p>'
               if m['links'] else '')
            + '<div id="free" class="lanes">' + col('The frontier: an agent can start', m['free'], 'Nothing free for an agent.')
            + col('Free: needs you', m['yours'], 'Nothing waits on you here.')
            + col('Being worked on', m['working'], 'Nobody has claimed a ticket.') + '</div></section>')


STAGES = (('building', 'Building · review · fix-up'), ('ci', 'CI'), ('merge', 'Merge'))


def _pipeline_html(m):
    rows = []
    for p in m['prs']:
        at = [s for s, _ in STAGES].index(p['stage'])
        steps = ''.join(f'<span class="step{" at" if i == at else " past" if i < at else ""}">{w}</span>'
                        for i, (_, w) in enumerate(STAGES))
        into = f'<span class="hint">into {_e(p["base"])}</span>' if p['base'] != 'main' else ''
        stuck = ''.join(f'<span class="stuck">Stuck: {_e(s)}</span>' for s in p['stuck'])
        rows.append(f'<li class="pr" data-pr="{p["number"]}" data-stage="{p["stage"]}"{" data-stuck" if p["stuck"] else ""}>'
                    f'<a href="{_e(p["url"])}" target="_blank" rel="noopener"><b>PR #{p["number"]}</b> {_e(p["title"])}</a>'
                    + (f'<span class="for">Brings: {_e(p["brings"])}</span>' if p['brings'] else '')
                    + f'<div class="steps">{steps}</div>{stuck}<span class="hint">{_e(p["head"])} · pushed or changed '
                    f'{_e(ago(p["updated"], m["taken"]))}</span>{into}</li>')
    return ('<section id="pipeline" class="sec"><h2>The pipeline of work</h2>'
            '<p class="lede">Each open PR: a draft is still being built, reviewed or fixed up; then CI; then the merge.</p>'
            + (f'<ul class="prs">{"".join(rows)}</ul>' if rows else '<p class="quiet">No PR is open.</p>') + '</section>')


def _specs_html(m):
    figs = ''.join(
        f'<figure class="graph"><figcaption><a href="{_e(s["url"])}" target="_blank" rel="noopener"><b>#{s["n"]}</b> '
        f'{_e(s["title"])}</a> <span class="hint">{s["done"]} of {s["total"]} done'
        + (f'; {s["hidden"]} done tickets that hold nothing back are left out' if s['hidden'] else '') + '</span></figcaption>'
        f'<div class="scroll">{dag_svg(s["nodes"], s["edges"], s["title"])}</div></figure>' for s in m['specs'])
    return ('<section id="specs" class="sec"><h2>The specs and their tickets</h2>'
            '<p class="lede">Arrows run from a ticket to the tickets it holds back.</p>' + KEY
            + (figs or '<p class="quiet">No open spec has tickets.</p>') + '</section>')


def _road_html(m):
    r = m['road']
    if not r:
        return ('<section id="road" class="sec"><h2>The road to the Beta</h2><p class="quiet">The Wayfinder map '
                f'(#{ROAD_MAP}) could not be read yet.</p></section>')
    return (f'<section id="road" class="sec"><h2>The road to the Beta</h2>'
            f'<p class="lede"><a href="{_e(r["url"])}" target="_blank" rel="noopener">Map #{r["n"]}</a>: '
            f'{r["done"]} of {r["total"]} decided. Arrows run from a ticket to what it holds back, ending at the Beta; '
            'dashed boxes are pieces not yet specified.</p>' + KEY
            + f'<div class="scroll">{dag_svg(r["nodes"], r["edges"], "The road to the Beta")}</div></section>')


def _checks_html(m):
    cs = m['checks']
    strip = ''.join(f'<i data-verdict="{_e(c["verdict"] or "none")}" title="{_e(checkkinds.NAMES[c["kind"]])} '
                    f'{_e(hm(c["started"]))} {_e(c["line"])}"></i>' for c in reversed(cs))
    rows = ''.join(f'<li data-verdict="{_e(c["verdict"] or "none")}"><span class="badge">{_e(c["verdict"] or "no verdict")}'
                   f'</span><b>{_e(checkkinds.NAMES[c["kind"]])}</b> <span class="when">'
                   f'{_e(when(c["started"]).strftime("%b %d %H:%M") if when(c["started"]) else "start unknown")}</span>'
                   f'<span class="for">{_e(c["line"])}</span></li>' for c in cs[:6])
    return ('<section id="checks" class="sec"><h2>Checks</h2><p class="lede">The latest real-use checks, oldest on the '
            'left: green passed, orange failed, grey no verdict.</p>'
            + (f'<div class="strip">{strip}</div><ul class="checks">{rows}</ul>' if cs else
               '<p class="quiet">No check folder found.</p>') + '</section>')


def _today_html(m):
    words = {'merged': 'Merged', 'closed': 'Closed', 'dropped': 'Dropped', 'check': 'Check'}
    rows = ''.join(f'<li data-kind="{e["kind"]}"><time>{_e(hm(e["when"]))}</time><span class="badge">{words[e["kind"]]}</span>'
                   + (f'<b>#{e["number"]}</b> ' if e['number'] else '') + f'{_e(e["title"])}'
                   + (('<span class="hint">and closed ' + '; '.join(f'#{c["number"]} {_e(c["title"])}' for c in e['also'])
                       + '</span>') if e['also'] else '') + '</li>' for e in m['today'])
    return ('<section id="today" class="sec"><h2>What happened today</h2><p class="lede">Newest first.</p>'
            + (f'<ol class="today">{rows}</ol>' if rows else '<p class="quiet">Nothing yet today.</p>') + '</section>')


CSS = '''
:root{color-scheme:light dark;--bg:light-dark(#ffffff,#0f1419);--ink:light-dark(#0f1419,#e6edf3);--muted:light-dark(#5b6876,#8b98a5);
--rule:light-dark(#d5dbe1,#2a3440);--accent:#00a2c7;--warn:light-dark(#c2410c,#fb923c);--ok:light-dark(#15803d,#4ade80);
--panel:light-dark(#f4f7f9,#151c23)}
*{box-sizing:border-box;min-width:0}html,body{margin:0}
body{background:var(--bg);color:var(--ink);font:16px/1.5 "Hanken Grotesk",system-ui,-apple-system,"Segoe UI",sans-serif}
a{color:inherit;text-decoration-color:var(--accent);text-underline-offset:3px}
code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.nav{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--bg) 92%,transparent);backdrop-filter:blur(6px);
border-bottom:1px solid var(--rule)}
.nav-in{max-width:1320px;margin:0 auto;padding:0 max(3vw,16px);display:flex;gap:4px 18px;overflow-x:auto;white-space:nowrap}
.nav a{flex:none;display:inline-block;padding:11px 0;font-size:15px;font-weight:600;text-decoration:none;color:var(--muted);
border-bottom:2px solid transparent}.nav a:hover{color:var(--ink);border-bottom-color:var(--accent)}
.page{max-width:1320px;margin:0 auto;padding:24px max(3vw,16px) 64px}
h1{font-size:clamp(28px,3.6vw,40px);line-height:1.05;letter-spacing:-.02em;margin:0 0 6px;font-weight:800}
h2{font-size:clamp(22px,2.6vw,30px);letter-spacing:-.015em;margin:0 0 8px;font-weight:800}
h3{font-size:17px;margin:0 0 8px}small{font-size:.6em;color:var(--muted);font-weight:600;margin-left:.3em}
.lede{color:var(--muted);margin:0 0 14px;max-width:80ch}.quiet{color:var(--muted);font-style:italic}
.top{display:flex;flex-wrap:wrap;gap:6px 24px;align-items:baseline;justify-content:space-between}
.stamp{color:var(--muted);font-size:14px}
.figs{display:grid;grid-template-columns:repeat(auto-fit,minmax(9em,1fr));gap:12px 22px;margin:16px 0 8px;padding-top:12px;
border-top:1px solid var(--rule)}.figs b{display:block;font-size:34px;line-height:1;font-weight:800}
.figs span{font-size:14px;color:var(--muted)}.figs .hot b{color:var(--warn)}
.errors{border-left:3px solid var(--warn);padding:6px 12px;margin:12px 0;background:var(--panel)}
.sec{margin-top:48px;border-top:2px solid var(--ink);padding-top:18px}
.owner{border-top-color:var(--warn)}
.asks{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,360px),1fr));gap:12px}
.ask{border:1.5px solid var(--warn);border-radius:10px;padding:12px 14px;background:color-mix(in srgb,var(--warn) 7%,transparent)}
.ask b,.card a b{font-weight:700}.for{display:block;color:var(--ink);opacity:.85;font-size:15px;margin-top:3px;overflow-wrap:anywhere}
.hint{display:block;color:var(--muted);font-size:13.5px;margin-top:3px}
.next{margin-top:14px;display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center}.next span{color:var(--muted);font-size:14px}
.next code{background:var(--panel);border:1px solid var(--rule);border-radius:6px;padding:4px 10px}
.cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:20px 36px}
.agents,.runs{list-style:none;padding:0;margin:0}
.agent,.run{padding:8px 0;border-bottom:1px solid var(--rule)}
.agent .dot{display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--muted);margin-right:8px}
.agent[data-status=working] .dot{background:var(--accent);box-shadow:0 0 0 4px color-mix(in srgb,var(--accent) 25%,transparent)}
.agent[data-status=blocked] .dot{background:var(--warn)}.agent[data-status=done] .dot{background:var(--ok)}
.st{margin-left:8px;font-size:13px;color:var(--muted);border:1px solid var(--rule);border-radius:99px;padding:0 8px}
.prog{display:block;font-size:13.5px;color:var(--muted);margin-top:2px}
.gate{display:grid;grid-template-columns:minmax(200px,1fr) 46px minmax(0,2.4fr);align-items:center;margin:0 0 18px;
padding:14px;background:var(--panel);border-radius:12px}
.gk{display:block;font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);font-weight:700;margin-bottom:6px}
.blocker{border:2px solid var(--ink);border-radius:10px;padding:10px 12px;background:var(--bg);margin-bottom:6px}
.arrow{height:2px;background:var(--muted);position:relative;margin:0 6px}
.arrow:after{content:"";position:absolute;right:-2px;top:-5px;border:6px solid transparent;border-left:9px solid var(--muted);
border-right:0}
.cards{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr));gap:8px}
.card{border:1.5px dashed var(--muted);border-radius:8px;padding:8px 10px;background:var(--bg);font-size:15px}
.card a{text-decoration:none}.card .for{font-size:13.5px;color:var(--muted)}
.card[data-state=ready]{border:1.5px solid var(--ink)}.card[data-state=working]{border:1.5px solid var(--accent)}
.card[data-state=owner]{border:1.5px solid var(--warn)}
.lanes{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:18px;margin-top:22px}
.lanes .cards{grid-template-columns:1fr}
@media(max-width:760px){.gate{grid-template-columns:1fr}.arrow{height:22px;width:2px;margin:6px auto}
.arrow:after{right:-5px;top:auto;bottom:-2px;border:6px solid transparent;border-top:9px solid var(--muted);border-bottom:0}}
.prs{list-style:none;padding:0;margin:0}.pr{padding:12px 0;border-bottom:1px solid var(--rule)}.pr>a{text-decoration:none}
.steps{display:flex;gap:4px;margin:8px 0 4px;flex-wrap:wrap}
.step{font-size:13px;padding:4px 14px 4px 12px;background:var(--panel);color:var(--muted);
clip-path:polygon(0 0,calc(100% - 8px) 0,100% 50%,calc(100% - 8px) 100%,0 100%,8px 50%)}
.step:first-child{clip-path:polygon(0 0,calc(100% - 8px) 0,100% 50%,calc(100% - 8px) 100%,0 100%)}
.step.past{color:var(--ink);background:color-mix(in srgb,var(--ok) 18%,transparent)}
.step.at{color:#fff;background:var(--accent);font-weight:700}
.pr[data-stuck] .step.at{background:var(--warn)}
.stuck{display:inline-block;color:var(--warn);font-weight:700;font-size:14px;margin-right:12px}
.graph{margin:0 0 26px}.graph figcaption{margin-bottom:8px}.scroll{overflow-x:auto;padding-bottom:4px}
svg.dag{display:block;max-width:none;font-family:inherit;color:var(--muted)}
svg.dag.fit{max-width:100%;height:auto}@media(max-width:760px){svg.dag.fit{max-width:none}}
.dag .edge{fill:none;stroke:var(--muted);stroke-width:1.5}.dag .edge[data-link=done]{stroke-dasharray:3 4;opacity:.6}
.dag rect{fill:var(--bg);stroke:var(--ink);stroke-width:1.5}
.dag .nh{font-size:12px;font-weight:700;fill:var(--muted)}.dag .nt{font-size:14px;font-weight:600;fill:var(--ink)}
.dag .np{font-size:12px;fill:var(--muted)}
.dag [data-state=done] rect{fill:var(--panel);stroke:var(--ok)}.dag [data-state=done] .nh{fill:var(--ok)}
.dag [data-state=working] rect{stroke:var(--accent);stroke-width:2.5}.dag [data-state=working] .nh{fill:var(--accent)}
.dag [data-state=owner] rect{stroke:var(--warn);stroke-width:2.5}.dag [data-state=owner] .nh{fill:var(--warn)}
.dag [data-state=blocked] rect{stroke:var(--muted);stroke-dasharray:6 4}
.dag [data-state=outside] rect{stroke:var(--muted);stroke-dasharray:2 3}
.dag [data-state=pending] rect{stroke:var(--muted);stroke-dasharray:6 4;fill:var(--panel)}
.dag [data-state=pending] .nt{font-style:italic}
.dag [data-state=goal] rect{stroke:var(--accent);stroke-width:3;fill:color-mix(in srgb,var(--accent) 12%,var(--bg))}
.dag a:hover rect{stroke-width:3}
.key{display:flex;flex-wrap:wrap;gap:4px 18px;list-style:none;padding:0;margin:0 0 14px;font-size:13px;color:var(--muted)}
.key i{display:inline-block;width:18px;height:12px;border:1.5px solid var(--ink);border-radius:3px;margin-right:6px;vertical-align:-1px}
.key i[data-state=done]{border-color:var(--ok);background:var(--panel)}.key i[data-state=working]{border:2.5px solid var(--accent)}
.key i[data-state=owner]{border:2.5px solid var(--warn)}.key i[data-state=blocked]{border:1.5px dashed var(--muted)}
.key i[data-state=outside]{border:1.5px dotted var(--muted)}.key i[data-state=pending]{border:1.5px dashed var(--muted);background:var(--panel)}
.strip{display:flex;gap:4px;flex-wrap:wrap;margin:6px 0 14px}.strip i{width:22px;height:22px;border-radius:4px;background:var(--rule)}
.strip i[data-verdict=pass]{background:var(--ok)}.strip i[data-verdict=fail]{background:var(--warn)}
.checks,.today{list-style:none;padding:0;margin:0}.checks li,.today li{padding:7px 0;border-bottom:1px solid var(--rule)}
.badge{display:inline-block;font-size:12.5px;font-weight:700;border:1.5px solid var(--muted);border-radius:99px;padding:0 9px;
margin-right:8px;text-transform:uppercase;letter-spacing:.04em}
[data-verdict=pass] .badge,[data-kind=merged] .badge,[data-kind=closed] .badge{border-color:var(--ok);color:var(--ok)}
[data-verdict=fail] .badge{border-color:var(--warn);color:var(--warn)}
.today time{display:inline-block;width:3.6em;color:var(--muted);font-variant-numeric:tabular-nums}
.card .for{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.when{color:var(--muted);font-size:14px;margin-left:6px}.today .hint{margin-left:3.6em}
.links{font-size:14px;color:var(--muted);line-height:1.8}.links a{color:var(--ink)}
.check{margin-top:22px;padding:14px 16px;background:var(--panel);border-radius:12px;border-left:4px solid var(--accent)}
.check[data-state=ended]{border-left-color:var(--ok)}.check[data-result=FAIL],.check[data-state="cut off"]{border-left-color:var(--warn)}
.check h3{margin-bottom:4px}.meter{height:10px;background:var(--rule);border-radius:99px;overflow:hidden;margin:10px 0 2px;max-width:520px}
.meter i{display:block;height:100%;background:var(--accent)}.step-now{margin:10px 0 6px;font-size:17px}
.lines{list-style:none;padding:0;margin:8px 0 0;max-height:22em;overflow-y:auto;font:13.5px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace}
.lines li{border-bottom:1px solid var(--rule);padding:2px 0;overflow-wrap:anywhere}
.allow{border-collapse:collapse;width:100%;max-width:820px;font-variant-numeric:tabular-nums}
.allow th,.allow td{text-align:left;padding:5px 10px 5px 0;border-bottom:1px solid var(--rule);vertical-align:top}
.allow td.n{text-align:right}.allow thead th{font-size:13px;color:var(--muted)}.allow th .hint{font-weight:400}
.allow tr[data-low] td{color:var(--warn);font-weight:700}.allow .meter{margin:6px 0 0;width:140px}
.needs{list-style:none;padding:0;margin:14px 0 6px}.needs li{padding:6px 0 6px 12px;border-left:3px solid var(--ok);margin-bottom:6px}
.needs li[data-fits=no]{border-left-color:var(--warn)}
.made{border-top:1px solid var(--rule);color:var(--muted);font-size:14px;padding-top:12px;margin-top:56px}
'''

RELOAD = '''<script>
const stamp=%s;
function y(){const v=sessionStorage.getItem('kf-y');if(v!==null){scrollTo(0,+v);sessionStorage.removeItem('kf-y')}}
addEventListener('load',y);
setInterval(async()=>{try{const r=await fetch('/stamp',{cache:'no-store'});const s=await r.json();
document.getElementById('taken').textContent=s.taken;
if(s.stamp!==stamp){sessionStorage.setItem('kf-y',scrollY);location.reload()}}catch(e){}},10000);
function dur(s){const p=n=>String(n).padStart(2,'0');return s<60?s+' s':s<3600?Math.floor(s/60)+' min '+p(s%%60)+' s':
Math.floor(s/3600)+' h '+p(Math.floor(s%%3600/60))+' min'}
function tick(){document.querySelectorAll('[data-since]').forEach(e=>{const t=Date.parse(e.dataset.since);
if(!isNaN(t))e.textContent=dur(Math.max(0,Math.floor((Date.now()-t)/1000)))});
document.querySelectorAll('[data-until]').forEach(e=>{const t=Date.parse(e.dataset.until);
if(!isNaN(t))e.textContent=dur(Math.max(0,Math.floor((t-Date.now())/1000)))})}
setInterval(tick,1000);
</script>'''


def page(m, stamp=''):
    """The whole page: one HTML document, no outside files."""
    taken = when(m['taken'])
    held = sum(len(g['held']) for g in m['gates'])
    figs = (('hot' if m['owner'] else '', len(m['owner']), 'wait on you'),
            ('', sum(1 for a in m['agents'] if a['status'] == 'working') + len(m['running']), 'agents and checks running'),
            ('', held, 'tickets held back'), ('', len(m['free']), 'free for an agent'), ('', len(m['prs']), 'open PRs'))
    errors = ''.join(f'<p>{_e(e)}</p>' for e in m['errors'])
    nav = ''.join(f'<a href="#{i}">{w}</a>' for i, w in (('owner', 'Waits on you'), ('now', 'Right now'),
                                                         ('allowance', 'Allowance'), ('held', 'Held back'),
                                                         ('pipeline', 'Pipeline'), ('specs', 'Specs'), ('road', 'Road to the Beta'),
                                                         ('checks', 'Checks'), ('today', 'Today')))
    head = m['note'].get('headline') or ''
    return ('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width, initial-scale=1"><title>KaijuFlow status board</title>'
            f'<style>{CSS}</style></head><body><nav class="nav"><div class="nav-in">{nav}</div></nav><div class="page">'
            f'<header><div class="top"><h1>KaijuFlow status board</h1><span class="stamp">Facts as of '
            f'<span id="taken">{_e(taken.strftime("%H:%M:%S") if taken else "")}</span>; checks for news every 10 s</span></div>'
            + (f'<p class="lede">The handoff note says: {_e(head)}</p>' if head else '')
            + '<div class="figs">' + ''.join(f'<div class="{c}"><b>{n}</b><span>{w}</span></div>' for c, n, w in figs) + '</div>'
            + (f'<div class="errors">{errors}</div>' if errors else '') + '</header><main>'
            + _owner_html(m) + _now_html(m) + _allowance_html(m) + _held_html(m) + _pipeline_html(m) + _specs_html(m) + _road_html(m)
            + _checks_html(m) + _today_html(m)
            + '</main><p class="made">Drawn by tools/brain/statusboard.py from gh, herdr and ~/kaijuflow-notes, with no AI usage.'
            ' Served on this laptop only.</p></div>' + RELOAD % json.dumps(stamp) + '</body></html>')


# ---------------------------------------------------------------------------------------------------------- serving

class LivePage:
    """The latest page and its stamp (a hash of the facts, the time left out), redrawn by refresh()."""

    def __init__(self, gather):
        self.gather, self.lock = gather, threading.Lock()
        self.html, self.stamp, self.taken = '', '', ''

    def refresh(self):
        snap = self.gather()
        m = board(snap)
        facts = json.dumps({k: v for k, v in snap.items() if k != 'taken'}, sort_keys=True, default=str)
        stamp = hashlib.sha1(facts.encode()).hexdigest()[:16]
        doc = page(m, stamp)
        taken = when(snap['taken'])
        with self.lock:
            self.html, self.stamp, self.taken = doc, stamp, taken.strftime('%H:%M:%S') if taken else ''

    def loop(self, every=LOCAL_EVERY):
        while True:
            time.sleep(every)
            try:
                self.refresh()
            except Exception as e:  # a bad minute must not stop the board; the next refresh tries again
                print(f'statusboard: refresh failed: {e!r}', file=sys.stderr)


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
    live = LivePage(Gatherer())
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
