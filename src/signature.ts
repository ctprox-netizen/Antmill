// 세력 고유 전투 (0.246.0): each realm's own kind of fight, one or two on its chapter's map (never two on one road), set out
// on an ordinary island: 망자 묘지 정화 (the dead grow stronger by the half minute; the tombstones at their graves, broken, set them
// back), 도적 약탈 수레 추격 (carts of plunder roll off toward the boats; stopped and hacked open, the gold is the army's), 해적 함포
// 사격 (a ship off the coast fires on a marked circle now and then, at friend and foe alike; the shore battery held, it is silent).
import { hurt, tileAt, type Battle, type Unit } from './battle.ts';
import { UNITS } from './data.ts';
import { rng, toWorld } from './hex.ts';
import { walk, type Tile } from './island.ts';

import { SIG_OF, type SigKind } from './data.ts';
export { SIG_OF, type SigKind };
type P = { x: number; z: number };
export const SIGS: Record<SigKind, { name: string; note: string; line: string }> = {
  purge: { name: '묘지 정화', note: '망자의 기운이 30초마다 짙어집니다. 무덤 앞 비석을 부수면 기운이 한 단계 꺾입니다', line: '비석을 부숴 망자의 기운을 꺾어라' },
  loot: { name: '약탈 수레 추격', note: '도적이 약탈한 수레를 끌고 배로 달아납니다. 수레 곁에 붙으면 멈추고, 부수면 금을 되찾습니다', line: '달아나는 약탈 수레를 세워라' },
  cannon: { name: '함포 사격', note: '앞바다 해적선이 붉은 원에 포를 쏩니다. 아군도 적도 맞습니다. 해안 포대를 점령하면 포격이 멈춥니다', line: '붉은 원을 피하고 해안 포대를 점령하라' },
};
export const SIG = {
  // 묘지 정화
  dreadEvery: 30, stoneDelay: 10, dreadStep: 0.12, dreadMax: 4, stoneHp: 110, stoneGold: 6,
  // 약탈 수레 추격
  carts: 3, cartHp: 80, cartSpeed: 0.42, cartBlock: 1.7, cartGold: 12, cartFrom: 0.45,
  // 함포 사격
  shotFirst: 7, shotEvery: 8.5, shotWarn: 2.4, shotRadius: 1.7, shotDmg: 30, holdTime: 6, holdReach: 1.8, holdGuard: 2.6, batteryGold: 20,
  // 부수기: how much a man near it takes off a second (shooters a little), and how near
  hack: 7, hackRanged: 3, hackReach: 1.5,
};

export interface SigStone extends P { hp: number; max: number; broken: boolean }
export interface SigCart extends P { path: P[]; i: number; hp: number; max: number; taken: boolean; lost: boolean; facing: number; stopped: boolean }
export interface SigState {
  kind: SigKind;
  stones?: SigStone[]; dread?: number; nextDread?: number;
  carts?: SigCart[];
  battery?: P & { tile: string; hold: number; silenced: boolean }; ship?: P; shot?: P & { at: number; from: number }; nextShot?: number;
  gold: number; // the bonus this fight has won so far (paid only on a win)
  news: string[]; // what main says as a toast, taken out as it is read
  swing: Map<number, number>; // a man's next swing at a stone or cart, for the look of it
}

const d = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
const up = (u: Unit) => !u.fallen && u.rising <= 0;
const open = (t: Tile | undefined) => !!t && !t.wall && !t.watch;

/** Set the realm's own fight out on a battle just begun (before it is shown). */
export function setupSig(b: Battle, kind: SigKind, seed: number) {
  const r = rng(seed * 41 + 7), isl = b.island, camp = toWorld(isl.camp);
  const s: SigState = { kind, gold: 0, news: [], swing: new Map() };
  if (kind === 'purge') {
    // a tombstone a little in front of each grave, on the side the army comes from
    s.stones = isl.graves.map((g) => {
      const w = toWorld(g), k = 1.4 / Math.max(1, d(w, camp));
      let p = { x: w.x + (camp.x - w.x) * k, z: w.z + (camp.z - w.z) * k };
      if (!open(tileAt(b, p.x, p.z))) p = w;
      return { ...p, hp: SIG.stoneHp, max: SIG.stoneHp, broken: false };
    });
    s.dread = 0; s.nextDread = SIG.dreadEvery;
  } else if (kind === 'loot') {
    // the carts set off from a little out of the camp toward the landings, each on its own road
    s.carts = [];
    const tiles = [...isl.tiles.values()].filter(open);
    for (let k = 0; k < SIG.carts && isl.graves.length; k++) {
      const g = isl.graves[k % isl.graves.length], gw = toWorld(g), side = (k - 1) * 2.2;
      const len = d(gw, camp) || 1, nx = -(gw.z - camp.z) / len, nz = (gw.x - camp.x) / len;
      const want = { x: camp.x + (gw.x - camp.x) * SIG.cartFrom + nx * side, z: camp.z + (gw.z - camp.z) * SIG.cartFrom + nz * side };
      const from = tiles.reduce((m, t) => (d(toWorld(t), want) < d(toWorld(m), want) ? t : m), tiles[0]);
      const road = walk(isl, from, (t) => t === g);
      if (!road || road.length < 3) continue;
      const path = [toWorld(from), ...road.map(toWorld)];
      s.carts.push({ ...path[0], path, i: 1, hp: SIG.cartHp, max: SIG.cartHp, taken: false, lost: false, facing: Math.atan2(path[1].x - path[0].x, path[1].z - path[0].z), stopped: false });
    }
  } else {
    // the battery: the shore halfway between the camp and the foe's landings, to one side; the ship lies off it
    const g0 = toWorld(isl.graves[0] ?? isl.camp);
    const coast = [...isl.tiles.values()].filter((t) => t.coast && open(t));
    const score = (t: Tile) => { const w = toWorld(t); return Math.abs(d(w, camp) - d(w, g0)) + Math.abs(d(w, camp) - 11) * 0.4 + r() * 0.5; };
    const far = coast.filter((t) => d(toWorld(t), camp) >= 8), pool = far.length ? far : coast; // out where it must be fought for, not by the camp
    const best = pool.sort((a, c) => score(a) - score(c))[0];
    if (best) {
      const w = toWorld(best), out = Math.hypot(w.x, w.z) || 1;
      s.battery = { ...w, tile: `${best.q},${best.r}`, hold: 0, silenced: false };
      s.ship = { x: w.x + (w.x / out) * 6, z: w.z + (w.z / out) * 6 };
    }
    s.nextShot = SIG.shotFirst;
  }
  b.sig = s;
}

/** Hack at a thing: every one of the army close enough takes from it; returns the blows this step. */
function hackAt(b: Battle, s: SigState, at: P, dt: number, onHit: (u: Unit) => void): number {
  let blows = 0;
  for (const u of b.units) {
    if (u.side !== 'ally' || !up(u) || d(u, at) > SIG.hackReach) continue;
    const ranged = !!UNITS[u.kind].ranged;
    blows += ranged ? SIG.hackRanged : SIG.hack;
    if (u.target && !u.target.fallen) continue; // busy with a foe: still counted, not seen swinging
    u.facing = Math.atan2(at.x - u.x, at.z - u.z);
    const next = s.swing.get(u.id) ?? b.t + b.rand() * 0.6; // b.rand: 버그 제보 재생이 똑같이 되도록
    if (b.t >= next) { s.swing.set(u.id, b.t + 1.1 + b.rand() * 0.3); onHit(u); }
    else if (!s.swing.has(u.id)) s.swing.set(u.id, next);
  }
  return blows * dt;
}

export function stepSig(b: Battle, dt: number) {
  const s = b.sig;
  if (!s || b.phase !== 'fight' || dt <= 0) return;
  if (s.kind === 'purge' && s.stones) {
    const standing = s.stones.filter((t) => !t.broken);
    if (standing.length && b.t >= s.nextDread! && s.dread! < SIG.dreadMax) {
      s.dread!++; s.nextDread = b.t + SIG.dreadEvery;
      s.news.push(`망자의 기운이 짙어집니다 (${s.dread}단계)`);
      b.events.push({ type: 'sig', what: 'dread', x: 0, z: 0 });
    }
    s.stones.forEach((t, i) => {
      if (t.broken) return;
      t.hp -= hackAt(b, s, t, dt, (u) => b.events.push({ type: 'sig', what: 'hack', by: u.id, x: t.x, z: t.z, i }));
      if (t.hp > 0) return;
      t.hp = 0; t.broken = true; s.gold += SIG.stoneGold;
      s.dread = Math.max(0, s.dread! - 1); s.nextDread! += SIG.stoneDelay; // and the next deepening a little further off
      const left = s.stones!.filter((x) => !x.broken).length;
      s.news.push(left ? `비석을 부쉈습니다. 망자의 기운이 꺾입니다 (남은 비석 ${left})` : '비석을 모두 부쉈습니다. 망자의 기운이 걷힙니다');
      if (!left) s.dread = 0;
      b.events.push({ type: 'sig', what: 'stone', x: t.x, z: t.z, i });
    });
    // the dead as strong as the dread now: each one's strength moved by the steps it has not yet felt
    const k = 1 + SIG.dreadStep;
    for (const u of b.units) if (u.side === 'enemy' && !u.fallen && (u.dread ?? 0) !== s.dread) { u.power *= k ** (s.dread! - (u.dread ?? 0)); u.dread = s.dread; }
  } else if (s.kind === 'loot' && s.carts) {
    s.carts.forEach((c, i) => {
      if (c.taken || c.lost) return;
      c.stopped = b.units.some((u) => u.side === 'ally' && up(u) && d(u, c) <= SIG.cartBlock);
      if (!c.stopped) {
        const to = c.path[c.i], g = d(c, to), stepLen = SIG.cartSpeed * dt;
        if (g <= stepLen) { c.x = to.x; c.z = to.z; c.i++; if (c.i >= c.path.length) { c.lost = true; s.news.push('약탈 수레 한 대가 배에 실렸습니다'); b.events.push({ type: 'sig', what: 'lost', x: c.x, z: c.z, i }); return; } }
        else { c.x += ((to.x - c.x) / g) * stepLen; c.z += ((to.z - c.z) / g) * stepLen; c.facing = Math.atan2(to.x - c.x, to.z - c.z); }
      }
      c.hp -= hackAt(b, s, c, dt, (u) => b.events.push({ type: 'sig', what: 'hack', by: u.id, x: c.x, z: c.z, i }));
      if (c.hp > 0) return;
      c.hp = 0; c.taken = true; s.gold += SIG.cartGold;
      const left = s.carts!.filter((x) => !x.taken && !x.lost).length;
      s.news.push(`약탈 수레를 되찾았습니다 (+${SIG.cartGold}금${left ? ` · 남은 수레 ${left}` : ''})`);
      b.events.push({ type: 'sig', what: 'cart', x: c.x, z: c.z, i });
    });
  } else if (s.kind === 'cannon' && s.battery) {
    const bat = s.battery;
    if (!bat.silenced) {
      const mine = b.units.some((u) => u.side === 'ally' && up(u) && d(u, bat) <= SIG.holdReach);
      const theirs = b.units.some((u) => u.side === 'enemy' && up(u) && d(u, bat) <= SIG.holdGuard);
      bat.hold = mine && !theirs ? bat.hold + dt : Math.max(0, bat.hold - dt * 0.5);
      if (bat.hold >= SIG.holdTime) {
        bat.silenced = true; delete s.shot; s.gold += SIG.batteryGold;
        s.news.push('해안 포대를 점령했습니다. 함포가 멈춥니다');
        b.events.push({ type: 'sig', what: 'silenced', x: bat.x, z: bat.z });
      }
    }
    if (!bat.silenced && !s.shot && b.t >= s.nextShot!) {
      // aim where the army is thickest: the living one with most of its own about it
      const ours = b.units.filter((u) => u.side === 'ally' && up(u));
      if (ours.length) {
        const aim = ours.reduce((m, u) => (ours.filter((o) => d(o, u) < 2.2).length > ours.filter((o) => d(o, m) < 2.2).length ? u : m), ours[0]);
        s.shot = { x: aim.x, z: aim.z, at: b.t + SIG.shotWarn, from: b.t };
        b.events.push({ type: 'sig', what: 'aim', x: aim.x, z: aim.z });
      }
      s.nextShot = b.t + SIG.shotEvery;
    }
    if (s.shot && b.t >= s.shot.at) {
      const at = s.shot; delete s.shot;
      const by = b.units.find((u) => u.side === 'enemy' && !u.fallen);
      if (by) for (const u of b.units) if (!u.fallen && u.rising <= 0 && d(u, at) <= SIG.shotRadius) hurt(b, u, SIG.shotDmg * (u.side === 'ally' ? b.foeMight : 1) * (1 - d(u, at) / SIG.shotRadius * 0.4), by, true, true);
      b.events.push({ type: 'sig', what: 'blast', x: at.x, z: at.z });
    }
  }
}

/** One short line of how it stands, for the ribbon over the field. */
export function sigLine(b: Battle): string {
  const s = b.sig; if (!s) return '';
  if (s.kind === 'purge') { const left = s.stones?.filter((t) => !t.broken).length ?? 0; return left ? `비석 ${left}개 남음 · 망자의 기운 ${s.dread}단계` : '망자의 기운이 걷혔다'; }
  if (s.kind === 'loot') { const c = s.carts ?? []; return `되찾은 수레 ${c.filter((x) => x.taken).length} · 달아난 수레 ${c.filter((x) => x.lost).length} / ${c.length}`; }
  const bat = s.battery;
  return !bat ? SIGS.cannon.line : bat.silenced ? '포대 점령 · 포격 멈춤' : bat.hold > 0 ? `포대 점령 중 ${Math.min(100, Math.round(bat.hold / SIG.holdTime * 100))}%` : SIGS.cannon.line;
}
