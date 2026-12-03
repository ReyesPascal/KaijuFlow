"""Tests for board_asks.py, the status board's row under the main quest (#501, #510): Waits on you and the strip,
Side quests, When you have a minute; and the open PRs read from the tracker's answer.

    python3 -I -m unittest discover -s tools/brain -p 'test_board_asks.py'
"""
import unittest

import board_asks as ba
import board_samples as s
from test_statusboard import text_of


class WaitsOnYou(unittest.TestCase):
    def test_only_what_stops_work_until_the_owner_acts_first_first(self):
        gh = dict(s.SOURCES['GitHub'], owner_fix='type `! gh auth login`', error='the login ran out')
        snap = s.snapshot(now=dict(s.NOW_WAITS, paused='the review of #812'), sources={'GitHub': gh})
        self.assertEqual([w['what'] for w in ba.waits(snap)], [
            'GitHub cannot be read: the login ran out', 'the review of #812: paused by you: say go to carry on',
            'The lead session waits on you: Building the token bucket', 'Agent review-831 is asking you: Reviewing PR #831 '
            'a second time'])
        strip = text_of(ba.strip_html(snap))
        self.assertEqual(strip, 'Waits on you: GitHub cannot be read: the login ran out. type ! gh auth login (and 3 more below)')

    def test_no_strip_when_nothing_waits(self):
        snap = s.snapshot(agents=[], quest=s.NO_MILESTONE)
        self.assertEqual(ba.waits(snap), [])
        self.assertEqual(ba.strip_html(snap), '')


class Tracker(unittest.TestCase):
    def test_the_open_prs_from_the_answer(self):
        prs = ba.read_prs(s.GRAPHQL['data']['asks'])
        self.assertEqual(prs, s.PRS)
        self.assertEqual(ba.graphql('o/r').split('{')[0], 'asks: repository(owner:"o",name:"r")')


if __name__ == '__main__':
    unittest.main()
