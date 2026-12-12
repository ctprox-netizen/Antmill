import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeIsland } from './island.ts';
import { choices as routeChoices, go, finished } from './route.ts';
import {
  canChoose, canHire, choose as chooseRelic, hire, joinHero, learn, makeCamp,
  meet, newArmy, perkChoice, promote, promotions, rollStart, settle, type Army,
} from './army.ts';
import { order, result, startBattle, step, type Battle } from './battle.ts';
import { rng, toWorld } from './hex.ts';
import { CAMPAIGN, ORIGINS, UNITS, type UnitKind } from './data.ts';

function goalPlan(b: Battle) {
  const ids = b.units.filter((u) => u.side === 'ally' && !u.fallen).map((u) => u.id);
  if (b.goal === 'hold' && b.t < 0.06) order(b, ids, b.shrine!);
  if (Math.round(b.t / 0.05) % 60) return;
  if (b.goal === 'seal') {
    const open = b.island.graves.map(toWorld).filter((_, i) => b.seals![i] < 6);
    if (open.length) order(b, ids, open[0], false, true);
  }
  if (b.goal === 'hunt') {
    const marked = b.units.find((u) => u.marked && !u.fallen);
    if (marked) order(b, ids, marked, false, true);
  }
}

function runBattle(b: Battle, seconds = 900) {
  let orderedWave = 0;
  for (let t = 0; t < seconds && b.phase !== 'over'; t += 0.05) {
    step(b, 0.05);
    if (b.goal) goalPlan(b);
    else if (b.wave > orderedWave) {
      // A simple active-player baseline: attack-move the whole force to each newly risen wave.
      const ids = b.units.filter((u) => u.side === 'ally' && !u.fallen).map((u) => u.id);
      order(b, ids, toWorld(b.island.graves[(b.wave - 1) % b.island.graves.length]), false, true);
      orderedWave = b.wave;
    }
  }
}

function promoteReady(army: Army) {
  let count = 0;
  for (const s of army.soldiers) {
    while (promotions(s).length) {
      const to = promotions(s)[0];
      promote(s, to);
      count++;
    }
  }
  for (const h of army.heroes) {
    let picks = perkChoice(h);
    while (picks) {
      learn(h, picks[0]);
      picks = perkChoice(h);
    }
  }
  return count;
}

type PlaceResult = { isBattle: false; won: true; promotions: number } | { isBattle: true; won: boolean; boss: boolean; timeout: boolean; report: ReturnType<typeof settle>; promotions: number; sim: Battle };

function resolvePlace(army: Army, place: ReturnType<typeof go>, seed: number): PlaceResult {
  if (place.type === 'village') {
    while (canHire(army, place)) hire(army, place);
    return { isBattle: false, won: true, promotions: promoteReady(army) };
  }
  if (place.type === 'camp') {
    makeCamp(army, place, 0); // drill the full roster
    return { isBattle: false, won: true, promotions: promoteReady(army) };
  }
  if (place.type === 'event') {
    let choice: 0 | 1 = 0;
    if (place.event === 'refugees' && (army.gold < 30 || army.soldiers.length >= CAMPAIGN.armySize)) choice = 1;
    if (place.event === 'merchant' && !canChoose(army, place, 0)) choice = 1;
    if (canChoose(army, place, choice)) meet(army, place, choice);
    return { isBattle: false, won: true, promotions: promoteReady(army) };
  }

  const boss = place.type === 'boss';
  const battle = startBattle(makeIsland(seed, place.field ?? undefined), army, seed, boss, place.type === 'elite' ? place.elite ?? true : false, place.goal);
  runBattle(battle);
  const res = result(battle);
  const report = settle(army, res, boss, place.type === 'elite', place.goal);
  if (report.newHero) {
    const next = [1, 2, 3, 4, 5].find((id) => !army.heroes.some((h) => h.id === id));
    if (next) joinHero(army, next);
  }
  if (army.offer?.length) chooseRelic(army, army.offer[0]);
  const promotions = res.won ? promoteReady(army) : 0;
  return { isBattle: true, won: res.won, boss, timeout: battle.phase !== 'over', report, promotions, sim: battle };
}

function runCampaign(seed: number) {
  const start = rollStart(rng(seed * 101 + 3));
  const army = newArmy(start.heroId, start.kinds, seed, start.face);
  let battles = 0, wins = 0, promotionsTotal = 0, timeout = 0, bossResult: Extract<PlaceResult, { isBattle: true }> | null = null;
  let bossEntry: Record<string, unknown> | null = null;
  let eliteCount = 0, villageHires = 0, lossAtIsland: number | null = null, casualtiesAtLoss = 0;
  while (!finished(army.route)) {
    const available = routeChoices(army.route);
    const nextRow = army.route.rows[army.route.row + 1];
    // A modestly sensible route policy: take a village/camp when offered, avoid an elite if there is a safer route.
    const score = (i: number) => {
      const p = nextRow[i];
      return p.type === 'village' ? 8 : p.type === 'camp' ? 6 : p.type === 'event' ? 4 : p.type === 'elite' ? -2 : 1;
    };
    const col = [...available].sort((a, b) => score(b) - score(a) || a - b)[0];
    const place = go(army.route, col);
    const before = army.soldiers.length;
    if (place.type === 'boss') {
      bossEntry = {
        island: army.island,
        soldiers: army.soldiers.length,
        mustered: army.soldiers.filter((s) => (s.squad ?? 1) > 0).length,
        tiers: army.soldiers.reduce((acc, s) => {
          const tier = UNITS[s.kind].tier ?? 1;
          acc[tier] = (acc[tier] ?? 0) + 1;
          return acc;
        }, {} as Record<number, number>),
        mastered: army.soldiers.filter((s) => s.star).length,
        heroLevels: army.heroes.map((h) => h.level),
        heroPerks: army.heroes.reduce((n, h) => n + h.perks.length, 0),
        gold: army.gold,
      };
    }
    if (place.type === 'elite') eliteCount++;
    const out = resolvePlace(army, place, seed * 100 + army.route.row * 7 + col);
    if (!out.isBattle || out.won) place.cleared = true; // advance only after a non-combat stop or a simulated victory
    promotionsTotal += out.promotions;
    if (place.type === 'village') villageHires += Math.max(0, army.soldiers.length - before);
    if (!out.isBattle) continue;
    battles++;
    if (out.won) wins++;
    if (out.timeout) timeout++;
    if (out.boss) bossResult = out;
    if (!out.won) { lossAtIsland = army.island; casualtiesAtLoss = out.report.injured.length + out.report.dead.length; break; }
  }
  const boss = bossResult?.sim;
  return {
    seed, reachedBoss: !!bossEntry, bossWon: !!bossResult?.won, battles, wins, timeout,
    lossAtIsland, casualtiesAtLoss, promotionsTotal, eliteCount, villageHires, bossEntry,
    bossTier: boss?.tiers.at(-1)?.at(-1) ?? null,
    bossHp: boss?.units.find((u) => u.kind === 'general')?.maxHp ?? null,
    bossGuards: boss?.units.filter((u) => u.side === 'enemy' && (u.kind === 'armoredSkel' || u.kind === 'shieldSkel')).length ?? null,
    survivorsAtEnd: boss?.units.filter((u) => u.side === 'ally' && !u.fallen).length ?? null,
  };
}

test('AUDIT: complete chapter-one campaign progression, recruitment, promotions and final general', () => {
  const runs = Array.from({ length: 100 }, (_, i) => runCampaign(i + 1));
  const reached = runs.filter((r) => r.reachedBoss);
  const bossWins = runs.filter((r) => r.bossWon);
  const avg = (xs: number[]) => xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length * 100) / 100 : 0;
  const tierAtBoss = reached.map((r) => {
    const tiers = r.bossEntry?.tiers as Record<number, number> | undefined;
    return tiers ? Object.entries(tiers).reduce((s, [tier, n]) => s + Number(tier) * n, 0) / Math.max(1, Object.values(tiers).reduce((a, b) => a + b, 0)) : 0;
  });
  console.log('CHAPTER_ONE_CAMPAIGN_AUDIT', JSON.stringify({
    runs: runs.length, reachedBoss: reached.length, bossWins: bossWins.length,
    averageBattles: avg(runs.map((r) => r.battles)),
    averageWins: avg(runs.map((r) => r.wins)),
    averagePromotions: avg(runs.map((r) => r.promotionsTotal)),
    averageVillageHires: avg(runs.map((r) => r.villageHires)),
    averageBossEntrySoldiers: avg(reached.map((r) => Number(r.bossEntry?.soldiers ?? 0))),
    averageBossEntryMustered: avg(reached.map((r) => Number(r.bossEntry?.mustered ?? 0))),
    averageBossEntryTier: avg(tierAtBoss),
    averageBossHeroLevel: avg(reached.flatMap((r) => (r.bossEntry?.heroLevels as number[] | undefined) ?? [])),
    averageBossPerks: avg(reached.map((r) => Number(r.bossEntry?.heroPerks ?? 0))),
    averageBossGold: avg(reached.map((r) => Number(r.bossEntry?.gold ?? 0))),
    averageBossTier: avg(reached.map((r) => Number(r.bossTier ?? 0))),
    averageBossHp: avg(reached.map((r) => Number(r.bossHp ?? 0))),
    averageBossSurvivors: avg(bossWins.map((r) => Number(r.survivorsAtEnd ?? 0))),
    timeouts: runs.reduce((n, r) => n + r.timeout, 0),
    lossesByIsland: runs.filter((r) => r.lossAtIsland !== null).reduce((acc, r) => { const k = String(r.lossAtIsland); acc[k] = (acc[k] ?? 0) + 1; return acc; }, {} as Record<string, number>),
    runs,
  }));
  assert.equal(runs.length, 100);
  assert.ok(runs.every((r) => r.battles > 0), 'every seeded run enters at least one battle');
});
