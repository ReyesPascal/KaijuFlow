"""Tests for board_sources.py, the status board's freshness part (#501, #511).

    python3 -I -m unittest discover -s tools/brain -p 'test_board_sources.py'
"""
import unittest

import board_samples as s
import board_sources as bsrc


class Errors(unittest.TestCase):
    def test_each_source_not_read_is_said_once_and_escaped(self):
        html = bsrc.errors_html(s.snapshot(errors=['GitHub: could not read (<HTTP 502>)', 'herdr: could not read']))
        self.assertEqual(html, '<div class="errors"><p>GitHub: could not read (&lt;HTTP 502&gt;)</p>'
                               '<p>herdr: could not read</p></div>')
        self.assertEqual(bsrc.errors_html(s.snapshot()), '')


if __name__ == '__main__':
    unittest.main()
