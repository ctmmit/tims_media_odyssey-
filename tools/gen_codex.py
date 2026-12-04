"""Generate images through the Codex CLI's built-in image tool (uses the ChatGPT sign-in, no API key).
Usage: python tools/gen_codex.py art/jobs/file.jsonl [parallel=3]
Each JSONL line: {"o": path, "prompt": str, "image": ref path(s) (optional), "transparent": bool, "size": "WxH"}"""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

def run(j):
    out = j['o']
    if os.path.exists(out): return out, 'exists, skipped'
    refs = j.get('image') or []; refs = [refs] if isinstance(refs, str) else refs
    orient = 'landscape (wide)' if j.get('size', '').startswith('1920') or j.get('wide') else 'square'
    msg = (
        "Use your built-in image generation tool (not code, not SVG, not a drawing script) to generate ONE image, "
        f"{orient}, " + ("with a real transparent background, " if j.get('transparent') else "fully opaque, ") +
        f"and save the tool's output unchanged (copy or convert to PNG only; do not resize, crop or redraw it) as {out} in this folder. "
        + ("The attached image is the style and character reference: match its pixel-art style, palette and design exactly. " if refs else "")
        + "Do nothing else and do not edit any other file. Reply with one line when saved.\n\nImage prompt: " + j['prompt'])
    cmd = 'codex exec -s workspace-write --skip-git-repo-check ' + ' '.join(f'-i "{r}"' for r in refs) + ' -'
    r = subprocess.run(cmd, input=msg, capture_output=True, text=True, shell=True, encoding='utf8', errors='replace')
    return out, ('ok' if os.path.exists(out) else 'FAILED: ' + (r.stdout or r.stderr)[-400:])

jobs = [json.loads(l) for l in open(sys.argv[1], encoding='utf8') if l.strip()]
with ThreadPoolExecutor(int(sys.argv[2]) if len(sys.argv) > 2 else 3) as ex:
    for out, status in ex.map(run, jobs): print(out, '->', status, flush=True)
