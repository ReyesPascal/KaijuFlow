"""Tests for the full check (#271, spec #268): the watch and its freeze detection, the viewer's steps between plays, the
replacement draw of a hard-case title with nothing to play, the next episode and the search by name, and the check's
run through brainrun.quick_check_command in a fake world (test_quickcheck.CheckWorld, with a watch and a viewer).
    python3 -I -m unittest discover -s tools/brain -p 'test_fullcheck.py'
"""
import random
import unittest

import common
import fullcheck as fc
import quickcheck as qc
from test_quickcheck import visit

MB = 1_000_000


class Clock:
    """A clock that moves only when a read takes time or the watch sleeps."""

    def __init__(self):
        self.t, self.sleeps = 0.0, []

    def __call__(self):
        return self.t

    def sleep(self, s):
        self.sleeps.append(s)
        self.t += s


def reader(clock, took=0.5, bad=None):
    """read(offset, length, timeout) that takes `took` seconds; `bad(offset)` gives (seconds, why) for a read that goes
    wrong (why None: it only took that long)."""
    reads = []

    def read(offset, length, timeout):
        reads.append((offset, length, timeout))
        spent, why = (bad(offset) if bad else None) or (took, None)
        clock.t += min(spent, timeout)
        if spent > timeout:
            return False, f'no bytes in {timeout} s'
        return why is None, why
    read.reads = reads
    return read


class WatchTest(unittest.TestCase):
    def test_a_watch_reads_at_about_the_bitrate_for_its_minutes_then_skips_into_the_middle(self):
        clock = Clock()
        read = reader(clock)
        got = fc.watch(read, 4000 * MB, 1 * MB, clock, clock.sleep)
        self.assertIsNone(got['freeze'])
        self.assertEqual((got['watched_s'], got['after_skip_s']), (fc.WATCH_S, fc.AFTER_SKIP_S))
        chunk = fc.CHUNK_S * MB
        offsets = [r[0] for r in read.reads]
        before = fc.WATCH_S // fc.CHUNK_S
        self.assertEqual(offsets[:before], [i * chunk for i in range(before)])  # from the start, one chunk after another
        self.assertEqual(offsets[before], 2000 * MB)  # the skip: the middle of the file
        self.assertEqual(len(offsets), before + fc.AFTER_SKIP_S // fc.CHUNK_S)
        self.assertTrue(all(r[1] == chunk and r[2] == fc.STALL_LIMIT_S for r in read.reads))
        # paced like a player: the whole watch takes its minutes, not the time of the reads alone
        self.assertAlmostEqual(clock.t, fc.WATCH_S + fc.AFTER_SKIP_S, delta=1)

    def test_a_read_that_stalls_past_the_limit_is_a_freeze_at_its_second(self):
        clock = Clock()
        stall_at = 10 * fc.CHUNK_S * MB
        read = reader(clock, bad=lambda off: (fc.STALL_LIMIT_S + 5, None) if off == stall_at else None)
        got = fc.watch(read, 4000 * MB, 1 * MB, clock, clock.sleep)
        self.assertEqual(got['freeze'], {'phase': 'watch', 'at_s': 10 * fc.CHUNK_S, 'offset': stall_at,
                                         'why': f'no bytes in {fc.STALL_LIMIT_S} s'})
        self.assertIsNone(got['after_skip_s'])

    def test_a_slow_read_under_the_limit_is_no_freeze(self):
        clock = Clock()
        read = reader(clock, bad=lambda off: (fc.STALL_LIMIT_S - 1, None) if off == 0 else None)
        self.assertIsNone(fc.watch(read, 4000 * MB, 1 * MB, clock, clock.sleep)['freeze'])

    def test_a_read_that_errors_after_the_skip_is_a_freeze_on_the_skip(self):
        clock = Clock()
        read = reader(clock, bad=lambda off: (0.1, 'HTTP 500') if off >= 2000 * MB else None)
        got = fc.watch(read, 4000 * MB, 1 * MB, clock, clock.sleep)
        self.assertEqual(got['freeze'], {'phase': 'skip', 'at_s': 0, 'offset': 2000 * MB, 'why': 'HTTP 500'})
        self.assertEqual(got['watched_s'], fc.WATCH_S)

    def test_a_play_stopped_early_reads_its_seconds_and_does_not_skip(self):
        clock = Clock()
        read = reader(clock)
        got = fc.watch(read, 4000 * MB, 1 * MB, clock, clock.sleep, watch_s=fc.STOP_AFTER_S, after_skip_s=0)
        self.assertEqual((got['watched_s'], got['after_skip_s'], got['freeze']), (fc.STOP_AFTER_S, None, None))
        self.assertTrue(all(r[0] < 2000 * MB for r in read.reads))

    def test_a_short_file_is_read_to_its_end_and_no_further(self):
        clock = Clock()
        read = reader(clock)
        got = fc.watch(read, 10 * MB, 1 * MB, clock, clock.sleep)
        self.assertIsNone(got['freeze'])
        self.assertTrue(all(off + n <= 10 * MB for off, n, _ in read.reads))

    def test_the_bitrate_is_the_size_over_a_typical_runtime_of_its_type(self):
        self.assertEqual(fc.bitrate(6600 * MB, 'movie'), 6600 * MB // (fc.RUNTIME_MIN['movie'] * 60))
        self.assertEqual(fc.bitrate(2700 * MB, 'series'), 2700 * MB // (fc.RUNTIME_MIN['series'] * 60))


class UrlReaderTest(unittest.TestCase):
    """The watch's read of the played video's address: a ranged read through common.get."""

    def read_with(self, answer):
        asked = []

        def get(url, rng=None, timeout=None, limit=None):
            asked.append((url, rng, timeout, limit))
            return answer
        return fc.url_reader('http://kf/play/x', get), asked

    def test_a_ranged_read_of_the_whole_chunk_is_ok(self):
        read, asked = self.read_with((206, {'Content-Range': 'bytes 100-199/4000'}, b'x' * 100, {'ready': 0.1}))
        self.assertEqual(read(100, 100, 10), (True, None))
        self.assertEqual(asked, [('http://kf/play/x', '100-199', 10, 0)])

    def test_an_error_a_short_read_or_the_failure_video_is_not(self):
        for answer, why in (((500, {}, b'', {'ready': 0.1}), 'HTTP 500'),
                            ((None, {'error': 'timed out'}, b'', {'ready': 10}), 'timed out'),
                            ((206, {'Content-Range': 'bytes 100-199/4000'}, b'x' * 40, {'ready': 0.1}), '40 of 100 bytes'),
                            ((206, {'Content-Range': f'bytes 100-199/{common.FAILURE_SIZE}'}, b'x' * 100, {'ready': 0.1}),
                             'failure video')):
            read, _ = self.read_with(answer)
            self.assertEqual(read(100, 100, 10), (False, why))


FROZEN = {'watched_s': 40, 'after_skip_s': None, 'freeze': {'phase': 'watch', 'at_s': 40, 'offset': 9, 'why': 'HTTP 500'}}


class FrozenPlayTest(unittest.TestCase):
    """quickcheck.judge on a watched play (the full check's): video that freezes or breaks on a skip is a fail."""

    def judged(self, watched, passed=True):
        v = visit(title=['movie', 'tt0000001', 'A Film', 'popular-film', '2020-05-01'], steps=[{'step': 'play_check', 'title': 'A.Film.2020.1080p', 'ok': passed, 'status': 'verified'},
                         {'step': 'played', 'title': 'A.Film.2020.1080p'}])
        v['play']['watch'] = watched
        return qc.judge(v)

    def test_video_that_froze_while_watched_is_a_fail_and_a_check_miss_of_the_source_that_passed(self):
        o = self.judged(FROZEN)
        self.assertEqual(o['outcome'], qc.FAIL)
        self.assertEqual(o['why'], 'the video froze 40 s into the watch: HTTP 500')
        self.assertEqual(o['check_misses'], [{'release': 'A.Film.2020.1080p', 'reason': 'its video froze 40 s into the watch: HTTP 500',
                                              'froze': True}])

    def test_a_break_on_the_skip_is_said_so(self):
        o = self.judged({**FROZEN, 'after_skip_s': 0, 'freeze': {**FROZEN['freeze'], 'phase': 'skip', 'at_s': 0}})
        self.assertEqual(o['why'], 'the video broke on the skip into the middle: HTTP 500')

    def test_a_freeze_of_a_source_the_check_did_not_pass_is_no_check_miss(self):
        self.assertEqual(self.judged(FROZEN, passed=False)['check_misses'], [])

    def test_a_watch_with_no_freeze_is_played(self):
        o = self.judged({'watched_s': 120, 'after_skip_s': 30, 'freeze': None})
        self.assertEqual((o['outcome'], o['watch']['watched_s']), (qc.PLAYED, 120))


def drawn(kinds, start=1):
    """Titles as the draw gives them, for `kinds` ({kind: count}): films and episodes by the kind's type."""
    import draw
    out, n = [], start
    for kind, count in kinds.items():
        for _ in range(count):
            if draw.KINDS[kind].title_type == 'movie':
                out.append(['movie', f'tt{n:07d}', f'Film {n}', kind, '2020-01-01'])
            else:
                out.append(['series', f'tt{n:07d}:1:2', f'Show {n} S01E02', kind, '2020-01-08'])
            n += 1
    return out


class ViewerPlanTest(unittest.TestCase):
    def setUp(self):
        self.titles, self.extras = drawn(fc.FULL_KINDS), drawn(fc.EXTRA_KINDS, start=100)

    def plan(self, seed=1):
        return fc.viewer_plan(self.titles, self.extras, random.Random(seed))

    def test_twenty_titles_half_popular_half_rare_about_half_episodes_with_every_hard_kind(self):
        self.assertEqual(len(self.titles), 20)
        self.assertEqual(sum(n for k, n in fc.FULL_KINDS.items() if k.startswith('popular')), 10)
        self.assertEqual(sum(1 for t in self.titles if t[0] == 'series'), 10)
        self.assertTrue(set(fc.HARD_KINDS) <= set(fc.FULL_KINDS))

    def test_every_drawn_title_is_played_once_and_watched(self):
        for seed in range(20):
            plays = [s for s in self.plan(seed) if s['do'] == 'play']
            self.assertEqual(sorted(s['title'][1] for s in plays), sorted(t[1] for t in self.titles))
            self.assertTrue(all(s['watch'] == fc.WATCHED for s in plays))

    def test_next_episodes_follow_tv_plays(self):
        for seed in range(20):
            steps = self.plan(seed)
            nexts = [i for i, s in enumerate(steps) if s['do'] == 'next']
            self.assertEqual(len(nexts), fc.NEXT_EPISODES)
            for i in nexts:
                self.assertEqual(steps[i - 1]['do'], 'play')
                self.assertEqual(steps[i]['after'], steps[i - 1]['title'])
                self.assertEqual(steps[i]['after'][0], 'series')

    def test_the_extra_titles_are_browsed_searched_or_stopped_early_and_each_stop_is_followed_by_another_title(self):
        for seed in range(20):
            steps = self.plan(seed)
            by = {}
            for s in steps:
                by.setdefault(s['do'], []).append(s)
            self.assertEqual((len(by['browse']), len(by['search']), len(by['stop'])), (fc.BROWSED, fc.SEARCHED, fc.STOPPED))
            extra = sorted(s['title'][1] for k in ('browse', 'search', 'stop') for s in by[k])
            self.assertEqual(extra, sorted(t[1] for t in self.extras))
            self.assertTrue(all(s['watch'] == fc.STOPPED_EARLY for s in by['stop']))
            for i, s in enumerate(steps):
                if s['do'] == 'stop':
                    self.assertEqual(steps[i + 1]['do'], 'play')

    def test_the_plan_is_drawn_at_random(self):
        self.assertNotEqual([s['title'][1] for s in self.plan(1) if 'title' in s],
                            [s['title'][1] for s in self.plan(2) if 'title' in s])


if __name__ == '__main__':
    unittest.main()
