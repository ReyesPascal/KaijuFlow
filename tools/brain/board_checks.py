"""The status board's Checks part (#496, #501; #508 builds on it): the check running now (its folder's progress.log and
the process list) and the indexer allowance with what a quick and a full check need, read from files alone, and the
Checks section drawn from them.

Snapshot facts: `check` (read_check) and `allowance` (read_allowance); board_snapshot.py.
"""
import datetime
import os
import re
import time

import allowance
import brainrun
import checkkinds
from board_words import clock, duration, e as _e, iso as _iso, since as _since, until as _until, when
from common import DEFAULT_TEST_DIR

RUNS = os.path.expanduser('~/kaijuflow-notes/brain-runs')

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


def _use(rows, want, as_backup):
    """What a check may use of each indexer in `rows` and what would be left of it after (#508): left after = left minus
    what it may use (below 0 when it does not fit). Searches: the check's of each indexer. Downloads are shared (the
    preflight holds the indexers together against them), so it may use up to the check's downloads of any one, as much as
    it has left. A backup indexer: its own part of both (brainrun.check_need)."""
    out = []
    for r in rows:
        use = {}
        for kind in allowance.KINDS:
            have = r[kind]['left']
            may = as_backup[kind] if r['backup'] else min(have, want[kind]) if kind == 'download' else want[kind]
            use[kind] = {'use': may, 'left': have, 'after': have - may}
        out.append({'slug': r['slug'], 'name': r['name'], 'backup': r['backup'], **use})
    return out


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
                      'fits': not why, 'why': [str(w) for w in why], 'use': _use(shown, want, as_backup)})
    return {'rows': shown, 'problem': problem, 'needs': needs, 'switched': on is not None}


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
                f'exit {_e(c["exit"])}: {_e(c["ended"])}</h3><span class="hint">At {_e(clock(c["ended_at"]))}{_e(took)}; '
                f'its report is in its folder.</span>{folder}{lines}</div>')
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
    since = (f'<span class="hint">Running for {_since(c["started"], m["taken"])}, since {_e(clock(c["started"]))}</span>'
             if c.get('started') and c['state'] != 'cut off' else '')
    return (f'<div class="check" data-state="{_e(c["state"])}"><h3>{head}</h3>{since}{folder}{far}{step}{lines}</div>')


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
                        f'at {_e(clock(frees[kind]))}')
        else:
            none.append(f'no {kind} counted')
    return '; ' + ', '.join(said) + ''.join(f'; {n}' for n in none)


def _left_after(n):
    return f'<b class="short">{-n} short</b>' if n < 0 else str(n)


def _card_html(n, backup):
    """A quick or a full check's card (#501, #508): whether it fits now (the preflight's sentences when not), what it may
    use of each indexer and what would be left of each after it."""
    name = checkkinds.NAMES[n['kind']]
    need = (f"At most {n['search']} searches of each indexer and {n['download']} downloads between them"
            + (f" ({n['backup']['search']} searches and {n['backup']['download']} downloads of a backup indexer)" if backup else '')
            + '.')
    fits = ('<p class="fits">✓ Fits now</p>' if n['fits'] else
            '<p class="fits">✕ Does not fit now</p>' + ''.join(f'<p class="why">{_e(w)}</p>' for w in n['why']))
    rows = []
    for u in n.get('use') or []:
        who = _e(u['name']) + (' <span class="hint">(a backup indexer)</span>' if u['backup'] else '')
        for i, kind in enumerate(allowance.KINDS):
            c = u[kind]
            up_to = 'up to ' if kind == 'download' and not u['backup'] else ''
            rows.append('<tr>' + (f'<th rowspan="2">{who}</th>' if i == 0 else '') + f'<td>{allowance.KIND_NAMES[kind]}</td>'
                        f'<td class="n">may use {up_to}{c["use"]}</td><td class="n">left after {_left_after(c["after"])}</td></tr>')
    table = f'<table class="use"><tbody>{"".join(rows)}</tbody></table>' if rows else ''
    return (f'<div class="card" data-card="{_e(n["kind"])}" data-fits="{"yes" if n["fits"] else "no"}"><h4>{_e(name)}</h4>'
            f'{fits}<p class="hint">{_e(need)}</p>{table}</div>')


def _allowance_html(m):
    """Each switched-on indexer's searches and downloads, and whether a quick and a full check fit (#496)."""
    a = m.get('allowance')
    head = '<div id="allowance"><h3>Indexer allowance</h3>'
    if not a:
        return head + '<p class="quiet">The allowance could not be read yet.</p></div>'
    if a['problem']:
        return head + f'<p class="errors">{_e(a["problem"])}</p></div>'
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
    cards = ''.join(_card_html(n, any(r['backup'] for r in a['rows'])) for n in a['needs'])
    which = ('The indexers switched on in KaijuFlow\'s test copy' if a['switched'] else
             "KaijuFlow's test copy could not be read, so every indexer of the key file")
    return (head + f'<p class="lede">{which}: what each has used since it last reset, as <code>brainrun.py usage</code> '
            'counts it (read from files, spending no request), and whether a check fits, as the preflight judges it.</p>'
            + table + f'<div class="cards">{cards}</div><p class="hint">{_e(allowance.COLUMNS)} {_e(allowance.CAVEAT)}</p></div>')


CSS = '''
.check{margin:0 0 22px;padding:14px 16px;background:var(--panel);border-radius:12px;border-left:4px solid var(--blue)}
.check[data-state=ended]{border-left-color:var(--gold)}.check[data-result=FAIL],.check[data-state="cut off"]{border-left-color:var(--red)}
.check h3{margin-bottom:4px}.meter{height:10px;background:var(--rule);border-radius:99px;overflow:hidden;margin:10px 0 2px;max-width:520px}
.meter i{display:block;height:100%;background:var(--blue)}.step-now{margin:10px 0 6px}
.lines{list-style:none;padding:0;margin:8px 0 0;max-height:22em;overflow-y:auto;font:15px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace}
.lines li{border-bottom:1px solid var(--rule);padding:2px 0;overflow-wrap:anywhere}
.allow{border-collapse:collapse;width:100%;max-width:900px;font-variant-numeric:tabular-nums}
.allow th,.allow td{text-align:left;padding:5px 10px 5px 0;border-bottom:1px solid var(--rule);vertical-align:top}
.allow td.n{text-align:right}.allow thead th{color:var(--muted)}.allow th .hint{font-weight:400}
.allow tr[data-low] td{color:var(--red);font-weight:700}.allow .meter{margin:6px 0 0;width:140px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:14px;margin:16px 0 6px}
.card{border:2px solid var(--rule);border-radius:12px;padding:12px 16px}.card h4{font-size:20px;margin:0}
.card .fits{font-weight:700;margin:2px 0}.card[data-fits=no] .fits{color:var(--red)}.card .why{margin:4px 0}
.use{border-collapse:collapse;width:100%;margin-top:8px;font-variant-numeric:tabular-nums}
.use th,.use td{text-align:left;padding:3px 8px 3px 0;border-bottom:1px solid var(--rule);vertical-align:top}
.use td.n{text-align:right}.use .short{color:var(--red)}
'''


def gather(ctx):
    """The running check and the allowance (each kept as last read when it cannot be read: the Gatherer)."""
    out, errors = {}, []
    try:
        out['allowance'] = read_allowance(ctx.test_dir, ctx.runs, ctx.clock())
    except Exception as e:  # noqa: BLE001  (a test folder half written must not stop the board)
        out['allowance'] = None
        errors.append(f'Indexer allowance: could not read ({type(e).__name__}: {e})')
    try:
        out['check'] = read_check(ctx.runs, ctx.proc, ctx.clock())
        ctx.kept['check'] = (out['check'], ctx.clock())
    except Exception as e:  # noqa: BLE001  (a check folder half written or oddly named must not stop the board)
        had, at = ctx.kept.get('check', (None, None))
        out['check'] = had
        errors.append(f'Running check: could not read ({type(e).__name__}: {e})'
                      + (f'; showing what it said at {clock(_iso(at))}' if at else ''))
    return dict(out, errors=errors)


def section(snap):
    """Checks: the check running now (or ended lately) and the allowance with the quick and full check cards."""
    return ('<section id="checks" class="sec"><h2>Checks</h2>' + _check_html(snap) + _allowance_html(snap)
            + '</section><!--checks-->')
