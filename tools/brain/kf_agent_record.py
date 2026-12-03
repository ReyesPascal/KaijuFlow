"""kf-agent's record (#501, #509): when `kf-agent` starts an agent it writes one small JSON file in the notes (never in
the KaijuFlow repo), `~/kaijuflow-notes/agents/<name>.json`, naming the agent, its ticket and the report path its brief
gave it. The status board's Agent activity (board_agents.py) reads the agent's progress (`<report>-progress.md`, beside
the report) and its DONE (the report's last line) from that path, never by guessing from the agent's name.

    kf_agent_record.py <name> --cwd DIR [--ticket N] [--report PATH] [--watch PATH] < prompt

The ticket and report come from --ticket and --report when given, else --watch for the report, else the brief itself:
its "Report: <path>.md" and its "ticket #n" (or "Ticket: #n").
"""
import argparse
import datetime
import json
import os
import re
import sys
import time

NOTES = os.path.expanduser('~/kaijuflow-notes')
FOLDER = 'agents'  # under the notes


def folder(notes=NOTES):
    return os.path.join(notes, FOLDER)


def path_of(notes, name):
    return os.path.join(folder(notes), re.sub(r'[^A-Za-z0-9._-]', '_', name) + '.json')


def read(notes, name):
    """The record of the agent called `name`, or None."""
    try:
        with open(path_of(notes, name)) as f:
            return json.load(f)
    except FileNotFoundError:
        return None


def write(notes, record):
    """Write the record whole (a temporary file renamed over it, so the board never reads half of one)."""
    os.makedirs(folder(notes), exist_ok=True)
    ignore = os.path.join(folder(notes), '.gitignore')
    if not os.path.exists(ignore):  # live state, not notes: never committed to the notes repo
        with open(ignore, 'w') as f:
            f.write('*\n')
    path = path_of(notes, record['name'])
    tmp = f'{path}.tmp{os.getpid()}'
    with open(tmp, 'w') as f:
        json.dump(record, f, indent=1)
        f.write('\n')
    os.replace(tmp, path)


def from_prompt(prompt, watch=None):
    """The ticket and report path a brief names: {'ticket': int or None, 'report': path or None}."""
    ticket = re.search(r'\bticket:?\s+#(\d+)', prompt, re.IGNORECASE)
    report = re.search(r'\bReport:\s*(\S+?\.md)\b', prompt)
    path = watch or (report.group(1) if report else None)
    return {'ticket': int(ticket.group(1)) if ticket else None, 'report': os.path.expanduser(path) if path else None}


def _ticket(text):
    if not re.fullmatch(r'#?\d+', text.strip()):
        raise argparse.ArgumentTypeError(f'--ticket is a ticket number, not {text!r}')
    return int(text.strip().lstrip('#'))


def main(argv=None, notes=NOTES, prompt=None, clock=time.time):
    ap = argparse.ArgumentParser(prog='kf_agent_record.py', description=__doc__.splitlines()[0])
    ap.add_argument('name')
    ap.add_argument('--cwd', required=True)
    ap.add_argument('--ticket', type=_ticket)
    ap.add_argument('--report')
    ap.add_argument('--watch')
    a = ap.parse_args(argv)
    found = from_prompt(sys.stdin.read() if prompt is None else prompt, watch=a.watch)
    record = {'name': a.name, 'ticket': a.ticket or found['ticket'],
              'report': os.path.expanduser(a.report) if a.report else found['report'], 'cwd': a.cwd,
              'started': datetime.datetime.fromtimestamp(clock(), datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')}
    write(notes, record)
    return 0


if __name__ == '__main__':
    sys.exit(main())
