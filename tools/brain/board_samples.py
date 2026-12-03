"""Sample facts for the status board's snapshot (board_snapshot.py), made up: no fact of this machine (paths, session
names, check folders) and no real ticket. The tests and each builder of #501 use them; each part keeps its own block.

    import board_samples as s
    snap = s.snapshot(now=None)          # the full sample, with any fact replaced
"""
import copy

import board_snapshot as bs
import checkkinds

TAKEN = '2026-12-03T02:14:00Z'  # 8:14 PM US Central, Dec 2
REPO = 'o/r'


def url(n):
    return f'https://github.com/{REPO}/issues/{n}'


# ------------------------------------------------------------------ #505: the lead session's now-file

NOW = {'session': 'lead-7', 'at': '2026-12-03T02:10:00Z', 'doing': 'Building the token bucket', 'ticket': 812,
       'next': 'review the token bucket', 'waits_on': 'agent', 'story': 'The cache layer merged this morning, so the '
       'token bucket could start.', 'how': 'Wait for the builder; then say `go` in the lead session.', 'paused': None}
NOW_WAITS = dict(NOW, waits_on='owner', how='Say `go` in the lead session to start the review.')
NOW_PAUSED = dict(NOW, paused='the review of #812')


# ------------------------------------------------------------------ #506: the main quest (map `milestone:current`)

def step(number, title, state, what_to_do='', story='', waits_on=(), purpose='', closed_at=None):
    return {'kind': 'step', 'number': number, 'title': title, 'purpose': purpose, 'url': url(number) if number else '',
            'state': state, 'what_to_do': what_to_do, 'story': story,
            'waits_on': [{'number': n, 'title': t} for n, t in waits_on], 'closed_at': closed_at}


def barrier(number, title, items, lifted=False, closed_at=None):
    return {'kind': 'barrier', 'holder': {'number': number, 'title': title}, 'lifted': lifted, 'closed_at': closed_at,
            'items': items}


MILESTONE = {'number': 800, 'title': 'The Lantern release', 'url': url(800)}
PATH_1 = {'n': 1, 'items': [
    step(801, 'A cache for the lookups', bs.DONE, story='Grilled on Monday.', closed_at='2026-12-01T15:00:00Z',
         purpose='Lookups are kept for a day.'),
    barrier(801, 'A cache for the lookups', lifted=True, closed_at='2026-12-01T15:00:00Z', items=[
        step(812, 'The token bucket', bs.WORKING, what_to_do='An agent does it.', story='The cache merged, so it could start.',
             waits_on=[(801, 'A cache for the lookups')], purpose='Requests wait their turn.'),
        barrier(812, 'The token bucket', items=[
            step(813, 'Retry on a busy answer', bs.HELD, what_to_do='Then: an agent does it.',
                 waits_on=[(812, 'The token bucket')], purpose='A busy answer is asked again later.'),
        ]),
    ]),
]}
PATH_2 = {'n': 2, 'items': [
    step(820, 'Which lamps the release needs', bs.NEEDS_YOU, what_to_do='Type in a new session: `/kf #820` (a grilling)',
         story='Opened from the map.', purpose='The lamps are sorted into must and later.'),
    step(821, 'Lamp colours read from the file', bs.FREE, what_to_do='Type in a new session: `/kf #821`',
         purpose='Each lamp keeps its colour.'),
    barrier(820, 'Which lamps the release needs', items=[
        step(None, 'The lamp fixes the release needs', bs.NOT_A_TICKET, what_to_do='Then: the map gets a ticket for it.',
             waits_on=[(820, 'Which lamps the release needs')]),
    ]),
]}
QUEST = {'milestone': MILESTONE, 'paths': [PATH_1, PATH_2],
         'objective': step(820, 'Which lamps the release needs', bs.NEEDS_YOU,
                           what_to_do='Type in a new session: `/kf #820` (a grilling)', story='Opened from the map.')}
FOUR_PATHS = dict(QUEST, paths=[PATH_1, PATH_2,
                                {'n': 3, 'items': [step(830, 'A stuck merge of the wicks', bs.STUCK,
                                                        what_to_do='Say: `fix PR #831`')]},
                                {'n': 4, 'items': [step(840, 'Old lamp notes', bs.DONE, closed_at='2026-11-20T10:00:00Z')]}])
NO_MILESTONE = {'milestone': None, 'paths': [], 'objective': None}


# ------------------------------------------------------------------ #509: agent activity

AGENTS = [
    {'name': 'build-812', 'ticket': 812, 'doing': 'Building #812: the token bucket', 'status': 'working',
     'report': '/notes/build-800/report-812.md', 'progress': {'updated': '2026-12-03T02:12:00Z',
                                                             'last': 'Slice 2 of 4: the refill test passes'},
     'cwd': '/code/wt-812'},
    {'name': 'review-831', 'ticket': 831, 'doing': 'Reviewing PR #831 a second time', 'status': 'asking',
     'report': None, 'progress': None, 'cwd': '/code/wt-831'},
    {'name': 'build-801', 'ticket': 801, 'doing': 'Building #801: a cache for the lookups', 'status': 'finished',
     'report': '/notes/build-800/report-801.md', 'progress': {'updated': '2026-12-01T14:50:00Z', 'last': 'DONE board-801 abc1234'},
     'cwd': '/code/wt-801'},
]


# ------------------------------------------------------------------ #510: side quests, chores and PRs

PRS = [
    {'number': 831, 'title': 'Wicks: merge the two lists', 'draft': False, 'head': 'wicks-830', 'base': 'main',
     'mergeable': 'CONFLICTING', 'ci': 'FAILURE', 'updated': '2026-12-02T22:00:00Z', 'purpose': 'One list of wicks.',
     'closes': [{'number': 830, 'title': 'A stuck merge of the wicks'}], 'url': f'https://github.com/{REPO}/pull/831'},
    {'number': 832, 'title': 'Lamp colours', 'draft': True, 'head': 'colours-821', 'base': 'main', 'mergeable': 'MERGEABLE',
     'ci': 'PENDING', 'updated': '2026-12-03T01:00:00Z', 'purpose': '', 'closes': [],
     'url': f'https://github.com/{REPO}/pull/832'},
]
SIDE_QUESTS = [
    {'kind': 'pr', 'number': 831, 'title': 'Wicks: merge the two lists', 'url': PRS[0]['url'],
     'why': 'it conflicts with main', 'say': 'fix PR #831', 'done': False},
    {'kind': 'issue', 'number': 850, 'title': 'Tidy the lamp test names', 'url': url(850), 'why': '',
     'say': 'start side quest #850', 'done': False},
    {'kind': 'issue', 'number': 851, 'title': 'Spell the wick sizes one way', 'url': url(851), 'why': '', 'say': '',
     'done': True},
]
CHORES = [
    {'number': 860, 'title': 'Delete the merged branches', 'url': url(860), 'say': 'delete the 37 merged branches'},
    {'number': 861, 'title': 'Answer the lamp shop check-in', 'url': url(861), 'say': 'the lamp shop check-in is fine'},
]


def pr_node(p):
    """A PR as the tracker's GraphQL answer gives it (board_asks.read_prs reads it back)."""
    return {'number': p['number'], 'title': p['title'], 'body': p['purpose'], 'isDraft': p['draft'], 'headRefName': p['head'],
            'baseRefName': p['base'], 'mergeable': p['mergeable'], 'updatedAt': p['updated'], 'url': p['url'],
            'closingIssuesReferences': {'nodes': p['closes']},
            'commits': {'nodes': [{'commit': {'statusCheckRollup': {'state': p['ci']} if p['ci'] else None}}]}}


# ------------------------------------------------------------------ the tracker's answer, each part's alias

GRAPHQL = {'data': {'asks': {'pullRequests': {'nodes': [pr_node(p) for p in PRS]}},
                    'rateLimit': {'cost': 1, 'remaining': 4999}}}


# ------------------------------------------------------------------ #508: the running check and the allowance (#496)

CHECK = {'state': 'running', 'kind': checkkinds.FULL, 'folder': '2026-12-03T013000Z-full-check', 'started': '2026-12-03T01:29:00Z',
         'folder_started': '2026-12-03T01:30:00Z', 'done': 3, 'planned': 25, 'titles_done': 2, 'titles_drawn': 20,
         'title': 'Film 3', 'step': 'watch', 'step_at': '2026-12-03T02:12:00Z', 'result': None, 'exit': None,
         'ended': None, 'ended_at': None, 'by_owner': False,
         'lines': ['02:05:00 [3/25] Film 12: video list 2.0 s start 3.0 s; watched 120 s']}
ALLOWANCE = {'switched': True, 'problem': None, 'rows': [
    {'slug': 'lampindexer', 'name': 'lampindexer', 'reset': 'rolling: the last 24 hours',
     'frees': {'search': '2026-12-03T20:00:00Z', 'download': None}, 'backup': False,
     'search': {'used': 200, 'limit': 1000, 'left': 800}, 'download': {'used': 0, 'limit': 100, 'left': 100}}],
    'needs': [{'kind': checkkinds.QUICK, 'search': 127, 'download': 150, 'backup': {'search': 26, 'download': 30},
               'fits': True, 'why': [], 'use': [
                   {'slug': 'lampindexer', 'name': 'lampindexer', 'backup': False, 'search': {'use': 127, 'left': 800, 'after': 673},
                    'download': {'use': 100, 'left': 100, 'after': 0}}]},
              {'kind': checkkinds.FULL, 'search': 902, 'download': 180, 'backup': {'search': 182, 'download': 36},
               'fits': False, 'why': ['lampindexer has 800 searches left today, and the check may need 902: wait for its '
                                      'reset (brainrun.py usage shows the allowance).'], 'use': [
                   {'slug': 'lampindexer', 'name': 'lampindexer', 'backup': False, 'search': {'use': 902, 'left': 800, 'after': -102},
                    'download': {'use': 100, 'left': 100, 'after': 0}}]}]}


# ------------------------------------------------------------------ #511: sources

SOURCES = {'GitHub': {'name': 'GitHub', 'ok': False, 'read_at': '2026-12-03T02:00:00Z', 'since': '2026-12-03T02:02:00Z',
                      'error': 'HTTP 502', 'owner_fix': None, 'fixed': None},
           'herdr': {'name': 'herdr', 'ok': True, 'read_at': TAKEN, 'since': None, 'error': '', 'owner_fix': None,
                     'fixed': None}}


# ------------------------------------------------------------------ the whole sample

SNAPSHOT = dict(bs.empty(TAKEN, REPO), now=NOW, quest=QUEST, agents=AGENTS, side_quests=SIDE_QUESTS, chores=CHORES,
                prs=PRS, check=CHECK, allowance=ALLOWANCE, sources=SOURCES)


def snapshot(**facts):
    """A deep copy of the full sample snapshot, with the given facts replaced."""
    return dict(copy.deepcopy(SNAPSHOT), **copy.deepcopy(facts))
