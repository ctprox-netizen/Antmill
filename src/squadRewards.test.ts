import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newArmy, settle, doctrinePreview, takeDoctrine, takeBundle, lootOffer, takeLoot, promotions, bossDoctrineOffer } from './army.ts';
import { addUnitAt, hurt, order, result, startBattle } from './battle.ts';
import { makeIsland } from './island.ts';
import { newTally, recordDamage, whyLine, nextMove } from './battleWhy.ts';
import { RELIC_POOL, realmsForChapter, type UnitKind } from './data.ts';
import { toWorld } from './hex.ts';

const win = { won: true, kills: new Map(), xp: new Map(), heroKills: new Map(), fallen: [], fallenHeroes: [] };
test('1~3장 아홉 보스 모두 한 번 선택하고 남방도 교리 추가 가능', () => {
  for (const ch of [1,2,3]) for (const realm of realmsForChapter(ch)) {
    const a = newArmy(1,['conscript'],7);
    a.route.realm = realm; a.route.chapter = ch; takeBundle(a,'line');
    const r = settle(a,win,true);
    assert.ok(a.docOffer?.length && a.offer?.length,realm);
    assert.ok(!r.bossRelic && !a.relics.length);
    if (realm === 'south') assert.ok(a.docOffer.includes('javelinStorm'));
    takeDoctrine(a,a.docOffer[0]);
    assert.ok(!a.offer && !a.docOffer && !a.relics.length);
  }
  const a = newArmy(1,['conscript'],7);
  a.route.realm = 'south'; a.route.chapter = 2; a.relics = [...RELIC_POOL];
  settle(a,win,true);
  assert.ok(a.docOffer?.length && !a.offer);
});

test('교리 미리보기는 모든 부대를 합산하고 대기병은 제외한다', () => {
  const a = newArmy(1,Array(10).fill('pikeman'),7);
  a.route.chapter = 2;
  takeBundle(a,'line');
  a.soldiers.forEach((s,i) => { s.kind = 'pikeman'; s.squad = i===9 ? 0 : 1 + i%3; });
  assert.deepEqual(doctrinePreview(a,'spearForest'),{ n:9, before:2, after:3 });
  assert.equal(doctrinePreview(a,'fewElite',12).n,3,'이번 전장 정원의 빈 자리');
  assert.equal(bossDoctrineOffer(a)[0],'spearForest');
  a.soldiers.slice(0,6).forEach(s=>s.squad=0);
  assert.deepEqual(doctrinePreview(a,'spearForest'),{ n:3, before:1, after:1 });
});

test('목표 전투의 교리 추가는 각성과 분리하고 카드 하나만 소비한다', () => {
  const a = newArmy(1,Array(6).fill('hunter'),7);
  takeBundle(a,'line');
  a.soldiers.forEach(s=>{s.kind='hunter';s.squad=1;});
  assert.ok(!lootOffer(a).some(l=>'doctrine' in l));
  a.loot = lootOffer(a,'seal');
  assert.equal(a.loot.length,3);
  const i = a.loot.findIndex(l=>'doctrine' in l && l.doctrine==='arrowRain');
  assert.ok(i>=0);
  assert.equal(doctrinePreview(a,'arrowRain').after,2);
  takeLoot(a,i);
  assert.ok(!a.loot && a.docSet?.includes('arrowRain') && !a.doctrines?.includes('arrowRain'));
  assert.equal(bossDoctrineOffer(a)[0],'arrowRain');
});

test('신병 훈련 할인은 출전 병사 모두에게, 즉시 승급은 전투마다 한 명에게만 적용된다', () => {
  for (const n of [6,9]) {
    const a = newArmy(1,Array(10).fill('conscript'),7);
    a.route.chapter = 2;
    a.doctrines=['recruitDrill'];
    a.soldiers.forEach((s,i)=>{s.squad=i<n?1+i%3:0; s.cut=.25;});
    const b=startBattle(makeIsland(7),a,7); b.won=true;
    settle(a,result(b),false);
    assert.deepEqual(a.soldiers.map(s=>s.cut),a.soldiers.map((_,i)=>i < n ? .25 : undefined));
    assert.equal(a.soldiers.filter(s=>promotions(s).length).length,n===9?1:0);
  }
});

function scene(gear?: 'cloak'|'crownHelm'|'roqueHook') {
  const kinds: UnitKind[]=['pikeman','pikeman','hunter','hunter','hunter','pikeman'];
  const a=newArmy(1,kinds,33);
  a.soldiers.forEach((s,i)=>{s.kind=kinds[i]; s.squad=i>=4?2:1;});
  a.heroes[0].equipment=gear;
  const b=startBattle(makeIsland(33),a,33);
  const h=b.units.find(u=>u.hero && u.side==='ally')!;
  const [x,,bow,,other]=b.units.filter(u=>!u.hero && u.side==='ally');
  const e=addUnitAt(b,'enemy','conscript',h.x+1,h.z);
  return {b,h,x,bow,other,e};
}

test('부대장 장비는 다른 부대와 직접 지정한 표적에 간섭하지 않는다', () => {
  const {b,h,x,other,e}=scene('roqueHook');
  const target = addUnitAt(b,'enemy','conscript',h.x+2,h.z); x.target=target;
  hurt(b,e,15,h,false);
  assert.equal(x.hookTarget,e.id); assert.equal(other.hookTarget,undefined); assert.equal(x.target,target);
  const c=scene('crownHelm');
  c.x.stun=c.other.stun=2;
  hurt(c.b,c.e,999,c.h,false);
  assert.equal(c.x.stun,0); assert.equal(c.other.stun,2);
  const r=scene('cloak');
  const to=[...r.b.island.tiles.values()].map(toWorld).find(p=>p.x<r.h.x-2)!;
  order(r.b,[r.h.id],to);
  assert.equal(r.x.retreatUntil,r.b.t+3); assert.equal(r.other.retreatUntil,undefined);
});

test('상호 엄호는 부대가 달라도 가까이 있으면 발동한다', () => {
  const {b,other:bow,x,e}=scene();
  assert.notEqual(bow.squad, x.squad);
  for(const u of b.units) if (u.coverRole==='spearForest') u.x=bow.x+8;
  hurt(b,bow,8,e,false); assert.ok(!bow.coverShown);
  x.x=bow.x; x.z=bow.z;
  hurt(b,bow,8,e,false); assert.ok(bow.coverShown);
});

test('후방 기병 피해의 시간과 피격 병종은 피해 유형과 별도로 기록한다', () => {
  const t=newTally(), ctx={field:['pikeman'] as UnitKind[],bench:[],ours:2,foes:2};
  recordDamage(t,{kind:'lancer'},'hunter',false,'rear',30,37.5);
  recordDamage(t,{kind:'conscript'},'hunter',false,'front',10,38);
  assert.equal(t.taken.cavalry,30);
  const line=whyLine(t,false,1,false,ctx)!.text;
  assert.match(line,/측후방 피해 75%.*37초/); assert.doesNotMatch(line,/둘러싸/);
  assert.match(nextMove(t,ctx)!,/창병.*측후방/);
});

test('방패벽은 가까운 궁병의 화살 피해를 줄인다', () => {
  function loss(near: boolean) {
    const a = newArmy(1, ['shieldbearer','shieldbearer','shieldbearer','hunter','hunter','hunter'], 44);
    a.soldiers.forEach((s,i) => { s.kind = i < 3 ? 'shieldbearer' : 'hunter'; s.squad = 1; });
    const b = startBattle(makeIsland(44),a,44);
    const bow = b.units.find(u=>u.side==='ally' && u.kind==='hunter')!;
    for(const x of b.units) if(x.coverRole==='shieldWall') { x.x=bow.x+(near?1:6); x.z=bow.z; }
    const foe = addUnitAt(b,'enemy','hunter',bow.x+2,bow.z);
    const before = bow.hp;
    hurt(b,bow,20,foe,true);
    return before-bow.hp;
  }
  assert.ok(loss(true) < loss(false));
});

test('장수 유물이 남은 저장은 장비로 한 번만 전환한다', async () => {
  const { fixEquipment } = await import('./army.ts');
  const a = newArmy(1,['conscript'],7);
  a.relics=['cloak','roqueHook','crownHelm'];
  fixEquipment(a); fixEquipment(a);
  assert.deepEqual(a.relics,[]);
  assert.deepEqual(a.equipmentInventory,{cloak:1,roqueHook:1,crownHelm:1});
});

test('목표 보상과 남방 보상에서 이어 해도 각성이 보존되고 선택이 반복되지 않는다', async () => {
  const { save, load } = await import('./save.ts');
  for (const exhausted of [false,true]) {
    const memory = new Map<string,string>();
    const store = {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string,v: string) => { memory.set(k,v); },
      removeItem: (k: string) => { memory.delete(k); },
    };
    let a = newArmy(1,Array(9).fill('hunter'),23);
    takeBundle(a,'line');
    a.route.realm = 'south'; a.route.chapter = 2;
    a.soldiers.forEach(s => { s.kind = 'hunter'; s.squad = 1; });
    a.loot = lootOffer(a,'seal');
    save(store,a,'map'); a = load(store)!.army;
    const i = a.loot!.findIndex(l => 'doctrine' in l && l.doctrine === 'arrowRain');
    assert.ok(i >= 0);
    takeLoot(a,i);
    if (exhausted) a.relics = [...RELIC_POOL];
    settle(a,win,true);
    save(store,a,'map'); a = load(store)!.army;
    assert.ok(a.docOffer?.includes('arrowRain'));
    takeDoctrine(a,'arrowRain');
    save(store,a,'map'); a = load(store)!.army;
    assert.equal(doctrinePreview(a,'arrowRain').before,3);
    assert.ok(!a.loot && !a.docOffer && !a.offer);
  }
});
