// Run with node tools/ch1-boss-balance.mjs from the repository root.
import { newArmy } from '../src/army.ts';
import { startBattle, step } from '../src/battle.ts';
import { makeIsland } from '../src/island.ts';

const allies = ['swordsman', 'swordsman', 'spearman', 'spearman', 'hunter', 'crossbow', 'crossbow', 'spearman'];
const escorts = {
  general: ['shieldSkel', 'skeleton', 'archerSkel', 'skeleton'],
  varkan: ['banditShield', 'banditKnife', 'banditArcher', 'banditRaider'],
  roque: ['pirateShield', 'pirateDeckhand', 'pirateHarpoon', 'pirateCutlass'],
};

for (const [boss, guards] of Object.entries(escorts)) {
  let wins = 0, losses = 0, seconds = 0;
  const runs = 12;
  for (let seed = 210; seed < 210 + runs; seed++) {
    const army = newArmy(1, [...allies], seed);
    army.heroes = [];
    const island = makeIsland(seed, ['coast', 'forest', 'plain'][seed % 3]);
    const b = startBattle(island, army, seed);
    const wave = [boss, ...guards];
    Object.assign(b, {
      waves: [wave], tiers: [wave.map(() => 1)], powers: [wave.map(() => boss === 'general' ? undefined : 1)],
      hunt: true, captain: -1, nextWave: 1, huts: undefined, tactics: [],
    });
    while (b.phase !== 'over' && b.t < 120) {
      step(b, .05);
      b.events.length = 0;
    }
    if (b.phase !== 'over') throw new Error(`Timeout: ${boss} seed ${seed}`);
    if (b.won) wins++;
    losses += b.units.filter(u => u.fallen && u.side === 'ally').length;
    seconds += b.t;
  }
  console.log(boss, { wins, runs, meanLoss: (losses / runs).toFixed(2), meanSeconds: (seconds / runs).toFixed(1) });
}
