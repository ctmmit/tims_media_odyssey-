# Tim's Media Odyssey: MUSE Override Crisis

A ground-up remake of the original single-file game (kept in `legacy/`). Same story — Tim the beaver enters
MediaVault to stop MUSE from overwriting 127 years of human media with its own "perfect" versions — rebuilt as a
precision platformer with three distinct eras, a finale, hand-coded pixel art and a synthesized soundtrack.

## Play

- `npm install`, then `npm run dev` and open http://localhost:5173
- `npm run build` writes one self-contained file, `dist/index.html` (about 3.7 MB with the art embedded, no external requests). Host it anywhere or just send the file.

| | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Move | ← → / A D | stick / d-pad | ◀ ▶ |
| Jump (hold for height, press again in mid-air to double jump, wall-jump off walls) | Space / Z / ↑ | A | JUMP |
| Dash (aim with a direction, breaks drones) | Shift / X | X / B / RB | DASH |
| Pause, retry from last take | Esc, R | Start | II |

The MUSE override meter rises over time and with every lost take; Creative Sparks push it back. If a zone reaches
100% it is overwritten and restarts. The pause menu has an assist that freezes the meter, and a reduced-flash option.

## How it is built

- `src/sim.ts` — deterministic 60 Hz simulation (movement, hazards, enemies, the Merge chase). No DOM.
- `src/levels.ts` — the three zones as ASCII chunks.
- `src/render.ts`, `src/scenes.ts` — a 320x180 world view rendered at 4x. Painted art in `src/assets` (parallax layers, Tim, props, key art) is used when present; every piece falls back to code-drawn art.
- `art/jobs/*.jsonl` are the image prompts, `tools/gen_codex.py` generates them through the Codex CLI's image tool into `art/raw`, and `tools/process_art.py` turns those into `src/assets`.
- `src/audio.ts` — WebAudio step sequencer and sound effects; there are no audio files.
- `src/main.ts`, `src/story.ts` — game flow, HUD, menus, and the original story text.
- `tools/solve.ts` — a level checker that runs the real physics and searches for an input sequence that collects
  every key and reaches the exit, then replays that route under the full rules. `npm run solve` (a few minutes).

`?zone=2&go=1` on the URL jumps straight into a zone.
