"""Tests for board_quest_page.py, the status board's main quest drawing (#501, #507): the paths side by side, each
step's words and icon, each barrier and its art, the chest and the tooltips.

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
        words = seen(self.html.split('<div class="paths"')[1])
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

    def test_the_paths_flow_into_one_gold_line_ending_at_a_treasure_chest_with_the_milestone(self):
        html = bqp.section(s.snapshot(quest=s.FOUR_PATHS))
        flow = re.search(r'<div class="flow"[^>]*>(.*?)</div><!--flow-->', html, re.S)
        self.assertIsNotNone(flow)
        self.assertLess(html.index('<div class="paths"'), html.index('<div class="flow"'))
        self.assertEqual(flow.group(1).count('<i></i>'), 4)  # one drop from each path
        chest = re.search(r'<div class="chest">(.*?)</div>', html, re.S).group(1)
        self.assertIn('<svg class="ic chest-ic"', chest)
        self.assertEqual(text_of(chest), 'The Lantern release')
        self.assertIn('var(--gold-mid)', chest)

    def test_more_than_four_paths_wrap_and_still_flow_into_the_chest(self):
        five = dict(s.FOUR_PATHS, paths=s.FOUR_PATHS['paths'] + [{'n': 5, 'items': [s.step(870, 'Wick lengths', 'free')]}])
        html = bqp.section(s.snapshot(quest=five))
        self.assertIn('style="--n:4"', html)  # four columns a row; the fifth wraps
        self.assertEqual(re.search(r'<div class="flow"[^>]*>(.*?)</div><!--flow-->', html, re.S).group(1).count('<i></i>'), 4)
        two = bqp.section(s.snapshot())
        self.assertIn('style="--n:2"', two)



def step_words(html, number):
    """What a step shows on its path (its tooltip left out)."""
    m = re.search(rf'<li class="step"[^>]*data-number="{number}"[^>]*>(.*?)</li>', html, re.S)
    return seen(m.group(1)) if m else None


class TheLook(unittest.TestCase):
    """#512: the main quest as the prototype the owner chose: one framed card, a few words a step."""

    def setUp(self):
        self.html = bqp.section(s.snapshot())
        self.css = ' '.join(bqp.CSS.split())

    def test_the_main_quest_is_one_framed_card_ending_at_a_framed_chest(self):
        self.assertRegex(self.css, r'(^|\})\.quest\{[^}]*border:2px solid var\(--ink\)[^}]*border-radius:16px')
        chest = re.search(r'<div class="chest">(.*?)</div><!--chest-->', self.html, re.S)
        self.assertEqual(text_of(chest.group(1)), 'The Lantern release Every path ends here.')
        self.assertRegex(self.css, r'\.chest\{[^}]*border:[^}]*var\(--gold-mid\)')
        self.assertLess(self.html.index('<div class="chest">'), self.html.index('</section><!--quest-->'))

    def test_a_done_step_is_its_title_alone(self):
        self.assertEqual(step_words(self.html, 801), '#801 A cache for the lookups')

    def test_a_held_step_is_its_title_and_then(self):
        self.assertEqual(step_words(self.html, 813), '#813 Retry on a busy answer Then: an agent does it.')

    def test_a_piece_is_its_name_and_one_short_line(self):
        self.assertEqual(step_words(self.html, 'none'), 'The lamp fixes the release needs not a ticket yet')
        quest = s.snapshot()['quest']
        quest['paths'][1]['items'][2]['items'][0]['purpose'] = 'Its fails are what get fixed.'
        self.assertEqual(step_words(bqp.section(s.snapshot(quest=quest)), 'none'),
                         'The lamp fixes the release needs Its fails are what get fixed.')

    def test_a_step_waiting_on_another_path_too_says_so_in_one_line(self):
        quest = s.snapshot()['quest']
        held = quest['paths'][0]['items'][1]['items'][1]['items'][0]  # #813, behind #812 on Path 1
        held['waits_on'].append({'number': 820, 'title': 'Which lamps the release needs'})
        self.assertEqual(step_words(bqp.section(s.snapshot(quest=quest)), 813),
                         '#813 Retry on a busy answer Then: an agent does it. Also waits on #820 (Path 2).')

    def test_the_tooltip_is_small_and_by_its_step(self):
        tip = re.search(r'\.tip\{([^}]*)\}', self.css).group(1)
        self.assertIn('max-width:380px', tip)
        self.assertNotIn('right:0', tip)

    def test_the_barrier_fits_its_path_column(self):
        chain = re.search(r'\.chain\{([^}]*)\}', self.css).group(1)
        self.assertIn('width:100%', chain)
        self.assertIn('max-width:260px', chain)

    def test_held_back_is_a_skull_and_crossbones_the_padlock_only_on_barriers(self):
        held = bqp.ICON['held']
        self.assertIn('class="skull"', held)
        self.assertIn('class="bones"', held)
        self.assertIn('var(--slate)', held)
        self.assertNotIn('var(--red)', held)  # not stuck's colour
        self.assertIn('viewBox="0 0 24 24"', held)  # same size as the others
        self.assertNotIn('<rect', held)  # no padlock body

def tip_of(html, number):
    m = re.search(rf'<li class="step"[^>]*data-number="{number}"[^>]*>.*?<div class="tip" role="tooltip">(.*?)</div>', html, re.S)
    return text_of(m.group(1)) if m else None


def seen(html):
    """The words on the page, tooltips left out."""
    return text_of(re.sub(r'<div class="tip" role="tooltip">.*?</div>', ' ', html, flags=re.S))


class Tooltips(unittest.TestCase):
    """#501, story 29: hovering a step shows, in large plain text, what it is, what it waits on (or what waits on it),
    how it got here and what to do, and nothing more."""

    def setUp(self):
        self.html = bqp.section(s.snapshot())

    def test_a_step_says_what_it_is_what_waits_on_it_how_it_got_here_and_what_to_do(self):
        self.assertEqual(tip_of(self.html, 812), 'Requests wait their turn. Waiting on it: #813 Retry on a busy answer. '
                                                 'How it got here: The cache merged, so it could start. What to do: An agent does it.')

    def test_a_held_step_says_what_it_waits_on_and_what_to_do_once_it_opens(self):
        self.assertEqual(tip_of(self.html, 813), 'A busy answer is asked again later. Waits on: #812 The token bucket. '
                                                 'Once it opens: an agent does it.')

    def test_a_piece_waiting_on_a_step_is_named_without_a_number(self):
        tip = tip_of(self.html, 820)
        self.assertIn('Waiting on it: The lamp fixes the release needs.', tip)
        self.assertNotIn('#None', self.html)

    def test_a_done_step_says_what_it_is_and_how_it_got_here(self):
        self.assertEqual(tip_of(self.html, 801), 'Lookups are kept for a day. How it got here: Grilled on Monday.')

    def test_a_step_with_no_purpose_says_its_title(self):
        self.assertEqual(tip_of(self.html, 'none'), 'The lamp fixes the release needs Waits on: #820 Which lamps the '
                                                    'release needs. Once it opens: the map gets a ticket for it.')

    def test_the_tip_shows_on_hover_and_keyboard_focus_in_large_text(self):
        css = ' '.join(bqp.CSS.split())
        self.assertIn('.step:hover>.tip,.step:focus-within>.tip{display:block}', css)
        self.assertRegex(css, r'\.tip\{[^}]*font-size:18px')
        self.assertIn('tabindex="0"', re.search(r'<li class="step"[^>]*data-number="813"[^>]*>', self.html).group(0))

    def test_the_purpose_is_in_the_tooltip_not_on_the_path(self):
        self.assertNotIn('Requests wait their turn.', seen(self.html))

    def test_what_to_do_reads_with_a_mark_and_a_held_step_says_then(self):
        words = seen(self.html)
        self.assertIn('▸ Type in a new session: /kf #821', words)
        self.assertIn('<b>Then:</b> an agent does it.', self.html)


if __name__ == '__main__':
    unittest.main()
