"""Tests for board_quest.py, the status board's main quest facts (#501, #506): the milestone map, its paths and
barriers. Until #506 the snapshot's path shape is walked here (board_snapshot.steps and barriers).

    python3 -I -m unittest discover -s tools/brain -p 'test_board_quest.py'
"""
import unittest

import board_quest as bq
import board_samples as s
import board_snapshot as bs


class PathShape(unittest.TestCase):
    def test_a_paths_steps_and_barriers_in_path_order(self):
        self.assertEqual([st['number'] for st in bs.steps(s.PATH_1['items'])], [801, 812, 813])
        self.assertEqual([(b['holder']['number'], b['lifted']) for b in bs.barriers(s.PATH_1['items'])],
                         [(801, True), (812, False)])
        self.assertEqual([st['state'] for st in bs.steps(s.PATH_2['items'])], [bs.NEEDS_YOU, bs.FREE, bs.NOT_A_TICKET])

    def test_not_read_until_506(self):
        self.assertEqual(bq.gather(None), {'quest': None})
        self.assertEqual(bq.graphql('o/r'), '')


if __name__ == '__main__':
    unittest.main()
