#!/usr/bin/env bash
# Usage: tools/gen_art.sh live art/jobs/01_refs.jsonl   (one call per line, full price, ~20 s each)
#        tools/gen_art.sh batch art/jobs/02_slice.jsonl (half price, 30-60 min)
# Reads OPENAI_API_KEY from the environment, or from the Windows user environment if this shell predates it.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -z "${OPENAI_API_KEY:-}" ]; then
  OPENAI_API_KEY="$(powershell.exe -NoProfile -Command "[Environment]::GetEnvironmentVariable('OPENAI_API_KEY','User')" | tr -d '\r\n')"
  export OPENAI_API_KEY
fi
[ -n "$OPENAI_API_KEY" ] || { echo "OPENAI_API_KEY is not set"; exit 2; }
PY=.venv/Scripts/python
if [ "$1" = batch ]; then exec $PY tools/asset-gen/asset_gen.py batch "$2"; fi
$PY - "$2" <<'PYEOF'
import json, subprocess, sys
for line in open(sys.argv[1], encoding='utf8'):
    if not line.strip(): continue
    j = json.loads(line)
    cmd = ['.venv/Scripts/python', 'tools/asset-gen/asset_gen.py', 'image', '--prompt', j['prompt'], '-o', j['o']]
    for k in ('quality', 'size', 'complexity'):
        if k in j: cmd += ['--' + k, str(j[k])]
    if 'frames' in j: cmd += ['--frames', str(j['frames']), '--frame-ms', str(j.get('frame_ms', 100))]
    if j.get('transparent'): cmd.append('--transparent')
    imgs = j.get('image'); imgs = [imgs] if isinstance(imgs, str) else (imgs or [])
    for i in imgs: cmd += ['--image', i]
    print('>>', j['o'], flush=True)
    subprocess.run(cmd, check=False)
PYEOF
