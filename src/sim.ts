// Pure, deterministic game simulation. No DOM here: the browser game and the
// level solver (tools/solve.ts) both run this exact code.

export const TILE = 16;
// logical view in world pixels; the canvas renders it at SS x for crisp large pixels
export const VW = 320;
export const VH = 180;
export const SS = 4;

export const T = {
  Empty: 0, Solid: 1, OneWay: 2, SpikeU: 3, SpikeD: 4,
  ChanA: 5, ChanB: 6, Crumble: 7, Gate: 8,
} as const;

export interface Input {
  left: boolean; right: boolean; up: boolean; down: boolean;
  jump: boolean; dash: boolean;
}
export const NO_INPUT: Input = { left: false, right: false, up: false, down: false, jump: false, dash: false };

export type EntKind =
  | 'spark' | 'key' | 'exit' | 'check' | 'spring' | 'refill'
  | 'droneH' | 'droneV' | 'seeker' | 'node' | 'moverH' | 'moverV'
  | 'laser' | 'trigger';

export interface EntDef { kind: EntKind; x: number; y: number; a?: number; b?: number; }

export interface Level {
  id: number;
  w: number; h: number;
  tiles: Uint8Array;
  gateReq: Uint8Array;
  spawn: { x: number; y: number };
  ents: EntDef[];
  keyCount: number;
  chaseStart: number; // px x that arms the wall, -1 if none
  chaseEnd: number;
}

export interface Player {
  x: number; y: number; vx: number; vy: number;
  w: number; h: number;
  onGround: boolean; coyote: number; jumpBuf: number; dashBuf: number;
  prevJump: boolean; prevDash: boolean;
  airJump: boolean; // one extra jump in mid-air, restored by the ground, a wall jump or a spring
  canDash: boolean; dashT: number; dashDX: number; dashDY: number; dashCool: number;
  dashKill: number; // frames during/after a dash in which touching an enemy breaks it
  wallDir: number; wallLock: number; facing: number;
  ride: number; dropT: number;
  dead: boolean; deadT: number;
  // presentation-only
  sx: number; sy: number; runT: number; landT: number;
}

export interface Ent {
  def: EntDef; kind: EntKind;
  x: number; y: number; vx: number; vy: number;
  alive: boolean; t: number; // generic timer
}

export interface GameEvent { t: string; x: number; y: number; n?: number; }

export interface World {
  lvl: Level;
  frame: number;
  p: Player;
  ents: Ent[];
  movers: Ent[];
  crumble: Int16Array;
  keys: number; sparks: number; sparkTotal: number; nodes: number; nodeTotal: number;
  deaths: number;
  ai: number; aiRate: number; frozen: boolean;
  check: { x: number; y: number };
  wallX: number; wallOn: boolean;
  done: boolean; overwritten: boolean;
  events: GameEvent[];
  solver: boolean;
  openGates: number; // solver override: gates requiring <= this are open (-1 = use keys)
}

// --- tuning (pixels, frames at 60 Hz) -------------------------------------
export const RUN = 1.85;
const ACC_G = 0.26, ACC_A = 0.17;
const GRAV = 0.25, FALL_MAX = 4.4;
const JUMP_V = -5.15;
const AIR_JUMP_V = -4.55;
const DASH_V = 4.6, DASH_T = 9;
const WALL_SLIDE = 1.0;
export const CYCLE = 240;         // every timed thing loops inside this many frames
const SPRING_V = -7.2;
export const WALL_SPEED = 0.9;   // chase wall px/frame
const CRUMBLE_DELAY = 40, CRUMBLE_BACK = 200;
const REFILL_BACK = 150;

export function chanAOn(frame: number): boolean { return ((frame / 120) | 0) % 2 === 0; }
export function chanSwitchIn(frame: number): number { return 120 - (frame % 120); }

export function moverPos(e: Ent, frame: number): { x: number; y: number } {
  const ph = (e.def.a ?? 0) * Math.PI;
  const s = Math.sin((frame / CYCLE) * Math.PI * 2 + ph);
  const amp = e.def.b ?? 40;
  if (e.kind === 'moverH' || e.kind === 'droneH') return { x: e.def.x + s * amp, y: e.def.y };
  return { x: e.def.x, y: e.def.y + s * amp };
}
export const MOVER_W = 48, MOVER_H = 6;

/** 0 = off, 1 = warming up (harmless), 2 = firing */
export function laserState(e: Ent, frame: number): number {
  const f = (frame + (e.def.a ?? 0)) % 120;
  if (f < 50) return 2;
  if (f >= 95) return 1;
  return 0;
}

export function newPlayer(x: number, y: number): Player {
  return {
    x, y, vx: 0, vy: 0, w: 10, h: 14,
    onGround: false, coyote: 0, jumpBuf: 0, dashBuf: 0, prevJump: false, prevDash: false,
    airJump: true, canDash: true, dashT: 0, dashDX: 0, dashDY: 0, dashCool: 0, dashKill: 0,
    wallDir: 0, wallLock: 0, facing: 1, ride: -1, dropT: 0,
    dead: false, deadT: 0, sx: 1, sy: 1, runT: 0, landT: 0,
  };
}

export function clonePlayer(p: Player): Player { return { ...p }; }

export function newWorld(lvl: Level, solver = false): World {
  const ents: Ent[] = lvl.ents.map(def => ({ def, kind: def.kind, x: def.x, y: def.y, vx: 0, vy: 0, alive: true, t: 0 }));
  const w: World = {
    lvl, frame: 0, p: newPlayer(lvl.spawn.x, lvl.spawn.y), ents,
    movers: ents.filter(e => e.kind === 'moverH' || e.kind === 'moverV'),
    crumble: new Int16Array(lvl.w * lvl.h),
    keys: 0, sparks: 0, sparkTotal: ents.filter(e => e.kind === 'spark').length,
    nodes: 0, nodeTotal: ents.filter(e => e.kind === 'node').length,
    deaths: 0, ai: 15, aiRate: 85 / (60 * 600), frozen: false,
    check: { x: lvl.spawn.x, y: lvl.spawn.y },
    wallX: -9999, wallOn: false, done: false, overwritten: false,
    events: [], solver, openGates: -1,
  };
  return w;
}

function ev(w: World, t: string, x: number, y: number, n?: number) {
  if (!w.solver) w.events.push({ t, x, y, n });
}

export function tileAt(w: World, tx: number, ty: number): number {
  const L = w.lvl;
  if (tx < 0 || tx >= L.w) return T.Solid;
  if (ty < 0 || ty >= L.h) return T.Empty;
  return L.tiles[ty * L.w + tx];
}

export function isSolid(w: World, tx: number, ty: number): boolean {
  const L = w.lvl;
  if (tx < 0 || tx >= L.w) return true;
  if (ty < 0 || ty >= L.h) return false;
  const i = ty * L.w + tx;
  switch (L.tiles[i]) {
    case T.Solid: return true;
    case T.ChanA: return chanAOn(w.frame);
    case T.ChanB: return !chanAOn(w.frame);
    case T.Crumble: return w.crumble[i] >= 0;
    case T.Gate: return (w.openGates >= 0 ? w.openGates : w.keys) < L.gateReq[i];
    default: return false;
  }
}

function boxSolid(w: World, x: number, y: number, bw: number, bh: number): boolean {
  const x0 = Math.floor(x / TILE), x1 = Math.floor((x + bw - 0.001) / TILE);
  const y0 = Math.floor(y / TILE), y1 = Math.floor((y + bh - 0.001) / TILE);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (isSolid(w, tx, ty)) return true;
  return false;
}

function moveX(w: World, p: Player, dx: number): boolean {
  if (dx === 0) return false;
  const nx = p.x + dx;
  if (!boxSolid(w, nx, p.y, p.w, p.h)) { p.x = nx; return false; }
  if (dx > 0) {
    const tx = Math.floor((nx + p.w - 0.001) / TILE);
    p.x = Math.min(nx, tx * TILE - p.w);
    if (boxSolid(w, p.x, p.y, p.w, p.h)) p.x = Math.floor(p.x); // safety
  } else {
    const tx = Math.floor(nx / TILE);
    p.x = Math.max(nx, (tx + 1) * TILE);
  }
  return true;
}

/** returns 1 landed, -1 bumped head, 0 free */
function moveY(w: World, p: Player, dy: number): number {
  const prevBottom = p.y + p.h;
  let ny = p.y + dy;
  if (dy < 0) {
    if (!boxSolid(w, p.x, ny, p.w, p.h)) { p.y = ny; return 0; }
    // corner correction: slide around a ceiling corner
    for (let n = 1; n <= 4; n++) {
      for (const s of [1, -1]) {
        if (!boxSolid(w, p.x + s * n, ny, p.w, p.h)) { p.x += s * n; p.y = ny; return 0; }
      }
    }
    const ty = Math.floor(ny / TILE);
    p.y = (ty + 1) * TILE;
    return -1;
  }
  // moving down (or resting)
  let landed = 0;
  if (boxSolid(w, p.x, ny, p.w, p.h)) {
    const ty = Math.floor((ny + p.h - 0.001) / TILE);
    ny = ty * TILE - p.h;
    landed = 1;
  }
  // one-way tiles
  if (p.dropT === 0) {
    const ty = Math.floor((ny + p.h - 0.001) / TILE);
    const x0 = Math.floor(p.x / TILE), x1 = Math.floor((p.x + p.w - 0.001) / TILE);
    for (let tx = x0; tx <= x1; tx++) {
      if (tileAt(w, tx, ty) === T.OneWay && prevBottom <= ty * TILE + 0.01 && ny + p.h >= ty * TILE) {
        ny = ty * TILE - p.h; landed = 1;
      }
    }
    // movers act as one-way platforms
    for (let i = 0; i < w.movers.length; i++) {
      const m = w.movers[i];
      const mp = moverPos(m, w.frame);
      if (p.x + p.w > mp.x && p.x < mp.x + MOVER_W && prevBottom <= mp.y + 2.5 && ny + p.h >= mp.y) {
        ny = mp.y - p.h; landed = 1; p.ride = i;
      }
    }
  }
  p.y = ny;
  return landed;
}

function overlap(p: Player, x: number, y: number, bw: number, bh: number): boolean {
  return p.x < x + bw && p.x + p.w > x && p.y < y + bh && p.y + p.h > y;
}

function kill(w: World, p: Player) {
  if (p.dead) return;
  p.dead = true; p.deadT = 34; p.vx = 0; p.vy = 0; p.dashT = 0;
  ev(w, 'die', p.x + p.w / 2, p.y + p.h / 2);
}

export function respawn(w: World) {
  const keepFacing = 1;
  w.p = newPlayer(w.check.x, w.check.y);
  w.p.facing = keepFacing;
  w.deaths++;
  w.ai = Math.min(100, w.ai + 1);
  w.crumble.fill(0);
  for (const e of w.ents) {
    if (e.kind === 'droneH' || e.kind === 'droneV' || e.kind === 'seeker' || e.kind === 'refill') {
      e.alive = true; e.t = 0; e.x = e.def.x; e.y = e.def.y; e.vx = 0; e.vy = 0;
    }
  }
  if (w.lvl.chaseStart >= 0 && w.check.x > w.lvl.chaseStart && w.check.x < w.lvl.chaseEnd) {
    w.wallOn = true; w.wallX = w.check.x - 150;
  } else { w.wallOn = false; w.wallX = -9999; }
  ev(w, 'respawn', w.p.x + 5, w.p.y + 7);
}

export function step(w: World, inp: Input) {
  const p = w.p;
  const L = w.lvl;

  if (p.dead) {
    p.deadT--;
    if (p.deadT <= 0) respawn(w);
    if (!w.solver) w.frame++;
    return;
  }
  if (w.done) { w.frame++; return; }

  // --- movers carry the player before anything else
  const framePrev = w.frame;
  w.frame++;
  if (p.ride >= 0) {
    const m = w.movers[p.ride];
    const a = moverPos(m, framePrev), b = moverPos(m, w.frame);
    moveX(w, p, b.x - a.x);
    p.y = b.y - p.h;
  }
  p.ride = -1;

  // --- channel blocks that just switched on: push the player out or crush
  if (w.frame % 120 === 0 && boxSolid(w, p.x, p.y, p.w, p.h)) {
    let freed = false;
    for (let n = 1; n <= 16 && !freed; n++) {
      if (!boxSolid(w, p.x, p.y - n, p.w, p.h)) { p.y -= n; freed = true; }
      else if (!boxSolid(w, p.x - n, p.y, p.w, p.h)) { p.x -= n; freed = true; }
      else if (!boxSolid(w, p.x + n, p.y, p.w, p.h)) { p.x += n; freed = true; }
    }
    if (!freed) { kill(w, p); return; }
  }

  // --- input edges and buffers
  if (inp.jump && !p.prevJump) p.jumpBuf = 8; else if (p.jumpBuf > 0) p.jumpBuf--;
  if (inp.dash && !p.prevDash) p.dashBuf = 5; else if (p.dashBuf > 0) p.dashBuf--;
  p.prevJump = inp.jump; p.prevDash = inp.dash;
  if (p.dashCool > 0) p.dashCool--;
  if (p.dashKill > 0) p.dashKill--;
  if (p.wallLock > 0) p.wallLock--;
  if (p.dropT > 0) p.dropT--;
  if (p.landT > 0) p.landT--;

  let dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);

  // --- start dash
  if (p.dashBuf > 0 && p.canDash && p.dashCool === 0 && p.dashT === 0) {
    let dx = dir, dy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
    if (dx === 0 && dy === 0) dx = p.facing;
    const len = Math.hypot(dx, dy);
    p.dashDX = dx / len; p.dashDY = dy / len;
    p.dashT = DASH_T; p.dashBuf = 0; p.canDash = false; p.dashCool = 14; p.dashKill = DASH_T + 6;
    if (dx !== 0) p.facing = dx;
    p.wallLock = 0;
    ev(w, 'dash', p.x + 5, p.y + 7);
  }

  if (p.dashT > 0) {
    p.vx = p.dashDX * DASH_V; p.vy = p.dashDY * DASH_V;
    p.dashT--;
    if (p.dashT === 0) {
      p.vx = p.dashDX * RUN * 1.25;
      p.vy = p.dashDY < 0 ? p.dashDY * 2.2 : p.dashDY * 1.5;
    }
  } else {
    // horizontal
    if (p.wallLock > 0) dir = 0;
    const acc = p.onGround ? ACC_G : ACC_A;
    const target = dir * RUN;
    if (p.wallLock === 0) {
      if (Math.abs(p.vx) > RUN && Math.sign(p.vx) === dir) {
        p.vx -= Math.sign(p.vx) * 0.06; // bleed off extra dash speed slowly
      } else if (p.vx < target) p.vx = Math.min(target, p.vx + acc);
      else if (p.vx > target) p.vx = Math.max(target, p.vx - acc);
    }
    if (dir !== 0) p.facing = dir;

    // gravity with variable jump height and a little apex hang
    let g = GRAV;
    if (p.vy < 0 && !inp.jump) g = GRAV * 2.4;
    else if (Math.abs(p.vy) < 0.7 && inp.jump) g = GRAV * 0.55;
    p.vy = Math.min(FALL_MAX, p.vy + g);
    if (p.wallDir !== 0 && dir === p.wallDir && p.vy > WALL_SLIDE) p.vy = WALL_SLIDE;

    // jump / wall jump / drop through
    if (p.jumpBuf > 0) {
      if (p.onGround && inp.down && onOneWay(w, p)) {
        p.dropT = 10; p.jumpBuf = 0; p.onGround = false; p.coyote = 0;
      } else if (p.onGround || p.coyote > 0) {
        p.vy = JUMP_V; p.jumpBuf = 0; p.coyote = 0; p.onGround = false;
        p.sx = 0.7; p.sy = 1.3;
        ev(w, 'jump', p.x + 5, p.y + p.h);
      } else if (p.wallDir !== 0) {
        p.vy = -4.9; p.vx = -p.wallDir * 2.5; p.wallLock = 8; p.facing = -p.wallDir; p.jumpBuf = 0;
        p.sx = 0.7; p.sy = 1.3; p.airJump = true;
        ev(w, 'walljump', p.wallDir > 0 ? p.x + p.w : p.x, p.y + 7);
      } else if (p.airJump) {
        // double jump: a slightly smaller hop that also lets you reverse direction in the air
        p.vy = AIR_JUMP_V; p.airJump = false; p.jumpBuf = 0;
        if (dir !== 0 && Math.sign(p.vx) !== dir) p.vx = dir * RUN * 0.6;
        p.sx = 0.75; p.sy = 1.25;
        ev(w, 'djump', p.x + 5, p.y + p.h);
      }
    }
  }

  // --- move
  const wasGround = p.onGround;
  const preVy = p.vy;
  if (moveX(w, p, p.vx)) { if (p.dashT === 0) p.vx = 0; }
  const res = moveY(w, p, p.vy);
  if (res === -1) p.vy = 0;
  if (res === 1) {
    p.vy = 0; p.onGround = true;
  } else p.onGround = false;

  if (p.onGround) {
    if (p.dashT === 0) p.canDash = true;
    p.airJump = true;
    p.coyote = 9;
    if (!wasGround && preVy > 1.5) { p.sx = 1.3; p.sy = 0.7; p.landT = 8; ev(w, 'land', p.x + 5, p.y + p.h, preVy); }
  } else if (p.coyote > 0) p.coyote--;

  // wall contact
  p.wallDir = 0;
  if (!p.onGround) {
    if (boxSolid(w, p.x + p.w + 0.5, p.y + 2, 1, p.h - 5)) p.wallDir = 1;
    else if (boxSolid(w, p.x - 1.5, p.y + 2, 1, p.h - 5)) p.wallDir = -1;
  }

  // presentation springs
  p.sx += (1 - p.sx) * 0.2; p.sy += (1 - p.sy) * 0.2;
  if (p.onGround && Math.abs(p.vx) > 0.3) p.runT += Math.abs(p.vx) * 0.11; else if (p.onGround) p.runT = 0;

  // --- crumble tiles under the feet
  if (!w.solver) {
    if (p.onGround) {
      const ty = Math.floor((p.y + p.h + 1) / TILE);
      const x0 = Math.floor(p.x / TILE), x1 = Math.floor((p.x + p.w - 0.001) / TILE);
      for (let tx = x0; tx <= x1; tx++) {
        if (tx < 0 || tx >= L.w || ty < 0 || ty >= L.h) continue;
        const i = ty * L.w + tx;
        if (L.tiles[i] === T.Crumble && w.crumble[i] === 0) { w.crumble[i] = 1; ev(w, 'crack', tx * TILE + 8, ty * TILE); }
      }
    }
    for (let i = 0; i < w.crumble.length; i++) {
      const c = w.crumble[i];
      if (c > 0) {
        if (c >= CRUMBLE_DELAY) { w.crumble[i] = -CRUMBLE_BACK; ev(w, 'crumble', (i % L.w) * TILE + 8, ((i / L.w) | 0) * TILE + 8); }
        else w.crumble[i] = c + 1;
      } else if (c < 0) {
        if (c === -1) {
          const tx = i % L.w, ty = (i / L.w) | 0;
          if (overlap(p, tx * TILE, ty * TILE, TILE, TILE)) continue; // wait for the player to leave
        }
        w.crumble[i] = c + 1;
      }
    }
  }

  // --- hazards: spikes
  {
    const x0 = Math.floor(p.x / TILE), x1 = Math.floor((p.x + p.w - 0.001) / TILE);
    const y0 = Math.floor(p.y / TILE), y1 = Math.floor((p.y + p.h - 0.001) / TILE);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const t = tileAt(w, tx, ty);
      if (t === T.SpikeU && p.vy >= 0 && overlap(p, tx * TILE + 4, ty * TILE + 10, 8, 6)) { kill(w, p); return; }
      if (t === T.SpikeD && overlap(p, tx * TILE + 4, ty * TILE, 8, 6)) { kill(w, p); return; }
    }
  }
  if (p.y > L.h * TILE + 24) { kill(w, p); return; }

  // --- entities
  const pcx = p.x + p.w / 2, pcy = p.y + p.h / 2;
  for (const e of w.ents) {
    switch (e.kind) {
      case 'spark':
        if (e.alive && overlap(p, e.x - 6, e.y - 6, 12, 12)) {
          e.alive = false;
          if (!w.solver) { w.sparks++; w.ai = Math.max(0, w.ai - 3); ev(w, 'spark', e.x, e.y); }
        }
        break;
      case 'key':
        if (e.alive && overlap(p, e.x - 8, e.y - 8, 16, 16)) {
          e.alive = false;
          if (!w.solver) { w.keys++; w.ai = Math.max(0, w.ai - 8); ev(w, 'key', e.x, e.y, w.keys); }
          else ev(w, 'key', e.x, e.y);
        }
        break;
      case 'check':
        if (e.alive && overlap(p, e.x - 8, e.y - 24, 16, 24)) {
          e.alive = false;
          if (!w.solver) { w.check = { x: e.x - 5, y: e.y - p.h }; ev(w, 'check', e.x, e.y - 12); }
        }
        break;
      case 'exit':
        if (!w.solver && overlap(p, e.x - 10, e.y - 28, 20, 28)) {
          if (w.keys >= L.keyCount && w.nodes >= w.nodeTotal) { w.done = true; ev(w, 'exit', e.x, e.y - 14); }
        }
        break;
      case 'spring':
        if (e.t > 0) e.t--;
        if (p.vy >= 0 && overlap(p, e.x - 7, e.y - 7, 14, 7)) {
          p.vy = SPRING_V; p.onGround = false; p.coyote = 0; p.canDash = true; p.airJump = true; p.dashT = 0; p.jumpBuf = 0;
          e.t = 14; p.sx = 0.6; p.sy = 1.4;
          ev(w, 'spring', e.x, e.y);
        }
        break;
      case 'refill':
        if (!e.alive) { if (!w.solver && --e.t <= 0) { e.alive = true; ev(w, 'refillBack', e.x, e.y); } break; }
        if (!p.canDash && p.dashT === 0 && overlap(p, e.x - 7, e.y - 7, 14, 14)) {
          p.canDash = true;
          if (!w.solver) { e.alive = false; e.t = REFILL_BACK; }
          ev(w, 'refill', e.x, e.y);
        }
        break;
      case 'droneH': case 'droneV': case 'seeker': case 'node': {
        if (w.solver) {
          // conservative model for the level checker: drones never die, and touching one
          // without a dash is fatal. Seekers and nodes are left to the real game.
          if (e.kind !== 'droneH' && e.kind !== 'droneV') break;
          const mp = moverPos(e, w.frame);
          if (overlap(p, mp.x - 7, mp.y - 7, 14, 14)) {
            // dashing through is safe but earns nothing here, and stomping is not allowed: a real drone
            // breaks after one hit, so a route must not lean on hitting the same one twice
            if (p.dashKill === 0) { kill(w, p); return; }
          }
          break;
        }
        if (!e.alive) break;
        if (e.kind === 'droneH' || e.kind === 'droneV') { const mp = moverPos(e, w.frame); e.x = mp.x; e.y = mp.y; }
        else if (e.kind === 'seeker') {
          const dx = pcx - e.x, dy = pcy - e.y, d = Math.hypot(dx, dy);
          if (e.t === 0 && d < 130) { e.t = 1; ev(w, 'alert', e.x, e.y); }
          if (e.t > 0 && d > 1) {
            e.vx += (dx / d) * 0.035; e.vy += (dy / d) * 0.035;
            const s = Math.hypot(e.vx, e.vy), mx = 1.0;
            if (s > mx) { e.vx *= mx / s; e.vy *= mx / s; }
            e.x += e.vx; e.y += e.vy;
          }
        }
        const r = e.kind === 'node' ? 10 : 6;
        if (overlap(p, e.x - r, e.y - r, r * 2, r * 2)) {
          if (p.dashKill > 0) {
            e.alive = false; p.canDash = true; p.dashCool = 0;
            if (e.kind === 'node') { w.nodes++; w.ai = Math.max(0, w.ai - 10); ev(w, 'node', e.x, e.y, w.nodes); }
            else ev(w, 'kill', e.x, e.y);
          } else if (e.kind !== 'node' && e.kind !== 'seeker' && p.vy > 0.5 && p.y + p.h < e.y + 3) {
            e.alive = false; p.vy = -4.6; p.canDash = true;
            ev(w, 'stomp', e.x, e.y);
          } else if (e.kind !== 'node') { kill(w, p); return; }
        }
        break;
      }
      case 'laser': {
        if (laserState(e, w.frame) === 2 && overlap(p, e.x - 2, e.y, 4, e.def.b ?? 0)) { kill(w, p); return; }
        break;
      }
      case 'trigger':
        if (!w.solver && e.alive && pcx > e.x) { e.alive = false; ev(w, 'msg', e.x, e.y, e.def.a); }
        break;
    }
  }

  // --- the Merge (chase wall)
  if (!w.solver && L.chaseStart >= 0) {
    if (!w.wallOn && pcx > L.chaseStart && pcx < L.chaseEnd) { w.wallOn = true; w.wallX = L.chaseStart - 170; ev(w, 'wallStart', pcx, pcy); }
    if (w.wallOn) {
      if (w.wallX < L.chaseEnd - 40) w.wallX += WALL_SPEED;
      if (pcx < w.wallX) { kill(w, p); return; }
    }
  }

  // --- MUSE override meter
  if (!w.solver && !w.frozen) {
    w.ai += w.aiRate;
    if (w.ai >= 100) { w.ai = 100; w.overwritten = true; ev(w, 'overwritten', pcx, pcy); }
  }
}

function onOneWay(w: World, p: Player): boolean {
  const ty = Math.floor((p.y + p.h + 1) / TILE);
  const x0 = Math.floor(p.x / TILE), x1 = Math.floor((p.x + p.w - 0.001) / TILE);
  for (let tx = x0; tx <= x1; tx++) if (isSolid(w, tx, ty)) return false;
  return true;
}
