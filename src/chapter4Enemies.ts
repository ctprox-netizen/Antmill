// Independent chapter 4 node 1 adapter, using dedicated Black Crown unit IDs.
import { addUnitAt, startBattle, step, tileAt, type Battle, type Unit, type Host } from './battle.ts';
import { type Army } from './army.ts';
import { MODE, UNITS, type Origin, type UnitKind } from './data.ts';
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
  policy:CoastAssaultState; counterattack:boolean;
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
  b.oarsmen=OARSMEN[legionPeople(army,()=>0)]??'conscript';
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
  if(flanked) line('front','crossbow',1,rear-2,[0]);
  line('front','assault',1,first+2,[-4.3,4.3]);
  line('reserve','heavy',1,rear,flanked?[-1.5,1.5]:[-4.5,-1.5,1.5,4.5]);
  line('reserve','shield',2,final+.7,[-1.1,1.1]);
  line('reserve','pike',2,final-.25,[-2.2,2.2]);
  line('reserve','crossbow',2,final-2.598,[-3,3]);
  line('reserve','knight',1,rear-5.196,[-5,-1.7,1.7,5]);
  line('objective','guard',2,flag.z+.4,[-1.1,1.1]);
  // One shield and one crossbow on each ridge.
  if(flanked) for(const p of map.flankPosts){ const w=toWorld(p), k=Math.sign(w.x); line('reserve','shield',2,w.z+.45,[w.x]); line('front','crossbow',2,w.z-.5,[w.x+k*.35]); }
  for(const m of enemies) if(m.group==='front'&&(m.type==='shield'||m.type==='pike')) m.unit.coastFront=true;
  const encounter={battle:b,map,enemies,policy:initialCoastAssault(),counterattack:false};
  encounters.set(b,encounter);
  return encounter;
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
  const post=toWorld(coast.map.beacon);
  const nearBeacon=(u:Unit)=>u.tile.h===2 && distance(u,post)<=CHAPTER4_COAST_RULES.beaconRadius;
  const next=advanceCoastAssault(coast.policy,{
    dt,livingAllies:allies.length,
    // A fight on a ridge alone does not alert central reserves.
    livingFirstLine:coast.enemies.filter(m=>m.group==='front'&&(m.ridge||living(m.unit))).length,
    beaconClear:allies.some(nearBeacon)&&!coast.enemies.some(m=>living(m.unit)&&nearBeacon(m.unit)),
    frontUnderAttack:frontHits.length>0,
    allyBeyondFirstLine:allies.some(u=>u.tile.h>=1&&Math.abs(u.tile.q+u.tile.r/2)<=5&&!coast.map.firingLedge.includes(u.tile)&&u.z<frontZ-1.5),
    alliesAtObjective:allies.filter(u=>distance(u,flag)<=MODE.flagReach).length,
    enemiesAtObjective:b.units.filter(u=>u.side==='enemy'&&living(u)&&distance(u,flag)<=MODE.flagGuard).length,
  });
  if(next.releaseSupport)for(const m of coast.enemies)if(m.group==='reserve'&&m.type==='heavy'&&living(m.unit))activate(m.unit);
  if(next.state.breached&&!coast.policy.breached)
    for(const m of coast.enemies)if(m.group==='front'&&m.type!=='crossbow'&&living(m.unit))activate(m.unit);
  if(next.state.beaconBroken&&!coast.policy.beaconBroken){
    // Off the field until the delayed signal: no blocking, attacking or taking splash damage.
    const riders=new Set(coast.enemies.filter(m=>m.type==='knight').map(m=>m.unit));
    b.units=b.units.filter(u=>!riders.has(u));
    for(const u of b.units){
      if(u.foe && riders.has(u.foe)) u.foe=null;
      if(u.target && riders.has(u.target)) u.target=null;
    }
  }
  if(next.releaseReserve) for(const {type,unit:u} of coast.enemies){
    if(type!=='knight'||!living(u)) continue;
    if(next.state.beaconBroken){
      const rear=toWorld(coast.map.objective);
      u.x=Math.sign(u.x)*(Math.abs(u.x)>3 ? 13.5 : 12);
      u.z=rear.z+(Math.abs(u.x)>13 ? 0 : 2.598); u.tile=tileAt(b,u.x,u.z)!;
      u.walkIn={x:u.x,z:u.z-10,t:3}; u.rising=u.walkIn.t; u.facing=0;
      b.units.push(u);
    }
    activate(u);
  }
  coast.policy=next.state;
  flag.held=coast.policy.heldSeconds;
  if(coast.policy.won&&b.phase==='fight'){
    b.phase='over'; b.won=true;
    b.events.push({type:'end',won:true});
  }
}

export function coastStatus(s:CoastAssaultState) {
  if(s.reserveReleased) return '창기병 출동';
  if(s.breached) return `창기병 출동까지 ${Math.ceil(s.delayLeft)}초`;
  if(s.beaconBroken) return `봉화대 파괴 · 돌파 후 창기병 ${CHAPTER4_COAST_RULES.knightDelay}초 지연`;
  if(s.beaconHeld>0) return `봉화대 파괴 중 ${s.beaconHeld.toFixed(1)}/${CHAPTER4_COAST_RULES.beaconSeconds}초`;
  return '좌측 사격 고지 · 우측 봉화대';
}
