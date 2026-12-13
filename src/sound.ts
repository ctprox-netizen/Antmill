// Sound effects. The battle's are made on the spot with Web Audio: blade swings, blows, bowstrings, bones, the general's horn.
// The menus' are short recorded clicks and knocks (public/assets/sfx), loaded once the first tap wakes the audio.
// The browser only lets sound start after a tap or key, so the audio context waits for the first one.
import type { BattleEvent, Battle } from './battle.ts';
import { UNITS } from './data.ts';

const KEY = 'isles-mute';
const XBOWS = new Set(['crossbow', 'arbalest', 'repeater', 'heroXbow']);
/** The menu sounds: a plain press, a menu opening and closing, a choice made, a step back, a refusal, a tab, a thing picked. */
export type UiSound = 'click' | 'open' | 'close' | 'ok' | 'cancel' | 'error' | 'tab' | 'item';
const UI_SOUNDS: UiSound[] = ['click', 'open', 'close', 'ok', 'cancel', 'error', 'tab', 'item'];
const UI_VOL = 0.8; // the clips are evened to one quiet level; this keeps them under the battle

export class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private last = new Map<string, number>(); // when each kind of sound last played, so a melee of thirty is not thirty swings at once
  private clips = new Map<UiSound, AudioBuffer>();
  /** When a menu sound last played (ms): the catch-all press sound keeps quiet when a more particular one has just played. */
  uiAt = -1;
  muted = localStorage.getItem(KEY) === '1';

  constructor() {
    const wake = () => this.wake();
    for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, wake, { once: false, passive: true });
  }

  private wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    const n = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, n, n);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const ctx = this.ctx;
    for (const name of UI_SOUNDS) {
      fetch(`${import.meta.env.BASE_URL}assets/sfx/ui-${name}.mp3`).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
        .then((buf) => { this.clips.set(name, buf); }).catch(() => { /* no sound is better than a broken menu */ });
    }
  }

  /** One menu sound. */
  ui(name: UiSound) {
    this.uiAt = performance.now();
    const buf = this.clips.get(name);
    if (!buf || !this.ready(`ui-${name}`, 0.04)) return;
    const c = this.ctx!, src = c.createBufferSource(), g = c.createGain();
    src.buffer = buf; g.gain.value = UI_VOL;
    src.connect(g).connect(this.master!);
    src.start();
  }

  toggle() {
    this.muted = !this.muted;
    localStorage.setItem(KEY, this.muted ? '1' : '0');
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  /** May this kind of sound play now? At most one per `gap` seconds. */
  private ready(kind: string, gap: number) {
    if (!this.ctx || this.muted) return false;
    const t = this.ctx.currentTime;
    if (t - (this.last.get(kind) ?? -1) < gap) return false;
    this.last.set(kind, t);
    return true;
  }

  /** A burst of filtered noise: whooshes, thuds, rattles. */
  private hiss(dur: number, freq: number, q: number, vol: number, type: BiquadFilterType = 'bandpass', sweepTo?: number, delay = 0) {
    const c = this.ctx!, t = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter();
    f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t, Math.random() * 0.5, dur + 0.05);
  }

  /** A plain tone with a quick fall: bowstrings, clanks, drums, the horn. */
  private tone(type: OscillatorType, from: number, to: number, dur: number, vol: number, delay = 0, vibrato = 0) {
    const c = this.ctx!, t = c.currentTime + delay;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.05, dur / 4));
    g.gain.setValueAtTime(vol, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (vibrato) {
      const lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = 5; lg.gain.value = vibrato;
      lfo.connect(lg).connect(o.frequency);
      lfo.start(t); lfo.stop(t + dur);
    }
    o.connect(g).connect(this.master!);
    o.start(t); o.stop(t + dur + 0.05);
  }

  swing(heavy = false) { if (this.ready('swing', 0.06)) this.hiss(heavy ? 0.32 : 0.18, heavy ? 500 : 1400, 1.2, heavy ? 0.35 : 0.18, 'bandpass', heavy ? 180 : 600); }
  hit(heavy = false) {
    if (!this.ready('hit', 0.05)) return;
    this.hiss(heavy ? 0.18 : 0.09, heavy ? 300 : 900, 0.8, heavy ? 0.45 : 0.22, 'lowpass');
    if (heavy) this.tone('triangle', 160, 60, 0.18, 0.25);
  }
  shoot(crossbow = false) {
    if (!this.ready('shoot', 0.07)) return;
    this.tone('triangle', crossbow ? 420 : 300, crossbow ? 200 : 160, crossbow ? 0.08 : 0.12, 0.18); // the string
    this.hiss(0.22, 3000, 1, 0.08, 'bandpass', 1200, 0.02); // the shaft through the air
  }
  bones() { if (this.ready('bones', 0.08)) for (let i = 0; i < 3; i++) this.hiss(0.05, 2200 + Math.random() * 1500, 6, 0.16, 'bandpass', undefined, i * 0.045); }
  fallAlly() { if (this.ready('fall', 0.1)) this.hiss(0.3, 250, 0.7, 0.3, 'lowpass', 90); }
  rise() { if (this.ready('rise', 0.4)) this.hiss(0.6, 200, 0.5, 0.2, 'lowpass', 600); }
  drum() { if (this.ready('drum', 1)) for (let i = 0; i < 3; i++) this.tone('sine', 90, 45, 0.35, 0.5, i * 0.42); }
  horn() { if (this.ready('horn', 1)) { this.tone('sawtooth', 110, 104, 1.6, 0.16, 0, 1.5); this.tone('sawtooth', 165, 156, 1.6, 0.08, 0.02, 1.5); } }
  sweep() { if (this.ready('sweep', 0.3)) { this.hiss(0.45, 700, 1, 0.5, 'bandpass', 150); this.tone('triangle', 120, 50, 0.3, 0.3, 0.1); } }
  windup() { if (this.ready('windup', 0.3)) this.hiss(0.8, 200, 2, 0.12, 'bandpass', 900); }
  gallop() { if (this.ready('gallop', 0.5)) for (let i = 0; i < 6; i++) this.tone('sine', 120, 60, 0.08, 0.3, i * 0.13); }
  clank() { if (this.ready('clank', 0.2)) { this.tone('square', 900, 700, 0.12, 0.08); this.tone('triangle', 1300, 1100, 0.2, 0.08, 0.01); } }
  shatter() { if (this.ready('shatter', 0.5)) { this.hiss(0.4, 400, 0.6, 0.45, 'lowpass', 120); this.bones(); } }
  perk() { if (this.ready('perk', 0.3)) this.tone('triangle', 660, 880, 0.15, 0.1); }
  /** A sealed find opening: a rattle, then a rising shimmer, brighter for a better find. */
  reveal(tier: number) { this.hiss(0.35, 1800, 3, 0.12, 'bandpass', 3800); [784, 988, 1175, 1568].slice(0, 2 + tier).forEach((f, i) => this.tone('triangle', f, f, 0.4, 0.1, 0.32 + i * 0.07)); }
  /** A skill learned: a short bright chord. */
  learned() { [523, 784, 1047].forEach((f, i) => this.tone('triangle', f, f * 1.01, 0.5, 0.12, i * 0.05)); this.hiss(0.5, 3000, 2, 0.06, 'highpass'); }
  win() { if (this.ready('end', 1)) [523, 659, 784].forEach((f, i) => this.tone('triangle', f, f, 0.35, 0.18, i * 0.14)); }
  lose() { if (this.ready('end', 1)) [392, 330, 262].forEach((f, i) => this.tone('triangle', f, f * 0.98, 0.45, 0.16, i * 0.2)); }

  /** The sound of one thing that happened in a battle. */
  event(e: BattleEvent, b: Battle) {
    if (!this.ctx || this.muted) return;
    const u = 'id' in e ? b.units.find((x) => x.id === e.id) : undefined;
    switch (e.type) {
      case 'attack': this.swing(!!u && (u.kind === 'general' || !!UNITS[u.kind].cleave)); break;
      case 'shoot': this.shoot(!!u && XBOWS.has(u.kind)); break;
      case 'hit': this.hit(e.dmg >= 20 && !e.ranged); break;
      case 'fall': if (u?.side === 'enemy') this.bones(); else this.fallAlly(); break;
      case 'rise': this.rise(); break;
      case 'perk': case 'relic': this.perk(); break;
      case 'fog': if (e.last && b.boss) this.drum(); break;
      case 'boss':
        if (e.move === 'windup') this.windup();
        else if (e.move === 'sweep') this.sweep();
        else if (e.move === 'charge') this.gallop();
        else if (e.move === 'stopped') this.clank();
        else if (e.move === 'rage') this.shatter();
        else if (e.move === 'horn') this.horn();
        break;
      case 'end': if (e.won) this.win(); else this.lose(); break;
    }
  }
}
