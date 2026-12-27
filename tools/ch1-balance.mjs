// node tools/ch1-balance.mjs [first seed] [seed count] [all|dead|bandits|pirates]
// stdout = per-battle CSV, stderr = averages. Timed-out battles cause a nonzero exit.
// Match the mock battle's auto mode, without heroes or extra wave modifiers.
// Counts follow the roster order in data.ts. Each comparison shares its island and allies.
import { newArmy } from '../src/army.ts';
import { makeIsland } from '../src/island.ts';
import { startBattle, step } from '../src/battle.ts';
import { BANDITS, PIRATES } from '../src/data.ts';

const rosters = {
  dead: ['skeleton', 'shieldSkel', 'archerSkel', 'charger', 'boneKnight'],
  bandits: BANDITS,
  pirates: PIRATES,
};
const stages = {
  early: {
    allies: { conscript: 3, woodsman: 1 },
    dead: [6,0,0,0,0], bandits: [2,2,2,0,0,0,0], pirates: [5,1,0,0,0,0,0],
  },
  mixed: {
    allies: { spearman: 3, swordsman: 2, crossbow: 3 },
    dead: [9,2,2,1,0], bandits: [2,2,2,3,2,1,0], pirates: [4,2,2,1,1,1,0],
  },
  elite: {
    allies: { spearman: 4, guardsman: 4, crossbow: 4, hunter: 2 },
    dead: [20,4,4,2,2], bandits: [3,3,4,7,3,4,2], pirates: [7,5,4,2,3,2,2],
  },
};
const fields = ['coast', 'forest', 'plain'];
function run(stage, faction, seed, field) {
  const kinds = Object.entries(stage.allies).flatMap(([k,n]) => Array(n).fill(k));
  const army = newArmy(1, kinds, seed);
  army.heroes = [];
  army.soldiers.forEach(s => s.squad = Math.min(3, Object.keys(stage.allies).indexOf(s.kind) + 1));
  const b = startBattle(makeIsland(seed, field), army, seed);
  const host = rosters[faction].flatMap((k,i) => Array(stage[faction][i]).fill(k));
  Object.assign(b, { waves: [host], tiers: [host.map(() => 1)], powers: [host.map(() => faction === 'dead' ? undefined : 1)],
    captain: -1, nextWave: 1, hunt: true, huts: undefined, tactics: [] });
  const allies = b.units.filter(u => u.side === 'ally');
  if (allies.length !== kinds.length) throw Error('Invalid deployment');
  while (b.phase !== 'over' && b.t < 150) {
    step(b, .05);
    b.events.length = 0;
  }
  const fallen = allies.filter(u => u.fallen).length;
  const health = allies.reduce((sum,u) => sum + (u.fallen ? 0 : u.hp/u.maxHp),0);
  const enemies = b.units.filter(u => u.side === 'enemy');
  const remaining = enemies.reduce((sum,u) => sum + (u.fallen ? 0 : u.hp/u.maxHp),0);
  return [b.phase !== 'over' ? 'timeout' : b.won ? 'win' : 'loss', fallen, b.t.toFixed(1),
    (100*(health/allies.length - remaining/host.length)).toFixed(1)];
}
const [first='101', count='6', only='all'] = process.argv.slice(2);
if (!Number.isSafeInteger(+first) || !Number.isSafeInteger(+count) || +count < 1 ||
    (only !== 'all' && !Object.hasOwn(rosters, only))) {
  throw Error('Expected first seed, positive seed count and all|dead|bandits|pirates');
}
const totals = new Map();
console.log('seed,field,stage,faction,result,fallen,seconds,healthMarginPct');
for (let i=0; i<Number(count); i++) {
  const seed=Number(first)+i, field=fields[i%fields.length];
  for (const [name,stage] of Object.entries(stages)) {
    for (const faction of Object.keys(rosters)) {
      if (only!=='all' && faction!==only) continue;
      const result = run(stage, faction, seed, field);
      console.log([seed, field, name, faction, ...result].join(','));
      const key = name + '/' + faction;
      const sum = totals.get(key) ?? { wins: 0, losses: 0, timeouts: 0, fallen: 0, seconds: 0 };
      if (result[0] === 'timeout') { sum.timeouts++; process.exitCode = 1; }
      else if (result[0] === 'win') sum.wins++;
      else sum.losses++;
      sum.fallen += result[1];
      sum.seconds += Number(result[2]);
      totals.set(key, sum);
    }
  }
}

for (const [key, s] of totals) {
  console.error(key, 'wins', s.wins, 'losses', s.losses, 'timeouts', s.timeouts,
    'avg fallen', (s.fallen / count).toFixed(2), 'avg seconds', (s.seconds / count).toFixed(1));
}
