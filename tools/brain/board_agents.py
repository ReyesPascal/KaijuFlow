"""The status board's Agent activity part (#501; #509 builds it out): every agent, what it is doing and its status
(working, asking you, finished), from herdr's agent list.

Snapshot fact: `agents`, a list of Agent (board_snapshot.py). Until #509 reads `kf-agent`'s record, an agent's
progress file is still matched by its name and its ticket is the first #n of its pane title, as #479 did.
"""
import datetime
import json
import os
import re
import subprocess
import time

import board_snapshot as bs
from board_words import ago, e, first_sentence, plain

NOTES = os.path.expanduser('~/kaijuflow-notes')
PROGRESS_AGE = 12 * 3600  # a progress file older than this belongs to no running agent
SKIP_DIRS = {'.git', 'brain-runs', 'recordings', 'sources', 'node_modules', 'archive'}
HERDR_STATUS = {'working': 'working', 'blocked': 'asking', 'done': 'finished'}  # any other: idle


def herdr_agents():
    done = subprocess.run(['herdr', 'agent', 'list'], capture_output=True, text=True, timeout=10)
    if done.returncode:
        raise OSError((done.stderr or done.stdout).strip()[:200] or 'herdr agent list failed')
    return json.loads(done.stdout)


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
                        .strftime('%Y-%m-%dT%H:%M:%SZ'), 'last': first_sentence(last)})
    return sorted(out, key=lambda p: p['updated'], reverse=True)


def agents_from(listing, progress):
    """herdr's agents as Agents: what each is doing (its pane title), its status, and its progress file when one is
    named after it."""
    out = []
    for a in (listing.get('result') or {}).get('agents', []):
        name = a.get('name') or ''
        prog = next((p for p in progress if p['file'][:-len('-progress.md')] == name), None) or next(
            (p for p in progress if name and (name in p['file'] or p['file'][:-len('-progress.md')] in name)), None)
        doing = a.get('terminal_title_stripped') or ''
        ticket = re.search(r'#(\d+)', doing)
        out.append({'name': name, 'ticket': int(ticket.group(1)) if ticket else None, 'doing': doing,
                    'status': HERDR_STATUS.get(a.get('agent_status') or '', 'idle'), 'report': None,
                    'progress': {'updated': prog['updated'], 'last': prog['last']} if prog else None,
                    'cwd': a.get('cwd') or ''})
    return out


def gather(ctx):
    return {'agents': agents_from(ctx.list_agents(), read_progress(ctx.notes, now=ctx.clock()))}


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
