// All sound is synthesized: a small step sequencer for the music, and one-shot effects.

type Wave = OscillatorType;
interface Chan { wave: Wave; vol: number; gate: number; steps: number[]; oct?: number; cut?: number; detune?: number; chord?: boolean; vib?: boolean; }
interface Track { bpm: number; swing?: number; len: number; chans: Chan[]; kick?: number[]; snare?: number[]; hat?: number[]; crackle?: boolean; }

const NOTE: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
function n(tok: string): number {
  if (tok === '.' || tok === '') return 0;
  const m = /^([A-G]#?)(\d)$/.exec(tok); if (!m) return 0;
  return 12 * (+m[2] + 1) + NOTE[m[1]];
}
const seq = (...bars: string[]): number[] => bars.flatMap(b => { const t = b.trim().split(/\s+/); while (t.length < 16) t.push('.'); return t.map(n); });
const hits = (bars: number, ...at: number[]): number[] => { const a = Array(bars * 16).fill(0); for (let b = 0; b < bars; b++) for (const s of at) a[b * 16 + s] = 1; return a; };
const freq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

const TRACKS: Record<string, Track> = {
  title: { // the Odyssey theme: a bright, hummable adventure march
    bpm: 104, len: 128,
    kick: hits(8, 0, 8), snare: hits(8, 4, 12), hat: hits(8, 0, 2, 4, 6, 8, 10, 12, 14),
    chans: [
      { wave: 'square', vol: 0.07, gate: 2.6, cut: 3000, vib: true, steps: seq(
        'G4 . C5 . E5 . G5 . . . E5 . G5 . . .', 'A5 . G5 . D5 . . . B4 . D5 . G5 . . .',
        'E5 . A5 . C6 . . . B5 . A5 . E5 . . .', 'F5 . A5 . C6 . A5 . G5 . F5 . E5 . D5 .',
        'G4 . C5 . E5 . G5 . . . C6 . G5 . . .', 'B5 . A5 . G5 . . . D5 . G5 . B5 . . .',
        'A5 . F5 . C5 . F5 . B5 . G5 . D5 . G5 .', 'C6 . . . G5 . E5 . C5 . . . . . . .') },
      { wave: 'triangle', vol: 0.05, gate: 2.6, steps: seq(
        'G3 . C4 . E4 . G4 . . . E4 . G4 . . .', 'A4 . G4 . D4 . . . B3 . D4 . G4 . . .',
        'E4 . A4 . C5 . . . B4 . A4 . E4 . . .', 'F4 . A4 . C5 . A4 . G4 . F4 . E4 . D4 .',
        'G3 . C4 . E4 . G4 . . . C5 . G4 . . .', 'B4 . A4 . G4 . . . D4 . G4 . B4 . . .',
        'A4 . F4 . C4 . F4 . B4 . G4 . D4 . G4 .', 'C5 . . . G4 . E4 . C4 . . . . . . .') },
      { wave: 'square', vol: 0.028, gate: 0.9, cut: 1900, steps: seq(
        'C4 E4 G4 E4 C4 E4 G4 E4 C4 E4 G4 E4 C4 E4 G4 E4', 'B3 D4 G4 D4 B3 D4 G4 D4 B3 D4 G4 D4 B3 D4 G4 D4',
        'A3 C4 E4 C4 A3 C4 E4 C4 A3 C4 E4 C4 A3 C4 E4 C4', 'A3 C4 F4 C4 A3 C4 F4 C4 A3 C4 F4 C4 A3 C4 F4 C4',
        'C4 E4 G4 E4 C4 E4 G4 E4 C4 E4 G4 E4 C4 E4 G4 E4', 'B3 D4 G4 D4 B3 D4 G4 D4 B3 D4 G4 D4 B3 D4 G4 D4',
        'A3 C4 F4 C4 A3 C4 F4 C4 B3 D4 G4 D4 B3 D4 G4 D4', 'C4 E4 G4 E4 C4 E4 G4 E4 C4 E4 G4 C5 E5 . . .') },
      { wave: 'triangle', vol: 0.2, gate: 1.8, steps: seq(
        'C2 . C3 . G2 . C3 . C2 . C3 . G2 . C3 .', 'B1 . B2 . G2 . B2 . B1 . B2 . G2 . D3 .',
        'A1 . A2 . E2 . A2 . A1 . A2 . E2 . A2 .', 'F2 . F3 . C3 . F3 . F2 . F3 . C3 . F3 .',
        'C2 . C3 . G2 . C3 . C2 . C3 . G2 . C3 .', 'G2 . G3 . D3 . G3 . G2 . G3 . D3 . G3 .',
        'F2 . F3 . C3 . F3 . G2 . G3 . D3 . G3 .', 'C2 . C3 . G2 . C3 . C2 . . . G2 . B2 .') },
    ],
  },
  intro: { // under the story scenes: gentle, curious, a little uneasy
    bpm: 82, len: 64,
    chans: [
      { wave: 'triangle', vol: 0.1, gate: 3.2, steps: seq(
        'A3 . E4 . A4 . C5 . E5 . C5 . A4 . E4 .', 'F3 . C4 . F4 . A4 . C5 . A4 . F4 . C4 .',
        'C4 . G4 . C5 . E5 . G5 . E5 . C5 . G4 .', 'G3 . D4 . G4 . B4 . D5 . B4 . G4 . D4 .') },
      { wave: 'triangle', vol: 0.15, gate: 15, steps: seq('A2', 'F2', 'C3', 'G2') },
      { wave: 'sine', vol: 0.1, gate: 7, vib: true, steps: seq(
        'E5 . . . . . . . C5 . . . B4 . . .', 'A4 . . . . . . . C5 . . . . . . .',
        'G5 . . . . . . . E5 . . . D5 . . .', 'B4 . . . . . . . D5 . . . . . . .') },
    ],
  },
  z1: { // tack piano in a picture house
    bpm: 108, swing: 0.16, len: 64, crackle: true,
    chans: [
      { wave: 'triangle', vol: 0.2, gate: 2.2, steps: seq('C2 . . . . . . . G2 . . . . . . .', 'A1 . . . . . . . E2 . . . . . . .', 'D2 . . . . . . . G1 . . . . . . .', 'C2 . . . . . . . G1 . . . B1 . . .') },
      { wave: 'square', vol: 0.035, gate: 1.3, cut: 1800, chord: true, steps: seq('. . . . E3 . . . . . . . E3 . . .', '. . . . G3 . . . . . . . G3 . . .', '. . . . F#3 . . . . . . . F3 . . .', '. . . . E3 . . . . . . . F3 . . .') },
      { wave: 'square', vol: 0.035, gate: 1.3, cut: 1800, steps: seq('. . . . G3 . . . . . . . G3 . . .', '. . . . C#4 . . . . . . . C#4 . . .', '. . . . A3 . . . . . . . B3 . . .', '. . . . G3 . . . . . . . B3 . . .') },
      { wave: 'triangle', vol: 0.15, gate: 1.6, steps: seq('E5 . G5 C6 . G5 E5 . G5 . E5 C5 . E5 G5 .', 'A5 . C#6 E6 . C#6 A5 . G5 . E5 C#5 . E5 A5 .', 'F#5 . A5 D6 . A5 F#5 . F5 . G5 B5 . D6 B5 .', 'C6 . G5 E5 . G5 C6 . B5 . G5 D5 . F5 G5 .') },
      { wave: 'square', vol: 0.03, gate: 1.2, cut: 2600, steps: seq('E5 . G5 C6 . G5 E5 . G5 . E5 C5 . E5 G5 .', 'A5 . C#6 E6 . C#6 A5 . G5 . E5 C#5 . E5 A5 .', 'F#5 . A5 D6 . A5 F#5 . F5 . G5 B5 . D6 B5 .', 'C6 . G5 E5 . G5 C6 . B5 . G5 D5 . F5 G5 .') },
    ],
  },
  z2: { // prime-time theme
    bpm: 104, swing: 0.1, len: 64,
    kick: hits(4, 0, 6, 8), snare: hits(4, 4, 12), hat: hits(4, 0, 2, 4, 6, 8, 10, 12, 14),
    chans: [
      { wave: 'sawtooth', vol: 0.13, gate: 1.6, cut: 520, steps: seq('E2 . . E2 . G2 . A2 . . A2 . B2 . D3 .', 'E2 . . E2 . G2 . A2 . . D3 . B2 . A2 G2', 'A2 . . A2 . C3 . D3 . . D3 . E3 . G3 .', 'B2 . . B2 . A2 . G2 . . F#2 . B2 . D3 .') },
      { wave: 'square', vol: 0.04, gate: 1.1, cut: 1500, chord: true, steps: seq('. . G3 . . . G3 . . . G3 . . . . G3', '. . G3 . . . G3 . . . F#3 . . . . .', '. . G3 . . . G3 . . . A3 . . . . A3', '. . F#3 . . . F#3 . . . A3 . . . . .') },
      { wave: 'square', vol: 0.04, gate: 1.1, cut: 1500, steps: seq('. . B3 . . . B3 . . . B3 . . . . B3', '. . B3 . . . B3 . . . A3 . . . . .', '. . C4 . . . C4 . . . C4 . . . . C4', '. . A3 . . . A3 . . . D4 . . . . .') },
      { wave: 'triangle', vol: 0.14, gate: 2.4, steps: seq('B4 . D5 . E5 . . G5 . E5 . D5 B4 . . .', 'A4 . B4 . D5 . . E5 . . . . D5 . B4 .', 'C5 . E5 . G5 . . A5 . G5 . E5 C5 . . .', 'B4 . D5 . F#5 . . A5 . . F#5 . D5 . . .') },
    ],
  },
  z3: { // the feed never stops
    bpm: 126, len: 64,
    kick: hits(4, 0, 4, 8, 12), snare: hits(4, 4, 12), hat: hits(4, 2, 6, 10, 14),
    chans: [
      { wave: 'sawtooth', vol: 0.12, gate: 0.8, cut: 600, steps: seq('A1 A1 A2 A1 A1 A2 A1 A1 A1 A1 A2 A1 A1 A2 A1 A2', 'F1 F1 F2 F1 F1 F2 F1 F1 F1 F1 F2 F1 F1 F2 F1 F2', 'C2 C2 C3 C2 C2 C3 C2 C2 C2 C2 C3 C2 C2 C3 C2 C3', 'G1 G1 G2 G1 G1 G2 G1 G1 G1 G1 G2 G1 E2 E2 E2 E2') },
      { wave: 'square', vol: 0.045, gate: 0.7, cut: 2400, steps: seq('A4 C5 E5 A5 E5 C5 A4 C5 E5 A5 E5 C5 A4 C5 E5 A5', 'F4 A4 C5 F5 C5 A4 F4 A4 C5 F5 C5 A4 F4 A4 C5 F5', 'G4 C5 E5 G5 E5 C5 G4 C5 E5 G5 E5 C5 G4 C5 E5 G5', 'G4 B4 D5 G5 D5 B4 G4 B4 D5 G5 D5 B4 E4 G#4 B4 E5') },
      { wave: 'sawtooth', vol: 0.05, gate: 7, cut: 1300, detune: 8, steps: seq('E5 . . . . . . . C5 . . . D5 . . .', 'C5 . . . . . . . A4 . . . C5 . . .', 'E5 . . . . . . . G5 . . . E5 . . .', 'D5 . . . . . . . B4 . . . . . . .') },
    ],
  },
  end: {
    bpm: 84, len: 64,
    chans: [
      { wave: 'triangle', vol: 0.14, gate: 14, chord: true, steps: seq('C3', 'F2', 'A2', 'G2') },
      { wave: 'sawtooth', vol: 0.035, gate: 15, cut: 800, detune: 6, steps: seq('G3', 'C4', 'E4', 'D4') },
      { wave: 'triangle', vol: 0.13, gate: 4, steps: seq('E5 . . . G5 . . . C6 . . . G5 . . .', 'A5 . . . F5 . . . C5 . . . F5 . . .', 'E5 . . . A5 . . . C6 . . . B5 . A5 .', 'G5 . . . D5 . . . B4 . . . D5 . . .') },
    ],
  },
};

export class AudioSys {
  ctx: AudioContext | null = null;
  private master!: GainNode; private music!: GainNode; private sfxG!: GainNode; private musFilter!: BiquadFilterNode;
  private noise!: AudioBuffer;
  private track: Track | null = null; private trackName = ''; private step = 0; private nextT = 0; private timer = 0;
  musicVol = 0.6; sfxVol = 0.8; tempoMul = 1;
  private combo = 0; private comboT = 0;

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || (window as any).webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = 0.9;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(c.destination);
    this.musFilter = c.createBiquadFilter(); this.musFilter.type = 'lowpass'; this.musFilter.frequency.value = 18000;
    this.music = c.createGain(); this.music.gain.value = this.musicVol; this.music.connect(this.musFilter); this.musFilter.connect(this.master);
    // a short echo gives the square and triangle voices some room
    const dl = c.createDelay(1); dl.delayTime.value = 0.29; const fb = c.createGain(); fb.gain.value = 0.27; const wet = c.createGain(); wet.gain.value = 0.2;
    this.music.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(this.musFilter);
    this.sfxG = c.createGain(); this.sfxG.gain.value = this.sfxVol; this.sfxG.connect(this.master);
    const b = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.timer = window.setInterval(() => this.tick(), 25);
    if (this.trackName) { const nm = this.trackName; this.trackName = ''; this.play(nm); }
  }
  setVolumes() { if (!this.ctx) return; this.music.gain.value = this.musicVol; this.sfxG.gain.value = this.sfxVol; }
  /** muffle the music (pause menu, MUSE closing in) */
  muffle(on: boolean) { if (this.ctx) this.musFilter.frequency.setTargetAtTime(on ? 500 : 18000, this.ctx.currentTime, 0.1); }

  play(name: string) {
    if (name === this.trackName) return;
    this.trackName = name; this.track = TRACKS[name] ?? null; this.step = 0;
    if (this.ctx) this.nextT = this.ctx.currentTime + 0.08;
  }

  private tick() {
    const c = this.ctx; if (!c || !this.track || c.state !== 'running') return;
    const tr = this.track; const sp = 60 / (tr.bpm * this.tempoMul) / 4;
    if (this.nextT < c.currentTime - 0.3) this.nextT = c.currentTime + 0.05;
    while (this.nextT < c.currentTime + 0.14) {
      const s = this.step % tr.len; let t = this.nextT;
      if (tr.swing && s % 2 === 1) t += sp * tr.swing * 2;
      for (const ch of tr.chans) {
        const m = ch.steps[s]; if (!m) continue;
        this.tone(freq(m), t, ch.gate * sp, ch.wave, ch.vol, this.music, ch.cut, ch.detune, undefined, ch.vib);
        if (ch.chord) this.tone(freq(m + 7), t, ch.gate * sp, ch.wave, ch.vol * 0.7, this.music, ch.cut, ch.detune);
      }
      if (tr.kick?.[s]) this.kick(t, this.music, 0.5);
      if (tr.snare?.[s]) this.noiseHit(t, 0.12, 1800, 0.22, this.music, 'bandpass');
      if (tr.hat?.[s]) this.noiseHit(t, 0.03, 7000, 0.07, this.music, 'highpass');
      if (tr.crackle && Math.random() < 0.3) this.noiseHit(t + Math.random() * sp, 0.006, 3000, 0.05, this.music, 'highpass');
      this.nextT += sp; this.step++;
    }
  }

  private tone(f: number, t: number, dur: number, wave: Wave, vol: number, out: AudioNode, cut?: number, detune?: number, slideTo?: number, vib?: boolean) {
    const c = this.ctx!; const o = c.createOscillator(), g = c.createGain();
    o.type = wave; o.frequency.setValueAtTime(f, t); if (detune) o.detune.value = detune;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    if (vib && dur > 0.25) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(14, t + 0.22); l.connect(lg); lg.connect(o.detune); l.start(t); l.stop(t + dur + 0.02); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0005, vol * 0.35), t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    let node: AudioNode = o;
    if (cut) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cut; fl.Q.value = 1.2; o.connect(fl); node = fl; }
    node.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
  }
  private kick(t: number, out: AudioNode, vol: number) {
    const c = this.ctx!; const o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.18);
  }
  private noiseHit(t: number, dur: number, f: number, vol: number, out: AudioNode, type: BiquadFilterType, sweepTo?: number) {
    const c = this.ctx!; const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (sweepTo) fl.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }

  sfx(name: string, v = 0) {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const t = c.currentTime, o = this.sfxG;
    const T = (f: number, d: number, w: Wave, vol: number, dt = 0, slide?: number, cut?: number) => this.tone(f, t + dt, d, w, vol, o, cut, 0, slide);
    switch (name) {
      case 'jump': T(300, 0.14, 'square', 0.09, 0, 620, 2400); break;
      case 'djump': T(520, 0.13, 'square', 0.08, 0, 1040, 2800); T(780, 0.1, 'triangle', 0.08, 0.03, 1300); break;
      case 'walljump': T(380, 0.13, 'square', 0.09, 0, 760, 2400); this.noiseHit(t, 0.04, 1200, 0.1, o, 'bandpass'); break;
      case 'land': this.noiseHit(t, 0.07, 260, 0.18, o, 'lowpass'); break;
      case 'dash': this.noiseHit(t, 0.2, 3800, 0.2, o, 'bandpass', 500); T(880, 0.16, 'sawtooth', 0.07, 0, 180, 3000); break;
      case 'spark': {
        if (t - this.comboT > 1.4) this.combo = 0; this.comboT = t; const st = [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, this.combo++)];
        T(freq(79 + st), 0.16, 'triangle', 0.2); T(freq(86 + st), 0.22, 'triangle', 0.14, 0.05); break;
      }
      case 'key': [72, 76, 79, 84, 88].forEach((m, i) => { T(freq(m), 0.4, 'triangle', 0.2, i * 0.07); T(freq(m + 12), 0.4, 'square', 0.03, i * 0.07, undefined, 3000); }); break;
      case 'die': T(420, 0.38, 'sawtooth', 0.14, 0, 50, 2200); this.noiseHit(t, 0.3, 2400, 0.24, o, 'lowpass', 180); break;
      case 'respawn': T(220, 0.16, 'triangle', 0.14, 0, 660); break;
      case 'spring': T(180, 0.26, 'sine', 0.3, 0, 900); T(360, 0.2, 'triangle', 0.1, 0.02, 1500); break;
      case 'refill': T(900, 0.12, 'square', 0.07, 0, 1900, 4000); T(1350, 0.14, 'triangle', 0.1, 0.05); break;
      case 'kill': case 'stomp': this.noiseHit(t, 0.16, 4200, 0.26, o, 'highpass', 900); T(1240, 0.2, 'triangle', 0.16, 0, 320); break;
      case 'node': this.kick(t, o, 0.9); this.noiseHit(t, 0.6, 3000, 0.34, o, 'lowpass', 120); [57, 64, 69, 76].forEach((m, i) => T(freq(m), 0.9, 'sawtooth', 0.07, i * 0.03, undefined, 1800)); break;
      case 'check': T(660, 0.09, 'square', 0.08, 0, undefined, 2500); T(990, 0.14, 'square', 0.08, 0.1, undefined, 2500); break;
      case 'crack': this.noiseHit(t, 0.05, 2600, 0.1, o, 'highpass'); break;
      case 'crumble': this.noiseHit(t, 0.22, 900, 0.2, o, 'bandpass', 200); break;
      case 'msg': T(520, 0.06, 'square', 0.05, 0, undefined, 1800); T(390, 0.08, 'square', 0.05, 0.07, undefined, 1800); break;
      case 'muse': T(196, 0.2, 'sine', 0.16); T(196 * 1.5, 0.3, 'sine', 0.12, 0.09); T(196 * 2, 0.4, 'sine', 0.1, 0.18); break;
      case 'ui': T(700, 0.05, 'square', 0.07, 0, undefined, 2600); break;
      case 'start': [60, 64, 67, 72].forEach((m, i) => T(freq(m), 0.22, 'square', 0.07, i * 0.06, undefined, 2600)); break;
      case 'type': T(1500 + v * 40, 0.015, 'square', 0.02, 0, undefined, 3000); break;
      case 'exit': [72, 76, 79, 84, 79, 84, 88, 91].forEach((m, i) => T(freq(m), 0.34, 'triangle', 0.18, i * 0.09)); break;
      case 'wallStart': T(60, 1.2, 'sawtooth', 0.22, 0, 160, 700); this.noiseHit(t, 1.2, 200, 0.3, o, 'lowpass', 2400); break;
      case 'alert': T(980, 0.07, 'square', 0.07); T(980, 0.07, 'square', 0.07, 0.11); break;
      case 'overwritten': [76, 72, 69, 64, 60, 57].forEach((m, i) => T(freq(m), 0.4, 'sine', 0.2, i * 0.16)); break;
      case 'refillBack': T(1500, 0.05, 'triangle', 0.04); break;
    }
  }
}
