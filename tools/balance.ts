// 빠른 밸런스 확인 (1분 안): npm run balance
//   다섯 부족이 같은 전투를 싸운다: 1장 후반·2장 중반·3장 초반의 정해진 전장과 적, 정해진 편성. 바뀌는 것은 병종 수치뿐이라 적은 판으로 차이가 보인다.
//   npm run balance            지금 수치를 재고, 저장해 둔 기준과 비교한다
//   기준은 저장소에 있다(tools/balance-base*.json): 전투에 닿는 수정은 그때마다 아래 둘을 기준과 비교하고, 받아들인 값은 SAVE=1로 함께 커밋한다
//     npm run balance        전부 위임
//     PILOT=K npm run balance  본대는 위임하고 등 치기·지휘관 저격
//   SAVE=1 npm run balance     지금 결과를 기준으로 저장한다 (수치를 고치기 전에 한 번)
//   PILOT=WS                   위임 대신 그 지휘 규칙으로 (글자는 campaign-sim.ts), FROM=파일 비교할 기준, TO=파일 저장할 곳
//   WAY=hold …none             총대장의 지휘 방식만 바꿔 (COMMANDS의 이름)
//   RELIC=jarlMace  FORM=square  그 유물을 갖고 / 그 진형으로 (진형은 PILOT=L 진형 위임, M 직접 진군)
//   KIND=plain|ring|height|escort|breach  모든 전투를 그 유형으로 (PILOT=M: 전군이 뭉쳐 가까운 적부터)
//   HEROES=1                   전투마다 장수를 바꿔 31명을 고루 (N=31이면 저마다 15전)
//   OF=forest,coast            그 부족만   N=12 단계마다 전투 수
// 점수 = 이긴 전투면 50 + 살아남은 체력의 절반, 지면 쓰러뜨린 적 비율의 절반 (0~100). 원정 완주율·부상 누적·모집은 재지 않는다: 배포 전에는 tools/campaign-sim.ts.
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Origin, UnitKind } from '../src/data.ts';

const E = process.env, N = Number(E.N ?? 12), FILE = E.FROM ?? (E.PILOT ? `tools/balance-base-${E.PILOT}.json` : 'tools/balance-base.json');
const NAME: Record<string, string> = { coast: '해안', mountain: '산악', forest: '숲', wetland: '습지', nomad: '사막' };
const TRIBES = (E.OF?.split(',') ?? Object.keys(NAME)) as Origin[];
const STAGES: { name: string; ch: number; rows: number[]; mix: number[] }[] = [ // mix: 티어마다 비중
  { name: '1장 후반', ch: 1, rows: [5, 6, 7, 9], mix: [1, 2, 0, 0] }, { name: '2장 중반', ch: 2, rows: [2, 4, 6, 9], mix: [0, 1, 2, 0] }, { name: '3장 초반', ch: 3, rows: [1, 2, 3, 4], mix: [0, 0, 2, 1] }];
interface Row { o: string; s: number; i: number; win: boolean; score: number; hero?: string }

if (E.PART) {
  E.MODE = 'lib';
  const { field, fight } = await import('./campaign-sim.ts');
  const A = await import('../src/army.ts'), { UNITS, ORIGINS, RETIRED_KINDS, musterFor, realmsForChapter } = await import('../src/data.ts');
  if (E.SET) Object.assign((await import('../src/data.ts')).BATTLE, JSON.parse(E.SET)); // SET='{"arcRear":1.5}': 전투 수치를 바꿔 재 보기
  if (E.FSET) Object.assign((await import('../src/data.ts')).FORM, JSON.parse(E.FSET)); // FSET='{"closeReach":2.5}': 진형 수치를 바꿔 재 보기
  const { COMMAND_FX, HERO_DEFS } = await import('../src/heroes.ts');
  const { makeRoute, isCombatPlace } = await import('../src/route.ts');
  const [me, of] = E.PART.split('/').map(Number);
  let job = 0;
  for (let i = 0; i < N; i++) STAGES.forEach((st, s) => TRIBES.forEach((o) => {
    if (job++ % of !== me) return;
    const seed = 7001 + i * 17 + s * 1000, route = makeRoute(seed, st.ch), row = st.rows[i % st.rows.length], col = route.rows[row].findIndex(isCombatPlace);
    const realms = realmsForChapter(st.ch as 1 | 2 | 3); route.realm = realms[i % realms.length];
    let r = row, c = col; while (c < 0) { r--; c = route.rows[r].findIndex(isCombatPlace); }
    route.row = r; route.col = c;
    if (E.KIND) { const q = route.rows[r][c]; q.type = 'battle'; delete q.elite; delete q.goal; delete q.sig; if (E.KIND === 'plain') delete q.mode; else q.mode = E.KIND as NonNullable<typeof q.mode>; }
    const tree = A.reachOf([ORIGINS[o].recruit]).filter((k) => !RETIRED_KINDS.has(k)), tier = (t: number) => tree.filter((k) => (UNITS[k].tier ?? 1) === t);
    const slots = st.mix.flatMap((n, t) => Array(n).fill(t + 1) as number[]), seen: Record<number, number> = {};
    const men: UnitKind[] = Array.from({ length: musterFor(route.rows[r][c].field ?? 'coast', st.ch, r) }, (_, j) => { const t = slots[j % slots.length], ks = tier(t); seen[t] ??= i; return ks[seen[t]++ % ks.length]; });
    const lead = E.HEROES ? HERO_DEFS[(i * 15 + s * 5 + TRIBES.indexOf(o)) % HERO_DEFS.length] : HERO_DEFS.find((d) => d.id === 1)!;
    const a = A.newArmy(lead.id, men, seed); a.route = route; a.island = r + 1;
    a.soldiers.forEach((x, k) => { x.kind = men[k]; x.star = false; x.traits = []; x.squad = Math.min(A.squadsOpen(a), UNITS[x.kind].ranged ? 2 : 1); });
    if (E.RELIC) a.relics = E.RELIC.split(',') as typeof a.relics;
    const b = field(a, seed);
    if (E.FORM) for (const u of b.units) if (u.side === 'ally') u.form = E.FORM as typeof u.form;
    if (E.WAY && b.cmd) { // WAY=hold|pincer|…|none: 같은 군대에서 총대장의 지휘 방식만 바꿔 재 보기
      const was = b.cmd.way, hp = 1 - COMMAND_FX.rotate.hp; if (E.WAY === 'none') b.cmd = undefined; else b.cmd.way = E.WAY as typeof was;
      if ((E.WAY === 'rotate') !== (was === 'rotate')) for (const u of b.units) if (u.side === 'ally') { const k = E.WAY === 'rotate' ? hp : 1 / hp; u.hp *= k; u.maxHp *= k; }
    }
    fight(b, E.PILOT ?? 'auto', 240);
    const own = b.units.filter((u) => u.side === 'ally' && !u.hero && u.armyId > 0), foes = b.units.filter((u) => u.side === 'enemy');
    const hp = own.reduce((x, u) => x + (u.fallen ? 0 : u.hp / u.maxHp), 0) / own.length, host = Math.max(foes.length, b.waves.flat().length);
    const row_: Row = { o, s, i, win: !!b.won, score: b.won ? 50 + 50 * hp : 50 * foes.filter((u) => u.fallen).length / Math.max(1, host), hero: lead.key };
    console.log(JSON.stringify(row_));
  }));
} else {
  const t0 = Date.now(), of = Math.max(1, Math.min(8, availableParallelism()));
  const rows = (await Promise.all(Array.from({ length: of }, (_, k) => new Promise<Row[]>((ok, no) => {
    let out = ''; const p = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url)], { env: { ...E, PART: `${k}/${of}` }, stdio: ['ignore', 'pipe', 'inherit'] });
    p.stdout.on('data', (d) => { out += d; }); p.on('close', (code) => (code ? no(new Error(`일꾼 ${k} 실패`)) : ok(out.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as Row))));
  })))).flat();
  if (rows.length !== N * STAGES.length * TRIBES.length) throw new Error(`빠진 전투가 있음: ${rows.length}`);
  const old: Row[] = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : [];
  const key = (r: Row) => `${r.o}.${r.s}.${r.i}`, before = new Map(old.map((r) => [key(r), r]));
  const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / Math.max(1, x.length);
  const line = (rs: Row[]) => {
    const d = rs.flatMap((r) => { const q = before.get(key(r)); return q ? [r.score - q.score] : []; }), m = mean(d), se = Math.sqrt(mean(d.map((x) => (x - m) ** 2)) / Math.max(1, d.length - 1));
    return `승 ${String(Math.round(100 * mean(rs.map((r) => Number(r.win))))).padStart(3)}%  점수 ${mean(rs.map((r) => r.score)).toFixed(1)}` + (d.length === rs.length && d.some(Boolean) ? `  기준보다 ${m >= 0 ? '+' : ''}${m.toFixed(1)} ±${(2 * se).toFixed(1)}${Math.abs(m) > 2 * se ? ' ◀' : ''}` : d.length ? '  기준과 같음' : '');
  };
  for (const o of TRIBES) {
    const mine = rows.filter((r) => r.o === o); console.log(`${NAME[o]}  ${line(mine)}`);
    STAGES.forEach((st, s) => console.log(`   ${st.name}  ${line(mine.filter((r) => r.s === s))}`));
  }
  console.log(`전체  ${line(rows)}`);
  if (E.TO) writeFileSync(E.TO, JSON.stringify(rows));
  if (E.SAVE) { mkdirSync('node_modules/.cache', { recursive: true }); writeFileSync(FILE, JSON.stringify(rows)); console.log('기준으로 저장함'); }
  console.log(`${rows.length}전, ${((Date.now() - t0) / 1000).toFixed(0)}초`);
}
