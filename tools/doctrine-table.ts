// npx tsx tools/doctrine-table.ts — writes the step table of docs/DOCTRINE_RULES.md 2장 from src/doctrine.ts, between its two marks.
import { readFileSync, writeFileSync } from 'node:fs';
import { DOC_GROUP_NAME, DOCTRINES, TARGETS, TARGET_LIST, pairOf, stepsAt } from '../src/doctrine.ts';
const file = new URL('../docs/DOCTRINE_RULES.md', import.meta.url), about = { stance: '언제 강한가', body: '어떻게 움직이고 버티나', weapon: '맞히면 무슨 일이 생기나', shield: '정면에서 맞으면 무슨 일이 생기나' };
const table = (['stance', 'body', 'weapon', 'shield'] as const).map((g) => [`### ${DOC_GROUP_NAME[g]} — ${about[g]}`, '', '| 대상 | 인원 | 교리 | 1단계 | 2단계 | 3단계(각성)에 더해지는 것 |', '|---|---|---|---|---|---|',
  ...TARGET_LIST.filter((t) => TARGETS[t].group === g).flatMap(pairOf).map((d) => `| ${TARGETS[DOCTRINES[d].target].name} | ${stepsAt(d).join('·')} | **${DOCTRINES[d].name}** | ${DOCTRINES[d].steps.map(([l]) => l).join(' | ')} |`)].join('\n')).join('\n\n');
const text = readFileSync(file, 'utf8'), a = '<!-- 표 시작 -->\n', b = '\n<!-- 표 끝 -->', i = text.indexOf(a) + a.length, j = text.indexOf(b);
writeFileSync(file, text.slice(0, i) + table + text.slice(j));
