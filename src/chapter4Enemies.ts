// Independent chapter 4 node 1 adapter, using dedicated Black Crown unit IDs.
import { addUnitAt, sight, strikeWorks, startBattle, step, tileAt, type Battle, type Unit, type Host } from './battle.ts';
import { type Army } from './army.ts';
import { MODE, UNITS, ORIGINS, type Origin, type UnitKind } from './data.ts';
import { toWorld } from './hex.ts';
import { legionPeople } from './chapter4Clash.ts';
import { advanceCoastAssault, CHAPTER4_COAST_RULES, initialCoastAssault, makeChapter4Coast, type CoastAssaultState, type Chapter4Coast } from './chapter4Coast.ts';

export const COAST_ENEMY_FACTION = { id: 'blackCrown', name: '검은왕관 수비군' } as const;
// Separate enemy profiles use the regular engine, not aliases of earlier factions.
export const COAST_ENEMY_TYPES = {
  shield: { name:'왕관 방패병', kind:'crownShield', power:1, role:'screen' },
  pike: { name:'왕관 장창병', kind:'crownPike', power:1, role:'reserve' },
  crossbow: { name:'왕관 쇠뇌병', kind:'crownCrossbow', power:1, role:'shooter' },
  assault: { name:'왕관 철퇴병', kind:'crownMace', power:1, role:'sortie' },
  heavy: { name:'왕관 중갑병', kind:'crownHeavy', power:1, role:'screen' },
  knight: { name:'왕관 창기병', kind:'crownKnight', power:1, role:'reserve' },
  guard: { name:'왕관 친위병', kind:'crownGuard', power:1, role:'reserve' },
} as const satisfies Record<string,{name:string;kind:UnitKind;power:number;role:NonNullable<Unit['guardRole']>}>;
export type CoastEnemyType = keyof typeof COAST_ENEMY_TYPES;
export type CoastEnemyGroup = 'front'|'reserve'|'objective';
export interface CoastEnemy { unit:Unit; type:CoastEnemyType; group:CoastEnemyGroup; ridge:boolean }
export interface CoastBattle {
  battle:Battle; map:Chapter4Coast; enemies:CoastEnemy[];
  beacon:{x:number;z:number;hp:number;max:number}; // 봉화대: struck down, no reserve is called up
  policy:CoastAssaultState; counterattack:boolean;
  captain:Unit; // 수비대장: the battle is won when he falls (0.230.5; before, a 3-second stand on the height)
}
const encounters = new WeakMap<Battle,CoastBattle>();
export const coastFor = (battle:Battle) => encounters.get(battle);
export function coastHost():Host {
  const counts:Record<CoastEnemyType,number>={shield:10,pike:6,crossbow:6,assault:2,heavy:2,knight:4,guard:2};
  const kinds=Object.entries(counts).flatMap(([k,n])=>Array<UnitKind>(n).fill(COAST_ENEMY_TYPES[k as CoastEnemyType].kind));
  return {waves:[kinds],tiers:[kinds.map(k=>UNITS[k].tier??1)]};
}
const living = (u:Unit) => !u.fallen;
const distance = (a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
function activate(u:Unit) {
  u.guard=false; u.home=undefined; u.guardRole=undefined;
  u.foe=null; u.think=0;
}

/** The caller supplies the actual surviving army and its chosen squads.
 *  Only the first 20 active soldiers deploy; the saved army itself is unchanged.
 *  Temporary relic/mercenary reinforcements retain the engine's normal rules. */
/** Who rows the landing boats: the coalition people's own levies. */
export const OARSMEN: Partial<Record<Origin, UnitKind>> = { coast: 'conscript', mountain: 'highlander', forest: 'woodsman', wetland: 'marshRecruit', nomad: 'nomadRecruit' };
export function startCoastBattle(army:Army,seed=401):CoastBattle {
  const map=makeChapter4Coast(seed);
  const selected={...army,soldiers:army.soldiers.filter(s=>(s.squad??1)>0).slice(0,CHAPTER4_COAST_RULES.deployedSoldiers),
    route:{...army.route,chapter:4,realm:'west' as const}};
  // Prevent the existing inland-realm generator from replacing the authored map.
  const b=startBattle({...map.island,continental:true},selected,seed,false,false,undefined,{waves:[],tiers:[]});
  b.island=map.island;
  { const o=legionPeople(army,()=>0); b.oarsmen=OARSMEN[o]??ORIGINS[o]?.recruit??'conscript'; } // a played foe people rows its own recruits
  b.foeMight=1; // explicit per-role tuning, independent of the former chapter's difficulty curve
  b.huts=undefined; b.features=undefined; b.tactics=[];
  // An unscheduled empty wave sentinel keeps ordinary elimination victory disabled.
  // No regular wave is spawned; the adapter exclusively owns capture victory.
  b.waves=[[]]; b.tiers=[[]]; b.wave=0; b.nextWave=Infinity;
  const flag=toWorld(map.objective);
  b.flag={...flag,tile:map.objective,held:0};
  const enemies:CoastEnemy[]=[];
  function line(group:CoastEnemyGroup,type:CoastEnemyType,h:number,z:number,xs:number[]) {
    for(const x of xs){
      const t=tileAt(b,x,z);
      if(!t || t.wall || t.h!==h || t.ramp>=0) throw new Error('Invalid crown deployment '+type+' '+x+' '+z+' '+JSON.stringify(t));
      const def=COAST_ENEMY_TYPES[type];
      const u=addUnitAt(b,'enemy',def.kind,x,z,def.power*CHAPTER4_COAST_RULES.foePower);
      u.tier=UNITS[def.kind].tier??1;
      u.home={x:u.x,z:u.z}; u.guard=true; u.guardRole=def.role;
      u.facing=0; // face the beach; engine updates on acquisition
      enemies.push({unit:u,type,group,ridge:map.flankPosts.includes(t) || map.firingLedge.includes(t)});
    }
  }
  const first=toWorld(map.firstGate).z, rear=toWorld(map.reservePoint).z, final=toWorld(map.finalGate).z;
  const flanked=map.flankPosts.length===2;
  line('front','shield',1,first+.7,[-3,-1.8,-.6,.6,1.8,3]);
  line('front','pike',1,first-.25,[-2.4,-.8,.8,2.4]);
  line('front','crossbow',1,first-2.2,flanked?[0]:[-4.2,-1.4,1.4,4.2]);
  line('front','assault',1,first+2,[-4.3,4.3]);
  line('reserve','heavy',1,rear,flanked?[-1.5,1.5]:[-4.5,-1.5,1.5,4.5]);
  line('reserve','shield',2,final+.7,[-1.1,1.1]);
  line('reserve','pike',2,final-.25,[-2.2,2.2]);
  line('reserve','crossbow',2,final-2.598,[-3,3]);
  line('reserve','knight',1,rear-5.196,[-5,-1.7,1.7,5]);
  line('objective','guard',2,flag.z+.4,[-1.1,1.1]);
  // Move one more central shooter to the broad left shelf.
  if(flanked) for(const p of map.flankPosts){ const w=toWorld(p), k=Math.sign(w.x); line('reserve','shield',2,w.z+.45,[w.x]); line('front','crossbow',2,w.z-.5,[w.x+k*.35]); }
  if(flanked) {
    const left = toWorld(map.flankPosts[0]);
    line('front','crossbow',2,left.z-.5,[left.x-1.05]);
  }
  // 수비대장 on the height by the banner: tough, guarded by the 친위병, and the battle's end
  const capDef=COAST_ENEMY_TYPES.heavy;
  const captain=addUnitAt(b,'enemy',capDef.kind,flag.x,flag.z-.9,capDef.power*CHAPTER4_COAST_RULES.foePower*CHAPTER4_COAST_RULES.captainPower);
  captain.tier=3; captain.captain=true; captain.home={x:captain.x,z:captain.z}; captain.guard=true; captain.guardRole='reserve'; captain.facing=0;
  const post=toWorld(map.beacon), beacon={x:post.x+1,z:post.z-.5,hp:CHAPTER4_COAST_RULES.beaconHp,max:CHAPTER4_COAST_RULES.beaconHp};
  (b.props??=[]).push({x:beacon.x,z:beacon.z,r:BEACON_R,kind:'post',turn:0}); // solid while it stands
  const encounter={battle:b,map,enemies,beacon,policy:initialCoastAssault(),counterattack:false,captain};
  encounters.set(b,encounter);
  return encounter;
}

const BEACON_R=.8;
/** 봉화대: every man of the army sent up to it strikes at it, blow by blow, unless a foe is near; a shooter from his own range. */
function strikeBeacon(coast:CoastBattle,dt:number) {
  const b=coast.battle, t=coast.beacon;
  if(t.hp<=0||coast.policy.breached)return;
  const foes=b.units.filter(u=>u.side==='enemy'&&living(u)&&u.rising<=0), stand={x:t.x,z:t.z,tile:coast.map.beacon};
  const {took}=strikeWorks(b,b.units.filter(u=>u.side==='ally'),[t],{deep:BEACON_R,near:CHAPTER4_COAST_RULES.beaconNear,shot:12,
    dmg:u=>UNITS[u.kind].dmg*u.power,
    keep:(u,ranged)=>foes.some(f=>distance(f,u)<=4)||(ranged?!sight(b,u,stand):u.tile.h!==2)},dt); // the watch first; then from the ridge it stands on
  t.hp=Math.max(0,t.hp-took);
  if(t.hp<=0){ b.props=b.props?.filter(o=>o.x!==t.x||o.z!==t.z); (b.notes??=[]).push('봉화대 파괴 · 적 지원군이 오지 않음'); }
}

/** Use instead of step() for this encounter. Combat is still the real engine,
 *  but reserves and victory follow the coast-specific policy. */
export function stepCoastBattle(coast:CoastBattle,dt:number) {
  const b=coast.battle;
  if(b.phase==='over'||!Number.isFinite(dt)||dt<=0)return;
  // A ranged hit on the front releases its two assault men; the shield/pike line
  // does not all abandon the gate. This also works before the enemy is in melee.
  const eventStart=b.events.length;
  step(b,dt);
  const frontHits=b.events.slice(eventStart).filter(e=>e.type==='hit'&&
      coast.enemies.some(m=>m.group==='front'&&!m.ridge&&m.unit.id===e.id)&&
      b.units.some(u=>u.id===e.by&&u.side==='ally'));
  if(!coast.counterattack && frontHits.some(e=>e.type==='hit'&&e.ranged)){
    coast.counterattack=true;
    for(const m of coast.enemies)if(m.group==='front'&&m.type==='assault'&&living(m.unit))activate(m.unit);
  }
  const allies=b.units.filter(u=>u.side==='ally'&&living(u));
  const frontZ=toWorld(coast.map.firstGate).z;
  const flag=b.flag!;
  strikeBeacon(coast,dt);
  const next=advanceCoastAssault(coast.policy,{
    dt,livingAllies:allies.length,
    // A fight on a ridge alone does not alert central reserves.
    livingFirstLine:coast.enemies.filter(m=>m.group==='front'&&(m.ridge||living(m.unit))).length,
    beaconBroken:coast.beacon.hp<=0,
    frontUnderAttack:frontHits.length>0,
    allyBeyondFirstLine:allies.some(u=>u.tile.h>=1&&Math.abs(u.tile.q+u.tile.r/2)<=5&&!coast.map.firingLedge.includes(u.tile)&&u.z<frontZ-1.5),
    alliesAtObjective:allies.filter(u=>distance(u,flag)<=MODE.flagReach).length,
    enemiesAtObjective:b.units.filter(u=>u.side==='enemy'&&living(u)&&distance(u,flag)<=MODE.flagGuard).length,
  });
  if(next.releaseSupport)for(const m of coast.enemies)if(m.group==='reserve'&&m.type==='heavy'&&living(m.unit))activate(m.unit);
  if(next.state.breached&&!coast.policy.breached)
    for(const m of coast.enemies)if(m.group==='front'&&m.type!=='crossbow'&&living(m.unit))activate(m.unit);
  if(next.releaseReserve)
    for(const m of coast.enemies)if(m.type==='knight'&&living(m.unit))activate(m.unit);
  if(next.state.beaconBroken)for(const m of coast.enemies) // never called up: roused one by one as the army comes near
    if((m.type==='heavy'||m.type==='knight')&&m.unit.guard&&living(m.unit)&&allies.some(u=>distance(u,m.unit)<=CHAPTER4_COAST_RULES.reserveNear))activate(m.unit);
  coast.policy=next.state;
  flag.held=0;
  if(!living(coast.captain)&&b.phase==='fight'){
    b.phase='over'; b.won=true;
    b.events.push({type:'end',won:true});
  }
}

export function coastStatus(s:CoastAssaultState) {
  if(s.reserveReleased) return '창기병 출동';
  if(s.beaconBroken) return '봉화대 파괴 · 지원군 없음';
  return '좌측 사격 고지 · 우측 봉화대';
}
