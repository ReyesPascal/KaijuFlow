"""Tests for board_agents.py, the status board's Agent activity part (#501, #509): herdr's agents as Agents and the
progress files read from the notes folder. No herdr.

    python3 -I -m unittest discover -s tools/brain -p 'test_board_agents.py'
"""
import os
import tempfile
import unittest

import board_agents as ba


class Agents(unittest.TestCase):
    def test_agents_from_herdr(self):
        listing = {'result': {'agents': [
            {'name': 'build-454', 'agent_status': 'working', 'cwd': '/x', 'terminal_title_stripped': 'Building #454'},
            {'name': 'review-9', 'agent_status': 'blocked', 'cwd': '/y', 'terminal_title_stripped': 'Reviewing'}]}}
        progress = [{'file': 'build-454-progress.md', 'updated': '2026-12-02T23:45:00Z', 'last': 'step 2'}]
        self.assertEqual(ba.agents_from(listing, progress), [
            {'name': 'build-454', 'ticket': 454, 'doing': 'Building #454', 'status': 'working', 'report': None,
             'progress': {'updated': '2026-12-02T23:45:00Z', 'last': 'step 2'}, 'cwd': '/x'},
            {'name': 'review-9', 'ticket': None, 'doing': 'Reviewing', 'status': 'asking', 'report': None,
             'progress': None, 'cwd': '/y'}])

    def test_progress_files(self):
        with tempfile.TemporaryDirectory() as d:
            with open(os.path.join(d, 'build-454-progress.md'), 'w') as f:
                f.write('# Progress\n\n- step 1 done\n- **step 2**: red test written\n\n')
            prog = ba.read_progress(d, max_age_s=3600)
            self.assertEqual([(p['file'], p['last']) for p in prog], [('build-454-progress.md', 'step 2: red test written')])


if __name__ == '__main__':
    unittest.main()
