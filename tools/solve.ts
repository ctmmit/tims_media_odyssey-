// Level checker: plays every zone with the real physics and searches for an
// input sequence that collects every key and reaches the exit.
//   npx tsx tools/solve.ts [zoneIndex] [--map]
import { writeFileSync, mkdirSync } from 'node:fs';
import { ZONES } from '../src/levels';
import { Input, Level, Player, T, TILE, WALL_SPEED, clonePlayer, newWorld, step } from '../src/sim';

const HOLD = +(process.env.HOLD ?? 5); // frames per decision
interface Act { dir: number; jump: number; dash: boolean; dy: number; }
const ACTS: Act[] = [];
for (const dir of [1, 0, -1]) for (const jump of [0, 1, 2]) ACTS.push({ dir, jump, dash: false, dy: 0 });
for (const [dir, dy] of [[1, 0], [-1, 0], [0, -1], [1, -1], [-1, -1]]) ACTS.push({ dir, jump: 0, dash: true, dy });

function inputFor(a: Act, i: number): Input {
  return {
    left: a.dir < 0, right: a.dir > 0, up: a.dy < 0, down: false,
    jump: a.jump === 1 || (a.jump === 2 && i > 0),
    dash: a.dash && i < 3,
  };
}

function printMap(L: Level) {
  const ch = ' #=^vABcG';
  const rows: string[][] = [];
  for (let y = 0; y < L.h; y++) { rows.push([]); for (let x = 0; x < L.w; x++) rows[y].push(ch[L.tiles[y * L.w + x]]); }
  const sym: Record<string, string> = { spark: 'o', key: 'K', exit: 'E', check: 'C', spring: 'S', refill: 'R', droneH: 'D', droneV: 'd', seeker: 'X', node: 'N', moverH: 'H', moverV: 'V', laser: '!', trigger: 't' };
  for (const e of L.ents) { const x = Math.floor(e.x / TILE), y = Math.min(L.h - 1, Math.floor((e.y - 1) / TILE)); if (rows[y]) rows[y][x] = sym[e.kind]; }
  let ruler = ''; for (let x = 0; x < L.w; x++) ruler += x % 10 === 0 ? String((x / 10) % 10 | 0) : (x % 5 === 0 ? '+' : '.');
  console.log('   ' + ruler);
  rows.forEach((r, y) => console.log(String(y).padStart(2) + ' ' + r.join('')));
}

function solve(L: Level, verbose: boolean) {
  const w = newWorld(L, true);
  const timed = L.ents.some(e => ['moverH', 'moverV', 'laser'].includes(e.kind)) || L.tiles.some(t => t === T.ChanA || t === T.ChanB);
  const targets = L.ents.filter(e => e.kind === 'key' || e.kind === 'check' || e.kind === 'exit' || e.kind === 'spark' || e.kind === 'node');
  const got = new Set<number>();
  let keys = 0;
  let cur: Player = clonePlayer(w.p), curFrame = 0;
  const replay: number[] = []; // action index per decision
  const order: string[] = [];
  let ok = true;

  const hit = (p: Player, e: { x: number; y: number; kind: string }) => {
    const tall = e.kind === 'check' || e.kind === 'exit';
    const x0 = e.x - 8, y0 = tall ? e.y - 24 : e.y - 8, hh = tall ? 24 : 16;
    return p.x < x0 + 16 && p.x + p.w > x0 && p.y < y0 + hh && p.y + p.h > y0;
  };

  for (let stage = 0; stage < 200; stage++) {
    const need = targets.map((e, i) => ({ e, i })).filter(t => !got.has(t.i) && t.e.kind !== 'spark');
    const mustLeft = need.filter(t => t.e.kind !== 'exit');
    const goals = mustLeft.length ? mustLeft : need; // exit only when everything else is done
    if (!goals.length) break;
    w.openGates = keys;

    // BFS
    const ps: Player[] = [cur]; const fr: number[] = [curFrame]; const par: number[] = [-1]; const act: number[] = [-1];
    const seen = new Set<number>();
    let found = -1, foundT = -1, far = cur.x;
    const key = (p: Player, f: number) => {
      const xq = Math.floor(p.x / 6), yq = Math.floor((p.y + 64) / 5);
      const vx = p.vx > 0.6 ? 2 : p.vx < -0.6 ? 0 : 1;
      const vy = p.vy < -3 ? 0 : p.vy < -1 ? 1 : p.vy < 1 ? 2 : p.vy < 3 ? 3 : 4;
      const ph = timed ? Math.floor((f % 240) / 30) : 0;
      let k = xq; k = k * 256 + (yq & 255); k = k * 3 + vx; k = k * 5 + vy; k = k * 8 + ph;
      k = k * 2 + (p.canDash ? 1 : 0); k = k * 2 + (p.dashT > 0 ? 1 : 0); k = k * 2 + (p.prevJump ? 1 : 0);
      k = k * 2 + (p.wallLock > 0 ? 1 : 0); k = k * 2 + (p.airJump ? 1 : 0);
      return k;
    };
    seen.add(key(cur, curFrame));
    for (let head = 0; head < ps.length && found < 0; head++) {
      if (ps.length > 6_000_000) break;
      for (let ai = 0; ai < ACTS.length && found < 0; ai++) {
        const a = ACTS[ai];
        const base = ps[head];
        if (a.dash && !base.canDash) continue;
        w.p = clonePlayer(base); w.frame = fr[head];
        let dead = false;
        const touched: number[] = [];
        for (let i = 0; i < HOLD; i++) {
          step(w, inputFor(a, i));
          if (w.p.dead) { dead = true; break; }
          for (const t of targets.entries()) {
            if (got.has(t[0])) continue;
            if (hit(w.p, t[1])) touched.push(t[0]);
          }
        }
        // stay near the front: these zones run left to right, so states far behind the best one are dead weight
        if (dead || w.p.x < cur.x - 230 || w.p.x < far - 420) continue;
        for (const ti of touched) if (targets[ti].kind === 'spark') got.add(ti);
        const g = goals.find(t => touched.includes(t.i));
        const k = key(w.p, w.frame);
        if (!g && seen.has(k)) continue;
        seen.add(k);
        ps.push(w.p); fr.push(w.frame); par.push(head); act.push(ai);
        if (w.p.x > far) far = w.p.x;
        if (g) { found = ps.length - 1; foundT = g.i; }
      }
    }
    if (found < 0) {
      ok = false;
      console.log(`  ✗ STUCK after [${order.join(' → ')}], keys=${keys}. Furthest x reached: tile ${(far / TILE).toFixed(1)}; from tile ${(cur.x / TILE).toFixed(1)},${(cur.y / TILE).toFixed(1)}; explored ${ps.length}`);
      console.log(`    still needed: ${goals.map(t => `${t.e.kind}@${Math.floor(t.e.x / TILE)},${Math.floor(t.e.y / TILE)}`).join(' ')}`);
      break;
    }
    const seq: number[] = [];
    for (let n = found; par[n] >= 0; n = par[n]) seq.push(act[n]);
    seq.reverse(); replay.push(...seq);
    const e = targets[foundT]; got.add(foundT);
    if (e.kind === 'key') keys++;
    const secs = ((fr[found] - curFrame) / 60).toFixed(1);
    order.push(`${e.kind}@${Math.floor(e.x / TILE)}`);
    if (verbose) console.log(`  ✓ ${e.kind} at tile ${Math.floor(e.x / TILE)},${Math.floor(e.y / TILE)}  +${secs}s  (${ps.length} states)`);
    cur = ps[found]; curFrame = fr[found];
    if (e.kind === 'exit') break;
  }
  const sparks = targets.map((e, i) => ({ e, i })).filter(t => t.e.kind === 'spark');
  const missed = sparks.filter(t => !got.has(t.i));
  console.log(`  ${ok ? 'SOLVED' : 'FAILED'} zone ${L.id + 1}: ${(curFrame / 60).toFixed(1)}s optimal, keys ${keys}/${L.keyCount}, sparks seen ${sparks.length - missed.length}/${sparks.length}`);
  if (missed.length) console.log(`    sparks not touched by the search: ${missed.map(t => `${Math.floor(t.e.x / TILE)},${Math.floor(t.e.y / TILE)}`).join(' ')}`);

  // chase timing: replay and compare against the wall
  if (ok && L.chaseStart >= 0) {
    const w2 = newWorld(L, true); w2.openGates = 99; let t0 = -1, slack = 1e9;
    for (const ai of replay) for (let i = 0; i < HOLD; i++) {
      step(w2, inputFor(ACTS[ai], i));
      const cx = w2.p.x + 5;
      if (t0 < 0 && cx > L.chaseStart) t0 = w2.frame;
      if (t0 >= 0 && cx < L.chaseEnd) { const wallX = Math.min(L.chaseEnd - 40, L.chaseStart - 170 + (w2.frame - t0) * WALL_SPEED); slack = Math.min(slack, cx - wallX); }
    }
    console.log(`    chase: minimum lead over the wall on the optimal line = ${slack.toFixed(0)}px`);
  }
  // play the found route under the real rules (enemies, crumbling tiles, the Merge) and report
  if (ok) {
    const w3 = newWorld(L, false); w3.frozen = true; let died = '';
    outer: for (const ai of replay) for (let i = 0; i < HOLD; i++) {
      step(w3, inputFor(ACTS[ai], i));
      if (w3.p.dead) { died = `died at tile ${(w3.p.x / TILE).toFixed(1)},${(w3.p.y / TILE).toFixed(1)} after ${(w3.frame / 60).toFixed(1)}s`; break outer; }
      if (w3.done) break outer;
    }
    console.log(`    real-rules replay: ${w3.done ? 'REACHED EXIT' : died || 'did not finish'} (keys ${w3.keys}, nodes ${w3.nodes}/${w3.nodeTotal}, sparks ${w3.sparks})`);
  }
  if (ok && HOLD === 5) {
    mkdirSync(new URL('./replays/', import.meta.url), { recursive: true });
    writeFileSync(new URL(`./replays/zone${L.id + 1}.json`, import.meta.url), JSON.stringify({ hold: HOLD, acts: ACTS, seq: replay }));
  }
  return ok;
}

const args = process.argv.slice(2);
const only = args.find(a => /^\d+$/.test(a));
let all = true;
ZONES.forEach((L, i) => {
  if (only !== undefined && +only !== i + 1) return;
  console.log(`Zone ${i + 1}: ${L.w}x${L.h} tiles, ${L.ents.length} entities`);
  if (args.includes('--map')) printMap(L);
  const t = Date.now();
  if (!solve(L, true)) all = false;
  console.log(`  (${((Date.now() - t) / 1000).toFixed(1)}s)`);
});
process.exit(all ? 0 : 1);
