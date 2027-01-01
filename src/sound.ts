// Sound effects. The battle's are made on the spot with Web Audio: blade swings, blows, bowstrings, bones, the general's horn.
// The menus' are short recorded clicks and knocks (public/assets/sfx), loaded once the first tap wakes the audio.
// The browser only lets sound start after a tap or key, so the audio context waits for the first one.
import type { BattleEvent, Battle } from './battle.ts';
import { foeKinds, UNITS, type Realm, type UnitKind } from './data.ts';
import { weaponOf } from './figure.ts';

/** The dead fall to bones; men fall as men. */
const DEAD = new Set<UnitKind>(foeKinds('dead'));
const KEY = 'isles-mute';
const VOL_KEY = 'isles-vol';
/** Settings volumes: master, title music, regional map music, UI and battle. 0 to 1. */
export type VolumeKey = 'master' | 'music' | 'map' | 'ui' | 'battle';
const VOL_DEFAULT: Record<VolumeKey, number> = { master: 1, music: 0.2, map: 0.2, ui: 1, battle: 1 };
/** A realm's map theme, or 4장's own two: the crossing to the shore and the siege of the keep. */
export type Track = Realm | 'crown' | 'crownSiege' | 'crownClash' | 'crownCoast' | 'crownConvoy' | 'crownStreet' | 'crownThrone' | 'crownEnding' | 'crownHome';
const MAP_TRACKS: Record<Track, string> = {
  dead: 'Cold Archipelago.ogg',
  bandits: 'Stalkers of the Green.ogg', // 검은까마귀 도적단 (보스전도 같은 곡)
  pirates: 'Island Raid.ogg', // 붉은돛 해적단 (보스전도 같은 곡)
  north: 'Frozen fjord path.ogg',
  south: 'Caravan of the Southern Wind.ogg',
  west: 'Iron Banner March.ogg',
  white: 'Alpine Passes.ogg',
  lion: 'Feudal March.ogg',
  wolf: 'Gathering of the Horde.ogg',
  crown: 'The Conquest of the Tide.ogg',
  crownSiege: 'Siege of the Iron Keep.ogg',
  crownClash: 'Clash Beneath the Crown.ogg', // 4장 능선 대회전
  // 4장's other fields and the two endings: each its own piece once its file is in; till then the fallback below plays
  crownCoast: 'Siege of the Iron Keep.ogg', // 1 해안 상륙
  crownConvoy: 'Mist Ambush.ogg', // 2 숲길 호송
  crownStreet: 'Embers of the Capital.ogg', // 4 왕도 시가전
  crownThrone: "The King's Last Stand.ogg", // 5 왕궁 결전
  crownEnding: 'First Light on the Ruins.ogg', // 진 엔딩 (4장)
  crownHome: 'Island Harbor at Dusk.ogg', // 3장에서 마무리한 엔딩
};
/** What plays while a track's own file is missing. */
const MAP_TRACK_FALLBACK: Partial<Record<Track, Track>> = { crownConvoy: 'crownSiege', crownStreet: 'crownSiege', crownThrone: 'crownSiege', crownEnding: 'crown', crownHome: 'crown' };
// Alpine Passes is -17.8 LUFS versus the former west track at -14.3 LUFS.
// +2.9 dB brings them close while leaving peak headroom and preserving the shared music slider.
// Feudal March is -15.4 LUFS: +0.7 dB brings it level with the other map tracks (about -14.7 LUFS).
// Gathering of the Horde is -13.9 LUFS: -0.8 dB brings it to the same level.
// Embers of the Capital is -15.9 LUFS: +1.3 dB brings it level with the other 4장 tracks (about -14.6 LUFS).
const MAP_TRACK_GAIN: Partial<Record<Track, number>> = { white: 1.4, lion: 1.08, wolf: 0.91, crownStreet: 1.16 };
const XBOWS = new Set(['crossbow', 'arbalest', 'siegeArbalest', 'repeater', 'heroXbow', 'ironRetainer', 'ironOathguard', 'ironHouseGuard','whiteXbow','whitePavise','whiteVeteranXbow','marshCrossbow']);
/** The menu sounds: a plain press, a menu opening and closing, a choice made, a step back, a refusal, a tab, a thing picked. */
export type UiSound = 'click' | 'open' | 'close' | 'ok' | 'cancel' | 'error' | 'tab' | 'item';
const UI_SOUNDS: UiSound[] = ['click', 'open', 'close', 'ok', 'cancel', 'error', 'tab', 'item'];
const UI_VOL = 0.8; // the clips are evened to one quiet level; this keeps them under the battle
/** The battle's recorded sounds and how many takes of each (b-<name><n>.mp3): one take is picked at random each time. */
const BATTLE: Record<string, number> = { sword: 6, spear: 5, great: 6, bow: 3, xbow: 5, throw: 4, hit: 6, heavy: 6, block: 6, break: 3, fall: 6, bones: 5, gallop: 3, cry: 3,
  dead: 3, bandits: 3, pirates: 2, south: 2, west: 2, white: 3, lion: 2, windup: 2, clank: 4, cannon: 3, chip: 3, stone: 2, // each host's entrance, the bosses, the fields of their own
  horn: 3, drum: 2, win: 2, lose: 2, promote: 2, perk: 1, box: 2 };
/** The takes that say a blow went home: they have their own share of BUSY, so a cloud of swings never silences them. */
const STRUCK = new Set(['hit', 'heavy', 'block', 'break', 'fall', 'bones']);
/** Swings and shots, the other crowd. Anything else is a moment of its own and always heard. */
const SWUNG = new Set(['sword', 'spear', 'great', 'bow', 'xbow', 'throw', 'gallop']);
/** How loud each is played (the takes are evened to one level, three times the older war cries'). */
const TAKE_VOL = { swing: 0.28, shot: 0.3, bolt: 0.2, hit: 0.34, heavy: 0.5, block: 0.32, break: 0.5, fall: 0.36, bones: 0.3, charge: 0.34, hooves: 0.13,
  dead: 0.4, bandits: 0.2, pirates: 0.2, south: 0.22, west: 0.34, white: 0.4, lion: 0.22, windup: 0.6, rage: 0.75, clank: 0.24, cannon: 0.7, far: 0.22, chip: 0.24, stone: 0.5, sweep: 0.5, rope: 0.3,
  horn: 0.3, drum: 0.7, win: 0.3, lose: 0.4, promote: 0.26, perk: 0.16, box: 0.3 };
/** 진형 명령 음성 (v-form-<formation>.mp3): one voice at a time, the same line not again till it has finished. */
const VOICE_FORMS = ['base', 'square'] as const;
const VOICE_VOL = 0.9, VOICE_GAP = 0.15; // the clips are evened to one level a little over the battle; a short rest after each
const BUSY = 3, TAKE_GAP = 0.25; // a melee of thirty is three blades heard, each sound at most four times a second
const THRUST = new Set(['spear', 'pike']), GREAT = new Set(['greatsword', 'bigaxe', 'warhammer', 'halberd']), BOWS = new Set(['bow', 'longbow']), THROWN = new Set(['javelins', 'axes']);

export class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicFade: GainNode | null = null;
  private musicBuffer: AudioBuffer | null = null;
  private musicSource: AudioBufferSourceNode | null = null;
  private musicRequested = false;
  private musicLoading = false;
  private mapBuffers = new Map<Track, AudioBuffer>();
  private mapLoading = new Set<Track>();
  private mapMissing = new Set<Track>(); // tracks whose file is not there (yet): their fallback plays
  private mapRequested: Track | null = null;
  private mapActive: { realm: Track; source: AudioBufferSourceNode; gain: GainNode } | null = null;
  private bus: Partial<Record<Exclude<VolumeKey, 'master'>, GainNode>> = {};
  readonly vol: Record<VolumeKey, number> = { ...VOL_DEFAULT, ...(() => { try { const saved = JSON.parse(localStorage.getItem(VOL_KEY) ?? '{}') as Partial<Record<VolumeKey, number>>; const music = saved.music ?? saved.map ?? VOL_DEFAULT.music; return { ...saved, music, map: music }; } catch { return {}; } })() };
  private noise: AudioBuffer | null = null;
  private last = new Map<string, number>(); // when each kind of sound last played, so a melee of thirty is not thirty swings at once
  private clips = new Map<UiSound, AudioBuffer>();
  private takes = new Map<string, AudioBuffer[]>();
  private voices = new Map<string, AudioBuffer>();
  private voice: { src: AudioBufferSourceNode; name: string; until: number } | null = null;
  private playing = [0, 0, 0]; // recorded swings and shots, and blows, sounding now: never more than BUSY of either at once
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
    this.master.connect(this.ctx.destination);
    this.musicFade = this.ctx.createGain();
    this.musicFade.gain.value = 0;
    this.musicFade.connect(this.master);
    for (const k of ['music', 'map', 'ui', 'battle'] as const) {
      const g = this.ctx.createGain();
      g.connect(k === 'music' ? this.musicFade : this.master);
      this.bus[k] = g;
    }
    this.applyVolume();
    const n = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, n, n);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const ctx = this.ctx;
    void this.loadMusic(ctx);
    for (const name of UI_SOUNDS) {
      fetch(`${import.meta.env.BASE_URL}assets/sfx/ui-${name}.mp3`).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
        .then((buf) => { this.clips.set(name, buf); }).catch(() => { /* no sound is better than a broken menu */ });
    }
    for (const name of VOICE_FORMS) {
      fetch(`${import.meta.env.BASE_URL}assets/sfx/v-form-${name}.mp3`).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
        .then((buf) => { this.voices.set(name, buf); }).catch(() => { /* the war cry stands in */ });
    }
    for (const [name, n] of Object.entries(BATTLE)) {
      const list: AudioBuffer[] = [];
      this.takes.set(name, list);
      for (let i = 1; i <= n; i++) {
        fetch(`${import.meta.env.BASE_URL}assets/sfx/b-${name}${i}.mp3`).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
          .then((buf) => { list.push(buf); }).catch(() => { /* the made-up sound stands in */ });
      }
    }
  }

  /** One take of a recorded battle sound, a little higher or lower each time so a melee does not sound like a loop. False if none is loaded yet. */
  private take(name: string, vol: number, spread = 0.08, rate = 1, delay = 0) { // rate: lower and slower, or higher and quicker, than recorded
    const list = this.takes.get(name);
    if (!list?.length) return false;
    const lane = STRUCK.has(name) ? 1 : SWUNG.has(name) ? 0 : 2;
    if ((lane < 2 && this.playing[lane] >= BUSY) || (!delay && !this.ready(`take-${name}`, TAKE_GAP))) return true; // held back, but not to be stood in for by the made-up one
    const c = this.ctx!, src = c.createBufferSource(), g = c.createGain();
    src.buffer = list[Math.floor(Math.random() * list.length)];
    src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * spread);
    g.gain.value = vol;
    src.connect(g).connect(this.bus.battle!);
    this.playing[lane]++;
    src.onended = () => { this.playing[lane]--; };
    src.start(c.currentTime + delay);
    return true;
  }

  /** One menu sound. */
  ui(name: UiSound) {
    this.uiAt = performance.now();
    const buf = this.clips.get(name);
    if (!buf || !this.ready(`ui-${name}`, 0.04)) return;
    const c = this.ctx!, src = c.createBufferSource(), g = c.createGain();
    src.buffer = buf; g.gain.value = UI_VOL;
    src.connect(g).connect(this.bus.ui!);
    src.start();
  }

  /** Load the title theme once after the first user gesture unlocks Web Audio. */
  private async loadMusic(ctx: AudioContext) {
    if (this.musicLoading) return;
    this.musicLoading = true;
    try {
      const url = `${import.meta.env.BASE_URL}assets/music/Rise%20and%20Fall%20of%20Kingdoms.ogg`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Title music unavailable (${response.status})`);
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      if (this.ctx !== ctx) return;
      this.musicBuffer = buffer;
      if (this.musicRequested) { this.startMusicLoop(); this.fadeMusic(1, 1.4); }
    } catch { /* the game remains playable when the optional music asset is absent */ }
  }

  /** Load one regional map theme after Web Audio has been unlocked by a user gesture. */
  private async loadMapMusic(ctx: AudioContext, realm: Track) {
    if (this.mapLoading.has(realm) || this.mapBuffers.has(realm)) return;
    this.mapLoading.add(realm);
    try {
      const url = `${import.meta.env.BASE_URL}assets/music/${encodeURIComponent(MAP_TRACKS[realm])}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Map music unavailable (${response.status})`);
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      if (this.ctx !== ctx) return;
      this.mapBuffers.set(realm, buffer);
      if (this.mapRequested === realm) this.startMapLoop(realm);
    } catch { // missing optional music never blocks the game: a track still to come gives way to its fallback
      this.mapLoading.delete(realm);
      const alt = MAP_TRACK_FALLBACK[realm];
      if (alt && this.ctx === ctx) { this.mapBuffers.delete(realm); this.mapMissing.add(realm); if (this.mapRequested === realm) this.mapMusicIn(alt); }
    }
    finally { this.mapLoading.delete(realm); }
  }

  private rampGain(gain: GainNode, target: number, seconds: number) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(target, now + seconds);
  }

  private startMapLoop(realm: Track) {
    if (!this.ctx || !this.bus.map) return;
    if (this.mapActive?.realm === realm) {
      this.rampGain(this.mapActive.gain, MAP_TRACK_GAIN[realm] ?? 1, 1.8);
      return;
    }
    const buffer = this.mapBuffers.get(realm);
    if (!buffer) return;
    const previous = this.mapActive;
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    gain.gain.value = 0;
    source.connect(gain).connect(this.bus.map);
    source.start();
    this.mapActive = { realm, source, gain };
    this.rampGain(gain, MAP_TRACK_GAIN[realm] ?? 1, 1.8);
    if (previous) {
      this.rampGain(previous.gain, 0, 1.8);
      try { previous.source.stop(this.ctx.currentTime + 1.85); } catch { /* already stopped */ }
    }
  }

  /** Start or crossfade to the map theme for the current realm. */
  mapMusicIn(realm: Track) {
    if (this.mapMissing.has(realm)) realm = MAP_TRACK_FALLBACK[realm] ?? realm; // known missing: straight to its fallback
    this.mapRequested = realm;
    this.wake();
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
    if (!this.ctx) return;
    if (this.mapBuffers.has(realm)) this.startMapLoop(realm);
    else void this.loadMapMusic(this.ctx, realm);
  }

  /** Fade the regional map theme out when leaving the route map. */
  mapMusicOut() {
    this.mapRequested = null;
    const active = this.mapActive;
    if (!active || !this.ctx) return;
    this.mapActive = null;
    this.rampGain(active.gain, 0, 1.4);
    try { active.source.stop(this.ctx.currentTime + 1.45); } catch { /* already stopped */ }
  }

  private startMusicLoop() {
    if (!this.ctx || !this.musicBuffer || !this.bus.music || this.musicSource) return;
    const source = this.ctx.createBufferSource();
    source.buffer = this.musicBuffer;
    source.loop = true;
    source.connect(this.bus.music);
    source.onended = () => { if (this.musicSource === source) this.musicSource = null; };
    source.start();
    this.musicSource = source;
  }

  private fadeMusic(target: number, seconds: number) {
    const gain = this.musicFade?.gain, ctx = this.ctx;
    if (!gain || !ctx) return;
    const now = ctx.currentTime;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(target, now + seconds);
  }

  /** Fade the main-menu theme in; audio starts only after the browser's first user gesture. */
  musicIn() {
    this.musicRequested = true;
    this.wake();
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
    if (this.musicBuffer) { this.startMusicLoop(); this.fadeMusic(1, 1.4); }
  }

  /** Fade the main-menu theme out when leaving the menu for gameplay. */
  musicOut() {
    this.musicRequested = false;
    this.fadeMusic(0, 1.1);
  }

  /** Set one slider (0 to 1) and keep it for next time. */
  setVolume(k: VolumeKey, v: number) {
    this.vol[k] = Math.min(1, Math.max(0, v));
    if (k === 'music' || k === 'map') this.vol.music = this.vol.map = this.vol[k];
    localStorage.setItem(VOL_KEY, JSON.stringify(this.vol));
    this.applyVolume();
  }
  /** 백그라운드 음소거: while the game is not in front (another window, a hidden tab), nothing plays. On unless turned off. */
  bgMute = localStorage.getItem('isles-bgmute') !== '0';
  private away = false;
  setBgMute(on: boolean) { this.bgMute = on; localStorage.setItem('isles-bgmute', on ? '1' : '0'); this.applyVolume(); }
  setAway(away: boolean) { this.away = away; this.applyVolume(); }
  private applyVolume() {
    if (!this.master) return;
    this.master.gain.value = this.muted || (this.bgMute && this.away) ? 0 : 0.5 * this.vol.master;
    for (const k of ['music', 'map', 'ui', 'battle'] as const) if (this.bus[k]) this.bus[k]!.gain.value = this.vol[k];
  }
  /** Where the battle screen's own little clash sounds go: the battle slider and the master (so 0 or 음소거 silences them). */
  get battleOut() { return this.ctx && this.bus.battle && !this.muted ? { ctx: this.ctx, out: this.bus.battle } : null; }

  toggle() {
    this.muted = !this.muted;
    localStorage.setItem(KEY, this.muted ? '1' : '0');
    this.applyVolume();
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
    src.connect(f).connect(g).connect(this.bus.battle!);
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
    o.connect(g).connect(this.bus.battle!);
    o.start(t); o.stop(t + dur + 0.05);
  }

  swing(heavy = false, weapon = '') {
    if (!this.ready('swing', 0.15)) return;
    const name = heavy || GREAT.has(weapon) ? 'great' : THRUST.has(weapon) ? 'spear' : 'sword';
    if (!this.take(name, TAKE_VOL.swing)) this.hiss(heavy ? 0.32 : 0.18, heavy ? 500 : 1400, 1.2, heavy ? 0.35 : 0.18, 'bandpass', heavy ? 180 : 600);
  }
  /** 함포 사격: a far gun's thump, then the shot landing: a deep crack and earth thrown up */
  cannon() {
    if (!this.ready('cannon', 0.4) || this.take('cannon', TAKE_VOL.cannon)) return;
    this.tone('sine', 72, 30, 0.7, 0.55); this.hiss(0.9, 260, 0.6, 0.5, 'lowpass', 80);
    this.tone('triangle', 140, 45, 0.35, 0.3, 0.02); this.hiss(0.4, 1400, 0.7, 0.18, 'bandpass', 400, 0.03);
  }
  /** 함포 사격: the gun far off over the water, as the circle is marked */
  cannonFar() { if (this.ready('cannonFar', 1) && !this.take('cannon', TAKE_VOL.far, 0.04, 0.55)) { this.tone('sine', 55, 40, 0.5, 0.18); this.hiss(0.6, 180, 0.6, 0.12, 'lowpass', 90); } }
  /** 세력 고유 전투: a stone or cart struck */
  chip(stone: boolean) { if (this.ready('chip', 0.12) && !this.take(stone ? 'chip' : 'block', TAKE_VOL.chip, 0.08, stone ? 1 : 0.8)) this.hiss(0.08, stone ? 2600 : 1100, 1.2, 0.14, 'bandpass'); }
  /** 묘지 정화: the dread deepens — the funeral bell, lower */
  dread() { this.bell(82, 0.2, 3.6); this.hiss(2.2, 220, 0.7, 0.06, 'lowpass', 90, 0.1); }
  hit(heavy = false) {
    if (!this.ready('hit', 0.05) || this.take(heavy ? 'heavy' : 'hit', heavy ? TAKE_VOL.heavy : TAKE_VOL.hit)) return;
    this.hiss(heavy ? 0.18 : 0.09, heavy ? 300 : 900, 0.8, heavy ? 0.45 : 0.22, 'lowpass');
    if (heavy) this.tone('triangle', 160, 60, 0.18, 0.25);
  }
  shoot(crossbow = false, weapon = '') {
    if (!this.ready('shoot', 0.15)) return;
    if (BOWS.has(weapon) && this.take('bow', TAKE_VOL.shot)) return;
    if (crossbow && this.take('xbow', TAKE_VOL.bolt)) return;
    if (THROWN.has(weapon) && this.take('throw', TAKE_VOL.shot)) return;
    this.tone('triangle', crossbow ? 420 : 300, crossbow ? 200 : 160, crossbow ? 0.08 : 0.12, 0.18); // the string
    this.hiss(0.22, 3000, 1, 0.08, 'bandpass', 1200, 0.02); // the shaft through the air
  }
  /** A blow caught on a shield. */
  block() { if (this.ready('block', 0.08)) this.take('block', TAKE_VOL.block); }
  bones() { if (this.ready('bones', 0.08) && !this.take('bones', TAKE_VOL.bones)) for (let i = 0; i < 3; i++) this.hiss(0.05, 2200 + Math.random() * 1500, 6, 0.16, 'bandpass', undefined, i * 0.045); }
  /** A man down, ours or theirs. */
  fallMan() { if (this.ready('fall', 0.1) && !this.take('fall', TAKE_VOL.fall)) this.hiss(0.3, 250, 0.7, 0.3, 'lowpass', 90); }
  rise() { if (this.ready('rise', 0.4)) this.hiss(0.6, 200, 0.5, 0.2, 'lowpass', 600); }
  drum() { if (this.ready('drum', 1)) for (let i = 0; i < 3; i++) if (!this.take('drum', TAKE_VOL.drum, 0.03, 1, i * 0.55)) this.tone('sine', 90, 45, 0.35, 0.5, i * 0.42); }
  /** 황금사자: a bright fanfare as the knights ride in */
  trumpet() { if (this.ready('trumpet', 4) && !this.take('lion', TAKE_VOL.lion, 0.02)) [[392, 0], [523, 0.22], [659, 0.44], [784, 0.66]].forEach(([f, t]) => { this.tone('square', f, f, t === 0.66 ? 0.7 : 0.2, 0.05, t); this.tone('sawtooth', f * 2, f * 2, t === 0.66 ? 0.7 : 0.2, 0.015, t); }); }
  /** A struck bell: a few inharmonic partials, a long ring. */
  private bell(f: number, vol: number, dur: number, delay = 0) {
    for (const [m, v] of [[1, 1], [2.0, 0.5], [2.76, 0.35], [5.4, 0.15]] as const) this.tone('sine', f * m, f * m * 0.995, dur / (m > 2 ? 2 : 1), vol * v, delay);
  }
  /** 망자: the earth breaking, and once in a while a far-off funeral bell */
  deadRise() {
    if (this.ready('toll', 7)) { if (this.take('dead', TAKE_VOL.dead, 0.03)) return; this.rise(); this.bell(98, 0.16, 3.2); this.hiss(2.5, 300, 0.7, 0.05, 'lowpass', 120, 0.1); } else this.rise();
  }
  /** 도적단: a sharp two-note whistle, a crow answering */
  banditWhistle() {
    if (!this.ready('whistle', 5) || this.take('bandits', TAKE_VOL.bandits, 0.02)) return;
    this.tone('sine', 1900, 2300, 0.18, 0.12, 0, 30); this.tone('sine', 2400, 1700, 0.35, 0.12, 0.24, 40);
    for (let i = 0; i < 2; i++) { this.hiss(0.16, 1300, 4, 0.16, 'bandpass', 900, 0.75 + i * 0.26); this.tone('sawtooth', 620, 480, 0.15, 0.04, 0.75 + i * 0.26); }
  }
  /** 해적단: the ship's bell rung twice as the boat comes in */
  shipBell() { if (this.ready('shipBell', 3) && !this.take('pirates', TAKE_VOL.pirates, 0.03)) { this.bell(880, 0.07, 1.3); this.bell(880, 0.07, 1.6, 0.32); } }
  /** 해적단: a whoosh down the rope */
  ropeSwing() { if (this.ready('rope', 0.18) && !this.take('throw', TAKE_VOL.rope, 0.08, 0.8)) this.hiss(0.45, 500, 1.5, 0.45, 'bandpass', 1800); }
  /** 북방: the long low war horn, two blasts */
  northHorn() {
    if (!this.ready('horn', 2) || (this.take('horn', TAKE_VOL.horn, 0.02, 0.75) && this.take('horn', TAKE_VOL.horn, 0.02, 0.7, 2.2))) return;
    for (const [d, len] of [[0, 1.4], [1.6, 2.4]]) { this.tone('sawtooth', 73, 70, len, 0.17, d, 1.2); this.tone('sawtooth', 110, 105, len, 0.07, d + 0.02, 1.2); this.hiss(len, 180, 1, 0.04, 'lowpass', 120, d); }
  }
  /** 붉은 모래: camel bells and a quick hand drum */
  desertBells() {
    if (!this.ready('desert', 4) || this.take('south', TAKE_VOL.south, 0.02)) return;
    for (let i = 0; i < 5; i++) this.tone('triangle', 1250 + (i % 2) * 330, 1200, 0.3, 0.035, i * 0.17);
    [0, 0.18, 0.27, 0.54, 0.72, 0.81].forEach((t, i) => this.tone('sine', i % 3 === 0 ? 180 : 260, 120, 0.12, 0.3, 0.9 + t));
  }
  /** 잿빛 철왕국: armoured feet in step, a chain rattling */
  ironMarch() {
    if (!this.ready('iron', 4) || this.take('west', TAKE_VOL.west, 0.02)) return;
    for (let i = 0; i < 4; i++) { this.tone('sine', 85, 40, 0.18, 0.4, i * 0.42); this.hiss(0.09, 3200, 3, 0.06, 'bandpass', undefined, i * 0.42 + 0.02); }
    for (let i = 0; i < 6; i++) this.tone('square', 1500 + Math.random() * 600, 1200, 0.05, 0.03, 1.75 + i * 0.05);
  }
  /** 백십자: the marching drums, a steady double beat */
  marchDrum() { if (this.ready('march', 4) && !this.take('white', TAKE_VOL.white, 0.02)) for (let i = 0; i < 6; i++) this.tone('sine', i % 2 ? 70 : 95, 45, 0.25, i % 2 ? 0.35 : 0.5, i * 0.36); }
  horn() { if (this.ready('horn', 1) && !this.take('horn', TAKE_VOL.horn, 0.03)) { this.tone('sawtooth', 110, 104, 1.6, 0.16, 0, 1.5); this.tone('sawtooth', 165, 156, 1.6, 0.08, 0.02, 1.5); } }
  sweep() { if (this.ready('sweep', 0.3) && !this.take('great', TAKE_VOL.sweep, 0.05, 0.7)) { this.hiss(0.45, 700, 1, 0.5, 'bandpass', 150); this.tone('triangle', 120, 50, 0.3, 0.3, 0.1); } }
  windup() { if (this.ready('windup', 0.3) && (this.take('windup', TAKE_VOL.windup, 0.05), true)) this.hiss(0.8, 200, 2, 0.12, 'bandpass', 900); }
  gallop() { if (this.ready('gallop', 0.5) && !this.take('gallop', TAKE_VOL.charge, 0.04)) for (let i = 0; i < 6; i++) this.tone('sine', 120, 60, 0.08, 0.3, i * 0.13); }
  /** 말발굽: while any rider is on the move, the recorded hoofbeats roll under the fight, quieter than a charge. */
  hooves(b: Battle) {
    if (!this.ctx || this.muted) return;
    const clip = this.takes.get('gallop')?.[0];
    if (!clip || !b.units.some((u) => !u.fallen && UNITS[u.kind].mounted && b.t - (u.movedAt ?? -9) < 0.2)) return;
    if (this.ready('hooves', clip.duration * 0.92)) this.take('gallop', TAKE_VOL.hooves, 0.06);
  }
  /** A war cry as a formation is taken: one of three, at random. */
  /** A formation called out: its own voice line if there is one, else the war cry. A line still sounding is not cut off by the same line again; another line takes its place. */
  order(form: string) {
    const buf = this.voices.get(form);
    if (!buf || !this.ctx) { this.cry(); return; }
    const c = this.ctx, now = c.currentTime;
    if (this.voice && this.voice.name === form && now < this.voice.until) return;
    this.uiAt = performance.now();
    if (this.voice && now < this.voice.until) { try { this.voice.src.stop(); } catch { /* already done */ } }
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = buf; g.gain.value = VOICE_VOL;
    src.connect(g).connect(this.bus.battle!);
    src.start();
    this.voice = { src, name: form, until: now + buf.duration + VOICE_GAP };
  }
  cry() { this.uiAt = performance.now(); if (this.ready('cry', 1.2)) this.take('cry', 0.7, 0.03); }
  clank() { if (this.ready('clank', 0.2) && !this.take('clank', TAKE_VOL.clank)) { this.tone('square', 900, 700, 0.12, 0.08); this.tone('triangle', 1300, 1100, 0.2, 0.08, 0.01); } }
  /** 방패 체력: one shield's boards giving way (shorter and lighter than a boss's rage). */
  splinter() { if (this.ready('splinter', 0.25) && !this.take('break', TAKE_VOL.break)) { this.hiss(0.16, 900, 0.7, 0.3, 'bandpass', 260); this.clank(); } }
  /** 보스 분노: the weapon driven into the ground, deep, and what it breaks; no voice. */
  shatter() { if (this.ready('shatter', 0.5) && !(this.take('heavy', TAKE_VOL.rage, 0.04, 0.55) && this.take('stone', 0.4, 0.04, 0.7))) { this.hiss(0.4, 400, 0.6, 0.45, 'lowpass', 120); } }
  perk() { if (this.ready('perk', 0.3) && !this.take('perk', TAKE_VOL.perk, 0.04)) this.tone('triangle', 660, 880, 0.15, 0.1); }
  /** A sealed find opening: a rattle, then a rising shimmer, brighter for a better find. */
  reveal(tier: number) { if (!this.ctx || this.muted) return; if (!this.take('box', TAKE_VOL.box)) this.hiss(0.35, 1800, 3, 0.12, 'bandpass', 3800); [784, 988, 1175, 1568].slice(0, 2 + tier).forEach((f, i) => this.tone('triangle', f, f, 0.4, 0.1, 0.32 + i * 0.07)); }
  /** A skill learned: a short bright chord. */
  learned() { if (!this.ctx || this.muted || this.take('promote', TAKE_VOL.promote, 0.02)) return; [523, 784, 1047].forEach((f, i) => this.tone('triangle', f, f * 1.01, 0.5, 0.12, i * 0.05)); this.hiss(0.5, 3000, 2, 0.06, 'highpass'); }
  win() { if (this.ready('end', 1) && !this.take('win', TAKE_VOL.win, 0)) [523, 659, 784].forEach((f, i) => this.tone('triangle', f, f, 0.35, 0.18, i * 0.14)); }
  lose() { if (this.ready('end', 1) && !this.take('lose', TAKE_VOL.lose, 0)) [392, 330, 262].forEach((f, i) => this.tone('triangle', f, f * 0.98, 0.45, 0.16, i * 0.2)); }

  /** The sound of one thing that happened in a battle. */
  event(e: BattleEvent, b: Battle) {
    if (!this.ctx || this.muted) return;
    const u = 'id' in e ? b.units.find((x) => x.id === e.id) : undefined;
    switch (e.type) {
      case 'attack': this.swing(!!u && (u.kind === 'general' || !!UNITS[u.kind].cleave), u ? (UNITS[u.kind].origin === 'citadel' ? 'greatsword' : weaponOf(u.kind)) : ''); break;
      case 'shoot': this.shoot(!!u && XBOWS.has(u.kind), u ? weaponOf(u.kind) : ''); break;
      case 'hit': this.hit(e.dmg >= 20 && !e.ranged); break;
      case 'fall': if (u && DEAD.has(u.kind)) this.bones(); else this.fallMan(); break;
      case 'miss': { const by = b.units.find((x) => x.id === e.by); if (u && by && UNITS[u.kind].shield && !u.shattered && !UNITS[by.kind].ranged && Math.hypot(by.x - u.x, by.z - u.z) < 2.6) this.block(); break; } // caught on the shield
      case 'rise': if (u?.landAt !== undefined) break; // 상륙: no earth hissing loose
        if (b.realm === 'white') this.marchDrum(); else if (b.realm === 'lion') this.trumpet(); else if (b.realm === 'wolf') this.gallop();
        else if (b.realm === 'bandits') this.banditWhistle(); else if (b.realm === 'south') this.desertBells(); else if (b.realm === 'west') this.ironMarch(); else if (b.realm === 'dead') this.deadRise(); else this.rise(); break; // each host its own entrance
      case 'land': if (e.sail > 0) { if (b.realm === 'pirates') this.shipBell(); else if (b.realm === 'north') this.northHorn(); else this.horn(); } break; // a boat coming in: the pirates' bell, the north's war horn
      case 'warcry': this.cry(); break; // a square breaks into a charge
      case 'perk': case 'heroSkill': case 'relic': this.perk(); break;
      case 'fog': if (e.last && b.boss) this.drum(); break;
      case 'boss':
        if (e.move === 'windup' || e.move === 'throw') this.windup();
        else if (e.move === 'axe') this.sweep();
        else if (e.move === 'shieldwall') this.clank();
        else if (e.move === 'sweep') this.sweep();
        else if (e.move === 'charge') this.gallop();
        else if (e.move === 'stopped') this.clank();
        else if (e.move === 'rage') this.shatter();
        else if (e.move === 'horn') this.horn();
        break;
      case 'shatter': this.splinter(); break;
      case 'charging': this.gallop(); break; // a charge called: the full hoofbeats, over the quiet ones of riders on the move
      case 'end': if (e.won) this.win(); else this.lose(); break;
      case 'sig': if (e.what === 'blast') this.cannon(); else if (e.what === 'aim') this.cannonFar(); else if (e.what === 'hack') this.chip(b.sig?.kind === 'purge'); else if (e.what === 'dread') this.dread(); else if (e.what === 'stone') { if (!this.take('stone', TAKE_VOL.stone)) this.hit(true); this.bell(130, 0.12, 2); } else if (e.what === 'cart' || e.what === 'silenced') this.perk(); break;
    }
  }
}

