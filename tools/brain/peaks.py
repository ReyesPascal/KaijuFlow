"""Connection peaks during a check's plays (#379, spec #369 stories 38-41; the Connection split, #370, starts from them).

Measuring only: nothing here changes a split, a limit or a setting.

- KaijuFlow's checks: each `play_check` step line carries `conns`, the most health-check connections KaijuFlow held at
  once while that check ran (every check's counted, idle pooled ones too: its limiter's count), and `conns_cap`, the
  limiter's cap (dev switch only, src/play/playTimeCheck.ts). A play's peak is the largest among its visit's lines.
- AltMount: it keeps no peak (~/kaijuflow-notes/research/altmount-connection-facts.md), so a Poller reads its pool
  metrics (`GET /api/system/pool/metrics`, `used_connections` and `max_connections` per provider, summed) every POLL_S
  while a play runs, from its list request to the end of the watch, and keeps the largest. The figure is AltMount's
  whole pool, every stream and check, and an idle session counts for 2 min after its last use.
- A play is marked when a Head start's check ran on after its video started: a `play_check` line of the visit that
  ended after the visit's first `played` line, so KaijuFlow's checks and AltMount's stream used connections at once.

check_peaks(check) gives every play's peaks and the overall ones; the check's ending writes them to peaks.json beside
report.md (PEAKS_FILE), so they outlive the report, and report_lines(peaks) is the report's section.
"""
import json
import os
import threading
import urllib.error
import urllib.request

import brainreport as br

PEAKS_FILE = 'peaks.json'
POLL_S = 1.0  # how often AltMount's pool metrics are read while a play runs
METRICS_PATH = '/api/system/pool/metrics'
LOGIN_PATH = '/api/auth/login'
TIMEOUT_S = 5


class AltmountPool:
    """AltMount's pool metrics, read as KaijuFlow's own AltMount user (the login KaijuFlow made, its `JWT` cookie). read()
    gives (used, max) summed over the providers, or raises when AltMount does not answer them. The password and the
    token stay in memory: never printed, never written."""

    def __init__(self, base, username, password):
        self.base, self._login, self._token = base.rstrip('/'), {'username': username, 'password': password}, None

    def _request(self, path, body=None):
        headers = {'Content-Type': 'application/json'} if body is not None else {}
        if self._token:
            headers['Cookie'] = f'JWT={self._token}'
        req = urllib.request.Request(self.base + path, data=None if body is None else json.dumps(body).encode(),
                                     headers=headers, method='POST' if body is not None else 'GET')
        with urllib.request.urlopen(req, timeout=TIMEOUT_S) as r:
            return r.headers, json.loads(r.read() or b'null')

    def _log_in(self):
        self._token = None
        headers, _ = self._request(LOGIN_PATH, self._login)
        for part in headers.get_all('Set-Cookie') or []:
            name, _, rest = part.partition('=')
            if name.strip() == 'JWT':
                self._token = rest.split(';', 1)[0]
        if not self._token:
            raise RuntimeError('AltMount login gave no token')

    def read(self):
        if not self._token:
            self._log_in()
        try:
            _, body = self._request(METRICS_PATH)
        except urllib.error.HTTPError as e:
            e.close()
            if e.code != 401:
                raise
            self._log_in()  # the token ran out, or AltMount restarted with the reset
            _, body = self._request(METRICS_PATH)
        data = body.get('data', body) if isinstance(body, dict) else {}
        providers = (data or {}).get('providers') or []
        return (sum(int(p.get('used_connections') or 0) for p in providers),
                sum(int(p.get('max_connections') or 0) for p in providers))


def pool_of(test_dir):
    """The AltmountPool of the test copy in `test_dir`, at KaijuFlow's own `altmountUrl` with the user KaijuFlow made
    (`altmountBuiltIn`, src/backends/altmountSetup.ts), or None when its config names no such AltMount."""
    try:
        with open(os.path.join(test_dir, 'config', 'config.json')) as f:
            cfg = json.load(f)
    except (OSError, ValueError):
        return None
    own = cfg.get('altmountBuiltIn') or {}
    if not cfg.get('altmountUrl') or not own.get('username') or not own.get('password'):
        return None
    return AltmountPool(cfg['altmountUrl'], own['username'], own['password'])


class Poller:
    """Reads `pool.read()` at once, every `every` seconds in a thread, and once more at stop(), keeping the largest
    `used` and the `max` it was read with. stop() gives {'peak', 'max', 'reads', 'unread'} (`peak` None when no read
    answered: `unread` reads failed)."""

    def __init__(self, pool, every=POLL_S):
        self.pool, self.every = pool, every
        self.peak, self.max, self.reads, self.unread = None, None, 0, 0
        self._stop, self._lock = threading.Event(), threading.Lock()
        self._thread = threading.Thread(target=self._run, daemon=True)

    def _sample(self):
        try:
            used, most = self.pool.read()
        except Exception:  # noqa: BLE001  (AltMount down or restarting: the play goes on, the read is counted unread)
            with self._lock:
                self.unread += 1
            return
        with self._lock:
            self.reads += 1
            if self.peak is None or used > self.peak:
                self.peak = used
            self.max = most if self.max is None else max(self.max, most)

    def _run(self):
        self._sample()
        while not self._stop.wait(self.every):
            self._sample()

    def start(self):
        self._thread.start()
        return self

    def stop(self):
        self._stop.set()
        self._thread.join()
        self._sample()
        return {'peak': self.peak, 'max': self.max, 'reads': self.reads, 'unread': self.unread}


def _t(s):
    try:
        return br.parse_ts(s['t'])
    except (KeyError, TypeError, ValueError):
        return None


def kaijuflow_peak(steps):
    """{'peak', 'cap'} of KaijuFlow's checks in one visit's step lines (the largest `conns` of its play_check lines and
    the cap on that line), or None when no line carries one (the dev switch was off, or nothing was checked)."""
    lines = [s for s in steps if s.get('step') == 'play_check' and isinstance(s.get('conns'), int)]
    if not lines:
        return None
    top = max(lines, key=lambda s: s['conns'])
    return {'peak': top['conns'], 'cap': top.get('conns_cap')}


def overlapped(steps):
    """True when a check of the visit ended after its video started (its first `played` line): the Head start's checks
    ran on during the stream. False when nothing played."""
    played = [t for t in (_t(s) for s in steps if s.get('step') == 'played') if t]
    if not played:
        return False
    start = min(played)
    return any(t > start for t in (_t(s) for s in steps if s.get('step') == 'play_check') if t)


def check_peaks(check):
    """Every play's peaks in a check ({'label', 'id', 'kaijuflow', 'altmount', 'overlap'}, in play order) and the
    overall ones (the largest of each, and how many plays overlapped)."""
    plays = []
    for v in check.get('visits') or []:
        steps = v.get('steps') or []
        plays.append({'label': v.get('label'), 'id': v.get('id'), 'kaijuflow': kaijuflow_peak(steps),
                      'altmount': v.get('altmount_pool'), 'overlap': overlapped(steps)})

    def top(side, key):
        seen = [p[side] for p in plays if p[side] and p[side].get('peak') is not None]
        best = max(seen, key=lambda x: x['peak'], default=None)
        return {'peak': best['peak'], key: best.get(key)} if best else None
    return {'plays': plays, 'overall': {'kaijuflow': top('kaijuflow', 'cap'), 'altmount': top('altmount', 'max'),
                                        'overlapped': sum(1 for p in plays if p['overlap'])}}


def write(run_dir, peaks):
    with open(os.path.join(run_dir, PEAKS_FILE), 'w') as f:
        f.write(json.dumps(peaks, indent=1) + '\n')


def _cell(side, key):
    if not side:
        return 'not recorded'
    if side.get('peak') is None:
        return f"not read ({side.get('unread', 0)} reads failed)"
    return f"{side['peak']} of {side.get(key)}" if side.get(key) is not None else str(side['peak'])


def report_lines(peaks):
    """The report's section: both peaks per play and overall, and the plays whose Head start's checks ran during the stream."""
    out = ['## Connection peaks', '',
           "The most Usenet connections in use at once during each play, from its list request to the end of its video: "
           "KaijuFlow's checks (its play_check lines, of its cap) and AltMount's whole pool (read every "
           f"{POLL_S:g} s, of its max; an idle session counts for 2 min). Measuring only (#379, for #370).", '']
    plays = peaks.get('plays') or []
    if not plays:
        return out + ['None: no play.']
    out += ['| Play | KaijuFlow checks | AltMount | Head start checks during the stream |', '|---|---|---|---|']
    for p in plays:
        out.append(f"| {p['label']} | {_cell(p['kaijuflow'], 'cap')} | {_cell(p['altmount'], 'max')} | "
                   f"{'yes' if p['overlap'] else 'no'} |")
    o = peaks.get('overall') or {}
    out += ['', f"Overall: KaijuFlow checks {_cell(o.get('kaijuflow'), 'cap')}, AltMount "
                f"{_cell(o.get('altmount'), 'max')}; {o.get('overlapped', 0)} of {br.plural(len(plays), 'play')} "
                "had Head start checks during the stream."]
    return out
