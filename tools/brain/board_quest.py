"""The status board's main quest facts (#501; #506 builds them): the map the owner labelled `milestone:current`, its
steps (sub-issues, the issues blocking them, its "Not yet specified" pieces), worked out into paths and barriers, each
step's state, "What to do" and "How you got here", and the objective when no session leads.

Snapshot fact: `quest`, a Quest or None (board_snapshot.py; samples board_samples.QUEST, FOUR_PATHS, NO_MILESTONE).
Until #506 reads the map, gather gives None ("not read yet"). Its part of the tracker's one GraphQL call goes in
graphql() (statusboard.tracker_query), read back from the answer in gather (ctx.tracker).
"""


def graphql(repo):
    """This part's top-level fields of the tracker's GraphQL query (none yet)."""
    return ''


def gather(ctx):
    return {'quest': None}
