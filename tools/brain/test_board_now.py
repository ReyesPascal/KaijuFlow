"""Tests for board_now.py, the status board's now-file part (#501, #505): the current objective, from the lead
session's now-file, else from the paths.

    python3 -I -m unittest discover -s tools/brain -p 'test_board_now.py'
"""
import unittest

import board_now as bn
import board_samples as s
from test_statusboard import text_of


class Objective(unittest.TestCase):
    def test_the_lead_sessions_now_file_wins_over_the_paths(self):
        o = bn.objective(s.snapshot())
        self.assertEqual((o['number'], o['title'], o['needs_owner'], o['lead']['session']),
                         (812, 'The token bucket', False, 'lead-7'))
        box = text_of(bn.objective_html(s.snapshot()))
        self.assertIn('Current objective #812 The token bucket Building the token bucket How you got here: The cache layer '
                      'merged this morning, so the token bucket could start. What to do: Wait for the builder', box)
        self.assertNotIn('No session is leading', box)

    def test_with_no_lead_the_paths_objective(self):
        o = bn.objective(s.snapshot(now=None))
        self.assertEqual((o['number'], o['needs_owner'], o['how']), (820, True, 'Type in a new session: `/kf #820` (a grilling)'))
        html = bn.objective_html(s.snapshot(now=None))
        self.assertIn('<code>/kf #820</code>', html)
        self.assertIn('No session is leading.', text_of(html))

    def test_a_lead_waiting_on_the_owner_or_a_pause_needs_the_owner(self):
        self.assertTrue(bn.objective(s.snapshot(now=s.NOW_WAITS))['needs_owner'])
        self.assertTrue(bn.objective(s.snapshot(now=s.NOW_PAUSED))['needs_owner'])

    def test_nothing_to_lead(self):
        self.assertIsNone(bn.objective(s.snapshot(now=None, quest=s.NO_MILESTONE)))
        self.assertIn('No session is leading', text_of(bn.objective_html(s.snapshot(now=None, quest=None))))


if __name__ == '__main__':
    unittest.main()
