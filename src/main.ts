import '@fontsource/silkscreen/latin-400.css';
import '@fontsource/silkscreen/latin-700.css';
import '@fontsource/vt323/latin-400.css';
import './style.css';
import { Input, World, newWorld, respawn, step } from './sim';
import { loadAssets } from './assets';
const UW = 480, UH = 270; // UI / scene stage units
import { ZONES } from './levels';
import { Renderer, drawArtifact } from './render';
import { drawEnding, drawMap, drawScene, drawTitle } from './scenes';
import { AudioSys } from './audio';
import { ENDING, INTRO, Line, MESSAGES, ZONE_INFO } from './story';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
type State = 'title' | 'cut' | 'map' | 'card' | 'play' | 'pause' | 'clear' | 'over' | 'end';

const stage = $('stage'), cv = $<HTMLCanvasElement>('game');
const rd = new Renderer(cv);
const audio = new AudioSys();
const g = rd.g;

// ------------------------------------------------------------------ save ----
interface Save { zone: number; assist: boolean; fx: boolean; music: number; sfx: number; }
const SAVE_KEY = 'tims-media-odyssey-v2';
let save: Save = { zone: 0, assist: false, fx: false, music: 0.6, sfx: 0.8 };
try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (s && typeof s.zone === 'number') save = { ...save, ...s }; } catch { /* storage unavailable */ }
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* ignore */ } };
audio.musicVol = save.music; audio.sfxVol = save.sfx; rd.reduceFx = save.fx;

// ----------------------------------------------------------------- state ----
let state: State = 'title';
let zone = 0;
let world: World = newWorld(ZONES[0]);
let tick = 0, hitstop = 0, doneT = 0, zoneFrames = 0, cutIdx = 0;
const totals = { sparks: 0, sparkTotal: 0, keys: 0, deaths: 0, frames: 0 };
let device: 'key' | 'pad' | 'touch' = 'key';

const screens: Record<string, HTMLElement> = { title: $('s-title'), cut: $('s-cut'), card: $('s-card'), pause: $('s-pause'), clear: $('s-clear'), over: $('s-over'), end: $('s-end') };
function show(s: State) {
  state = s;
  for (const k in screens) screens[k].classList.toggle('hidden', k !== s);
  const playing = s === 'play' || s === 'pause';
  $('hud').classList.toggle('hidden', !playing);
  $('pauseBtn').classList.toggle('hidden', s !== 'play' || device !== 'touch');
  $('touch').classList.toggle('hidden', s !== 'play' || device !== 'touch');
  if (s !== 'play') { $('toast').classList.add('hidden'); }
  audio.muffle(s === 'pause' || s === 'over');
  const prim = screens[s]?.querySelector<HTMLElement>('[data-primary]'); prim?.focus({ preventScroll: true });
}

// ----------------------------------------------------------------- input ----
const keys = new Set<string>();
const touch: Record<string, boolean> = {};
const JUMP = ['Space', 'KeyZ', 'KeyK', 'KeyC'], UPKEYS = ['ArrowUp', 'KeyW'], DASH = ['ShiftLeft', 'ShiftRight', 'KeyX', 'KeyJ'];
const any = (list: string[]) => list.some(k => keys.has(k));
let pad: Input | null = null, padStartPrev = false;

// Up doubles as jump, but only when the press starts on the ground or on a wall: in mid-air it is
// just "aim up", so aiming a dash never spends the double jump by accident.
let upJump = false, upPrev = false;
function readInput(): Input {
  const upNow = any(UPKEYS), p = world.p;
  if (upNow && !upPrev) upJump = p.onGround || p.coyote > 0 || p.wallDir !== 0;
  if (!upNow) upJump = false;
  upPrev = upNow;
  const i: Input = {
    left: keys.has('ArrowLeft') || keys.has('KeyA') || !!touch.left,
    right: keys.has('ArrowRight') || keys.has('KeyD') || !!touch.right,
    up: keys.has('ArrowUp') || keys.has('KeyW') || !!touch.up,
    down: keys.has('ArrowDown') || keys.has('KeyS'),
    jump: any(JUMP) || upJump || !!touch.jump, dash: any(DASH) || !!touch.dash,
  };
  if (pad) { i.left ||= pad.left; i.right ||= pad.right; i.up ||= pad.up; i.down ||= pad.down; i.jump ||= pad.jump; i.dash ||= pad.dash; }
  return i;
}
function pollPad() {
  pad = null;
  const gp = navigator.getGamepads?.().find(p => p && p.connected);
  if (!gp) return;
  const b = (n: number) => !!gp.buttons[n]?.pressed, ax = gp.axes;
  pad = { left: ax[0] < -0.4 || b(14), right: ax[0] > 0.4 || b(15), up: ax[1] < -0.5 || b(12), down: ax[1] > 0.5 || b(13), jump: b(0), dash: b(2) || b(1) || b(5) || b(7) };
  if (pad.jump || pad.dash || pad.left || pad.right) device = 'pad';
  const start = b(9);
  if (start && !padStartPrev) { if (state === 'play') pause(); else if (state === 'pause') resume(); else primary(); }
  if (pad.jump && !padPrevJump && state !== 'play' && state !== 'pause') primary();
  padPrevJump = pad.jump; padStartPrev = start;
}
let padPrevJump = false;

addEventListener('keydown', e => {
  if (e.repeat) { if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); return; }
  audio.init(); device = 'key';
  if (state === 'play') {
    if (e.code === 'Escape' || e.code === 'KeyP') { pause(); e.preventDefault(); return; }
    if (e.code === 'KeyR') { retry(); return; }
    keys.add(e.code);
    if (e.code.startsWith('Arrow') || e.code === 'Space' || e.code === 'Tab') e.preventDefault();
  } else if (state === 'pause') {
    if (e.code === 'Escape' || e.code === 'KeyP') { resume(); e.preventDefault(); }
  } else if (e.code === 'Enter' || e.code === 'Space') {
    if (document.activeElement instanceof HTMLButtonElement && e.code === 'Enter') return; // native click
    e.preventDefault(); primary();
  } else if (e.code === 'Escape' && state === 'cut') travel(0);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); if (state === 'play') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') pause(); });
addEventListener('pointerdown', () => audio.init(), { capture: true });
addEventListener('touchstart', () => { if (device !== 'touch') { device = 'touch'; show(state); } }, { passive: true });
document.querySelectorAll<HTMLElement>('#touch button').forEach(b => {
  const k = b.dataset.k!;
  const set = (v: boolean) => (e: Event) => { e.preventDefault(); touch[k] = v; b.classList.toggle('on', v); };
  b.addEventListener('pointerdown', set(true)); b.addEventListener('pointerup', set(false));
  b.addEventListener('pointercancel', set(false)); b.addEventListener('pointerleave', set(false));
});
document.querySelectorAll('button').forEach(b => b.addEventListener('click', () => audio.sfx('ui')));
function primary() { if (state === 'map') { if (mapT > 30) startZone(mapTo, mapTo === 0); return; } screens[state]?.querySelector<HTMLButtonElement>('[data-primary]')?.click(); }
let mapFrom = -1, mapTo = 0, mapT = 0;
/** Walk Tim along the timeline to the next era, then open that zone's briefing. */
function travel(to: number) { mapFrom = to - 1; mapTo = to; mapT = 0; tick = 0; audio.play('title'); show('map'); }
cv.addEventListener('pointerdown', () => { if (state === 'map') primary(); });

// ------------------------------------------------------------------- HUD ----
const artCv = [0, 1, 2].map(i => $<HTMLCanvasElement>('art' + i));
let hudCache = '';
function updateHud() {
  const ai = Math.floor(world.ai);
  const key = `${ai}|${world.sparks}|${world.keys}|${world.deaths}|${world.nodes}|${world.frozen}`;
  if (key === hudCache) return; hudCache = key;
  $('hudAi').textContent = ai + '%'; $('hudBar').style.width = ai + '%';
  $('hudSparks').textContent = `${world.sparks}/${world.sparkTotal}`;
  $('hudTake').textContent = String(world.deaths + 1);
  $('hud').classList.toggle('danger', ai >= 80); $('hud').classList.toggle('frozen', world.frozen);
  artCv.forEach((c, i) => c.classList.toggle('got', i < world.keys));
  $('hudNodes').textContent = world.nodeTotal && world.keys >= 3 ? `KERNEL ${world.nodes}/${world.nodeTotal}` : '';
}
function paintArtifacts() {
  artCv.forEach(c => { const x = c.getContext('2d')!; x.imageSmoothingEnabled = false; x.clearRect(0, 0, 18, 18); drawArtifact(x, zone, 9, 9, 0); });
}

// toast queue
const queue: Line[] = []; let toastT = 0;
function say(lines: Line[]) { queue.push(...lines); }
function fill(s: string) {
  const j = device === 'pad' ? 'Ⓐ' : device === 'touch' ? 'JUMP' : 'SPACE';
  const d = device === 'pad' ? 'Ⓧ' : device === 'touch' ? 'DASH' : 'SHIFT or X';
  return s.replace('{JUMP}', j).replace('{DASH}', d).replace('← →', device === 'touch' ? '◀ ▶' : '← →');
}
function tickToast() {
  const el = $('toast');
  if (toastT > 0) { toastT--; if (toastT === 0) el.classList.add('hidden'); return; }
  const l = queue.shift(); if (!l) return;
  el.className = l.who === 'TIM' ? 'tim' : l.who === 'HINT' ? 'hint' : '';
  $('toastWho').textContent = l.who === 'HINT' ? 'HOW TO' : l.who;
  $('toastText').textContent = fill(l.text);
  toastT = l.who === 'HINT' ? 300 : 210;
  audio.sfx(l.who === 'MUSE' ? 'muse' : 'msg');
}
function banner(text: string) { const b = $('banner'); b.textContent = text; b.classList.remove('hidden'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; }

// ------------------------------------------------------------------ flow ----
function typeInto(el: HTMLElement, text: string, speed: number, done?: () => void) {
  const id = (typeRun = typeRun + 1); let i = 0; el.textContent = '';
  const go = () => {
    if (id !== typeRun) return;
    i = Math.min(text.length, i + speed); el.textContent = text.slice(0, i);
    if (i % 3 === 0) audio.sfx('type', i % 5);
    if (i < text.length) setTimeout(go, 22); else done?.();
  };
  typing = { el, text, done }; go();
}
let typeRun = 0; let typing: { el: HTMLElement; text: string; done?: () => void } | null = null;
function finishTyping(): boolean {
  if (!typing || typing.el.textContent === typing.text) return false;
  typeRun++; typing.el.textContent = typing.text; typing.done?.(); return true;
}

function toTitle() {
  $('btnContinue').classList.toggle('hidden', save.zone <= 0);
  $('btnContinue').textContent = `CONTINUE: ZONE ${save.zone + 1}`;
  audio.play('title'); audio.tempoMul = 1; show('title');
}
function startIntro() { cutIdx = 0; tick = 0; audio.sfx('start'); audio.play('intro'); show('cut'); showCut(); }
function showCut() {
  $('cutCount').textContent = `${cutIdx + 1} / ${INTRO.length}`;
  $('btnCutNext').textContent = cutIdx === INTRO.length - 1 ? 'ENTER MEDIAVAULT' : 'CONTINUE';
  typeInto($('cutText'), INTRO[cutIdx].text, 2);
}
function startZone(z: number, fresh = true) {
  zone = z; if (fresh && z === 0) { totals.sparks = totals.sparkTotal = totals.keys = totals.deaths = totals.frames = 0; }
  if (z > save.zone) { save.zone = z; persist(); }
  world = newWorld(ZONES[z]); world.frozen = save.assist;
  rd.setLevel(world, z); paintArtifacts(); hudCache = ''; queue.length = 0; toastT = 0; doneT = 0; zoneFrames = 0; hitstop = 0;
  const info = ZONE_INFO[z];
  $('hudZone').textContent = info.short;
  $('cardTitle').textContent = info.title; $('cardSub').textContent = info.sub; $('btnCard').textContent = info.button;
  audio.play('z' + (z + 1)); audio.tempoMul = 1;
  show('card');
  typeInto($('cardLines'), info.lines.map(l => '> ' + l).join('\n'), 2);
  $('cardLines').style.whiteSpace = 'pre-wrap';
}
function pause() {
  if (state !== 'play') return; keys.clear();
  $<HTMLInputElement>('optAssist').checked = save.assist; $<HTMLInputElement>('optFx').checked = save.fx;
  $<HTMLInputElement>('optMusic').value = String(save.music); $<HTMLInputElement>('optSfx').value = String(save.sfx);
  show('pause');
}
function resume() { world.frozen = save.assist; hudCache = ''; show('play'); }
function retry() { if (!world.p.dead && !world.done) { respawn(world); world.deaths--; world.ai = Math.max(0, world.ai - 1); rd.onEvents(world.events); world.events.length = 0; } }
function fmtTime(frames: number) { const s = Math.floor(frames / 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }

function zoneClear() {
  totals.sparks += world.sparks; totals.sparkTotal += world.sparkTotal; totals.keys += world.keys; totals.deaths += world.deaths; totals.frames += zoneFrames;
  const info = ZONE_INFO[zone];
  $('clearTitle').textContent = zone === 2 ? 'MUSE CORE HALTED' : `ZONE ${zone + 1} SECURED`;
  $('clearSub').textContent = info.clear;
  $('clearStats').innerHTML = `<span>${info.artifacts}</span><b>${world.keys}/3</b><span>Creative Sparks</span><b>${world.sparks}/${world.sparkTotal}</b><span>Takes</span><b>${world.deaths + 1}</b><span>Time</span><b>${fmtTime(zoneFrames)}</b><span>Override held at</span><b>${Math.floor(world.ai)}%</b>`;
  if (zone + 1 > save.zone && zone < 2) { save.zone = zone + 1; persist(); }
  show('clear');
}
function ending() {
  save.zone = 0; persist(); tick = 0;
  $('endTitle').textContent = ENDING.title; $('endSub').textContent = ENDING.sub; $('btnAgain').textContent = ENDING.button;
  $('endCoda').innerHTML = ENDING.coda.join('<br>');
  const saved = totals.sparks + totals.keys, all = totals.sparkTotal + 9;
  $('endStats').innerHTML = `<span>Original Media Saved</span><b>${saved} / ${all}</b><span>Takes</span><b>${totals.deaths + 3}</b><span>Time inside MediaVault</span><b>${fmtTime(totals.frames)}</b>`;
  audio.play('end'); audio.tempoMul = 1; show('end');
  typeInto($('endLines'), ENDING.lines.join('\n'), 2); $('endLines').style.whiteSpace = 'pre-wrap';
}

$('btnStart').onclick = () => { audio.init(); startIntro(); };
$('btnContinue').onclick = () => { audio.init(); audio.sfx('start'); startZone(save.zone, false); };
$('btnCutNext').onclick = () => { if (finishTyping()) return; if (++cutIdx >= INTRO.length) travel(0); else showCut(); };
$('btnCutSkip').onclick = () => travel(0);
$('btnCard').onclick = () => { typeRun++; audio.sfx('start'); show('play'); };
$('btnResume').onclick = resume;
$('btnRetry').onclick = () => { resume(); retry(); };
$('btnQuit').onclick = toTitle;
$('btnClear').onclick = () => { if (zone < 2) travel(zone + 1); else ending(); };
$('btnOver').onclick = () => startZone(zone, false);
$('btnOverAssist').onclick = () => { save.assist = true; persist(); startZone(zone, false); };
$('btnAgain').onclick = () => { startZone(0); };
$('pauseBtn').onclick = pause;
$<HTMLInputElement>('optAssist').onchange = e => { save.assist = (e.target as HTMLInputElement).checked; persist(); };
$<HTMLInputElement>('optFx').onchange = e => { save.fx = rd.reduceFx = (e.target as HTMLInputElement).checked; persist(); };
$<HTMLInputElement>('optMusic').oninput = e => { save.music = audio.musicVol = +(e.target as HTMLInputElement).value; audio.setVolumes(); persist(); };
$<HTMLInputElement>('optSfx').oninput = e => { save.sfx = audio.sfxVol = +(e.target as HTMLInputElement).value; audio.setVolumes(); audio.sfx('spark'); persist(); };

// ---------------------------------------------------------------- events ----
let warned = 0;
function handleEvents() {
  if (!world.events.length) return;
  rd.onEvents(world.events);
  const info = ZONE_INFO[zone];
  for (const e of world.events) {
    switch (e.t) {
      case 'msg': say(MESSAGES[zone][e.n ?? 0] ?? []); break;
      case 'key': audio.sfx('key'); hitstop = 10; banner(`${info.artifact.toUpperCase()} ${e.n}/3`); if (e.n === 3 && zone < 2) say([{ who: 'TIM', text: `That's all three. The way out is open.` }]); break;
      case 'kill': case 'stomp': audio.sfx(e.t); hitstop = 4; break;
      case 'node': audio.sfx('node'); hitstop = 12; banner(`KERNEL NODE ${e.n}/3`); if (e.n === 3) say([{ who: 'MUSE', text: 'Wait. My versions are better. You will see.' }, { who: 'TIM', text: 'Scan the badge. Now.' }]); break;
      case 'die': audio.sfx('die'); hitstop = 3; break;
      case 'check': audio.sfx('check'); break;
      case 'exit': audio.sfx('exit'); doneT = 1; break;
      case 'wallStart': audio.sfx('wallStart'); audio.tempoMul = 1.14; banner('THE MERGE'); break;
      case 'overwritten': audio.sfx('overwritten'); show('over'); break;
      default: audio.sfx(e.t);
    }
  }
  world.events.length = 0;
}

// ------------------------------------------------------------------ loop ----
let last = performance.now(), acc = 0;
function frame(now: number) {
  const dt = Math.min(100, now - last); last = now;
  pollPad();
  if (state === 'play') {
    acc += dt; let n = 0;
    while (acc >= 1000 / 60 && n < 5 && state === 'play') {
      acc -= 1000 / 60; n++;
      if (hitstop > 0) { hitstop--; continue; }
      step(world, readInput()); zoneFrames++;
      handleEvents(); tickToast();
      if (world.wallOn && world.wallX >= world.lvl.chaseEnd - 41) audio.tempoMul = 1;
      const w10 = Math.floor(world.ai / 10);
      if (w10 !== warned) { if (w10 > warned && (w10 === 6 || w10 === 8 || w10 === 9) && !world.frozen) say([{ who: 'MUSE', text: `Override at ${w10 * 10}%. Optimization proceeding.` }]); warned = w10; }
      if (doneT > 0 && ++doneT > 80) { zoneClear(); }
    }
    if (acc > 200) acc = 0;
    rd.draw(world); updateHud();
  } else if (state === 'pause' || state === 'clear' || state === 'over' || state === 'card') {
    rd.draw(world, true);
  } else {
    tick++;
    g.setTransform(cv.width / UW, 0, 0, cv.width / UW, 0, 0); g.imageSmoothingEnabled = false;
    if (state === 'map') { mapT += dt / (1000 / 60); drawMap(g, tick, mapFrom, mapTo, Math.min(1, mapT / 170)); if (mapT > 300) startZone(mapTo, mapTo === 0); }
    else if (state === 'title') drawTitle(g, tick);
    else if (state === 'cut') { g.fillStyle = '#000'; g.fillRect(0, 0, UW, UH); g.save(); g.translate(0, -48); drawScene(g, cutIdx, tick); g.restore(); }
    else if (state === 'end') drawEnding(g, tick);
  }
  requestAnimationFrame(frame);
}

function resize() {
  const u = Math.min(innerWidth / UW, innerHeight / UH);
  document.documentElement.style.setProperty('--u', (u >= 2 ? Math.floor(u * 4) / 4 : u) + 'px');
}
addEventListener('resize', resize); resize();

// deep links for testing: ?zone=2 jumps straight in
const qs = new URLSearchParams(location.search);
(window as any).__tmo = {
  get world() { return world; }, get state() { return state; }, startZone, keys, rd, audio, show, travel,
  /** dev only: replay a solver route up to a decision index and freeze there for a screenshot */
  async demo(z: number, upto: number) {
    const r = await (await fetch(`/tools/replays/zone${z + 1}.json`)).json();
    startZone(z, true); world.solver = true; world.openGates = 99;
    for (let d = 0; d < Math.min(upto, r.seq.length); d++) { const a = r.acts[r.seq[d]]; for (let i = 0; i < r.hold; i++) step(world, { left: a.dir < 0, right: a.dir > 0, up: a.dy < 0, down: false, jump: a.jump === 1 || (a.jump === 2 && i > 0), dash: a.dash && i < 3 }); }
    rd.snap(world); state = 'pause'; for (const k in screens) screens[k].classList.add('hidden'); $('hud').classList.remove('hidden'); updateHud();
    return { len: r.seq.length, x: world.p.x / 16, y: world.p.y / 16, dead: world.p.dead };
  },
};
if (qs.has('zone')) { startZone(Math.max(0, Math.min(2, +qs.get('zone')! - 1)), true); if (qs.has('go')) show('play'); }
else toTitle();
document.fonts?.ready.then(() => { hudCache = ''; });
loadAssets().then(() => { if (state !== 'title' && state !== 'cut' && state !== 'end' && state !== 'map') rd.setLevel(world, zone); });
requestAnimationFrame(frame);
void stage;
