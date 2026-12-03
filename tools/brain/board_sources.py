"""The status board's freshness part (#501; #511 builds it out): a source the board cannot read keeps its last facts
and is said, in one line, with since when; fixes the board makes itself; a fix only the owner can make goes to the
strip (board_asks.waits reads a source's `owner_fix`).

Snapshot facts: `sources` ({name: Source}, board_snapshot.py; sample board_samples.SOURCES) and `errors` (one line per
source that failed, as the Gatherer writes them). Until #511 says each in its own section, every error is said once
under the strip.
"""
from board_words import e


def errors_html(snap):
    lines = ''.join(f'<p>{e(x)}</p>' for x in snap.get('errors') or [])
    return f'<div class="errors">{lines}</div>' if lines else ''


CSS = '''
.errors{border-left:4px solid var(--red);padding:6px 12px;margin:12px 0;background:var(--panel)}.errors p{margin:2px 0}
'''
