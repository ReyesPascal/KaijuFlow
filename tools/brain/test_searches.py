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


def section(folder):
    return '\n'.join(searches.report_lines(searches.read_check(folder)))


class AfterRunTest(unittest.TestCase):
    """Your Name's after run (#389): every search line was read whole, so the count is exact (#418: 168, not 159)."""

    def test_counts_each_distinct_sure_source_once_across_every_way(self):
        self.assertIn('Sure Sources: 168 (NinjaCentral 104, DrunkenSlug 64); maybe: 18 (NinjaCentral 14, DrunkenSlug 4).',
                      section(AFTER))


if __name__ == '__main__':
    unittest.main()
