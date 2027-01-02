import { test } from 'node:test';
import assert from 'node:assert/strict';
import { takeGrant, takeMen, grantable, newArmy, settle, doctrinePreview, takeDoctrine, lootOffer, takeLoot, bossDoctrineOffer, goalDoctrines, docIsNew } from './army.ts';
import { addUnitAt, hurt, result, startBattle, step } from './battle.ts';
import { makeIsland } from './island.ts';
import { newTally, recordDamage, lossFacts, nextMove } from './battleWhy.ts';
import { RELIC_POOL, realmsForChapter, type UnitKind } from './data.ts';
import { DOCTRINES, type DoctrineId } from './doctrine.ts';

const LINE: DoctrineId[] = ['holdGround','pikeThrough','quickLoad'];
const win = { won: true, kills: new Map(), xp: new Map(), heroKills: new Map(), fallen: [], fallenHeroes: [] };
test('1~3장 아홉 보스 모두 한 번 선택하고 남방도 교리 추가 가능', () => {
  for (const ch of [1,2,3]) for (const realm of realmsForChapter(ch)) {
    const a = newArmy(1,['conscript'],7);
    a.route.realm = realm; a.route.chapter = ch; a.docSet = [...LINE];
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
  const beat = () => { const a = newArmy(1,['conscript','spearman'],7); a.route.realm = 'south'; a.route.chapter = 2; a.docSet = [...LINE]; settle(a,win,true); return a; };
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
  a.docSet = [...LINE];
  a.soldiers.forEach((s,i) => { s.kind = 'pikeman'; s.squad = i===9 ? 0 : 1 + i%3; });
  assert.deepEqual(doctrinePreview(a,'pikeThrough'),{ n:9, before:2, after:3 });
  assert.equal(bossDoctrineOffer(a)[0],'pikeThrough');
  a.soldiers.slice(0,6).forEach(s=>s.squad=0);
  assert.deepEqual(doctrinePreview(a,'pikeThrough'),{ n:3, before:1, after:1 });
});

test('목표 전투는 교리 셋 중 하나를 주고, 추가는 각성과 따로다', () => {
  const a = newArmy(1,Array(6).fill('hunter'),7);
  a.docSet = [...LINE];
  a.soldiers.forEach(s=>{s.kind='hunter';s.squad=1;});
  assert.ok(!lootOffer(a).some(l=>'doctrine' in l));
  a.loot = lootOffer(a,'seal');
  assert.equal(a.loot.length,3);
  const i = a.loot.findIndex(l=>'doctrine' in l);
  assert.ok(i>=0);
  const got = (a.loot[i] as { doctrine: DoctrineId }).doctrine;
  assert.ok(docIsNew(a,got));
  takeLoot(a,i);
  assert.ok(!a.loot && a.docSet?.includes(got) && !a.doctrines?.includes(got));
});

function scene(relic: 'cloak'|'crownHelm') {
  const kinds: UnitKind[]=['pikeman','pikeman','hunter','hunter','hunter','pikeman'];
  const a=newArmy(1,kinds,33);
  a.soldiers.forEach((s,i)=>{s.kind=kinds[i]; s.squad=i>=4?2:1;});
  a.relics=[relic];
  const b=startBattle(makeIsland(33),a,33);
  const h=b.units.find(u=>u.hero && u.side==='ally')!;
  const [x,,bow,,other]=b.units.filter(u=>!u.hero && u.side==='ally');
  const e=addUnitAt(b,'enemy','conscript',h.x+1,h.z);
  return {b,h,x,bow,other,e};
}

test('투구는 근접 처치면 아군 전원의 기절을 풀고, 망토는 총대장이 쓰러져도 그 효과를 남긴다', () => {
  const c=scene('crownHelm');
  c.x.stun=c.other.stun=2;
  hurt(c.b,c.e,999,c.h,false);
  assert.equal(c.x.stun,0); assert.equal(c.other.stun,0);
  for (const keep of [true,false]) {
    const r=scene('cloak'); if (!keep) r.b.relics.clear();
    r.h.hp=0; r.h.fallen=true; step(r.b,0.05);
    assert.equal(!!r.b.cmd!.down,!keep,'망토가 있으면 총대장 효과가 남는다');
  }
});

test('후방 기병 피해의 시간과 피격 병종은 피해 유형과 별도로 기록한다', () => {
  const t=newTally(), ctx={field:['pikeman'] as UnitKind[],bench:[],ours:2,foes:2,cap:9,ready:0};
  recordDamage(t,{kind:'lancer'},'hunter',false,'rear',30,37.5);
  recordDamage(t,{kind:'conscript'},'hunter',false,'front',10,38);
  assert.equal(t.taken.cavalry,30);
  assert.deepEqual(lossFacts(t,ctx).slice(0,2).map(f=>f.n+' '+f.label),['75% 기병에 맞은 피해','75% 옆·뒤에서 맞은 피해']); assert.equal(t.exposure!.first,37.5);
  assert.match(nextMove(t,ctx)!,/창병.*옆에/);
});

test('장수 장비가 남은 저장: 망토·투구는 유물로, 갈고리칼은 금화로, 병사 장비는 보관함으로', async () => {
  const { fixEquipment } = await import('./army.ts');
  const a = newArmy(1,['conscript'],7), gold = a.gold;
  a.equipmentInventory={roqueHook:1,crownHelm:1}; a.heroes[0].equipment='cloak';
  a.heroes.push({...a.heroes[0],id:2,equipment:'cleaveAxe'});
  fixEquipment(a); fixEquipment(a);
  assert.deepEqual([...a.relics].sort(),['cloak','crownHelm']);
  assert.deepEqual(a.equipmentInventory,{cleaveAxe:1}); assert.equal(a.gold,gold+190);
  assert.ok(a.heroes.every(h=>!h.equipment));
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
    a.docSet = [...LINE];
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

test('첫 교리 이후 첫 칸은 발동 후보를 우대하고 나머지 칸은 다양하게 뽑는다', () => {
  const seen = new Map<DoctrineId, number>(); let suits = 0; const N = 300;
  for (let seed = 1; seed <= N; seed++) {
    const a = newArmy(1,Array(6).fill('hunter'),seed);
    a.soldiers.forEach(s=>{s.kind='hunter';s.squad=1;});
    assert.ok(goalDoctrines(a).some(d=>doctrinePreview(a,d).after>=1), '첫 교리: 지금 켜지는 것이 있다');
    for (const ch of [2,3]) {
      a.route.chapter = ch; a.docSet = [];
      const [first, ...rest] = goalDoctrines(a);
      for (const d of rest) seen.set(d, (seen.get(d) ?? 0) + 1);
      if (doctrinePreview(a, first).after >= 1) suits++;
    }
  }
  const counts = [...seen.values()];
  assert.ok(seen.size >= 20, `${seen.size}`); assert.ok(Math.max(...counts) < Math.min(...counts)*3.5, `${Math.min(...counts)}~${Math.max(...counts)}`);
  assert.ok(suits > N*1.2 && suits < N*2, `첫 칸에 켜지는 교리 ${suits}/${N*2}`);
});
