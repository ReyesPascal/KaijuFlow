"""Tests for board_quest_page.py, the status board's main quest drawing (#501, #507): the paths side by side, each
step's words, each barrier with the steps behind it.

    python3 -I -m unittest discover -s tools/brain -p 'test_board_quest_page.py'
"""
import re
import unittest

import board_quest_page as bqp
import board_samples as s
import statusboard as sb
from test_statusboard import text_of


class Drawing(unittest.TestCase):
    def setUp(self):
        self.html = bqp.section(s.snapshot())

    def test_steps_behind_a_barrier_come_after_it_on_the_path(self):
        words = text_of(self.html.split('<div class="paths"')[1])
        self.assertLess(words.index('#812 The token bucket'), words.index('Barrier · lifts when #812 The token bucket is done'))
        self.assertLess(words.index('Barrier · lifts when #812 The token bucket is done'), words.index('#813 Retry on a busy answer'))
        self.assertIn('Waits on #812 The token bucket.', words)
        self.assertLess(words.index('Barrier lifted · #801 A cache for the lookups is done'), words.index('#812 The token bucket'))

    def barrier(self, html, number):
        m = re.search(rf'<li class="barrier[^"]*"[^>]*data-holder="{number}"[^>]*>(.*?)</li>', html, re.S)
        self.assertIsNotNone(m, f'no barrier held by #{number}')
        return m.group(0)

    def test_a_barrier_is_a_steel_chain_with_a_padlock_across_the_path(self):
        closed = self.barrier(self.html, 812)
        self.assertIn('<svg class="chain"', closed)
        self.assertIn('class="lock"', closed)
        self.assertNotIn('gold', closed)  # steel until it lifts
        self.assertNotIn('lifted', closed)

    def test_a_lifted_barrier_stays_gold_its_chain_fallen_apart_and_its_lock_open(self):
        lifted = self.barrier(self.html, 801)
        self.assertIn('class="barrier lifted"', lifted)
        self.assertIn('var(--gold-mid)', lifted)
        self.assertIn('class="shackle"', lifted)
        self.assertIn('class="glow"', lifted)

    def test_the_lifted_animation_runs_only_for_a_step_closed_in_the_last_24_hours(self):
        self.assertNotIn('fresh', self.barrier(self.html, 801))  # closed 35 hours before the facts were taken
        quest = s.snapshot()['quest']
        quest['paths'][0]['items'][1]['closed_at'] = '2026-12-02T03:00:00Z'  # 23 h 14 min before
        self.assertIn('class="barrier lifted fresh"', self.barrier(bqp.section(s.snapshot(quest=quest)), 801))
        quest['paths'][0]['items'][1]['closed_at'] = '2026-12-02T02:00:00Z'  # 24 h 14 min before
        self.assertNotIn('fresh', self.barrier(bqp.section(s.snapshot(quest=quest)), 801))
        for rule in re.findall(r'([^{}]*)\{[^{}]*animation:', bqp.CSS):
            self.assertIn('.fresh', rule)  # nothing else moves

    def test_a_piece_not_a_ticket_yet_says_what_it_waits_on(self):
        words = text_of(self.html)
        self.assertIn('The lamp fixes the release needs not a ticket yet Waits on #820 Which lamps the release needs. '
                      'Then: the map gets a ticket for it.', words)

    def test_each_state_has_its_own_drawn_icon(self):
        html = bqp.section(s.snapshot(quest=s.FOUR_PATHS))
        drawn = {}
        for state, svg in re.findall(r'<li class="step" data-state="([a-z-]+)"[^>]*>.*?(<svg class="ic[^"]*".*?</svg>)', html, re.S):
            drawn.setdefault(state, svg)
        self.assertEqual(set(drawn), {'done', 'working', 'needs-you', 'held', 'not-a-ticket', 'free', 'stuck'})
        self.assertEqual(len(set(drawn.values())), 7)  # each its own shape
        self.assertIn('stroke-dasharray', drawn['not-a-ticket'])  # the question mark's dotted circle
        self.assertIn('var(--blue)', drawn['working'])
        self.assertIn('var(--magenta)', drawn['needs-you'])
        self.assertIn('var(--red)', drawn['stuck'])
        self.assertIn('var(--green)', drawn['free'])

    def test_nothing_is_fetched_from_outside(self):
        page = sb.page(s.snapshot(quest=s.FOUR_PATHS))
        for fetch in ('<img', '<link', '@import', 'url(http', 'src=', '<use'):
            self.assertNotIn(fetch, page)

    def test_the_line_runs_icon_centre_to_icon_centre_gold_where_done(self):
        css = ' '.join(bqp.CSS.split())
        seat = int(re.search(r'\.seat\{[^}]*height:(\d+)px', css).group(1))
        line = re.search(r'\.trail>li::before\{([^}]*)\}', css).group(1)
        self.assertIn(f'top:{seat // 2}px', line)  # from this icon's centre
        self.assertIn(f'bottom:-{seat // 2}px', line)  # to the next one's
        self.assertIn('.trail>li:last-child::before{display:none}', css)
        gold = re.search(r'([^{}]*)\{background:var\(--gold-mid\)\}', css.split('.trail>li::before')[1]).group(1)
        self.assertIn('.trail>li[data-state=done]::before', gold)
        self.assertIn('.trail>li.lifted::before', gold)

    def test_the_chest_is_the_milestone(self):
        self.assertIn('All paths lead to: The Lantern release', text_of(self.html))


if __name__ == '__main__':
    unittest.main()
