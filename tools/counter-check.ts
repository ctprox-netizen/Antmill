// 상성 검사: every kind of the five peoples against every kind of its own tier that it should beat (by its abilities), and the shields
// against the bows, armour-piercers against the heavy shields, sweeping blades against the spears. Three shooters stand behind three of the tier's shields
// against six, for alone they are caught by anyone. 100 = even; under LOW is marked ◀, 128 is as far as it looks.
//   npm run counters                       about a minute
//   SET='{"pikeman":{"hp":130}}' ONLY=pikeman,lancer npm run counters
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { PEOPLES, RETIRED_KINDS, UNITS, heavyKind, type UnitKind } from '../src/data.ts';
const E = process.env, LOW = 103, only = E.ONLY?.split(','), FRONT: Record<number, UnitKind> = { 2: 'swordsman', 3: 'guardsman', 4: 'phalanx' };
const kinds = (Object.keys(UNITS) as UnitKind[]).filter((k) => (PEOPLES as string[]).includes(UNITS[k].origin as string) && !RETIRED_KINDS.has(k) && UNITS[k].tier! > 1);
const jobs: { x: UnitKind; y: UnitKind; why: string; fight: string }[] = [];
for (const x of kinds) for (const y of kinds) {
  if (x === y || UNITS[x].tier !== UNITS[y].tier || only && !only.includes(x) && !only.includes(y)) continue;
  const X = UNITS[x], Y = UNITS[y], foot = (k: UnitKind) => !UNITS[k].ranged && !UNITS[k].mounted, bare = (k: UnitKind) => foot(k) && UNITS[k].shield === undefined, held = foot(y) && Y.shield !== undefined;
  const light = (k: UnitKind) => foot(k) && (UNITS[k].eva ?? 0) >= 17; // 경보병: quick men, no bruisers
  // what an ability promises, and nothing else (no kind strikes another harder for what it is)
  const why = X.antiCharge && foot(x) && Y.mounted && !Y.ranged ? '돌격 저지' : X.charge && X.mounted && Y.ranged && !Y.mounted && Y.ammo === undefined /* throwers fight hand to hand as well */ ? '돌격' : X.shieldBreak && held ? '방패 깨기'
    : foot(x) && X.shield !== undefined && Y.ranged && !Y.mounted && (Y.ammo === undefined || Y.tier === 2) ? '방패' : (X.pierce ?? 0) >= (X.ranged ? 0.3 : 0.4) && !X.mounted && foot(y) && heavyKind(y) ? '관통'
    : bare(x) && X.cleave && !X.shieldBreak && Y.antiCharge && foot(y) ? '베기' : bare(x) && !light(x) && !X.antiCharge && bare(y) && Y.antiCharge && !Y.shieldBreak ? '보병' : '';
  if (!why) continue;
  const f = FRONT[X.tier!], back = X.ranged && !Y.ranged;
  jobs.push({ x, y, why, fight: back ? `${f}*3+${x}*3/${y}*6` : `${x}*5/${y}*5` });
}
const got = new Map<string, number>(); let next = 0;
await Promise.all([...Array(Math.min(4, availableParallelism()))].map(async () => {
  while (next < jobs.length) {
    const part = jobs.slice(next, next += 5);
    const out = await new Promise<string>((ok) => { const p = spawn(process.execPath, ['tools/unit-index.ts'], { env: { ...E, STEPS: E.STEPS ?? '6', WIDE: '0.25', GAP: E.GAP ?? '2', FIGHT: part.map((j) => j.fight).join(' ') }, stdio: ['ignore', 'pipe', 'inherit'] }); let s = ''; p.stdout.on('data', (d) => s += d); p.on('close', () => ok(s)); });
    out.trim().split('\n').forEach((l, i) => got.set(`${part[i].x} ${part[i].y}`, Number(l.split(' ')[0])));
  }
}));
let bad = 0;
for (const x of kinds) {
  const mine = jobs.filter((j) => j.x === x); if (!mine.length) { if (!only) console.log(`${UNITS[x].tier} ${UNITS[x].name}: 강한 상대 없음`); continue; }
  console.log(`${UNITS[x].tier} ${UNITS[x].name} | ${mine.map((j) => { const v = got.get(`${x} ${j.y}`)!, low = v < (j.why === '관통' ? 90 : LOW); /* going through armour makes the fight even, it does not win it */ if (low) bad++; return `${UNITS[j.y].name.split(' ').slice(1).join(' ') || UNITS[j.y].name} ${v}${low ? '◀' : ''}`; }).join(', ')}`);
}
if (!only) for (const y of kinds) if (!jobs.some((j) => j.y === y)) console.log(`${UNITS[y].tier} ${UNITS[y].name}: 약한 상대 없음`);
console.log(`짝 ${jobs.length}, 어긋남 ${bad}`);
