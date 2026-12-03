"""The status board's Agent activity part (#501, #509): every KaijuFlow agent, what it is doing and its status
(working, asking you, finished), from herdr's agent list joined with `kf-agent`'s record (kf_agent_record.py).

Only agents whose folder is the KaijuFlow repo, one of its worktrees or the notes show; the lead session does not (its
now-file is the objective). An agent's progress and its DONE are read from the report path its record names (the
progress file `<report>-progress.md` beside it), never matched by the agent's name.

Snapshot fact: `agents`, a list of Agent (board_snapshot.py).
"""
import datetime
import json
import os
import re
import subprocess

import board_now
import board_snapshot as bs
import kf_agent_record
from board_words import ago, e, first_sentence, plain

REPO_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERDR_STATUS = {'working': 'working', 'blocked': 'asking'}  # any other, without a DONE: idle
DONE = re.compile(r'DONE \S+ [0-9a-f]{7,40}$')


def herdr_agents():
    done = subprocess.run(['herdr', 'agent', 'list'], capture_output=True, text=True, timeout=10)
    if done.returncode:
        raise OSError((done.stderr or done.stdout).strip()[:200] or 'herdr agent list failed')
    return json.loads(done.stdout)


def worktrees_from(porcelain):
    """The folders `git worktree list --porcelain` names."""
    return [ln[len('worktree '):] for ln in porcelain.splitlines() if ln.startswith('worktree ')]


def worktrees(repo=REPO_DIR):
    """The KaijuFlow repo's checkouts: the main one and every worktree."""
    done = subprocess.run(['git', '-C', repo, 'worktree', 'list', '--porcelain'], capture_output=True, text=True,
                          timeout=10)
    if done.returncode:
        raise OSError((done.stderr or done.stdout).strip()[:200] or 'git worktree list failed')
    return worktrees_from(done.stdout)


def is_kaijuflow(cwd, dirs):
    """Whether a folder is one of `dirs` or inside one."""
    return bool(cwd) and any(cwd == d or cwd.startswith(d.rstrip(os.sep) + os.sep) for d in dirs if d)


def _lines(path):
    try:
        with open(path, errors='replace') as f:
            return [ln for ln in f.read().splitlines() if ln.strip()]
    except OSError:
        return None


def read_progress(report):
    """The progress file beside a report (`<report>-progress.md`): {'updated': ISO, 'last': its last line} or None."""
    path = re.sub(r'\.md$', '', report) + '-progress.md'
    lines = _lines(path)
    if not lines:
        return None
    updated = datetime.datetime.fromtimestamp(os.path.getmtime(path), datetime.timezone.utc)
    last = plain(re.sub(r'^\s*([-*]|\d+\.)\s+', '', lines[-1]))
    return {'updated': updated.strftime('%Y-%m-%dT%H:%M:%SZ'), 'last': first_sentence(last)}


def says_done(report):
    """Whether a report ends with its DONE line (the lasting brief: `DONE <branch> <sha>`)."""
    lines = _lines(report)
    return bool(lines) and bool(DONE.match(lines[-1].strip()))


def agent(a, record):
    """One herdr agent and its record (or None) as an Agent."""
    doing = a.get('terminal_title_stripped') or ''
    report = (record or {}).get('report')
    ticket = (record or {}).get('ticket')
    if ticket is None:
        found = re.search(r'#(\d+)', doing)
        ticket = int(found.group(1)) if found else None
    status = 'finished' if report and says_done(report) else HERDR_STATUS.get(a.get('agent_status') or '', 'idle')
    return {'name': a.get('name') or '', 'ticket': ticket, 'doing': doing, 'status': status, 'report': report,
            'progress': read_progress(report) if report else None, 'cwd': a.get('cwd') or ''}


def gather(ctx):
    dirs = [*ctx.list_worktrees(), ctx.notes]
    got = (getattr(ctx, 'last', {}) or {}).get(board_now)
    lead = ((got[0].get('now') if got else None) or {}).get('session')
    out = []
    for a in (ctx.list_agents().get('result') or {}).get('agents', []):
        if not is_kaijuflow(a.get('cwd') or '', dirs) or (lead and a.get('name') == lead):
            continue
        out.append(agent(a, kf_agent_record.read(ctx.notes, a.get('name') or '') if a.get('name') else None))
    return {'agents': out}


CSS = '''
.agents{border-collapse:collapse;width:100%}.agents th,.agents td{text-align:left;padding:8px 14px 8px 0;
border-bottom:1px solid var(--rule);vertical-align:top;overflow-wrap:anywhere}.agents thead th{color:var(--muted)}
.agents [data-status=working] .st{color:var(--blue)}.agents [data-status=asking] .st{color:var(--magenta);font-weight:700}
.agents [data-status=finished] .st{color:var(--gold)}.agents .hint{display:block}
'''


def section(snap):
    rows = ''.join(
        f'<tr data-status="{e(a["status"])}"><td><b>{e(a["name"])}</b></td><td>{e(a["doing"]) or "no task title yet"}'
        + (f'<span class="hint">Progress {e(ago(a["progress"]["updated"], snap["taken"]))}: {e(a["progress"]["last"])}</span>'
           if a.get('progress') else '')
        + f'</td><td class="st">{e(bs.AGENT_STATUS.get(a["status"], a["status"]))}</td></tr>' for a in snap['agents'])
    body = ('<table class="agents"><thead><tr><th>Agent</th><th>Doing</th><th>Status</th></tr></thead>'
            f'<tbody>{rows}</tbody></table>') if rows else '<p class="quiet">No agent is open.</p>'
    return f'<section id="agents" class="sec"><h2>Agent activity</h2>{body}</section><!--agents-->'
