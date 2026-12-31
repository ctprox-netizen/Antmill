import { test } from 'node:test';
import assert from 'node:assert/strict';
import { takeGrant, takeMen, grantable, newArmy, settle, doctrinePreview, takeDoctrine, takeBundle, lootOffer, takeLoot, bossDoctrineOffer } from './army.ts';
import { addUnitAt, hurt, order, result, startBattle } from './battle.ts';
import { makeIsland } from './island.ts';
import { newTally, recordDamage, whyLine, nextMove } from './battleWhy.ts';
import { RELIC_POOL, realmsForChapter, type UnitKind } from './data.ts';
import { DOCTRINES, type DoctrineId } from './doctrine.ts';
import { toWorld } from './hex.ts';

const LINE: DoctrineId[] = ['holdGround','pikeThrough','quickLoad'];
const win = { won: true, kills: new Map(), xp: new Map(), heroKills: new Map(), fallen: [], fallenHeroes: [] };
test('1~3장 아홉 보스 모두 한 번 선택하고 남방도 교리 추가 가능', () => {
  for (const ch of [1,2,3]) for (const realm of realmsForChapter(ch)) {
    const a = newArmy(1,['conscript'],7);
    a.route.realm = realm; a.route.chapter = ch; takeBundle(a,LINE);
    const r = settle(a,win,true);
    assert.ok(a.docOffer?.length && a.bossGift?.grant && (realm === 'south' ? a.bossGift.men?.n === 2 && !a.offer : a.offer?.length === 1),realm);
    assert.ok(!r.bossRelic && !a.relics.length);
    if (realm === 'south') assert.ok(a.docOffer.length === 3);
    takeDoctrine(a,a.docOffer[0]);
    assert.ok(!a.offer && !a.docOffer && !a.bossGift && !a.relics.length);
  }
  const a = newArmy(1,['conscript'],7);
  a.route.realm = 'south'; a.route.chapter = 2; a.relics = [...RELIC_POOL];
  settle(a,win,true);
  assert.ok(a.docOffer?.length && !a.offer);
});

test('보스의 세 갈래: 특별 승급은 경험치를 쓰지 않고, 항복한 병사는 정원을 넘어도 합류하며, 하나를 고르면 나머지는 사라진다', () => {
  const beat = () => { const a = newArmy(1,['conscript','spearman'],7); a.route.realm = 'south'; a.route.chapter = 2; takeBundle(a,LINE); settle(a,win,true); return a; };
  const a = beat(), s = a.soldiers.find((x) => x.kind === 'spearman')!, xp = s.xp, room = a.soldiers.length;
  assert.ok(!takeGrant(a,s,'marksman') && a.bossGift, '계통에 없는 병종으로는 안 됨');
  assert.ok(takeGrant(a,s,'pikeman'));
  assert.deepEqual([s.kind,s.xp,a.bossGift,a.docOffer,a.soldiers.length],['pikeman',xp,undefined,undefined,room]);
  assert.ok(!takeMen(a) && !takeGrant(a,a.soldiers[0],'spearman'), '하나만');
  const b = beat(); while (b.soldiers.length < 40) b.soldiers.push({ ...b.soldiers[0], id: b.nextId++ });
  assert.ok(takeMen(b)); assert.equal(b.soldiers.filter((x) => x.kind === 'p_twinScimitar').length,2);
  const c = beat(); c.bossGift = undefined; settle(c,{ ...win, won: false },true); assert.ok(!c.bossGift);
  assert.ok(grantable(a).every((x) => x.kind !== 'marksman'));
});

test('교리 미리보기는 모든 부대를 합산하고 대기병은 제외한다', () => {
  const a = newArmy(1,Array(10).fill('pikeman'),7);
  a.route.chapter = 2;
  takeBundle(a,LINE);
  a.soldiers.forEach((s,i) => { s.kind = 'pikeman'; s.squad = i===9 ? 0 : 1 + i%3; });
  assert.deepEqual(doctrinePreview(a,'pikeThrough'),{ n:9, before:2, after:3 });
  assert.equal(bossDoctrineOffer(a)[0],'pikeThrough');
  a.soldiers.slice(0,6).forEach(s=>s.squad=0);
  assert.deepEqual(doctrinePreview(a,'pikeThrough'),{ n:3, before:1, after:1 });
});

test('목표 전투의 교리 추가는 각성과 분리하고 카드 하나만 소비한다', () => {
  const a = newArmy(1,Array(6).fill('hunter'),7);
  takeBundle(a,LINE);
  a.soldiers.forEach(s=>{s.kind='hunter';s.squad=1;});
  assert.ok(!lootOffer(a).some(l=>'doctrine' in l));
  a.loot = lootOffer(a,'seal');
  assert.equal(a.loot.length,3);
  const i = a.loot.findIndex(l=>'doctrine' in l);
  assert.ok(i>=0);
  const got = (a.loot[i] as { doctrine: DoctrineId }).doctrine;
  assert.ok(doctrinePreview(a,got).after>=1,'지금 부대로 바로 켜지는 교리를 먼저');
  takeLoot(a,i);
  assert.ok(!a.loot && a.docSet?.includes(got) && !a.doctrines?.includes(got));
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

test('장수 장비: 망토와 투구는 아군 전원에게 닿고, 직접 지정한 표적은 바꾸지 않는다', () => {
  const {b,h,x,other,e}=scene('roqueHook');
  const target = addUnitAt(b,'enemy','conscript',h.x+2,h.z); x.target=target;
  hurt(b,e,15,h,false);
  assert.equal(x.hookTarget,e.id); assert.equal(other.hookTarget,undefined); assert.equal(x.target,target);
  const c=scene('crownHelm');
  c.x.stun=c.other.stun=2;
  hurt(c.b,c.e,999,c.h,false);
  assert.equal(c.x.stun,0); assert.equal(c.other.stun,0);
  const r=scene('cloak');
  const to=[...r.b.island.tiles.values()].map(toWorld).find(p=>p.x<r.h.x-2)!;
  order(r.b,[r.h.id],to);
  assert.equal(r.x.retreatUntil,r.b.t+3); assert.equal(r.other.retreatUntil,r.b.t+3);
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
    takeBundle(a,LINE);
    a.route.realm = 'south'; a.route.chapter = 2;
    a.soldiers.forEach(s => { s.kind = 'hunter'; s.squad = 1; });
    a.loot = lootOffer(a,'seal');
    save(store,a,'map'); a = load(store)!.army;
    const i = a.loot!.findIndex(l => 'doctrine' in l);
    assert.ok(i >= 0);
    const got = (a.loot![i] as { doctrine: DoctrineId }).doctrine;
    takeLoot(a,i);
    if (exhausted) a.relics = [...RELIC_POOL];
    settle(a,win,true);
    save(store,a,'map'); a = load(store)!.army;
    assert.ok(a.docOffer?.length && a.docSet?.includes(got));
    a.docOffer = [got]; takeDoctrine(a,got);
    save(store,a,'map'); a = load(store)!.army;
    assert.deepEqual(a.doctrines,[got]); assert.ok(DOCTRINES[got]);
    assert.ok(!a.loot && !a.docOffer && !a.offer);
  }
});
