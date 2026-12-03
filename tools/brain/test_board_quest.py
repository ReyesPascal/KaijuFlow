"""Tests for board_quest.py, the status board's main quest facts (#501, #506): the milestone map, its paths and
barriers, each step's state and words.

    python3 -I -m unittest discover -s tools/brain -p 'test_board_quest.py'
"""
import unittest

import board_quest as bq
import board_samples as s
import board_snapshot as bs


def shape(items):
    """A path's items as plain nesting: a step's key, a barrier as ('barrier', holder, lifted, [...])."""
    return [('barrier', it['holder'], it['lifted'], shape(it['items'])) if it['kind'] == 'barrier' else it['key']
            for it in items]


class Paths(unittest.TestCase):
    """Paths from blocking links alone (#501, "Paths"): each connected set is a path; done steps first, then steps
    nothing in the path holds, then each barrier with the steps behind it, nested."""

    def test_a_chain_nests_its_barriers_and_a_done_holder_lifts_its_barrier(self):
        got = bq.paths([1, 2, 3], [(1, 2), (2, 3)], done={1})
        self.assertEqual([shape(p) for p in got], [[1, ('barrier', 1, True, [2, ('barrier', 2, False, [3])])]])

    def test_unlinked_steps_are_paths_of_their_own_lowest_number_first(self):
        got = bq.paths([30, 10, 20], [(20, 21)], done=())
        self.assertEqual([shape(p) for p in got], [[10], [20, ('barrier', 20, False, [21])], [30]])

    def test_a_free_step_is_never_behind_a_barrier(self):
        # 5 holds 6; 7 is linked to the path only by holding 6 too, and waits on nothing: it stays in front
        got = bq.paths([5, 6, 7], [(5, 6), (7, 6)], done=())
        self.assertEqual([shape(p) for p in got], [[5, 7, ('barrier', 7, False, [6])]])

    def test_done_steps_come_first_then_free_ones(self):
        got = bq.paths([4, 2, 3], [(2, 3), (4, 3)], done={4})
        self.assertEqual([shape(p) for p in got], [[4, 2, ('barrier', 2, False, [3])]])

    def test_a_step_held_by_an_open_and_a_done_step_is_behind_the_open_ones_barrier(self):
        got = bq.paths([1, 2, 3, 4], [(1, 2), (2, 4), (3, 4)], done={1, 2})
        self.assertEqual([shape(p) for p in got],
                         [[1, 3, ('barrier', 1, True, [2]), ('barrier', 3, False, [4])]])

    def test_the_path_holding_the_objective_comes_first(self):
        got = bq.paths([1, 2, 9], [(1, 2)], done=(), first=9)
        self.assertEqual([shape(p) for p in got], [[9], [1, ('barrier', 1, False, [2])]])

    def test_four_paths(self):
        got = bq.paths([40, 11, 12, 20, 30, 31], [(11, 12), (30, 31)], done={11})
        self.assertEqual([shape(p) for p in got], [[11, ('barrier', 11, True, [12])], [20],
                                                   [30, ('barrier', 30, False, [31])], [40]])

    def test_a_piece_sorts_after_tickets_and_a_loop_does_not_hang(self):
        got = bq.paths(['piece 1', 7, 8], [(8, 7), (7, 8)], done=())
        self.assertEqual(len(got), 2)
        self.assertEqual(shape(got[1]), ['piece 1'])
        self.assertEqual(sorted(bs_keys(got[0])), [7, 8])


def bs_keys(items):
    return [it['key'] for it in bs.steps(items)]


class PathShape(unittest.TestCase):
    def test_a_paths_steps_and_barriers_in_path_order(self):
        self.assertEqual([st['number'] for st in bs.steps(s.PATH_1['items'])], [801, 812, 813])
        self.assertEqual([(b['holder']['number'], b['lifted']) for b in bs.barriers(s.PATH_1['items'])],
                         [(801, True), (812, False)])


if __name__ == '__main__':
    unittest.main()
