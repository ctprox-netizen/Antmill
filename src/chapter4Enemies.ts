// Independent chapter 4 node 1 combat adapter. No changes to shared engine/route.
import { addUnitAt, startBattle, step, tileAt, type Battle, type Unit } from './battle.ts';
import { type Army } from './army.ts';
import { MODE, UNITS, type UnitKind } from './data.ts';
import { toWorld } from './hex.ts';
import { advanceCoastAssault, CHAPTER4_COAST_RULES, initialCoastAssault, makeChapter4Coast, type CoastAssaultState, type Chapter4Coast } from './chapter4Coast.ts';

export const COAST_ENEMY_FACTION = { id: 'blackCrown', name: '검은왕관 수비군' } as const;
// Existing combat profiles and models are deliberate placeholders, not new global unit kinds.
export const COAST_ENEMY_TYPES = {
  shield: { name:'왕관 방패병', kind:'ironShield', power:1.1, role:'screen' },
  pike: { name:'왕관 장창병', kind:'whitePike', power:1, role:'reserve' },
  crossbow: { name:'왕관 쇠뇌병', kind:'heavyXbow', power:1, role:'shooter' },
  assault: { name:'왕관 철퇴병', kind:'heavyMace', power:1, role:'sortie' },
  heavy: { name:'왕관 중갑병', kind:'heavyShield', power:1, role:'screen' },
  knight: { name:'왕관 창기병', kind:'lionKnight', power:1, role:'reserve' },
  guard: { name:'왕관 친위병', kind:'royalGuard', power:1.12, role:'reserve' },
} as const satisfies Record<string,{name:string;kind:UnitKind;power:number;role:NonNullable<Unit['guardRole']>}>;
export type CoastEnemyType = keyof typeof COAST_ENEMY_TYPES;
export type CoastEnemyGroup = 'front'|'reserve'|'objective';
export interface CoastEnemy { unit:Unit; type:CoastEnemyType; group:CoastEnemyGroup }
export interface CoastBattle {
  battle:Battle; map:Chapter4Coast; enemies:CoastEnemy[];
  policy:CoastAssaultState; counterattack:boolean;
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
export function startCoastBattle(army:Army,seed=401):CoastBattle {
  const map=makeChapter4Coast(seed);
  const selected={...army,soldiers:army.soldiers.filter(s=>(s.squad??1)>0).slice(0,CHAPTER4_COAST_RULES.deployedSoldiers),
    route:{...army.route,chapter:4,realm:'west' as const}};
  // Prevent the existing inland-realm generator from replacing the authored map.
  const b=startBattle({...map.island,continental:true},selected,seed,false,false,undefined,{waves:[],tiers:[]});
  b.island=map.island;
  b.foeMight=1; // explicit per-role tuning, independent of the former chapter's difficulty curve
  b.huts=undefined; b.features=undefined; b.tactics=[];
  // An unscheduled empty wave sentinel keeps ordinary elimination victory disabled.
  // No regular wave is spawned; the adapter exclusively owns capture victory.
  b.waves=[[]]; b.tiers=[[]]; b.wave=0; b.nextWave=Infinity;
  const flag=toWorld(map.objective);
  b.flag={...flag,tile:map.objective,held:0};
  const enemies:CoastEnemy[]=[];
  function line(group:CoastEnemyGroup,type:CoastEnemyType,z:number,xs:number[]) {
    for(const x of xs){
      const t=tileAt(b,x,z);
      if(!t || t.wall || t.h!==0) throw new Error('Invalid crown deployment '+type+' '+x+' '+z+' '+JSON.stringify(t));
      const def=COAST_ENEMY_TYPES[type];
      const u=addUnitAt(b,'enemy',def.kind,x,z,def.power);
      u.tier=UNITS[def.kind].tier??1;
      u.home={x:u.x,z:u.z}; u.guard=true; u.guardRole=def.role;
      u.facing=0; // face the beach; engine updates on acquisition
      enemies.push({unit:u,type,group});
    }
  }
  const first=toWorld(map.firstGate).z, rear=toWorld(map.reservePoint).z;
  line('front','shield',first+.7,[-5,-3,-1,1,3,5]);
  line('front','pike',first-.65,[-3.6,-1.2,1.2,3.6]);
  line('front','crossbow',first-2.2,[-5,-1.7,1.7,5]);
  line('front','assault',first+2,[-4.3,4.3]);
  line('reserve','heavy',rear-1.5,[-4.5,-1.5,1.5,4.5]);
  line('reserve','crossbow',rear-3.3,[-3,3]);
  line('reserve','knight',rear-4.7,[-5,-1.7,1.7,5]);
  line('objective','guard',flag.z+.4,[-1.1,1.1]);
  return {battle:b,map,enemies,policy:initialCoastAssault(),counterattack:false};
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
  if(!coast.counterattack && b.events.slice(eventStart).some(e=>e.type==='hit'&&e.ranged&&
      coast.enemies.some(m=>m.group==='front'&&m.unit.id===e.id)&&
      b.units.some(u=>u.id===e.by&&u.side==='ally'))){
    coast.counterattack=true;
    for(const m of coast.enemies)if(m.group==='front'&&m.type==='assault'&&living(m.unit))activate(m.unit);
  }
  const allies=b.units.filter(u=>u.side==='ally'&&living(u));
  const frontZ=toWorld(coast.map.firstGate).z;
  const flag=b.flag!;
  const next=advanceCoastAssault(coast.policy,{
    dt,livingAllies:allies.length,
    livingFirstLine:coast.enemies.filter(m=>m.group==='front'&&living(m.unit)).length,
    allyBeyondFirstLine:allies.some(u=>u.z<frontZ-.9),
    alliesAtObjective:allies.filter(u=>distance(u,flag)<=MODE.flagReach).length,
    enemiesAtObjective:b.units.filter(u=>u.side==='enemy'&&living(u)&&distance(u,flag)<=MODE.flagGuard).length,
  });
  coast.policy=next.state;
  if(next.releaseReserve)for(const m of coast.enemies)if(m.group==='reserve'&&living(m.unit))activate(m.unit);
  flag.held=coast.policy.heldSeconds;
  if(coast.policy.won&&b.phase==='fight'){
    b.phase='over'; b.won=true;
    b.events.push({type:'end',won:true});
  }
}
