// 판 전체 난이도 곡선: S=8 node tools/run-sim.ts (CH=1|2|3|4 로 한 장만). 그 지점까지 모았을 법한 유물·장비를 갖춘
// 대표 부대가 자동 전투(hunt)로 싸운 승률·전사율·남은 체력. 플레이어 조작(집중 사격·진형·후퇴)은 없으니,
// "조작하면 겨우 이긴다"는 목표는 여기서 승률 60~75%, 전사 30~45% 언저리로 읽는다 (1장 초반은 더 쉽게).
// Whole-run difficulty curve with the relics and gear a run would have by then; auto battles, no player control.
import { newArmy, joinHero, promote, fits, take, canWear } from '../src/army.ts';
import { makeIsland } from '../src/island.ts';
import { startBattle, step } from '../src/battle.ts';
import { PROMOTIONS, promoteXp, musterFor, realmsForChapter, RELIC_LIST, RELICS } from '../src/data.ts';
import { EQUIPMENT, EQUIPMENT_LIST, equipmentTierForRow } from '../src/equipment.ts';
import { rng } from '../src/hex.ts';

const S = Number(process.env.S ?? 8);
const only = process.env.CH ? Number(process.env.CH) : 0;
const rows = [0, 2, 4, 6, 8, 9];
const recruits = ['conscript', 'highlander', 'woodsman'] as const;
const out: string[] = [];
for (const ch of [1, 2, 3, 4].filter((c) => !only || c === only)) {
  const realms = realmsForChapter(ch);
  for (const row of rows) {
    let wins = 0, dead = 0, total = 0, hpLeft = 0;
    for (let s = 1; s <= S; s++) {
      const seed = s * 101 + ch * 7 + row, realm = realms[s % realms.length], r = rng(seed * 13 + 1);
      const island = makeIsland(seed);
      const n = ch === 1 ? Math.min(musterFor(island.field, ch, row), 3 + Math.round(row * 0.6)) : musterFor(island.field, ch, row);
      const army = newArmy(1, Array.from({ length: n }, (_, i) => recruits[i % 3]) as never, seed); if (process.env.LEVEL) army.level = Number(process.env.LEVEL);
      const prog = ch === 1 ? row / 10 * 2 : ch === 2 ? 2 + row / 10 : 3 + row / 10;
      for (const id of [2, 3].slice(0, Math.min(3, ch) - 1)) joinHero(army, id);
      const fought = (ch - 1) * 10 + row;
      army.heroes.forEach((h) => { h.history = { battles: fought, kills: 0, survived: fought, falls: 0, bestIsland: 0 }; });
      army.soldiers.forEach((x, i) => { const steps = Math.floor(prog + (i % 3 === 0 ? 0.5 : 0)); for (let k = 0; k < steps && PROMOTIONS[x.kind]; k++) { const nx = PROMOTIONS[x.kind]!; x.xp = promoteXp(x.kind); promote(x, nx[(i + k) % nx.length]); } if (ch >= 2 && i % 2 === 0 && !PROMOTIONS[x.kind]) x.star = true; });
      army.route.chapter = ch; army.route.row = row; (army.route as { realm?: string }).realm = realm; army.island = (ch - 1) * 12 + row + 1;
      // 유물: about one every three fights, the boss relic at each chapter's end; picked among those that fit the army
      const relicsHeld = Math.floor(fought / 3) + (ch - 1);
      for (let k = 0; k < relicsHeld; k++) {
        const pool = RELIC_LIST.filter((id) => !army.relics.includes(id) && fits(army, id) && RELICS[id].tier !== 'boss');
        const pick = pool[Math.floor(r() * pool.length)]; if (pick) take(army, pick);
      }
      // 장비: a share of the soldiers geared, each with a piece of the tiers open by then that fits them
      const maxTier = equipmentTierForRow(fought);
      const geared = Math.min(0.85, 0.2 + fought * 0.02);
      for (const x of [...army.heroes, ...army.soldiers]) {
        if (r() > geared) continue;
        const pool = EQUIPMENT_LIST.filter((id) => EQUIPMENT[id].tier <= maxTier && EQUIPMENT[id].tier >= Math.max(1, maxTier - 1) && canWear(x.kind, id));
        const pick = pool[Math.floor(r() * pool.length)]; if (pick) x.equipment = pick;
      }
      const b = startBattle(island, army, seed);
      b.hunt = true;
      let t = 0; for (; t < 480 && b.phase !== 'over'; t += 0.05) step(b, 0.05);
      const allies = b.units.filter((u) => u.side === 'ally' && u.armyId > 0);
      wins += b.won ? 1 : 0;
      dead += allies.filter((u) => u.fallen).length; total += allies.length;
      hpLeft += allies.reduce((a, u) => a + (u.fallen ? 0 : u.hp / u.maxHp), 0) / allies.length;
    }
    out.push(`${ch}장 ${String(row + 1).padStart(2)}칸  승률 ${(wins / S * 100).toFixed(0).padStart(3)}% · 전사 ${(dead / total * 100).toFixed(0).padStart(2)}% · 남은체력 ${(hpLeft / S * 100).toFixed(0).padStart(2)}%`);
    console.log(out[out.length - 1]);
  }
}
