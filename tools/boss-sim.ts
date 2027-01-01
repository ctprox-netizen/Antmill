// 보스전 점검: S=6 PLAY=amove|smart node tools/boss-sim.ts [realm...]
// 장마다 대표 부대(장수·승급 포함, 유물·장비·특전 없음)가 그 장의 보스 전장에서 보스와 싸운다. 승률·전사율·보스 남은 체력, 보스가 쓴 기술 횟수.
// PLAY=amove: 어택땅만 (가장 가까운 적에게). PLAY=smart: 정석 플레이 흉내 (예고 회피, 표적 빼기, 틈 공략, 흙먼지 탈출, 사수는 보스 집중).
import { newArmy, joinHero, promote } from '../src/army.ts';
import { makeIsland, makeContinentalBattlefield } from '../src/island.ts';
import { startBattle, step, order, attack, stop, holdGround, type Battle, type Unit } from '../src/battle.ts';
import { PROMOTIONS, promoteXp, musterFor, ROUTE, REALMS, UNITS, BOSS_OWN, GENERAL, bossKit, inlandRealm, RETIRED_KINDS, type Realm } from '../src/data.ts';
const S = Number(process.env.S ?? 6), OFF = Number(process.env.OFF ?? 0), PLAY = process.env.PLAY ?? 'amove', FOCUS = process.env.FOCUS !== '0';
const all: [Realm, number][] = [['dead', 1], ['bandits', 1], ['pirates', 1], ['north', 2], ['south', 2], ['west', 2], ['white', 3], ['lion', 3], ['wolf', 3]];
const pick = process.argv.slice(2);
const TRIBE: Record<string, string> = { coast: 'conscript', mountain: 'highlander', forest: 'woodsman', wetland: 'marshRecruit', nomad: 'nomadRecruit' }; // OF=mountain: 그 부족만으로
const recruits = process.env.OF ? [TRIBE[process.env.OF], TRIBE[process.env.OF], TRIBE[process.env.OF]] : ['conscript', 'highlander', 'woodsman'];

/** A place to keep clear of: a circle, or a band from (x,z) along a heading. */
type Zone = { until: number; x: number; z: number; r: number; dir?: number; len?: number; follow?: number; spare?: (u: Unit) => boolean };
const alive = (u: Unit) => !u.fallen && u.hp > 0;
const d2 = (a: { x: number; z: number }, c: { x: number; z: number }) => Math.hypot(a.x - c.x, a.z - c.z);
const inZone = (b: Battle, z: Zone, u: Unit) => {
  const f = z.follow !== undefined ? b.units.find((x) => x.id === z.follow) : null;
  const cx = f ? f.x : z.x, cz = f ? f.z : z.z;
  if (z.dir === undefined) return d2(u, { x: cx, z: cz }) <= z.r + 0.6;
  const fx = Math.sin(z.dir), fz = Math.cos(z.dir), dx = u.x - cx, dz = u.z - cz, along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
  return along > -1 && along < (z.len ?? 0) + 1 && side <= z.r + 0.6;
};
/** Out of a zone: away from its middle, or to the near side of a band. */
const outOf = (b: Battle, z: Zone, u: Unit) => {
  const f = z.follow !== undefined ? b.units.find((x) => x.id === z.follow) : null;
  const cx = f ? f.x : z.x, cz = f ? f.z : z.z;
  if (z.dir === undefined) { const d = d2(u, { x: cx, z: cz }) || 1, k = (z.r + 1.6) / d; return { x: cx + (u.x - cx) * k, z: cz + (u.z - cz) * k }; }
  const fx = Math.sin(z.dir), fz = Math.cos(z.dir), dx = u.x - cx, dz = u.z - cz, s = Math.sign(dx * fz - dz * fx) || 1;
  return { x: u.x + fz * s * (z.r + 1.8), z: u.z - fx * s * (z.r + 1.8) };
};

function smart(b: Battle, zones: Zone[], busy: Map<number, number>, events: any[]) {
  const boss = b.units.find((u) => u.gen && alive(u) && u.side === 'enemy');
  const mine = b.units.filter((u) => u.side === 'ally' && u.armyId > 0 && alive(u));
  const spear = (u: Unit) => !!UNITS[u.kind].antiCharge;
  const markOne = (id: number | undefined, r: number, s: number) => { const o = b.units.find((x) => x.id === id); if (o) zones.push({ until: b.t + s, x: o.x, z: o.z, r }); };
  for (const e of events) {
    if (e.type !== 'boss' || !boss) continue;
    const O = BOSS_OWN as any;
    switch (e.move) {
      case 'spinUp': zones.push({ until: b.t + O.jarl.spinWind + O.jarl.spinTime, x: 0, z: 0, r: (e.r ?? 2) + 0.6, follow: boss.id }); break;
      case 'rear': case 'wheel': zones.push({ until: b.t + (e.move === 'rear' ? O.sandLord.wheelRear : O.sandLord.wheelTurn) + 2.5, x: boss.x, z: boss.z, r: 1.1, dir: e.facing, len: e.len, spare: spear }); break;
      case 'lanes': zones.push({ until: b.t + O.lionCommander.lineWind + 3, x: e.x - Math.sin(e.facing) * 0.5, z: e.z - Math.cos(e.facing) * 0.5, r: e.r ?? 3, dir: e.facing, len: e.len, spare: spear }); break;
      case 'execPick': case 'execWind': { const o = b.units.find((x) => x.id === e.target); if (o) zones.push({ until: b.t + (e.move === 'execPick' ? O.ironMarshal.execWalk : O.ironMarshal.execWind + 0.3), x: 0, z: 0, r: e.move === 'execPick' ? 3.5 : 2.6, follow: boss.id, spare: (u) => u.id !== o.id }); break; }
      case 'volleyMark': markOne(e.target, O.ironMarshal.volleyRadius, O.ironMarshal.volleyWind + 0.2); break;
      case 'hookAim': markOne(e.target, O.whiteCaptain.hookRing, O.whiteCaptain.hookWind + 0.2); break;
      case 'lassoAim': markOne(e.target, O.wolfKhan.lassoRing, O.wolfKhan.lassoWind + 0.2); break;
      case 'throw': zones.push({ until: b.t + bossKit(boss.kind).throwWind + 0.2, x: e.x, z: e.z, r: bossKit(boss.kind).throwRadius }); break;
      case 'windup': zones.push({ until: b.t + GENERAL.windup + 0.2, x: 0, z: 0, r: 2.6, follow: boss.id }); break;
      case 'duel': { const o = b.units.find((x) => x.id === e.target); if (o) zones.push({ until: b.t + O.lionCommander.duelTime, x: 0, z: 0, r: 4, follow: boss.id, spare: (u) => u.id !== o.id }); break; } // the singled-out hero falls back behind the line
      case 'feign': { const ids = mine.filter((u) => !UNITS[u.kind].ranged).map((u) => u.id); holdGround(b, ids, true); for (const id of ids) busy.set(id, b.t + O.wolfKhan.feignTime + 0.6); break; } // do not chase a feigned flight
      case 'daze': case 'rest': { const ids = mine.filter((u) => !UNITS[u.kind].ranged).map((u) => u.id); attack(b, ids, boss); break; } // the opening: everyone in
    }
  }
  for (let i = zones.length - 1; i >= 0; i--) if (zones[i].until <= b.t) zones.splice(i, 1);
  for (const u of mine) {
    if (u.stun > 0) continue;
    const z = zones.find((z) => !(z.spare?.(u)) && inZone(b, z, u));
    if (z) { order(b, [u.id], outOf(b, z, u)); busy.set(u.id, z.until + 0.2); continue; }
    if (UNITS[u.kind].ranged && b.dust?.some((d) => d2(u, d) <= BOSS_OWN.sandLord.dustRadius + 0.3)) { const d = b.dust.find((d) => d2(u, d) <= BOSS_OWN.sandLord.dustRadius + 0.3)!; order(b, [u.id], outOf(b, { until: 0, x: d.x, z: d.z, r: BOSS_OWN.sandLord.dustRadius }, u)); busy.set(u.id, b.t + 1); continue; }
    if ((busy.get(u.id) ?? 0) > 0 && b.t >= busy.get(u.id)!) { busy.delete(u.id); holdGround(b, [u.id], false); stop(b, [u.id]); } // back to the fight
    // 장창 방진: never into the points; round to its side, then in
    const f = u.foe && alive(u.foe) ? u.foe : u.target && alive(u.target) ? u.target : null;
    if (!busy.has(u.id) && f && f.sqOf !== undefined && !UNITS[u.kind].ranged) {
      const fx = Math.sin(f.facing), fz = Math.cos(f.facing), dx = u.x - f.x, dz = u.z - f.z, d = Math.hypot(dx, dz) || 1;
      if ((dx * fx + dz * fz) / d > 0.3 && d < 5) { const s = Math.sign(dx * fz - dz * fx) || 1; order(b, [u.id], { x: f.x + fz * s * 2.2 - fx * 0.6, z: f.z - fx * s * 2.2 - fz * 0.6 }); busy.set(u.id, b.t + 1.4); continue; }
    }
    if (FOCUS && !busy.has(u.id) && boss && UNITS[u.kind].ranged && d2(u, boss) <= UNITS[u.kind].range + 1 && u.target !== boss) attack(b, [u.id], boss);
  }
}

for (const [realm, ch] of all.filter(([r]) => !pick.length || pick.includes(r))) {
  const row = ROUTE.rows - 1;
  let wins = 0, dead = 0, total = 0, bossLeft = 0, time = 0, fromBoss = 0, taken = 0;
  const moves = new Map<string, number>();
  for (let s = 1; s <= S; s++) {
    const seed = (s + OFF) * 131 + ch * 7;
    // 게임과 같은 보스 전장 (main.ts campaignIsland)
    const island = inlandRealm(realm) ? makeContinentalBattlefield(seed, 'coast', undefined, true, realm as any) : makeIsland(seed, 'coast', false, REALMS[realm].landing, undefined, realm as any);
    const n = musterFor(island.field, ch, row);
    const army = newArmy(1, Array.from({ length: n }, (_, i) => recruits[i % 3]) as any, seed); if (process.env.LEVEL) army.level = Number(process.env.LEVEL);
    const prog = ch === 1 ? 2 : ch === 2 ? 3 : 4;
    for (const id of [2, 3].slice(0, Math.min(3, ch) - 1)) joinHero(army, id);
    const fought = ch * 10;
    army.heroes.forEach((h) => { h.history = { battles: fought, kills: 0, survived: fought, falls: 0, bestIsland: 0 }; });
    army.soldiers.forEach((x, i) => { const steps = Math.floor(prog + (i % 3 === 0 ? 0.5 : 0) - 0.5); for (let k = 0; k < steps && PROMOTIONS[x.kind]; k++) { const nx = PROMOTIONS[x.kind]!.filter((q) => !RETIRED_KINDS.has(q)); x.xp = promoteXp(x.kind); promote(x, nx[(i + k) % nx.length]); } if (ch >= 2 && i % 2 === 0 && !PROMOTIONS[x.kind]) x.star = true; });
    army.route.chapter = ch; army.route.row = row; (army.route as any).realm = realm; army.island = ch * 12;
    const b = startBattle(island, army, seed, true);
    b.hunt = true;
    const zones: Zone[] = [], busy = new Map<number, number>();
    let t = 0, think = 0;
    for (; t < 600 && b.phase !== 'over'; t += 0.05) {
      step(b, 0.05);
      const ev = b.events.splice(0);
      for (const e of ev) {
        if (e.type === 'boss') moves.set(e.move, (moves.get(e.move) ?? 0) + 1);
        if (e.type === 'hit') { const o = b.units.find((x) => x.id === e.id), by = b.units.find((x) => x.id === e.by); if (o?.side === 'ally' && o.armyId > 0) { taken += e.dmg; if (by?.gen) fromBoss += e.dmg; } } // who wears the army down
      }
      if (PLAY === 'smart' && ((think += 0.05) >= 0.2 || ev.some((e) => e.type === 'boss'))) { think = 0; smart(b, zones, busy, ev); } // a player looks every 0.2s, and at once when a boss moves
    }
    const allies = b.units.filter((u) => u.side === 'ally' && u.armyId > 0);
    const boss = b.units.find((u) => u.gen);
    wins += b.won ? 1 : 0; dead += allies.filter((u) => u.fallen).length; total += allies.length; time += t;
    bossLeft += boss && !boss.fallen ? boss.hp / boss.maxHp : 0;
  }
  console.log(`${realm.padEnd(5)} ${ch}장 ${PLAY.padEnd(5)} 승률 ${(wins / S * 100).toFixed(0).padStart(3)}% · 전사 ${(dead / total * 100).toFixed(0).padStart(2)}% · 보스 남은체력 ${(bossLeft / S * 100).toFixed(0).padStart(2)}% · ${(time / S).toFixed(0)}초 · 받은 피해 중 보스 ${(fromBoss / (taken || 1) * 100).toFixed(0)}%`);
  console.log('   기술: ' + [...moves].map(([k, v]) => `${k} ${(v / S).toFixed(1)}`).join(', '));
}
