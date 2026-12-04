import { IMG } from './assets';
import {
  Ent, GameEvent, MOVER_H, MOVER_W, SS, T, TILE, VH, VW, World,
  chanAOn, chanSwitchIn, isSolid, laserState, moverPos,
} from './sim';

type G = CanvasRenderingContext2D;

export interface Theme {
  bg0: string; bg1: string;
  tile: string; tileDark: string; tileLine: string; trim: string; trim2: string;
  spark: string; sparkHi: string; accent: string;
  dust: string;
}

export const THEMES: Theme[] = [
  { bg0: '#0d0709', bg1: '#2b1210', tile: '#6b3f26', tileDark: '#3a2015', tileLine: '#52301c', trim: '#e3b24a', trim2: '#8a5f1f', spark: '#ffd55a', sparkHi: '#fff6cf', accent: '#a3161d', dust: '#f5e3b3' },
  { bg0: '#33231a', bg1: '#5e3f27', tile: '#8a5730', tileDark: '#5a361c', tileLine: '#744624', trim: '#f08a2c', trim2: '#b85f14', spark: '#ffb347', sparkHi: '#fff0cf', accent: '#2fa89c', dust: '#ffe0b0' },
  { bg0: '#05060d', bg1: '#141033', tile: '#23265a', tileDark: '#11122b', tileLine: '#33387a', trim: '#c05cff', trim2: '#6d2fb3', spark: '#ff5d9e', sparkHi: '#ffe0ee', accent: '#ff7a3d', dust: '#b9a6ff' },
];

/** how far below each zone's mover art the walkable surface sits, in world px */
const MOVER_TOP = [27, 0, 0];
const MUSE = '#e9fbff', MUSE2 = '#62e6f5', MUSE3 = '#1b9fb8';

export function R(g: G, x: number, y: number, w: number, h: number, c: string) {
  g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h);
}
export function hash(x: number, y: number): number {
  let n = (x * 374761393 + y * 668265263) | 0;
  n = (n ^ (n >>> 13)) * 1274126177 | 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function mk(w: number, h: number): [HTMLCanvasElement, G] {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!; g.imageSmoothingEnabled = false;
  return [c, g];
}

/** Draw a generated sprite cell (32 world px square by default) centred on x,y. Returns false if it is not loaded. */
function spr(g: G, key: string, x: number, y: number, o: { size?: number; flip?: boolean; rot?: number; sx?: number; sy?: number; alpha?: number; bottom?: boolean } = {}): boolean {
  const im = IMG[key]; if (!im) return false;
  const sz = o.size ?? 32;
  g.save(); g.translate(Math.round(x), Math.round(y));
  if (o.rot) g.rotate(o.rot);
  g.scale((o.flip ? -1 : 1) * (o.sx ?? 1), o.sy ?? 1);
  if (o.alpha !== undefined) g.globalAlpha *= o.alpha;
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  // "bottom" sprites stand on y (their art sits 2 px above the cell's lower edge)
  g.drawImage(im, -sz / 2, o.bottom ? -sz + 2 : -sz / 2, sz, sz);
  g.restore();
  return true;
}

// ------------------------------------------------------------------ Tim ----
export interface TimPose {
  run: number; onGround: boolean; vy: number; vx: number; wall: number;
  dashing: boolean; lamp: boolean; t: number;
}
const BR = '#8f5b2c', BRD = '#5e3a1b', TAN = '#d2a26a', TAIL = '#4b2f1c', TAILH = '#6a4429';
const HAT = '#ffa51e', HATD = '#d97d0d', VEST = '#f2641a', VESTY = '#ffe14d';

/** Draws Tim (facing right) into a 24x24 cell, feet at y=22. */
export function drawTim(g: G, p: TimPose) {
  g.clearRect(0, 0, 24, 24);
  const running = p.onGround && Math.abs(p.vx) > 0.3;
  const ph = p.run;
  let bob = 0, headBob = 0, wag = Math.round(Math.sin(p.t * 0.08) * 1);
  let f1x = 8, f1y = 20, f2x = 13, f2y = 20, armY = 14, armX = 14;
  if (p.dashing) { bob = 1; wag = 0; f1x = 6; f2x = 9; f1y = f2y = 19; armX = 16; armY = 13; }
  else if (!p.onGround) {
    if (p.wall) { f1x = 12; f2x = 14; f1y = 18; f2y = 21; armX = 15; armY = 11; wag = 1; }
    else if (p.vy < 0) { f1x = 9; f2x = 13; f1y = f2y = 19; armY = 12; wag = 2; }
    else { f1x = 7; f2x = 14; f1y = 20; f2y = 20; armY = 10; wag = -2; }
  } else if (running) {
    const s = Math.sin(ph), c = Math.cos(ph);
    f1x = 10 + Math.round(3 * s); f1y = 20 - Math.max(0, Math.round(1.6 * c));
    f2x = 10 - Math.round(3 * s); f2y = 20 - Math.max(0, Math.round(-1.6 * c));
    bob = Math.abs(s) > 0.7 ? 1 : 0; armX = 14 + Math.round(1.5 * -s); wag = Math.round(c * 1.5);
  } else headBob = Math.sin(p.t * 0.05) > 0.6 ? 1 : 0;
  const y = bob;
  // tail
  R(g, 2, 15 + y + wag, 5, 4, TAIL); R(g, 1, 16 + y + wag, 1, 2, TAIL); R(g, 6, 16 + y, 2, 3, TAIL);
  R(g, 3, 16 + y + wag, 1, 1, TAILH); R(g, 5, 17 + y + wag, 1, 1, TAILH); R(g, 3, 18 + y + wag, 1, 1, TAILH);
  // far foot
  R(g, f2x, f2y, 4, 2, BRD);
  // body
  R(g, 8, 11 + y, 7, 9, BR); R(g, 7, 12 + y, 9, 7, BR);
  R(g, 12, 14 + y, 4, 5, TAN);
  R(g, 7, 12 + y, 5, 5, VEST); R(g, 8, 11 + y, 4, 1, VEST); R(g, 7, 14 + y, 5, 1, VESTY);
  // head
  const hy = y + headBob;
  R(g, 11, 4 + hy, 7, 8, BR); R(g, 10, 5 + hy, 9, 6, BR);
  R(g, 15, 8 + hy, 4, 3, TAN); R(g, 18, 7 + hy, 2, 2, '#2a1a10');
  R(g, 16, 11 + hy, 2, 2, '#ffffff'); R(g, 17, 11 + hy, 1, 2, '#e6e6e6');
  R(g, 14, 6 + hy, 2, 2, '#ffffff'); R(g, 15, 6 + hy, 1, 2, '#1a1010');
  R(g, 10, 6 + hy, 1, 2, BRD);
  // hard hat
  R(g, 11, 1 + hy, 6, 1, HAT); R(g, 10, 2 + hy, 8, 3, HAT); R(g, 9, 4 + hy, 11, 1, HATD);
  R(g, 11, 2 + hy, 2, 1, '#ffd27a');
  R(g, 17, 2 + hy, 2, 2, p.lamp ? '#7ff6ff' : '#5b5b66'); if (p.lamp) R(g, 18, 2 + hy, 1, 1, '#ffffff');
  // arm + near foot
  R(g, armX, armY + y, 3, 2, BRD);
  R(g, f1x, f1y, 4, 2, '#3d2412');
}

// ------------------------------------------------------------ particles ----
interface Part { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; s: number; g: number; glow?: boolean; }
interface Ghost { x: number; y: number; f: number; life: number; }
interface Ring { x: number; y: number; r: number; max: number; c: string; life: number; }

export class Renderer {
  cv: HTMLCanvasElement; g: G;
  theme: Theme = THEMES[0]; zone = 0;
  camX = 0; camY = 0; look = 0; shake = 0; flash = 0; flashC = '#fff';
  parts: Part[] = []; ghosts: Ghost[] = []; rings: Ring[] = [];
  private tileCv!: HTMLCanvasElement;
  private timCv: HTMLCanvasElement; private timG: G;
  private silCv: HTMLCanvasElement; private silG: G;
  private vig: HTMLCanvasElement; private scan: HTMLCanvasElement;
  private t = 0;
  private level!: World['lvl'];
  reduceFx = false;

  constructor(cv: HTMLCanvasElement) {
    this.cv = cv; cv.width = VW * SS; cv.height = VH * SS;
    this.g = cv.getContext('2d')!; this.g.imageSmoothingEnabled = false;
    [this.timCv, this.timG] = mk(24, 24);
    [this.silCv, this.silG] = mk(24, 24);
    const [v, vg] = mk(VW, VH);
    const gr = vg.createRadialGradient(VW / 2, VH / 2, VH * 0.35, VW / 2, VH / 2, VW * 0.72);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.62)');
    vg.fillStyle = gr; vg.fillRect(0, 0, VW, VH); this.vig = v;
    const [s, sg] = mk(VW, VH);
    for (let y = 0; y < VH; y += 2) R(sg, 0, y, VW, 1, 'rgba(0,0,0,0.16)');
    this.scan = s;
  }

  // ---------------------------------------------------------- level art ----
  setLevel(w: World, zone: number) {
    this.zone = zone; this.theme = THEMES[zone]; this.level = w.lvl;
    this.parts = []; this.ghosts = []; this.rings = [];
    const L = w.lvl, th = this.theme;
    const [c, g] = mk(L.w * TILE, L.h * TILE);
    const sol = (x: number, y: number) => x < 0 || x >= L.w || y >= L.h ? true : y < 0 ? false : L.tiles[y * L.w + x] === T.Solid;
    for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) {
      const t = L.tiles[ty * L.w + tx], x = tx * TILE, y = ty * TILE;
      if (t === T.Solid && !this.groundKey()) {
        const up = sol(tx, ty - 1), dn = sol(tx, ty + 1), lf = sol(tx - 1, ty), rt = sol(tx + 1, ty);
        const inner = up && dn && lf && rt && sol(tx - 1, ty - 1) && sol(tx + 1, ty - 1) && sol(tx - 1, ty + 1) && sol(tx + 1, ty + 1);
        R(g, x, y, TILE, TILE, inner ? th.tileDark : th.tile);
        if (zone === 0) { // stage timber and brick
          if (inner) { for (let i = 0; i < 2; i++) { R(g, x, y + i * 8 + 7, 16, 1, '#2a160d'); R(g, x + ((i + ty) % 2) * 8 + 3, y + i * 8, 1, 7, '#2a160d'); } }
          else { R(g, x, y + 5, 16, 1, th.tileLine); R(g, x, y + 11, 16, 1, th.tileLine); if (hash(tx, ty) > 0.6) R(g, x + 3 + ((hash(ty, tx) * 9) | 0), y + 7, 2, 2, th.tileLine); }
        } else if (zone === 1) { // wood panelling
          if (inner) { R(g, x + 7, y, 1, 16, '#4a2b15'); if (hash(tx, ty) > 0.5) R(g, x + 3, y + ((hash(ty, tx) * 12) | 0), 1, 4, '#4a2b15'); }
          else { R(g, x + 4, y, 1, 16, th.tileLine); R(g, x + 11, y, 1, 16, th.tileLine); R(g, x + 7, y + ((hash(tx, ty) * 10) | 0), 1, 5, '#9a6638'); }
        } else { // interface panels
          if (!inner) { if (hash(tx, ty) > 0.55) R(g, x + 3, y + 4, 6 + ((hash(ty, tx) * 5) | 0), 1, th.tileLine); if (hash(tx + 9, ty) > 0.7) R(g, x + 4, y + 9, 3, 3, th.tileLine); }
          else if (hash(tx, ty) > 0.85) R(g, x + 7, y + 7, 2, 2, '#15173a');
        }
        if (!lf) R(g, x, y, 1, TILE, zone === 2 ? th.trim2 : th.tileDark);
        if (!rt) R(g, x + 15, y, 1, TILE, zone === 2 ? th.trim2 : th.tileDark);
        if (!dn) R(g, x, y + 15, TILE, 1, zone === 2 ? th.trim2 : th.tileDark);
        if (!up) {
          if (zone === 0) { R(g, x, y, 16, 2, th.trim); R(g, x, y + 2, 16, 1, th.trim2); if (tx % 2 === 0) R(g, x + 7, y, 2, 1, '#fff0b8'); }
          else if (zone === 1) { R(g, x, y, 16, 3, th.trim); R(g, x, y + 3, 16, 1, th.trim2); for (let i = 0; i < 16; i += 2) if (hash(tx * 16 + i, ty) > 0.4) R(g, x + i, y - 1, 1, 1, '#ffad55'); }
          else { R(g, x, y, 16, 1, '#f0c2ff'); R(g, x, y + 1, 16, 1, th.trim); R(g, x, y + 2, 16, 1, th.trim2); }
        }
      } else if (t === T.OneWay) {
        if (zone === 0) { R(g, x, y, 16, 5, '#15100e'); for (let i = 1; i < 16; i += 4) R(g, x + i, y + 1, 2, 2, '#e9d9ad'); R(g, x, y + 5, 16, 1, '#000'); }
        else if (zone === 1) { R(g, x, y, 16, 3, '#c98a4b'); R(g, x, y + 3, 16, 1, '#6d4320'); if (tx % 2 === 0) R(g, x + 6, y + 4, 2, 3, '#6d4320'); }
        else { R(g, x, y, 16, 1, '#ffd0f0'); R(g, x, y + 1, 16, 2, th.spark); R(g, x, y + 3, 16, 1, 'rgba(255,93,158,0.3)'); }
      } else if ((t === T.SpikeU || t === T.SpikeD) && !IMG['muse/spikes']) {
        for (let i = 0; i < 2; i++) {
          const bx = x + i * 8;
          for (let k = 0; k < 4; k++) {
            const yy = t === T.SpikeU ? y + 15 - k * 2 : y + k * 2;
            R(g, bx + k, yy - (t === T.SpikeU ? 1 : 0), 8 - k * 2, 2, k === 3 ? '#ffffff' : k === 0 ? MUSE3 : k === 1 ? MUSE2 : MUSE);
          }
        }
      }
    }
    this.tileCv = c;
    this.snap(w);
  }
  private groundKey(): string | null { const k = `z${this.zone + 1}/ground`; return IMG[k] ? k : null; }

  /** Painted ground: the texture's top band (timber, trim) caps exposed tiles, the rest is wall fill. */
  private paintedTiles(g: G, w: World, cx: number, cy: number) {
    const L = w.lvl, gk = this.groundKey(), sp = IMG['muse/spikes'];
    if (!gk && !sp) return;
    const im = gk ? IMG[gk] : null, U = im ? im.naturalWidth / 8 : 0; // 8 tiles across the texture
    const x0 = Math.max(0, Math.floor(cx / TILE)), x1 = Math.min(L.w - 1, Math.floor((cx + VW) / TILE));
    const y0 = Math.max(0, Math.floor(cy / TILE)), y1 = Math.min(L.h - 1, Math.floor((cy + VH) / TILE));
    const sol = (x: number, y: number) => x < 0 || x >= L.w || y >= L.h ? true : y < 0 ? false : L.tiles[y * L.w + x] === T.Solid;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const t = L.tiles[ty * L.w + tx], x = tx * TILE, y = ty * TILE;
      if (t === T.Solid && im) {
        const up = sol(tx, ty - 1);
        // depth below the nearest surface picks the texture row, so bricks line up down a wall
        let d = 0; while (d < 6 && sol(tx, ty - d - 1)) d++;
        g.drawImage(im, (tx % 8) * U, up ? U * (1 + ((ty + tx * 0) % 7)) : 0, U, U, x, y, TILE + 0.5, TILE + 0.5);
        if (up && d > 2) { g.globalAlpha = Math.min(0.45, (d - 2) * 0.12); R(g, x, y, TILE, TILE, '#0a0408'); g.globalAlpha = 1; }
        if (!sol(tx - 1, ty)) { g.globalAlpha = 0.55; R(g, x, y, 1, TILE, '#0a0408'); g.globalAlpha = 1; }
        if (!sol(tx + 1, ty)) { g.globalAlpha = 0.55; R(g, x + 15, y, 1, TILE, '#0a0408'); g.globalAlpha = 1; }
        if (!sol(tx, ty + 1)) { g.globalAlpha = 0.6; R(g, x, y + 14, TILE, 2, '#0a0408'); g.globalAlpha = 1; }
      } else if ((t === T.SpikeU || t === T.SpikeD) && sp) {
        g.save(); g.translate(x + 8, y + 8); if (t === T.SpikeD) g.scale(1, -1);
        // the sprite's four spikes span ~21 world px in a 32 px cell, 2 px above its lower edge
        g.drawImage(sp, sp.naturalWidth * 0.17, sp.naturalHeight * 0.5, sp.naturalWidth * 0.66, sp.naturalHeight * 0.45, -8.5, -6.5, 17, 14.5);
        g.restore();
      }
    }
    g.imageSmoothingEnabled = false;
  }

  snap(w: World) {
    this.camX = Math.max(0, Math.min(w.lvl.w * TILE - VW, w.p.x - VW / 2)); this.camY = Math.max(0, Math.min(w.lvl.h * TILE - VH, w.p.y - VH * 0.56));
  }

  // -------------------------------------------------------------- events ----
  burst(x: number, y: number, n: number, c: string, sp = 1.5, life = 26, s = 1, g = 0.05, glow = false) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = (0.3 + Math.random()) * sp;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.6 + Math.random() * 0.6), max: life, c, s, g, glow });
    }
  }
  ring(x: number, y: number, max: number, c: string) { this.rings.push({ x, y, r: 2, max, c, life: 1 }); }

  onEvents(evs: GameEvent[]) {
    const th = this.theme;
    for (const e of evs) switch (e.t) {
      case 'jump': for (let i = 0; i < 5; i++) this.parts.push({ x: e.x + (Math.random() - 0.5) * 8, y: e.y, vx: (Math.random() - 0.5) * 0.8, vy: -Math.random() * 0.4, life: 14, max: 14, c: th.dust, s: 1, g: 0 }); break;
      case 'land': for (let i = 0; i < 7; i++) this.parts.push({ x: e.x + (Math.random() - 0.5) * 10, y: e.y, vx: (Math.random() - 0.5) * 1.6, vy: -Math.random() * 0.5, life: 16, max: 16, c: th.dust, s: 1, g: 0 }); break;
      case 'walljump': this.burst(e.x, e.y, 6, th.dust, 0.9, 14); break;
      case 'djump': this.ring(e.x, e.y, 11, '#ffffff'); for (let i = 0; i < 8; i++) this.parts.push({ x: e.x + (Math.random() - 0.5) * 12, y: e.y, vx: (Math.random() - 0.5) * 1.2, vy: 0.4 + Math.random() * 0.8, life: 16, max: 16, c: i % 2 ? '#ffffff' : th.sparkHi, s: 1, g: 0, glow: true }); break;
      case 'dash': this.ring(e.x, e.y, 14, '#9ff7ff'); this.shake = Math.max(this.shake, 2); break;
      case 'spark': this.burst(e.x, e.y, 10, th.spark, 1.6, 24, 1, 0.02, true); this.burst(e.x, e.y, 4, th.sparkHi, 1, 18, 1, 0, true); this.ring(e.x, e.y, 12, th.sparkHi); break;
      case 'key': this.burst(e.x, e.y, 34, th.spark, 2.6, 46, 2, 0.02, true); this.burst(e.x, e.y, 20, '#ffffff', 2, 36, 1, 0, true); this.ring(e.x, e.y, 46, th.sparkHi); this.ring(e.x, e.y, 26, th.spark); this.flash = 0.5; this.flashC = th.sparkHi; this.shake = 4; break;
      case 'die': this.burst(e.x, e.y, 14, BR, 2.4, 34, 2, 0.08); this.burst(e.x, e.y, 10, HAT, 2.2, 30, 2, 0.08); this.burst(e.x, e.y, 14, MUSE, 2.8, 26, 1, 0, true); this.ring(e.x, e.y, 30, MUSE); this.shake = 7; this.flash = 0.35; this.flashC = '#e9fbff'; break;
      case 'respawn': this.ring(e.x, e.y, 22, HAT); this.burst(e.x, e.y, 10, HAT, 1.3, 20, 1, 0, true); break;
      case 'spring': this.burst(e.x, e.y - 4, 8, th.sparkHi, 1.6, 16); this.shake = Math.max(this.shake, 2); break;
      case 'refill': this.burst(e.x, e.y, 10, '#9ff7ff', 1.6, 18, 1, 0, true); this.ring(e.x, e.y, 14, '#ff6ad5'); break;
      case 'kill': case 'stomp': this.burst(e.x, e.y, 18, MUSE, 2.4, 26, 2, 0.06, true); this.burst(e.x, e.y, 8, MUSE2, 2, 22, 1, 0.06); this.ring(e.x, e.y, 20, MUSE); this.shake = 4; break;
      case 'node': this.burst(e.x, e.y, 40, MUSE, 3.2, 44, 2, 0.03, true); this.burst(e.x, e.y, 24, '#ff5d9e', 2.6, 40, 2, 0.03, true); this.ring(e.x, e.y, 60, '#ffffff'); this.ring(e.x, e.y, 34, MUSE2); this.shake = 9; this.flash = 0.6; this.flashC = '#ffffff'; break;
      case 'check': this.burst(e.x, e.y - 14, 12, '#ff4d4d', 1.4, 24, 1, 0, true); this.ring(e.x, e.y - 14, 18, '#ff8080'); break;
      case 'crumble': this.burst(e.x, e.y, 8, th.trim, 1.2, 24, 2, 0.1); break;
      case 'exit': this.flash = 1; this.flashC = '#ffffff'; this.burst(e.x, e.y, 40, th.sparkHi, 3, 50, 2, 0, true); break;
      case 'wallStart': this.shake = 10; this.flash = 0.5; this.flashC = MUSE; break;
      case 'alert': this.ring(e.x, e.y, 16, '#ff4d4d'); break;
    }
  }

  // ---------------------------------------------------------------- draw ----
  draw(w: World, paused = false) {
    const g = this.g, p = w.p, L = w.lvl, th = this.theme;
    g.setTransform(SS, 0, 0, SS, 0, 0); g.imageSmoothingEnabled = false;
    if (!paused) this.t++;
    const t = this.t;
    const ai = w.ai / 100;

    // camera
    const tx = p.x + 5 - VW / 2 + this.look, ty = p.y - VH * 0.56;
    if (!p.dead && !paused) {
      this.look += ((p.facing * 28) - this.look) * 0.04;
      this.camX += (tx - this.camX) * 0.14; this.camY += (ty - this.camY) * 0.1;
    }
    this.camX = Math.max(0, Math.min(L.w * TILE - VW, this.camX));
    this.camY = Math.max(0, Math.min(L.h * TILE - VH, this.camY));
    let sx = 0, sy = 0;
    if (this.shake > 0.2 && !this.reduceFx) { sx = (Math.random() - 0.5) * this.shake; sy = (Math.random() - 0.5) * this.shake; }
    if (!paused) this.shake *= 0.86;
    const cx = Math.round(this.camX + sx), cy = Math.round(this.camY + sy);

    this.background(g, cx, cy, t, w);

    g.save(); g.translate(-cx, -cy);
    this.paintedTiles(g, w, cx, cy);
    g.imageSmoothingEnabled = false;
    g.drawImage(this.tileCv, cx, cy, VW, VH, cx, cy, VW, VH);
    this.dynamicTiles(g, w, cx, cy, t);
    for (const e of w.ents) if (e.x > cx - 80 && e.x < cx + VW + 80) this.entity(g, e, w, t);

    // which painted pose, if the sheet is loaded
    const face = p.wallDir !== 0 && !p.onGround ? p.wallDir : p.facing;
    let pose = 'tim/stand';
    if (p.dashT > 0) pose = 'tim/dash';
    else if (!p.onGround) pose = p.wallDir !== 0 && p.vy > 0 ? 'tim/wall' : p.vy < 0.4 ? 'tim/jump' : 'tim/fall';
    else if (Math.abs(p.vx) > 0.3) pose = `tim/run_${Math.floor(p.runT * 1.35) % 8}`;
    else pose = `tim/idle_${Math.floor(t / 11) % 4}`;
    if (!IMG[pose]) pose = 'tim/stand';
    const painted = !!IMG[pose];

    // dash ghosts
    if (p.dashT > 0 && t % 2 === 0) this.ghosts.push({ x: p.x, y: p.y, f: p.facing, life: 1 });
    if (this.ghosts.length && painted) {
      g.globalCompositeOperation = 'lighter';
      for (const gh of this.ghosts) { spr(g, 'tim/dash', gh.x + 5, gh.y + 14, { flip: gh.f < 0, alpha: gh.life * 0.45, bottom: true, sx: 1.15, sy: 0.9 }); if (!paused) gh.life -= 0.09; }
      g.globalCompositeOperation = 'source-over'; this.ghosts = this.ghosts.filter(x => x.life > 0);
    } else if (this.ghosts.length) {
      this.silG.globalCompositeOperation = 'source-over'; this.silG.clearRect(0, 0, 24, 24); this.silG.drawImage(this.timCv, 0, 0);
      this.silG.globalCompositeOperation = 'source-in'; this.silG.fillStyle = '#7ff6ff'; this.silG.fillRect(0, 0, 24, 24);
      for (const gh of this.ghosts) {
        g.globalAlpha = gh.life * 0.6;
        g.save(); g.translate(Math.round(gh.x + 5), Math.round(gh.y + 14)); g.scale(gh.f, 1); g.drawImage(this.silCv, -12, -22); g.restore();
        if (!paused) gh.life -= 0.09;
      }
      g.globalAlpha = 1; this.ghosts = this.ghosts.filter(x => x.life > 0);
    }

    // Tim
    if (!p.dead && painted) {
      g.globalAlpha = 0.28; g.fillStyle = '#000'; g.beginPath(); g.ellipse(p.x + 5, p.y + 14.5, p.onGround ? 8 : 5, 1.6, 0, 0, 7); if (p.onGround) g.fill(); g.globalAlpha = 1;
      spr(g, pose, p.x + 5, p.y + 14, { flip: pose === 'tim/wall' ? face < 0 : p.facing < 0, bottom: true, sx: p.sx * (p.dashT > 0 ? 1.12 : 1), sy: p.sy * (p.dashT > 0 ? 0.92 : 1) });
      if (!p.canDash && p.dashT === 0 && t % 6 < 3) { g.globalAlpha = 0.5; R(g, p.x + 1, p.y - 9, 8, 1, '#7ff6ff'); g.globalAlpha = 1; }
    } else if (!p.dead) {
      drawTim(this.timG, { run: p.runT, onGround: p.onGround, vy: p.vy, vx: p.vx, wall: p.wallDir, dashing: p.dashT > 0, lamp: p.canDash, t });
      g.save();
      g.translate(Math.round(p.x + 5), Math.round(p.y + 14));
      const face2 = p.wallDir !== 0 && !p.onGround ? -p.wallDir : p.facing;
      g.scale(face2 * p.sx, p.sy);
      if (p.dashT > 0) g.scale(1.25, 0.8);
      g.drawImage(this.timCv, -12, -22);
      g.restore();
      if (!p.canDash && p.dashT === 0 && t % 6 < 3) { g.globalAlpha = 0.35; R(g, p.x + 1, p.y - 5, 8, 1, '#7ff6ff'); g.globalAlpha = 1; }
    }

    // drifting dust / static / data motes
    if (!paused && t % 5 === 0 && this.parts.length < 160) {
      this.parts.push({ x: cx + Math.random() * VW, y: cy + Math.random() * VH, vx: (Math.random() - 0.5) * 0.2, vy: this.zone === 2 ? -0.25 : 0.08, life: 110, max: 220, c: th.dust, s: 1, g: 0, glow: true });
    }
    if (!paused && !p.dead && p.wallDir !== 0 && !p.onGround && p.vy > 0.6 && t % 4 === 0) {
      this.parts.push({ x: p.wallDir > 0 ? p.x + p.w : p.x, y: p.y + 4, vx: -p.wallDir * 0.3, vy: -0.2, life: 12, max: 12, c: th.dust, s: 1, g: 0 });
    }
    // particles
    for (const q of this.parts) {
      if (!paused) { q.x += q.vx; q.y += q.vy; q.vy += q.g; q.vx *= 0.97; q.life--; }
      const a = Math.max(0, q.life / q.max);
      g.globalAlpha = a < 0.5 ? a * 2 : 1;
      if (q.glow) { g.globalCompositeOperation = 'lighter'; }
      R(g, q.x, q.y, q.s, q.s, q.c);
      g.globalCompositeOperation = 'source-over';
    }
    g.globalAlpha = 1;
    this.parts = this.parts.filter(q => q.life > 0);
    for (const r of this.rings) {
      if (!paused) { r.r += (r.max - r.r) * 0.2; r.life -= 0.07; }
      g.globalAlpha = Math.max(0, r.life); g.strokeStyle = r.c; g.lineWidth = 1;
      g.beginPath(); g.arc(Math.round(r.x) + 0.5, Math.round(r.y) + 0.5, r.r, 0, Math.PI * 2); g.stroke();
    }
    g.globalAlpha = 1; this.rings = this.rings.filter(r => r.life > 0);

    // the Merge
    if (w.wallOn) this.merge(g, w, cx, cy, t);
    g.restore();

    this.post(g, t, ai, w);
  }

  // ---------------------------------------------------------- background ----
  private background(g: G, cx: number, cy: number, t: number, w: World) {
    const th = this.theme;
    const gr = g.createLinearGradient(0, 0, 0, VH); gr.addColorStop(0, th.bg0); gr.addColorStop(1, th.bg1);
    g.fillStyle = gr; g.fillRect(0, 0, VW, VH);
    const ai = w.ai / 100;
    if (this.layers(g, cx, cy, w.lvl)) return;
    if (this.zone === 0) {
      // far wall: deco pilasters and framed one-sheets
      const px = cx * 0.2, py = cy * 0.1;
      for (let i = Math.floor(px / 120) - 1; i < px / 120 + 5; i++) {
        const x = i * 120 - px;
        R(g, x, 0, 14, VH, '#1c0d0b'); R(g, x + 2, 0, 1, VH, '#4a2a16'); R(g, x + 11, 0, 1, VH, '#4a2a16');
        R(g, x - 3, 40 - py, 20, 4, '#3a2012'); R(g, x - 1, 44 - py, 16, 2, '#6b4a1e');
        const fx = x + 40, fy = 70 - py + (hash(i, 3) * 30 | 0);
        R(g, fx, fy, 44, 60, '#4a2a16'); R(g, fx + 2, fy + 2, 40, 56, '#150a09');
        const k = (hash(i, 7) * 3) | 0;
        g.globalAlpha = 0.55;
        if (k === 0) { R(g, fx + 8, fy + 14, 28, 2, '#c9a25a'); R(g, fx + 14, fy + 22, 16, 16, '#7d1a1f'); R(g, fx + 8, fy + 44, 28, 2, '#c9a25a'); }
        else if (k === 1) { g.fillStyle = '#c9a25a'; g.beginPath(); g.arc(fx + 22, fy + 26, 11, 0, 7); g.fill(); R(g, fx + 10, fy + 42, 24, 3, '#e9d9ad'); }
        else { R(g, fx + 20, fy + 10, 4, 34, '#e9d9ad'); R(g, fx + 10, fy + 22, 24, 4, '#7d1a1f'); R(g, fx + 12, fy + 48, 20, 2, '#c9a25a'); }
        g.globalAlpha = 1;
      }
      // projector beams
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 2; i++) {
        const bx = (i * 300 + 120 - cx * 0.35) % (VW + 200); const sw = Math.sin(t * 0.008 + i * 2) * 50;
        const fl = 0.045 + (this.reduceFx ? 0 : (hash(t >> 2, i) - 0.5) * 0.02);
        g.fillStyle = `rgba(255,236,180,${fl})`;
        g.beginPath(); g.moveTo(bx, -10); g.lineTo(bx + sw - 60, VH); g.lineTo(bx + sw + 60, VH); g.closePath(); g.fill();
      }
      g.globalCompositeOperation = 'source-over';
      // curtains and hanging film
      const mx = cx * 0.5;
      for (let i = Math.floor(mx / 36) - 1; i < mx / 36 + 15; i++) {
        const x = i * 36 - mx, hgt = 30 + ((hash(i, 1) * 10) | 0) - Math.round(cy * 0.06);
        R(g, x, 0, 36, hgt, '#6a1216'); R(g, x + 4, 0, 5, hgt, '#8c1d22'); R(g, x + 22, 0, 4, hgt, '#4c0b0f');
        g.fillStyle = '#6a1216'; g.beginPath(); g.arc(x + 18, hgt, 18, 0, Math.PI); g.fill();
        g.fillStyle = '#e3b24a'; g.fillRect(x, Math.round(hgt + 17), 36, 1);
        if (hash(i, 9) > 0.72) {
          const fl = 50 + hash(i, 4) * 70, sway = Math.round(Math.sin(t * 0.02 + i) * 2);
          R(g, x + 14 + sway, hgt, 7, fl, '#0d0908');
          for (let yy = 2; yy < fl; yy += 5) { R(g, x + 15 + sway, hgt + yy, 1, 2, '#bfae86'); R(g, x + 19 + sway, hgt + yy, 1, 2, '#bfae86'); }
        }
      }
    } else if (this.zone === 1) {
      // wallpaper
      const px = cx * 0.15, py = cy * 0.1;
      for (let i = Math.floor(px / 40) - 1; i < px / 40 + 14; i++) for (let j = -1; j < 9; j++) {
        const x = i * 40 - px + (j % 2) * 20, y = j * 36 - py % 36;
        g.fillStyle = 'rgba(240,138,44,0.10)'; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill();
        g.fillStyle = 'rgba(47,168,156,0.10)'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
      }
      // wall of televisions
      const mx = cx * 0.4, my = cy * 0.3;
      for (let i = Math.floor(mx / 76) - 1; i < mx / 76 + 8; i++) for (let j = 0; j < 5; j++) {
        if (hash(i, j) < 0.35) continue;
        const x = Math.round(i * 76 - mx + (j % 2) * 30), y = Math.round(20 + j * 62 - my);
        if (y > VH || y < -60) continue;
        R(g, x, y, 58, 44, '#2a1a10'); R(g, x + 1, y + 1, 56, 42, '#6d4526'); R(g, x + 4, y + 4, 40, 34, '#0e0e10');
        R(g, x + 47, y + 6, 6, 6, '#d9c79a'); R(g, x + 47, y + 16, 6, 6, '#d9c79a'); R(g, x + 47, y + 28, 6, 1, '#2a1a10'); R(g, x + 47, y + 31, 6, 1, '#2a1a10');
        R(g, x + 14, y - 10, 1, 10, '#1a1009'); R(g, x + 30, y - 12, 1, 12, '#1a1009');
        const mode = ((hash(i, j + 20) * 4) | 0), opt = hash(i + 50, j) < ai * 0.9;
        const sxx = x + 5, syy = y + 5;
        if (opt) { R(g, sxx, syy, 38, 32, '#dff8ff'); R(g, sxx + 15, syy + 12, 8, 8, MUSE2); R(g, sxx + 18, syy + 15, 2, 2, '#0b3b47'); }
        else if (mode === 0) { const cols = ['#c9c9c9', '#c9c93a', '#3ac9c9', '#3ac93a', '#c93ac9', '#c93a3a', '#3a3ac9']; for (let k = 0; k < 7; k++) R(g, sxx + k * 5.5, syy, 6, 32, cols[k]); g.globalAlpha = 0.5; R(g, sxx, syy, 38, 32, '#0e0e10'); g.globalAlpha = 1; }
        else if (mode === 1) { for (let k = 0; k < 40; k++) { const q = hash(k + (this.reduceFx ? 0 : (t >> 2)) * 31, i * 7 + j); R(g, sxx + ((q * 38) | 0), syy + ((hash(k, (t >> 2) + i) * 32) | 0), 2, 1, q > 0.5 ? '#bdbdbd' : '#5a5a5a'); } }
        else if (mode === 2) { R(g, sxx, syy, 38, 32, '#27324a'); R(g, sxx, syy + 22, 38, 10, '#3d5a3a'); const bx = (t * 0.2 + i * 9) % 30; R(g, sxx + bx, syy + 16, 6, 7, '#e8c79a'); R(g, sxx + bx + 1, syy + 12, 4, 4, '#e8c79a'); }
        else { R(g, sxx, syy, 38, 32, '#3a2a40'); R(g, sxx + 8, syy + 10, 22, 12, '#f08a2c'); R(g, sxx + 12, syy + 14, 14, 2, '#3a2a40'); }
        g.globalAlpha = 0.12; R(g, sxx, syy + ((t * 0.5 + i * 13) % 32), 38, 3, '#ffffff'); g.globalAlpha = 1;
      }
      g.globalAlpha = 0.5; R(g, 0, 0, VW, VH, '#24160e'); g.globalAlpha = 1;
    } else {
      // thumbnail feed being merged into one
      const px = cx * 0.3 + t * 0.15, py = cy * 0.25;
      const cols = ['#3b1d6e', '#6e1d4f', '#1d3f6e', '#6e3a1d', '#1d6e5a', '#55206e'];
      for (let i = Math.floor(px / 58) - 1; i < px / 58 + 10; i++) for (let j = 0; j < 8; j++) {
        const x = Math.round(i * 58 - px), y = Math.round(j * 40 - py + 6);
        if (y > VH || y < -40) continue;
        const opt = hash(i, j) < ai * 1.05;
        g.globalAlpha = opt ? 0.5 : 0.42;
        R(g, x, y, 50, 30, opt ? '#cfefff' : cols[(hash(i, j + 5) * 6) | 0]);
        if (opt) { R(g, x + 21, y + 11, 8, 8, MUSE2); }
        else { R(g, x + 4, y + 22, 22 + ((hash(j, i) * 18) | 0), 2, 'rgba(255,255,255,0.35)'); R(g, x + 4, y + 26, 12, 1, 'rgba(255,255,255,0.2)'); if (hash(i + 3, j) > 0.5) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.moveTo(x + 22, y + 7); g.lineTo(x + 30, y + 12); g.lineTo(x + 22, y + 17); g.fill(); } }
      }
      g.globalAlpha = 1;
      const gr2 = g.createLinearGradient(0, 0, 0, VH); gr2.addColorStop(0, 'rgba(5,6,13,0.8)'); gr2.addColorStop(1, 'rgba(14,11,40,0.66)');
      g.fillStyle = gr2; g.fillRect(0, 0, VW, VH);
      // MUSE watches
      const ex = VW * 0.68 - cx * 0.05, ey = 86 - cy * 0.05, pr = 30 + Math.sin(t * 0.03) * 2;
      g.globalAlpha = 0.16 + ai * 0.25; g.strokeStyle = MUSE2; g.lineWidth = 1;
      for (let r = 0; r < 4; r++) { g.beginPath(); g.arc(ex, ey, pr + r * 14, 0, 7); g.stroke(); }
      g.fillStyle = MUSE; g.beginPath(); g.ellipse(ex, ey, pr, pr * 0.62, 0, 0, 7); g.fill();
      const lx = Math.max(-10, Math.min(10, (w.p.x - cx - ex) * 0.06)), ly = Math.max(-5, Math.min(5, (w.p.y - cy - ey) * 0.06));
      g.fillStyle = '#062a36'; g.beginPath(); g.arc(ex + lx, ey + ly, 11, 0, 7); g.fill();
      g.fillStyle = MUSE2; g.beginPath(); g.arc(ex + lx, ey + ly, 5, 0, 7); g.fill();
      g.globalAlpha = 1;
      // data rain
      for (let i = 0; i < 26; i++) {
        const x = ((i * 53 - cx * 0.6) % (VW + 40) + VW + 40) % (VW + 40) - 20, sp = 0.6 + hash(i, 2) * 1.4;
        const y = (t * sp + hash(i, 5) * 400) % (VH + 60) - 30;
        g.globalAlpha = 0.25; R(g, x, y, 1, 14, i % 3 ? '#c05cff' : '#ff5d9e'); g.globalAlpha = 0.6; R(g, x, y + 14, 1, 2, '#ffffff');
      }
      g.globalAlpha = 1;
    }
  }

  /** Painted parallax layers (src/assets/z<N>/layer<i>), far to near. Falls back to the coded backdrop when absent. */
  private layers(g: G, cx: number, cy: number, L: World['lvl']): boolean {
    let n = 0;
    while (IMG[`z${this.zone + 1}/layer${n}`]) n++;
    if (!n) return false;
    const maxY = Math.max(1, L.h * TILE - VH), up = (maxY - cy) / maxY; // 0 at the lowest camera position
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    for (let i = 0; i < n; i++) {
      const im = IMG[`z${this.zone + 1}/layer${i}`];
      const f = n === 1 ? 0.1 : 0.05 + (i / (n - 1)) * 0.5;
      // the nearest plane of props is drawn smaller so it frames the playfield instead of crowding it
      const h = VH * (n > 2 && i === n - 1 ? 0.8 : 1.12), w = Math.round(im.naturalWidth * (h / im.naturalHeight));
      // the sky barely moves; nearer planes sink as the camera climbs
      const y = i === 0 ? -(h - VH) * (1 - up) : VH - h + 6 + up * maxY * f * 0.45;
      let x = -Math.round((cx * f) % w); if (x > 0) x -= w;
      for (; x < VW; x += w - 1) g.drawImage(im, x, Math.round(y), w, h);
    }
    g.imageSmoothingEnabled = false;
    return true;
  }

  // -------------------------------------------------------- dynamic tiles ----
  private dynamicTiles(g: G, w: World, cx: number, cy: number, t: number) {
    const L = w.lvl, th = this.theme;
    const x0 = Math.max(0, Math.floor(cx / TILE)), x1 = Math.min(L.w - 1, Math.floor((cx + VW) / TILE));
    const y0 = Math.max(0, Math.floor(cy / TILE)), y1 = Math.min(L.h - 1, Math.floor((cy + VH) / TILE));
    const aOn = chanAOn(w.frame), sw = chanSwitchIn(w.frame);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const i = ty * L.w + tx, tt = L.tiles[i], x = tx * TILE, y = ty * TILE;
      if (tt === T.ChanA || tt === T.ChanB) {
        const on = (tt === T.ChanA) === aOn;
        const c = tt === T.ChanA ? '#f08a2c' : '#8f6bf0', cd = tt === T.ChanA ? '#9c4f0e' : '#4a2fa8', hi = tt === T.ChanA ? '#ffd29a' : '#d6c8ff';
        if (on) {
          const warn = sw < 36 && (sw >> 2) % 2 === 0;
          R(g, x, y, 16, 16, cd); R(g, x + 1, y + 1, 14, 14, warn ? hi : c); R(g, x + 2, y + 2, 12, 1, hi);
          for (let k = 4; k < 15; k += 3) R(g, x + 1, y + k, 14, 1, cd);
          g.fillStyle = '#1a0f08'; g.font = '8px Silkscreen'; g.fillText(tt === T.ChanA ? 'A' : 'B', x + 5, y + 12);
        } else {
          g.globalAlpha = sw < 36 ? 0.5 + ((sw >> 2) % 2) * 0.4 : 0.55;
          R(g, x, y, 16, 1, c); R(g, x, y + 15, 16, 1, c); R(g, x, y, 1, 16, c); R(g, x + 15, y, 1, 16, c);
          if (sw < 36) for (let k = 0; k < 6; k++) R(g, x + 2 + ((hash(k + t, i) * 12) | 0), y + 2 + ((hash(i, k + t) * 12) | 0), 2, 1, hi);
          g.globalAlpha = 1;
        }
      } else if (tt === T.Crumble) {
        const c = w.crumble[i];
        if (c < 0) { if (c > -30) { g.globalAlpha = 0.3; R(g, x, y, 16, 6, th.trim); g.globalAlpha = 1; } continue; }
        const sh = c > 0 ? Math.round((Math.random() - 0.5) * 2) : 0;
        const ck = IMG[`z${this.zone + 1}/crumble`];
        if (ck) { g.imageSmoothingEnabled = true; g.drawImage(ck, x + sh, y + (c > 12 ? 1 : 0), 16, 9); g.imageSmoothingEnabled = false; if (c > 0 && this.zone === 0) { R(g, x + 4 + sh, y - 2 - (t % 3), 2, 2, '#ff7a1e'); R(g, x + 10 + sh, y - 1 - ((t + 1) % 3), 2, 2, '#ffd04d'); } continue; }
        if (this.zone === 2) { // buffering bar
          R(g, x + sh, y, 16, 6, '#2a2d5c'); R(g, x + sh, y, 16, 1, '#ffd0f0');
          const fill = c > 0 ? Math.max(0, 16 - (c / 26) * 16) : 16; R(g, x + sh, y + 2, fill, 2, th.spark);
        } else if (this.zone === 0) { // nitrate film
          R(g, x + sh, y, 16, 7, '#c9862a'); R(g, x + sh, y, 16, 1, '#ffd98a'); R(g, x + sh + 2, y + 2, 5, 3, '#7a4a12'); R(g, x + sh + 9, y + 2, 5, 3, '#7a4a12');
          if (c > 0) { R(g, x + 4 + sh, y - 2 - (t % 3), 2, 2, '#ff7a1e'); R(g, x + 10 + sh, y - 1 - ((t + 1) % 3), 2, 2, '#ffd04d'); }
        } else { // cue cards
          R(g, x + sh, y, 16, 6, '#efe2c2'); R(g, x + sh, y + 6, 16, 1, '#8c7a55'); R(g, x + sh + 3, y + 2, 9, 1, '#8c7a55');
        }
        if (c > 10) { R(g, x + 7 + sh, y + 1, 1, 5, '#1a0f08'); }
      } else if (tt === T.Gate) {
        if (!isSolid(w, tx, ty)) continue;
        g.globalAlpha = 0.22 + Math.sin(t * 0.1 + ty) * 0.06; R(g, x + 2, y, 12, 16, MUSE2); g.globalAlpha = 0.9;
        R(g, x + 3, y, 1, 16, MUSE); R(g, x + 12, y, 1, 16, MUSE);
        const yy = (t * 0.6 + ty * 5) % 16; R(g, x + 4, y + yy, 8, 1, '#ffffff'); g.globalAlpha = 1;
        if (L.tiles[i + L.w] !== T.Gate) {
          const need = L.gateReq[i];
          R(g, x + 1, y + 2, 14, 11, '#0b3b47'); R(g, x + 2, y + 3, 12, 9, MUSE);
          g.fillStyle = '#0b3b47'; g.font = '8px Silkscreen'; g.fillText(String(need), x + 5, y + 11);
        }
      }
    }
    // movers
    for (const m of w.movers) {
      const mp = moverPos(m, w.frame), x = Math.round(mp.x), y = Math.round(mp.y);
      const mk = IMG[`z${this.zone + 1}/mover`];
      if (mk) { g.imageSmoothingEnabled = true; g.drawImage(mk, x + MOVER_W / 2 - 32, y - MOVER_TOP[this.zone], 64, 32); g.imageSmoothingEnabled = false; continue; }
      if (this.zone === 0) { R(g, x, y, MOVER_W, MOVER_H, '#6b4423'); R(g, x, y, MOVER_W, 1, th.trim); R(g, x + 3, y - 200, 1, 200, '#3a2a1a'); R(g, x + MOVER_W - 4, y - 200, 1, 200, '#3a2a1a'); R(g, x + 20, y + 6, 8, 6, '#8a7a5a'); }
      else if (this.zone === 1) { R(g, x, y, MOVER_W, 4, '#d9c79a'); R(g, x, y, MOVER_W, 1, '#fff3d6'); R(g, x + 6, y + 4, 2, 9, '#8c7a55'); R(g, x + MOVER_W - 8, y + 4, 2, 9, '#8c7a55'); }
      else { R(g, x, y, MOVER_W, 5, '#2a2d5c'); R(g, x, y, MOVER_W, 1, '#ffd0f0'); R(g, x, y + 1, MOVER_W, 1, th.trim); R(g, x + 21, y + 2, 6, 2, th.spark); }
    }
  }

  // ------------------------------------------------------------- entities ----
  private entity(g: G, e: Ent, w: World, t: number) {
    const th = this.theme, x = Math.round(e.x), y = Math.round(e.y);
    switch (e.kind) {
      case 'spark': {
        if (!e.alive) return;
        const b = Math.round(Math.sin(t * 0.07 + e.x * 0.3) * 2), tw = (t + ((e.x * 7) | 0)) % 50 < 6;
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.25; g.fillStyle = th.spark; g.beginPath(); g.arc(x, y + b, 6, 0, 7); g.fill();
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
        if (spr(g, `z${this.zone + 1}/spark`, x, y + b, { sx: tw ? 1.25 : 1, sy: tw ? 1.25 : 1 })) break;
        R(g, x - 1, y + b - 4, 2, 8, th.spark); R(g, x - 4, y + b - 1, 8, 2, th.spark); R(g, x - 2, y + b - 2, 4, 4, th.spark);
        R(g, x - 1, y + b - 1, 2, 2, th.sparkHi);
        if (tw) { R(g, x - 5, y + b, 10, 1, '#fff'); R(g, x, y + b - 5, 1, 10, '#fff'); }
        break;
      }
      case 'key': {
        if (!e.alive) return;
        const b = Math.round(Math.sin(t * 0.05) * 3), yy = y + b;
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 0.18 + Math.sin(t * 0.1) * 0.06; g.fillStyle = th.sparkHi; g.beginPath(); g.arc(x, yy, 16, 0, 7); g.fill();
        g.globalAlpha = 0.5; g.strokeStyle = th.spark; g.lineWidth = 1; g.beginPath(); g.arc(x + 0.5, yy + 0.5, 12 + Math.sin(t * 0.1) * 1.5, 0, 7); g.stroke();
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
        if (!spr(g, `z${this.zone + 1}/key`, x, yy, { rot: Math.sin(t * 0.04) * 0.12 })) drawArtifact(g, this.zone, x, yy, t);
        break;
      }
      case 'check': {
        const on = !e.alive;
        if (spr(g, `z${this.zone + 1}/check`, x, y, { bottom: true, alpha: on ? 1 : 0.8 })) {
          if (on) {
            g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.3 + Math.sin(t * 0.15) * 0.1; g.fillStyle = '#ff4d4d'; g.beginPath(); g.arc(x, y - 26, 9, 0, 7); g.fill();
            g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
            g.fillStyle = '#ff8080'; g.font = '8px Silkscreen'; g.fillText('REC', x - 9, y - 33);
          }
          break;
        }
        R(g, x - 1, y - 20, 2, 20, '#2a2a30'); R(g, x - 4, y - 2, 8, 2, '#2a2a30');
        R(g, x - 5, y - 27, 10, 8, '#1a1a1f'); R(g, x - 4, y - 26, 8, 6, on ? '#ff4d4d' : '#5a2a2a');
        if (on) {
          if (t % 60 < 40) R(g, x - 2, y - 25, 3, 3, '#fff');
          g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.25; g.fillStyle = '#ff4d4d'; g.beginPath(); g.arc(x, y - 23, 12, 0, 7); g.fill();
          g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
          g.fillStyle = '#ff8080'; g.font = '8px Silkscreen'; g.fillText('REC', x - 9, y - 31);
        }
        break;
      }
      case 'exit': {
        const open = w.keys >= w.lvl.keyCount && w.nodes >= w.nodeTotal;
        if (IMG[`z${this.zone + 1}/exit`]) {
          if (open) { g.globalCompositeOperation = 'lighter'; for (let k = 0; k < 3; k++) { g.globalAlpha = 0.12; g.fillStyle = th.sparkHi; g.beginPath(); g.arc(x, y - 16, 20 + k * 9 + Math.sin(t * 0.08) * 3, 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
          spr(g, `z${this.zone + 1}/exit`, x, y, { size: 48, bottom: true, alpha: open ? 1 : 0.6 });
          if (!open) { R(g, x - 5, y - 20, 10, 8, MUSE2); R(g, x - 3, y - 25, 6, 5, MUSE2); R(g, x - 1, y - 24, 2, 4, '#1d2030'); R(g, x - 1, y - 18, 2, 3, '#0b3b47'); }
          break;
        }
        R(g, x - 12, y - 34, 24, 34, '#101018'); R(g, x - 10, y - 32, 20, 32, open ? '#fff6cf' : '#1d2030');
        R(g, x - 12, y - 36, 24, 3, th.trim);
        if (open) {
          g.globalCompositeOperation = 'lighter';
          for (let k = 0; k < 3; k++) { g.globalAlpha = 0.12; g.fillStyle = th.sparkHi; g.beginPath(); g.arc(x, y - 16, 20 + k * 9 + Math.sin(t * 0.08) * 3, 0, 7); g.fill(); }
          g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
          for (let k = 0; k < 4; k++) { const py = (t * 0.6 + k * 9) % 32; R(g, x - 8 + k * 5, y - 2 - py, 1, 3, th.spark); }
        } else {
          R(g, x - 4, y - 21, 8, 7, MUSE2); R(g, x - 3, y - 25, 6, 4, MUSE2); R(g, x - 1, y - 24, 2, 3, '#1d2030'); R(g, x - 1, y - 19, 2, 3, '#0b3b47');
        }
        break;
      }
      case 'spring': {
        const c = e.t > 0 ? 2 : 6;
        if (spr(g, `z${this.zone + 1}/spring`, x, y, { bottom: true, sy: e.t > 0 ? 0.62 : 1, sx: e.t > 0 ? 1.15 : 1 })) break;
        if (this.zone === 1) { R(g, x - 8, y - c - 2, 16, 4, '#c0453a'); R(g, x - 8, y - c - 2, 16, 1, '#e87a6a'); R(g, x - 9, y - c - 5, 3, c + 5, '#8a2a22'); R(g, x + 6, y - c - 5, 3, c + 5, '#8a2a22'); R(g, x - 6, y - c + 2, 12, c - 2, '#5a1a15'); }
        else { R(g, x - 7, y - c - 2, 14, 2, th.trim); R(g, x - 7, y - c - 2, 14, 1, '#fff'); for (let k = 0; k < c; k += 2) R(g, x - 4 + (k % 4 ? 1 : 0), y - c + k, 7, 1, '#9a9aa8'); R(g, x - 6, y - 1, 12, 1, '#44444f'); }
        break;
      }
      case 'refill': {
        const b = Math.round(Math.sin(t * 0.09 + e.x) * 2), yy = y + b;
        if (IMG['fx/refill']) { spr(g, 'fx/refill', x, yy, { alpha: e.alive ? 1 : 0.22, sx: e.alive ? 1 + Math.sin(t * 0.12) * 0.06 : 0.8, sy: e.alive ? 1 : 0.8 }); return; }
        if (!e.alive) { g.globalAlpha = 0.35; g.strokeStyle = '#9ff7ff'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 0.5, yy - 5); g.lineTo(x + 5.5, yy); g.lineTo(x + 0.5, yy + 5); g.lineTo(x - 4.5, yy); g.closePath(); g.stroke(); g.globalAlpha = 1; return; }
        const gl = t % 40 < 3 ? 2 : 0;
        const dia = (ox: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(x + ox, yy - 6); g.lineTo(x + ox + 6, yy); g.lineTo(x + ox, yy + 6); g.lineTo(x + ox - 6, yy); g.fill(); };
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6; dia(-1 - gl, '#ff3d8b'); dia(1 + gl, '#35e0ff'); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        dia(0, '#f4feff'); R(g, x - 1, yy - 1, 2, 2, '#35e0ff');
        break;
      }
      case 'droneH': case 'droneV': {
        if (!e.alive) return;
        const b = Math.round(Math.sin(t * 0.1 + e.def.x) * 1);
        if (IMG['muse/drone']) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.16; g.fillStyle = MUSE2; g.beginPath(); g.arc(x, y + b, 13, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; spr(g, 'muse/drone', x, y + b, { flip: w.p.x < e.x }); break; }
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.16; g.fillStyle = MUSE2; g.beginPath(); g.arc(x, y + b, 12, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
        g.fillStyle = MUSE3; g.beginPath(); g.arc(x, y + b + 1, 7, 0, 7); g.fill();
        g.fillStyle = MUSE; g.beginPath(); g.arc(x, y + b, 7, 0, 7); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x - 2, y + b - 2, 3, 0, 7); g.fill();
        const dx = Math.sign(w.p.x - e.x) * 2;
        R(g, x - 4 + dx, y + b - 1, 8, 3, '#0b3b47'); R(g, x - 1 + dx * 1.5, y + b - 1, 3, 3, MUSE2);
        R(g, x - 1, y + b + 7, 2, 2, MUSE3);
        break;
      }
      case 'seeker': {
        if (!e.alive) return;
        const on = e.t > 0, a = Math.atan2(w.p.y - e.y, w.p.x - e.x);
        if (IMG['muse/seeker']) { if (on) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.22; g.fillStyle = '#ff3030'; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; } spr(g, 'muse/seeker', x, y, { rot: on ? a : Math.sin(t * 0.03) * 0.3 }); break; }
        g.save(); g.translate(x, y); g.rotate(on ? a : t * 0.02);
        g.fillStyle = on ? '#ffd6d6' : MUSE; g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -7); g.lineTo(-3, 0); g.lineTo(-6, 7); g.closePath(); g.fill();
        g.fillStyle = on ? '#ff3030' : MUSE3; g.beginPath(); g.arc(0, 0, 2.5, 0, 7); g.fill();
        g.restore();
        if (on) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.2; g.fillStyle = '#ff3030'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
        break;
      }
      case 'node': {
        if (!e.alive) { g.globalAlpha = 0.3; R(g, x - 4, y - 1, 8, 2, '#44445a'); g.globalAlpha = 1; return; }
        const pr = Math.sin(t * 0.12) * 1.5;
        if (IMG['muse/node']) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.2; g.fillStyle = MUSE2; g.beginPath(); g.arc(x, y, 20 + pr, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; spr(g, 'muse/node', x, y, { rot: t * 0.01, sx: 1 + pr * 0.02, sy: 1 + pr * 0.02 }); break; }
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.2; g.fillStyle = MUSE2; g.beginPath(); g.arc(x, y, 20 + pr, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
        g.strokeStyle = MUSE; g.lineWidth = 1;
        for (let k = 0; k < 2; k++) { g.beginPath(); for (let s = 0; s <= 6; s++) { const an = s * Math.PI / 3 + t * 0.03 * (k ? -1 : 1), rr = 9 + k * 5; const fx = x + Math.cos(an) * rr, fy = y + Math.sin(an) * rr; if (s) g.lineTo(fx, fy); else g.moveTo(fx, fy); } g.stroke(); }
        g.fillStyle = MUSE; g.beginPath(); g.arc(x, y, 6 + pr * 0.4, 0, 7); g.fill(); g.fillStyle = '#0b3b47'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); R(g, x - 1, y - 1, 2, 2, '#ff3d8b');
        break;
      }
      case 'laser': {
        const st = laserState(e, w.frame), len = e.def.b ?? 0;
        const lk = `z${this.zone + 1}/laser`;
        if (!IMG[lk]) { R(g, x - 5, y - 6, 10, 7, '#20242e'); R(g, x - 4, y - 5, 8, 2, '#4a5060'); R(g, x - 2, y, 4, 2, st ? MUSE2 : '#3a4050'); }
        if (st === 1) { if (t % 4 < 2) { g.globalAlpha = 0.6; R(g, x, y + 2, 1, len - 2, MUSE2); g.globalAlpha = 1; } }
        else if (st === 2) {
          g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.3; R(g, x - 4, y + 2, 8, len - 2, MUSE2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
          R(g, x - 2, y + 2, 4, len - 2, MUSE2); R(g, x - 1, y + 2, 2, len - 2, '#ffffff');
          for (let k = 0; k < 3; k++) R(g, x - 3 + Math.random() * 6, y + len - 2 - Math.random() * 5, 1, 1, '#fff');
        }
        if (IMG[lk]) { g.imageSmoothingEnabled = true; g.drawImage(IMG[lk], x - 16, y - 7, 32, 32); g.imageSmoothingEnabled = false; }
        break;
      }
    }
  }

  private merge(g: G, w: World, cx: number, cy: number, t: number) {
    const wx = Math.round(w.wallX);
    if (wx < cx - 30) return;
    R(g, cx - 4, cy, wx - cx - 12, VH, '#f4fdff');
    for (let y = 0; y < VH; y += 2) {
      const n = hash(y + ((t >> 1) * 3), 7), len = 6 + n * 46;
      R(g, wx - 16, cy + y, len * 0.5 + 16, 2, '#f4fdff');
      g.globalAlpha = 0.7; R(g, wx + len * 0.5, cy + y, len * 0.5, 2, n > 0.5 ? MUSE2 : '#ffffff'); g.globalAlpha = 1;
      if (n > 0.86) R(g, wx + len, cy + y, 10, 1, '#ff3d8b');
    }
    g.globalAlpha = 0.5;
    for (let gx = (cx - (cx % 16)) - 16; gx < wx - 16; gx += 16) R(g, gx, cy, 1, VH, '#cdeef5');
    for (let gy = cy - (cy % 16); gy < cy + VH; gy += 16) R(g, cx, gy, wx - cx - 16, 1, '#cdeef5');
    g.globalAlpha = 1;
  }

  // -------------------------------------------------------------- post fx ----
  private post(g: G, t: number, ai: number, w: World) {
    const quiet = this.reduceFx;
    // MUSE "cleaning" the picture: the more it has overwritten, the smoother and paler everything gets
    if (ai > 0.3) { g.globalAlpha = Math.min(0.3, (ai - 0.3) * (ai - 0.3) * 0.62); R(g, 0, 0, VW, VH, '#dff6ff'); g.globalAlpha = 1; }
    const grain = 1 - ai;
    if (this.zone === 0) {
      if (!quiet) for (let i = 0; i < 150 * grain; i++) { g.globalAlpha = 0.1 + Math.random() * 0.18; R(g, Math.random() * VW, Math.random() * VH, 1, 1, Math.random() > 0.5 ? '#fff3d0' : '#000'); }
      g.globalAlpha = 1;
      if (!quiet && hash(t >> 3, 1) > 1 - 0.08 * grain) { const sx = (hash(t >> 3, 2) * VW) | 0; g.globalAlpha = 0.12; R(g, sx, 0, 1, VH, '#fff3d0'); g.globalAlpha = 1; }
      if (!quiet && t % 9 === 0) { g.globalAlpha = 0.04 * grain; R(g, 0, 0, VW, VH, '#fff3d0'); g.globalAlpha = 1; }
      g.globalAlpha = 0.1; R(g, 0, 0, VW, VH, '#6a3a00'); g.globalAlpha = 1;
    } else if (this.zone === 1) {
      g.globalAlpha = 0.12 + 0.3 * grain; g.drawImage(this.scan, 0, 0); g.globalAlpha = 1;
      if (!quiet) { const by = (t * 0.7) % (VH + 80) - 40; g.globalAlpha = 0.05 * grain; R(g, 0, by, VW, 26, '#ffffff'); g.globalAlpha = 1; }
      if (!quiet) for (let i = 0; i < 40 * grain; i++) { g.globalAlpha = 0.14; R(g, Math.random() * VW, Math.random() * VH, 2, 1, '#fff'); }
      g.globalAlpha = 1;
    } else {
      if (!quiet && hash(t >> 2, 3) > 0.93 - ai * 0.1) {
        for (let k = 0; k < 3; k++) { const y = (hash(t, k) * VH) | 0, h = 3 + ((hash(k, t) * 10) | 0), dx = ((hash(t + k, 9) - 0.5) * 22) | 0; g.drawImage(this.cv, 0, y * SS, VW * SS, h * SS, dx, y, VW, h); }
      }
      g.globalAlpha = 0.07; g.drawImage(this.scan, 0, 0); g.globalAlpha = 1;
    }
    g.drawImage(this.vig, 0, 0);
    if (w.wallOn && !quiet) { g.globalAlpha = 0.1 + Math.sin(t * 0.3) * 0.05; R(g, 0, 0, 5, VH, MUSE); g.globalAlpha = 1; }
    if (this.flash > 0.01) { g.globalAlpha = Math.min(1, this.flash) * (quiet ? 0.3 : 1); R(g, 0, 0, VW, VH, this.flashC); g.globalAlpha = 1; this.flash *= 0.86; }
  }
}

/** The three artifacts: a film reel, a family photo, a creator icon. Also used by the HUD. */
export function drawArtifact(g: G, zone: number, x: number, y: number, t: number) {
  if (zone === 0) {
    g.fillStyle = '#2a2018'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill();
    g.fillStyle = '#e3b24a'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill();
    g.fillStyle = '#2a2018';
    for (let k = 0; k < 5; k++) { const a = t * 0.04 + k * Math.PI * 0.4; g.beginPath(); g.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 1.6, 0, 7); g.fill(); }
    R(g, x - 1, y - 1, 2, 2, '#2a2018'); R(g, x - 5, y - 6, 2, 1, '#fff6cf');
  } else if (zone === 1) {
    R(g, x - 7, y - 8, 14, 16, '#3a2a1a'); R(g, x - 6, y - 7, 12, 14, '#fbf3df'); R(g, x - 5, y - 6, 10, 9, '#7fb7c9');
    R(g, x - 5, y, 10, 3, '#5d8a4a'); R(g, x - 3, y - 3, 2, 5, '#e8c79a'); R(g, x, y - 2, 2, 4, '#e8c79a'); R(g, x + 2, y - 4, 2, 6, '#c98a5a'); R(g, x + 2, y - 6, 2, 2, '#ffd55a');
  } else {
    g.fillStyle = '#ff3d8b'; g.beginPath(); (g as any).roundRect?.(x - 8, y - 8, 16, 16, 4); g.fill();
    if (!(g as any).roundRect) R(g, x - 8, y - 8, 16, 16, '#ff3d8b');
    R(g, x - 6, y - 7, 12, 2, '#ff8fbf');
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x - 3, y - 4); g.lineTo(x + 5, y); g.lineTo(x - 3, y + 4); g.fill();
  }
}
