// Individual soldier equipment. Plain pieces fit anyone; the rest belong to one kind of soldier and do something only it can.
export type EquipmentTier = 1 | 2 | 3 | 4;
/** What a piece does beyond its numbers (battle.ts reads these off the unit's equipment). */
export type EquipmentFx = {
  catchShot?: true;
  pinSeconds?: number;
  followKill?: true;
  guardArrows?: number; // 큰 방패 덮개: an arrow at one beside it is taken on this shield this often
  fire?: number; // a shot sets the target alight this often
  bolt?: number; // a bolt goes on into the one behind for this share of its hit
  antiHorse?: number; // more damage on riders
  horseStun?: number; // a rider struck stands stunned this long
  thorns?: number; // this share of a melee blow taken goes back on the striker
  cleave?: true; // the swing carries on into those packed beside the target
  charge?: number; // a charge hits this much harder
  ammo?: number; // more javelins or axes to throw
  throwStun?: number; // a thrown hit staggers this much longer
  range?: number; // shoots this much farther
  arrows?: number; // 궁기병: more arrows in the quiver
  shotCd?: number; // 궁기병: shoots this much quicker (the sword not)
  boltDmg?: number; ignoreShield?: true; // 공성용 쇠뇌 틀: a heavier bolt, no shield turns it
  braceStun?: number; // 기사 사냥 장창: a charge stopped stands stunned this much longer
  doubleThrow?: number; // 쌍날 투척도끼: this often a second weapon flies with the first (one spent)
  meleeTaken?: number; // 강철 마갑: less from blows up close
  sabreDmg?: number; fastDraw?: true; // 궁기병: harder with the sword drawn; draws it in half the time
  rechargeRun?: number; // 징 박은 편자: the run a charge needs is this much shorter
  chargeCatch?: true; // 가죽 마갑끈: the first shot taken mid-charge is turned aside
  shoveBack?: number; // 방패 밀치기 손잡이: this often a melee striker is shoved back
  sideBlade?: true; // 짧은 보조검: a kill halves the next interval, twice a battle
  shotSlow?: number; // 매듭 화살: this often a shot slows the target for a second
  spareString?: number; // 예비 시위: once a battle a second bolt at this share of the first
};
export type EquipmentStats = {
  hp?: number; dmg?: number; speed?: number; cooldown?: number; // percentage multipliers (selected tier 3–4 items)
  hpFlat?: number; dmgFlat?: number; speedFlat?: number; cooldownFlat?: number;
  def?: number; pierce?: number; shield?: number; eva?: number;
  fx?: EquipmentFx;
};
/** Who may wear a piece: none for anyone. */
export type EquipmentFit = 'melee' | 'ranged' | 'shield' | 'spear' | 'xbow' | 'mounted' | 'thrown' | 'horseArcher' | 'hero';
/** What a 전용 piece asks of its wearer: an ability (the 「」 names are the 특성 chips) or, for the plainest pieces, how it fights. */
export const EQUIPMENT_FIT_NAME: Record<EquipmentFit, string> = { melee: '근접 공격', ranged: '활·쇠뇌 사격', shield: '방패', spear: '돌격 저지', xbow: '쇠뇌', mounted: '기마', thrown: '투척', horseArcher: '궁기병', hero: '장수' };
/** 외날 대도끼's sweep: at most this many beside the target, each for this share of the blow (a 휩쓸기 wave sweeps 3 at 60%). */
export const EQUIP_CLEAVE = { max: 2, dmg: 0.35 };
export interface EquipmentDef { name: string; tier: EquipmentTier; price: number; note: string; stats: EquipmentStats; fit?: EquipmentFit; boss?: true /* a boss's spoils alone, never sold */ }
export const EQUIPMENT = {
 // 1 일반
 leatherVest:{name:'질긴 가죽 조끼',tier:1,price:30,note:'최대 체력 +8',stats:{hpFlat:8}},
 paddedCoat:{name:'누빈 외투',tier:1,price:37,note:'최대 체력 +6, 방어력 +1',stats:{hpFlat:6,def:1}},
 swiftBoots:{name:'가벼운 행군화',tier:1,price:36,note:'이동 속도 +0.12',stats:{speedFlat:.12}},
 gripGloves:{name:'가죽 손아귀',tier:1,price:35,note:'공격 간격 -0.06초',stats:{cooldownFlat:.06}},
 luckyCharm:{name:'수호 매듭',tier:1,price:38,note:'회피 +3%',stats:{eva:3}},
 barbedHead:{name:'톱니 관통촉',tier:1,price:39,fit:'ranged',note:'방어력 관통 +8%',stats:{pierce:.08}},
 shieldStrap:{name:'강화 방패끈',tier:1,price:40,fit:'shield',note:'방어력 +1, 받는 원거리 피해 -8%',stats:{def:1,shield:.92}},
 spearGuard:{name:'창날 덧쇠',tier:1,price:38,fit:'spear',note:'기병에게 주는 피해 +25%',stats:{fx:{antiHorse:.25}}},
 throwPouch:{name:'투척 주머니',tier:1,price:36,fit:'thrown',note:'투창·투척도끼 +1자루',stats:{fx:{ammo:1}}},
 // 2 고급
 spareQuiver:{name:'여분 화살통',tier:2,price:62,fit:'horseArcher',note:'화살 +5',stats:{fx:{arrows:5}}},
 chainShirt:{name:'사슬 셔츠',tier:2,price:58,note:'최대 체력 +12, 방어력 +1, 이동 속도 -0.05',stats:{hpFlat:12,def:1,speedFlat:-.05}},
 warBoots:{name:'전투용 장화',tier:2,price:62,note:'이동 속도 +0.18',stats:{speedFlat:.18}},
 duelistWraps:{name:'결투가의 손목띠',tier:2,price:66,note:'공격 간격 -0.08초, 회피 +3%',stats:{cooldownFlat:.08,eva:3}},
 bloodOath:{name:'피의 맹세',tier:2,price:70,note:'공격력 +2, 최대 체력 -8',stats:{dmgFlat:2,hpFlat:-8}},
 temperedBlade:{name:'담금질한 칼날',tier:2,price:60,fit:'melee',note:'공격력 +2.5',stats:{dmgFlat:2.5}},
 steelPoint:{name:'강철 관통촉',tier:2,price:65,fit:'ranged',note:'방어력 관통 +12%',stats:{pierce:.12}},
 fireHead:{name:'기름 먹인 불화살촉',tier:2,price:68,fit:'ranged',note:'쏜 화살이 8% 확률로 적에게 불을 붙인다',stats:{fx:{fire:.08}}},
 crankHandle:{name:'정밀 장전 손잡이',tier:2,price:64,fit:'xbow',note:'공격 간격 -0.10초',stats:{cooldownFlat:.10}},
 reinforcedBuckler:{name:'보강 버클러',tier:2,price:68,fit:'shield',note:'방어력 +2',stats:{def:2}},
 spikedShield:{name:'징 박은 방패',tier:2,price:70,fit:'shield',note:'근접 공격을 받으면 그 피해의 25%를 공격한 적에게 돌려준다',stats:{fx:{thorns:.25}}},
 barding:{name:'누빈 마갑',tier:2,price:68,fit:'mounted',note:'최대 체력 +15%, 받는 원거리 피해 -15%',stats:{hp:.15,shield:.85}},
 // 3 희귀
 plateCoat:{name:'판금 흉갑',tier:3,price:96,note:'최대 체력 +15%, 방어력 +2, 이동 속도 -0.08',stats:{hp:.15,def:2,speedFlat:-.08}},
 windCloak:{name:'질풍 망토',tier:3,price:94,note:'이동 속도 +14%, 회피 +5%, 최대 체력 -4%',stats:{speed:.14,eva:5,hp:-.04}},
 guardianMedal:{name:'수호자의 훈장',tier:3,price:118,note:'방어력 +2, 최대 체력 +10',stats:{def:2,hpFlat:10}},
 executionerEdge:{name:'처형인의 날',tier:3,price:100,fit:'melee',note:'공격력 +18%',stats:{dmg:.18}},
 duelistSabre:{name:'명인의 결투검',tier:3,price:105,fit:'melee',note:'공격력 +1.5, 공격 간격 -0.08초',stats:{dmgFlat:1.5,cooldownFlat:.08}},
 cleaveAxe:{name:'외날 대도끼',tier:3,price:110,fit:'melee',note:'근접 공격이 옆에 붙은 적 둘까지 휩쓴다 (피해 35%)',stats:{fx:{cleave:true}}},
 armorPiercer:{name:'갑옷 파쇄촉',tier:3,price:122,fit:'ranged',note:'방어력 관통 +18%',stats:{pierce:.18}},
 longString:{name:'장궁 시위',tier:3,price:112,fit:'ranged',note:'사거리 +1',stats:{fx:{range:1}}},
 piercingBolt:{name:'꿰뚫는 볼트',tier:3,price:108,fit:'xbow',note:'볼트가 맞은 적 뒤의 적 하나를 더 꿰뚫는다 (피해 70%)',stats:{fx:{bolt:.7}}},
 hookSpear:{name:'갈고리 창',tier:3,price:110,fit:'spear',note:'기병에게 주는 피해 +30%, 맞은 기병은 0.6초 기절',stats:{fx:{antiHorse:.3,horseStun:.6}}},
 towerShield:{name:'큰 방패 덮개',tier:3,price:104,fit:'shield',note:'받는 원거리 피해 -30%, 곁(1.5칸)의 아군을 노린 화살을 절반 확률로 대신 맞는다',stats:{shield:.7,speedFlat:-.05,fx:{guardArrows:.5}}},
 shortBow:{name:'짧은 합성궁',tier:3,price:104,fit:'horseArcher',note:'사격 간격 -15%, 사거리 -0.5',stats:{fx:{shotCd:.15,range:-.5}}},
 curvedSabre:{name:'휘어진 기병도',tier:3,price:102,fit:'horseArcher',note:'칼을 든 동안 근접 피해 +30%, 칼 뽑는 시간 절반',stats:{fx:{sabreDmg:.3,fastDraw:true}}},
 spurs:{name:'돌격 박차',tier:3,price:106,fit:'mounted',note:'돌격 피해 +35%',stats:{fx:{charge:.35}}},
 barbedJav:{name:'미늘 투창촉',tier:3,price:102,fit:'thrown',note:'공격력 +15%, 맞은 적이 두 배로 오래 비틀거린다',stats:{dmg:.15,fx:{throwStun:2}}},
 // 4 전설
 dragonScale:{name:'용비늘 갑옷',tier:4,price:185,note:'최대 체력 +18%, 방어력 +2, 원거리 피해 10% 감소',stats:{hp:.18,def:2,shield:.90}},
 masterBow:{name:'명궁의 활',tier:4,price:190,fit:'ranged',note:'사거리 +1, 사격 간격 -10%',stats:{fx:{range:1,shotCd:.1}}},
 siegeFrame:{name:'공성용 쇠뇌 틀',tier:4,price:192,fit:'xbow',note:'볼트 피해 +25%, 적의 방패가 볼트를 막지 못한다',stats:{fx:{boltDmg:.25,ignoreShield:true}}},
 fortShield:{name:'탑 방패',tier:4,price:188,fit:'shield',note:'방어력 +3, 받는 원거리 피해 -20%',stats:{def:3,shield:.8}},
 knightPike:{name:'기사 사냥 장창',tier:4,price:186,fit:'spear',note:'기병에게 주는 피해 +50%, 돌격을 막으면 기절 +0.5초',stats:{fx:{antiHorse:.5,braceStun:.5}}},
 twinAxe:{name:'쌍날 투척도끼',tier:4,price:186,fit:'thrown',note:'던질 때 20% 확률로 하나 더 던진다 (무기는 하나만 줄어듦)',stats:{fx:{doubleThrow:.2}}},
 steelBarding:{name:'강철 마갑',tier:4,price:190,fit:'mounted',note:'최대 체력 +25%, 받는 근접 피해 -15%',stats:{hp:.25,fx:{meleeTaken:.15}}},
 kingslayer:{name:'왕살해자의 검',tier:4,price:195,fit:'melee',note:'공격력 +20%, 방어력 관통 +10%',stats:{dmg:.20,pierce:.10}},
 // 옛 장수 장비: old saves only (fixEquipment turns them into the relics they were, or gold)
 cloak:{name:'장수의 망토',tier:2,price:64,fit:'hero',note:'장수가 3칸 안의 적에게서 후퇴 명령으로 물러나면 3초간 아군 전원의 일반 이동 속도 +30% (재사용 12초)',stats:{}},
 crownHelm:{name:'정복자의 투구',tier:3,price:110,fit:'hero',note:'아군이 근접으로 적을 처치하면 아군 전원의 기절과 둔화를 해제 (재사용 10초, 소환 적 제외)',stats:{}},
 generalHelm:{name:'장군의 검은 투구',tier:4,price:190,fit:'hero',boss:true,note:'전투마다 한 번, 쓰러질 피해를 받으면 체력 50%로 버팀',stats:{}},
 roqueHook:{name:'해적왕의 갈고리칼',tier:4,price:190,fit:'hero',boss:true,note:'장수가 근접으로 맞힌 적을 4초간 같은 부대 병사들이 우선 공격 (직접 명령 우선)',stats:{}},
 jarlMace:{name:'족장의 철퇴',tier:4,price:190,fit:'hero',boss:true,note:'근접 공격 3번마다 주변 적 0.8초 기절',stats:{}},
 phantomBoots:{name:'유령 기병화',tier:4,price:190,note:'이동 속도 +15%, 회피 +5%, 최대 체력 -7%',stats:{speed:.15,eva:5,hp:-.07}},
 arrowVest:{name:'화살받이 조끼',tier:2,price:60,note:'전투당 한 번, 처음 받는 적의 직접 원거리 피해를 막음',stats:{fx:{catchShot:true}}},
 pinHead:{name:'발묶음 화살촉',tier:3,price:105,fit:'ranged',note:'전투당 한 번, 사격으로 피해를 준 일반 병사의 이동을 1.5초간 봉쇄',stats:{fx:{pinSeconds:1.5}}},
 pursuitBlade:{name:'추격자의 검',tier:3,price:105,fit:'melee',note:'전투당 한 번, 근접으로 적을 처치하면 즉시 다음 공격 준비 (소환물 제외)',stats:{fx:{followKill:true}}},
 studdedShoes:{name:'징 박은 편자',tier:1,price:36,fit:'mounted',note:'재돌격에 필요한 달린 거리 -30%',stats:{fx:{rechargeRun:.3}}},
 leatherBarding:{name:'가죽 마갑끈',tier:2,price:62,fit:'mounted',note:'전투당 한 번, 돌격 중에 처음 받는 적의 직접 원거리 피해를 막음',stats:{fx:{chargeCatch:true}}},
 shoveGrip:{name:'방패 밀치기 손잡이',tier:1,price:38,fit:'shield',note:'근접 공격을 받으면 30% 확률로 공격한 적을 밀어냄',stats:{fx:{shoveBack:.3}}},
 sideBlade:{name:'짧은 보조검',tier:1,price:40,fit:'melee',note:'근접으로 적을 처치하면 다음 공격 간격 절반 (전투당 2회, 소환물 제외)',stats:{fx:{sideBlade:true}}},
 knotArrow:{name:'매듭 화살',tier:1,price:36,fit:'ranged',note:'사격이 맞으면 25% 확률로 적의 이동을 1초간 절반으로 늦춤',stats:{fx:{shotSlow:.25}}},
 spareString:{name:'예비 시위',tier:2,price:66,fit:'xbow',note:'전투당 한 번, 사격 직후 피해 50%의 볼트를 한 번 더 쏨',stats:{fx:{spareString:.5}}},
} satisfies Record<string, EquipmentDef>;
export type EquipmentId = keyof typeof EQUIPMENT;
export const EQUIPMENT_LIST = Object.keys(EQUIPMENT) as EquipmentId[];
/** Pieces cut in the rework, and what a save holding one gets instead. */
export const EQUIPMENT_RENAMED: Record<string, EquipmentId> = { ironCap: 'paddedCoat', whetstone: 'gripGloves', fieldRations: 'leatherVest', balanceGrip: 'gripGloves', warPaint: 'bloodOath', rangerGreaves: 'warBoots' };
const gearDef = (id: EquipmentId): EquipmentDef => EQUIPMENT[id];
export const gearFit = (id: EquipmentId): EquipmentFit | undefined => gearDef(id).fit;
export const gearFx = (id: EquipmentId | undefined): EquipmentFx => (id ? gearDef(id)?.stats.fx : undefined) ?? {};
/** Pieces whose picture is in (public/assets/equipment): only these reach a shop or a spoils roll. Tests see every piece. */
// Reuse only the art. The original item IDs still get refunded when migrating old saves.
const ART_ALIAS: Partial<Record<EquipmentId, EquipmentId>> = {
  arrowVest: 'paddedCoat', pinHead: 'barbedHead', pursuitBlade: 'duelistSabre',
  studdedShoes: 'spurs', leatherBarding: 'barding', shoveGrip: 'shieldStrap', sideBlade: 'temperedBlade', knotArrow: 'steelPoint', spareString: 'crankHandle',
};
export const equipmentArtId = (id: string) => ART_ALIAS[id as EquipmentId] ?? id;
const ART: readonly string[] | undefined = typeof __EQ_ART__ !== 'undefined' ? __EQ_ART__ : undefined;
/** 장비 정리 (2026-12-29, docs/BUILD_SYSTEMS_RULES.md): plain numbers are not gear any more; only a piece that changes what its
 *  wearer does is still found. These stay defined for old saves (paid back in gold, fixEquipment). */
export const RETIRED_EQUIPMENT: readonly EquipmentId[] = ['cloak', 'crownHelm', 'roqueHook', 'generalHelm', 'jarlMace', 'leatherVest', 'paddedCoat', 'swiftBoots', 'gripGloves', 'luckyCharm', 'barbedHead', 'shieldStrap', 'spearGuard', 'throwPouch', 'spareQuiver', 'chainShirt', 'warBoots', 'duelistWraps', 'bloodOath', 'temperedBlade', 'steelPoint', 'crankHandle', 'reinforcedBuckler', 'barding', 'plateCoat', 'windCloak', 'guardianMedal', 'executionerEdge', 'duelistSabre', 'armorPiercer', 'longString', 'shortBow', 'spurs', 'dragonScale', 'masterBow', 'fortShield', 'steelBarding', 'kingslayer', 'phantomBoots'];
export const EQUIPMENT_ON_SALE = EQUIPMENT_LIST.filter((id) => (!ART || ART.includes(equipmentArtId(id))) && !RETIRED_EQUIPMENT.includes(id) && !(EQUIPMENT[id] as EquipmentDef).boss);
/** 장비 칸: a soldier who has risen once wears a piece (2티어 or up, or 숙련 ★); heroes wear none (0.326.0). */
export const GEAR_TIER = 2;
/** Half back for a piece sold at a village. */
export const sellPrice = (id: EquipmentId) => Math.floor(EQUIPMENT[id].price / 2);
export const EQUIPMENT_TIER_NAME: Record<EquipmentTier,string> = {1:'일반',2:'고급',3:'희귀',4:'전설'};
export function equipmentTierForRow(row:number):EquipmentTier { return row>=6?4:3; } // 희귀 from the first (few plain pieces are left, so an early draw held only two); the best only past the shop row
export function rollEquipmentReward(rand:()=>number,maxTier:EquipmentTier,elite:boolean,boss:boolean,ok?:(id:EquipmentId)=>boolean,have?:(id:EquipmentId)=>boolean):EquipmentId|null {
 if (boss || rand() >= (elite ? .55 : .3)) return null;
 return drawEquipment(rand,maxTier,ok,have);
}
/** ok: who can wear it in the army at hand (nothing that fits: any). have: pieces already owned come much less often. */
export function drawEquipment(rand:()=>number,maxTier:EquipmentTier=4,ok?:(id:EquipmentId)=>boolean,have?:(id:EquipmentId)=>boolean):EquipmentId {
 const all=EQUIPMENT_ON_SALE.filter(id=>EQUIPMENT[id].tier<=Math.max(2,maxTier)), fit=ok?all.filter(ok):all, pool=fit.length?fit:all;
 const weight=pool.map(id=>(EQUIPMENT[id].tier===4?.4:1)*(have?.(id)?.2:1));
 let roll=rand()*weight.reduce((a,b)=>a+b,0);
 return pool.find((_,i)=>(roll-=weight[i])<0)??pool[pool.length-1];
}
