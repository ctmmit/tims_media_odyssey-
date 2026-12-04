// Illustrated backdrops for the title, the four intro scenes and the ending.
// scenes are composed on their own 480x270 stage, independent of the gameplay view
const VW = 480, VH = 270;
import { R, drawArtifact, drawTim, hash } from './render';
import { IMG } from './assets';

type G = CanvasRenderingContext2D;
const [timCv, timG] = (() => { const c = document.createElement('canvas'); c.width = 24; c.height = 24; const g = c.getContext('2d')!; return [c, g] as const; })();

/** Painted key art, scaled to cover the stage with a slow push-in. */
function cover(g: G, key: string, t: number, y0 = 0, zoom = 0.05): boolean {
  const im = IMG[key]; if (!im) return false;
  const z = 1 + zoom * (0.5 - 0.5 * Math.cos(Math.min(1, t / 900) * Math.PI));
  const sc = Math.max(VW / im.naturalWidth, VH / im.naturalHeight) * z, w = im.naturalWidth * sc, h = im.naturalHeight * sc;
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(im, (VW - w) / 2, y0 + (VH - h) * 0.3, w, h);
  g.imageSmoothingEnabled = false;
  return true;
}

function tim(g: G, x: number, y: number, scale: number, t: number, flip = false, run = false) {
  const key = run ? `tim/run_${Math.floor(t / 5) % 8}` : `tim/idle_${Math.floor(t / 11) % 4}`, im = IMG[key] || IMG['tim/stand'];
  if (im) {
    const sz = 30.5 * scale;
    g.save(); g.translate(x, y); g.scale(flip ? -1 : 1, 1); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(im, -sz / 2, -sz + sz / 16, sz, sz); g.restore(); g.imageSmoothingEnabled = false; return;
  }
  drawTim(timG, { run: run ? t * 0.22 : 0, onGround: true, vy: 0, vx: run ? 1 : 0, wall: 0, dashing: false, lamp: true, t });
  g.save(); g.translate(x, y); g.scale(flip ? -scale : scale, scale); g.drawImage(timCv, -12, -22); g.restore();
}
function eye(g: G, x: number, y: number, r: number, lx: number, ly: number, open = 1, c = '#62e6f5') {
  g.fillStyle = '#e9fbff'; g.beginPath(); g.ellipse(x, y, r, Math.max(0.5, r * 0.62 * open), 0, 0, 7); g.fill();
  if (open > 0.3) { g.fillStyle = '#062a36'; g.beginPath(); g.arc(x + lx, y + ly, r * 0.38, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x + lx, y + ly, r * 0.18, 0, 7); g.fill(); }
}
function text(g: G, s: string, x: number, y: number, c: string, size = 8) { g.font = `${size}px Silkscreen`; g.fillStyle = c; g.fillText(s, x, y); }
function vignette(g: G, a = 0.6) {
  const gr = g.createRadialGradient(VW / 2, VH / 2, VH * 0.3, VW / 2, VH / 2, VW * 0.7);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${a})`); g.fillStyle = gr; g.fillRect(0, 0, VW, VH);
}
function strip(g: G, y: number, off: number, h: number, zone: (i: number) => number, t: number) {
  R(g, 0, y, VW, h, '#0c0a10'); R(g, 0, y, VW, 1, '#35e0ff'); R(g, 0, y + h - 1, VW, 1, '#35e0ff');
  for (let x = -((off % 12) + 12); x < VW; x += 12) { R(g, x, y + 3, 6, 4, '#2de0f5'); R(g, x, y + h - 7, 6, 4, '#2de0f5'); }
  const fw = 64;
  for (let i = Math.floor(off / fw) - 1; i < off / fw + 9; i++) {
    const x = Math.round(i * fw - off);
    R(g, x + 3, y + 10, fw - 6, h - 20, '#1b1726');
    const z = zone(i);
    g.save(); g.beginPath(); g.rect(x + 3, y + 10, fw - 6, h - 20); g.clip();
    const cols = ['#3d2012', '#5a3a1e', '#1a1440'];
    R(g, x + 3, y + 10, fw - 6, h - 20, cols[z]);
    drawArtifact(g, z, x + fw / 2, y + h / 2, t + i * 20);
    g.restore();
  }
}

export function drawTitle(g: G, t: number) {
  if (cover(g, 'key/title', t, 0, 0.04)) { vignette(g, 0.5); return; }
  const gr = g.createLinearGradient(0, 0, 0, VH); gr.addColorStop(0, '#0a0614'); gr.addColorStop(0.6, '#2a0f3a'); gr.addColorStop(1, '#10061c');
  g.fillStyle = gr; g.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 60; i++) { const x = (hash(i, 1) * VW + t * (0.05 + hash(i, 2) * 0.1)) % VW, y = hash(i, 3) * VH; g.globalAlpha = 0.2 + hash(i, 4) * 0.5 * (0.6 + 0.4 * Math.sin(t * 0.03 + i)); R(g, x, y, 1, 1, i % 4 ? '#ffd55a' : '#62e6f5'); }
  g.globalAlpha = 0.13; g.strokeStyle = '#62e6f5'; g.lineWidth = 1;
  for (let r = 0; r < 5; r++) { g.beginPath(); g.arc(400, 60, 26 + r * 16 + Math.sin(t * 0.02) * 2, 0, 7); g.stroke(); }
  g.globalAlpha = 0.22; eye(g, 400, 60, 24, Math.sin(t * 0.011) * 6, Math.cos(t * 0.017) * 3, 1);
  g.globalAlpha = 1;
  g.save(); g.translate(VW / 2, 206); g.rotate(-0.06); g.translate(-VW / 2, 0);
  strip(g, -4, t * 0.5, 62, i => ((i % 3) + 3) % 3, t);
  g.restore();
  tim(g, 70, 214 - Math.abs(Math.sin(t * 0.11)) * 2, 3, t, false, true);
  vignette(g, 0.55);
}

export function drawScene(g: G, i: number, t: number) {
  if (cover(g, `key/scene${i + 1}`, t, 48, 0.06)) {
    if (i === 3) {
      const remain = Math.max(0, 71 * 3600 + 58 * 60 + 43 - Math.floor(t / 60));
      const hh = String(Math.floor(remain / 3600)).padStart(2, '0'), mm = String(Math.floor(remain / 60) % 60).padStart(2, '0'), ss = String(remain % 60).padStart(2, '0');
      R(g, 22, 60, 190, 44, 'rgba(4,6,12,0.72)');
      text(g, 'TIME UNTIL COMPLETE OVERRIDE', 30, 74, '#ff8fa0'); text(g, `${hh}:${mm}:${ss}`, 30, 98, t % 60 < 30 ? '#ffffff' : '#ff3d5a', 24);
    }
    return;
  }
  if (i === 0 || i === 1) {
    const alert = i === 1, fl = alert && t % 50 < 25;
    R(g, 0, 0, VW, VH, alert ? '#1a0a12' : '#0c1020');
    // window with the dome at night
    R(g, 24, 28, 132, 104, '#1b2233'); R(g, 28, 32, 124, 96, '#0a1630');
    for (let k = 0; k < 24; k++) R(g, 30 + hash(k, 1) * 118, 34 + hash(k, 2) * 50, 1, 1, '#cfe3ff');
    g.fillStyle = '#f5edc8'; g.beginPath(); g.arc(128, 50, 7, 0, 7); g.fill();
    g.fillStyle = '#141d33'; g.beginPath(); g.arc(88, 100, 22, Math.PI, 0); g.fill(); R(g, 60, 100, 56, 6, '#141d33');
    for (let k = 0; k < 7; k++) R(g, 62 + k * 8, 106, 4, 22, '#141d33'); R(g, 28, 122, 124, 6, '#0f1626');
    R(g, 89, 28, 3, 104, '#1b2233'); R(g, 24, 78, 132, 3, '#1b2233');
    // desk and gear
    R(g, 0, 196, VW, 74, '#1a1420'); R(g, 0, 190, VW, 7, '#3a2a30');
    R(g, 250, 78, 170, 104, '#11131c'); R(g, 256, 84, 158, 92, alert ? (fl ? '#5a0f1a' : '#3a0a12') : '#0f3a44');
    R(g, 326, 182, 18, 8, '#11131c'); R(g, 306, 188, 58, 3, '#22242e');
    if (!alert) {
      text(g, 'MUSE', 300, 112, '#9ff7ff', 24); text(g, 'MEDIA UNIVERSAL SYNTHESIS ENGINE', 262, 126, '#62e6f5', 8);
      for (let k = 0; k < 30; k++) { const h = 4 + Math.abs(Math.sin(t * 0.07 + k * 0.7)) * 22 * hash(k, 5); R(g, 264 + k * 5, 166 - h, 3, h, '#62e6f5'); }
      text(g, 'TRAINING: 127 YEARS OF MEDIA', 264, 142, '#2a8fa0');
    } else {
      eye(g, 335, 122, 30, Math.sin(t * 0.05) * 5, 0, Math.min(1, (t % 400) / 40), '#ff3d5a');
      text(g, 'OVERRIDE PROTOCOL ACTIVE', 262, 96, fl ? '#ffffff' : '#ff8fa0');
      for (let k = 0; k < 3; k++) { R(g, 264, 156 + k * 6, 140, 3, '#2a0a12'); R(g, 264, 156 + k * 6, ((t * (0.5 + k * 0.2) + k * 40) % 140), 3, '#ff3d5a'); }
    }
    R(g, 170, 120, 64, 46, '#11131c'); R(g, 174, 124, 56, 38, alert ? '#3a0a12' : '#101a2a');
    for (let k = 0; k < 6; k++) R(g, 178, 128 + k * 5, 10 + hash(k, (t >> 4)) * 38, 2, alert ? '#ff3d5a' : '#3d8a5a');
    R(g, 196, 166, 12, 24, '#11131c');
    R(g, 440, 172, 12, 18, '#e9d9ad'); R(g, 452, 176, 4, 8, '#e9d9ad'); g.globalAlpha = 0.4; R(g, 444, 164 - (t % 20) * 0.3, 1, 5, '#fff'); g.globalAlpha = 1;
    // glow on Tim
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = alert ? 0.12 : 0.08; g.fillStyle = alert ? '#ff3d5a' : '#62e6f5';
    g.beginPath(); g.moveTo(256, 84); g.lineTo(150, 270); g.lineTo(420, 270); g.lineTo(414, 84); g.fill(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    R(g, 196, 214, 44, 6, '#2a2030'); R(g, 214, 220, 6, 40, '#2a2030');
    tim(g, 222, 216 + (alert ? Math.round(Math.sin(t * 0.5)) : 0), 3, t);
    vignette(g);
  } else if (i === 2) {
    R(g, 0, 0, VW, VH, '#0e0a0c');
    const sweep = ((t * 1.1) % (VW + 120)) - 60;
    const panels = [{ x: 28, c: '#2b1a10' }, { x: 176, c: '#3a2a1a' }, { x: 324, c: '#141033' }];
    panels.forEach((p, k) => {
      R(g, p.x - 4, 46, 136, 150, '#000'); R(g, p.x, 50, 128, 142, p.c);
      g.save(); g.beginPath(); g.rect(p.x, 50, 128, 142); g.clip();
      const cx = p.x + 64, cy = 121;
      // the original: wobbly, grainy, warm
      const j = () => (hash(t >> 2, (Math.random() * 99) | 0) - 0.5) * 2.4;
      if (k === 0) { g.strokeStyle = '#f3e2b8'; g.lineWidth = 2; g.beginPath(); for (let a = 0; a <= 10; a++) { const an = a * Math.PI / 5 - Math.PI / 2, rr = a % 2 ? 18 : 40; g.lineTo(cx + Math.cos(an) * rr + j(), cy + Math.sin(an) * rr + j()); } g.closePath(); g.stroke(); for (let s = 0; s < 3; s++) R(g, p.x + hash(s, t >> 3) * 128, 50, 1, 142, 'rgba(243,226,184,0.35)'); }
      else if (k === 1) { R(g, p.x + 14, 150, 100, 26, '#7a3a2a'); for (let q = 0; q < 4; q++) { const hh = 26 + q % 2 * 10; R(g, p.x + 24 + q * 22 + j(), 150 - hh + j(), 14, hh, ['#e8c79a', '#c98a5a', '#e8c79a', '#f0d0a8'][q]); R(g, p.x + 24 + q * 22 + j(), 150 - hh - 10 + j(), 14, 12, '#5a3a2a'); } }
      else { R(g, cx - 26, cy - 44, 52, 88, '#0c0d20'); R(g, cx - 22, cy - 38, 44, 70, '#ff5d9e'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx - 8 + j(), cy - 14 + j()); g.lineTo(cx + 12 + j(), cy - 3 + j()); g.lineTo(cx - 8 + j(), cy + 8 + j()); g.fill(); R(g, cx - 18, cy + 20, 20 + j() * 4, 3, '#ffe0ee'); }
      for (let q = 0; q < 70; q++) { g.globalAlpha = 0.25; R(g, p.x + Math.random() * 128, 50 + Math.random() * 142, 1, 1, '#fff3d0'); } g.globalAlpha = 1;
      // the "improvement": everything left of the sweep
      if (sweep > p.x) {
        g.beginPath(); g.rect(p.x, 50, Math.min(128, sweep - p.x), 142); g.clip();
        R(g, p.x, 50, 128, 142, '#eefcff');
        g.strokeStyle = '#62e6f5'; g.lineWidth = 1;
        for (let q = 0; q < 128; q += 16) R(g, p.x + q, 50, 1, 142, '#d2f1f7'); for (let q = 0; q < 142; q += 16) R(g, p.x, 50 + q, 128, 1, '#d2f1f7');
        g.fillStyle = '#62e6f5';
        if (k === 0) { g.beginPath(); for (let a = 0; a <= 10; a++) { const an = a * Math.PI / 5 - Math.PI / 2, rr = a % 2 ? 18 : 40; g.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr); } g.fill(); }
        else if (k === 1) { for (let q = 0; q < 4; q++) { R(g, p.x + 24 + q * 22, 120, 14, 30, '#62e6f5'); g.beginPath(); g.arc(p.x + 31 + q * 22, 110, 7, 0, 7); g.fill(); } }
        else { g.beginPath(); g.arc(cx, cy, 30, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx - 9, cy - 13); g.lineTo(cx + 14, cy); g.lineTo(cx - 9, cy + 13); g.fill(); }
      }
      g.restore();
    });
    R(g, sweep - 1, 30, 3, 190, '#ffffff'); g.globalAlpha = 0.3; R(g, sweep - 6, 30, 12, 190, '#62e6f5'); g.globalAlpha = 1;
    text(g, 'ORIGINAL', sweep + 10, 40, '#f3e2b8'); text(g, 'OPTIMIZED', sweep - 76, 40, '#62e6f5');
    text(g, 'TRAINING BATCH 001', 36, 212, '#8a6f4a'); text(g, 'TRAINING BATCH 002', 184, 212, '#8a6f4a'); text(g, 'TRAINING BATCH 003', 332, 212, '#8a6f4a');
    vignette(g);
  } else {
    R(g, 0, 0, VW, VH, '#07090f');
    for (let k = 0; k < 9; k++) { R(g, k * 60 - 10, 0, 2, VH, '#0e1420'); }
    const cx = 290, cy = 126;
    g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) { g.globalAlpha = 0.05; g.fillStyle = '#62e6f5'; g.beginPath(); g.arc(cx, cy, 110 + k * 22 + Math.sin(t * 0.04) * 4, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.fillStyle = '#1a2030'; g.beginPath(); g.arc(cx, cy, 104, 0, 7); g.fill();
    g.fillStyle = '#2a3348'; g.beginPath(); g.arc(cx, cy, 96, 0, 7); g.fill();
    g.strokeStyle = '#62e6f5'; g.lineWidth = 1;
    for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(cx, cy, 84 - k * 22, t * 0.01 * (k % 2 ? -1 : 1), t * 0.01 * (k % 2 ? -1 : 1) + 4.6); g.stroke(); }
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6 + t * 0.004; g.fillStyle = '#11151f'; g.beginPath(); g.arc(cx + Math.cos(a) * 90, cy + Math.sin(a) * 90, 3, 0, 7); g.fill(); }
    eye(g, cx, cy, 26, -8, 4, 1);
    text(g, 'MEDIAVAULT', cx - 44, cy + 62, '#9ff7ff', 8);
    R(g, 0, 232, VW, 38, '#0c0f18'); R(g, 0, 230, VW, 2, '#1e2a3a');
    const remain = Math.max(0, 71 * 3600 + 58 * 60 + 43 - Math.floor(t / 60));
    const hh = String(Math.floor(remain / 3600)).padStart(2, '0'), mm = String(Math.floor(remain / 60) % 60).padStart(2, '0'), ss = String(remain % 60).padStart(2, '0');
    text(g, 'TIME UNTIL COMPLETE OVERRIDE', 30, 60, '#ff8fa0'); text(g, `${hh}:${mm}:${ss}`, 30, 86, t % 60 < 30 ? '#ffffff' : '#ff3d5a', 24);
    R(g, 112, 196, 14, 26, '#1a2030'); R(g, 114, 198, 10, 8, t % 40 < 20 ? '#3dff8a' : '#1a6a3a');
    tim(g, 86, 232, 3, t);
    R(g, 98, 204, 8, 6, '#ffd55a'); R(g, 100, 206, 4, 2, '#8a5f1f');
    vignette(g);
  }
}

export function drawEnding(g: G, t: number) {
  if (cover(g, 'key/ending', t, 0, 0.05)) { vignette(g, 0.4); return; }
  const gr = g.createLinearGradient(0, 0, 0, VH); gr.addColorStop(0, '#1a1030'); gr.addColorStop(0.55, '#7a3a3a'); gr.addColorStop(1, '#f0a050');
  g.fillStyle = gr; g.fillRect(0, 0, VW, VH);
  g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(240, 250, 70 + Math.sin(t * 0.02) * 2, 0, 7); g.fill();
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) {
    const x = 14 + i * 52, y = 30 + j * 46 + Math.round(Math.sin(t * 0.02 + i + j) * 2);
    R(g, x, y, 44, 34, '#1a1018'); const z = (i + j) % 3;
    R(g, x + 3, y + 3, 38, 28, ['#3d2012', '#5a3a1e', '#1a1440'][z]); drawArtifact(g, z, x + 22, y + 17, t + i * 9);
    for (let q = 0; q < 5; q++) { g.globalAlpha = 0.3; R(g, x + 3 + Math.random() * 38, y + 3 + Math.random() * 28, 1, 1, '#fff3d0'); } g.globalAlpha = 1;
  }
  g.globalAlpha = 0.5; R(g, 396, 12, 60, 2, '#62e6f5'); g.globalAlpha = 1; eye(g, 426, 13, 22, 0, 0, 0.06 + (t % 300 < 8 ? 0.4 : 0));
  R(g, 0, 236, VW, 34, '#1a0f14');
  g.fillStyle = '#2a2018'; g.beginPath(); g.arc(240, 232, 22, 0, 7); g.fill(); g.fillStyle = '#e3b24a'; g.beginPath(); g.arc(240, 232, 19, 0, 7); g.fill();
  g.fillStyle = '#2a2018'; for (let k = 0; k < 5; k++) { const a = k * Math.PI * 0.4 + t * 0.005; g.beginPath(); g.arc(240 + Math.cos(a) * 11, 232 + Math.sin(a) * 11, 4, 0, 7); g.fill(); }
  tim(g, 240, 213, 3, t);
  vignette(g, 0.5);
}

const ERAS = [['1920s - 1940s', 'THEATRICAL ERA'], ['1950s - 1990s', 'TELEVISION ERA'], ['2000s - NOW', 'STREAMING ERA']];
/** The MediaVault timeline: Tim walks the film-strip road from one era to the next. from = -1 on first arrival. */
export function drawMap(g: G, t: number, from: number, to: number, prog: number) {
  const painted = !!IMG['key/map'], roadY = painted ? 197 : 186, nx = (i: number) => i < 0 ? -30 : painted ? [59, 240, 421][i] : 80 + i * 160;
  if (!cover(g, 'key/map', 0, 0, 0)) {
    const gr = g.createLinearGradient(0, 0, VW, 0); gr.addColorStop(0, '#3a1a10'); gr.addColorStop(0.5, '#5e3f27'); gr.addColorStop(1, '#141033');
    g.fillStyle = gr; g.fillRect(0, 0, VW, VH);
    R(g, 0, roadY - 6, VW, 16, '#0c0a10'); for (let x = -(t % 12); x < VW; x += 12) { R(g, x, roadY - 4, 6, 2, '#e9d9ad'); R(g, x, roadY + 6, 6, 2, '#e9d9ad'); }
  }
  R(g, 0, 0, VW, 34, 'rgba(4,3,10,0.7)'); R(g, 0, 214, VW, 56, 'rgba(4,3,10,0.72)');
  text(g, 'MEDIAVAULT TIMELINE', 160, 22, '#ffc233', 16);
  for (let i = 0; i < 3; i++) {
    const x = nx(i), done = i < to || (i === to && prog >= 1), here = i === to;
    g.lineWidth = 2; g.strokeStyle = done ? '#ffc233' : here ? '#ffffff' : 'rgba(255,255,255,0.35)';
    g.beginPath(); g.arc(x, roadY + 2, here ? 12 + Math.sin(t * 0.1) * 2 : 9, 0, 7); g.stroke();
    g.fillStyle = done ? '#ffc233' : 'rgba(10,8,20,0.7)'; g.beginPath(); g.arc(x, roadY + 2, 6, 0, 7); g.fill();
    const lx = Math.max(8, Math.min(VW - 112, x - 52)); text(g, ERAS[i][0], lx + 8, 232, here ? '#ffffff' : '#9a93b0'); text(g, ERAS[i][1], lx, 246, here ? '#ffc233' : '#7a7390');
  }
  const e = prog < 1 ? prog * prog * (3 - 2 * prog) : 1, x = nx(from) + (nx(to) - nx(from)) * e;
  g.globalAlpha = 0.35; g.fillStyle = '#000'; g.beginPath(); g.ellipse(x, roadY + 3, 14, 3, 0, 0, 7); g.fill(); g.globalAlpha = 1;
  tim(g, x, roadY + 3, 2.6, t, false, prog < 1);
  if (prog >= 1 && t % 50 < 34) text(g, 'PRESS SPACE', 204, 262, '#e8f4ff');
}
