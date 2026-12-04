// Replays the saved solver routes (tools/replays) under the full game rules.
import { readFileSync } from 'node:fs';
import { ZONES } from '../src/levels';
import { newWorld, step } from '../src/sim';
ZONES.forEach((L, z) => {
  const r = JSON.parse(readFileSync(new URL(`./replays/zone${z + 1}.json`, import.meta.url), 'utf8'));
  const w = newWorld(L, false); w.frozen = true; let out = 'did not finish';
  outer: for (const ai of r.seq) for (let i = 0; i < r.hold; i++) {
    const a = r.acts[ai];
    step(w, { left: a.dir < 0, right: a.dir > 0, up: a.dy < 0, down: false, jump: a.jump === 1 || (a.jump === 2 && i > 0), dash: a.dash && i < 3 });
    if (w.p.dead) { out = `died at tile ${(w.p.x / 16).toFixed(1)},${(w.p.y / 16).toFixed(1)} after ${(w.frame / 60).toFixed(1)}s`; break outer; }
    if (w.done) { out = `REACHED EXIT in ${(w.frame / 60).toFixed(1)}s`; break outer; }
  }
  console.log(`zone ${z + 1}: ${out} (keys ${w.keys}/3, nodes ${w.nodes}/${w.nodeTotal})`);
});
