// 원정 통째 모의: 실제 게임 함수로 1장 출발부터 3장 보스까지. 부상·전사·금·승급·교리·장비·유물이 다음 전투로 이어진다.
//   MODE=run    ARMY=mixed|coast|mountain|forest|wetland|nomad PILOT=auto|cmd N=8 SEED=1 npx tsx tools/campaign-sim.ts
//   MODE=pair   PILOTS=auto,still,cmd ... : 원정의 매 전투를 같은 군대·적·시드로 지휘 방식만 바꿔 싸운다 (원정은 REF로 이어 감)
//   MODE=warband CH=1 N=40 LEVEL=1 node tools/campaign-sim.ts  기존 편제와 개편 편제의 같은 전장 비교
//   MODE=mono   TIER=3 : 한 병종 10명과 같은 부족·같은 티어 혼성 10명 (같은 전장·시드)
// 한 줄에 결과 하나(JSON)를 쓴다. 이야기 사건은 단순 선택지만, 저장·업적·승천은 쓰지 않는다.
import * as A from '../src/army.ts';
import { startBattle, step, result, hostFor, rollHost, order, attack, setAuto, holdGround, holdsLine, stop, tileAt, type Battle, type Unit } from '../src/battle.ts';
import { makeContinentalBattlefield, makeIsland, northGround, type Island } from '../src/island.ts';
import { CAMPAIGN, UNITS, PROMOTIONS, ORIGINS, REALMS, inlandRealm, musterFor, promoteXp, realmsForChapter, RETIRED_KINDS, GOAL, ROUTE, growthStep, type UnitKind, type Origin, type Realm, type Field, type BattleMode } from '../src/data.ts';
import { makeRoute, choices, go, commit, isCombatPlace, finished, realmOf, routePeoples, hostStage, type Place } from '../src/route.ts';
import { EQUIPMENT, EQUIPMENT_ON_SALE, equipmentTierForRow, type EquipmentId } from '../src/equipment.ts';
import { setupSig } from '../src/signature.ts';
import { rng, toWorld } from '../src/hex.ts';
import { addFeatures } from '../src/features.ts';

const E = process.env, num = (k: string, d: number) => Number(E[k] ?? d);
const TRIBES: Origin[] = ['coast', 'mountain', 'forest', 'wetland', 'nomad'];
const alive = (u: Unit) => !u.fallen;
const d2 = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const mid = (us: { x: number; z: number }[]) => ({ x: us.reduce((n, u) => n + u.x, 0) / us.length, z: us.reduce((n, u) => n + u.z, 0) / us.length });

// ---------- 지휘 ----------
/** auto 전부 위임. still 명령 없음. 글자: D 진영에서 받아치기(위임 안 함), F 집중 사격, A 전군 집중, W 다친 병사 빼기, S 창병으로 돌격 막기, C 기병으로 적 사수 치기, L 진형 위임, G 근접병 셋 중 하나를 적 뒤로 돌려 치기(본대가 수로 버틸 때만), P 모여 서서 적을 기다렸다가 부딪히면 풀어 싸우기, H 방패·창 근접병은 적이 오면 위치 사수.
 *  K 등 치기와 지휘관 저격: 지휘 이득을 잴 때 쓴다. G와 함께 켜지 말 것(같은 시계와 별동대를 써서 K가 돌지 않는다).
 *  모든 방식이 임무(봉인·호송)는 똑같이 1부대로 한다. 명령은 0.75초마다 두 번까지. */
const PILOTS: Record<string, string> = { auto: '', still: 'X', cmd: E.CMD ?? 'WS', F: 'F', W: 'W', S: 'S', C: 'C', D: 'D', DFW: 'DFW', DFWSC: 'DFWSC', FW: 'FW', FWSC: 'FWSC' };
export function fight(b: Battle, pilot: string, max = 420): { orders: number; time: number; timeout: boolean } {
  const f = PILOTS[pilot] ?? pilot, defend = f.includes('D'), still = f.includes('X');
  const own = () => b.units.filter((u) => u.side === 'ally' && alive(u) && u.armyId > 0);
  if (!defend && !still && !f.includes('M')) setAuto(b, own().map((u) => u.id), true, f.includes('L'));
  let orders = 0, next = 0, taskAt = 0, focusId = 0, focusAt = -9;
  const back = new Map<number, number>(); // 물러난 병사 -> 돌아올 때
  const camp = toWorld(b.island.camp), onTask = new Set<number>(), spear = new Map<number, number>(), wing = new Set<number>(); let gAt = 0, massed = false, gapWas = 99, comeAt = 0;
  const release = (u: Unit) => { if (still) return; if (defend) stop(b, [u.id]); else setAuto(b, [u.id], true); };
  while (b.t < max && b.phase !== 'over') {
    step(b, 0.05); b.events.length = 0;
    if (b.t < next) continue; next = b.t + 0.75;
    const us = own(), foes = b.units.filter((u) => u.side === 'enemy' && alive(u) && u.rising <= 0 && !u.flee);
    // 임무: 어느 방식이나 같다
    if (b.t >= taskAt) {
      taskAt = b.t + 3;
      let team = us.filter((u) => u.squad === 1 && !back.has(u.id)); if (team.length < 2) team = us.filter((u) => !back.has(u.id));
      let to: { x: number; z: number } | null = null;
      if (b.goal === 'seal' && b.seals && team.length) { const open = b.island.graves.map((g, i) => ({ p: toWorld(g), i })).filter((g) => b.seals![g.i] < GOAL.sealTime), c = mid(team); to = open.sort((x, y) => d2(x.p, c) - d2(y.p, c))[0]?.p ?? null; }
      else if (b.mode === 'escort' && b.cart && b.shrine && b.shrine.hp > 0) to = b.shrine;
      else if (b.mode === 'breach' && b.flag && !foes.some((o) => d2(o, b.flag!) < 5)) to = b.flag;
      if (to) { const go = team.filter((u) => d2(u, to!) > 1.6 && !(u.foe && alive(u.foe) && d2(u, u.foe) < 2.5)); if (go.length) { order(b, go.map((u) => u.id), to, false, true); } }
      else if ((still || defend) && us.length && foes.length) { // 스스로 나가지 않는 방식: 오래 조용하면 남은 적에게 함께 간다
        const c = mid(us), n = foes.reduce((m, o) => (d2(o, c) < d2(m, c) ? o : m)), quiet = d2(n, c) > 9;
        if (quiet && (b.wave >= b.waves.length || b.goal || b.mode)) order(b, us.filter((u) => !back.has(u.id)).map((u) => u.id), n, false, true);
      }
    }
    if (!foes.length || still) continue;
    let left = 2; const say = () => { left--; orders++; };
    // W 다친 병사 빼기: 체력 35% 아래이고 적이 가까우면 적 반대쪽 아군 뒤로, 적이 멀어지면 복귀
    if (f.includes('W')) {
      for (const [id, until] of back) { const u = us.find((x) => x.id === id); if (!u) { back.delete(id); continue; } if (b.t > until || foes.length <= 2) { back.delete(id); release(u); } }
      const weak = us.filter((u) => !back.has(u.id) && u.hp < u.maxHp * 0.35 && foes.some((o) => d2(o, u) < 2.6)).sort((x, y) => (UNITS[y.kind].tier ?? 1) - (UNITS[x.kind].tier ?? 1))[0];
      if (weak && left && back.size < us.length / 3) {
        const c = mid(foes.filter((o) => d2(o, weak) < 7)), dx = weak.x - c.x, dz = weak.z - c.z, l = Math.hypot(dx, dz) || 1;
        for (const k of [6, 4, 2.5]) { const p = { x: weak.x + (dx / l) * k, z: weak.z + (dz / l) * k }; if (tileNear(b, p)) { order(b, [weak.id], p); back.set(weak.id, b.t + 9); say(); break; } }
      }
    }
    // F 집중 사격: 사수 절반 이상이 닿는 적 가운데 위험하고 곧 쓰러질 적 하나
    if (f.includes('F') && left && (b.t - focusAt > 3 || !foes.some((o) => o.id === focusId))) {
      const sh = us.filter((u) => UNITS[u.kind].ranged && !back.has(u.id) && !foes.some((o) => d2(o, u) < 1.8));
      if (sh.length >= 2) {
        const reach = (u: Unit, o: Unit) => d2(u, o) <= (UNITS[u.kind].range ?? 5) + 0.5;
        const best = foes.map((o) => ({ o, n: sh.filter((u) => reach(u, o)).length })).filter((x) => x.n >= Math.max(2, sh.length / 2))
          .sort((x, y) => worth(y.o) - worth(x.o))[0]?.o;
        if (best) { attack(b, sh.filter((u) => reach(u, best)).map((u) => u.id), best); focusId = best.id; focusAt = b.t; say(); }
      }
    }
    // A 전군 집중: 사수뿐 아니라 가까운 근접병까지 같은 적 하나를 친다 (정예·대장이 있으면 그쪽부터)
    if (f.includes('A') && left && (b.t - focusAt > 2 || !foes.some((o) => o.id === focusId))) {
      const near = (o: Unit) => us.filter((u) => !back.has(u.id) && d2(u, o) <= (UNITS[u.kind].ranged ? (UNITS[u.kind].range ?? 5) + 0.5 : 2.2));
      const best = foes.map((o) => ({ o, us: near(o) })).filter((x) => x.us.length >= 2).sort((x, y) => (y.us.length * (y.o.captain || y.o.leader || y.o.gen ? 2 : 1)) - (x.us.length * (x.o.captain || x.o.leader || x.o.gen ? 2 : 1)) || x.o.hp - y.o.hp)[0];
      if (best) { attack(b, best.us.map((u) => u.id), best.o); focusId = best.o.id; focusAt = b.t; say(); }
    }
    // M 진형 진군: 맡기지 않고, 싸우는 이가 없으면 전군을 가까운 적에게 공격 이동으로 보낸다 (진형을 갖춘 채 부딪힌다)
    if (f.includes('M') && left && !us.some((u) => foes.some((o) => d2(u, o) < 3)) && b.t - focusAt > 3) {
      const c = mid(us), n = foes.reduce((m, o) => (d2(o, c) < d2(m, c) ? o : m)); focusAt = b.t; order(b, us.map((u) => u.id), n, false, true); say();
    }
    // G 협공: 빠른 근접병 셋 중 하나가 전열과 맞붙은 적의 등 뒤로 돌아가 친다
    if (f.includes('G') && b.t > gAt) {
      gAt = b.t + 1.5;
      const melee = us.filter((u) => !UNITS[u.kind].ranged && !back.has(u.id));
      if (!wing.size || ![...wing].some((id) => melee.some((u) => u.id === id))) { wing.clear(); if (melee.length >= 3) [...melee].sort((x, y) => (UNITS[y.kind].speed ?? 2) - (UNITS[x.kind].speed ?? 2)).slice(0, Math.max(1, Math.floor(melee.length / 3))).forEach((u) => wing.add(u.id)); }
      const go = melee.filter((u) => wing.has(u.id)), rest = melee.filter((u) => !wing.has(u.id));
      const held = foes.filter((o) => o.foe && !wing.has(o.foe.id) && alive(o.foe) && d2(o, o.foe) < 1.8 && rest.some((u) => d2(u, o) < 2));
      const press = foes.filter((o) => rest.some((u) => d2(u, o) < 4)).length; // 본대가 상대하는 적
      if (go.length && held.length && press <= rest.length * 1.3) {
        const c = mid(go), o = held.reduce((m, x) => (d2(x, c) < d2(m, c) ? x : m)), bx = -Math.sin(o.facing), bz = -Math.cos(o.facing), behind = { x: o.x + bx * 1.6, z: o.z + bz * 1.6 };
        const past = go.filter((u) => (u.x - o.x) * bx + (u.z - o.z) * bz > 0.3), way = go.filter((u) => !past.includes(u) && !(u.target && alive(u.target)));
        if (past.length) attack(b, past.map((u) => u.id), o);
        if (way.length && tileNear(b, behind)) order(b, way.map((u) => u.id), behind); else if (way.length) attack(b, way.map((u) => u.id), o);
        orders++;
      } else if (go.length) for (const u of go) if (!u.auto) release(u);
    }
    // P 받아치기: 적이 다가오는 동안 한데 모여 서고, 전열이 부딪히면 모두 싸운다. 적이 오지 않으면(6초) 그냥 친다
    if (f.includes('P')) {
      const at = us.filter((u) => !back.has(u.id)), c = mid(at), gap = Math.min(...foes.map((o) => Math.min(...at.map((u) => d2(o, u)))));
      if (gap < gapWas - 0.4) { gapWas = gap; comeAt = b.t; } else if (gap > gapWas + 3) { gapWas = gap; comeAt = b.t; }
      const wait = gap > 2.6 && gap < 14 && b.t - comeAt < 6;
      if (wait && !massed) { massed = true; const ids = at.map((u) => u.id); setAuto(b, ids, false); order(b, ids, c); orders++; }
      else if (!wait && massed) { massed = false; for (const u of at) release(u); orders++; }
    }
    // H 위치 사수: 별동대 아닌 근접병은 적이 붙으면 버티고, 주위가 비면 다시 움직인다
    if (f.includes('H')) {
      const line = us.filter((u) => (holdsLine(u.kind) || b.cmd?.way === 'hold' && !UNITS[u.kind].ranged && !UNITS[u.kind].mounted) && !wing.has(u.id) && !back.has(u.id));
      const near = (u: Unit, r: number) => foes.some((o) => !UNITS[o.kind].ranged && d2(o, u) < r);
      const on = line.filter((u) => !u.hold && near(u, 1.6)), off = line.filter((u) => u.hold && !near(u, 2.6));
      if (on.length) { setAuto(b, on.map((u) => u.id), false); holdGround(b, on.map((u) => u.id), true); orders++; }
      for (const u of off) release(u);
    }
    // K 등 치기: 기병(없으면 가장 빠른 근접병 둘 셋)이 본대와 맞붙은 적의 등 뒤로 돌아 치고, 사수는 닿는 적 지휘관부터 쏜다
    if (f.includes('K') && b.t > gAt) {
      gAt = b.t + 0.75;
      const foot = us.filter((u) => !UNITS[u.kind].ranged && !back.has(u.id)), quick = [...foot].sort((x, y) => Number(!!UNITS[y.kind].mounted) - Number(!!UNITS[x.kind].mounted) || (UNITS[y.kind].speed ?? 2) - (UNITS[x.kind].speed ?? 2));
      for (const id of [...wing]) if (!foot.some((u) => u.id === id)) wing.delete(id);
      if (foot.length >= 4) for (const u of quick) { if (wing.size >= Math.max(1, Math.floor(foot.length / 4))) break; wing.add(u.id); }
      const go = foot.filter((u) => wing.has(u.id)), rest = us.filter((u) => !wing.has(u.id)), fight = foes.filter((o) => o.engagedFoe && alive(o.engagedFoe) && !wing.has(o.engagedFoe.id) && !(o.stun > 0));
      if (foot.length < 4) { for (const u of go) { release(u); } wing.clear(); }
      else if (fight.length) for (const u of go) {
        const ripe = fight.filter((o) => (o.brokeAt ?? -99) + 6 <= b.t), o = (ripe.length ? ripe : fight).reduce((m, x) => (d2(x, u) < d2(m, u) ? x : m)), bx = -Math.sin(o.facing), bz = -Math.cos(o.facing);
        const side = (u.x - o.x) * bx + (u.z - o.z) * bz, p = { x: o.x + bx * 1.3, z: o.z + bz * 1.3 };
        if (side > 0.35 || !tileNear(b, p)) attack(b, [u.id], o); else { const sx = bz, sz = -bx, way = (u.x - o.x) * sx + (u.z - o.z) * sz >= 0 ? 1 : -1, q = { x: o.x + sx * way * 1.8 + bx * 0.5, z: o.z + sz * way * 1.8 + bz * 0.5 }; order(b, [u.id], side > -0.3 || !tileNear(b, q) ? p : q); }
      }
      else if (rest.length && go.length) { const c = mid(rest), n = foes.reduce((m, o) => (d2(o, c) < d2(m, c) ? o : m)); if (d2(n, c) > 5) order(b, go.map((u) => u.id), c); else attack(b, go.map((u) => u.id), n); }
      const chief = foes.filter((o) => o.leader || o.captain || UNITS[o.kind].herald);
      if (chief.length) for (const u of rest) if (UNITS[u.kind].ranged && !back.has(u.id) && !foes.some((o) => d2(o, u) < 1.8)) { const o = chief.find((x) => d2(x, u) <= (UNITS[u.kind].range ?? 5)); if (o && u.target !== o) attack(b, [u.id], o); else if (!o && u.target && !alive(u.target)) release(u); }
      orders++;
    }
    // S 창병으로 돌격 막기: 달려오는 적 기병과 아군 사수 사이에 세운다
    if (f.includes('S') && left) {
      for (const [id, until] of spear) if (b.t > until) { spear.delete(id); const u = us.find((x) => x.id === id); if (u) { holdGround(b, [id], false); release(u); } }
      const rider = foes.filter((o) => UNITS[o.kind].charge);
      const soft = us.filter((u) => UNITS[u.kind].ranged), pikes = us.filter((u) => UNITS[u.kind].antiCharge && !spear.has(u.id) && !back.has(u.id) && !(u.foe && d2(u, u.foe) < 2));
      if (rider.length && pikes.length) {
        const c = mid(soft.length ? soft : us), r = rider.reduce((m, o) => (d2(o, c) < d2(m, c) ? o : m)), d = d2(r, c);
        if (d > 3 && d < 14) { const p = { x: c.x + ((r.x - c.x) / d) * 2, z: c.z + ((r.z - c.z) / d) * 2 }; if (tileNear(b, p)) { order(b, pikes.map((u) => u.id), p); for (const u of pikes) spear.set(u.id, b.t + 6); say(); } }
      }
    }
    // C 기병으로 적 사수 치기
    if (f.includes('C') && left) {
      const cav = us.filter((u) => UNITS[u.kind].mounted && !UNITS[u.kind].ranged && !back.has(u.id) && !(u.target && alive(u.target)));
      const bows = foes.filter((o) => UNITS[o.kind].ranged);
      if (cav.length && bows.length) { const c = mid(cav), t = bows.reduce((m, o) => (d2(o, c) < d2(m, c) ? o : m)); if (d2(t, c) < 16) { attack(b, cav.map((u) => u.id), t); say(); } }
    }
  }
  return { orders, time: b.t, timeout: b.phase !== 'over' };
}
const worth = (o: Unit) => (UNITS[o.kind].ranged ? 1.4 : 1) * (UNITS[o.kind].herald ? 2 : 1) * (0.6 + 1 - o.hp / o.maxHp) * (o.power ?? 1) / Math.max(1, o.hp / 60);
const tileNear = (b: Battle, p: { x: number; z: number }) => { const t = tileAt(b, p.x, p.z); return !!t && !t.wall; };

// ---------- 전투 ----------
type Army = A.Army;
const copy = (a: Army, seed: number): Army => ({ ...structuredClone({ ...a, rand: undefined }), rand: rng(seed) } as Army);
const at = (a: Army): Place => a.route.rows[a.route.row][a.route.col];
export function field(a: Army, run: number, again = 0, generate = hostFor): Battle {
  const p = at(a), seed = run * 97 + a.island, realm = realmOf(a.route), f = p.field ?? 'coast', boss = p.type === 'boss', mode = p.mode;
  let isl: Island;
  if (inlandRealm(realm)) isl = makeContinentalBattlefield(seed, f, mode, boss, realm);
  else { isl = makeIsland(seed, f, a.island <= 3, REALMS[realm].landing, mode, boss ? realm : undefined); if (realm === 'north' && !boss && mode !== 'breach' && mode !== 'height') isl = northGround(isl, seed); }
  if (!boss && !mode) isl = addFeatures(isl, seed);
  const elite = p.elite ?? p.type === 'elite';
  const host = generate(f, hostStage(a.route), run * 97 + 1009 * (a.route.row + 1) + 31 * a.route.col + a.route.chapter * 7, boss, elite, p.goal, realm, A_growth(a), mode, { chapter: a.route.chapter, row: a.route.row, scripted: !!(p.sig || p.ambush) });
  const b = startBattle(isl, a, seed + again * 7907, boss, elite, p.goal, host, mode);
  if (p.sig) setupSig(b, p.sig, seed);
  return b;
}
const A_growth = (a: Army) => growthStep(a.route.chapter, a.route.row);

// ---------- 원정 ----------
const tierOf = (k: UnitKind) => UNITS[k].tier ?? 1;
/** 출전 명단: 성한 병사부터, 높은 티어부터. 1부대 근접, 2부대 사수, 3부대 기병. 장수는 부대마다 하나. */
function muster(a: Army, r: () => number) {
  const p = at(a), cap = musterFor(p.field ?? 'coast', a.route.chapter, a.route.row);
  const list = [...a.soldiers].sort((x, y) => Number(!!x.hurt) - Number(!!y.hurt) || tierOf(y.kind) - tierOf(x.kind) || Number(!!y.star) - Number(!!x.star) || y.xp - x.xp);
  const open = A.SQUADS;
  list.forEach((s, i) => { s.squad = i >= cap ? 0 : Math.min(open, UNITS[s.kind].mounted ? 3 : UNITS[s.kind].ranged ? 2 : 1); });
  a.heroes.forEach((h, i) => { h.squad = 1 + (i % open); });
  void r;
}
const allowed = (o: Origin | undefined, plan: string) => !!o && (plan === 'mixed' ? TRIBES.includes(o) : o === plan);
/** 승급·장비: 오를 수 있으면 바로, 가장 적은 병종으로(부족의 여러 갈래를 고루). */
function grow(a: Army, r: () => number) {
  for (let k = 0; k < 40; k++) {
    const s = a.soldiers.find((x) => A.promotions(x).length); if (!s) break;
    const n = (u: UnitKind) => a.soldiers.filter((x) => x.kind === u).length + r() * 0.9;
    A.promote(s, A.promotions(s).map((u) => [u, n(u)] as const).sort((x, y) => x[1] - y[1])[0][0], a);
  }
  for (const id of Object.keys(a.equipmentInventory ?? {}) as EquipmentId[]) while ((a.equipmentInventory![id] ?? 0) > 0) {
    const w = [...a.heroes, ...a.soldiers].filter((x) => A.gearSlot(x) && A.canWear(x.kind, id) && (!x.equipment || EQUIPMENT[x.equipment].tier < EQUIPMENT[id].tier)).sort((x, y) => Number(!!x.equipment) - Number(!!y.equipment) || tierOf(y.kind) - tierOf(x.kind))[0];
    if (!w || !A.equipEquipment(a, w.id, id)) break;
  }
}
function village(a: Army, p: Place, plan: string) {
  A.hireBoard(a, p);
  if (a.heroes.length < A.heroCapOf(a)) { const h = A.heroOffer(a, p)[0]; if (h !== undefined) A.hireHero(a, p, h); }
  for (let k = 0; k < 30; k++) {
    const cells = p.slots!.flatMap((row, ri) => row.flatMap((s, ci) => s && allowed(s.origin, plan) && !A.slotBlock(a, s, ci) ? [{ ri, ci, t: tierOf(s.kind), have: a.soldiers.filter((x) => UNITS[x.kind].origin === s.origin).length }] : []));
    const c = cells.sort((x, y) => y.t - x.t || x.have - y.have)[0];
    if (!c || !A.hireSlot(a, p, c.ri, c.ci)) break;
  }
  if (!p.equipmentWares) { const pool = EQUIPMENT_ON_SALE.filter((id) => EQUIPMENT[id].tier <= equipmentTierForRow(a.route.row)); p.equipmentWares = []; while (p.equipmentWares.length < Math.min(ROUTE.villageWares, pool.length)) { const id = pool[Math.floor(a.rand() * pool.length)]; if (!p.equipmentWares.includes(id)) p.equipmentWares.push(id); } }
  for (const id of [...p.equipmentWares]) if (a.gold > EQUIPMENT[id].price + 60 && [...a.heroes, ...a.soldiers].some((x) => A.gearSlot(x) && !x.equipment && A.canWear(x.kind, id))) A.buyEquipment(a, id); // 고용할 돈은 남긴다
}
export function campaign(run: number, plan: string, pilot: string, onFight?: (a: Army, tries: number) => void) {
  const r = rng(run * 7919 + 5), fixed = plan === 'mixed' ? undefined : plan as Origin;
  const route1 = makeRoute(run, 1, undefined, fixed), peoples = routePeoples(route1);
  const kinds = Array.from({ length: CAMPAIGN.startSoldiers }, (_, i) => ORIGINS[fixed ?? peoples[i % 3]].recruit);
  let a = A.newArmy(null, kinds, run); a.route = route1; a.level = num('LEVEL', 1);
  const log = { run, plan, pilot, realms: [] as string[], fights: 0, firstWins: 0, tries: 0, dead: 0, hurt: 0, end: '', chapter: 1, row: 0, byCh: [[0, 0], [0, 0], [0, 0]], boss: [] as number[], timeouts: 0, tier: 0, kinds: {} as Record<string, number>, docs: 0, gold: 0, minSize: 99 };
  log.realms.push(realmOf(a.route));
  for (let guard = 0; guard < 60; guard++) {
    if (finished(a.route) && at(a).cleared) { if (a.route.chapter >= 3) { log.end = 'clear'; break; } A.nextChapter(a, fixed); log.realms.push(realmOf(a.route)); continue; }
    const cs = choices(a.route); if (!cs.length) { log.end = 'stuck'; break; }
    const next = a.route.rows[a.route.row + 1], hurtN = a.soldiers.filter((s) => s.hurt).length, room = A.capsOf(a).army - a.soldiers.length;
    const like = (p: Place) => (p.type === 'village' ? (room > 0 && a.gold > 60 ? 5 : 1.5) + (fixed ? (p.origin === fixed ? 4 : -2) : 0) : p.type === 'camp' ? 1.5 + hurtN * 0.7 : p.type === 'battle' ? 2 : p.type === 'goal' ? 2.2 : p.type === 'elite' ? (hurtN > 2 ? 0 : 2) : 1.8) + r();
    go(a.route, cs.map((c) => [c, like(next[c])] as const).sort((x, y) => y[1] - x[1])[0][0]);
    const p = at(a);
    if (p.type === 'village') { village(a, p, plan); grow(a, r); continue; }
    if (p.type === 'camp') { A.makeCamp(a, p, a.heroes.some((h) => h.hurt) || hurtN > 1 ? 2 : A.drillPick(a) ? 0 : 1); grow(a, r); continue; }
    if (p.type === 'event') { for (const c of [0, 1] as const) if (A.canChoose(a, p, c)) { try { A.meet(a, p, c); } catch { /* 이야기로만 열리는 사건 */ } break; } trim(a, plan); grow(a, r); continue; }
    if (!isCombatPlace(p)) continue;
    commit(a.route); grow(a, r); muster(a, r);
    log.minSize = Math.min(log.minSize, a.soldiers.length);
    let won = false, t = 0;
    for (; t < 3 && !won; t++) { // 진 전투는 군대를 되돌려 다시: 세 번 지면 원정 끝
      const b = field(a, run, t); if (t === 0) onFight?.(a, t);
      const f = fight(b, pilot), res = result(b); won = !!b.won; log.timeouts += Number(f.timeout); log.tries++;
      if (!won) continue;
      p.cleared = true;
      const rep = A.settle(a, res, b.boss, b.elite, b.goal); log.dead += rep.dead.length; log.hurt += rep.injured.length;
    }
    log.fights++; log.chapter = a.route.chapter; log.row = a.route.row;
    const c = log.byCh[a.route.chapter - 1]; c[1]++; if (won && t === 1) { c[0]++; log.firstWins++; }
    if (p.type === 'boss') log.boss.push(won ? t : 0);
    if (!won) { log.end = 'lost'; break; }
    if (a.docOffer?.length) A.takeDoctrine(a, a.docOffer[0]); else if (a.offer?.length) A.choose(a, a.offer.find((x) => A.fits(a, x)) ?? a.offer[0]); else if (a.bossGift) A.choose(a, null);
    if (a.loot?.length) { const w = a.loot.map((l) => 'hero' in l ? 9 - a.loot!.indexOf(l) : 'doctrine' in l ? 5 : 'relic' in l ? 4 : 'recruit' in l ? (room > 3 && allowed(UNITS[l.recruit].origin as Origin, plan) ? 4.5 : 0.5) : 'gear' in l ? 2 : 1); A.takeLoot(a, w.indexOf(Math.max(...w))); }
    trim(a, plan); grow(a, r);
  }
  for (const s of a.soldiers) log.kinds[s.kind] = (log.kinds[s.kind] ?? 0) + 1;
  log.tier = a.soldiers.reduce((n, s) => n + tierOf(s.kind), 0) / Math.max(1, a.soldiers.length); log.docs = A.armyDoctrines(a).length; log.gold = a.gold;
  return log;
}
/** 단일 부족 원정: 다른 출신이 보상으로 합류하면 돌려보낸다. 혼성은 그대로 둔다. */
function trim(a: Army, plan: string) { if (plan !== 'mixed') for (const s of [...a.soldiers]) if (UNITS[s.kind].origin !== plan) A.dismissSoldier(a, s.id); }

// ---------- 실행 ----------
const N = num('N', 8), SEED = num('SEED', 1), MODE = E.MODE ?? 'run';
if (MODE === 'run') for (let i = 0; i < N; i++) console.log(JSON.stringify(campaign(SEED + i, E.ARMY ?? 'mixed', E.PILOT ?? 'auto')));
else if (MODE === 'warband') {
  // Same progression as curve-sim, no relics or equipment. Fresh roster on every node.
  const ch = num('CH', 1), recruits: UnitKind[] = ['conscript', 'highlander', 'woodsman'];
  for (const realm of realmsForChapter(ch)) for (let s = SEED; s < SEED + N; s++) {
    const seed = s * 101 + ch * 7, route = makeRoute(seed, ch, realm);
    const points = route.rows.flatMap((line, row) => line.flatMap((p, col) =>
      p.type === 'battle' && p.field && row >= 2 && !p.elite && !p.sig && !p.ambush && !p.mode ? [{row,col,p}] : []));
    if (!points.length) continue;
    const {row,col,p} = points[(s * 7 + ch) % points.length];
    const n = ch === 1 ? Math.min(7, 3 + Math.round(row * 0.6)) : musterFor(p.field!, ch, row);
    const play = (generate: typeof hostFor) => {
      const army = A.newArmy(1, Array.from({length:n}, (_,i) => recruits[i%3]), seed);
      for (let id = 2; id <= ch; id++) A.joinHero(army, id);
      const fought = (ch - 1) * 10 + row;
      for (const h of army.heroes) h.history = { battles: fought, kills: 0, survived: fought, falls: 0, bestIsland: 0 };
      const prog = ch === 1 ? row / 5 : ch + row / 10;
      army.soldiers.forEach((x,i) => {
        const steps = Math.floor(prog + (i % 3 === 0 ? 0.5 : 0));
        for (let k = 0; k < steps && PROMOTIONS[x.kind]; k++) {
          const nx = PROMOTIONS[x.kind]!;
          x.xp = promoteXp(x.kind); A.promote(x, nx[(i + k) % nx.length]);
        }
        if (ch >= 2 && i % 2 === 0 && !PROMOTIONS[x.kind]) x.star = true;
        x.squad = 1;
      });
      army.level = num('LEVEL', 1);
      army.route = structuredClone({...route,row,col}); army.island = (ch - 1) * 12 + row + 1;
      const b = field(army, seed, 0, generate), types = new Set(b.waves.flat()).size;
      const allies = b.units.filter(u => u.side === 'ally');
      const {timeout} = fight(b, 'auto', 240), report = A.settle(army, result(b), false);
      return { types, win: !!b.won, down: allies.filter(u => u.fallen).length, total: allies.length,
        injured: report.injured.length, dead: report.dead.length, timeout };
    };
    console.log(JSON.stringify({ ch, realm, seed, row, col, before: play(rollHost), after: play(hostFor) }));
  }
}
else if (MODE === 'pair') {
  const pilots = (E.PILOTS ?? 'auto,still,F,W,S,C,D,FWSC').split(',');
  for (let i = 0; i < N; i++) campaign(SEED + i, E.ARMY ?? 'mixed', E.REF ?? 'auto', (a) => {
    const p = at(a), row = pilots.map((pilot) => {
      const b = field(copy(a, 1), SEED + i, 5), f = fight(b, pilot), own = b.units.filter((u) => u.side === 'ally' && u.armyId > 0);
      return [pilot, b.won ? 1 : 0, own.filter((u) => u.fallen).length / own.length, f.orders, Math.round(f.time), f.timeout ? 1 : 0];
    });
    console.log(JSON.stringify({ run: SEED + i, ch: a.route.chapter, row: a.route.row, type: p.type, mode: p.mode ?? p.goal ?? '', realm: realmOf(a.route), row_: row }));
  });
} else if (MODE === 'mono') {
  const T = num('TIER', 3), ch = num('CH', T - 1), pilot = E.PILOT ?? 'auto', [me, of] = (E.PART ?? '0/1').split('/').map(Number);
  const F: Field[] = ['plain', 'openfield', 'pass', 'forest', 'meadow', 'marsh'], realms = realmsForChapter(ch);
  const tree = (o: Origin) => A.reachOf([ORIGINS[o].recruit]).filter((k) => tierOf(k) === T && !RETIRED_KINDS.has(k));
  const jobs: [string, UnitKind[]][] = TRIBES.flatMap((o) => { const ks = tree(o); return [...ks.map((k) => [`${o}:${k}`, Array(10).fill(k)] as [string, UnitKind[]]), [`${o}:섞음`, Array.from({ length: 10 }, (_, i) => ks[i % ks.length])] as [string, UnitKind[]]]; });
  const every = TRIBES.flatMap(tree); jobs.push(['모든 부족:섞음', []]);
  jobs.forEach(([name, list], j) => {
    if (j % of !== me) return;
    let w = 0, down = 0; const per: Record<string, number[]> = {};
    for (let i = 0; i < N; i++) {
      const seed = 131 * (SEED + i) + 18, fld = F[i % F.length], realm = realms[i % realms.length], rr = rng(seed);
      const men = list.length ? list : Array.from({ length: 10 }, () => every[Math.floor(rr() * every.length)]);
      const a = A.newArmy(1, men, seed); a.route.chapter = ch; a.route.row = num('ROW', 5); a.route.realm = realm as Realm;
      a.soldiers.forEach((s, k) => { s.kind = men[k]; s.squad = UNITS[s.kind].mounted ? 3 : UNITS[s.kind].ranged ? 2 : 1; s.star = false; });
      const isl = inlandRealm(realm) ? makeContinentalBattlefield(seed, fld, undefined, false, realm) : makeIsland(seed, fld, false, REALMS[realm].landing);
      const b = startBattle(isl, a, seed); fight(b, pilot);
      const own = b.units.filter((u) => u.side === 'ally' && !u.hero && u.armyId > 0); w += b.won ? 1 : 0; down += own.filter((u) => u.fallen).length / own.length;
      (per[realm] ??= [0, 0])[0] += b.won ? 1 : 0; per[realm][1]++;
    }
    console.log(JSON.stringify({ name, pilot, n: N, win: w / N, down: down / N, per }));
  });
}
