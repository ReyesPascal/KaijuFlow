"""Tests for the publishing workflow's script (#559, spec #554, ADR 0018): `publishversion.py tag|draft|publish`.

Driven as the workflow calls it (`main` with the workflow's env), with a fake GitHub standing in for `gh` (Releases)
and `docker buildx imagetools` (the registry), at the commands the script sends; `git` runs for real on a small made-up
repo. Every fingerprint, commit and pull request here is made up.
    python3 -I -m unittest discover -s tools/brain -p 'test_publishversion.py'
"""
import contextlib
import io
import json
import os
import shutil
import subprocess
import tempfile
import unittest

import publishversion

REPO = 'ReyesPascal/KaijuFlow'
IMAGE = 'ghcr.io/reyespascal/kaijuflow'
DIGEST = 'sha256:' + 'a' * 64
OTHER_DIGEST = 'sha256:' + 'b' * 64
AM = 'ghcr.io/kipsilabs/altmount@sha256:' + 'e' * 64
HERE = os.path.dirname(os.path.abspath(__file__))

# The development compose file's lines the Version's compose file is made from (a cut-down docker-compose.yml)
DEV_COMPOSE = f"""# KaijuFlow with its built-in AltMount: `docker compose up -d`, then open http://<this machine>:1337.
# Settings live in ./config (KaijuFlow) and ./altmount (AltMount); keep both folders when you upgrade.
# This is the development copy, built from this folder: project kaijuflow-dev, image kaijuflow:dev, so it is never taken for
# the everyday KaijuFlow (project kaijuflow, ADR 0016), whose compose file comes with a Version (#557).
name: kaijuflow-dev

services:
  kaijuflow:
    build: .
    image: kaijuflow:dev
    ports: ["${{KAIJUFLOW_PORT:-1337}}:1337"]
    volumes: ["./config:/app/config"]
    restart: unless-stopped

  # AltMount's official image, pinned by tag and fingerprint
  altmount:
    image: ghcr.io/kipsilabs/altmount:v0.4.0@{AM.split('@')[1]}
    volumes: ["./altmount:/config"]
    restart: unless-stopped
"""


def done(code=0, out='', err=''):
    return subprocess.CompletedProcess([], code, out, err)


class FakeGitHub:
    """GitHub's Releases (through `gh`) and the registry (through `docker buildx imagetools`), as they answer.

    `releases`: dicts {id, tag_name, name, draft, prerelease, body, assets: {name: text}}; `registry`: {image tag: digest}.
    Every command is kept in `calls`; one it does not know fails the test (a build is one: a publish builds nothing).
    `git` runs for real."""

    def __init__(self, releases=(), registry=None):
        self.releases = [dict(r) for r in releases]
        self.registry = dict(registry or {})
        self.calls = []
        self.next_id = 1000

    def __call__(self, argv):
        argv = list(argv)
        self.calls.append(argv)
        if argv[0] == 'git':
            return subprocess.run(argv, capture_output=True, text=True)
        if argv[:2] == ['gh', 'api']:
            return self.api(argv[2:])
        if argv[:3] == ['gh', 'release', 'create']:
            return self.create(argv[3:])
        if argv[:3] == ['gh', 'release', 'download']:
            return self.download(argv[3:])
        if argv[:4] == ['docker', 'buildx', 'imagetools', 'inspect']:
            return self.inspect(argv[4:])
        if argv[:4] == ['docker', 'buildx', 'imagetools', 'create']:
            return self.retag(argv[4:])
        raise AssertionError(f'a command the fake GitHub does not know: {argv}')

    def api(self, args):
        method = args[args.index('-X') + 1] if '-X' in args else 'GET'
        path = [a for a in args if a.startswith('repos/')][0]
        if method == 'GET' and path == f'repos/{REPO}/releases':
            assert '--paginate' in args and '--slurp' in args, args
            public = [{k: r[k] for k in ('id', 'tag_name', 'name', 'draft', 'prerelease')} for r in self.releases]
            return done(out=json.dumps([public[:2], public[2:]]))  # two pages
        if method == 'DELETE' and path.startswith(f'repos/{REPO}/releases/'):
            rid = int(path.rsplit('/', 1)[1])
            self.releases = [r for r in self.releases if r['id'] != rid]
            return done()
        raise AssertionError(f'a gh api call the fake GitHub does not know: {args}')

    def create(self, args):
        tag, files, i = None, [], 0
        opts = {}
        while i < len(args):
            a = args[i]
            if a in ('--title', '--notes-file', '--target', '-R', '--repo'):
                opts[a] = args[i + 1]
                i += 2
                continue
            if a.startswith('-'):
                opts[a] = True
            elif tag is None:
                tag = a
            else:
                files.append(a)
            i += 1
        assert opts.get('--draft'), f'a Release made not as a draft: {args}'
        assert opts.get('--verify-tag'), f'a Release made without --verify-tag: {args}'
        with open(opts['--notes-file']) as f:
            body = f.read()
        assets = {}
        for path in files:
            with open(path) as f:
                assets[os.path.basename(path)] = f.read()
        self.next_id += 1
        self.releases.append({'id': self.next_id, 'tag_name': tag, 'name': opts.get('--title'), 'draft': True,
                              'prerelease': bool(opts.get('--prerelease')), 'body': body, 'assets': assets})
        return done(out=f'https://github.com/{REPO}/releases/tag/untagged-{self.next_id}\n')

    def download(self, args):
        tag = args[0]
        pattern = args[args.index('--pattern') + 1]
        assert args[args.index('--output') + 1] == '-', args
        found = [r for r in self.releases if r['tag_name'] == tag]
        if not found:
            return done(1, err='release not found\n')
        if pattern not in found[-1]['assets']:
            return done(1, err='no assets match the file pattern\n')
        return done(out=found[-1]['assets'][pattern])

    def inspect(self, args):
        ref = [a for a in args if not a.startswith('-') and not a.startswith('{')][0]
        image, _, tag = ref.rpartition(':')
        assert image == IMAGE, ref
        if tag not in self.registry:
            return done(1, err=f'ERROR: {ref}: not found\n')
        return done(out=json.dumps({'mediaType': 'application/vnd.oci.image.manifest.v1+json',
                                    'digest': self.registry[tag], 'size': 1234}) + '\n')

    def retag(self, args):
        new = args[args.index('--tag') + 1]
        source = [a for a in args if '@sha256:' in a][0]
        image, _, digest = source.partition('@')
        assert image == IMAGE and new.startswith(IMAGE + ':'), args
        assert digest in self.registry.values(), f'no image with {digest} in the registry'
        self.registry[new.split(':', 2)[-1]] = digest
        return done()

    def drafts(self, tag):
        return [r for r in self.releases if r['tag_name'] == tag and r['draft']]


def release(rid, tag, draft=False, prerelease=False, assets=None):
    return {'id': rid, 'tag_name': tag, 'name': tag, 'draft': draft, 'prerelease': prerelease, 'body': '',
            'assets': assets or {}}


class Repo:
    """A made-up checkout of KaijuFlow: package.json, the development compose file, and a Git history of merged pull
    requests on main (merge commits, as GitHub makes them), with Version tags where `tags` puts them."""

    def __init__(self, number='0.1.0'):
        self.root = tempfile.mkdtemp(prefix='publishversion-')
        self.git('init', '-q', '-b', 'main')
        self.git('config', 'user.email', 'dev@example.invalid')
        self.git('config', 'user.name', 'Dev')
        self.write('package.json', json.dumps({'name': 'kaijuflow', 'version': number}, indent=2))
        self.write('docker-compose.yml', DEV_COMPOSE)
        self.git('add', '-A')
        self.git('commit', '-q', '-m', 'start')

    def write(self, name, text):
        with open(os.path.join(self.root, name), 'w') as f:
            f.write(text)

    def git(self, *args):
        return subprocess.run(['git', '-C', self.root, *args], check=True, capture_output=True, text=True).stdout.strip()

    def merge_pr(self, number, branch, title):
        """Pull request `number` merged into main by a merge commit, as GitHub's merge button makes it."""
        self.git('switch', '-q', '-c', branch)
        self.write(f'{branch}.txt', title)
        self.git('add', '-A')
        self.git('commit', '-q', '-m', f'work on {title}')
        self.git('switch', '-q', 'main')
        self.git('merge', '-q', '--no-ff', branch, '-m', f'Merge pull request #{number} from ReyesPascal/{branch}\n\n{title}')

    def head(self):
        return self.git('rev-parse', 'HEAD')

    def close(self):
        shutil.rmtree(self.root, ignore_errors=True)


class PublishCase(unittest.TestCase):
    def setUp(self):
        self.repo = Repo()
        self.addCleanup(self.repo.close)
        self.out_dir = tempfile.mkdtemp(prefix='publishversion-out-')
        self.addCleanup(shutil.rmtree, self.out_dir, True)

    def run_step(self, step, tag, github, actor='ReyesPascal', event='push'):
        """The script's step as the workflow runs it: (exit code, what it printed, its step outputs)."""
        output = os.path.join(self.out_dir, 'github_output')
        open(output, 'w').close()
        env = {'GITHUB_REPOSITORY': REPO, 'GITHUB_REPOSITORY_OWNER': 'ReyesPascal', 'GITHUB_ACTOR': actor,
               'GITHUB_TRIGGERING_ACTOR': actor, 'GITHUB_EVENT_NAME': event, 'GITHUB_REF_NAME': tag,
               'GITHUB_REF': 'refs/tags/' + tag, 'GITHUB_SHA': self.repo.head(), 'GITHUB_OUTPUT': output,
               'RUNNER_TEMP': self.out_dir}
        printed = io.StringIO()
        with contextlib.redirect_stdout(printed), contextlib.redirect_stderr(printed):
            code = publishversion.main([step, '--root', self.repo.root], env=env, command=github)
        with open(output) as f:
            outputs = dict(line.split('=', 1) for line in f.read().splitlines() if '=' in line)
        return code, printed.getvalue(), outputs


class TagTest(PublishCase):
    """`tag`, the step before the build: it refuses a tag that must not make a Version, else says what to build."""

    def test_a_tag_of_the_wrong_form_is_refused(self):
        for tag in ('v0.1', 'v0.1.0-rc1', '0.1.0', 'vnext', 'v0.1.0-test', 'v0.1.0-test.x', 'v0.1.0-test.1-candidate'):
            code, said, outputs = self.run_step('tag', tag, FakeGitHub())
            self.assertEqual(code, 1, tag)
            self.assertIn(f'{tag} is not a Version tag', said)
            self.assertIn('vX.Y.Z or vX.Y.Z-test.N', said)
            self.assertEqual(outputs, {}, tag)

    def test_a_tag_with_another_number_than_the_package_is_refused(self):
        for tag in ('v0.2.0', 'v0.1.1-test.1', 'v1.0.0'):
            code, said, outputs = self.run_step('tag', tag, FakeGitHub())
            self.assertEqual(code, 1, tag)
            self.assertIn("KaijuFlow's own number (package.json) is 0.1.0", said)
            self.assertEqual(outputs, {}, tag)

    def test_a_number_with_a_published_release_is_refused(self):
        """A number is spent once published: a Release of it, published, refuses the tag (a Test Version's too)."""
        for tag, releases in (('v0.1.0', [release(1, 'v0.1.0')]),
                              ('v0.1.0-test.1', [release(1, 'v0.1.0-test.1', prerelease=True)]),
                              ('v0.1.0', [release(1, 'v0.0.9'), release(2, 'v0.1.0-test.1', prerelease=True),
                                          release(3, 'v0.1.0')])):
            code, said, outputs = self.run_step('tag', tag, FakeGitHub(releases))
            self.assertEqual(code, 1, tag)
            self.assertIn(f'Version {tag[1:]} is already published, and a published number is never built again', said)
            self.assertEqual(outputs, {}, tag)

    def test_drafts_and_other_numbers_do_not_refuse_a_tag(self):
        releases = [release(1, 'v0.1.0', draft=True), release(2, 'v0.1.0-test.1', prerelease=True),
                    release(3, 'v0.0.9')]
        code, said, _ = self.run_step('tag', 'v0.1.0', FakeGitHub(releases))
        self.assertEqual(code, 0, said)

    def test_anyone_but_the_owner_is_refused(self):
        """A second line behind GitHub's tag rule: the workflow runs only for the repo's owner, a re-run's too."""
        for actor, triggering in (('someone-else', 'someone-else'), ('ReyesPascal', 'someone-else')):
            github = FakeGitHub()
            output = os.path.join(self.out_dir, 'github_output')
            open(output, 'w').close()
            env = {'GITHUB_REPOSITORY': REPO, 'GITHUB_REPOSITORY_OWNER': 'ReyesPascal', 'GITHUB_ACTOR': actor,
                   'GITHUB_TRIGGERING_ACTOR': triggering, 'GITHUB_REF_NAME': 'v0.1.0', 'GITHUB_SHA': self.repo.head(),
                   'GITHUB_OUTPUT': output}
            for step in ('tag', 'draft', 'publish'):
                printed = io.StringIO()
                with contextlib.redirect_stdout(printed), contextlib.redirect_stderr(printed):
                    code = publishversion.main([step, '--root', self.repo.root], env=env, command=github)
                self.assertEqual(code, 1, (actor, triggering, step))
                self.assertIn('Only the owner publishes a Version', printed.getvalue())
            self.assertEqual(github.calls, [])
            with open(output) as f:
                self.assertEqual(f.read(), '')

    def test_a_version_tag_says_what_to_build(self):
        code, said, outputs = self.run_step('tag', 'v0.1.0', FakeGitHub())
        self.assertEqual(code, 0, said)
        self.assertEqual(outputs, {'number': '0.1.0', 'candidate': IMAGE + ':0.1.0-candidate'})

    def test_a_test_tag_builds_its_own_number(self):
        code, said, outputs = self.run_step('tag', 'v0.1.0-test.2', FakeGitHub())
        self.assertEqual(code, 0, said)
        self.assertEqual(outputs, {'number': '0.1.0-test.2', 'candidate': IMAGE + ':0.1.0-test.2-candidate'})


if __name__ == '__main__':
    unittest.main()
