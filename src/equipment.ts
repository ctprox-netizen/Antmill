// Individual soldier equipment. Flat bonuses suit early gear; only selected higher-tier pieces scale by percentage.
export type EquipmentTier = 1 | 2 | 3 | 4;
export type EquipmentStats = {
  hp?: number; dmg?: number; speed?: number; cooldown?: number; // percentage multipliers (selected tier 3–4 items)
  hpFlat?: number; dmgFlat?: number; speedFlat?: number; cooldownFlat?: number;
  def?: number; pierce?: number; shield?: number; eva?: number;
};
export interface EquipmentDef { name: string; tier: EquipmentTier; price: number; note: string; stats: EquipmentStats }
export const EQUIPMENT = {
 leatherVest:{name:'질긴 가죽 조끼',tier:1,price:30,note:'최대 체력 +8',stats:{hpFlat:8}}, whetstone:{name:'전장의 숫돌',tier:1,price:32,note:'공격력 +1',stats:{dmgFlat:1}}, ironCap:{name:'철제 투구',tier:1,price:34,note:'방어력 +1',stats:{def:1}}, swiftBoots:{name:'가벼운 행군화',tier:1,price:36,note:'이동 속도 +0.12',stats:{speedFlat:.12}}, gripGloves:{name:'가죽 손아귀',tier:1,price:35,note:'공격 간격 -0.06초',stats:{cooldownFlat:.06}}, luckyCharm:{name:'수호 매듭',tier:1,price:38,note:'회피 +3%p',stats:{eva:3}}, barbedHead:{name:'톱니 관통촉',tier:1,price:39,note:'방어력 관통 +8%p',stats:{pierce:.08}}, shieldStrap:{name:'강화 방패끈',tier:1,price:40,note:'방어력 +1',stats:{def:1}}, fieldRations:{name:'전투 식량',tier:1,price:30,note:'최대 체력 +5',stats:{hpFlat:5}}, paddedCoat:{name:'누빈 외투',tier:1,price:37,note:'최대 체력 +6, 방어력 +1',stats:{hpFlat:6,def:1}}, balanceGrip:{name:'균형 손잡이',tier:1,price:36,note:'공격 간격 -0.04초, 회피 +2%p',stats:{cooldownFlat:.04,eva:2}}, warPaint:{name:'전투 안료',tier:1,price:40,note:'공격력 +1, 최대 체력 -3',stats:{dmgFlat:1,hpFlat:-3}},
 chainShirt:{name:'사슬 셔츠',tier:2,price:58,note:'최대 체력 +12, 방어력 +1, 이동 속도 -0.05',stats:{hpFlat:12,def:1,speedFlat:-.05}}, temperedBlade:{name:'담금질한 칼날',tier:2,price:60,note:'공격력 +1.5',stats:{dmgFlat:1.5}}, warBoots:{name:'전투용 장화',tier:2,price:62,note:'이동 속도 +0.18',stats:{speedFlat:.18}}, crankHandle:{name:'정밀 장전 손잡이',tier:2,price:64,note:'공격 간격 -0.10초',stats:{cooldownFlat:.10}}, steelPoint:{name:'강철 관통촉',tier:2,price:65,note:'방어력 관통 +12%p',stats:{pierce:.12}}, reinforcedBuckler:{name:'보강 버클러',tier:2,price:68,note:'방어력 +2',stats:{def:2}}, duelistWraps:{name:'결투가의 손목띠',tier:2,price:66,note:'공격 간격 -0.08초, 회피 +3%p',stats:{cooldownFlat:.08,eva:3}}, rangerGreaves:{name:'추적자의 각반',tier:2,price:63,note:'이동 속도 +0.12, 회피 +4%p',stats:{speedFlat:.12,eva:4}}, bloodOath:{name:'피의 맹세',tier:2,price:70,note:'공격력 +2, 최대 체력 -8',stats:{dmgFlat:2,hpFlat:-8}},
 plateCoat:{name:'판금 흉갑',tier:3,price:96,note:'최대 체력 +15%, 방어력 +2, 이동 속도 -0.08',stats:{hp:.15,def:2,speedFlat:-.08}}, executionerEdge:{name:'처형인의 날',tier:3,price:100,note:'공격력 +18%',stats:{dmg:.18}}, windCloak:{name:'질풍 망토',tier:3,price:94,note:'이동 속도 +14%, 회피 +5%p, 최대 체력 -4%',stats:{speed:.14,eva:5,hp:-.04}}, armorPiercer:{name:'갑옷 파쇄촉',tier:3,price:122,note:'방어력 관통 +18%p',stats:{pierce:.18}}, guardianMedal:{name:'수호자의 훈장',tier:3,price:118,note:'방어력 +2, 최대 체력 +10',stats:{def:2,hpFlat:10}}, duelistSabre:{name:'명인의 결투검',tier:3,price:105,note:'공격력 +1.5, 공격 간격 -0.08초',stats:{dmgFlat:1.5,cooldownFlat:.08}},
 dragonScale:{name:'용비늘 갑옷',tier:4,price:185,note:'최대 체력 +18%, 방어력 +2, 원거리 피해 10% 감소',stats:{hp:.18,def:2,shield:.90}}, kingslayer:{name:'왕살해자의 검',tier:4,price:195,note:'공격력 +20%, 방어력 관통 +10%p',stats:{dmg:.20,pierce:.10}}, phantomBoots:{name:'유령 기병화',tier:4,price:190,note:'이동 속도 +15%, 회피 +5%p, 최대 체력 -7%',stats:{speed:.15,eva:5,hp:-.07}}
} satisfies Record<string, EquipmentDef>;
export type EquipmentId = keyof typeof EQUIPMENT;
export const EQUIPMENT_LIST = Object.keys(EQUIPMENT) as EquipmentId[];
export const EQUIPMENT_TIER_NAME: Record<EquipmentTier,string> = {1:'일반',2:'고급',3:'희귀',4:'전설'};
export function equipmentTierForRow(row:number):EquipmentTier { return row>=10?4:row>=6?3:2; } // the last village (row 10) sells the best; from the shop row (6), the middle tier
export function rollEquipmentReward(rand:()=>number,maxTier:EquipmentTier,elite:boolean,boss:boolean):EquipmentId|null {
 if (boss || rand() >= (elite ? .55 : .3)) return null;
 return drawEquipment(rand,maxTier);
}
export function drawEquipment(rand:()=>number,maxTier:EquipmentTier=4):EquipmentId {
 const weights=maxTier===1?[1,0,0,0]:maxTier===2?[.72,.28,0,0]:maxTier===3?[.52,.34,.14,0]:[.43,.32,.19,.06];
 const roll=rand(); const tier=(roll<weights[0]?1:roll<weights[0]+weights[1]?2:roll<weights[0]+weights[1]+weights[2]?3:4) as EquipmentTier;
 const pool=EQUIPMENT_LIST.filter(id=>EQUIPMENT[id].tier===tier); return pool[Math.floor(rand()*pool.length)];
}
