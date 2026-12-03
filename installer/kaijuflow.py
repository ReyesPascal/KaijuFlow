"""KaijuFlow's Installer (spec #565, ADR 0016): one small program, Python 3's standard library only, shipped as a file on
each Version's Release and run by the Release page's line with sudo.

    sudo python3 kaijuflow.py install v0.1.0

Commands: install (#566). Every question to the laptop goes through Laptop, which the tests replace with stand-ins.
"""
import os
import pwd
import shutil
import subprocess
import sys

USAGE = 'usage: sudo python3 kaijuflow.py install <version tag, such as v0.1.0>'


class Stop(Exception):
    """The program stops here; the message says why in plain words."""


class Laptop:
    """Everything the program asks of the laptop it runs on."""

    def euid(self):
        return os.geteuid()

    def sudo_user_name(self):
        return os.environ.get('SUDO_USER')

    def user(self, name):
        """(user number, group number, home folder) of the account, or None when there is none."""
        try:
            p = pwd.getpwnam(name)
        except KeyError:
            return None
        return p.pw_uid, p.pw_gid, p.pw_dir

    def which(self, name):
        return shutil.which(name)

    def run(self, argv, cwd=None):
        """(exit code, output, errors) of a program; a program that cannot start answers 127."""
        try:
            r = subprocess.run(argv, cwd=cwd, capture_output=True, text=True, timeout=600)
        except (OSError, subprocess.TimeoutExpired) as e:
            return 127, '', str(e)
        return r.returncode, r.stdout, r.stderr


def install(laptop, tag):
    if laptop.euid() != 0:
        raise Stop('KaijuFlow installs with sudo: copy the whole line from the Release page, which starts it with sudo,\n'
                   'and type your password when asked.')
    name = laptop.sudo_user_name()
    owner = laptop.user(name) if name and name != 'root' else None
    if owner is None:
        raise Stop('Run the line with sudo from your own account, not as root: KaijuFlow goes in your home folder and\n'
                   'belongs to you.')
    check_docker(laptop)


# --- 1. Docker checks: worded as upstream's auto-installers worded them, for Linux. Docker is never installed or changed.
def check_docker(laptop):
    print('Checking Docker')
    if not laptop.which('docker'):
        raise Stop('Docker is not installed. Install Docker Engine: https://docs.docker.com/engine/install/\n'
                   'then copy the line again.')
    if laptop.run(['docker', 'compose', 'version'])[0] != 0:
        raise Stop('Docker Compose not found. Install the Compose plugin: https://docs.docker.com/compose/install/\n'
                   'then copy the line again.')
    if laptop.run(['docker', 'info'])[0] != 0:
        raise Stop("Can't connect to the Docker daemon. Start Docker and copy the line again:\n"
                   '  sudo systemctl start docker')


def main(argv=None, laptop=None):
    argv = sys.argv[1:] if argv is None else argv
    laptop = laptop or Laptop()
    if len(argv) != 2 or argv[0] != 'install':
        print(USAGE, file=sys.stderr)
        return 2
    try:
        install(laptop, argv[1])
    except Stop as stop:
        print(f'\n{stop}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
