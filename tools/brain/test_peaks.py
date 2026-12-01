"""Tests for the connection peaks a check records (#379, spec #369 stories 38-41): a quick check, a Drill-down and a full
check, each in its fake world (test_quickcheck.CheckWorld, test_fullcheck.FullWorld) with a fake AltMount on loopback
that answers its login and its pool metrics as AltMount v0.4.0 does (~/kaijuflow-notes/research/altmount-connection-facts.md).
KaijuFlow's checks' peak comes from its play_check lines (`conns`, `conns_cap`), as in the integration scenario
play-check-lines-carry-the-checks-connection-peak.
    python3 -I -m unittest discover -s tools/brain -p 'test_peaks.py'
"""
import datetime
import http.server
import json
import os
import threading
import time
import unittest

import brainreport as br
import peaks
import test_drill
from test_diagnosis import casebook_copy
from test_evidence import WITCHER
from test_fullcheck import FOLDER as FULL_FOLDER, FullWorld, full_cfg, run_full
from test_quickcheck import CheckWorld, check_cfg, read, run_check

USER, PASSWORD, TOKEN = 'kaijuflow', 'not-a-real-password', 'tok-1'
IDLE, MAX = 2, 20  # AltMount's warm sessions between plays, and its provider's max_connections


class FakeAltmount:
    """AltMount's login (`POST /api/auth/login`, the token as a `JWT` cookie) and pool metrics
    (`GET /api/system/pool/metrics`, refused without the token). `used` is its used_connections now; `expire()` makes
    the next metrics read answer 401 once, as after AltMount restarts."""

    def __init__(self):
        self.used, self.logins, self.reads, self.token, self.expired = IDLE, 0, 0, TOKEN, False
        fake = self

        class Handler(http.server.BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def answer(self, status, body, cookie=None):
                data = json.dumps(body).encode()
                self.send_response(status)
                self.send_header('Content-Type', 'application/json')
                self.send_header('Content-Length', str(len(data)))
                if cookie:
                    self.send_header('Set-Cookie', f'JWT={cookie}; Path=/; HttpOnly')
                self.end_headers()
                self.wfile.write(data)

            def do_POST(self):
                body = json.loads(self.rfile.read(int(self.headers.get('Content-Length') or 0)) or b'{}')
                if self.path != '/api/auth/login' or body != {'username': USER, 'password': PASSWORD}:
                    return self.answer(401, {'success': False})
                fake.logins += 1
                fake.token = f'tok-{fake.logins}'
                return self.answer(200, {'success': True, 'data': {'user': {'username': USER}}}, cookie=fake.token)

            def do_GET(self):
                if self.path != '/api/system/pool/metrics':
                    return self.answer(404, {'success': False})
                if fake.expired or self.headers.get('Cookie') != f'JWT={fake.token}':
                    fake.expired = False
                    return self.answer(401, {'success': False})
                fake.reads += 1
                return self.answer(200, {'success': True, 'data': {'providers': [
                    {'id': 'p1', 'used_connections': fake.used, 'max_connections': MAX}]}})

        self.server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        self.url = f'http://127.0.0.1:{self.server.server_address[1]}'
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def expire(self):
        self.expired = True

    def close(self):
        self.server.shutdown()
        self.server.server_close()


def kaijuflow_config(test_dir, url):
    """KaijuFlow's test copy config as the reader meets it: its AltMount address and the user it made there."""
    os.makedirs(os.path.join(test_dir, 'config'), exist_ok=True)
    with open(os.path.join(test_dir, 'config', 'config.json'), 'w') as f:
        json.dump({'altmountUrl': url, 'altmountBuiltIn': {'username': USER, 'password': PASSWORD}}, f)


def with_altmount(world_cls):
    """`world_cls` with the fake AltMount: during each play (real time, so the poller reads it) AltMount's pool is at
    `busy[id]`, else at IDLE; KaijuFlow's log has one more play_check line per play carrying `conns[id]` of 8, before
    the video started, or after it for a title in `overlap` (its Head start's check ran on during the stream)."""
    class World(world_cls):
        def setup(self, fake, test_dir, busy, conns, overlap=(), pool=True):
            self.fake, self.test_dir, self.busy, self.conns, self.overlap, self.pool = fake, test_dir, busy, conns, set(overlap), pool
            return self

        def altmount_pool(self):
            return peaks.pool_of(self.test_dir) if self.pool else None

        def check_visit(self, kind, vid, pause_s, *rest):
            t_start = self.clock
            self.fake.used = self.busy.get(vid, IDLE)
            got = super().check_visit(kind, vid, pause_s, *rest)
            time.sleep(0.1)
            self.fake.used = IDLE
            if vid in self.conns:
                if vid in self.overlap:
                    self.takes(0.5)
                    t = self.clock
                else:
                    t = t_start + datetime.timedelta(seconds=0.5)
                self.log.append(f'{br.iso(t)} [KF-STEP] ' + json.dumps({
                    'step': 'play_check', 'ref': vid, 'title': 'Other.Source', 'ok': True, 'status': 'verified',
                    'conns': self.conns[vid], 'conns_cap': 8, 'ms': 400, 't': br.iso(t)}))
            return got
    return World


class Fake(unittest.TestCase):
    def setUp(self):
        self.fake = FakeAltmount()
        self.addCleanup(self.fake.close)

    def cfg(self, make=check_cfg):
        cfg = make(self)
        cfg['altmount_poll_s'] = 0.01
        kaijuflow_config(cfg['test_dir'], self.fake.url)
        return cfg


class QuickCheckPeaksTest(Fake):
    def test_the_report_and_peaks_json_hold_both_peaks_per_play_and_overall_and_mark_a_play_with_checks_during_its_stream(self):
        cfg = self.cfg()
        world = with_altmount(CheckWorld)().setup(self.fake, cfg['test_dir'], busy={'tt0000001': 9, 'tt0000002': 14},
                                                  conns={'tt0000001': 3, 'tt0000002': 6}, overlap={'tt0000002'})
        code, out = run_check(cfg, world)
        self.assertEqual(code, 0, out)
        folder = os.path.join(cfg['runs_root'], '2026-11-25T100000Z-quick-check')
        saved = json.loads(read(os.path.join(folder, peaks.PEAKS_FILE)))
        first, second, third = saved['plays'][:3]
        self.assertEqual((first['label'], first['kaijuflow'], first['altmount']['peak'], first['altmount']['max'], first['overlap']),
                         ('First Film', {'peak': 3, 'cap': 8}, 9, MAX, False))
        self.assertEqual((second['kaijuflow'], second['altmount']['peak'], second['overlap']), ({'peak': 6, 'cap': 8}, 14, True))
        self.assertEqual((third['kaijuflow'], third['altmount']['peak'], third['overlap']), (None, IDLE, False))
        self.assertEqual(saved['overall'], {'kaijuflow': {'peak': 6, 'cap': 8}, 'altmount': {'peak': 14, 'max': MAX}, 'overlapped': 1})
        report = read(os.path.join(folder, 'report.md'))
        self.assertIn('## Connection peaks', report)
        self.assertIn('| First Film | 3 of 8 | 9 of 20 | no |', report)
        self.assertIn('| Second Film | 6 of 8 | 14 of 20 | yes |', report)
        self.assertIn('| Old Film | not recorded | 2 of 20 | no |', report)
        self.assertIn('Overall: KaijuFlow checks 6 of 8, AltMount 14 of 20; 1 of 5 plays had Head start checks during the stream.',
                      report)
        self.assertEqual(self.fake.logins, 1, 'one login for the whole check')
        self.assertNotIn(PASSWORD, read(os.path.join(folder, peaks.PEAKS_FILE)) + report)

    def test_a_token_refused_after_altmount_restarts_logs_in_again(self):
        cfg = self.cfg()
        world = with_altmount(CheckWorld)().setup(self.fake, cfg['test_dir'], busy={'tt0000003': 7}, conns={})
        original = world.check_visit

        def visit(kind, vid, pause_s, *rest):
            if vid == 'tt0000003':
                self.fake.expire()
            return original(kind, vid, pause_s, *rest)
        world.check_visit = visit
        code, out = run_check(cfg, world)
        self.assertEqual(code, 0, out)
        saved = json.loads(read(os.path.join(cfg['runs_root'], '2026-11-25T100000Z-quick-check', peaks.PEAKS_FILE)))
        self.assertEqual(saved['plays'][2]['altmount']['peak'], 7)
        self.assertEqual(self.fake.logins, 2)

    def test_with_no_altmount_to_read_the_report_says_so_and_the_check_goes_on(self):
        cfg = self.cfg()
        kaijuflow_config(cfg['test_dir'], 'http://127.0.0.1:9')  # nothing listens there
        world = with_altmount(CheckWorld)().setup(self.fake, cfg['test_dir'], busy={}, conns={'tt0000001': 2})
        code, out = run_check(cfg, world)
        self.assertEqual(code, 0, out)
        report = read(os.path.join(cfg['runs_root'], '2026-11-25T100000Z-quick-check', 'report.md'))
        self.assertRegex(report, r'\| First Film \| 2 of 8 \| not read \(\d+ reads failed\) \| no \|')

    def test_a_copy_with_no_altmount_of_its_own_records_none(self):
        cfg = self.cfg()
        world = with_altmount(CheckWorld)().setup(self.fake, cfg['test_dir'], busy={}, conns={}, pool=False)
        code, out = run_check(cfg, world)
        self.assertEqual(code, 0, out)
        report = read(os.path.join(cfg['runs_root'], '2026-11-25T100000Z-quick-check', 'report.md'))
        self.assertIn('| First Film | not recorded | not recorded | no |', report)


class DrillDownPeaksTest(Fake):
    def test_a_drill_down_writes_the_peaks(self):
        book = casebook_copy(self)
        root = test_drill.earlier_check(self, book)
        cfg = dict(test_drill.drill_cfg(self, root, book), altmount_poll_s=0.01)
        kaijuflow_config(cfg['test_dir'], self.fake.url)
        world = with_altmount(CheckWorld)(drawn=[WITCHER]).setup(self.fake, cfg['test_dir'], busy={WITCHER[1]: 11},
                                                                 conns={WITCHER[1]: 4})
        code, out = test_drill.run_drill(cfg, world)
        self.assertEqual(code, 0, out)
        folder = os.path.join(root, '2026-11-25T100000Z-drill-down')
        (play,) = json.loads(read(os.path.join(folder, peaks.PEAKS_FILE)))['plays']
        self.assertEqual((play['kaijuflow'], play['altmount']['peak']), ({'peak': 4, 'cap': 8}, 11))
        self.assertIn(f'| {WITCHER[2]} | 4 of 8 | 11 of 20 | no |', read(os.path.join(folder, 'report.md')))


class FullCheckPeaksTest(Fake):
    def test_a_full_check_writes_the_peaks_of_every_play_watched(self):
        cfg = self.cfg(full_cfg)
        world = with_altmount(FullWorld)()
        played = []
        world.setup(self.fake, cfg['test_dir'], busy={}, conns={})
        original = world.check_visit

        def visit(kind, vid, pause_s, *rest):
            played.append(vid)
            world.busy[vid] = 5 + len(played) % 7
            world.conns[vid] = 1 + len(played) % 5
            return original(kind, vid, pause_s, *rest)
        world.check_visit = visit
        code, out = run_full(cfg, world)
        self.assertEqual(code, 0, out)
        saved = json.loads(read(os.path.join(cfg['runs_root'], FULL_FOLDER, peaks.PEAKS_FILE)))
        self.assertEqual([p['id'] for p in saved['plays']], played, 'every play, in order')
        self.assertEqual([p['altmount']['peak'] for p in saved['plays']], [world.busy[v] for v in played])
        self.assertEqual([p['kaijuflow']['peak'] for p in saved['plays']], [world.conns[v] for v in played])
        self.assertEqual(saved['overall']['altmount'], {'peak': max(world.busy.values()), 'max': MAX})
        self.assertIn('## Connection peaks', read(os.path.join(cfg['runs_root'], FULL_FOLDER, 'report.md')))


if __name__ == '__main__':
    unittest.main()
