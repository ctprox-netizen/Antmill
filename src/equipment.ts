// Individual soldier equipment. Bonuses affect only the wearer; no squad auras.
export type EquipmentTier = 1 | 2 | 3 | 4;
export type EquipmentStats = { hp?: number; dmg?: number; def?: number; speed?: number; cooldown?: number; pierce?: number; shield?: number; eva?: number };
export interface EquipmentDef { name: string; tier: EquipmentTier; price: number; note: string; stats: EquipmentStats }
export const EQUIPMENT = {
 leatherVest:{name:'질긴 가죽 조끼',tier:1,price:30,note:'최대 체력 +8%',stats:{hp:.08}}, whetstone:{name:'전장의 숫돌',tier:1,price:32,note:'공격력 +7%',stats:{dmg:.07}}, ironCap:{name:'철제 투구',tier:1,price:34,note:'방어력 +1',stats:{def:1}}, swiftBoots:{name:'가벼운 행군화',tier:1,price:36,note:'이동속도 +7%',stats:{speed:.07}}, gripGloves:{name:'가죽 손아귀',tier:1,price:35,note:'공격속도 +5%',stats:{cooldown:.05}}, luckyCharm:{name:'수호 매듭',tier:1,price:38,note:'회피 +3%p',stats:{eva:3}}, barbedHead:{name:'톱니 관통촉',tier:1,price:39,note:'방어력 관통 +8%p',stats:{pierce:.08}}, shieldStrap:{name:'강화 방패끈',tier:1,price:40,note:'원거리 피해 5% 감소',stats:{shield:.95}}, fieldRations:{name:'전투 식량',tier:1,price:30,note:'최대 체력 +5%',stats:{hp:.05}}, paddedCoat:{name:'누빈 외투',tier:1,price:37,note:'최대 체력 +6%, 방어력 +1',stats:{hp:.06,def:1}}, balanceGrip:{name:'균형 손잡이',tier:1,price:36,note:'공격속도 +4%, 회피 +2%p',stats:{cooldown:.04,eva:2}}, warPaint:{name:'전투 안료',tier:1,price:40,note:'공격력 +9%, 최대 체력 -3%',stats:{dmg:.09,hp:-.03}},
 chainShirt:{name:'사슬 셔츠',tier:2,price:58,note:'최대 체력 +12%, 방어력 +1, 이동속도 -3%',stats:{hp:.12,def:1,speed:-.03}}, temperedBlade:{name:'담금질한 칼날',tier:2,price:60,note:'공격력 +12%',stats:{dmg:.12}}, warBoots:{name:'전투용 장화',tier:2,price:62,note:'이동속도 +12%',stats:{speed:.12}}, crankHandle:{name:'정밀 장전 손잡이',tier:2,price:64,note:'공격속도 +9%',stats:{cooldown:.09}}, steelPoint:{name:'강철 관통촉',tier:2,price:65,note:'방어력 관통 +16%p',stats:{pierce:.16}}, reinforcedBuckler:{name:'보강 버클러',tier:2,price:68,note:'방어력 +1, 원거리 피해 12% 감소',stats:{def:1,shield:.88}}, duelistWraps:{name:'결투가의 손목띠',tier:2,price:66,note:'공격속도 +7%, 회피 +3%p',stats:{cooldown:.07,eva:3}}, rangerGreaves:{name:'추적자의 각반',tier:2,price:63,note:'이동속도 +8%, 회피 +4%p',stats:{speed:.08,eva:4}}, bloodOath:{name:'피의 맹세',tier:2,price:70,note:'공격력 +15%, 최대 체력 -6%',stats:{dmg:.15,hp:-.06}},
 plateCoat:{name:'판금 흉갑',tier:3,price:96,note:'최대 체력 +18%, 방어력 +2, 이동속도 -6%',stats:{hp:.18,def:2,speed:-.06}}, executionerEdge:{name:'처형인의 날',tier:3,price:100,note:'공격력 +20%',stats:{dmg:.20}}, windCloak:{name:'질풍 망토',tier:3,price:94,note:'이동속도 +16%, 회피 +5%p, 최대 체력 -4%',stats:{speed:.16,eva:5,hp:-.04}}, armorPiercer:{name:'갑옷 파쇄촉',tier:3,price:122,note:'방어력 관통 +18%p',stats:{pierce:.18}}, guardianMedal:{name:'수호자의 훈장',tier:3,price:118,note:'방어력 +2, 최대 체력 +10%',stats:{def:2,hp:.10}}, duelistSabre:{name:'명인의 결투검',tier:3,price:105,note:'공격력 +12%, 공격속도 +8%',stats:{dmg:.12,cooldown:.08}},
 dragonScale:{name:'용비늘 갑옷',tier:4,price:245,note:'최대 체력 +20%, 방어력 +2, 원거리 피해 10% 감소',stats:{hp:.20,def:2,shield:.90}}, kingslayer:{name:'왕살해자의 검',tier:4,price:260,note:'공격력 +22%, 방어력 관통 +10%p',stats:{dmg:.22,pierce:.10}}, phantomBoots:{name:'유령 기병화',tier:4,price:250,note:'이동속도 +16%, 회피 +5%p, 최대 체력 -7%',stats:{speed:.16,eva:5,hp:-.07}}
} satisfies Record<string, EquipmentDef>;
export type EquipmentId = keyof typeof EQUIPMENT;
export const EQUIPMENT_LIST = Object.keys(EQUIPMENT) as EquipmentId[];
export const EQUIPMENT_TIER_NAME: Record<EquipmentTier,string> = {1:'일반',2:'고급',3:'희귀',4:'전설'};
export function equipmentTierForRow(row:number):EquipmentTier { return row>=8?4:row>=5?3:2; }
export function rollEquipmentReward(rand:()=>number,maxTier:EquipmentTier,elite:boolean,boss:boolean):EquipmentId|null {
 if (boss || rand() >= (elite ? .55 : .16)) return null;
 return drawEquipment(rand,maxTier);
}
export function drawEquipment(rand:()=>number,maxTier:EquipmentTier=4):EquipmentId {
 const weights=maxTier===1?[1,0,0,0]:maxTier===2?[.72,.28,0,0]:maxTier===3?[.52,.34,.14,0]:[.43,.32,.19,.06];
 const roll=rand(); const tier=(roll<weights[0]?1:roll<weights[0]+weights[1]?2:roll<weights[0]+weights[1]+weights[2]?3:4) as EquipmentTier;
 const pool=EQUIPMENT_LIST.filter(id=>EQUIPMENT[id].tier===tier); return pool[Math.floor(rand()*pool.length)];
}
