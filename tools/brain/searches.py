"""Each title's searches in a check (#420, spec #425; closes #418): its distinct sure Sources and the queries it asked.

A title's **sure Sources** are counted once per (indexer, release, size) across every way that indexer was asked, from
KaijuFlow's `search` lines (dev switch on); a Source sure by one way and maybe by another is sure. The before/after
summaries read this count from the report instead of working it out again (#418: the largest `sure` of any one way,
summed, was no floor).

A check's ending stores each visit's count in raw.json (`sure_sources`); `read_check` reads a check folder as recorded,
and for a folder written before #420 takes the search lines from its evidence folders.
"""
import glob
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # python3 -I leaves it off sys.path
import brainreport as br  # noqa: E402

SINCE_S = 1  # a visit's lines are read from 1 s before it started, as the check reads them (brainrun.collect_check_visit)


def sure_sources(lines):
    """{indexer: {'sure': n, 'maybe': n}} over one title's `search` lines: each distinct (release, size) of an indexer
    once, sure when any way found it sure, else maybe; a dropped result is not a Source. Indexers in the lines' order."""
    sure, maybe = {}, {}
    for s in lines:
        if s.get('step') != 'search' or not s.get('source'):
            continue
        for r in s.get('results') or []:
            key = (r.get('release'), r.get('size'))
            if r.get('flow') == 'sure':
                sure.setdefault(s['source'], set()).add(key)
            elif r.get('flow') == 'maybe':
                maybe.setdefault(s['source'], set()).add(key)
    out = {}
    for source in list(dict.fromkeys([*sure, *maybe])):
        mine = sure.get(source, set())
        out[source] = {'sure': len(mine), 'maybe': len(maybe.get(source, set()) - mine)}
    return out


def visit_lines(lines, visit):
    """A visit's `search` lines among `lines`: its id as their `ref`, from 1 s before it started."""
    lo = br.parse_ts(visit['t_start']).timestamp() - SINCE_S
    out = []
    for s in lines:
        if s.get('step') != 'search' or s.get('ref') != visit.get('id'):
            continue
        try:
            if br.parse_ts(s['t']).timestamp() < lo:
                continue
        except (KeyError, TypeError, ValueError):
            continue
        out.append(s)
    return out


def _evidence_lines(folder):
    out = []
    for path in sorted(glob.glob(os.path.join(folder, 'evidence', '*', 'steps.jsonl'))):
        with open(path, errors='replace') as f:
            for line in f:
                try:
                    out.append(json.loads(line))
                except ValueError:
                    continue
    return out


def read_check(folder):
    """A check folder as this module reads it: its meta.json, with the visits of its raw.json. A visit stored before #420
    gets its `sure_sources` from the evidence folders' search lines (None when none were kept: a play that passed)."""
    check = dict(br.read_json(os.path.join(folder, 'meta.json')) or {})
    check['visits'] = [dict(v) for v in (br.read_json(os.path.join(folder, 'raw.json')) or {}).get('visits') or []]
    lines = None
    for v in check['visits']:
        if 'sure_sources' not in v:
            lines = _evidence_lines(folder) if lines is None else lines
            v['sure_sources'] = sure_sources(visit_lines(lines, v)) or None
    return check


def _by_indexer(counts, field):
    parts = sorted(((n[field], source) for source, n in counts.items() if n[field]), key=lambda x: (-x[0], x[1]))
    total = sum(n for n, _ in parts)
    return f"{total} ({', '.join(f'{source} {n}' for n, source in parts)})" if parts else '0'


def sure_line(counts):
    """`Sure Sources: 168 (NinjaCentral 104, DrunkenSlug 64); maybe: 18 (...).`, the most first; or why not known."""
    if counts is None:
        return 'Sure Sources: not known (no search lines kept for this play: the dev switch was off, or it passed in a check from before #420).'
    return f"Sure Sources: {_by_indexer(counts, 'sure')}; maybe: {_by_indexer(counts, 'maybe')}."


def report_lines(check):
    """The report's section: per title, its sure Sources."""
    out = ['## Sources and queries', '']
    for v in check.get('visits') or []:
        out += [f"### {v.get('label')}", '', sure_line(v.get('sure_sources')), '']
    return out
