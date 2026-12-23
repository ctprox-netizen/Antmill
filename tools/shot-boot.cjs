// 공통 시작: 페이지를 열고 부대를 저장한 뒤 '이어하기'로 지도 화면까지 간다. 모든 캡처 스크립트는 이걸 쓴다.
// (타이틀 화면에는 game.army가 없다: army를 기다리면 영원히 안 온다)
const { chromium } = require('playwright');
async function boot({ kinds = ['conscript', 'pikeman', 'crossbow', 'hunter', 'conscript'], seed = 7, width = 1600, height = 900, gold } = {}) {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width, height } });
  p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 160)));
  await p.goto('http://localhost:5199/');
  await p.waitForFunction(() => window.game, null, { timeout: 120000 });
  await p.evaluate(async ({ kinds, seed, gold }) => {
    const A = await import('/src/army.ts'), R = await import('/src/route.ts'), S = await import('/src/save.ts');
    const army = A.newArmy(1, kinds, seed); army.route = R.makeRoute(seed, 1); if (gold !== undefined) army.gold = gold;
    S.save(localStorage, army, 'map');
  }, { kinds, seed, gold });
  await p.reload(); await p.waitForFunction(() => window.game, null, { timeout: 120000 });
  if (!(await p.isVisible('#continue'))) { await p.click('#coach-exit').catch(() => {}); await p.waitForTimeout(800); }
  await p.click('#continue', { timeout: 60000 });
  await p.waitForFunction(() => window.game.army, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  return { b, p };
}
module.exports = { boot };
