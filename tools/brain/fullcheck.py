"""The full check's own pieces (#271, spec #268, ADR 0010): the watch, the viewer's steps between plays, the replacement
draw of a hard-case title with nothing to play, the next episode and the search by name.

A full check (`brainrun.py check --full`) plays 20 new titles as the quick check plays a title (quickcheck.py judges
each, and writes report.md), and then watches each play for a few minutes at about its bitrate with one skip into the
middle; between plays it browses as a viewer does. This module holds what it decides, with its I/O passed in (a read,
a clock, TMDB's `get`), so the tests can feed it anything. The rules: tools/brain/docs/rules.md, "How a title is
watched" and "How a full check browses".
"""
import os
import re
import sys
import urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # python3 -I leaves it off sys.path
import common  # noqa: E402
import pool  # noqa: E402

# --------------------------------------------------------------------------- the watch

WATCH_S = 120  # seconds of video read from the start (rules.md, "How a title is watched")
AFTER_SKIP_S = 30  # seconds read after the skip into the middle
STALL_LIMIT_S = 10  # a read that brings nothing for this long is a freeze (rules.md, "How a title is watched")
CHUNK_S = 5  # seconds of video one read asks for
STOP_AFTER_S = 15  # a play the viewer stops early: seconds watched before another title is picked
RUNTIME_MIN = {'movie': 110, 'series': 45}  # a typical runtime: a file's size over it is about its bitrate


def bitrate(size, title_type):
    """About a file's bitrate in bytes a second: its size over a typical runtime of its type (a film's or an episode's),
    since nothing a check reads says the video's own length."""
    return size // (RUNTIME_MIN.get(title_type, RUNTIME_MIN['movie']) * 60)


def watch(read, size, rate, clock, sleep, watch_s=WATCH_S, after_skip_s=AFTER_SKIP_S, stall_s=STALL_LIMIT_S):
    """A viewer watching a video: `watch_s` seconds from the start, read CHUNK_S seconds at a time at about `rate` bytes
    a second (paced by `sleep`, as a player keeps pace), then one skip into the middle and `after_skip_s` seconds from
    there (none when 0). `read(offset, length, timeout)` -> (ok, why) reads one range, given at most `stall_s` seconds;
    `clock()` gives seconds. A read that errors, or brings nothing for longer than `stall_s`, is a freeze, and the watch
    ends there: {'watched_s', 'after_skip_s' (None without a skip, or a freeze before it), 'freeze': None or
    {'phase': 'watch' | 'skip', 'at_s' (seconds into the phase), 'offset', 'why'}}."""
    chunk = max(1, rate * CHUNK_S)

    def phase(name, start, seconds):
        began, at, offset = clock(), 0, start
        while at < seconds and offset < size:
            n = min(chunk, size - offset)
            t = clock()
            ok, why = read(offset, n, stall_s)
            took = clock() - t
            if not ok or took > stall_s:
                return at, {'phase': name, 'at_s': at, 'offset': offset,
                            'why': why or f'no bytes in {stall_s} s'}
            offset += n
            at += CHUNK_S
            ahead = at - (clock() - began)
            if ahead > 0:
                sleep(ahead)
        return at, None

    watched, freeze = phase('watch', 0, watch_s)
    out = {'watched_s': watched, 'after_skip_s': None, 'freeze': freeze}
    if freeze or not after_skip_s:
        return out
    out['after_skip_s'], out['freeze'] = phase('skip', size // 2, after_skip_s)
    return out


def url_reader(url, get=common.get):
    """The watch's `read` of a played video's address: one ranged read of the whole range (common.get, waited on for
    the timeout given). Not ok on an error, a read shorter than asked, or KaijuFlow's failure video, with why."""
    def read(offset, length, timeout):
        st, h, body, _ = get(url, f'{offset}-{offset + length - 1}', timeout=timeout, limit=0)
        if st is None:
            return False, (h.get('error') or 'network error')[:120]
        if st not in (200, 206):
            return False, f'HTTP {st}'
        if common.total_size(st, h) == common.FAILURE_SIZE:
            return False, 'failure video'
        if len(body) < length:
            return False, f'{len(body)} of {length} bytes'
        return True, None
    return read


def freeze_text(freeze):
    """A freeze in words: `froze 40 s into the watch: HTTP 500`, `broke on the skip into the middle: ...`."""
    where = ('broke on the skip into the middle' if freeze['phase'] == 'skip' and not freeze['at_s']
             else f"froze {freeze['at_s']} s {'after the skip' if freeze['phase'] == 'skip' else 'into the watch'}")
    return f"{where}: {freeze['why']}"
