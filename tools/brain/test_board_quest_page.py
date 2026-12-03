"""Tests for board_quest_page.py, the status board's main quest drawing (#501, #507): the paths side by side, each
step's words, each barrier with the steps behind it.

    python3 -I -m unittest discover -s tools/brain -p 'test_board_quest_page.py'
"""
import re
import unittest

import board_quest_page as bqp
import board_samples as s
from test_statusboard import text_of


class Drawing(unittest.TestCase):
    def setUp(self):
        self.html = bqp.section(s.snapshot())

    def test_steps_behind_a_barrier_are_drawn_inside_it(self):
        held = re.search(r'<li class="barrier"><p class="bar">Barrier · lifts when #812 The token bucket is done</p>'
                         r'<ol class="items">(.*?)</ol></li>', self.html, re.S)
        self.assertIsNotNone(held)
        self.assertIn('#813 Retry on a busy answer', text_of(held.group(1)))
        self.assertIn('Waits on #812 The token bucket.', text_of(held.group(1)))
        self.assertIn('<li class="barrier" data-lifted><p class="bar">Barrier lifted · #801 A cache for the lookups is done',
                      self.html)

    def test_a_piece_not_a_ticket_yet_says_what_it_waits_on(self):
        words = text_of(self.html)
        self.assertIn('The lamp fixes the release needs not a ticket yet Waits on #820 Which lamps the release needs. '
                      'Then: the map gets a ticket for it.', words)

    def test_the_chest_is_the_milestone(self):
        self.assertIn('All paths lead to: The Lantern release', text_of(self.html))


if __name__ == '__main__':
    unittest.main()
