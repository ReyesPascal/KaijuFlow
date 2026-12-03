"""Tests for statusboard.py (the status board, #479). A fixed snapshot stands in for gh, herdr and the notes folder; no
network, no herdr.

    python3 -I -m unittest discover -s tools/brain -p 'test_statusboard.py'
"""
import html
import io
import json
import os
import re
import shutil
import tempfile
import threading
import time
import unittest
import urllib.request

import brainrun
import checkkinds
import statusboard as sb


def issue(number, title, state='open', labels=('ready-for-agent',), assignees=(), blocked_by=(), body='', closed_at=None,
          sub=None):
    """One ticket as statusboard.normalise_issue gives it (`blocked_by`: (number, title, state) triples)."""
    return {'number': number, 'title': title, 'state': state, 'labels': list(labels), 'assignees': list(assignees),
            'blocked_by': [{'number': n, 'title': t, 'state': s} for n, t, s in blocked_by],
            'purpose': sb.purpose(body), 'body': body, 'url': f'https://github.com/o/r/issues/{number}', 'closed_at': closed_at,
            'sub_issues': sub or []}


SPEC = issue(425, 'Spec: recipes and Bake-offs', labels=('spec',), sub=[
    issue(449, 'Recipes are stored with their trophies', state='closed', body='## What\n\nA recipe is kept with its trophy.'),
    issue(454, 'Kaiju Search asks by the trophied recipe', assignees=('builder',), blocked_by=[(449, 'Recipes are stored', 'closed')],
          body='## What\n\nSearch asks by the best recipe first. More words here.'),
    issue(455, 'A Bake-off tries two recipes side by side', blocked_by=[(454, 'Kaiju Search asks by the trophied recipe', 'open')],
          body='Part of #425.\n\n## What\n\nTwo recipes race on the same title.'),
    issue(428, 'The way is a value', blocked_by=[(455, 'A Bake-off tries two recipes side by side', 'open')]),
])
ROAD = issue(484, 'Map: the Road to the Beta (Wayfinder)', labels=('spec', 'wayfinder:map'),
             body='## Destination\n\n**The Road to the Beta is clear:** every piece decided.\n\n## Not yet specified\n\n'
                  '- **The play fixes the Beta needs:** they hang on the first full check.\n'
                  '- **The Road\'s build order:** how the specs line up.\n\n## Out of scope\n\n- Windows.',
             sub=[issue(485, 'The install pieces left from Ultimate', state='closed', labels=('wayfinder:research',)),
                  issue(490, 'The Installer: what you click and what it sets up', labels=('wayfinder:grilling',),
                        blocked_by=[(485, 'The install pieces', 'closed')]),
                  issue(491, 'The Updater: how a new Version reaches you', labels=('wayfinder:grilling',),
                        blocked_by=[(490, 'The Installer: what you click and what it sets up', 'open')]),
                  issue(493, 'Which open work the Beta needs', labels=('wayfinder:grilling',),
                        blocked_by=[(274, 'First quick check and first full check', 'open')])])
BUILD_MAP = issue(183, 'Spec: KaijuFlow and AltMount alone', labels=('spec',), sub=[
    SPEC, ROAD,
    issue(274, 'First quick check and first full check', labels=('ready-for-human',),
          blocked_by=[(479, 'Status board', 'open')], body='## What\n\nThe first real-use checks of the Beta.'),
    issue(479, 'Status board: a browser tab of diagrams', assignees=('me',), body='## What\n\nA page that keeps itself up to date.'),
    issue(461, 'Health check passes a release with no file for the episode', labels=('bug', 'ready-for-agent'),
          blocked_by=[(493, 'Which open work the Beta needs', 'open')]),
    issue(463, 'Unscramble drops a good Source on a brief 430', labels=('bug', 'ready-for-agent'),
          blocked_by=[(493, 'Which open work the Beta needs', 'open')]),
    issue(404, 'Unscramble names the failed read', body='## Why\n\nSo a fail says which part was missing.'),
])

SNAPSHOT = {
    'taken': '2026-12-02T23:50:00Z',
    'repo': 'o/r',
    'maps': {'183': BUILD_MAP},
    'specs': [SPEC, ROAD],
    'others': [issue(469, 'Drill-down marker: an empty list marks a fix reopened', labels=('needs-info',)),
               issue(471, 'Case log: conclude a second cause under one fingerprint', labels=('bug',),
                     blocked_by=[(493, 'Which open work the Beta needs', 'open')])],  # on no map
    'prs': [
        {'number': 423, 'title': 'Diagnosis sees a refusal after a blocked Source of the same name', 'draft': False,
         'head': 'diag-same-name-refusal', 'base': 'main', 'mergeable': 'MERGEABLE', 'ci': 'SUCCESS',
         'updated': '2026-12-02T20:00:00Z', 'purpose': 'A refusal is matched to the right Source.', 'closes': [],
         'url': 'https://github.com/o/r/pull/423'},
        {'number': 500, 'title': 'Status board', 'draft': True, 'head': 'status-board-479', 'base': 'main',
         'mergeable': 'MERGEABLE', 'ci': 'PENDING', 'updated': '2026-12-02T23:40:00Z', 'purpose': '',
         'closes': [{'number': 479, 'title': 'Status board: a browser tab of diagrams'}],
         'url': 'https://github.com/o/r/pull/500'},
        {'number': 501, 'title': 'Recipes: the Bake-off', 'draft': False, 'head': 'bake-off-455', 'base': 'search-recipes-425',
         'mergeable': 'CONFLICTING', 'ci': 'FAILURE', 'updated': '2026-12-02T22:00:00Z', 'purpose': 'Two recipes race.',
         'closes': [], 'url': 'https://github.com/o/r/pull/501'},
    ],
    'today': [{'when': '2026-12-02T15:00:00Z', 'kind': 'merged', 'number': 494, 'title': 'GLOSSARY: Versions and the Beta'},
              {'when': '2026-12-02T15:00:30Z', 'kind': 'closed', 'number': 495, 'title': 'Words for the Road'},
              {'when': '2026-12-02T12:00:00Z', 'kind': 'closed', 'number': 489, 'title': 'Look over closed issues'}],
    'agents': [
        {'name': 'build-454', 'status': 'working', 'task': 'Building #454: Search asks by the trophied recipe',
         'cwd': '/home/brain/code/KF-wt-454', 'progress': {'file': 'build-454-progress.md', 'updated': '2026-12-02T23:45:00Z',
                                                           'last': 'Step 3 of 5: the red test passes'}},
        {'name': 'review-423', 'status': 'blocked', 'task': 'Reviewing PR #423 a second time', 'cwd': '/home/brain/code/KF-wt-same-name',
         'progress': None},
    ],
    'running': [{'what': 'Integration suites', 'detail': 'tests/integration/run-ci.sh'}],
    'checks': [
        {'folder': '2026-12-02T181851Z-quick-check', 'kind': 'quick check', 'started': '2026-12-02T18:18:51Z', 'verdict': 'pass',
         'line': 'Pass: 0 fails in 5 titles.'},
        {'folder': '2026-12-02T135955Z-full-check', 'kind': 'full check', 'started': '2026-12-02T13:59:55Z', 'verdict': 'fail',
         'line': 'Fail: 2 of 40 titles failed (Joker, Upstream Color).'},
    ],
    'note': {'headline': 'next: build #479, the status board, with the Road on it',
             'next_command': '/kf build #479 (the status board), with the Road from map #484 on it',
             'for_owner': ['Delete the 214 older remote branches already merged into main?']},
    'errors': [],
}


def text_of(fragment):
    """The visible words of an HTML fragment, tags dropped and spaces folded."""
    return ' '.join(html.unescape(re.sub(r'<[^>]+>', ' ', fragment)).split())


def section(page, sid):
    m = re.search(rf'<section[^>]*\bid="{sid}"[^>]*>(.*?)</section>', page, re.S)
    if not m:
        raise AssertionError(f'no section {sid!r} on the page')
    return m.group(1)


class PageFromSnapshot(unittest.TestCase):
    """#479's red test: each fact of the snapshot is in its diagram, and the owner's items are at the top."""

    @classmethod
    def setUpClass(cls):
        cls.page = sb.page(sb.board(SNAPSHOT))

    def test_sections_in_order_with_the_owner_first(self):
        order = [m.group(1) for m in re.finditer(r'<section[^>]*\bid="([a-z-]+)"', self.page)]
        self.assertEqual(order, ['owner', 'now', 'allowance', 'held', 'pipeline', 'specs', 'road', 'checks', 'today'])

    def test_waits_on_the_owner(self):
        owner = text_of(section(self.page, 'owner'))
        self.assertIn('review-423', owner)  # a blocked agent waits on an answer
        self.assertIn('Reviewing PR #423 a second time', owner)
        self.assertNotIn('#274', owner)  # ready-for-human but held back by #479: not the owner's turn yet
        self.assertIn('#490', owner)  # a grilling that can start: the owner talks
        self.assertIn('The Installer: what you click and what it sets up', owner)
        self.assertIn('#469', owner)  # needs-info
        self.assertIn('Delete the 214 older remote branches', owner)
        self.assertNotIn('#491', owner)  # a grilling still held back is not the owner's yet

    def test_right_now_shows_agents_with_their_task_and_progress(self):
        now = text_of(section(self.page, 'now'))
        for words in ('build-454', 'Building #454: Search asks by the trophied recipe', 'Step 3 of 5: the red test passes',
                      'review-423', 'Integration suites', 'PR #500'):
            self.assertIn(words, now)

    def test_held_back_is_grouped_by_what_holds_it(self):
        held = section(self.page, 'held')
        groups = re.findall(r'<div class="gate"[^>]*>(.*?)</div><!--gate-->', held, re.S)
        by_blocker = {re.search(r'#(\d+)', g).group(1): text_of(g) for g in groups}
        self.assertIn('Health check passes a release with no file for the episode', by_blocker['493'])
        self.assertIn('Unscramble drops a good Source on a brief 430', by_blocker['493'])
        self.assertIn('Case log: conclude a second cause', by_blocker['493'])  # a ticket on no map is held back too
        self.assertIn('Which open work the Beta needs', by_blocker['493'])
        self.assertIn('First quick check and first full check', by_blocker['479'])
        free = text_of(held[held.index('id="free"'):])
        self.assertIn('#404', free)
        self.assertIn('So a fail says which part was missing.', free)  # the box says what it is for
        self.assertNotIn('#461', free)

    def test_a_link_inside_a_specs_chain_is_folded_but_a_chain_across_maps_is_not(self):
        held = section(self.page, 'held')
        self.assertNotIn('data-blocker="455"', held)  # #428 waits on #455, both held, both in spec #425
        self.assertIn('#428 waits on #455', text_of(held))
        self.assertIn('data-blocker="274"', held)  # #493 (the Road) waits on #274 (the build map): a gate of its own

    def test_pipeline_places_each_pr_at_its_stage(self):
        pipe = section(self.page, 'pipeline')
        rows = {int(m.group(1)): m.group(0) for m in re.finditer(r'<li class="pr" data-pr="(\d+)".*?</li>', pipe, re.S)}
        self.assertEqual(set(rows), {423, 500, 501})
        self.assertIn('data-stage="merge"', rows[423])
        self.assertIn('data-stage="building"', rows[500])
        self.assertIn('Status board: a browser tab of diagrams', text_of(rows[500]))  # what it brings: the ticket it closes
        self.assertIn('data-stuck', rows[501])
        self.assertIn('conflicts', text_of(rows[501]))
        self.assertIn('into search-recipes-425', text_of(rows[501]))

    def test_spec_graph_holds_its_tickets_with_their_states(self):
        specs = section(self.page, 'specs')
        self.assertIn('Spec: recipes and Bake-offs', text_of(specs))
        nodes = dict(re.findall(r'<g class="node" data-n="(\d+)" data-state="([a-z-]+)"', specs))
        self.assertEqual(nodes, {'449': 'done', '454': 'working', '455': 'blocked', '428': 'blocked'})
        snap = json.loads(json.dumps(SNAPSHOT))
        snap['specs'][0]['sub_issues'].append(issue(430, 'An old done ticket', state='closed'))
        drawn = re.findall(r'data-n="(\d+)"', section(sb.page(sb.board(snap)), 'specs'))
        self.assertNotIn('430', drawn)  # done and holding nothing back: left out, and counted
        self.assertGreaterEqual(len(re.findall(r'<path class="edge"', specs)), 3)

    def test_road_draws_the_map_to_the_beta(self):
        road = section(self.page, 'road')
        nodes = dict(re.findall(r'<g class="node" data-n="(\d+)" data-state="([a-z-]+)"', road))
        self.assertEqual(nodes.get('485'), 'done')
        self.assertEqual(nodes.get('490'), 'owner')
        self.assertEqual(nodes.get('491'), 'blocked')
        self.assertEqual(nodes.get('274'), 'blocked')  # a blocker from outside the map is drawn too
        words = text_of(road)
        self.assertIn('The Beta', words)
        self.assertIn('The play fixes the Beta needs', words)  # not yet specified, drawn dashed
        self.assertNotIn('Windows', words)

    def test_checks_and_today(self):
        checks = text_of(section(self.page, 'checks'))
        self.assertIn('Pass: 0 fails in 5 titles.', checks)
        self.assertIn('Fail: 2 of 40 titles failed', checks)
        today = text_of(section(self.page, 'today'))
        self.assertLess(today.index('GLOSSARY: Versions and the Beta'), today.index('Look over closed issues'))  # newest first
        self.assertIn('GLOSSARY: Versions and the Beta and closed #495 Words for the Road', today)  # closed by the merge

    def test_a_failed_source_is_said_on_the_page(self):
        snap = dict(SNAPSHOT, errors=['GitHub: could not read (HTTP 502); showing 23:40 UTC'])
        self.assertIn('could not read (HTTP 502)', text_of(sb.page(sb.board(snap))))

    def test_everything_is_escaped(self):
        snap = json.loads(json.dumps(SNAPSHOT))
        snap['agents'][0]['task'] = '<script>alert(1)</script>'
        self.assertNotIn('<script>alert', sb.page(sb.board(snap)))


class Ideas(unittest.TestCase):
    def test_an_idea_is_not_work_an_agent_or_the_owner_can_start(self):
        # rules.md "Note to self is an idea for later": an owner's idea is an issue labelled `idea`, acted on only when
        # the owner picks it up, so it is in none of the board's lanes of work
        idea = issue(510, 'Idea: a drill-down on how checks are tested', labels=('idea',))
        m = sb.board(dict(SNAPSHOT, others=SNAPSHOT['others'] + [idea]))
        self.assertNotIn(510, [t['number'] for lane in ('free', 'yours', 'working') for t in m[lane]])
        self.assertNotIn('#510', text_of(sb.page(m)))


class Purpose(unittest.TestCase):
    def test_first_sentence_of_what_or_why(self):
        self.assertEqual(sb.purpose('Part of #183. From the retro.\n\n## Why\n\nOwner said so. Then more.'), 'Owner said so.')
        self.assertEqual(sb.purpose('## What\n\nA **status board**: a [page](http://x) that `runs`.\n'),
                         'A status board: a page that runs.')
        self.assertEqual(sb.purpose(''), '')
        self.assertEqual(sb.purpose('## Where\n\nKaijuFlow.\n\n## What\n\nThe list keeps one order.'), 'The list keeps one order.')
        self.assertEqual(sb.purpose('## Component\n\nBrain tools.'), '')
        self.assertEqual(sb.purpose('KaijuFlow. Grilled on Monday in a file.\n\n## Why\n\nA long why.\n\n'
                                    '## What to build\n\n- Auto-play is fixed: always on.\n- More.'),
                         'Auto-play is fixed: always on.')  # #451: the first item of "What to build"
        self.assertEqual(sb.purpose('KaijuFlow. Grilled on Monday in a file.'), 'Grilled on Monday in a file.')
        self.assertLessEqual(len(sb.purpose('## What\n\n' + 'word ' * 100)), 161)


class Note(unittest.TestCase):
    def test_reads_next_command_and_owner_lines(self):
        text = ('# Handoff: where KaijuFlow stands (2026-12-02 ~23:50 UTC; next: build #479)\n\n## Next command\n```\n/kf go\n```\n'
                '## Open, waiting\n- **For the owner:** delete the old branches? A mock-up can go.\n- other\n'
                '- **Opened for the owner by #486:** Manifexus has a check-in; the owner should confirm it.\n')
        note = sb.read_note(text)
        self.assertEqual(note['next_command'], '/kf go')
        self.assertEqual(note['headline'], 'next: build #479')
        self.assertEqual(note['for_owner'], ['delete the old branches? A mock-up can go.',
                                             'Opened for the owner by #486 Manifexus has a check-in; the owner should confirm it.'])


class Gather(unittest.TestCase):
    """The parts of gather that read local files: check folders and progress files."""

    def test_checks_and_progress(self):
        with tempfile.TemporaryDirectory() as d:
            run = os.path.join(d, 'brain-runs', '2026-12-02T181851Z-quick-check')
            os.makedirs(run)
            with open(os.path.join(run, 'meta.json'), 'w') as f:
                json.dump({'kind': 'quick check', 'started': '2026-12-02T18:18:51.657Z', 'verdict': 'pass'}, f)
            with open(os.path.join(run, 'report.md'), 'w') as f:
                f.write('# Quick check\n\nPass: 0 fails in 5 titles.\n')
            os.makedirs(os.path.join(d, 'brain-runs', 'old-timed-run'))  # no meta.json: left out
            checks = sb.read_checks(os.path.join(d, 'brain-runs'))
            self.assertEqual([(c['kind'], c['verdict'], c['line']) for c in checks],
                             [('quick check', 'pass', 'Pass: 0 fails in 5 titles.')])
            with open(os.path.join(d, 'build-454-progress.md'), 'w') as f:
                f.write('# Progress\n\n- step 1 done\n- **step 2**: red test written\n\n')
            prog = sb.read_progress(d, max_age_s=3600)
            self.assertEqual([(p['file'], p['last']) for p in prog], [('build-454-progress.md', 'step 2: red test written')])

    def test_every_kind_of_check_is_read(self):
        with tempfile.TemporaryDirectory() as d:
            for kind in checkkinds.NAMES:
                folder = os.path.join(d, kind.replace(' ', '-'))
                os.makedirs(folder)
                with open(os.path.join(folder, 'meta.json'), 'w') as f:
                    json.dump({'kind': kind, 'started': '2026-11-30T00:00:00Z'}, f)
            self.assertEqual(sorted(c['kind'] for c in sb.read_checks(d)), sorted(checkkinds.NAMES))

    def test_agents_from_herdr(self):
        listing = {'result': {'agents': [{'name': 'build-454', 'agent_status': 'working', 'cwd': '/x',
                                          'terminal_title_stripped': 'Building #454'}]}}
        progress = [{'file': 'build-454-progress.md', 'updated': 't', 'last': 'step 2'}]
        agents = sb.agents_from(listing, progress)
        self.assertEqual(agents, [{'name': 'build-454', 'status': 'working', 'task': 'Building #454', 'cwd': '/x',
                                   'progress': progress[0]}])


def fake_proc(root, procs, btime=1764000000):
    """A /proc of `procs` ({pid: (argv, start epoch)}): each one's cmdline and the start time in its stat (clock ticks after
    boot, `btime` in /proc/stat), as Linux gives them."""
    proc = os.path.join(root, 'proc')
    os.makedirs(proc, exist_ok=True)
    with open(os.path.join(proc, 'stat'), 'w') as f:
        f.write(f'cpu  1 2 3 4\nbtime {btime}\nprocesses 9\n')
    for pid, (argv, start) in procs.items():
        os.makedirs(os.path.join(proc, str(pid)))
        with open(os.path.join(proc, str(pid), 'cmdline'), 'wb') as f:
            f.write(b'\0'.join(a.encode() for a in argv) + b'\0')
        with open(os.path.join(proc, str(pid), 'stat'), 'w') as f:
            f.write(f'{pid} (python3 x) S ' + ' '.join(['0'] * 18) + f' {int((start - btime) * sb.CLK_TCK)} 0 0\n')
    return proc


QUICK_CMD = ['/usr/bin/python3', '-I', 'tools/brain/brainrun.py', 'check', '--quick', '--rebuild-image']
FULL_CMD = ['/usr/bin/python3', '-I', 'tools/brain/brainrun.py', 'check', '--full', '--standing-go']


def epoch(iso):
    return sb.when(iso).timestamp()


def write_progress(runs, folder, lines):
    os.makedirs(os.path.join(runs, folder), exist_ok=True)
    with open(os.path.join(runs, folder, 'progress.log'), 'w') as f:
        f.write(''.join(ln + '\n' for ln in lines))


class RunningCheck(unittest.TestCase):
    """#496: while a check or a Drill-down runs, the board reads its progress file (brainrun.PROGRESS) and the process
    list: its kind and folder, titles done out of those planned, the title playing now and its step, its time so far
    and each finished title's line; when it ends, its result and exit."""

    def test_the_board_reads_a_check_folder_as_brainrun_writes_it(self):
        from test_quickcheck import CheckWorld, check_cfg, run_check
        cfg, seen = check_cfg(self), {}
        start = epoch('2026-11-25T09:59:00Z')  # the command started a minute before its folder: the preflight
        proc = fake_proc(tempfile.mkdtemp(dir=cfg['runs_root']), {4242: (QUICK_CMD, start)})

        class Watched(CheckWorld):
            def check_visit(self, kind, vid, pause_s, step=None):
                if vid == 'tt0000003':
                    seen['old film'] = sb.read_check(cfg['runs_root'], proc)
                return super().check_visit(kind, vid, pause_s, step)
        code, out = run_check(cfg, Watched())
        self.assertEqual(code, 0, out)
        now = seen['old film']
        self.assertEqual({k: now[k] for k in ('state', 'kind', 'folder', 'done', 'planned', 'titles_done', 'titles_drawn', 'title',
                                              'step', 'step_at', 'started')},
                         {'state': 'running', 'kind': 'quick check', 'folder': '2026-11-25T100000Z-quick-check', 'done': 2,
                          'planned': 5, 'titles_done': 2, 'titles_drawn': 5, 'title': 'Old Film', 'step': 'list',
                          'step_at': '2026-11-25T10:00:40Z', 'started': '2026-11-25T09:59:00Z'})
        self.assertEqual(now['lines'], ['10:00:40 [2/5] Second Film: video list 2.0 s start 3.0 s',
                                        '10:00:30 [1/5] First Film: video list 2.0 s start 3.0 s'])  # newest first
        shutil.rmtree(os.path.join(proc, '4242'))  # the command has ended
        ended = sb.read_check(cfg['runs_root'], proc, now=epoch('2026-11-25T10:05:00Z'))
        self.assertEqual({k: ended[k] for k in ('state', 'result', 'exit', 'ended', 'ended_at')},
                         {'state': 'ended', 'result': 'pass', 'exit': 0, 'ended': 'Pass: 0 fails in 5 titles.',
                          'ended_at': '2026-11-25T10:01:10Z'})
        self.assertEqual(len(ended['lines']), 5)

    def test_before_its_folder_the_check_is_in_its_preflight_or_building_the_image(self):
        with tempfile.TemporaryDirectory() as d:
            runs = os.path.join(d, 'runs')
            write_progress(runs, '2026-12-02T181851Z-quick-check', [  # the last check, ended before this one started
                '18:18:51 [0/?] quick check started', '18:19:59 [5/5] ended: pass, exit 0: Pass: 0 fails in 5 titles.'])
            proc = fake_proc(d, {4242: (FULL_CMD, epoch('2026-12-02T23:40:00Z'))})
            now = sb.read_check(runs, proc, now=epoch('2026-12-02T23:50:00Z'))
            self.assertEqual({k: now[k] for k in ('state', 'kind', 'folder', 'step', 'started', 'lines')},
                             {'state': 'starting', 'kind': 'full check', 'folder': None, 'step': 'preflight',
                              'started': '2026-12-02T23:40:00Z', 'lines': []})
            built = []

            class Archive:
                stdout = io.BytesIO()

                def wait(self):
                    pass
            brainrun.build_image('abc', '/repo', popen=lambda *a, **k: Archive(), run=lambda argv, **k: built.append(argv))
            os.makedirs(os.path.join(proc, '4250'))
            with open(os.path.join(proc, '4250', 'cmdline'), 'wb') as f:  # brainrun.build_image's own docker build
                f.write(b'\0'.join(a.encode() for a in built[0]) + b'\0')
            self.assertEqual(sb.read_check(runs, proc)['step'], 'image build')
            with open(os.path.join(proc, '4250', 'cmdline'), 'wb') as f:  # another image's build is not the check's
                f.write(b'docker\0build\0-t\0' + brainrun.IMAGE.encode() + b'-old\0-\0')
            self.assertEqual(sb.read_check(runs, proc)['step'], 'preflight')

    def test_a_folder_whose_start_time_cannot_be_read_is_the_running_checks_while_it_has_no_ending(self):
        with tempfile.TemporaryDirectory() as d:
            runs = os.path.join(d, 'runs')
            write_progress(runs, '2026-13-45T100000Z-full-check', [  # its name's time is no date
                '10:00:00 [0/?] full check started', '10:00:00 [0/?] > draw', '10:00:09 [0/25] > reset'])
            proc = fake_proc(d, {4242: (FULL_CMD, epoch('2026-12-02T23:40:00Z'))})
            now = sb.read_check(runs, proc, now=epoch('2026-12-02T23:50:00Z'))
            self.assertEqual({k: now[k] for k in ('state', 'folder', 'step', 'step_at', 'folder_started', 'started')},
                             {'state': 'running', 'folder': '2026-13-45T100000Z-full-check', 'step': 'reset', 'step_at': None,
                              'folder_started': None, 'started': '2026-12-02T23:40:00Z'})
            write_progress(runs, '2026-13-45T100000Z-full-check', [
                '10:00:00 [0/?] full check started', '10:00:05 [0/?] ' + brainrun.ended_line('failed', 1, 'The draw could not be made.')])
            self.assertEqual(sb.read_check(runs, proc)['state'], 'starting')  # one that ended is an earlier check's

    def test_the_ending_line_is_read_as_brainrun_writes_it(self):
        line = brainrun.ended_line('NULL', 2, 'No verdict: drunkenslug: limit reached at 10:00')
        self.assertEqual(brainrun.read_ended(line), ('NULL', 2, 'No verdict: drunkenslug: limit reached at 10:00'))
        self.assertIsNone(brainrun.read_ended('reset kaijuflow: up'))
        self.assertEqual(brainrun.read_ended(brainrun.ENDED + 'what'), ('?', None, 'what'))  # an ending it cannot read whole

    def test_a_full_check_past_midnight_and_a_check_cut_off_without_its_ending(self):
        with tempfile.TemporaryDirectory() as d:
            runs = os.path.join(d, 'runs')
            write_progress(runs, '2026-12-02T235000Z-full-check', [
                '23:50:00 [0/?] full check started', '23:50:00 [0/?] > draw', '23:50:09 [0/25] > reset',
                '23:50:09 [0/25] titles: 0 of 20 done',
                '23:50:30 [0/25] reset kaijuflow: up', '00:07:35 [3/25] Film 12: video list 2.0 s start 3.0 s; watched 120 s',
                '00:07:35 [3/25] titles: 2 of 20 done',
                '00:07:35 [3/25] > browse: Show 104 S01E02',
                '00:07:36 [3/25] opened Show 104 S01E02 and left it: its list had 2 Sources in 1.0 s',
                '00:07:36 [3/25] > list: Film 3', '00:07:39 [3/25] > Browse pause: Film 3',
                '00:07:44 [3/25] > press of Best: Film 3', '00:10:05 [3/25] > watch: Film 3',
                '00:12:05 [3/25] > log wait: Film 3'])
            proc = fake_proc(d, {4242: (FULL_CMD, epoch('2026-12-02T23:45:00Z'))})
            now = sb.read_check(runs, proc, now=epoch('2026-12-03T00:12:30Z'))
            self.assertEqual({k: now[k] for k in ('state', 'kind', 'done', 'planned', 'title', 'step', 'step_at')},
                             {'state': 'running', 'kind': 'full check', 'done': 3, 'planned': 25, 'title': 'Film 3',
                              'step': 'log wait', 'step_at': '2026-12-03T00:12:05Z'})
            self.assertEqual(now['lines'][:2], ['00:07:36 [3/25] opened Show 104 S01E02 and left it: its list had 2 Sources in 1.0 s',
                                                '00:07:35 [3/25] Film 12: video list 2.0 s start 3.0 s; watched 120 s'])
            page = sb.page(sb.board(dict(SNAPSHOT, taken='2026-12-03T00:12:30Z', check=now)))
            words = text_of(section(page, 'now'))
            for said in ('Full check', '2 of 20 titles done · 3 of 25 plays', 'Film 3', 'log wait', '2026-12-02T235000Z-full-check',
                         'Film 12: video list 2.0 s start 3.0 s; watched 120 s'):
                self.assertIn(said, words)
            self.assertIn('data-since="2026-12-03T00:12:05Z"', section(page, 'now'))  # the step's time ticks in the page
            shutil.rmtree(os.path.join(proc, '4242'))  # killed: no ending was written
            gone = sb.read_check(runs, proc, now=epoch('2026-12-03T00:11:00Z'))
            self.assertEqual((gone['state'], gone['title']), ('cut off', 'Film 3'))
            self.assertIn('stopped without writing its ending', text_of(section(sb.page(sb.board(dict(SNAPSHOT, check=gone))), 'now')))

    def test_an_ended_check_says_its_result_and_exit_and_links_the_checks(self):
        ended = {'state': 'ended', 'kind': 'drill-down', 'folder': '2026-12-02T120000Z-drill-down', 'started': '2026-12-02T12:00:00Z',
                 'done': 1, 'planned': 1, 'title': None, 'step': None, 'step_at': None, 'result': 'FAIL', 'exit': 4,
                 'ended': 'Fail: 1 of 1 title failed (The Witcher S01E01).', 'ended_at': '2026-12-02T12:04:00Z',
                 'lines': ['12:03:00 [1/1] The Witcher S01E01: no video list 3.1 s start 9.0 s']}
        now = section(sb.page(sb.board(dict(SNAPSHOT, check=ended))), 'now')
        self.assertIn('Drill-down ended: FAIL, exit 4: Fail: 1 of 1 title failed (The Witcher S01E01).', text_of(now))
        self.assertIn('href="#checks"', now)
        self.assertNotIn('class="check"', section(sb.page(sb.board(SNAPSHOT)), 'now'))  # no check folder: nothing said


def standin_log(runs, folder, lines):
    os.makedirs(os.path.join(runs, folder, 'logs'), exist_ok=True)
    with open(os.path.join(runs, folder, 'logs', 'standin.log'), 'w') as f:
        f.write('stand-in record list=check on 0.0.0.0:1340\n' + ''.join(ln + '\n' for ln in lines))


class Allowance(unittest.TestCase):
    """#496: each switched-on indexer's searches and downloads (Used, Limit, Left, its reset), read as `brainrun.py usage`
    reads them, and what a quick and a full check need with whether each fits, as the preflight judges it; no request."""

    def setUp(self):
        from test_settings import make_copies, put_limits
        self.td = make_copies(self, enabled=('ninjacentral', 'drunkenslug'), disabled=('althub',))
        put_limits(os.path.join(self.td, 'indexers.json'), {'ninjacentral': (2000, 450), 'drunkenslug': (1000, 100),
                                                             'althub': (500, 50)})
        self.runs = os.path.join(os.path.dirname(self.td), 'runs')
        t = int(epoch('2026-12-02T20:00:00Z') * 1000)
        early = int(epoch('2026-12-02T01:30:00Z') * 1000)  # the oldest search still in the last 24 hours at 23:50
        standin_log(self.runs, '2026-12-02T013000Z-quick-check',
                    [f'RECORD ninjacentral api t=movie&imdbid=1 -> 200 10 bytes from=1.2.3.4 t={early}',
                     f'RECORD ninjacentral api t=movie&imdbid=1 -> 200 10 bytes from=1.2.3.4 t={early - 2 * 3600 * 1000}'])
        standin_log(self.runs, '2026-12-02T200000Z-quick-check',
                    [f'RECORD drunkenslug api t=search&q=x -> 200 10 bytes from=1.2.3.4 t={t}'] * 200
                    + [f'RECORD ninjacentral api t=movie&imdbid=1 -> 200 10 bytes from=1.2.3.4 t={t}'] * 3
                    + [f'RECORD ninjacentral nzb abc -> 200 10 bytes from=1.2.3.4 t={t}',
                       f'HIT ninjacentral api t=movie&imdbid=1 -> 200 10 bytes t={t}',  # a replay costs nothing
                       f'RECORD althub api t=search&q=x -> 200 10 bytes from=1.2.3.4 t={t}'])

    def read(self):
        import socket
        from unittest import mock
        with mock.patch.object(socket, 'socket', side_effect=AssertionError('the allowance asked the network')):
            return sb.read_allowance(self.td, self.runs, now=epoch('2026-12-02T23:50:00Z'))

    def test_each_switched_on_indexers_used_limit_and_left_and_what_each_check_needs(self):
        got = self.read()
        self.assertIsNone(got['problem'])
        self.assertEqual([(r['name'], r['backup'], r['search'], r['download'], r['reset'], r['frees']) for r in got['rows']], [
            ('ninjacentral', False, {'used': 4, 'limit': 2000, 'left': 1996}, {'used': 1, 'limit': 450, 'left': 449},
             'rolling: the last 24 hours', {'search': '2026-12-03T01:30:00Z', 'download': '2026-12-03T20:00:00Z'}),
            ('drunkenslug', False, {'used': 200, 'limit': 1000, 'left': 800}, {'used': 0, 'limit': 100, 'left': 100},
             'rolling: the last 24 hours', {'search': '2026-12-03T20:00:00Z', 'download': None})])
        # in the key file's order; althub is switched off: left out. A rolling allowance frees up as the oldest
        # request it counts turns 24 hours old (the one at 23:30 the day before is not counted)
        quick, full = got['needs']
        self.assertEqual((quick['kind'], quick['search'], quick['download'], quick['fits'], quick['why']),
                         ('quick check', 127, 150, True, []))
        self.assertEqual((full['kind'], full['search'], full['download'], full['backup'], full['fits']),
                         ('full check', 902, 180, {'search': 182, 'download': 36}, False))
        self.assertEqual(full['why'], ['drunkenslug has 800 searches left today, and the check may need 902: wait for its '
                                       'reset (brainrun.py usage shows the allowance).'])
        page = sb.page(sb.board(dict(SNAPSHOT, taken='2026-12-02T23:50:00Z', allowance=got)))
        words = text_of(section(page, 'allowance'))
        early, late = sb.hm('2026-12-03T01:30:00Z'), sb.hm('2026-12-03T20:00:00Z')
        for said in (f'drunkenslug rolling: the last 24 hours; the oldest counted search frees up in 20 h 10 min at {late}; '
                     'no download counted searches 200 1000 800 downloads 0 100 100',
                     f'ninjacentral rolling: the last 24 hours; the oldest counted search frees up in 1 h 40 min at {early}, '
                     f'the oldest counted download in 20 h 10 min at {late} searches 4 2000 1996 downloads 1 450 449',
                     'A quick check fits: it may need 127 searches of each indexer and 150 downloads between them.',
                     'A full check does not fit: drunkenslug has 800 searches left today, and the check may need 902',
                     "This counts this machine only: the stand-in's requests to the indexers."):
            self.assertIn(said, words)
        self.assertIn('data-until="2026-12-03T01:30:00Z"', section(page, 'allowance'))  # the page counts down to it
        self.assertEqual(sb._frees_html({'search': None, 'download': None}, '2026-12-02T23:50:00Z'), '; nothing counted in them')
        self.assertIn('href="#allowance"', page)

    def test_a_clock_reset_says_when_it_last_reset_and_a_backup_its_part(self):
        from test_settings import make_copies, put_limits
        self.td = make_copies(self, enabled=('ninjacentral', 'drunkenslug'), backups=('drunkenslug',))
        put_limits(os.path.join(self.td, 'indexers.json'), {'ninjacentral': (2000, 450)}, reset='04:00')
        put_limits(os.path.join(self.td, 'indexers.json'), {'drunkenslug': (1000, 100)})
        got = self.read()
        rows = {r['name']: r for r in got['rows']}
        self.assertEqual((rows['ninjacentral']['reset'], rows['ninjacentral']['frees']),
                         ('daily at 04:00 UTC, last at 2026-12-02T04:00:00Z', None))  # it all frees up at its reset
        self.assertTrue(rows['drunkenslug']['backup'])
        words = text_of(section(sb.page(sb.board(dict(SNAPSHOT, allowance=got))), 'allowance'))
        self.assertIn('drunkenslug (a backup indexer)', words)
        self.assertIn('(182 searches and 36 downloads of a backup indexer)', words)

    def test_limits_that_cannot_be_read_are_said_in_one_sentence(self):
        os.remove(os.path.join(self.td, 'indexers.json'))
        got = self.read()
        self.assertIn('There is no key file yet', got['problem'])
        self.assertIn('There is no key file yet', text_of(section(sb.page(sb.board(dict(SNAPSHOT, allowance=got))), 'allowance')))


FIXTURE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixtures', '2026-12-02-statusboard', 'graphql.json')


class FakeGh:
    """Answers the board's two gh calls from a captured GraphQL answer (2026-12-02, bodies cut to 600 characters);
    `fail` makes every call fail as gh does when GitHub answers 502."""

    def __init__(self):
        self.calls, self.fail = 0, False

    def __call__(self, args):
        self.calls += 1
        if self.fail:
            raise sb.GhError('HTTP 502')
        if args[:2] == ['repo', 'view']:
            return json.dumps({'owner': {'login': 'ReyesPascal'}, 'name': 'KaijuFlow'})
        assert args[:2] == ['api', 'graphql'] and any(a.startswith('query=') for a in args), args
        with open(FIXTURE) as f:
            return f.read()


class GatherTheWholeBoard(unittest.TestCase):
    """The gatherer the server runs, on a captured gh answer, a fake herdr, a notes folder and a fake /proc: the page
    drawn from it holds the real tracker's facts, and a failed read keeps them with the time they were read."""

    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        d = self.dir.name
        self.note = os.path.join(d, 'NEXT_SESSION.md')
        with open(self.note, 'w') as f:
            f.write('# Handoff (2026-12-02; next: build #479)\n\n## Next command\n```\n/kf build #479\n```\n'
                    '- **For the owner:** delete the old branches?\n')
        os.makedirs(os.path.join(d, 'runs'))
        proc = os.path.join(d, 'proc', '4242')
        os.makedirs(proc)
        with open(os.path.join(proc, 'cmdline'), 'wb') as f:
            f.write(b'/usr/bin/python3\0-I\0tools/brain/brainrun.py\0check\0--full\0')
        os.makedirs(os.path.join(d, 'proc', '4243'))
        with open(os.path.join(d, 'proc', '4243', 'cmdline'), 'wb') as f:
            f.write(b'vim\0tools/brain/brainrun.py\0')  # an editor on the file is not a check
        self.clock = [1764719400.0]  # 2026-12-02T23:50:00Z
        self.gh = FakeGh()
        listing = {'result': {'agents': [{'name': 'review-1', 'agent_status': 'blocked', 'cwd': '/x',
                                          'terminal_title_stripped': 'Reviewing PR #495'}]}}
        self.gather = sb.Gatherer(run_gh=self.gh, clock=lambda: self.clock[0], list_agents=lambda: listing, test_dir=os.path.join(d, 'td'),
                                  note=self.note, notes=d, runs=os.path.join(d, 'runs'), proc=os.path.join(d, 'proc'))

    def tearDown(self):
        self.dir.cleanup()

    def test_the_page_from_a_real_gh_answer(self):
        snap = self.gather()
        self.assertEqual(snap['errors'], [])
        page = sb.page(sb.board(snap))
        owner = text_of(section(page, 'owner'))
        self.assertIn('Agent review-1 is waiting for your answer', owner)
        self.assertIn('#490 The Installer: what you click and what it sets up', owner)
        self.assertIn('delete the old branches?', owner)
        held = section(page, 'held')
        self.assertIn('data-blocker="493"', held)
        self.assertIn('#471', held)  # on no map, held back by #493
        road = dict(re.findall(r'<g class="node" data-n="(\d+)" data-state="([a-z-]+)"', section(page, 'road')))
        self.assertEqual({k: road[k] for k in ('485', '490', '491', '274', '479')},
                         {'485': 'done', '490': 'owner', '491': 'blocked', '274': 'blocked', '479': 'working'})
        now = text_of(section(page, 'now'))
        self.assertIn('A real-use check (brainrun.py) check --full', now)
        self.assertEqual(now.count('A real-use check'), 1)
        self.assertIn('Full check starting Now: the preflight', now)  # #496: no folder yet, so in its preflight
        self.assertIn('There is no key file yet', text_of(section(page, 'allowance')))  # #496: this world has no test folder
        self.assertIn('PR #423', text_of(section(page, 'pipeline')))

    def test_gh_is_asked_once_every_two_minutes_and_a_failure_keeps_the_last_facts(self):
        first = self.gather()
        calls = self.gh.calls
        self.clock[0] += 60
        self.gather()
        self.assertEqual(self.gh.calls, calls)  # within TRACKER_EVERY: no new call
        self.gh.fail = True
        for _ in range(2):  # two failed tries: the time shown stays the time the facts were read
            self.clock[0] += sb.TRACKER_EVERY
            snap = self.gather()
        read_at = time.strftime('%H:%M', time.localtime(1764719400.0))
        self.assertEqual(snap['errors'], [f'GitHub: could not read (HTTP 502); showing what it said at {read_at}'])
        self.assertEqual(snap['prs'], first['prs'])
        self.assertIn('could not read (HTTP 502)', text_of(sb.page(sb.board(snap))))

    def test_a_check_folder_that_cannot_be_read_keeps_the_last_check_read(self):
        from unittest import mock
        first = self.gather()
        self.assertEqual(first['check']['state'], 'starting')
        self.clock[0] += 15
        with mock.patch.object(sb, 'read_check', side_effect=ValueError("time data '2026-13-45T100000Z' does not match")):
            snap = self.gather()  # a source that fails keeps its last good facts (the Gatherer)
        self.assertEqual(snap['check'], first['check'])
        self.assertEqual(snap['errors'], ["Running check: could not read (ValueError: time data '2026-13-45T100000Z' "
                                          "does not match); showing what it said at "
                                          + time.strftime('%H:%M', time.localtime(1764719400.0))])
        self.assertIn('Full check starting', text_of(section(sb.page(sb.board(snap)), 'now')))


class Serve(unittest.TestCase):
    def test_serves_the_page_on_loopback_only(self):
        state = sb.LivePage(gather=lambda: SNAPSHOT)
        state.refresh()
        server = sb.make_server(state, port=0)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            host, port = server.server_address
            self.assertEqual(host, '127.0.0.1')
            body = urllib.request.urlopen(f'http://127.0.0.1:{port}/').read().decode()
            self.assertIn('id="owner"', body)
            stamp = json.loads(urllib.request.urlopen(f'http://127.0.0.1:{port}/stamp').read())
            self.assertEqual(stamp['stamp'], state.stamp)
            with self.assertRaises(urllib.error.HTTPError) as caught:
                urllib.request.urlopen(f'http://127.0.0.1:{port}/etc/passwd')
            caught.exception.close()
            other = urllib.request.Request(f'http://127.0.0.1:{port}/', headers={'Host': 'evil.example:8479'})
            with self.assertRaises(urllib.error.HTTPError) as caught:  # a page of another site through a renamed address
                urllib.request.urlopen(other)
            self.assertEqual(caught.exception.code, 403)
            caught.exception.close()
        finally:
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    unittest.main()
