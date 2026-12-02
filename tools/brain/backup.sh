#!/usr/bin/env bash
# Back up the check folders (and the ledger) of ~/kaijuflow-notes to the private repo
# ReyesPascal/kaijuflow-notes (#114). Last step of every real-use check. It needs no
# recording store and touches no recording (#312: the old recordings were deleted).
# Secrets (~/kaijuflow-test/*.json) never go in; they live in the owner's
# password manager. A check's kept search answers (answers/*.gz, #426) are
# read uncompressed for them, and no file over GitHub's 100 MB goes in.
set -euo pipefail

notes="${KF_NOTES:-$HOME/kaijuflow-notes}"

[ -d "$notes/.git" ] || { echo "No git repo at $notes: clone ReyesPascal/kaijuflow-notes there first." >&2; exit 1; }

# The stand-in stores no keys; refuse anyway if a key file's value shows up.
for f in "$HOME"/kaijuflow-test/*.json; do
  [ -f "$f" ] || continue
  python3 -I - "$f" "$notes/brain-runs" <<'PY'
import gzip, json, os, sys, zlib
src, *dirs = sys.argv[1:]
skip = {"name", "host", "port", "ssl", "url", "connections", "slug", "reset", "timezone", "drop_params"}
def walk(o, k=""):
    if isinstance(o, dict):
        for kk, v in o.items(): yield from walk(v, kk)
    elif isinstance(o, list):
        for v in o: yield from walk(v, k)
    elif isinstance(o, str) and len(o) >= 10 and k.lower() not in skip:
        yield o
vals = [v.encode() for v in set(walk(json.load(open(src))))]
for d in dirs:
    for root, _, files in os.walk(d):
        for n in files:
            p = os.path.join(root, n)
            data = open(p, "rb").read()
            if n.endswith(".gz"):  # a check's kept answers (#426): look inside
                try:
                    data = gzip.decompress(data)
                except (OSError, EOFError, zlib.error):
                    pass
            if any(v in data for v in vals):
                sys.exit(f"A value from {os.path.basename(src)} is in {p}; not backing up.")
PY
done

# GitHub refuses a file over 100 MB, even in a free private repo (#426: a check keeps its search answers).
python3 -I - "$notes" "${KF_BACKUP_MAX_FILE_BYTES:-100000000}" <<'PY'
import os, sys
notes, most = sys.argv[1], int(sys.argv[2])
for root, dirs, files in os.walk(notes):
    dirs[:] = [d for d in dirs if d != ".git"]
    for n in files:
        p = os.path.join(root, n)
        size = os.path.getsize(p)
        if size > most:
            sys.exit(f"{os.path.relpath(p, notes)} is {size} bytes, over the {most} a file may have in the private repo; not backing up.")
PY

cd "$notes"
git add -A
if git diff --cached --quiet; then
  echo "Nothing new to back up."
else
  git commit -qm "Backup $(date -u +%Y-%m-%dT%H%MZ)"
fi
git push -q origin HEAD
echo "Backed up to $(git remote get-url origin) at $(git rev-parse --short HEAD)."
