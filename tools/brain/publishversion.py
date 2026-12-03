"""The publishing workflow's script (#559, spec #554, ADR 0018): everything `.github/workflows/publish-version.yml` does
but check out, build and push the image. The workflow runs on the owner's Version tag and on a Release being published.

    python3 tools/brain/publishversion.py tag       # on a tag, before the build: refuse it, or say what to build
    python3 tools/brain/publishversion.py draft     # on a tag, after the push: the draft Release (DEVELOPING.md)
    python3 tools/brain/publishversion.py publish   # on a Release published: the Version's number on the same image

It reads the workflow's own env (GITHUB_REF_NAME, GITHUB_SHA, GITHUB_ACTOR, ...), talks to GitHub through `gh` and to
the registry through `docker buildx imagetools`, and writes step outputs to GITHUB_OUTPUT. Standard library only: it
runs on GitHub's runner as well as on `brain`, where `test_publishversion.py` drives it with a fake GitHub.
Only the owner publishes a Version (tools/brain/docs/rules.md): no agent runs this script or the workflow.
"""
import argparse
import json
import os
import re
import subprocess
import sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
IMAGE = 'ghcr.io/reyespascal/kaijuflow'  # where a Version's KaijuFlow image is pushed
VERSION_TAG = re.compile(r'^v(\d+\.\d+\.\d+)(-test\.\d+)?$')  # v0.1.0, or a Test Version's v0.1.0-test.1 (spec #554 (b))


class Refused(Exception):
    """A tag or Release that must not make or publish a Version: the sentence says why and what to do."""


def run(argv):
    return subprocess.run(argv, capture_output=True, text=True)


def package_number(root):
    with open(os.path.join(root, 'package.json')) as f:
        return json.load(f)['version']


def version_of_tag(tag, root):
    """(the Version's number, whether it is a Test Version) of the Version tag `tag`, or Refused."""
    m = VERSION_TAG.match(tag)
    if not m:
        raise Refused(f'{tag} is not a Version tag: a Version is tagged vX.Y.Z or vX.Y.Z-test.N for a Test Version '
                      '(DEVELOPING.md, "How a Version is made"). Delete the tag and tag the Version again.')
    number, own = m.group(1), package_number(root)
    if number != own:
        raise Refused(f"{tag} names {number}, but KaijuFlow's own number (package.json) is {own}, so the image would say "
                      f"one number and run another. Raise the number in a pull request first, or tag v{own}.")
    return tag[1:], bool(m.group(2))


def github_releases(env, command):
    """Every Release of the repo, drafts too: [{id, tag_name, draft, prerelease, ...}] (GitHub's REST answer)."""
    r = command(['gh', 'api', '--paginate', '--slurp', f"repos/{env['GITHUB_REPOSITORY']}/releases"])
    if r.returncode != 0:
        raise RuntimeError(f'gh could not list the Releases: {r.stderr.strip()}')
    return [rel for page in json.loads(r.stdout) for rel in page]


def refuse_published(number, releases):
    """Refused when Version `number` has a published Release: a number is spent once published (ADR 0018)."""
    if any(r['tag_name'] == 'v' + number and not r['draft'] for r in releases):
        raise Refused(f'Version {number} is already published, and a published number is never built again, so a '
                      'Version always means one image. Raise the number in a pull request and tag the new one.')


def refuse_all_but_the_owner(env):
    """Refused unless the repo's owner pushed the tag or published the Release, and started this run (a re-run too)."""
    owner = env.get('GITHUB_REPOSITORY_OWNER')
    actors = {env.get('GITHUB_ACTOR'), env.get('GITHUB_TRIGGERING_ACTOR') or env.get('GITHUB_ACTOR')}
    if not owner or actors != {owner}:
        raise Refused(f"Only the owner publishes a Version (tools/brain/docs/rules.md; ADR 0018): this run is "
                      f"{' and '.join(sorted(a or 'nobody' for a in actors))}'s, not the repo owner's ({owner}).")


def write_outputs(env, **outputs):
    with open(env['GITHUB_OUTPUT'], 'a') as f:
        for key, value in outputs.items():
            f.write(f'{key}={value}\n')


def step_tag(env, root, command):
    number, _ = version_of_tag(env['GITHUB_REF_NAME'], root)
    refuse_published(number, github_releases(env, command))
    write_outputs(env, number=number, candidate=f'{IMAGE}:{number}-candidate')
    print(f'Version {number}: build {IMAGE}:{number}-candidate')


def step_draft(env, root, command):
    raise NotImplementedError


def step_publish(env, root, command):
    raise NotImplementedError


STEPS = {'tag': step_tag, 'draft': step_draft, 'publish': step_publish}


def main(argv=None, env=None, command=run):
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('step', choices=sorted(STEPS))
    parser.add_argument('--root', default=ROOT, help='the checkout (default: this repo)')
    args = parser.parse_args(argv)
    env = os.environ if env is None else env
    try:
        refuse_all_but_the_owner(env)
        STEPS[args.step](env, args.root, command)
    except Refused as e:
        print(f'Refused: {e}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
