// Command layer: reads a local observation, chooses a doctrine and assigns the
// soldiers already in the entry group. No extra units, stat bonuses or battle RNG.
import { UNITS, type Realm, type UnitKind } from './data.ts';

export type Threat = 'ranged'|'cavalry'|'spear'|'shield'|'armour'|'light'|'mixed';
export type Doctrine = 'normal'|'shieldAdvance'|'screenedFire'|'wideAttack'|'mountedFlank'|'pikeScreen'|'rangedProbe'|'armourFocus'|'closeRanks';
export type CommandRole = 'front'|'flank'|'screen'|'fire'|'reserve';
export interface ObservedTroop {kind:UnitKind; ranged:boolean}
export interface CommandTroop extends ObservedTroop {id:number}
export const COMMAND = { interval:6, prep:.8, sight:10, minObserved:3, minGroup:3, manoeuvre:1.8 } as const;

// Counts are exclusive: a mounted archer currently shooting is a ranged
// threat, a dismounted/exhausted hybrid is classified by its current weapon.
export function threatProfile(seen:readonly ObservedTroop[]) {
  const counts:Record<Threat,number>={ranged:0,cavalry:0,spear:0,shield:0,armour:0,light:0,mixed:0};
  for(const t of seen){
    const s=UNITS[t.kind];
    const k:Threat=t.ranged?'ranged':s.mounted?'cavalry':s.antiCharge?'spear':
      (s.def??0)>=5?'armour':(s.shield??1)<=.7?'shield':s.speed>=2.3&&(s.def??0)<=3?'light':'mixed';
    counts[k]++;
  }
  const sorted=(Object.keys(counts) as Threat[]).filter(k=>k!=='mixed').sort((a,b)=>counts[b]-counts[a]);
  const first=sorted[0],second=sorted[1],total=seen.length;
  // A mixed host shouldn't trigger a wholesale change due to one scout.
  const dominant:Threat=total>=COMMAND.minObserved&&counts[first]/total>=.45&&(counts[first]-counts[second])/total>=.12?first:'mixed';
  return {counts,total,dominant};
}
const normal:Record<Threat,Doctrine>={ranged:'normal',cavalry:'normal',spear:'normal',shield:'normal',armour:'normal',light:'normal',mixed:'normal'};
const doctrine:Record<Realm,Record<Threat,Doctrine>>={
  dead:normal,
  bandits:{ranged:'wideAttack',cavalry:'pikeScreen',spear:'rangedProbe',shield:'wideAttack',armour:'armourFocus',light:'closeRanks',mixed:'normal'},
  pirates:{ranged:'shieldAdvance',cavalry:'pikeScreen',spear:'rangedProbe',shield:'wideAttack',armour:'armourFocus',light:'closeRanks',mixed:'normal'},
  north:{ranged:'shieldAdvance',cavalry:'pikeScreen',spear:'rangedProbe',shield:'wideAttack',armour:'armourFocus',light:'closeRanks',mixed:'normal'},
  west:{ranged:'screenedFire',cavalry:'pikeScreen',spear:'rangedProbe',shield:'wideAttack',armour:'armourFocus',light:'closeRanks',mixed:'normal'},
  south:{ranged:'wideAttack',cavalry:'pikeScreen',spear:'rangedProbe',shield:'wideAttack',armour:'armourFocus',light:'wideAttack',mixed:'normal'},
  white:{ranged:'screenedFire',cavalry:'pikeScreen',spear:'rangedProbe',shield:'wideAttack',armour:'armourFocus',light:'closeRanks',mixed:'normal'},
  lion:{ranged:'mountedFlank',cavalry:'pikeScreen',spear:'rangedProbe',shield:'mountedFlank',armour:'armourFocus',light:'closeRanks',mixed:'normal'},
  wolf:{ranged:'mountedFlank',cavalry:'wideAttack',spear:'rangedProbe',shield:'mountedFlank',armour:'armourFocus',light:'wideAttack',mixed:'normal'},
};
export const DOCTRINE_LABEL:Record<Doctrine,string>={
  normal:'기존 전술',shieldAdvance:'방패 엄호 진격!',screenedFire:'엄호 사격!',wideAttack:'산개 우회!',mountedFlank:'기동부대 우회!',
  pikeScreen:'창병 엄호!',rangedProbe:'원거리 견제!',armourFocus:'중갑 집중 공격!',closeRanks:'전열 공조!',
};
const isSpear=(t:CommandTroop)=>!t.ranged&&!!UNITS[t.kind].antiCharge;
const isShield=(t:CommandTroop)=>!t.ranged&&!UNITS[t.kind].mounted&&(UNITS[t.kind].shield??1)<=.7;
const isRider=(t:CommandTroop)=>!t.ranged&&!!UNITS[t.kind].mounted;
const isMobile=(t:CommandTroop)=>!t.ranged&&(isRider(t)||(UNITS[t.kind].speed>=2.25&&!isSpear(t)&&!isShield(t)));
const isPiercer=(t:CommandTroop)=>t.ranged&&(UNITS[t.kind].pierce??0)>=.25||!t.ranged&&((UNITS[t.kind].shieldBreak??1)>1||(UNITS[t.kind].pierce??0)>=.3);

/** Availability gates prevent a plan from asking for absent weapons. */
export function chooseDoctrine(realm:Realm,threat:Threat,own:readonly CommandTroop[],variant=0):Doctrine {
  let plan=doctrine[realm][threat];
  const has=(f:(t:CommandTroop)=>boolean)=>own.some(f);
  if(plan==='mountedFlank'&&!has(isRider))plan=has(isMobile)?'wideAttack':has(isShield)?'shieldAdvance':'normal';
  if(plan==='wideAttack'&&!has(isMobile))plan=has(isShield)?'shieldAdvance':'normal';
  if(plan==='shieldAdvance'&&!has(isShield))plan=has(t=>t.ranged)?'rangedProbe':'normal';
  if(plan==='screenedFire'&&!(has(isShield)&&has(t=>t.ranged)))plan=has(isShield)?'shieldAdvance':has(t=>t.ranged)?'rangedProbe':'normal';
  if(plan==='pikeScreen'&&!has(isSpear))plan=has(t=>t.ranged)?'rangedProbe':'normal';
  if(plan==='rangedProbe'&&!has(t=>t.ranged))plan=has(t=>isMobile(t)&&(!isRider(t)||threat!=='spear'))?'wideAttack':'normal';
  if(plan==='armourFocus'&&!has(isPiercer))plan=has(isMobile)?'wideAttack':'normal';
  // A shield advance is a response to incoming missiles, not an answer
  // to an opposing shield wall; absent mobile attackers, fight normally.
  if(plan==='shieldAdvance'&&threat!=='ranged')plan='normal';
  // A stable group-derived variant, rather than consuming campaign RNG or
  // changing its mind every few seconds. Only alternate if the role exists.
  if(variant===0&&plan==='mountedFlank'&&has(t=>t.ranged)&&realm==='wolf')plan='rangedProbe';
  return plan;
}
export function assignCommandRoles(plan:Doctrine,own:readonly CommandTroop[],threat:Threat='mixed'):Record<number,CommandRole> {
  const roles:Record<number,CommandRole>={};
  const sorted=[...own].sort((a,b)=>a.id-b.id);
  for(const t of sorted)roles[t.id]=t.ranged?'fire':'front';
  const limit=Math.max(1,Math.floor(sorted.length/3));
  if(plan==='wideAttack'||plan==='mountedFlank'){
    const mobile=sorted.filter(t=>plan==='mountedFlank'?isRider(t):isMobile(t)&&(threat!=='spear'||!isRider(t))).sort((a,b)=>UNITS[b.kind].speed-UNITS[a.kind].speed||a.id-b.id);
    for(const t of mobile.slice(0,limit))roles[t.id]='flank';
  }
  if(plan==='pikeScreen'||plan==='screenedFire'||plan==='shieldAdvance'||plan==='rangedProbe'){
    const screen=sorted.filter(plan==='pikeScreen'?isSpear:isShield);
    // Shared cap: screens and reserves together never exceed one third.
    const reserve=plan==='rangedProbe'&&threat==='spear'&&sorted.some(t=>t.ranged)
      ?sorted.filter(isRider).slice(0,limit):[];
    for(const t of reserve)roles[t.id]='reserve';
    const chosen=screen.slice(0,limit-reserve.length);
    for(const t of chosen)roles[t.id]='screen';
    if(plan==='pikeScreen'&&chosen.length>=2)roles[chosen[chosen.length-1].id]='reserve';
  }
  if(plan==='armourFocus')for(const t of sorted.filter(isPiercer))roles[t.id]='fire';
  return roles;
}
export function formationScale(plan:Doctrine):number {
  return plan==='wideAttack'||plan==='mountedFlank'?1.3:plan==='closeRanks'?.9:1;
}
