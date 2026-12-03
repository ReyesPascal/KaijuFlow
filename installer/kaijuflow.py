"""KaijuFlow's Installer (spec #565, ADR 0016): one small program, Python 3's standard library only, shipped as a file on
each Version's Release and run by the Release page's line with sudo.

    sudo python3 kaijuflow.py install v0.1.0

Commands: install (#566); remove, the Release page's second line (#570); run, the helper's loop, as its system service
starts it (#567, #569). Every question to the laptop goes through Laptop, which the tests replace with stand-ins.
"""
import fcntl
import ipaddress
import json
import os
import pwd
import re
import shutil
import socket
import stat
import struct
import subprocess
import sys
import time
import urllib.request

USAGE = ('usage: sudo python3 kaijuflow.py install <version tag, such as v0.1.0>\n'
         '       sudo python3 kaijuflow.py remove   (keeps ~/kaijuflow with the settings)\n'
         '       kaijuflow.py run <the kaijuflow folder> <port>   (the helper, as its service starts it)')
TAG = re.compile(r'^v\d+\.\d+\.\d+(-test\.\d+)?$')  # a Version's tag, or a Test Version's (ADR 0018)
RELEASES = 'https://github.com/ReyesPascal/KaijuFlow/releases/download'
# The Version's compose file as its Release holds it (made by the publishing script, #559), and its name in the folder.
COMPOSE_ASSET, COMPOSE_FILE = 'kaijuflow-compose.yml', 'docker-compose.yml'
FOLDER = 'kaijuflow'  # in the home folder of the user behind sudo (ADR 0016)


class Stop(Exception):
    """The program stops here; the message says why in plain words."""


class Unreachable(Exception):
    """A download got no answer, or an error; the message says which."""


class Laptop:
    """Everything the program asks of the laptop it runs on."""

    proc = '/proc'
    root = '/'  # where the laptop's own folders (/usr, /etc) are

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

    def chown(self, path, uid, gid):
        os.chown(path, uid, gid)

    def system_path(self, path):
        """A path of the laptop's own folders, such as /etc/systemd/system."""
        return os.path.join(self.root, path.lstrip('/'))

    def now(self):
        return time.monotonic()

    def wall_clock(self):
        """The time of day, as files are dated: seconds since 1970."""
        return time.time()

    def sleep(self, seconds):
        time.sleep(seconds)

    def listening_ports(self):
        """The TCP ports something on the laptop listens on, from the kernel's own tables."""
        ports = set()
        for table in ('tcp', 'tcp6'):
            try:
                with open(os.path.join(self.proc, 'net', table)) as f:
                    rows = f.read().splitlines()[1:]
            except OSError:
                continue
            for row in rows:
                fields = row.split()
                if len(fields) > 3 and fields[3] == '0A':  # LISTEN
                    ports.add(int(fields[1].rsplit(':', 1)[1], 16))
        return ports

    sys_net = '/sys/class/net'

    def network_cards(self):
        """{name: IPv4 address or None} of the laptop's real network cards, in the order to choose from: the card the
        default route goes out on first, then by name. A real card has a device behind it in /sys/class/net; loopback,
        Docker's and other bridges, veths, VPN tunnels and virtual machines' networks have none."""
        try:
            names = sorted(n for n in os.listdir(self.sys_net) if os.path.exists(os.path.join(self.sys_net, n, 'device')))
        except OSError:
            return {}
        route = {}
        try:
            with open(os.path.join(self.proc, 'net', 'route')) as f:
                for row in f.read().splitlines()[1:]:
                    fields = row.split()
                    if len(fields) > 7 and fields[1] == '00000000' and fields[7] == '00000000':  # the default route
                        route.setdefault(fields[0], int(fields[6]))
        except (OSError, ValueError):
            pass
        names.sort(key=lambda n: (n not in route, route.get(n, 0)))
        return {n: self.card_address(n) for n in names}

    def card_address(self, name):
        """The card's IPv4 address, as the kernel answers SIOCGIFADDR; None when it has none."""
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
                answer = fcntl.ioctl(s.fileno(), 0x8915, struct.pack('256s', name.encode()[:15]))
        except OSError:
            return None
        return socket.inet_ntoa(answer[20:24])

    # The system's own "do not sleep" lock: logind's, held as long as the program holding it runs (#569). The helper is
    # a system service, so the lock covers the time before anyone logs in too, and it goes with the helper.
    SLEEP_LOCK = ['/usr/bin/systemd-inhibit', '--what=sleep:idle', '--who=KaijuFlow',
                  '--why=A video is playing from KaijuFlow', '--mode=block', '/usr/bin/sleep', 'infinity']

    def hold_sleep_lock(self):
        """Takes the lock; raises OSError when it cannot."""
        return subprocess.Popen(self.SLEEP_LOCK, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                stderr=subprocess.DEVNULL)

    def sleep_lock_held(self, lock):
        return lock.poll() is None

    def let_go_sleep_lock(self, lock):
        lock.terminate()
        try:
            lock.wait(timeout=10)
        except subprocess.TimeoutExpired:
            lock.kill()
            lock.wait()

    def download(self, url, timeout):
        try:
            with urllib.request.urlopen(url, timeout=timeout) as r:
                return r.read()
        except (OSError, ValueError) as e:
            raise Unreachable(str(getattr(e, 'reason', None) or e)) from e


def install(laptop, tag):
    owner = owner_behind_sudo(laptop, 'installs')
    check_docker(laptop)
    not_running_already(laptop, os.path.join(owner[2], FOLDER))
    compose = download_compose(laptop, tag)
    folder = os.path.join(owner[2], FOLDER)
    kept = None
    if any(os.path.isdir(os.path.join(folder, d)) for d in ('config', 'altmount')):  # a put-back (#570)
        print(f'Putting KaijuFlow back with the settings kept in {folder}')
        kept = kept_port(folder)
    port = pick_port(laptop, kept)
    folder = make_folder(laptop, owner, compose, port)
    sleep_note = desktop_sleep(laptop, owner, folder)  # written before the helper starts writing the same file
    set_up_helper(laptop, folder, port)
    start(laptop, folder, port)
    add_icon(laptop, owner, port)
    tv_note = None if kept in (None, port) else (
        "The TV's link to KaijuFlow changed with the port: add KaijuFlow on the TV again, with the link KaijuFlow's\n"
        'Install page shows.')
    notes = [tv_note, docker_at_boot(laptop), sleep_note]
    print(f'\nKaijuFlow is running.\n'
          f'  On this laptop: http://localhost:{port} (or the KaijuFlow icon among your apps), where first-time setup starts\n'
          f'  Port: {port}\n'
          f'  Settings: {folder}\n'
          'To remove KaijuFlow, copy the second line on its Release page: it keeps this folder and your settings.')
    for note in filter(None, notes):
        print(f'\n{note}')


def owner_behind_sudo(laptop, does):
    """(user number, group number, home folder) of the user who ran the line with sudo; stops when there is none."""
    if laptop.euid() != 0:
        raise Stop(f'KaijuFlow {does} with sudo: copy the whole line from the Release page, which starts it with sudo,\n'
                   'and type your password when asked.')
    name = laptop.sudo_user_name()
    owner = laptop.user(name) if name and name != 'root' else None
    if owner is None:
        raise Stop('Run the line with sudo from your own account, not as root: KaijuFlow goes in your home folder and\n'
                   'belongs to you.')
    return owner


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


# --- A second run (#570): refused, changing nothing, while the compose project kaijuflow has a running container.
def not_running_already(laptop, folder):
    running = project_containers(laptop, every=False)
    if running:
        where = next((c[2] for c in running if c[2]), folder)
        raise Stop(f'KaijuFlow is already installed and running, in {where}. Nothing was changed.\n'
                   'To install it again, first remove it with the second line on its Release page, which keeps your\n'
                   'settings, then copy this line again.')


# --- 2. The Version's compose file, from the Version's own Release (the tag is in the line).
def download_compose(laptop, tag):
    url = f'{RELEASES}/{tag}/{COMPOSE_ASSET}'
    print(f'Downloading KaijuFlow {tag}')
    try:
        return laptop.download(url, timeout=60)
    except Unreachable as e:
        raise Stop(f"Could not download KaijuFlow {tag}'s compose file from its Release page ({e}):\n  {url}\n"
                   'Check the laptop is online and the line was copied whole, then copy it again.') from e


# --- 3. The folder: the compose file untouched, the folder's own values the compose file reads, empty settings folders,
# all belonging to the user behind sudo.
def make_folder(laptop, owner, compose, port):
    uid, gid, home = owner
    folder = os.path.join(home, FOLDER)
    print(f'Making {folder}')
    for path in (folder, os.path.join(folder, 'config'), os.path.join(folder, 'altmount')):
        make_dirs(laptop, owner, path)
    write(laptop, owner, os.path.join(folder, COMPOSE_FILE), compose)
    write(laptop, owner, os.path.join(folder, '.env'), (
        "# KaijuFlow's own values for this folder, read by docker-compose.yml (written by the install line).\n"
        f'KAIJUFLOW_PORT={port}\nKAIJUFLOW_UID={uid}\nKAIJUFLOW_GID={gid}\n').encode())
    return folder


def make_dirs(laptop, owner, path):
    """Makes the folder and any missing folders above it, each the user's; folders already there are left as they are."""
    if os.path.isdir(path):
        return
    make_dirs(laptop, owner, os.path.dirname(path))
    os.mkdir(path)
    laptop.chown(path, owner[0], owner[1])


def write(laptop, owner, path, data):
    with open(path, 'wb') as f:
        f.write(data)
    laptop.chown(path, owner[0], owner[1])


# --- 4. The port: 1337 when nothing listens there and no container publishes it, else the next free one up.
PORT = 1337


def pick_port(laptop, kept=None):
    """A put-back (#570) keeps the port it had when that is still free."""
    taken = laptop.listening_ports() | published_ports(laptop)
    if kept is not None and kept not in taken:
        print(f'KaijuFlow keeps port {kept}.')
        return kept
    port = PORT
    while port in taken:
        port += 1
    if kept is not None:
        print(f'Port {kept}, which KaijuFlow had, is taken now, so KaijuFlow uses port {port}.')
    else:
        print(f'Port {PORT} is taken, so KaijuFlow uses port {port}.' if port != PORT else f'KaijuFlow uses port {port}.')
    return port


def kept_port(folder):
    """The port in a kept folder's own values (.env), or None when it holds none."""
    try:
        with open(os.path.join(folder, '.env')) as f:
            found = re.search(r'^KAIJUFLOW_PORT=(\d{1,5})\s*$', f.read(), re.M)
    except OSError:
        found = None
    return int(found.group(1)) if found and 0 < int(found.group(1)) < 65536 else None


def published_ports(laptop):
    """The host ports Docker's running containers publish, as `docker ps` shows them (0.0.0.0:8000-8001->80-81/tcp)."""
    ports = set()
    for low, high in re.findall(r':(\d+)(?:-(\d+))?->', laptop.run(['docker', 'ps', '--format', '{{.Ports}}'])[1]):
        ports.update(range(int(low), int(high or low) + 1))
    return ports


# --- 5. The helper (ADR 0017): this program, copied where only root can change it (outside ~/kaijuflow), run as a
# system service by its run command, started after Docker at boot and again whenever it stops.
HELPER_PLACE = '/usr/local/lib/kaijuflow'
HELPER_UNIT = 'kaijuflow-helper.service'
UNIT_PLACE = '/etc/systemd/system'
PYTHON = '/usr/bin/python3'  # Ubuntu's own, never a python the user could change


def set_up_helper(laptop, folder, port):
    print('Setting up the helper, which tells KaijuFlow this laptop\'s address and keeps it awake while a video plays')
    place = laptop.system_path(HELPER_PLACE)
    os.makedirs(place, exist_ok=True)
    laptop.chown(place, 0, 0)
    os.chmod(place, 0o755)
    with open(os.path.abspath(__file__), 'rb') as f:
        write_as_root(laptop, os.path.join(place, 'kaijuflow.py'), f.read())
    program = f'{HELPER_PLACE}/kaijuflow.py'
    write_as_root(laptop, os.path.join(laptop.system_path(UNIT_PLACE), HELPER_UNIT), (
        '[Unit]\n'
        "Description=KaijuFlow's helper: tells KaijuFlow this laptop's address, keeps it awake while a video plays (spec #565, ADR 0017)\n"
        'After=docker.service network-online.target\n'
        'Wants=network-online.target\n\n'
        '[Service]\n'
        f'ExecStart={PYTHON} -I {program} run {unit_arg(folder)} {port}\n'
        'Restart=always\n'
        'RestartSec=10\n\n'
        '[Install]\n'
        'WantedBy=multi-user.target\n').encode())
    for step in (['daemon-reload'], ['enable', HELPER_UNIT], ['restart', HELPER_UNIT]):
        code, _, errors = laptop.run(['systemctl', *step])
        if code != 0:
            raise Stop(f"Could not set up KaijuFlow's helper (systemctl {' '.join(step)}):\n  {errors.strip()}")
    print('Set up the helper')


def unit_arg(text):
    """One argument of a systemd unit's ExecStart, quoted so systemd reads it back whole (its own \\, \", % and $)."""
    return '"' + text.replace('\\', '\\\\').replace('"', '\\"').replace('%', '%%').replace('$', '$$') + '"'


def write_as_root(laptop, path, data):
    """A file only root can change, swapped in whole so a running helper never reads half of it."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    new = path + '.new'
    with open(new, 'wb') as f:
        f.write(data)
    laptop.chown(new, 0, 0)
    os.chmod(new, 0o644)
    os.replace(new, path)
    laptop.chown(path, 0, 0)


# --- 6. Start: compose up in the folder, then wait until KaijuFlow answers on its port (after AltMount is healthy). When
# it does not, say what is not running and the log's last lines, and leave things as they are for the removal line.
WAIT, EVERY, LOG_LINES = 180, 2, 30


def start(laptop, folder, port):
    print('Starting KaijuFlow (the first start downloads it, which can take a few minutes)')
    code, _, errors = laptop.run(['docker', 'compose', '--project-directory', folder, 'up', '-d'], cwd=folder)
    if code != 0:
        raise Stop(f'KaijuFlow did not start:\n  {errors.strip()}\n' + not_running(laptop, folder))
    print(f'Waiting for KaijuFlow to answer on port {port}')
    until = laptop.now() + WAIT
    while not answers(laptop, f'http://localhost:{port}/health'):
        if laptop.now() >= until:
            raise Stop(f'KaijuFlow did not answer on port {port} within {WAIT // 60} minutes.\n'
                       + not_running(laptop, folder))
        laptop.sleep(EVERY)


def answers(laptop, url):
    try:
        laptop.download(url, timeout=5)
    except Unreachable:
        return False
    return True


def not_running(laptop, folder):
    """What of the folder's compose project is not running, and the last lines of its log."""
    compose = ['docker', 'compose', '--project-directory', folder]
    out = laptop.run([*compose, 'ps', '-a', '--format', 'json'], cwd=folder)[1].strip()
    try:
        found = json.loads(out) if out.startswith('[') else [json.loads(line) for line in out.splitlines() if line]
    except ValueError:
        found = []
    down = [f"{c.get('Service')} ({', '.join(x for x in (c.get('State'), c.get('Health')) if x)})" for c in found
            if c.get('State') != 'running' or c.get('Health') == 'unhealthy']
    words = f"Not running: {', '.join(down)}." if down else 'Its containers are running, but KaijuFlow does not answer.'
    log = laptop.run([*compose, 'logs', '--no-color', '--tail', str(LOG_LINES)], cwd=folder)[1].rstrip()
    return (f'{words}\nThe last lines of its log:\n{log}\n'
            f'KaijuFlow is left as it is in {folder}; the removal line on the Release page takes it off.')


# --- 7. The icon: a desktop entry for the user, with KaijuFlow's icon as the image serves it, opening KaijuFlow.
def add_icon(laptop, owner, port):
    home = owner[2]
    icon = os.path.join(home, '.local', 'share', 'icons', 'kaijuflow.png')
    entry = os.path.join(home, '.local', 'share', 'applications', 'kaijuflow.desktop')
    lines = ['[Desktop Entry]', 'Type=Application', 'Name=KaijuFlow', 'Comment=Open KaijuFlow in the browser',
             f'Exec=xdg-open http://localhost:{port}', 'Terminal=false', 'Categories=AudioVideo;Video;']
    try:
        png = laptop.download(f'http://localhost:{port}/icon-512.png', timeout=10)
    except Unreachable:
        png = None  # the entry still opens KaijuFlow, with the desktop's own icon
    if png:
        make_dirs(laptop, owner, os.path.dirname(icon))
        write(laptop, owner, icon, png)
        lines.append(f'Icon={icon}')
    make_dirs(laptop, owner, os.path.dirname(entry))
    write(laptop, owner, entry, ('\n'.join(lines) + '\n').encode())
    print('Added a KaijuFlow icon to your apps')


# --- 8. Two checks that change nothing (ADR 0016): each says what to do, and neither is changed.
def docker_at_boot(laptop):
    if laptop.run(['systemctl', 'is-enabled', 'docker.service'])[1].strip() == 'enabled':
        return None
    return ('Docker does not start when the laptop starts, so KaijuFlow will not come back by itself after a restart.\n'
            'To turn it on, run:\n  sudo systemctl enable docker.service containerd.service')


SLEEP_SCHEMA = 'org.gnome.settings-daemon.plugins.power'
HELPER_FILE = 'helper.json'  # in KaijuFlow's settings folder: the laptop's facts KaijuFlow reads (#567, #569)


def desktop_sleep(laptop, owner, folder):
    """Whether the user's desktop sleeps by itself when plugged in, asked as the user; the fact goes in the helper's file,
    where KaijuFlow's first-time setup reads it (#569)."""
    sleeps = desktop_sleeps(laptop, owner)
    if sleeps is None:
        return ('Could not tell whether this laptop sleeps by itself when plugged in. If it does, the TV loses KaijuFlow\n'
                'while it sleeps: look in Settings → Power, under Automatic Suspend.')
    path = os.path.join(folder, 'config', HELPER_FILE)
    try:
        with open(path) as f:
            facts = json.load(f)
    except (OSError, ValueError):
        facts = {}
    facts['desktopSleepsWhenPluggedIn'] = sleeps
    write(laptop, owner, path, (json.dumps(facts, indent=2) + '\n').encode())
    if not sleeps:
        return None
    return ('This laptop goes to sleep by itself when plugged in, and the TV loses KaijuFlow while it sleeps.\n'
            'To turn it off: Settings → Power → Automatic Suspend, and turn off "When Plugged In".')


def desktop_sleeps(laptop, owner):
    uid, _, home = owner
    name = laptop.sudo_user_name()
    as_user = ['runuser', '-u', name, '--', 'env', f'HOME={home}', f'XDG_RUNTIME_DIR=/run/user/{uid}',
               f'DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/{uid}/bus', 'gsettings', 'get', SLEEP_SCHEMA]
    kind = laptop.run([*as_user, 'sleep-inactive-ac-type'])
    timeout = laptop.run([*as_user, 'sleep-inactive-ac-timeout'])
    if kind[0] != 0 or timeout[0] != 0:
        return None
    try:
        seconds = int(timeout[1].split()[-1])  # '1200', or 'uint32 1200'
    except (ValueError, IndexError):
        return None
    return kind[1].strip() != "'nothing'" and seconds > 0


# --- remove: the Release page's second line (#570). It takes off the compose project kaijuflow (its containers and
# network, found by Compose's own labels, so no other project's), the two images the folder's compose file names by
# fingerprint, the icon and the helper, and keeps ~/kaijuflow with the settings. Each step goes on when its piece is
# already gone, and says so; nothing else of Docker's is touched.
PROJECT = 'kaijuflow'  # the everyday KaijuFlow's compose project (#554); the development copy is kaijuflow-dev
PROJECT_LABEL = f'label=com.docker.compose.project={PROJECT}'


def remove(laptop):
    owner = owner_behind_sudo(laptop, 'removes')
    folder = os.path.join(owner[2], FOLDER)
    print('Removing KaijuFlow')
    left = []  # what could not be removed, said at the end; the line then fails
    if not laptop.which('docker'):
        print('Docker is not installed, so there are no KaijuFlow containers or images to remove')
    elif laptop.run(['docker', 'info'])[0] != 0:
        left.append("Can't connect to the Docker daemon, so KaijuFlow's containers and images are still there. Start\n"
                    'Docker and copy the removal line again:\n  sudo systemctl start docker')
    else:
        left += remove_containers(laptop)
        left += remove_images(laptop, folder)
    remove_icon(owner)
    remove_helper(laptop)
    done = 'KaijuFlow is partly removed (what is left is said below).' if left else 'KaijuFlow is removed.'
    if os.path.isdir(folder):
        print(f'\n{done} Kept {folder}, with your settings: copy the install line on a Release page to\n'
              'put KaijuFlow back as it was.')
    else:
        print(f'\n{done} There is no {folder}, so there were no settings to keep.')
    if left:
        raise Stop('\n'.join(left))


def project_containers(laptop, every=True):
    """[(name, state, the folder compose ran in)] of the project's containers; every=False: the running ones only."""
    argv = ['docker', 'ps', *(['-a'] if every else []), '--filter', PROJECT_LABEL,
            '--format', '{{.Names}}\t{{.State}}\t{{.Label "com.docker.compose.project.working_dir"}}']
    return [tuple((line.split('\t') + ['', ''])[:3]) for line in laptop.run(argv)[1].splitlines() if line.strip()]


def remove_containers(laptop):
    """Removes the project's containers, then its network; what Docker refuses is returned with Docker's words."""
    containers = [c[0] for c in project_containers(laptop)]
    networks = laptop.run(['docker', 'network', 'ls', '--filter', PROJECT_LABEL, '--format', '{{.Name}}'])[1].split()
    return [*docker_remove(laptop, ['docker', 'rm', '-f'], containers, "KaijuFlow's containers", 'were'),
            *docker_remove(laptop, ['docker', 'network', 'rm'], networks, "KaijuFlow's network", 'was')]


def docker_remove(laptop, rm, names, what, was):
    if not names:
        print(f'{what} {was} already gone')
        return []
    code, _, errors = laptop.run([*rm, *names])
    if code != 0:
        return [f"Kept {what} ({', '.join(names)}): {errors.strip()}"]
    print(f"Removed {what} ({', '.join(names)})")
    return []


def remove_images(laptop, folder):
    """Removes the images the folder's compose file names by fingerprint, never forced: an image another container uses
    is kept, and returned with Docker's words."""
    try:
        with open(os.path.join(folder, COMPOSE_FILE)) as f:
            refs = re.findall(r'^\s+image:\s*["\']?(\S+?@sha256:[0-9a-f]{64})', f.read(), re.M)
    except OSError:
        print(f'There is no compose file in {folder} naming KaijuFlow\'s images, so no image was removed')
        return []
    left = []
    for ref in refs:
        if laptop.run(['docker', 'image', 'inspect', '--format', '{{.Id}}', ref])[0] != 0:
            print(f'The image {ref} was already gone')
            continue
        code, _, errors = laptop.run(['docker', 'image', 'rm', ref])
        if code == 0:
            print(f'Removed the image {ref}')
        else:
            left.append(f'Kept the image {ref}: {errors.strip()}')
    return left


def remove_icon(owner):
    home = owner[2]
    found = [p for p in (os.path.join(home, '.local', 'share', 'applications', 'kaijuflow.desktop'),
                         os.path.join(home, '.local', 'share', 'icons', 'kaijuflow.png')) if os.path.lexists(p)]
    for path in found:
        os.remove(path)
    print('Removed the KaijuFlow icon' if found else 'The KaijuFlow icon was already gone')


def remove_helper(laptop):
    unit = os.path.join(laptop.system_path(UNIT_PLACE), HELPER_UNIT)
    place = laptop.system_path(HELPER_PLACE)
    if not os.path.lexists(unit) and not os.path.lexists(place):
        print("KaijuFlow's helper was already gone")
        return
    if os.path.lexists(unit):
        laptop.run(['systemctl', 'disable', '--now', HELPER_UNIT])
        os.remove(unit)
        laptop.run(['systemctl', 'daemon-reload'])
    shutil.rmtree(place, ignore_errors=True)
    print("Removed KaijuFlow's helper")


# --- run: the helper's loop (ADR 0017), run as root by its service. It reads only fixed files, as data, and never runs
# or opens anything a file names. Its jobs: the laptop's address once a round (#567); keeping the laptop awake while a
# video plays, at each look (#569). The Updater's work joins this loop later.
ROUND = 60  # seconds between rounds
LOOK = 15  # seconds between looks at the "playing" file


def run(laptop, folder, port):
    print(f'KaijuFlow\'s helper, for {folder} on port {port}', flush=True)
    awake = Awake(laptop, folder)
    last_round = None
    while True:
        if last_round is None or laptop.now() - last_round >= ROUND:
            last_round = laptop.now()
            tell_address(laptop, folder, port)
        awake.look()
        laptop.sleep(LOOK)


# The laptop's address: a private IPv4 on a real network card, never a bridge's (as KaijuFlow finds it outside a
# container, src/setup/installAddress.ts), written with the port into the helper's file whenever the file's differ.
# With no address (the network down), the last one written stays.
PRIVATE = [ipaddress.ip_network(n) for n in ('10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16')]


def laptop_address(laptop):
    for address in laptop.network_cards().values():
        try:
            if address and any(ipaddress.ip_address(address) in n for n in PRIVATE):
                return address
        except ValueError:
            continue
    return None


def tell_address(laptop, folder, port):
    address = laptop_address(laptop)
    if address is None:
        return
    try:
        with settings_folder(folder) as config:
            facts = read_facts(config)
            if facts.get('address') == address and facts.get('port') == port:
                return
            facts.update(address=address, port=port)
            write_facts(config, facts)
        print(f'This laptop\'s address for KaijuFlow: {address}:{port}', flush=True)
    except OSError as e:
        print(f"Could not write the laptop's address into {os.path.join(folder, 'config', HELPER_FILE)}: {e}",
              file=sys.stderr, flush=True)


# Awake while playing (#569): KaijuFlow keeps config/playing while any play's video is sent, renewed about every half
# minute, and removes it when the last play ends. While the file is fresh the helper holds the system's own "do not
# sleep" lock; when it is gone, more than about two minutes old or unreadable, it lets go. Only the file's time is read.
PLAYING_FILE = 'playing'
FRESH = 120  # seconds a renewal counts for
AHEAD = 60  # seconds a file may be dated ahead of the clock and count (KaijuFlow's clock is the laptop's)


class Awake:
    def __init__(self, laptop, folder):
        self.laptop, self.folder, self.lock = laptop, folder, None

    def look(self):
        playing = playing_now(self.laptop, self.folder)
        if self.lock is not None and not self.laptop.sleep_lock_held(self.lock):
            self.lock = None  # the system let go of it: taken again below while the video plays
        if playing and self.lock is None:
            try:
                self.lock = self.laptop.hold_sleep_lock()
                print('A video is playing: keeping this laptop awake', flush=True)
            except OSError as e:
                print(f'A video is playing, but the laptop could not be kept awake: {e}', file=sys.stderr, flush=True)
        elif not playing and self.lock is not None:
            self.laptop.let_go_sleep_lock(self.lock)
            self.lock = None
            print('No video is playing: this laptop may sleep again', flush=True)


def playing_now(laptop, folder):
    """Whether the "playing" file is a plain file renewed within FRESH seconds; its contents are never read."""
    try:
        with settings_folder(folder) as config:
            st = os.stat(PLAYING_FILE, dir_fd=config, follow_symlinks=False)
    except OSError:
        return False
    age = laptop.wall_clock() - st.st_mtime
    return stat.S_ISREG(st.st_mode) and -AHEAD <= age <= FRESH


class settings_folder:
    """KaijuFlow's settings folder (<folder>/config), opened without following a link at the folder or in it: the
    folder is the user's, and the helper runs as root."""

    def __init__(self, folder):
        self.folder = folder

    def __enter__(self):
        self.fds = [os.open(os.path.dirname(self.folder) or '/', os.O_RDONLY | os.O_DIRECTORY)]
        for name in (os.path.basename(self.folder), 'config'):
            self.fds.append(os.open(name, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=self.fds[-1]))
        return self.fds[-1]

    def __exit__(self, *_):
        for fd in self.fds:
            os.close(fd)


def read_facts(config):
    """The helper's file as data: a JSON object, else {} (missing, not JSON, a link, not a plain file, too big)."""
    try:
        fd = os.open(HELPER_FILE, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=config)
    except OSError:
        return {}
    with os.fdopen(fd, 'rb') as f:
        if not stat.S_ISREG(os.fstat(fd).st_mode):
            return {}
        data = f.read(65536 + 1)
    try:
        facts = json.loads(data) if len(data) <= 65536 else {}
    except ValueError:
        return {}
    return facts if isinstance(facts, dict) else {}


def write_facts(config, facts):
    """The helper's file, swapped in whole and belonging to the settings folder's owner."""
    owner = os.fstat(config)
    new = f'.{HELPER_FILE}.new'
    try:
        os.unlink(new, dir_fd=config)
    except FileNotFoundError:
        pass
    fd = os.open(new, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o644, dir_fd=config)
    with os.fdopen(fd, 'wb') as f:
        os.fchown(fd, owner.st_uid, owner.st_gid)
        os.fchmod(fd, 0o644)
        f.write((json.dumps(facts, indent=2) + '\n').encode())
    os.replace(new, HELPER_FILE, src_dir_fd=config, dst_dir_fd=config)


def main(argv=None, laptop=None):
    argv = sys.argv[1:] if argv is None else argv
    laptop = laptop or Laptop()
    if len(argv) == 3 and argv[0] == 'run' and argv[2].isdigit() and os.path.isabs(argv[1]):
        run(laptop, os.path.normpath(argv[1]), int(argv[2]))
        return 0
    if argv != ['remove'] and (len(argv) != 2 or argv[0] != 'install' or not TAG.match(argv[1])):
        print(USAGE, file=sys.stderr)
        return 2
    try:
        if argv == ['remove']:
            remove(laptop)
        else:
            install(laptop, argv[1])
    except Stop as stop:
        sys.stdout.flush()
        print(f'\n{stop}', file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
