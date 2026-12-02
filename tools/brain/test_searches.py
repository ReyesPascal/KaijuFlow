"""Tests for each title's searches in a check's report (#420, spec #425; closes #418): its distinct sure Sources and the
queries asked, read from a check folder as recorded (fixtures/2026-12-01-title-searches/, cut from Your Name's before
and after runs) and written by a check's ending.
    python3 -I -m unittest discover -s tools/brain -p 'test_searches.py'
"""
import os
import unittest

import searches

HERE = os.path.dirname(os.path.abspath(__file__))
FIXTURES = os.path.join(HERE, 'fixtures', '2026-12-01-title-searches')
AFTER = os.path.join(FIXTURES, '2026-12-01T221600Z-after-389-your-name')
BEFORE = os.path.join(FIXTURES, '2026-12-01T133757Z-before-381-your-name')
ONE_PIECE = os.path.join(FIXTURES, '2026-12-01T221216Z-after-389-one-piece')
AMELIE = os.path.join(FIXTURES, '2026-12-01T222223Z-after-389-amelie')


def section(folder):
    return '\n'.join(searches.report_lines(searches.read_check(folder)))


class AfterRunTest(unittest.TestCase):
    """Your Name's after run (#389): every search line was read whole, so the count is exact (#418: 168, not 159)."""

    def test_counts_each_distinct_sure_source_once_across_every_way(self):
        self.assertIn('Sure Sources: 168 (NinjaCentral 104, DrunkenSlug 64); maybe: 18 (NinjaCentral 14, DrunkenSlug 4).',
                      section(AFTER))

    def test_lists_every_query_asked_with_its_pages_answers_and_way_even_one_that_answered_nothing(self):
        # A query that answered 0 has no search line (kaijuSearch.ts): its way's origin is not known, only its name.
        self.assertIn('\n'.join([
            '| Indexer | Query | Pages | Answered | Way |',
            '|---|---|---|---|---|',
            '| DrunkenSlug | imdbid=5311514 | 1 | 57 | id:imdb |',
            '| DrunkenSlug | q=Your Name. 2016 | 1 | 63 | name:main |',
            '| DrunkenSlug | q=Twoje imie. 2016 | 1 | 0 | name "Twoje imie." |',
            '| DrunkenSlug | q=Kimi no Na wa. 2016 | 1 | 5 | name:anilist "Kimi no Na wa." |',
            '| DrunkenSlug | q=Numele tau e ... 2016 | 1 | 0 | name "Numele tau e ..." |',
            '| NinjaCentral | q=Numele tau e ... 2016 | 1 | 0 | name "Numele tau e ..." |',
            '| NinjaCentral | q=Twoje imie. 2016 | 1 | 0 | name "Twoje imie." |',
            '| NinjaCentral | q=Kimi no Na wa. 2016 | 1 | 18 | name:anilist "Kimi no Na wa." |',
            '| NinjaCentral | imdbid=5311514 | 1 | 68 | id:imdb |',
            '| NinjaCentral | q=Your Name. 2016 | 2 | 97 | name:main |']), section(AFTER))


class BeforeRunTest(unittest.TestCase):
    def test_shows_the_whole_query_with_its_year(self):
        # a grep cut at the space read `q=Your` in both runs and called them the same search (#420)
        self.assertIn('| NinjaCentral | q=Your Name. 2017 | 2 | 128 | name:main |', section(BEFORE))


class WaysTest(unittest.TestCase):
    def test_an_episode_s_queries_take_the_way_of_their_name_and_numbering(self):
        text = section(ONE_PIECE)
        for row in ('| NinjaCentral | q=One Piece 1179 | 1 | 3 | name:main:absolute |',
                    '| DrunkenSlug | q=One Piece S23E24 | 1 | 8 | name:main:season |',
                    '| DrunkenSlug | q=One Piece S23 | 2 | 200 | name |',  # a season pack: what it found nothing tagged
                    '| NinjaCentral | ep=24&imdbid=0388629&season=23 | 1 | 0 | id:imdb |',
                    '| DrunkenSlug | q=Allarrembaggio 1179 | 1 | 0 | name "Allarrembaggio" |'):
            self.assertIn(row, text)

    def test_a_name_query_matches_its_way_whatever_its_accents_and_apostrophes(self):
        text = section(AMELIE)
        self.assertIn('| DrunkenSlug | q=Amelie 2001 | 1 | 89 | name:main |', text)
        self.assertIn('| NinjaCentral | q=Le Fabuleux Destin dAmelie Poulain 2001 | 1 | 7 | '
                      'name:tmdb-original "Le Fabuleux Destin d\'Amelie Poulain" |', text)


if __name__ == '__main__':
    unittest.main()
