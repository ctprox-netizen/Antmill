// Soldiers drawn from a handful of simple shapes: a rounded body, a helmet that says which tribe, the weapon that says
// which kind, a cape from tier 2 and gold from tier 3. No model files and no skeleton: the body bobs, tilts and swings
// its limbs in code. Each kind's geometry is baked once and shared; the head, hips and shoulders pose independently.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HERO_LOOKS, UNITS, treeKind, PLAY_BASES, playKind, baseOf, type UnitKind, type BaseKind } from './data.ts';
import { HERO_DEFS, heroLook, type HeroKey } from './heroes.ts';
import { makeNeckRig } from './neckRig.ts';

const GOLD = '#e8c14a', STEEL = '#c9ced6', DARK = '#2a2830', WOOD = '#7a5532', SKIN = '#e9c7a0', BONE = '#ede6d6';
type Helm = 'bandana' | 'tricorn' | 'kettle' | 'great' | 'crest' | 'fur' | 'horned' | 'hood' | 'cap' | 'skull' | 'crown' | 'bare' | 'turban' | 'sallet' | 'spire';
type Weapon = 'club' | 'anchor' | 'quarterstaff' | 'staff' | 'javelins' | 'swordbow' | 'spear' | 'pike' | 'axe' | 'bigaxe' | 'axes' | 'dagger' | 'daggers' | 'bow' | 'longbow' | 'crossbow' | 'sword' | 'greatsword' | 'mace' | 'scimitar' | 'scimitars' | 'warhammer' | 'drum' | 'banner' | 'halberd';
interface Spec { maul?: 'block' | 'beak'; // 산악 망치: 전투망치병's square block, 갑옷 파쇄병's great head with an armour-piercing beak
  kit?: 'siege' | 'shade' | 'rider'; // the last tier-4 kinds' own gear: 공성석궁병, 그림자 칼날, 정예 기마궁수
  isle?: 'crow' | 'sail'; stripes?: boolean; harpoon?: boolean; billhook?: boolean; crownMark?: boolean; horseMelee?: 'sword' | 'scimitar' | 'axe'; /* 궁기병: the blade slung on its back, drawn once the quiver is spent */ body: string; trim: string; helm: Helm; weapon: Weapon; shield?: 'kite' | 'round' | 'tower' | 'spiked' | 'buckler' | 'rect'; cape?: string; gold?: boolean; size: number; horse?: string; barding?: boolean; plume?: string; house?: string;
  metal?: string; // helm and blade colour, in place of steel (the iron kingdom's blackened iron)
  sash?: string; veil?: string; // 남방: a cloth sash at the waist, a cloth across the face
  tabard?: string; plate?: boolean; // 서방: a surcoat with the kingdom's bar, plate on the shoulders
  light?: boolean; // a light, long-legged desert horse
  greatShield?: boolean; // 거목방패병: a tower shield the height of a man
  camel?: boolean; // 낙타: tall legs, a long low neck and a hump
  hipBlade?: boolean; crescent?: boolean; // 황금 초승달 가문: a curved blade at the hip, the gold crescent on the chest
  whiteCross?: boolean; // white cross on crimson livery and banners
  hound?: boolean; // 사냥개: a four-legged dog, no rider (its coat is `horse`)
  lion?: boolean; // 황금사자: a gold lion on a red surcoat, shield and banner
  ashen?: boolean; // 잿빛 장원 가문: a surcoat halved grey and blue, a silver tower on it
  wolf?: boolean; // 푸른늑대: a blue steppe coat crossed over the chest, a silver wolf's head on it and on the banner
  hawk?: boolean; // 흰매 부족: a pale coat with the white hawk's spread wings
  lasso?: boolean; // 올가미 기수: a coil of rope at the left hand
  pelt?: boolean; // a wolf's pelt over the shoulders, its head on the back of the neck
  backBow?: boolean; // a cased bow slung across the back
  standard?: boolean; // 기사단장: a tall pole on the back, the house's flag above the head
  poleaxe?: boolean; // 잿빛 장원: the halberd drawn as a knight's poleaxe (axe blade, hammer back, a short spike)
  slashed?: string; // 은고개: puffed, slashed sleeves and a striped doublet in this colour, in place of plate
  throwKind?: 'javelin' | 'stone' | 'axe';
  xbow?: 'heavy' | 'repeat'; // 중석궁: a long heavy bow and a crank / 연노: the bolt box on top
  hipSword?: boolean; // 경쇠뇌 장수: a short sword at the left hip, drawn across the body when a foe comes close; a round buckler strapped to the left forearm
  rapier?: boolean; // 결투검: a long thin blade with a cup guard, and a parrying dagger in the off hand
  plant?: boolean; // 은고개: the pavise comes off the back and is planted in front when standing
  pavise?: boolean; // 방패 석궁병: the great shield slung on the back, where it shows from every side
  backSword?: boolean; // 흑철 성채 가문: a two-handed sword across the back
  look?: HeroLook; // 장수: its own head, weapon and trappings
  helmMetal?: string; // the helmet's own metal (a people's iron); a gold one is kept for heroes and the four lords alone, others wear steel with gold trim
  helmGold?: true;
}

// coast: blue, steel helmets, spears and crossbows / mountain: red-brown, beards, axes / forest: green-purple, hoods, bows and knives
const SPECS = {} as Record<UnitKind, Spec>;
Object.assign(SPECS, {
  nomadRecruit: { body:'#c8ae7a',trim:'#41666a',helm:'turban',weapon:'spear',sash:'#426a68',veil:'#d6c29b',size:0.74,gold:false,metal:'#9d947e' },
  nomadSaber: { body:'#b79863',trim:'#41666a',helm:'turban',weapon:'scimitar',shield:'buckler',sash:'#426a68',veil:'#d6c29b',size:0.79,gold:false,metal:'#9d947e' },
  nomadShield: { body:'#8e7550',trim:'#41666a',helm:'sallet',weapon:'scimitar',shield:'round',sash:'#426a68',veil:'#d6c29b',size:0.85,gold:false,metal:'#9d947e' },
  nomadGuard: { body:'#82735d',trim:'#41666a',helm:'spire',weapon:'scimitar',shield:'round',plate:true,sash:'#426a68',veil:'#d6c29b',size:0.90,gold:true,metal:'#9d947e' },
  nomadJavelin: { body:'#b79863',trim:'#41666a',helm:'turban',weapon:'javelins',throwKind:'javelin',hipBlade:true,sash:'#426a68',veil:'#d6c29b',size:0.79,gold:false,metal:'#9d947e' },
  nomadVeteranJav: { body:'#8e7550',trim:'#41666a',helm:'turban',weapon:'javelins',throwKind:'javelin',hipBlade:true,shield:'buckler',sash:'#426a68',veil:'#d6c29b',size:0.85,gold:false,metal:'#9d947e' },
  nomadEliteJav: { body:'#82735d',trim:'#41666a',helm:'spire',weapon:'javelins',throwKind:'javelin',hipBlade:true,shield:'round',plate:true,sash:'#426a68',veil:'#d6c29b',size:0.90,gold:true,metal:'#9d947e' },
  nomadBow: { body:'#b79863',trim:'#41666a',helm:'turban',weapon:'bow',sash:'#426a68',veil:'#d6c29b',size:0.79,gold:false,metal:'#9d947e' },
  nomadComposite: { body:'#8e7550',trim:'#41666a',helm:'turban',weapon:'bow',sash:'#426a68',veil:'#d6c29b',size:0.85,gold:false,metal:'#9d947e' },
  nomadEliteBow: { body:'#82735d',trim:'#41666a',helm:'spire',weapon:'bow',plate:true,sash:'#426a68',veil:'#d6c29b',size:0.90,gold:true,metal:'#9d947e' },
  nomadTwin: { body:'#8e7550',trim:'#41666a',helm:'turban',weapon:'scimitars',sash:'#426a68',veil:'#d6c29b',size:0.85,gold:false,metal:'#9d947e' },
  nomadHorseBow: { body:'#8e7550',trim:'#41666a',helm:'turban',weapon:'bow',horse:'#9b7956',horseMelee:'scimitar',light:true,sash:'#426a68',veil:'#d6c29b',size:0.85,gold:false,metal:'#9d947e' },
  nomadEliteHorseBow: { kit:'rider',body:'#82735d',trim:'#41666a',helm:'spire',weapon:'bow',horse:'#4a3426',horseMelee:'scimitar',light:true,barding:true,cape:'#2f5a5e',plate:true,sash:'#426a68',veil:'#d6c29b',size:.88,gold:true,metal:'#9d947e',plume:'#41666a' },
  marshRecruit: { body:'#969168',trim:'#514a35',helm:'cap',weapon:'spear',size:0.74,gold:false,metal:'#8a9080' },
  marshBill: { body:'#7b805f',trim:'#514a35',helm:'kettle',weapon:'halberd',billhook:true,size:0.79,gold:false,metal:'#8a9080' },
  marshGlaive: { body:'#687151',trim:'#514a35',helm:'sallet',weapon:'halberd',billhook:true,tabard:'#77805a',size:0.85,gold:false,metal:'#8a9080' },
  marshReaper: { body:'#555f43',trim:'#514a35',helm:'sallet',weapon:'halberd',billhook:true,plate:true,tabard:'#77805a',size:0.90,gold:true,metal:'#8a9080' },
  marshPike: { body:'#687151',trim:'#514a35',helm:'kettle',weapon:'pike',tabard:'#77805a',size:0.85,gold:false,metal:'#8a9080' },
  marshMace: { body:'#7b805f',trim:'#514a35',helm:'kettle',weapon:'mace',shield:'rect',size:0.79,gold:false,metal:'#8a9080' },
  marshVeteranMace: { body:'#687151',trim:'#514a35',helm:'sallet',weapon:'mace',shield:'rect',tabard:'#77805a',size:0.85,gold:false,metal:'#8a9080' },
  marshGuard: { body:'#555f43',trim:'#514a35',helm:'sallet',weapon:'mace',shield:'rect',plate:true,tabard:'#77805a',size:0.90,gold:true,metal:'#8a9080' },
  nomadCamel: { body:'#7d6a4a',trim:'#41666a',helm:'turban',weapon:'halberd',shield:'round',horse:'#c9a46c',camel:true,sash:'#426a68',veil:'#d6c29b',size:0.86,gold:true,metal:'#a39a82' },
  marshTowerShield: { body:'#555f43',trim:'#514a35',helm:'kettle',weapon:'spear',shield:'tower',greatShield:true,plate:true,tabard:'#77805a',size:0.92,gold:true,metal:'#8a9080' },
  marshSpearShield: { body:'#687151',trim:'#514a35',helm:'kettle',weapon:'spear',shield:'rect',tabard:'#77805a',size:0.85,gold:false,metal:'#8a9080' },
  marshSling: { body:'#7b805f',trim:'#514a35',helm:'cap',weapon:'javelins',throwKind:'stone',size:0.79,gold:false,metal:'#8a9080' },
  marshVeteranSling: { body:'#687151',trim:'#514a35',helm:'kettle',weapon:'javelins',throwKind:'stone',tabard:'#77805a',size:0.85,gold:false,metal:'#8a9080' },
  marshCrossbow: { body:'#687151',trim:'#514a35',helm:'cap',weapon:'crossbow',tabard:'#77805a',size:0.85,gold:false,metal:'#8a9080' },
  // Black Crown: separate procedural figures, blackened plate, charcoal cloth and muted brass insignia.
  crownShield: { body:'#35383c', trim:'#22242a', helm:'kettle', weapon:'sword', shield:'tower', cape:'#302f37', size:.80, metal:'#5c6168', plate:true, crownMark:true },
  crownPike: { body:'#44454a', trim:'#282730', helm:'sallet', weapon:'pike', cape:'#302f37', size:.84, metal:'#777b80', plate:true, crownMark:true },
  crownCrossbow: { body:'#55565a', trim:'#2e2e35', helm:'kettle', weapon:'crossbow', cape:'#302f37', size:.81, metal:'#66696e', plate:true, crownMark:true },
  crownMace: { body:'#3b3d44', trim:'#26252b', helm:'great', weapon:'mace', cape:'#3b3030', size:.90, metal:'#686c72', plate:true, crownMark:true },
  crownHeavy: { body:'#4c4e55', trim:'#22242a', helm:'great', weapon:'sword', shield:'tower', cape:'#28272c', size:.94, metal:'#555960', plate:true, crownMark:true },
  crownKnight: { body:'#4a4d53', trim:'#2d2930', helm:'crest', weapon:'pike', shield:'kite', cape:'#302f37', size:.86, horse:'#3b3531', barding:true, metal:'#666970', plate:true, plume:'#b79a5c', crownMark:true },
  crownGuard: { body:'#51545c', trim:'#211f25', helm:'crest', weapon:'spear', shield:'tower', cape:'#242229', size:.98, metal:'#777a80', plate:true, gold:true, plume:'#bca06d', crownMark:true },
  crownPriest: { body:'#2c2a30', trim:'#6e1a1a', helm:'hood', weapon:'staff', cape:'#4a1416', size:.84, crownMark:true },
  crownKing: { body:'#1e1f24', trim:'#b8902e', helm:'crown', weapon:'greatsword', cape:'#7a1414', size:1.6, metal:'#24252a', plate:true, gold:true, crownMark:true },
  conscript: { body: '#5a77a8', trim: '#3b4f74', helm: 'kettle', weapon: 'spear', shield: 'kite', size: 0.7 },
  spearman: { body: '#4a6fb0', trim: '#2c4577', helm: 'great', weapon: 'spear', cape: '#3d7be0', size: 0.74 },
  pikeman: { body: '#2c4d97', trim: '#1b2f63', helm: 'great', weapon: 'pike', cape: '#1b3c9e', gold: true, size: 0.82 },
  phalanx: { body: '#22397a', trim: '#121f48', helm: 'crest', weapon: 'pike', shield: 'tower', cape: '#0c1e5a', gold: true, size: 0.92 },
  swordsman: { body: '#6a7fb0', trim: '#3a4a74', helm: 'kettle', weapon: 'sword', shield: 'kite', cape: '#8aa8f0', size: 0.75 },
  guardsman: { body: '#8a9ab8', trim: '#4a5a7a', helm: 'great', weapon: 'sword', shield: 'tower', cape: '#eef0f8', gold: true, size: 0.86 },
  javelineer: { body: '#4a88a0', trim: '#2a5466', helm: 'kettle', weapon: 'javelins', shield: 'round', cape: '#e0a030', gold: true, size: 0.82 },
  crossbow: { body: '#4f8f9a', trim: '#2d5a62', helm: 'kettle', weapon: 'crossbow', cape: '#2fb8a8', size: 0.74 },
  arbalest: { body: '#2f6f6a', trim: '#1b4542', helm: 'great', weapon: 'crossbow', cape: '#0f6b60', gold: true, size: 0.82, xbow: 'heavy' },
  siegeArbalest: { kit: 'siege', body: '#1d4c4e', trim: '#0f2c30', helm: 'crest', weapon: 'crossbow', cape: '#0b4a45', plume: '#2fb8a8', gold: true, plate: true, size: 0.92 },
  lancer: { body: '#5a7ac0', trim: '#2c4577', helm: 'great', weapon: 'pike', shield: 'kite', cape: '#3d7be0', gold: true, size: 0.74, horse: '#6a4a30' },
  knight: { body: '#9aa4b8', trim: '#3a4a74', helm: 'crest', weapon: 'pike', shield: 'kite', cape: '#2a4ab0', gold: true, size: 0.8, horse: '#e8e4dc', barding: true },
  repeater: { body: '#5f9fc0', trim: '#356a86', helm: 'kettle', weapon: 'crossbow', cape: '#86d8ff', gold: true, size: 0.8, xbow: 'repeat' },
  paviseGuard: { body: '#376d78', trim: '#244650', helm: 'sallet', weapon: 'crossbow', shield: 'buckler', cape: '#4d9ca8', gold: true, size: 0.84 },
  // noble: deep navy and silver, a house that still keeps its colours
  // 회색 탑 가문: blue-grey and white, the grey tower on the shield; the helm grows with rank
  greyRetainer: { body: '#9aa2ac', trim: '#8a97a6', helm: 'sallet', weapon: 'sword', shield: 'kite', cape: '#8a97a6', size: 0.82, house: '#3a4048' },
  greyOathKnight: { body: '#8a929c', trim: '#7c8a9a', helm: 'great', weapon: 'sword', shield: 'kite', cape: '#7c8a9a', gold: false, size: 0.88, house: '#3a4048' },
  oakWarden: { body: '#5b6a3a', trim: '#3c4a26', helm: 'hood', weapon: 'swordbow', cape: '#6d7f3c', size: 0.82, house: '#3e5a2a' },
  oakLongbow: { body: '#6b7860', trim: '#3c4a26', helm: 'sallet', weapon: 'swordbow', cape: '#6d7f3c', gold: false, size: 0.88, house: '#3e5a2a' },
  oakMarksman: { body: '#8a9280', trim: '#2e3d1e', helm: 'crest', weapon: 'swordbow', cape: '#3e5a2a', gold: true, plate: true, size: 0.94, plume: '#d8c98a', house: '#3e5a2a' },
  beaconSpear: { body: '#5d7f99', trim: '#2f4a63', helm: 'kettle', weapon: 'spear', shield: 'round', cape: '#c9a646', size: 0.82, house: '#24384d' },
  beaconMarine: { body: '#7a8e9e', trim: '#2f4a63', helm: 'sallet', weapon: 'spear', shield: 'round', cape: '#c9a646', gold: false, size: 0.88, house: '#24384d' },
  beaconGuard: { body: '#a9b6c0', trim: '#24384d', helm: 'crest', weapon: 'spear', shield: 'round', cape: '#24384d', gold: true, plate: true, size: 0.96, plume: '#e0b040', house: '#24384d' },
  greyGuard: { body: '#b4bcc6', trim: '#6e7d8e', helm: 'crest', weapon: 'sword', shield: 'kite', cape: '#6e7d8e', gold: true, plate: true, size: 0.96, plume: '#3a4048', house: '#3a4048' },
  retainer: { body: '#3c4a66', trim: '#1f2a44', helm: 'kettle', weapon: 'mace', shield: 'round', cape: '#1f2a44', size: 0.8, house: '#dfe4ee' },
  oathshield: { body: '#2e3a56', trim: '#16203a', helm: 'great', weapon: 'mace', shield: 'kite', cape: '#16203a', gold: true, size: 0.88, house: '#dfe4ee' },
  oathguard: { body: '#8c94a4', trim: '#16203a', helm: 'crest', weapon: 'mace', shield: 'tower', cape: '#16203a', gold: true, size: 0.97, plume: '#e8ecf4', house: '#dfe4ee' },
  // 황금 초승달 가문: sand-gold scale, crimson capes, veils; javelins in hand and on the back, a curved blade at the hip, the house's gold crescent on the chest
  sandRetainer: { body: '#d6ad70', trim: '#7a351e', helm: 'turban', weapon: 'javelins', shield: 'buckler', cape: '#9f2c1d', gold: true, size: 0.84, sash: '#e2b54f', veil: '#6b2418', hipBlade: true, crescent: true },
  sandOathguard: { body: '#c58d4c', trim: '#5e2416', helm: 'turban', weapon: 'javelins', shield: 'round', cape: '#821e17', gold: true, size: 0.9, sash: '#f0c65c', veil: '#5e2416', plume: '#fff0c9', hipBlade: true, crescent: true },
  sandEmirGuard: { body: '#e2c18a', trim: '#6e2718', helm: 'turban', weapon: 'javelins', shield: 'round', cape: '#5b1715', gold: true, size: 0.97, sash: '#e8c14a', veil: '#4a1c10', plume: '#f8e6b8', hipBlade: true, crescent: true, plate: true, metal: '#c9a04a' },
  // 흑철 성채 가문: blackened plate, the citadel's burgundy surcoat; a heavy crossbow in hand, a two-handed sword across the back
  ironRetainer: { body: '#484b52', trim: '#b08b43', helm: 'sallet', weapon: 'crossbow', cape: '#641a1d', gold: true, size: 0.86, metal: '#292b31', tabard: '#7a1e1a', backSword: true },
  ironOathguard: { body: '#363940', trim: '#c09a4c', helm: 'great', weapon: 'crossbow', cape: '#571316', gold: true, size: 0.93, metal: '#22242a', tabard: '#741719', plate: true, plume: '#8e2424', backSword: true },
  ironHouseGuard: { body: '#292b31', trim: '#d0ad60', helm: 'crest', weapon: 'crossbow', cape: '#4a1014', gold: true, size: 1.0, metal: '#1e2025', tabard: '#681316', plate: true, plume: '#b72b2b', backSword: true },
  highlander: { body: '#9a5b3c', trim: '#6b3c27', helm: 'fur', weapon: 'axe', size: 0.72 },
  axeman: { body: '#a8483a', trim: '#6e2a22', helm: 'horned', weapon: 'axe', cape: '#c4382b', size: 0.76, helmMetal: '#7d7670' },
  warlord: { body: '#6e2a2e', trim: '#3f1418', helm: 'horned', weapon: 'bigaxe', cape: '#5c0d14', gold: true, size: 0.88, helmMetal: '#7d7670' },
  berserker: { body: '#c0603a', trim: '#7a3420', helm: 'bare', weapon: 'axes', cape: '#ff6a1f', gold: true, size: 0.94 },
  axethrower: { body: '#b0703a', trim: '#6e4020', helm: 'fur', weapon: 'axes', cape: '#e0a040', gold: true, size: 0.84 },
  shieldbearer: { body: '#8a6a48', trim: '#5c4330', helm: 'horned', weapon: 'axe', shield: 'round', cape: '#8a5a2b', size: 0.78, helmMetal: '#7d7670' },
  ironclad: { body: '#6a6d74', trim: '#3c3e44', helm: 'great', weapon: 'axe', shield: 'round', cape: '#7a7d84', gold: true, size: 0.86, helmMetal: '#7d7670' },
  ironwall: { body: '#4a4c52', trim: '#2a2c30', helm: 'horned', weapon: 'axe', shield: 'tower', cape: '#2a2c30', gold: true, size: 0.95, helmMetal: '#7d7670' },
  hammerer: { body: '#75402f', trim: '#48251d', helm: 'horned', weapon: 'warhammer', maul: 'block', cape: '#9b5738', gold: true, size: 0.88, helmMetal: '#7d7670' },
  armorBreaker: { body: '#55565c', trim: '#292a30', helm: 'great', weapon: 'warhammer', maul: 'beak', cape: '#8b3429', gold: true, size: 0.96, helmMetal: '#7d7670' },
  slinger: { body: '#9a7448', trim: '#62472d', helm: 'fur', weapon: 'javelins', cape: '#b58a54', size: 0.74 },
  stoneSlinger: { body: '#7a5b3b', trim: '#493521', helm: 'horned', weapon: 'javelins', cape: '#c28c4e', gold: true, size: 0.82, helmMetal: '#7d7670' },
  woodsman: { body: '#5d8a4a', trim: '#3c5c30', helm: 'cap', weapon: 'dagger', size: 0.68 },
  hunter: { body: '#4f7f3c', trim: '#2f4f25', helm: 'hood', weapon: 'bow', cape: '#3f9a3a', size: 0.72 },
  longbow: { body: '#2f5a2c', trim: '#1c3a1a', helm: 'hood', weapon: 'longbow', cape: '#1f4f22', gold: true, size: 0.8 },
  marksman: { body: '#1f3f1c', trim: '#10240e', helm: 'hood', weapon: 'longbow', cape: '#0c2a0a', gold: true, size: 0.9 },
  swordbow: { body: '#7a9a3a', trim: '#4a6020', helm: 'hood', weapon: 'swordbow', cape: '#b6dc4a', gold: true, size: 0.8 },
  skirmisher: { body: '#6d55a0', trim: '#45356a', helm: 'hood', weapon: 'dagger', cape: '#7d4fc0', size: 0.72 },
  horseArcher: { horseMelee: 'sword', body: '#5d7a3a', trim: '#3a4c22', helm: 'hood', weapon: 'bow', cape: '#8ab040', gold: true, size: 0.72, horse: '#a0703a' },
  bladedancer: { body: '#a04a90', trim: '#62285a', helm: 'cap', weapon: 'daggers', cape: '#d04fb8', gold: true, size: 0.8 },
  shadowBlade: { kit: 'shade', body: '#33244a', trim: '#1c1430', helm: 'hood', veil: '#8a2f7c', weapon: 'daggers', cape: '#251a3a', size: 0.88 },
  forestWarrior: { body: '#527b3e', trim: '#304c27', helm: 'hood', weapon: 'sword', cape: '#739b4c', size: 0.78 },
  greatsword: { body: '#456d36', trim: '#263f20', helm: 'hood', weapon: 'greatsword', cape: '#729d45', gold: true, size: 0.9 },
  forestGuardian: { body: '#294f2b', trim: '#172e19', helm: 'crest', weapon: 'greatsword', cape: '#8cae4e', gold: true, size: 0.98 },
  // heroes: all in a red cloak and gold, each with the helmet and weapon of its kind
  heroSword: { body: '#b8bec8', trim: '#d8342c', helm: 'crest', weapon: 'sword', shield: 'tower', cape: '#d8342c', gold: true, size: 0.92, helmGold: true },
  heroSpear: { body: '#a8b0bc', trim: '#d8342c', helm: 'great', weapon: 'pike', cape: '#d8342c', gold: true, size: 0.92, helmGold: true },
  heroGreat: { body: '#b8bec8', trim: '#d8342c', helm: 'crown', weapon: 'greatsword', cape: '#d8342c', gold: true, size: 0.94, helmGold: true },
  heroBow: { body: '#8a9a6a', trim: '#d8342c', helm: 'hood', weapon: 'longbow', cape: '#d8342c', gold: true, size: 0.9 },
  heroThrow: { body: '#a8784a', trim: '#d8342c', helm: 'bare', weapon: 'javelins', throwKind: 'javelin', hipBlade: true, cape: '#d8342c', gold: true, size: 0.9 },
  heroSling: { body: '#6a5a3e', trim: '#d8342c', helm: 'hood', weapon: 'javelins', throwKind: 'stone', cape: '#d8342c', gold: true, size: 0.85 },
  heroXbow: { body: '#9aa0a8', trim: '#d8342c', helm: 'kettle', weapon: 'crossbow', shield: 'kite', cape: '#d8342c', gold: true, size: 0.9, helmGold: true },
  heroLance: { body: '#b8bec8', trim: '#d8342c', helm: 'great', weapon: 'pike', shield: 'kite', cape: '#d8342c', gold: true, size: 0.84, helmGold: true, horse: '#e8e4dc', barding: true },
  heroAxes: { body: '#8a6a4a', trim: '#d8342c', helm: 'bare', weapon: 'axes', cape: '#d8342c', gold: true, size: 0.92 },
  heroBuckler: { body: '#4a5a6e', trim: '#2f5fc0', helm: 'bare', weapon: 'crossbow', hipSword: true, shield: 'buckler', cape: '#2f5fc0', gold: true, size: 0.86 },
  heroStaff: { body: '#8a7a62', trim: '#6a5a46', helm: 'hood', weapon: 'quarterstaff', cape: undefined, gold: false, size: 0.88 },
  heroRapier: { body: '#6a3044', trim: '#d8342c', helm: 'bare', weapon: 'sword', rapier: true, cape: '#d8342c', gold: true, size: 0.84 },
  boneHusk: { body: '#a39d90', trim: '#6a655a', helm: 'skull', weapon: 'dagger', size: 0.64 },
  thrall: { body: '#6a5a48', trim: '#4a3a2a', helm: 'bare', weapon: 'dagger', size: 0.68 },
  sandSlave: { body: '#d8c49a', trim: '#8a6a42', helm: 'turban', weapon: 'dagger', size: 0.66 },
  serf: { body: '#6a6458', trim: '#3a3630', helm: 'cap', weapon: 'spear', size: 0.68, tabard: '#5a1a16' },
  varkan: { isle: 'crow', body: '#29382e', trim: '#161d21', helm: 'hood', weapon: 'sword', cape: '#151e24', sash: '#946f32', size: 1.07 },
  roque: { isle: 'sail', body: '#af2820', trim: '#212842', helm: 'tricorn', weapon: 'scimitar', cape: '#741924', sash: '#223657', gold: true, size: 1.16 },
  banditThug: { body: '#886340', trim: '#463020', helm: 'cap', weapon: 'club', size: .67 },
  banditKnife: { body: '#52402b', trim: '#203a30', helm: 'hood', weapon: 'dagger', veil: '#171b1a', size: .69 },
  banditRaider: { body: '#64432e', trim: '#324931', helm: 'cap', weapon: 'sword', sash: '#252320', size: .75 },
  banditArcher: { body: '#614c34', trim: '#31442c', helm: 'hood', weapon: 'bow', cape: '#3c623c', size: .72 },
  banditShield: { body: '#4b5435', trim: '#382d20', helm: 'kettle', weapon: 'sword', metal: '#887662', shield: 'rect', size: .78 },
  banditAssassin: { body: '#29292c', trim: '#21372d', helm: 'hood', weapon: 'daggers', cape: '#171b1c', veil: '#111315', sash: '#507159', size: .78 },
  banditDeserter: { body: '#674c3c', trim: '#362a23', helm: 'great', metal: '#896652', weapon: 'greatsword', plate: true, cape: '#293d2c', size: .92 },
  banditAxe: { body: '#5a4430', trim: '#2f3f2a', helm: 'kettle', weapon: 'bigaxe', metal: '#7c6b58', sash: '#1f2420', size: .82 },
  banditHunter: { body: '#5a5030', trim: '#2c3d25', helm: 'hood', weapon: 'longbow', cape: '#34502f', size: .76 },
  banditBlade: { body: '#1f2124', trim: '#2a3a30', helm: 'hood', weapon: 'daggers', cape: '#101314', veil: '#0b0c0d', sash: '#8a2a22', size: .82 },
  banditRavenXbow: { body: '#2b302c', trim: '#151a1c', helm: 'hood', weapon: 'crossbow', cape: '#161c20', sash: '#946f32', size: .8 },
  banditBanner: { body: '#3a3328', trim: '#161a1c', helm: 'hood', weapon: 'banner', cape: '#1b2226', sash: '#946f32', size: .74 },
  pirateDeckhand: { body: '#eee1bf', trim: '#253c59', helm: 'bandana', weapon: 'dagger', stripes: true, size: .69 },
  pirateCutlass: { body: '#264260', trim: '#c33728', helm: 'bandana', weapon: 'scimitar', sash: '#e4ba57', size: .75 },
  pirateShield: { body: '#99352a', trim: '#233653', helm: 'bandana', weapon: 'scimitar', shield: 'round', size: .79 },
  pirateHarpoon: { body: '#caa579', trim: '#33425e', helm: 'bandana', weapon: 'javelins', harpoon: true, sash: '#a32e24', size: .78 },
  pirateCrossbow: { body: '#2c3e56', trim: '#aa3029', helm: 'tricorn', weapon: 'crossbow', size: .75 },
  pirateTwins: { body: '#b73627', trim: '#352733', helm: 'bandana', weapon: 'scimitars', sash: '#e0ac43', cape: '#86211c', size: .82 },
  pirateSwab: { body: '#d9ccab', trim: '#5a4a38', helm: 'bare', weapon: 'club', stripes: true, size: .64 },
  pirateDuelist: { body: '#8c1f1b', trim: '#1d2a44', helm: 'tricorn', weapon: 'scimitar', shield: 'buckler', sash: '#e4ba57', cape: '#5a1418', gold: true, size: .86 },
  pirateBoarder: { body: '#2d405c', trim: '#b5332a', helm: 'bandana', weapon: 'axe', shield: 'round', stripes: true, size: .84 },
  pirateMarksman: { body: '#1f2c40', trim: '#c9a24a', helm: 'tricorn', weapon: 'crossbow', cape: '#2a1e1e', gold: true, size: .8 },
  pirateDrummer: { body: '#e8dcbc', trim: '#a8291f', helm: 'bandana', weapon: 'drum', stripes: true, sash: '#a8291f', size: .72 },
  pirateBoatswain: { body: '#273a54', trim: '#e1cf9b', helm: 'tricorn', weapon: 'anchor', stripes: true, sash: '#bd3323', size: .98 },
  skeleton: { body: '#8a8478', trim: '#5a554c', helm: 'skull', weapon: 'sword', size: 0.7 },
  shieldSkel: { body: '#8a8478', trim: '#4a4640', helm: 'skull', weapon: 'sword', shield: 'round', size: 0.72 },
  archerSkel: { body: '#9a9488', trim: '#5a554c', helm: 'skull', weapon: 'bow', size: 0.68 },
  armoredSkel: { body: '#5a5e66', trim: '#33363c', helm: 'skull', weapon: 'axe', shield: 'kite', size: 0.8 },
  charger: { body: '#7a5a50', trim: '#4a3430', helm: 'skull', weapon: 'axe', size: 0.72 },
  spearSkel: { body: '#7e7a70', trim: '#4a4640', helm: 'skull', weapon: 'spear', size: 0.72 },
  boneKnight: { body: '#4c4f56', trim: '#24262b', helm: 'skull', weapon: 'sword', shield: 'tower', cape: '#3a1418', gold: true, size: 0.9 },
  pikeSkel: { body: '#77736a', trim: '#3f3c36', helm: 'skull', weapon: 'pike', cape: '#4a3a30', size: 0.78 },
  halberdSkel: { body: '#5f5b55', trim: '#2e2b28', helm: 'skull', weapon: 'pike', shield: 'spiked', cape: '#5a1a1e', gold: true, size: 0.86 },
  bowSkel: { body: '#a39d90', trim: '#5a554c', helm: 'skull', weapon: 'longbow', cape: '#4a4438', size: 0.74 },
  wraithArcher: { body: '#5d6a78', trim: '#2a313a', helm: 'hood', weapon: 'longbow', cape: '#2c3e52', gold: true, size: 0.82 },
  ghoul: { body: '#6e4038', trim: '#3a201c', helm: 'skull', weapon: 'daggers', cape: '#5a1a1e', size: 0.76 },
  boneRider: { body: '#5a5450', trim: '#2a2622', helm: 'skull', weapon: 'pike', shield: 'round', cape: '#3a1418', gold: true, size: 0.76, horse: '#d8d0bc', barding: true },
  shaman: { body: '#3e3450', trim: '#241c30', helm: 'skull', weapon: 'staff', cape: '#4a2a5a', size: 0.7 },
  general: { body: '#4a4650', trim: '#2a2830', helm: 'skull', weapon: 'bigaxe', shield: 'round', cape: '#3a1a1e', size: 1.1 },
  // 북방 침략자: dark wool, crimson trim, round shields
  raider: { body: '#4b4a4e', trim: '#9e2a26', helm: 'cap', weapon: 'axe', shield: 'round', size: 0.74 },
  shieldRaider: { body: '#5a5550', trim: '#9e2a26', helm: 'kettle', weapon: 'axe', shield: 'tower', size: 0.78 },
  berserkRaider: { body: '#7a5a3e', trim: '#4a3020', helm: 'fur', weapon: 'axes', size: 0.78 },
  javelinRaider: { body: '#556058', trim: '#9e2a26', helm: 'bare', weapon: 'javelins', shield: 'round', size: 0.72 },
  bowRaider: { body: '#5a5040', trim: '#7a2a26', helm: 'fur', weapon: 'javelins', cape: '#6b5a3e', size: 0.8 },
  spearRaider: { body: '#44484e', trim: '#9e2a26', helm: 'kettle', weapon: 'spear', shield: 'tower', cape: '#5a2220', size: 0.84 },
  frostShield: { body: '#4a5560', trim: '#9e2a26', helm: 'great', weapon: 'spear', shield: 'tower', cape: '#9cc4de', gold: true, size: 0.94 },
  warmonger: { body: '#6a4632', trim: '#3a2416', helm: 'horned', weapon: 'axes', cape: '#9e2a26', size: 0.84 },
  bloodBreaker: { body: '#5a2a24', trim: '#2a1210', helm: 'bare', weapon: 'bigaxe', cape: '#7a1010', gold: true, size: 0.96 },
  stormJavelin: { body: '#3e4a56', trim: '#9e2a26', helm: 'horned', weapon: 'javelins', shield: 'round', cape: '#3a6a8a', gold: true, size: 0.88 },
  huscarl: { body: '#33363c', trim: '#b8322a', helm: 'great', weapon: 'bigaxe', shield: 'round', cape: '#8a1c1a', size: 0.88 },
  hornblower: { body: '#5c4a3a', trim: '#c8a040', helm: 'fur', weapon: 'staff', cape: '#7a2a26', size: 0.72 },
  jarl: { body: '#2c2e34', trim: '#c8a040', helm: 'crest', weapon: 'bigaxe', shield: 'round', cape: '#a01e1a', gold: true, size: 1.08, helmGold: true },
  // 붉은 모래 연맹: sand and ochre cloth, dark red-brown leather, wrapped heads, curved blades, small round shields, light horses
  sandLevy: { body: '#c9a46a', trim: '#7a3a22', helm: 'turban', weapon: 'spear', shield: 'buckler', size: 0.72, sash: '#8a2e1e' },
  scimitar: { body: '#c79a5c', trim: '#6e2e1c', helm: 'turban', weapon: 'scimitar', size: 0.74, sash: '#a33a22' },
  twinScimitar: { body: '#b8864a', trim: '#5e2416', helm: 'turban', weapon: 'scimitars', cape: '#a33a22', size: 0.8, sash: '#c0532c', veil: '#7a2a1a' },
  gladiator: { body: '#8e5a34', trim: '#4a1c10', helm: 'turban', weapon: 'scimitar', shield: 'buckler', cape: '#8a1e14', gold: true, size: 0.9, sash: '#d8a040', veil: '#4a1c10' },
  javScout: { body: '#d0ac74', trim: '#7a3a22', helm: 'turban', weapon: 'javelins', shield: 'buckler', size: 0.7, sash: '#b0442a' },
  sandJavelin: { body: '#c49a60', trim: '#6e2e1c', helm: 'turban', weapon: 'javelins', cape: '#c0752c', size: 0.78, sash: '#8a2e1e', veil: '#c0752c' },
  heatJavelin: { body: '#a8703c', trim: '#4a1c10', helm: 'turban', weapon: 'javelins', shield: 'buckler', cape: '#d0602a', gold: true, size: 0.86, sash: '#d8a040', veil: '#8a1e14' },
  horseScout: { body: '#cfa86e', trim: '#7a3a22', helm: 'turban', weapon: 'spear', size: 0.72, horse: '#c8a070', light: true, sash: '#b0442a' },
  horseRaider: { body: '#b8864a', trim: '#5e2416', helm: 'turban', weapon: 'scimitar', shield: 'buckler', cape: '#a33a22', size: 0.74, horse: '#8a5a32', light: true, sash: '#c0532c', veil: '#5e2416' },
  desertCavalry: { body: '#8e5a34', trim: '#4a1c10', helm: 'turban', weapon: 'spear', shield: 'buckler', cape: '#8a1e14', gold: true, size: 0.78, horse: '#e6d6b8', light: true, barding: true, sash: '#d8a040', veil: '#4a1c10' },
  sandGuard: { body: '#7a4a2c', trim: '#3a160c', helm: 'turban', weapon: 'scimitar', shield: 'round', cape: '#6e1a12', gold: true, size: 0.9, sash: '#d8a040', veil: '#3a160c' },
  warDrummer: { body: '#c9a46a', trim: '#7a3a22', helm: 'turban', weapon: 'drum', cape: '#b0442a', size: 0.72, sash: '#d8a040' },
  sandLord: { body: '#6a3a22', trim: '#d8a040', helm: 'turban', weapon: 'scimitar', shield: 'round', cape: '#a01e14', gold: true, size: 1.0, horse: '#f0e4cc', light: true, barding: true, sash: '#d8a040', veil: '#2a0e08', plume: '#f0e4cc' },
  // 잿빛 철왕국: black iron and dark grey plate, big oblong shields, maces and hammers, crossbows; a little red and dark gold, all alike
  ironLevy: { body: '#5a5c62', trim: '#2c2d32', helm: 'kettle', weapon: 'spear', shield: 'rect', size: 0.74, metal: '#6a6d74', tabard: '#7a1e1a' },
  ironShield: { body: '#45474e', trim: '#24252a', helm: 'sallet', weapon: 'sword', shield: 'rect', size: 0.8, metal: '#3e4148', tabard: '#7a1e1a', plate: true },
  heavyShield: { body: '#3a3c42', trim: '#1c1d22', helm: 'sallet', weapon: 'sword', shield: 'rect', cape: '#5a1414', size: 0.88, metal: '#34363c', tabard: '#7a1e1a', plate: true },
  royalGuard: { body: '#2e3036', trim: '#16171b', helm: 'great', weapon: 'spear', shield: 'rect', cape: '#6a1212', gold: true, size: 0.96, metal: '#2c2e34', tabard: '#7a1e1a', plate: true, plume: '#8a1a16' },
  maceman: { body: '#4c4e55', trim: '#26272c', helm: 'sallet', weapon: 'mace', shield: 'kite', size: 0.8, metal: '#44474e', tabard: '#7a1e1a' },
  heavyMace: { body: '#3c3e44', trim: '#1e1f24', helm: 'sallet', weapon: 'mace', shield: 'rect', cape: '#5a1414', size: 0.88, metal: '#36383e', tabard: '#7a1e1a', plate: true },
  crusher: { body: '#303238', trim: '#18191d', helm: 'great', weapon: 'warhammer', cape: '#6a1212', gold: true, size: 0.96, metal: '#2c2e34', tabard: '#7a1e1a', plate: true },
  ironXbow: { body: '#55575e', trim: '#2c2d32', helm: 'kettle', weapon: 'crossbow', size: 0.74, metal: '#5a5d64', tabard: '#7a1e1a' },
  heavyXbow: { body: '#44464c', trim: '#222328', helm: 'sallet', weapon: 'crossbow', cape: '#5a1414', size: 0.82, metal: '#3e4148', tabard: '#7a1e1a', plate: true },
  ironPiercer: { body: '#34363c', trim: '#1a1b1f', helm: 'sallet', weapon: 'crossbow', shield: 'rect', cape: '#6a1212', gold: true, size: 0.9, metal: '#2e3036', tabard: '#7a1e1a', plate: true },
  executioner: { body: '#26272c', trim: '#121316', helm: 'great', weapon: 'warhammer', cape: '#4a0e0e', size: 1.0, metal: '#222328', tabard: '#3a0a0a', plate: true },
  standardBearer: { body: '#4c4e55', trim: '#26272c', helm: 'sallet', weapon: 'banner', cape: '#7a1e1a', gold: true, size: 0.78, metal: '#44474e', tabard: '#7a1e1a' },
  whiteServant: { body:'#8a7861',trim:'#5d4e3e',helm:'cap',weapon:'mace',size:.68 },
  whiteRecruit: { body:'#8e786b',trim:'#604c3d',helm:'kettle',weapon:'spear',size:.74,whiteCross:true },
  whiteSpear: { body:'#a3443a',trim:'#6b382e',helm:'kettle',weapon:'spear',size:.78,whiteCross:true },
  whitePike: { body:'#b8574c',trim:'#57392e',helm:'sallet',weapon:'pike',size:.84,whiteCross:true,plate:true,metal:'#9fa5a5' },
  whiteVeteranPike: { body:'#687473',trim:'#73342b',helm:'sallet',weapon:'pike',size:.90,whiteCross:true,plate:true,metal:'#b5b9b4',plume:'#eee6d5' },
  whiteAxe: { body:'#93744b',trim:'#6b382e',helm:'kettle',weapon:'bigaxe',size:.78,whiteCross:true },
  whiteHalberd: { body:'#a25b47',trim:'#664036',helm:'sallet',weapon:'halberd',size:.85,whiteCross:true,plate:true },
  whiteVeteranHalberd: { body:'#77828a',trim:'#73312c',helm:'great',weapon:'halberd',size:.91,whiteCross:true,plate:true,metal:'#b9bcb7',plume:'#b7473b' },
  whiteXbow: { body:'#9a7857',trim:'#714337',helm:'cap',weapon:'crossbow',size:.74,whiteCross:true },
  whitePavise: { body:'#ad6351',trim:'#6b382e',helm:'kettle',weapon:'crossbow',shield:'tower',size:.80,whiteCross:true },
  whiteVeteranXbow: { body:'#707c7c',trim:'#6c382f',helm:'sallet',weapon:'crossbow',shield:'tower',size:.86,whiteCross:true,plate:true,metal:'#aeb6b6' },
  whiteBanner: { body:'#ad433a',trim:'#704036',helm:'sallet',weapon:'banner',cape:'#a33f37',size:.81,whiteCross:true,gold:true },
  whiteGreatsword: { body:'#7e8a8e',trim:'#73362d',helm:'great',weapon:'greatsword',cape:'#a54035',size:.95,whiteCross:true,plate:true,plume:'#eee6d5' },
  whiteCaptain: { body:'#b1b4aa',trim:'#a68d52',helm:'sallet',weapon:'halberd',cape:'#aa3e34',size:1.05,whiteCross:true,plate:true,gold:true,plume:'#eee6d5',metal:'#c0c5bd' },
  alpineRetainer: { plant:true,body:'#547777',trim:'#dfe4db',helm:'kettle',weapon:'crossbow',shield:'tower',pavise:true,cape:'#214d52',size:.80,house:'#dfe4db' },
  alpineHalberd: { plant:true,body:'#678584',trim:'#dfe4db',helm:'kettle',weapon:'crossbow',shield:'tower',pavise:true,cape:'#214d52',size:.89,house:'#dfe4db',slashed:'#dfe4db',plume:'#214d52',gold:true },
  alpineGuard: { plant:true,body:'#e6e8e0',trim:'#23484d',helm:'kettle',weapon:'crossbow',shield:'tower',pavise:true,xbow:'heavy',cape:'#c43a32',size:.96,house:'#dfe4db',slashed:'#c43a32',metal:'#d8dce2',plume:'#c43a32',gold:true },
  lionPeasant: { body:'#8a7a5e',trim:'#5c4c36',helm:'cap',weapon:'staff',size:.68 },
  lionMilitia: { body:'#9a5a3e',trim:'#a8322b',helm:'kettle',weapon:'spear',shield:'kite',size:.73,lion:true },
  lionSword: { body:'#a8322b',trim:'#a8322b',helm:'kettle',weapon:'sword',shield:'kite',size:.78,lion:true },
  lionManAtArms: { body:'#8d939b',trim:'#a8322b',helm:'great',weapon:'mace',shield:'kite',size:.84,lion:true,plate:true },
  lionRoyalGuard: { body:'#b5bac2',trim:'#a8322b',helm:'great',weapon:'sword',shield:'kite',cape:'#a8322b',size:.9,lion:true,plate:true,gold:true,plume:'#e8c14a' },
  lionSquire: { body:'#a8322b',trim:'#a8322b',helm:'kettle',weapon:'spear',shield:'kite',size:.74,horse:'#7a5236',lion:true },
  lionKnight: { body:'#9aa0a8',trim:'#a8322b',helm:'great',weapon:'pike',shield:'kite',cape:'#a8322b',size:.8,horse:'#5a4030',lion:true,plate:true },
  lionHeavyHorse: { body:'#b5bac2',trim:'#a8322b',helm:'great',weapon:'pike',shield:'kite',cape:'#a8322b',size:.84,horse:'#e6dfd2',barding:true,lion:true,plate:true,gold:true,plume:'#a8322b' },
  lionBow: { body:'#7a5a3a',trim:'#a8322b',helm:'cap',weapon:'bow',size:.74,lion:true },
  lionLongbow: { body:'#6e5a3c',trim:'#a8322b',helm:'kettle',weapon:'longbow',size:.8,lion:true },
  lionRoyalBow: { body:'#a8322b',trim:'#a8322b',helm:'kettle',weapon:'longbow',cape:'#7a2420',size:.84,lion:true,gold:true },
  lionBanner: { body:'#a8322b',trim:'#a8322b',helm:'great',weapon:'banner',cape:'#a8322b',size:.81,lion:true,gold:true },
  lionHoundmaster: { body:'#6a5236',trim:'#3e2e1e',helm:'hood',weapon:'spear',cape:'#4a3a26',size:.78,lion:true },
  lionHound: { body:'#8a6a44',trim:'#a8322b',helm:'bare',weapon:'dagger',size:.62,horse:'#8a6a44',hound:true },
  lionCommander: { body:'#c0c4ca',trim:'#a8322b',helm:'crown',weapon:'sword',shield:'kite',cape:'#d4a63a',size:1.05,horse:'#f0ead8',barding:true,lion:true,plate:true,gold:true,plume:'#e8c14a',standard:true, helmGold: true },
  wolfHerder: { body:'#8a7656',trim:'#5a4a34',helm:'fur',weapon:'staff',size:.68 },
  wolfWarrior: { body:'#3c5a80',trim:'#6a5236',helm:'fur',weapon:'axe',size:.73,wolf:true },
  wolfHorseBow: { horseMelee: 'scimitar', body:'#3c5a80',trim:'#6a5236',helm:'fur',weapon:'bow',size:.74,horse:'#8a6a44',light:true,wolf:true },
  wolfVetHorseBow: { horseMelee: 'scimitar', body:'#34507a',trim:'#6a5236',helm:'fur',weapon:'bow',cape:'#2a4060',size:.78,horse:'#5a4030',light:true,wolf:true },
  wolfGuardHorseBow: { horseMelee: 'scimitar', body:'#2f4c78',trim:'#c9ced6',helm:'kettle',weapon:'bow',cape:'#24385a',size:.82,horse:'#d8d0c0',light:true,wolf:true,gold:true,plume:'#c9ced6', helmMetal: '#8e9ab0' },
  wolfLightHorse: { body:'#3c5a80',trim:'#6a5236',helm:'fur',weapon:'spear',size:.74,horse:'#9a7a50',light:true,wolf:true },
  wolfLancer: { body:'#34507a',trim:'#8d939b',helm:'kettle',weapon:'pike',shield:'round',size:.8,horse:'#6a4a30',wolf:true,plume:'#2f5a8a' },
  wolfEliteLancer: { body:'#8d939b',trim:'#2f4c78',helm:'kettle',weapon:'pike',shield:'round',cape:'#2a4060',size:.84,horse:'#3a2a20',wolf:true,plate:true,gold:true,plume:'#c9ced6', helmMetal: '#8e9ab0' },
  wolfSaber: { body:'#3c5a80',trim:'#6a5236',helm:'fur',weapon:'scimitar',shield:'buckler',size:.76,wolf:true },
  wolfHorseSword: { body:'#34507a',trim:'#8d939b',helm:'kettle',weapon:'scimitar',shield:'round',cape:'#2a4060',size:.8,horse:'#7a5a3a',light:true,wolf:true },
  wolfBladeRider: { body:'#2a4470',trim:'#c9a24a',helm:'kettle',weapon:'scimitar',shield:'round',cape:'#1d3152',size:.84,horse:'#4a3424',light:true,wolf:true },
  wolfCataphract: { body:'#9aa0a8',trim:'#2f4c78',helm:'great',weapon:'pike',shield:'round',cape:'#24385a',size:.86,horse:'#5a5a5e',barding:true,wolf:true,plate:true,gold:true,plume:'#2f5a8a', helmMetal: '#8e9ab0' },
  wolfBanner: { body:'#2f4c78',trim:'#c9ced6',helm:'kettle',weapon:'banner',cape:'#2a4060',size:.8,horse:'#e6dfd2',light:true,wolf:true,gold:true, helmMetal: '#8e9ab0' },
  wolfLasso: { body:'#4a6a8a',trim:'#6a5236',helm:'fur',weapon:'dagger',size:.76,horse:'#a08060',light:true,wolf:true,lasso:true },
  wolfKhan: { body:'#2a4470',trim:'#8a6a44',helm:'spire',weapon:'scimitar',cape:'#1e3456',size:1.05,horse:'#2a2420',light:true,wolf:true,pelt:true,backBow:true,gold:true,plume:'#2f5a8a', helmGold: true },
  hawkRider: { horseMelee: 'axe', body:'#d8cfb8',trim:'#7a5a3a',helm:'fur',weapon:'bow',size:.8,horse:'#c8b89a',light:true,hawk:true },
  hawkArcher: { horseMelee: 'axe', body:'#e4dcc8',trim:'#6a4a30',helm:'kettle',weapon:'bow',cape:'#8a6a44',size:.86,horse:'#9a7a50',light:true,hawk:true,plume:'#f2efe6' },
  hawkGuard: { horseMelee: 'axe', body:'#eee8d8',trim:'#5a3e28',helm:'kettle',weapon:'bow',cape:'#7a5a3a',size:.92,horse:'#f0ead8',light:true,hawk:true,plate:true,gold:true,plume:'#f2efe6' },
  ashenRetainer: { body:'#6f747b',trim:'#2d4466',helm:'kettle',weapon:'halberd',size:.8,ashen:true,poleaxe:true,plate:true },
  ashenKnight: { body:'#8d939b',trim:'#2d4466',helm:'great',weapon:'halberd',cape:'#2d4466',size:.88,ashen:true,poleaxe:true,plate:true },
  ashenOathKnight: { body:'#b0b5bc',trim:'#2d4466',helm:'crest',weapon:'halberd',cape:'#2d4466',size:.95,ashen:true,poleaxe:true,plate:true,gold:true,plume:'#c9ced6' },
  ironMarshal: { body: '#2a2c32', trim: '#b8902e', helm: 'crown', weapon: 'mace', shield: 'rect', cape: '#7a1414', gold: true, size: 1.08, metal: '#2a2c32', tabard: '#7a1e1a', plate: true },
} satisfies Record<BaseKind, Spec>);
for (const k of PLAY_BASES) SPECS[playKind(k)] = SPECS[k]; // a played foe kind is drawn as its foe
for (const k of Object.keys(SPECS) as UnitKind[]) if (UNITS[k].ammo !== undefined) SPECS[k].throwKind ??= k==='axethrower'?'axe':k==='slinger'||k==='stoneSlinger'?'stone':'javelin';
/** 설정 · 타격 표시: whether a struck figure glows red for a moment. */

// 장수: every hero is its own person, drawn on its kind's body with its own weapon, head and trappings
type HeroHead = 'lionHelm' | 'nasal' | 'pot' | 'furhood' | 'arena' | 'brim' | 'beret' | 'leathercap' | 'coif' | 'cowl';
type HeroGear = 'keys' | 'fur' | 'backShield' | 'baton' | 'wraps' | 'handAxe' | 'shoulderCloth' | 'quiver' | 'leaf' | 'charm' | 'lantern'
  | 'epaulette' | 'pouch' | 'flask' | 'rosary' | 'wolf' | 'boneNecklace' | 'rope' | 'waterskin' | 'bracer' | 'paviseBack' | 'apron' | 'tools' | 'slashed' | 'chestBand' | 'woad' | 'armRings' | 'ruff' | 'pennant' | 'brigandine' | 'boltBag' | 'robe' | 'ropeBelt' | 'beads' | 'gourd';
interface HeroLook {
  head?: HeroHead; // a head of its own, in place of the kind's helm
  hair?: string; long?: boolean; beard?: string | null; band?: string; scar?: boolean; // a bare head
  cross?: boolean; // 헤드윅: the great helm's eye slit cut as a cross
  face?: { color: string; mark?: 'lighthouse' | 'chalice' | 'crescent' | 'stone' | 'scratched' }; // the shield's face
  blade?: 'crossHilt' | 'hammer' | 'notched' | 'flamberge' | 'zwei' | 'ribbons' | 'wings' | 'harpoon' | 'heavy';
  bowColor?: string;
  hatColor?: string; feather?: string;
  accent?: string; // the colour of small trappings (epaulettes, bands, the necklace)
  gear?: HeroGear[];
}
const HERO_SPECS: Record<HeroKey, Partial<Spec>> = {
  elin: { body: '#9aa6b4', trim: '#2f5d8a', helm: 'bare', cape: '#2f5d8a', plume: '#2f5d8a', gold: false, look: { head: 'nasal', face: { color: '#2f5d8a', mark: 'lighthouse' }, gear: ['keys'] } },
  gunter: { body: '#7a6a58', trim: '#55585f', weapon: 'mace', shield: 'round', cape: '#5a4030', gold: false, look: { head: 'pot', beard: '#8a6a4a', face: { color: '#8a8478', mark: 'stone' }, blade: 'hammer', gear: ['fur'] } },
  mira: { body: '#8a6a48', trim: '#b8342c', weapon: 'spear', helm: 'bare', cape: undefined, gold: false, look: { hair: '#3a2418', long: true, beard: null, band: '#b8342c', blade: 'ribbons', gear: ['backShield'] } },
  oswin: { body: '#6f8296', trim: '#4a5a6e', helm: 'kettle', cape: '#4a5a6e', gold: false, look: { beard: '#c8c8c0', blade: 'wings', accent: '#2f5d8a', gear: ['baton', 'chestBand'] } },
  bran: { body: '#5e6b3c', trim: '#6b4a2c', helm: 'bare', cape: undefined, gold: false, look: { hair: '#5a3a1e', beard: '#5a3a1e', blade: 'notched', gear: ['wraps', 'handAxe'] } },
  ulric: { body: '#8a2a2a', trim: '#e8c14a', cape: undefined, gold: true, plume: '#d8342c', look: { head: 'arena', blade: 'flamberge', accent: '#b8202a', gear: ['shoulderCloth'] } },
  kai: { body: '#3e5a4a', trim: '#2f6b5e', helm: 'hood', cape: '#2f6b5e', veil: '#2f6b5e', gold: false, look: { bowColor: '#3a2a1a', gear: ['quiver', 'leaf', 'charm'] } },
  rowena: { body: '#c8d0d8', trim: '#7f97ab', helm: 'bare', cape: '#7f97ab', gold: false, look: { hair: '#d8c89a', long: true, beard: null, bowColor: '#ece6d6', gear: ['quiver', 'lantern'] } },
  rothan: { body: '#2c4a32', trim: '#c9a64a', shield: undefined, cape: '#2c4a32', gold: true, look: { head: 'brim', hatColor: '#24382a', feather: '#4f8a3a', accent: '#c9a64a', gear: ['epaulette', 'pouch'] } },
  hedwig: { body: '#e6e2d8', trim: '#b8bec8', helm: 'great', metal: '#d8dde4', shield: 'kite', cape: '#efece4', gold: false, look: { cross: true, face: { color: '#f2efe6', mark: 'chalice' }, blade: 'crossHilt', gear: ['flask', 'rosary'] } },
  barak: { body: '#7a3028', trim: '#5a5a60', helm: 'bare', cape: '#6a6a6e', gold: false, look: { hair: '#b5452a', beard: '#b5452a', scar: true, blade: 'notched', gear: ['wolf'] } },
  sigrid: { body: '#5a4030', trim: '#e8dcc0', weapon: 'spear', cape: undefined, gold: false, look: { head: 'furhood', hatColor: '#6b4a2c', blade: 'harpoon', accent: '#ece2c8', gear: ['boneNecklace', 'rope'] } },
  kasim: { body: '#c8a878', trim: '#a8823a', helm: 'turban', weapon: 'scimitar', shield: 'round', veil: '#9aa0a8', cape: '#9f2c1d', gold: true, crescent: true, look: { face: { color: '#7a5a2a', mark: 'crescent' } } },
  laila: { body: '#cdb88a', trim: '#2f8a86', helm: 'hood', weapon: 'bow', cape: '#d8c08a', veil: '#d8c08a', gold: false, look: { bowColor: '#6a3a1a', accent: '#c08a3a', gear: ['quiver', 'waterskin', 'bracer'] } },
  marcel: { body: '#4a4c52', trim: '#7a7c82', helm: 'sallet', metal: '#3a3c42', shield: 'rect', plate: true, cape: '#6e6e72', gold: false, look: { face: { color: '#2a2b30', mark: 'scratched' } } },
  odo: { body: '#7a6048', trim: '#6e7078', shield: undefined, cape: undefined, gold: false, look: { head: 'leathercap', hatColor: '#6b4a2c', blade: 'heavy', gear: ['paviseBack', 'apron', 'tools'] } },
  urs: { body: '#4a6a3a', trim: '#c9ced6', helm: 'sallet', metal: '#c9ced6', weapon: 'halberd', cape: undefined, gold: false, look: { feather: '#3f8a3a', accent: '#3f8a3a', gear: ['fur', 'epaulette'] } },
  bern: { body: '#c8302a', trim: '#ece6d6', cape: undefined, gold: false, look: { head: 'beret', hatColor: '#b8202a', feather: '#f4f0e8', blade: 'zwei', gear: ['slashed'] } },
  guillaume: { body: '#6a6e76', trim: '#2c3a5a', helm: 'sallet', metal: '#9aa0a8', weapon: 'halberd', poleaxe: true, plate: true, ashen: true, cape: '#3a3e46', gold: false, look: { accent: '#c9ced6', gear: ['chestBand'] } },
  bayar: { body: '#e4dcc8', trim: '#6a4a30', helm: 'fur', cape: '#8a6a44', gold: false, hawk: true, look: { bowColor: '#7a4a24', accent: '#f2efe6', gear: ['quiver', 'bracer'] } },
  sorkhan: { body: '#7a6a4e', trim: '#4a3a26', helm: 'bare', cape: '#5a4a32', gold: false, lasso: true, look: { hair: '#2a2420', beard: '#2a2420', band: '#2f5a8a', blade: 'harpoon', gear: ['pouch'] } },
  nessa: { body: '#a8784a', trim: '#6a4a2c', helm: 'bare', weapon: 'javelins', throwKind: 'javelin', hipBlade: true, shield: undefined, cape: undefined, gold: false, look: { hair: '#1e1a16', beard: null, band: '#b8342c', scar: true, accent: '#b8342c', gear: ['fur', 'quiver', 'bracer'] } },
  magda: { body: '#7a6a52', trim: '#5a4632', helm: 'hood', weapon: 'javelins', throwKind: 'stone', shield: undefined, cape: '#b8862e', veil: '#8a7a66', size: 0.8, gold: false, look: { accent: '#9aa0a8', gear: ['pouch', 'rope', 'tools'] } },
  leopold: { body: '#d8dde4', trim: '#a8322b', helm: 'great', metal: '#e4e8ee', plume: '#f4f0e8', cape: '#a8322b', lion: true, gold: true, horse: '#2a2420', barding: true, helmGold: undefined, look: { head: 'lionHelm', accent: '#e0b040', gear: ['pennant', 'epaulette'] } },
  thorfinn: { body: '#d0a07c', trim: '#3a3a40', helm: 'bare', cape: undefined, gold: false, metal: '#b8bcc4', look: { hair: '#e0b860', long: true, beard: '#e0b860', band: '#2f5a8a', scar: true, accent: '#2f6aa8', gear: ['wolf', 'woad', 'armRings', 'boneNecklace'] } },
  isabel: { body: '#1e2a4a', trim: '#141a2c', cape: undefined, gold: true, look: { head: 'beret', hatColor: '#141a2c', feather: '#e0b040', hair: '#2a1810', long: true, beard: null, accent: '#b8202a', gear: ['ruff', 'chestBand', 'shoulderCloth'] } },
  nico: { body: '#46566a', trim: '#2a3446', helm: 'bare', cape: undefined, gold: false, metal: '#9aa0a8', look: { head: 'coif', accent: '#2f6fb8', gear: ['brigandine', 'chestBand', 'boltBag'] } },
  hagen: { body: '#7e7262', trim: '#5e5244', helm: 'bare', cape: undefined, gold: false, look: { head: 'cowl', hatColor: '#6e6252', beard: '#a8a296', accent: '#d2bf92', gear: ['robe', 'ropeBelt', 'beads', 'gourd'] } },
  rena: { body: '#3a4a2a', trim: '#1e1e1e', helm: 'bare', cape: '#1c1c20', gold: false, look: { hair: '#2a1c14', long: true, beard: null, band: '#1e1e1e', bowColor: '#3a2a18', accent: '#1e1e1e', gear: ['quiver', 'bracer', 'pouch'] } },
  drek: { body: '#7a2a24', trim: '#2a2a2e', helm: 'bare', cape: undefined, gold: false, metal: '#9aa0a8', look: { hair: '#1a1410', beard: '#1a1410', band: '#b02a24', scar: true, accent: '#d8b048', gear: ['armRings', 'pouch'] } },
  matilda: { body: '#5a6a3a', trim: '#8a5a2c', helm: 'bare', cape: '#4a5a30', gold: false, look: { hair: '#8a4a24', long: true, beard: null, band: '#a8322b', bowColor: '#5a3a1e', gear: ['quiver', 'bracer', 'pouch'] } },
};
const HERO_BY_LOOK = new Map(HERO_DEFS.map((d) => [heroLook(d.id), d.key]));
/** The spec a hero is drawn from: its kind's, with its own look laid over. */
function heroSpec(kind: UnitKind, look: number): Spec | null {
  const k = HERO_BY_LOOK.get(look);
  return k ? { ...SPECS[kind], ...HERO_SPECS[k] } : null;
}

export const HIT_GLOW = { on: (() => { try { return localStorage.getItem('isles-hitglow') !== '0'; } catch { return true; } })() };
/** What each kind fights with: the battle's sounds follow it (a spear's thrust, a great blade's sweep, a bowstring). */

export const weaponOf = (k: UnitKind): string => SPECS[k].weapon;

/** The colour of a kind's cape (recruits have none). */
export const kindColor = (k: UnitKind) => SPECS[k].cape ?? null;

const SHOULDER_R = new THREE.Vector3(0.3, 0.62, 0), SHOULDER_L = new THREE.Vector3(-0.3, 0.62, 0);
const heavyMelee = (w: Weapon) => w === 'anchor' || w === 'greatsword' || w === 'bigaxe' || w === 'warhammer' || w === 'halberd';
const poleMelee = (w: Weapon) => w === 'spear' || w === 'pike';
const staffMelee = (w: Weapon) => w === 'quarterstaff'; // 막대 장수: a plain long stick, both hands well apart on it
const bowWeapon = (w: Weapon) => w === 'bow' || w === 'longbow' || w === 'swordbow';
const dualWeapon = (w: Weapon) => w === 'axes' || w === 'daggers' || w === 'scimitars';
const separateMelee = (s: Spec) => !s.horse && (heavyMelee(s.weapon) || staffMelee(s.weapon) || (!s.shield && poleMelee(s.weapon)));
const BOW_STRING_GEO = new THREE.CylinderGeometry(.008,.008,1,4);
const BOW_STRING_MAT = new THREE.MeshLambertMaterial({color:'#d8c9a6'});
const BOW_ARROW_GEO = new THREE.CylinderGeometry(.013,.013,.74,5);
const BOW_ARROW_MAT = new THREE.MeshLambertMaterial({color:'#a9824d'});
const BOW_TIP_GEO = new THREE.ConeGeometry(.031,.10,4);
const BOW_TIP_MAT = new THREE.MeshLambertMaterial({color:'#b9bfc1'});
const CANONICAL_HAND = new THREE.Vector3(0, -.12, .20);
const ARM_AXIS = new THREE.Vector3(0, 1, 0);
const GRIP_SEGMENT = .2;
type GripPose = readonly [number, number, number, number, number, number]; // grip position, shaft direction
const HEAVY_REST: GripPose = [.06,.64,.29, .12,.92,.32];
// a spear held low at the right hip, levelled at the foe: the butt clears the body on the right (it ran through the belly)
const POLE_REST: GripPose = [.24,.44,.12, -.08,.16,.98];
// at ease: upright in the right hand at the side, the butt by the foot, the left arm hanging free
const POLE_CARRY: GripPose = [.36,.36,.06, .04,1,.10];
const HEAVY_POSES: Partial<Record<Move, readonly GripPose[]>> = {
  chop: [HEAVY_REST, [.05,.98,.17, .10,.80,-.60], [.02,.61,.34, 0,-.12,1], [.03,.46,.26, -.12,-.42,.90], HEAVY_REST],
  sweep: [HEAVY_REST, [.27,.70,.11, .94,.25,-.22], [.02,.64,.34, -.28,.08,.96], [-.20,.59,.22, -.94,.15,.26], HEAVY_REST],
  upper: [HEAVY_REST, [.20,.44,.18, .56,-.25,.78], [.02,.68,.33, -.18,.70,.70], [-.09,.92,.22, -.28,.95,.12], HEAVY_REST],
  heavySpin: [HEAVY_REST, [.22,.84,.10, .76,.50,-.42], [.01,.62,.35, -.22,-.10,.97], [-.24,.49,.16, -.91,-.24,.32], HEAVY_REST],
};
const POLE_POSES: Partial<Record<Move, readonly GripPose[]>> = {
  // the thrusts drive from the hip line, drawn back beside the body, not through it
  stab: [POLE_REST, [.27,.46,-.02, -.08,.14,.99], [.16,.52,.34, -.05,.05,1], [.22,.46,.18, -.08,.12,.99], POLE_REST],
  deepStab: [POLE_REST, [.30,.44,-.05, -.10,.12,.99], [.12,.54,.38, -.01,.03,1], [.22,.46,.18, -.08,.10,.99], POLE_REST],
  spearSweep: [POLE_REST, [.30,.52,.08, .72,.13,.68], [.14,.54,.30, -.22,.04,.97], [.02,.52,.22, -.70,.17,.69], POLE_REST],
};
// 막대 장수: the staff held in guard across the body, the right hand at the hip, the left well up the shaft, its far end
// up and forward at the foe's head; at ease it is a walking stick in the right hand
const STAFF_REST: GripPose = [.25,.42,.06, -.32,.5,.8]; // 0.224.2: the right hand out by the hip, so the butt runs down outside it, never through the flank
const STAFF_CARRY: GripPose = [.36,.6,.08, .03,1,.08];
const STAFF_POSES: Partial<Record<Move, readonly GripPose[]>> = {
  staffThrust: [STAFF_REST, [.24,.46,-.1, -.12,.3,.95], [.06,.54,.32, -.04,.12,.99], [.12,.5,.2, -.08,.2,.97], STAFF_REST], // the far end driven straight in
  staffSwing: [STAFF_REST, [.28,.56,0, .75,.45,.48], [.12,.54,.18, -.15,.22,.96], [0,.55,.16, -.85,.2,.48], STAFF_REST], // cocked to the right, swung across at the head
  staffLow: [STAFF_REST, [.3,.6,.04, .6,.55,.58], [.12,.42,.22, -.1,-.24,.96], [-.04,.4,.18, -.82,-.2,.52], STAFF_REST], // down at the ankles
  staffSpin: [STAFF_REST, [.12,.86,.12, -.98,.18,.1], [.18,.6,.2, -1,.02,.08], [.18,.6,.2, -1,.02,.08], STAFF_REST], // up over the head, then flat across the chest as the body turns right round
  staffBlock: [STAFF_REST, [.16,.82,.2, -.95,.25,.15], [.16,.82,.2, -.95,.25,.15], [.16,.7,.18, -.8,.4,.4], STAFF_REST], // flat and high, the blow caught on the shaft
};
const GRIP_KEYS = [0,.28,.48,.68,1] as const;
type GripArm = { upper: THREE.Group; fore: THREE.Group; hand: THREE.Object3D; side: number };


/**
 * A sculpted model that stands in for a kind's built figure. Every part hangs from its own joint: arms from the
 * shoulders, legs from the hips, the weapon from the hand (or, held in both hands, from the body), and a rider's body
 * from the saddle, the head from the neck and the horse's head from its chest. Joints of body parts are kept relative
 * to the body's own; the horse's are in the figure's space.
 */
interface Limb { geo: THREE.BufferGeometry; at: THREE.Vector3 }
interface Model {
  map: THREE.Texture | null;
  body: Limb; armR: Limb; armL: Limb; legs: Limb[]; weapon: Limb | null;
  twoHanded: boolean; // a crossbow: carried in both hands, so it hangs from the body and not the right arm
  aim: number; // how far to turn the two-handed weapon about y to point it ahead
  horse: Limb | null; hooves: Limb[]; // front right, front left, back right, back left
  head: Limb | null; hhead: Limb | null;
  neck: { r: number; h: number; y: number; color: THREE.Color } | null; // a plug in the neck's opening (see neckPlug)
  skull: { x: number; y: number; z: number; r: number; h: number } | null; // a dark core inside the head, so a crack between face and helmet never shows through (see skullCore)
}
const models = new Map<UnitKind, Model>();
const NECK_GEO = new THREE.SphereGeometry(1, 16, 10);
const MODEL_SIZE = 0.8; // every sculpted foot soldier's size
/**
 * Hang a one-handed weapon from the point on its shaft nearest the hand (the bottom of the right arm), so that
 * however the arm and weapon turn, the shaft stays in the fist. Both limbs' joints are still in the model's space.
 */
function gripAtHand(weapon: Limb, arm: Limb) {
  const ap = arm.geo.getAttribute('position');
  let lo = Infinity;
  for (let i = 0; i < ap.count; i++) lo = Math.min(lo, ap.getY(i));
  const hand = new THREE.Vector3();
  let n = 0;
  for (let i = 0; i < ap.count; i++) if (ap.getY(i) < lo + 0.06) { hand.x += ap.getX(i); hand.y += ap.getY(i); hand.z += ap.getZ(i); n++; }
  hand.divideScalar(n).add(arm.at).sub(weapon.at); // in the weapon's frame
  // the shaft: the weapon's long axis through its middle
  const wp = weapon.geo.getAttribute('position'), c = new THREE.Vector3();
  for (let i = 0; i < wp.count; i++) c.add(new THREE.Vector3(wp.getX(i), wp.getY(i), wp.getZ(i)));
  c.divideScalar(wp.count);
  const C = [0, 0, 0, 0, 0, 0, 0, 0, 0], d = new THREE.Vector3();
  for (let i = 0; i < wp.count; i++) {
    d.set(wp.getX(i), wp.getY(i), wp.getZ(i)).sub(c);
    const v = [d.x, d.y, d.z];
    for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) C[r * 3 + q] += v[r] * v[q];
  }
  const ax = new THREE.Vector3(0, 1, 0);
  for (let it = 0; it < 30; it++) ax.set(C[0] * ax.x + C[1] * ax.y + C[2] * ax.z, C[3] * ax.x + C[4] * ax.y + C[5] * ax.z, C[6] * ax.x + C[7] * ax.y + C[8] * ax.z).normalize();
  const grip = c.clone().addScaledVector(ax, hand.clone().sub(c).dot(ax));
  weapon.geo.translate(-grip.x, -grip.y, -grip.z);
  weapon.at.add(grip);
}
/**
 * The head is its own part: turned, a crack opens between the helmet's rim and the collar and the ground shows through.
 * A soft plug sits in the neck's opening, its width that of the head's lowest ring and the collar round it, its colour
 * that of the texture there (a little darker, as a shadow under the helmet), so a turned head shows the neck and not a hole.
 */
function neckPlug(head: Limb, bodyGeo: THREE.BufferGeometry, headRel: THREE.Vector3, map: THREE.Texture | null): Model['neck'] {
  const hp = head.geo.getAttribute('position');
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < hp.count; i++) { lo = Math.min(lo, hp.getY(i)); hi = Math.max(hi, hp.getY(i)); }
  const H = hi - lo;
  const ring: number[] = [], uvs: [number, number][] = [];
  const uv = head.geo.getAttribute('uv');
  for (let i = 0; i < hp.count; i++) if (hp.getY(i) < lo + H * 0.18) { ring.push(Math.hypot(hp.getX(i), hp.getZ(i))); if (uv) uvs.push([uv.getX(i), uv.getY(i)]); }
  // the collar: the body's own points about the neck's height, measured from the neck's axis
  const bp = bodyGeo.getAttribute('position'), collar: number[] = [];
  for (let i = 0; i < bp.count; i++) {
    const y = bp.getY(i) - headRel.y;
    if (y > lo - H * 0.25 && y < lo + H * 0.1) collar.push(Math.hypot(bp.getX(i) - headRel.x, bp.getZ(i) - headRel.z));
  }
  if (!ring.length) return null;
  const mid = (a: number[], q: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * q))]; };
  const r = Math.min(mid(ring, 0.5), collar.length ? mid(collar, 0.3) : Infinity) * 0.92;
  const color = new THREE.Color('#3a2c22');
  const img = map?.image as CanvasImageSource & { width: number; height: number } | undefined;
  if (img && uvs.length && typeof document !== 'undefined') {
    try {
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, 0, 0);
      let R = 0, G = 0, B = 0;
      for (const [u, v] of uvs) {
        const px = g.getImageData(Math.min(c.width - 1, Math.max(0, Math.floor(u * c.width))), Math.min(c.height - 1, Math.max(0, Math.floor((map!.flipY ? 1 - v : v) * c.height))), 1, 1).data;
        R += px[0]; G += px[1]; B += px[2];
      }
      color.setRGB(R / uvs.length / 255, G / uvs.length / 255, B / uvs.length / 255, THREE.SRGBColorSpace).multiplyScalar(0.7);
    } catch { /* a texture that cannot be read: the dark default */ }
  }
  return { r, h: H * 0.32, y: lo + H * 0.05, color };
}
/** The inside of a head: an egg well within its surface (the nearest tenth of its points round the middle, ×0.85),
 *  so that where the face and the helmet do not meet the eye finds a dark head and not the ground behind. */
function skullCore(head: Limb): Model['skull'] {
  const hp = head.geo.getAttribute('position');
  const box = new THREE.Box3().setFromBufferAttribute(hp as THREE.BufferAttribute);
  const H = box.max.y - box.min.y, cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
  const d: number[] = [];
  for (let i = 0; i < hp.count; i++) { const y = hp.getY(i); if (y > box.min.y + H * 0.15 && y < box.min.y + H * 0.65) d.push(Math.hypot(hp.getX(i) - cx, hp.getZ(i) - cz)); }
  if (d.length < 8) return null;
  d.sort((a, b) => a - b);
  const r = d[Math.floor(d.length * 0.1)] * 0.85;
  return r > 0 ? { x: cx, y: box.min.y + H * 0.4, z: cz, r, h: Math.min(r * 1.2, H * 0.3) } : null;
}
/** Use a loaded model (nodes body, armR, armL; optional head, legR, legL, weapon, horse, hhead, hleg00/01/20/21; each node's extras.pivot is its joint) for every figure of this kind. */
export function setUnitModel(kind: UnitKind, scene: THREE.Object3D) {
  scene.updateMatrixWorld(true);
  let map: THREE.Texture | null = null;
  const part = (name: string): Limb | null => {
    const node = scene.getObjectByName(name);
    if (!node) return null;
    let mesh: THREE.Mesh | undefined;
    node.traverse((o) => { if (!mesh && o instanceof THREE.Mesh) mesh = o; });
    if (!mesh) return null;
    map ??= (mesh.material as THREE.MeshStandardMaterial).map;
    const at = new THREE.Vector3().fromArray((node.userData.pivot as number[] | undefined) ?? [0, 0, 0]);
    const geo = mesh.geometry.clone();
    for (const n of ['position', 'normal'] as const) { // quantized to small ints: widen to floats before moving them
      const a = geo.getAttribute(n), f = new Float32Array(a.count * 3);
      for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); }
      geo.setAttribute(n, new THREE.BufferAttribute(f, 3));
    }
    geo.applyMatrix4(mesh.matrixWorld).translate(-at.x, -at.y, -at.z);
    return { geo, at };
  };
  const body = part('body'), armR = part('armR'), armL = part('armL');
  if (!body || !armR || !armL) throw new Error(`model for ${kind} needs body, armR and armL`);
  // body parts' joints, relative to the body's
  const rel = (l: Limb | null) => l && { geo: l.geo, at: l.at.clone().sub(body.at) };
  const twoHanded = SPECS[kind].weapon === 'crossbow';
  const weapon = part('weapon');
  let aim = 0;
  if (weapon && twoHanded) { // the stock's long axis, pointed bow end first: the end that spreads wider across
    const p = weapon.geo.getAttribute('position');
    let xx = 0, xz = 0, zz = 0;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); xx += x * x; xz += x * z; zz += z * z; }
    const th = 0.5 * Math.atan2(2 * xz, xx - zz), ax = Math.cos(th), az = Math.sin(th);
    let far = 0, near = 0;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), t = x * ax + z * az, w = Math.abs(-x * az + z * ax); if (t > 0) far = Math.max(far, w); else near = Math.max(near, w); }
    const dx = far >= near ? ax : -ax, dz = far >= near ? az : -az;
    aim = -Math.atan2(dx, dz);
    if (scene.getObjectByName('weapon')?.userData.flip) aim += Math.PI; // the model says its guess points it backwards
  }
  if (weapon && !twoHanded) gripAtHand(weapon, armR);
  const head = part('head');
  models.set(kind, {
    map,
    body: { geo: body.geo, at: body.at }, armR: rel(armR)!, armL: rel(armL)!,
    legs: [part('legR'), part('legL')].filter((l) => !!l).map((l) => rel(l)!),
    weapon: rel(weapon), twoHanded, aim,
    horse: part('horse'), hooves: ['hleg01', 'hleg00', 'hleg21', 'hleg20'].map(part).filter((l) => !!l),
    head: rel(head), hhead: part('hhead'),
    neck: head ? neckPlug(head, body.geo, head.at.clone().sub(body.at), map) : null,
    skull: head ? skullCore(head) : null,
  });
}

// ---------- building: plain meshes first, then baked into one vertex-coloured mesh per moving part ----------
function shape(parent: THREE.Object3D, g: THREE.BufferGeometry, c: string, x = 0, y = 0, z = 0, cloth = false) {
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, side: cloth ? THREE.DoubleSide : THREE.FrontSide }));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function build(s: Spec) {
  const body = new THREE.Group(), armR = new THREE.Group(), armL = new THREE.Group();
  const throwPart = s.weapon === 'javelins' && !s.throwKind ? new THREE.Group() : null;
  const lancePart = s.horse && (s.weapon === 'spear' || s.weapon === 'pike') ? new THREE.Group() : null;
  const gripWeapon = separateMelee(s) ? new THREE.Group() : null;
  const rigged = !!gripWeapon || !!s.backSword || bowWeapon(s.weapon) || s.weapon === 'crossbow'; // a crossbow: both hands on the stock
  const armShield = s.shield === 'buckler' && s.weapon === 'crossbow' && !s.hipSword ? new THREE.Group() : null;
  const bowPart = bowWeapon(s.weapon) && s.weapon !== 'swordbow' && !s.horseMelee ? new THREE.Group() : null;
  const gripUpper = rigged ? new THREE.Group() : null, gripFore = rigged ? new THREE.Group() : null;
  if (gripUpper && gripFore) {
    shape(gripUpper, new THREE.CylinderGeometry(.065, .085, GRIP_SEGMENT, 6), s.body, 0, GRIP_SEGMENT / 2);
    shape(gripUpper, new THREE.SphereGeometry(.075, 6, 4), s.body, 0, 0);
    shape(gripFore, new THREE.CylinderGeometry(.048, .065, GRIP_SEGMENT, 6), s.trim, 0, GRIP_SEGMENT / 2);
    shape(gripFore, new THREE.SphereGeometry(.065, 6, 4), s.body, 0, 0);
    shape(gripFore, new THREE.SphereGeometry(.076, 6, 4), s.trim, 0, GRIP_SEGMENT);
  }
  const swapXbow = s.backSword || s.hipSword || s.weapon === 'swordbow' || s.throwKind || s.horseMelee ? new THREE.Group() : null, swapSword = swapXbow ? new THREE.Group() : null;
  const crossbowPart = s.weapon === 'crossbow' && !swapXbow ? new THREE.Group() : null;
  let pavisePart: THREE.Group | null = null; // 은고개: the board on its own, to be taken off the back and planted
  const metal = s.metal ?? (s.gold ? GOLD : STEEL), helm = s.helmGold ? GOLD : s.helmMetal ?? s.metal ?? STEEL, trimGold = s.gold && !s.helmGold && !s.metal, blade = s.metal ? '#8a8e96' : STEEL;
  shape(body, new THREE.CapsuleGeometry(0.28, 0.42, 3, 8), s.body, 0, 0.5);
  shape(body, new THREE.CylinderGeometry(0.29, 0.3, 0.07, 8), s.gold ? GOLD : s.trim, 0, 0.42);
  shape(body, new THREE.CylinderGeometry(0.29, 0.33, 0.22, 8), s.trim, 0, 0.27);
  if (s.stripes) for (const y of [.53, .66, .79])
    shape(body, new THREE.CylinderGeometry(.283, .285, .055, 10), s.trim, 0, y);
  // Keep the original boots, but bake them around separate hip pivots.
  const feet = [0.12, -0.12].map(() => {
    const leg = new THREE.Group();
    shape(leg, new THREE.BoxGeometry(0.12, 0.1, 0.18), DARK, 0, -0.12, 0.03);
    shape(leg, new THREE.CylinderGeometry(0.055, 0.055, 0.13, 6), DARK, 0, -0.055);
    return bake(leg);
  });

  const head = new THREE.Group();
  head.position.y = 0.92;
  // Head geometry is local to its own pivot; a short collar bridges the torso during tilts.
  shape(body, new THREE.CylinderGeometry(.115, .135, .15, 8), s.trim, 0, .84);
  const visor = (top: string) => {
    shape(head, new THREE.CylinderGeometry(0.21, 0.23, 0.36, 8), top);
    shape(head, new THREE.BoxGeometry(0.24, 0.035, 0.05), DARK, 0, 0.04, 0.21);
  };
  const beard = () => { const b = shape(head, new THREE.ConeGeometry(0.16, 0.28, 6), '#b5652e', 0, -0.12, 0.12); b.rotation.x = Math.PI; };
  // 장수: a head of its own
  const L = s.look;
  const beardOf = (c: string) => { const b = shape(head, new THREE.ConeGeometry(0.16, 0.28, 6), c, 0, -0.12, 0.12); b.rotation.x = Math.PI; };
  const feather = (c: string, x: number, y: number, z: number, tilt: number, side = 0) => { const f = shape(head, new THREE.ConeGeometry(0.05, 0.34, 5), c, x, y, z); f.rotation.set(tilt, 0, side); };
  const face = (y = -0.06) => shape(head, new THREE.SphereGeometry(0.2, 8, 6), SKIN, 0, y);
  const ownHead = (): boolean => {
    if (!L) return false;
    switch (L.head) {
      case 'lionHelm': { // 레오폴트: a silver tilting helm, a red-and-white wreath, a crouching gold lion on top, red mantling down the back
        const sv = '#e4e8ee';
        shape(head, new THREE.CylinderGeometry(0.2, 0.235, 0.36, 10), sv);
        shape(head, new THREE.CylinderGeometry(0.2, 0.2, 0.03, 10), sv, 0, 0.18);
        const snout = shape(head, new THREE.BoxGeometry(0.2, 0.14, 0.1), sv, 0, -0.06, 0.2); snout.rotation.x = -0.35; // the frog-mouth front
        shape(head, new THREE.BoxGeometry(0.22, 0.03, 0.06), DARK, 0, 0.06, 0.215); // the eye slit
        for (const x of [-0.06, -0.02, 0.02, 0.06]) shape(head, new THREE.BoxGeometry(0.012, 0.012, 0.02), DARK, x, -0.06, 0.255);
        shape(head, new THREE.BoxGeometry(0.03, 0.34, 0.02), GOLD, 0, 0, 0.225); // a gold rib down the face
        for (const [a, c] of [[0, '#a8322b'], [Math.PI / 3, '#f4f0e8'], [Math.PI * 2 / 3, '#a8322b']] as const) { const t = shape(head, new THREE.TorusGeometry(0.17, 0.035, 4, 10).rotateX(Math.PI / 2), c, 0, 0.21); t.rotation.y = a; }
        const mant = shape(head, new THREE.BoxGeometry(0.36, 0.42, 0.04), '#a8322b', 0, -0.05, -0.23); mant.rotation.x = 0.28; // mantling
        shape(head, new THREE.BoxGeometry(0.37, 0.04, 0.045), GOLD, 0, -0.25, -0.29).rotation.x = 0.28;
        // the lion: body, mane, head, raised tail, drawn large so it reads from afar
        const lion = new THREE.Group(); lion.position.y = 0.24; lion.scale.setScalar(1.45); head.add(lion);
        shape(lion, new THREE.BoxGeometry(0.1, 0.09, 0.22), GOLD, 0, 0.05, -0.02);
        shape(lion, new THREE.SphereGeometry(0.075, 6, 5), '#d89a20', 0, 0.11, 0.1);
        shape(lion, new THREE.BoxGeometry(0.07, 0.07, 0.08), GOLD, 0, 0.12, 0.16);
        const tail = shape(lion, new THREE.BoxGeometry(0.025, 0.15, 0.025), GOLD, 0, 0.12, -0.13); tail.rotation.x = -0.5;
        for (const z of [-0.09, 0.07]) for (const x of [-0.035, 0.035]) shape(lion, new THREE.BoxGeometry(0.025, 0.06, 0.025), GOLD, x, 0, z);
        return true;
      }
      case 'nasal': // a cone helm with a nose guard
        face();
        shape(head, new THREE.ConeGeometry(0.235, 0.32, 8), metal, 0, 0.13);
        shape(head, new THREE.CylinderGeometry(0.235, 0.235, 0.05, 8), metal, 0, -0.02);
        shape(head, new THREE.BoxGeometry(0.045, 0.17, 0.035), metal, 0, -0.08, 0.215);
        if (s.plume) feather(s.plume, 0, 0.3, -0.05, -0.5);
        return true;
      case 'pot': // a thick round iron pot, cheek plates down to the beard
        face(-0.07);
        shape(head, new THREE.SphereGeometry(0.245, 8, 6, 0, Math.PI * 2, 0, Math.PI / 1.8), metal, 0, -0.01);
        for (const x of [-1, 1]) shape(head, new THREE.BoxGeometry(0.06, 0.17, 0.15), metal, x * 0.18, -0.12, 0.06);
        shape(head, new THREE.CylinderGeometry(0.25, 0.25, 0.035, 10), metal, 0, -0.01);
        if (L.beard) beardOf(L.beard);
        return true;
      case 'furhood': { // a leather hood, fur round the face
        face(-0.04);
        shape(head, new THREE.SphereGeometry(0.25, 8, 6, Math.PI / 2 + 0.75, Math.PI * 2 - 1.5, 0, Math.PI / 1.5), L.hatColor ?? '#6b4a2c', 0, 0.01, 0, true);
        shape(head, new THREE.TorusGeometry(0.17, 0.05, 5, 10), '#d8cfc0', 0, -0.03, 0.13);
        return true;
      }
      case 'arena': // a great helm barred across the face, a tall plume
        visor(metal);
        shape(head, new THREE.ConeGeometry(0.21, 0.12, 8), metal, 0, 0.24);
        for (const x of [-0.08, 0, 0.08]) shape(head, new THREE.BoxGeometry(0.025, 0.2, 0.03), DARK, x, -0.05, 0.225);
        feather(s.plume ?? '#c0302a', 0, 0.42, -0.04, -0.35);
        return true;
      case 'brim': // a wide-brimmed hat, a feather at its side
        face();
        shape(head, new THREE.CylinderGeometry(0.15, 0.18, 0.17, 8), L.hatColor ?? DARK, 0, 0.13);
        shape(head, new THREE.CylinderGeometry(0.34, 0.34, 0.03, 12), L.hatColor ?? DARK, 0, 0.05);
        if (L.feather) feather(L.feather, 0.15, 0.2, -0.06, -0.3, -0.9);
        return true;
      case 'beret': { // a broad slashed beret, a great white feather
        face();
        const cap = shape(head, new THREE.SphereGeometry(0.27, 10, 6), L.hatColor ?? '#b8202a', 0.04, 0.13);
        cap.scale.set(1, 0.32, 1); cap.rotation.z = 0.18;
        if (L.feather) { feather(L.feather, 0.2, 0.24, -0.04, -0.2, -1.0); feather(L.feather, 0.16, 0.28, -0.1, -0.5, -0.8); }
        return true;
      }
      case 'coif': { // 니코: a mail coif close round the face, a mail cape on the shoulders, a dark leather cap over it
        face(-0.05);
        const mail = s.metal ?? '#9aa0a8';
        shape(head, new THREE.SphereGeometry(0.235, 9, 6, Math.PI / 2 + 0.65, Math.PI * 2 - 1.3, 0, Math.PI / 1.45), mail, 0, 0.0, 0, true);
        shape(head, new THREE.TorusGeometry(0.155, 0.03, 4, 10), mail, 0, -0.05, 0.15);
        shape(head, new THREE.SphereGeometry(0.215, 8, 4, 0, Math.PI * 2, 0, Math.PI / 3.4), '#2e2620', 0, 0.07);
        for (let i = 0; i < 4; i++) shape(head, new THREE.BoxGeometry(0.03, 0.02, 0.012), '#6e747c', -0.06 + i * 0.04, -0.2, 0.17); // the rings show at the chin
        return true;
      }
      case 'cowl': { // 하겐: a deep monk's cowl up over the head, its point falling down the back; a short grey beard under it
        face(-0.05);
        const c = L.hatColor ?? '#6e6252';
        shape(head, new THREE.SphereGeometry(0.255, 9, 6, Math.PI / 2 + 0.6, Math.PI * 2 - 1.2, 0, Math.PI / 1.35), c, 0, 0.02, -0.01, true);
        shape(head, new THREE.TorusGeometry(0.17, 0.045, 5, 12, Math.PI * 1.25), c, 0, 0.0, 0.14).rotation.z = -Math.PI * 0.125 + Math.PI / 2 - Math.PI * 0.5;
        const tail = shape(head, new THREE.ConeGeometry(0.11, 0.34, 6), c, 0, 0.02, -0.26); tail.rotation.x = -2.2;
        if (L.beard) { const bd = shape(head, new THREE.ConeGeometry(0.12, 0.2, 6), L.beard, 0, -0.2, 0.2); bd.rotation.x = Math.PI - 0.35; }
        return true;
      }
      case 'leathercap': // a work cap of leather, a short brim, a brand on its front
        face();
        shape(head, new THREE.SphereGeometry(0.22, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2.3), L.hatColor ?? '#6b4a2c', 0, 0.03);
        shape(head, new THREE.BoxGeometry(0.22, 0.025, 0.1), L.hatColor ?? '#6b4a2c', 0, 0.04, 0.22);
        shape(head, new THREE.BoxGeometry(0.05, 0.04, 0.02), '#2a1a10', 0, 0.12, 0.2);
        return true;
    }
    if (s.helm !== 'bare') return false;
    // bare-headed: its own hair, maybe a beard, a band, a scar
    shape(head, new THREE.SphereGeometry(0.21, 8, 6), SKIN);
    const hair = L.hair ?? '#4a3020';
    shape(head, new THREE.SphereGeometry(0.22, 8, 5, 0, Math.PI * 2, 0, L.long ? Math.PI / 2.2 : Math.PI / 3), hair, 0, 0.02);
    if (L.long) { const back = shape(head, new THREE.BoxGeometry(0.3, 0.4, 0.1), hair, 0, -0.12, -0.15); back.rotation.x = 0.12; }
    if (L.beard !== null) beardOf(L.beard ?? hair);
    if (L.band) shape(head, new THREE.TorusGeometry(0.215, 0.025, 4, 12).rotateX(Math.PI / 2), L.band, 0, 0.06);
    if (L.scar) { const c = shape(head, new THREE.BoxGeometry(0.022, 0.13, 0.012), '#a04a3a', 0.08, 0.03, 0.205); c.rotation.z = 0.35; }
    return true;
  };
  if (!ownHead()) switch (s.helm) {

    case 'bandana':
    case 'tricorn': {
      shape(head, new THREE.SphereGeometry(.21, 8, 6), SKIN, 0, -.045);
      const cloth = '#b82720';
      shape(head, new THREE.SphereGeometry(.226, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), cloth, 0, .015);
      shape(head, new THREE.CylinderGeometry(.23, .232, .075, 9), cloth, 0, .02);
      if (s.helm === 'bandana') {
        shape(head, new THREE.IcosahedronGeometry(.07, 0), cloth, .13, .02, -.19);
        for (const dir of [-1, 1]) shape(head, new THREE.BoxGeometry(.065, .24, .04), cloth, .13 + dir * .05, -.07, -.24).rotation.z = dir * .45;
      } else {
        shape(head, new THREE.CylinderGeometry(.18, .24, .19, 9), '#25212a', 0, .155);
        for (let i = 0; i < 3; i++) {
          const brim = new THREE.Group();
          brim.rotation.y = i * Math.PI * 2 / 3;
          head.add(brim);
          shape(brim, new THREE.BoxGeometry(.58, .16, .045), '#25212a', 0, .126, -.17).rotation.x = -.28;
          shape(brim, new THREE.BoxGeometry(.59, .025, .05), '#e2b65a', 0, .2, -.193);
        }
      }
      break;
    }
    case 'kettle':
      shape(head, new THREE.SphereGeometry(0.2, 8, 6), SKIN, 0, -0.08);
      shape(head, new THREE.SphereGeometry(0.22, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), helm);
      shape(head, new THREE.CylinderGeometry(0.3, 0.3, 0.04, 10), trimGold ? GOLD : helm); // a gilt brim on a steel hat
      if (s.slashed && s.plume) { feather(s.plume, 0.12, 0.22, -0.04, -0.5, -0.4); feather(s.slashed, 0.06, 0.24, -0.08, -0.6, -0.2); } // 은고개: a spray of feathers at the side
      break;
    case 'great':
      visor(helm);
      shape(head, new THREE.ConeGeometry(0.21, 0.12, 8), trimGold ? GOLD : helm, 0, 0.24); // a gilt crown to a steel helm
      break;
    case 'crest': // great helm with a low ridge front to back, no feathers
      visor(helm);
      shape(head, new THREE.ConeGeometry(0.21, 0.12, 8), trimGold ? GOLD : helm, 0, 0.24);
      shape(head, new THREE.BoxGeometry(0.05, 0.12, 0.4), s.plume ?? '#c0302a', 0, 0.28);
      break;
    case 'crown':
      visor(s.metal ?? STEEL);
      shape(head, new THREE.CylinderGeometry(0.24, 0.22, 0.1, 8, 1, true), GOLD, 0, 0.2, 0, true);
      break;
    case 'fur': case 'horned': case 'bare':
      shape(head, new THREE.SphereGeometry(0.21, 8, 6), SKIN);
      beard();
      if (s.helm === 'bare') { shape(head, new THREE.SphereGeometry(0.22, 8, 5, 0, Math.PI * 2, 0, Math.PI / 3), '#d0582a', 0, 0.02); break; }
      shape(head, new THREE.SphereGeometry(0.23, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2.2), s.helm === 'fur' ? '#6b4a2c' : helm, 0, 0.03);
      if (trimGold && s.helm === 'horned') shape(head, new THREE.TorusGeometry(0.225, 0.03, 4, 12).rotateX(Math.PI / 2), GOLD, 0, 0.04); // a gold band
      if (s.helm === 'horned') for (const x of [-1, 1]) {
        const h = shape(head, new THREE.ConeGeometry(0.06, 0.26, 6), '#f1e6c8', x * 0.24, 0.14);
        h.rotation.z = -x * 0.8;
      }
      break;
    case 'hood': {
      shape(head, new THREE.ConeGeometry(0.27, 0.55, 8), s.cape ?? s.trim, 0, 0.08);
      const hole = shape(head, new THREE.SphereGeometry(0.13, 8, 6), DARK, 0, -0.02, 0.15);
      hole.scale.z = 0.5;
      if (s.veil && !L) {
        shape(head, new THREE.BoxGeometry(.18, .04, .035), SKIN, 0, .005, .203);
        shape(head, new THREE.BoxGeometry(.22, .11, .05), s.veil, 0, -.07, .205);
      }
      if (s.gold) shape(head, new THREE.CylinderGeometry(0.2, 0.25, 0.05, 8), GOLD, 0, -0.12);
      break;
    }
    case 'cap':
      shape(head, new THREE.SphereGeometry(0.21, 8, 6), SKIN);
      shape(head, new THREE.SphereGeometry(0.22, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2.4), s.cape ?? s.trim, 0, 0.03);
      break;
    case 'turban': { // 남방: a cloth wrapped round the head, its tail hanging behind; a veil from tier 2
      shape(head, new THREE.SphereGeometry(0.2, 8, 6), '#b07a4a', 0, -0.06); // sun-browned
      const cloth = s.veil ? s.body : '#ece0c4';
      for (let i = 0; i < 3; i++) shape(head, new THREE.TorusGeometry(0.19 - i * 0.03, 0.06, 5, 10).rotateX(Math.PI / 2), i === 1 ? s.trim : cloth, 0, 0.06 + i * 0.07);
      shape(head, new THREE.SphereGeometry(0.15, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), cloth, 0, 0.18);
      shape(head, new THREE.BoxGeometry(0.1, 0.34, 0.03), s.trim, 0, -0.06, -0.2).rotation.x = 0.25; // the tail
      if (s.veil) { const v = shape(head, new THREE.CylinderGeometry(0.21, 0.19, 0.14, 8, 1, true, -Math.PI / 2.2, Math.PI / 1.1), s.veil, 0, -0.1, 0, true); v.rotation.y = 0; }
      if (s.gold) shape(head, new THREE.SphereGeometry(0.05, 6, 4), GOLD, 0, 0.14, 0.19); // a gold clasp
      if (s.plume) { const f = shape(head, new THREE.ConeGeometry(0.05, 0.3, 5), s.plume, 0, 0.36, -0.04); f.rotation.x = -0.3; }
      break;
    }
    case 'sallet': { // 서방: a blackened sallet, its tail swept back over the neck, a slit to see by
      shape(head, new THREE.SphereGeometry(0.23, 8, 6, 0, Math.PI * 2, 0, Math.PI / 1.7), helm, 0, -0.02);
      const tail = shape(head, new THREE.ConeGeometry(0.2, 0.3, 8, 1, true, Math.PI * 0.6, Math.PI * 0.8), helm, 0, -0.05, -0.1, true);
      tail.rotation.x = -1.2;
      shape(head, new THREE.BoxGeometry(0.3, 0.035, 0.05), DARK, 0, -0.02, 0.21);
      shape(head, new THREE.BoxGeometry(0.26, 0.12, 0.06), helm, 0, -0.13, 0.17); // the bevor over the chin
      if (s.gold) shape(head, new THREE.BoxGeometry(0.04, 0.2, 0.3), GOLD, 0, 0.18, 0); // a gilt comb
      break;
    }
    case 'spire': { // 푸른늑대 칸: a tall pointed steppe helm on a fur brim, a long horsetail streaming from its point
      face(-0.05);
      shape(head, new THREE.TorusGeometry(0.22, 0.06, 5, 12).rotateX(Math.PI / 2), '#5a4632', 0, 0.02);
      shape(head, new THREE.ConeGeometry(0.21, 0.5, 8), helm, 0, 0.3);
      if (s.gold) for (let i = 0; i < 4; i++) shape(head, new THREE.BoxGeometry(0.03, 0.42, 0.02), GOLD, Math.sin(i * Math.PI / 2) * 0.12, 0.27, Math.cos(i * Math.PI / 2) * 0.12).rotation.set(Math.cos(i * Math.PI / 2) * 0.4, 0, -Math.sin(i * Math.PI / 2) * 0.4);
      shape(head, new THREE.SphereGeometry(0.04, 6, 4), GOLD, 0, 0.57);
      const tail = shape(head, new THREE.BoxGeometry(0.09, 0.62, 0.05), s.plume ?? '#2f5a8a', 0, 0.3, -0.2); tail.rotation.x = -0.45;
      for (const x of [-1, 1]) shape(head, new THREE.BoxGeometry(0.06, 0.16, 0.12), '#5a4632', x * 0.19, -0.1, 0.02); // fur ear flaps
      break;
    }
    case 'skull':
      shape(head, new THREE.SphereGeometry(0.22, 8, 6), BONE);
      for (const x of [-0.08, 0.08]) shape(head, new THREE.SphereGeometry(0.05, 6, 4), DARK, x, 0.02, 0.18);
      if (s.gold) shape(head, new THREE.CylinderGeometry(0.21, 0.23, 0.06, 8), GOLD, 0, 0.1); // a tier 3 circlet
      if (s.size > 1) for (const x of [-1, 1]) {
        const h = shape(head, new THREE.ConeGeometry(0.07, 0.34, 6), '#3a3438', x * 0.22, 0.18);
        h.rotation.z = -x * 0.6;
      }
      break;
  }

  if (L && !L.head && s.helm === 'kettle' && L.beard) beardOf(L.beard); // 오스윈: a grey beard under the kettle hat
  if (L?.cross && (s.helm === 'great' || s.helm === 'crest')) shape(head, new THREE.BoxGeometry(0.035, 0.17, 0.05), DARK, 0, 0.02, 0.215); // 헤드윅: the eye slit cut as a cross
  if (L?.feather && !L.head && s.helm === 'sallet') feather(L.feather, 0, 0.26, -0.08, -0.6); // 우르스: the silver pass's green feather
  if (s.house && s.helm !== 'crest') { // a lord's man wears the house's feather
    const f = shape(head, new THREE.ConeGeometry(0.06, 0.32, 5), s.house, 0, s.helm === 'kettle' ? 0.2 : 0.36, -0.05);
    f.rotation.x = -0.45;
  }
  // arms: a hand 0.2 in front of the shoulder, holding the weapon (right) or shield/bow (left)
  const handR = new THREE.Group(), handL = new THREE.Group();
  handR.position.set(0, -0.12, 0.2); handL.position.set(0, -0.12, 0.2);
  armR.add(handR); armL.add(handL);
  // Short, low-poly sleeves and forearms connect the original gauntlets to the shoulders.
  // They share each shoulder's pose so a swing no longer leaves a floating hand.
  for (const arm of [armR, armL]) {
    const shoulder = new THREE.Vector3(), elbow = new THREE.Vector3(0, -.13, .045), hand = new THREE.Vector3(0, -.12, .2);
    const segment = (a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, c: string) => {
      const delta = b.clone().sub(a), mid = a.clone().lerp(b, .5);
      const m = shape(arm, new THREE.CylinderGeometry(r2, r1, delta.length(), 6), c, mid.x, mid.y, mid.z);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    };
    segment(shoulder, elbow, .075, .059, s.body);
    shape(arm, new THREE.SphereGeometry(.06, 6, 4), s.body, elbow.x, elbow.y, elbow.z);
    segment(elbow, hand, .059, .046, s.trim);
  }
  shape(handR, new THREE.SphereGeometry(0.075, 6, 4), s.trim);
  shape(handL, new THREE.SphereGeometry(0.075, 6, 4), s.trim);
  const shaft = (to: THREE.Object3D, len: number) => shape(to, new THREE.CylinderGeometry(0.025, 0.025, len, 5), WOOD, 0, len / 2 - 0.3);
  const axe = (to: THREE.Object3D, big: boolean) => {
    const len = big ? 1.1 : 0.75, r = big ? 0.24 : 0.16;
    const w = new THREE.Group(); w.rotation.z = -0.3; to.add(w);
    shaft(w, len);
    const blade = shape(w, new THREE.CylinderGeometry(r, r, 0.04, 8, 1, false, 0, Math.PI), STEEL, 0.02, len - 0.42);
    blade.rotation.set(0, Math.PI / 2, Math.PI / 2);
  };
  const dagger = (to: THREE.Object3D) => { const d = shape(to, new THREE.BoxGeometry(0.05, 0.3, 0.02), STEEL, 0, 0.12, 0.05); d.rotation.x = 0.6; };
  const sword = (to: THREE.Object3D, len: number) => {
    const w = new THREE.Group(); w.rotation.z = -0.25; to.add(w);
    shape(w, new THREE.BoxGeometry(0.07, len, 0.025), STEEL, 0, len / 2 + 0.05);
    shape(w, new THREE.BoxGeometry(0.22, 0.04, 0.05), GOLD, 0, 0.06);
    shape(w, new THREE.CylinderGeometry(0.026, 0.03, 0.15, 6), '#3a2a1c', 0, -0.03); // the grip: seen when it hangs on the back
    shape(w, new THREE.SphereGeometry(0.038, 6, 4), GOLD, 0, -0.12);
  };
  // 철퇴: a steel haft with a flanged head, a gold-capped one from tier 3
  const mace = (to: THREE.Object3D) => {
    const w = new THREE.Group(); w.rotation.z = -0.3; to.add(w);
    shape(w, new THREE.CylinderGeometry(0.03, 0.03, 0.62, 6), '#5a5d66', 0, 0.21);
    shape(w, new THREE.CylinderGeometry(0.045, 0.045, 0.12, 6), WOOD, 0, -0.02); // the grip
    shape(w, new THREE.IcosahedronGeometry(0.1, 0), STEEL, 0, 0.55);
    for (let i = 0; i < 4; i++) { const fl = shape(w, new THREE.BoxGeometry(0.2, 0.15, 0.03), STEEL, 0, 0.55); fl.rotation.y = (i * Math.PI) / 4; }
    if (s.gold) shape(w, new THREE.ConeGeometry(0.04, 0.09, 6), GOLD, 0, 0.67);
  };
  // 곡도: a curved blade that widens toward its tip
  const scimitar = (to: THREE.Object3D) => {
    const w = new THREE.Group(); w.rotation.z = -0.25; to.add(w);
    for (let i = 0; i < 4; i++) { const seg = shape(w, new THREE.BoxGeometry(0.06 + i * 0.012, 0.17, 0.02), blade, -i * i * 0.012, 0.12 + i * 0.15); seg.rotation.z = i * 0.12; }
    shape(w, new THREE.BoxGeometry(0.16, 0.035, 0.05), s.gold ? GOLD : '#6a3a1a', 0, 0.04);
    shape(w, new THREE.CylinderGeometry(0.024, 0.028, 0.14, 6), '#3a2a1c', 0, -0.04); // the grip
    const pommel = shape(w, new THREE.BoxGeometry(0.05, 0.05, 0.04), s.gold ? GOLD : '#6a3a1a', 0.015, -0.12); pommel.rotation.z = 0.5;
  };
  // 산악 망치: a head far wider than any axe blade, thick from every side, so it never reads as the 양손도끼
  const maul = (to: THREE.Object3D) => {
    const beak = s.maul === 'beak', iron = beak ? '#5d626c' : '#9a9ea6', face = beak ? '#c9ced6' : '#d3d6da', y = 0.84;
    shape(to, new THREE.CylinderGeometry(0.034, 0.038, 1.2, 6), '#4a3020', 0, 0.3);
    for (const g of [-0.02, 0.1]) shape(to, new THREE.CylinderGeometry(0.045, 0.045, 0.05, 6), '#2a1a12', 0, g); // leather where the hands go
    shape(to, new THREE.BoxGeometry(0.2, 0.22, beak ? 0.26 : 0.38), iron, 0, y, beak ? 0.06 : 0);
    for (const d of beak ? [1] : [-1, 1]) { // the striking faces: flared plates, bright from use
      const z = beak ? 0.06 : 0, half = beak ? 0.13 : 0.19;
      shape(to, new THREE.BoxGeometry(0.27, 0.29, 0.085), iron, 0, y, z + d * (half + 0.03));
      shape(to, new THREE.BoxGeometry(0.23, 0.25, 0.03), face, 0, y, z + d * (half + 0.08));
    }
    if (beak) {
      shape(to, new THREE.ConeGeometry(0.1, 0.38, 4).rotateX(-Math.PI / 2), face, 0, y - 0.02, -0.24).rotation.x = 0.16; // hooked a little down
      shape(to, new THREE.ConeGeometry(0.05, 0.2, 4), face, 0, y + 0.2);
    }
    for (const g of beak ? [0.02] : [-0.08, 0.08]) shape(to, new THREE.BoxGeometry(0.225, 0.245, 0.045), GOLD, 0, y, g);
  };
  // 전투 망치: a long haft, a square iron head with a spike behind
  const warhammer = (to: THREE.Object3D) => {
    const w = new THREE.Group(); w.rotation.z = -0.3; to.add(w);
    shape(w, new THREE.CylinderGeometry(0.03, 0.03, 1.15, 6), '#3a2a1c', 0, 0.3);
    shape(w, new THREE.BoxGeometry(0.16, 0.16, 0.3), metal, 0, 0.85, 0.06);
    shape(w, new THREE.ConeGeometry(0.05, 0.2, 4).rotateX(-Math.PI / 2), metal, 0, 0.85, -0.18);
    if (s.gold) shape(w, new THREE.BoxGeometry(0.18, 0.04, 0.32), GOLD, 0, 0.85, 0.06);
  };
  // Grip at (0,0,0), bow limbs in the vertical forward plane, rearward tips.
  const bow = (to: THREE.Object3D, height: number) => {
    const points = [-1,-.75,-.5,-.25,0,.25,.5,.75,1].map(t => new THREE.Vector3(0,t*height,-.28*t*t));
    for (let i=1;i<points.length;i++) {
      const a=points[i-1], b=points[i], delta=b.clone().sub(a), mid=a.clone().lerp(b,.5);
      const m=shape(to,new THREE.CylinderGeometry(.023,.023,delta.length()+.012,6),s.look?.bowColor??(s.gold?'#5a3010':WOOD),mid.x,mid.y,mid.z);
      m.quaternion.setFromUnitVectors(ARM_AXIS,delta.normalize());
    }
    shape(to,new THREE.CylinderGeometry(.038,.038,.17,6),s.trim,0,0,0);
  };
  // 장수: weapons of their own, held the way their kind holds its own
  const ownWeapon = (): boolean => {
    switch (L?.blade) {
      case 'crossHilt': { // 헤드윅: a long blade, a wide cross guard, a round pommel
        if (s.weapon !== 'sword') return false;
        const w = new THREE.Group(); w.rotation.z = -0.25; handR.add(w);
        shape(w, new THREE.BoxGeometry(0.07, 0.68, 0.025), STEEL, 0, 0.39);
        shape(w, new THREE.BoxGeometry(0.3, 0.035, 0.045), metal, 0, 0.06);
        shape(w, new THREE.SphereGeometry(0.04, 6, 4), metal, 0, -0.06);
        return true;
      }
      case 'hammer': { // 군터: a short war hammer, a square head and a spike behind
        if (s.weapon !== 'mace') return false;
        const w = new THREE.Group(); w.rotation.z = -0.3; handR.add(w);
        shape(w, new THREE.CylinderGeometry(0.03, 0.03, 0.64, 6), '#3a2a1c', 0, 0.22);
        shape(w, new THREE.BoxGeometry(0.15, 0.14, 0.26), metal, 0, 0.55, 0.04);
        shape(w, new THREE.ConeGeometry(0.045, 0.16, 4).rotateX(-Math.PI / 2), metal, 0, 0.55, -0.16);
        return true;
      }
      case 'notched': case 'flamberge': case 'zwei': { // 브란·바르크, 울릭, 베른
        if (s.weapon !== 'greatsword' || !gripWeapon) return false;
        const g = gripWeapon, zwei = L.blade === 'zwei', len = zwei ? 1.15 : 0.95;
        if (L.blade === 'notched') {
          shape(g, new THREE.BoxGeometry(0.11, 0.95, 0.035), STEEL, 0, 0.62);
          for (const y of [0.45, 0.72, 0.95]) shape(g, new THREE.BoxGeometry(0.035, 0.045, 0.045), DARK, 0.05, y);
        } else if (L.blade === 'flamberge') {
          for (let i = 0; i < 8; i++) { const seg = shape(g, new THREE.BoxGeometry(0.08, 0.13, 0.03), STEEL, (i % 2 ? 1 : -1) * 0.018, 0.21 + i * 0.118); seg.rotation.z = (i % 2 ? 1 : -1) * 0.28; }
          shape(g, new THREE.ConeGeometry(0.04, 0.1, 4), STEEL, 0, 1.17);
        } else {
          shape(g, new THREE.BoxGeometry(0.075, len, 0.035), STEEL, 0, 0.16 + len / 2);
          for (const x of [-1, 1]) shape(g, new THREE.BoxGeometry(0.06, 0.03, 0.04), STEEL, x * 0.07, 0.38); // the parrying lugs
        }
        shape(g, new THREE.BoxGeometry(zwei ? 0.36 : 0.26, 0.045, 0.06), L.blade === 'flamberge' ? GOLD : metal, 0, 0.14);
        shape(g, new THREE.CylinderGeometry(0.033, 0.033, zwei ? 0.42 : 0.34, 6), '#3a2a1c', 0, zwei ? -0.08 : -0.04);
        shape(g, new THREE.SphereGeometry(0.048, 6, 4), L.blade === 'flamberge' ? GOLD : metal, 0, zwei ? -0.31 : -0.23);
        return true;
      }
    }
    return false;
  };
  if (!ownWeapon()) switch (s.weapon) {
    case 'spear': case 'pike': {
      const holder = lancePart ?? gripWeapon ?? handR;
      const len = s.weapon === 'pike' ? 2.0 : 1.4;
      shaft(holder, len);
      shape(holder, new THREE.ConeGeometry(0.06, 0.2, 4), s.gold ? GOLD : blade, 0, len - 0.2);
      break;
    }
    case 'halberd': {
      const holder = gripWeapon ?? handR;
      if (s.billhook) {
        shaft(holder, 1.85);
        const edge = new THREE.Shape(); edge.moveTo(-.045,0); edge.lineTo(-.055,.41); edge.quadraticCurveTo(.20,.50,.24,.28); edge.quadraticCurveTo(.13,.37,.09,.19); edge.lineTo(.16,.04); edge.closePath();
        shape(holder,new THREE.ExtrudeGeometry(edge,{depth:.035,bevelEnabled:false}),blade,0,1.25,-.018);
        shape(holder,new THREE.BoxGeometry(.08,.25,.075),blade,0,1.28); break;
      }
      if (s.poleaxe) { // a knight's poleaxe: shorter, a broad axe blade, a hammer at the back, a short spike and steel langets
        shaft(holder, 1.6);
        shape(holder, new THREE.ConeGeometry(.045, .18, 4), blade, 0, 1.4);
        shape(holder, new THREE.BoxGeometry(.05, .2, .07), blade, 0, 1.24);
        const ax = shape(holder, new THREE.BoxGeometry(.2, .26, .025), blade, .13, 1.22); ax.rotation.z = -.12;
        shape(holder, new THREE.BoxGeometry(.13, .08, .08), DARK, -.1, 1.24);
        shape(holder, new THREE.BoxGeometry(.035, .4, .035), blade, 0, 1.0);
        if (s.gold) shape(holder, new THREE.BoxGeometry(.07, .05, .07), GOLD, 0, 1.13);
        break;
      }
      shaft(holder,1.9);
      shape(holder,new THREE.ConeGeometry(.06,.30,4),blade,0,1.55);
      const h = shape(holder,new THREE.CylinderGeometry(.23,.23,.045,7,1,false,0,Math.PI),blade,.08,1.24);
      h.rotation.set(0,Math.PI/2,Math.PI/2);
      shape(holder,new THREE.ConeGeometry(.065,.24,4),blade,-.13,1.27).rotation.z=Math.PI/2;
      shape(holder,new THREE.BoxGeometry(.08,.22,.07),blade,0,1.28);
      break;
    }
    case 'axe': axe(handR, false); break;
    case 'bigaxe': {
      if (!gripWeapon) { axe(handR, true); break; }
      shaft(gripWeapon, 1.1);
      const edge = shape(gripWeapon, new THREE.CylinderGeometry(.24, .24, .04, 8, 1, false, 0, Math.PI), STEEL, .02, .68);
      edge.rotation.set(0, Math.PI / 2, Math.PI / 2);
      break;
    }
    case 'axes': if(!s.throwKind){axe(handR, false); axe(handL, false);} break;
    case 'dagger': dagger(handR); break;
    case 'quarterstaff': { // 하겐: a plain oak stick taller than he is, its two ends dark with the hands' grease; no iron anywhere
      const g = gripWeapon!, len = 1.85, mid = 0.42; // less of it behind the right hand: the butt ends by the hip, not in the back // the right hand a third of the way up, the left well above it
      shape(g, new THREE.CylinderGeometry(0.03, 0.032, len, 6), '#9a7a52', 0, mid);
      for (const y of [mid - len / 2 + 0.11, mid + len / 2 - 0.11]) shape(g, new THREE.CylinderGeometry(0.035, 0.035, 0.22, 6), '#4a3020', 0, y);
      for (const y of [0.02, 0.4]) shape(g, new THREE.CylinderGeometry(0.036, 0.036, 0.05, 6), '#c8b48a', 0, y); // cord wound where the hands go
      break;
    }
    case 'staff': // a crooked stick with a green light at its head
      shaft(handR, 1.3);
      shape(handR, new THREE.IcosahedronGeometry(0.09, 0), '#7cf0b0', 0, 1.02);
      break;
    case 'daggers': if (s.kit === 'shade') {
      for (const h of [handR, handL]) {
        const w = new THREE.Group(); h.add(w);
        { // 휜 쌍단검: long curved dark blades with a bright edge
          w.rotation.x = .75;
          for (let i = 0; i < 4; i++) { const z = i * i * .016, a = i * .14; shape(w, new THREE.BoxGeometry(.03, .15, .075 - i * .012), '#4a4658', 0, .13 + i * .135, z).rotation.x = a; shape(w, new THREE.BoxGeometry(.012, .15, .022), '#e6e2f2', 0, .13 + i * .135, z - .042 + i * .006).rotation.x = a; }
          shape(w, new THREE.BoxGeometry(.05, .035, .15), GOLD, 0, .05); shape(w, new THREE.CylinderGeometry(.026, .026, .14, 6), '#5a2350', 0, -.03); shape(w, new THREE.SphereGeometry(.035, 6, 4), GOLD, 0, -.11);
        }
      }
      break;
    } dagger(handR); dagger(handL); break;
    case 'sword': if (s.rapier) { // 결투검: the long thin blade with its cup, the dagger in the left
      const w = new THREE.Group(); w.rotation.z = -0.25; handR.add(w);
      shape(w, new THREE.BoxGeometry(0.035, 0.82, 0.02), '#dfe4ea', 0, 0.48);
      shape(w, new THREE.SphereGeometry(0.075, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), GOLD, 0, 0.06);
      shape(w, new THREE.BoxGeometry(0.2, 0.025, 0.03), GOLD, 0, 0.05);
      shape(w, new THREE.CylinderGeometry(0.022, 0.026, 0.13, 6), '#3a2a1c', 0, -0.02);
      dagger(handL);
    } else sword(handR, 0.6); break;
    case 'club':
      shape(handR, new THREE.CylinderGeometry(.085, .032, .69, 6), WOOD, 0, .22);
      shape(handR, new THREE.CylinderGeometry(.087, .081, .05, 6), DARK, 0, .51);
      break;
    case 'anchor': {
      const iron = '#535868', g = gripWeapon!;
      shape(g, new THREE.CylinderGeometry(.045, .04, 1.16, 7), iron, 0, .3);
      shape(g, new THREE.TorusGeometry(.085, .024, 5, 10), iron, 0, -.34);
      shape(g, new THREE.BoxGeometry(.48, .075, .08), WOOD, 0, -.15);
      shape(g, new THREE.TorusGeometry(.34, .048, 6, 12, Math.PI), iron, 0, .54);
      for (const dir of [-1, 1]) shape(g, new THREE.ConeGeometry(.113, .21, 4), iron, dir * .32, .51).rotation.z = Math.PI + dir * .28;
      break;
    }
    case 'mace': mace(handR); break;
    case 'scimitar': scimitar(handR); break;
    case 'scimitars': scimitar(handR); scimitar(handL); break;
    case 'warhammer': {
      if (s.maul) { maul(gripWeapon ?? handR); break; }
      if (!gripWeapon) { warhammer(handR); break; }
      shape(gripWeapon, new THREE.CylinderGeometry(.033, .033, 1.15, 6), '#3a2a1c', 0, .30);
      shape(gripWeapon, new THREE.BoxGeometry(.17, .17, .31), metal, 0, .85, .06);
      shape(gripWeapon, new THREE.ConeGeometry(.05, .20, 4).rotateX(-Math.PI / 2), metal, 0, .85, -.18);
      if (s.gold) shape(gripWeapon, new THREE.BoxGeometry(.18, .045, .32), GOLD, 0, .85, .06);
      break;
    }
    case 'drum': { // 전고: a war drum slung at the belly, a stick in the hand
      const d = shape(body, new THREE.CylinderGeometry(0.2, 0.2, 0.24, 10), '#8a5a32', 0, 0.45, 0.32); d.rotation.x = Math.PI / 2;
      shape(body, new THREE.CylinderGeometry(0.19, 0.19, 0.25, 10, 1, true), s.trim, 0, 0.45, 0.32, true).rotation.x = Math.PI / 2;
      shape(body, new THREE.CircleGeometry(0.18, 10), '#ecdcb8', 0, 0.45, 0.445);
      shaft(handR, 0.5); shape(handR, new THREE.SphereGeometry(0.05, 6, 4), '#ecdcb8', 0, 0.2);
      break;
    }
    case 'banner': { // 군기: a tall pole, the kingdom's grey flag with its red bar
      shaft(handR, 2.0);
      const flag = shape(handR, new THREE.PlaneGeometry(0.5, 0.36), s.whiteCross?'#a33f37':s.lion?'#a8322b':s.wolf?'#2f5a8a':'#55575e', s.whiteCross||s.lion||s.wolf?0:0.26, 1.48, s.whiteCross||s.lion||s.wolf ? .25 : 0, true);
      flag.rotation.y = Math.PI / 2;
      if(s.whiteCross) {
        shape(handR,new THREE.PlaneGeometry(.09,.28),'#eee7d6',.002,1.48,.25,true).rotation.y=Math.PI/2;
        shape(handR,new THREE.PlaneGeometry(.32,.08),'#eee7d6',.003,1.48,.25,true).rotation.y=Math.PI/2;
      }
      if(s.lion) { // the gold lion rampant: a body, a raised head and a paw
        shape(handR,new THREE.PlaneGeometry(.1,.2),GOLD,.002,1.46,.25,true).rotation.y=Math.PI/2;
        shape(handR,new THREE.PlaneGeometry(.09,.08),GOLD,.003,1.58,.29,true).rotation.y=Math.PI/2;
        shape(handR,new THREE.PlaneGeometry(.04,.12),GOLD,.003,1.52,.33,true).rotation.y=Math.PI/2;
      }
      if(s.wolf) { // the silver wolf's head: a muzzle, two ears
        shape(handR,new THREE.PlaneGeometry(.16,.12),'#dfe4ea',.002,1.47,.25,true).rotation.y=Math.PI/2;
        shape(handR,new THREE.PlaneGeometry(.06,.06),'#dfe4ea',.003,1.45,.35,true).rotation.y=Math.PI/2;
        for(const e of [-1,1]) shape(handR,new THREE.PlaneGeometry(.04,.07),'#dfe4ea',.003,1.56,.25+e*.05,true).rotation.y=Math.PI/2;
      }
      if(!s.whiteCross&&!s.lion&&!s.wolf) shape(handR, new THREE.PlaneGeometry(0.1, 0.36), s.cape ?? '#7a1e1a', 0.001, 1.48, 0.26, true).rotation.y = Math.PI / 2;
      shape(handR, new THREE.ConeGeometry(0.04, 0.14, 4), GOLD, 0, 1.74);
      break;
    }
    case 'greatsword': {
      if (!gripWeapon) { sword(handR, .95); break; }
      shape(gripWeapon, new THREE.BoxGeometry(.075, .95, .035), STEEL, 0, .62);
      shape(gripWeapon, new THREE.BoxGeometry(.26, .045, .06), GOLD, 0, .14);
      shape(gripWeapon, new THREE.CylinderGeometry(.033,.033,.34,6), '#3a2a1c', 0, -.04);
      shape(gripWeapon, new THREE.SphereGeometry(.048,6,4), GOLD, 0, -.23);
      break;
    }
    case 'bow': {
      if (!s.horseMelee) { bow(bowPart!, .50); break; }
      // 궁기병: the bow in hand, its own blade slung on the back (drawn and sheathed as the swordbow's is)
      bow(swapXbow!, .46);
      if (s.horseMelee === 'axe') axe(swapSword!, false);
      else if (s.horseMelee === 'scimitar') scimitar(swapSword!);
      else sword(swapSword!, .5);
      if (s.horseMelee !== 'axe') {
        const sheath = new THREE.Group();
        sheath.position.set(.2, .85, -.29); sheath.rotation.z = Math.PI - .43;
        shape(sheath, new THREE.BoxGeometry(.11, .5, .06), s.trim, 0, .29, 0);
        shape(sheath, new THREE.BoxGeometry(.12, .035, .07), s.gold ? GOLD : DARK, 0, .065, 0);
        body.add(sheath);
      }
      break;
    }
    case 'swordbow': {
      // Independent weapons, with a back scabbard that remains in place when the blade is drawn.
      const bowPart = swapXbow!, swordPart = swapSword!;
      bow(bowPart, .46);
      shape(swordPart, new THREE.BoxGeometry(.07, .45, .025), STEEL, 0, .275, 0);
      shape(swordPart, new THREE.BoxGeometry(.19, .036, .055), GOLD, 0, .055, 0);
      shape(swordPart, new THREE.CylinderGeometry(.028, .028, .12, 6), WOOD, 0, -.025, 0);
      shape(swordPart, new THREE.SphereGeometry(.039, 6, 4), GOLD, 0, -.09, 0);
      const sheath = new THREE.Group();
      sheath.position.set(.2, .85, -.29); // against the back, not a hand's breadth behind it
      sheath.rotation.z = Math.PI - .43;
      shape(sheath, new THREE.BoxGeometry(.105, .47, .058), '#493422', 0, .28, 0);
      shape(sheath, new THREE.BoxGeometry(.115, .035, .068), GOLD, 0, .065, 0);
      shape(sheath, new THREE.BoxGeometry(.10, .035, .068), GOLD, 0, .5, 0);
      body.add(sheath);
      break;
    }
    case 'javelins': { // one in hand, a bundle on the back
      if(s.throwKind) break;
      shaft(throwPart!, 1.0);
      shape(throwPart!, new THREE.ConeGeometry(0.05, 0.16, 4), STEEL, 0, 0.62);
      for (const x of [-0.08, 0, 0.08]) {
        const j = shape(body, new THREE.CylinderGeometry(0.02, 0.02, 0.9, 4), WOOD, x, 0.75, -0.3);
        j.rotation.z = 0.25 + x;
      }
      break;
    }
    case 'longbow': bow(bowPart!, .70); break;
    case 'crossbow': {
      const holder = swapXbow ?? crossbowPart!;
      shape(holder, new THREE.BoxGeometry(0.08, 0.06, 0.55), WOOD, -0.3, 0.05, 0.18);
      shape(holder, new THREE.BoxGeometry(0.55, 0.04, 0.05), s.gold ? GOLD : DARK, -0.3, 0.06, 0.4);
      break;
    }
  }
  // 장수: trimmings on a weapon of its kind
  if (L?.blade === 'ribbons' || L?.blade === 'wings' || L?.blade === 'harpoon') {
    const holder = gripWeapon ?? handR, len = s.weapon === 'pike' ? 2.0 : 1.4, tip = len - 0.2;
    if (L.blade === 'ribbons') for (const x of [-1, 1]) { const r = shape(holder, new THREE.PlaneGeometry(0.045, 0.28), s.trim, x * 0.035, tip - 0.22, 0, true); r.rotation.z = x * 0.25; }
    if (L.blade === 'wings') shape(holder, new THREE.BoxGeometry(0.26, 0.035, 0.035), blade, 0, tip - 0.14);
    if (L.blade === 'harpoon') for (const x of [-1, 1]) { const b = shape(holder, new THREE.ConeGeometry(0.025, 0.12, 4), blade, x * 0.045, tip - 0.08); b.rotation.z = x * (Math.PI - 0.55); }
  }
  if (s.xbow === 'repeat' && crossbowPart) { // 연노: the bolt box standing on the stock, and the lever that works it
    shape(crossbowPart, new THREE.BoxGeometry(0.09, 0.2, 0.2), '#5a3a1c', -0.3, 0.19, 0.24);
    shape(crossbowPart, new THREE.BoxGeometry(0.1, 0.03, 0.21), s.gold ? GOLD : STEEL, -0.3, 0.29, 0.24);
    const lever = shape(crossbowPart, new THREE.BoxGeometry(0.025, 0.025, 0.36), STEEL, -0.3, 0.2, 0.02); lever.rotation.x = -0.5;
  }
  if ((L?.blade === 'heavy' || s.xbow === 'heavy') && crossbowPart) { // 오도, 중석궁병: a heavier stock and a crank behind
    shape(crossbowPart, new THREE.BoxGeometry(0.1, 0.08, 0.62), WOOD, -0.3, 0.04, 0.2);
    shape(crossbowPart, new THREE.BoxGeometry(0.68, 0.05, 0.06), DARK, -0.3, 0.06, 0.44);
    const crank = shape(crossbowPart, new THREE.CylinderGeometry(0.035, 0.035, 0.16, 6), STEEL, -0.3, 0.04, -0.1); crank.rotation.z = Math.PI / 2;
  }
  // 피오르 가문: a lord's man looks it: a fur mantle on the shoulders, a tabard with the house's bar, the house's cross on the shield
  if (s.house) {
    shape(body, new THREE.TorusGeometry(0.27, 0.075, 5, 12).rotateX(Math.PI / 2), '#6b5a48', 0, 0.78); // fur mantle
    shape(body, new THREE.BoxGeometry(0.3, 0.5, 0.04), s.cape ?? s.trim, 0, 0.42, 0.27); // tabard
    shape(body, new THREE.BoxGeometry(0.07, 0.5, 0.045), s.house, 0, 0.42, 0.28); // its silver bar
    shape(body, new THREE.BoxGeometry(0.3, 0.035, 0.045), s.gold ? GOLD : s.house, 0, 0.18, 0.28); // a hem
  }
  if (s.throwKind && swapXbow && swapSword) {
    if(s.throwKind==='axe'){axe(swapXbow,false);axe(swapSword,false);}
    else if(s.throwKind==='stone'){
      // A leather cradle and stone pouch, separate from the short melee blade.
      shape(swapXbow,new THREE.TorusGeometry(.12,.014,5,10),WOOD,0,.14);
      shape(swapXbow,new THREE.IcosahedronGeometry(.065,0),'#a5a19a',0,.14,0);
      sword(swapSword,.42);
    }else{
      shaft(swapXbow,1.0);shape(swapXbow,new THREE.ConeGeometry(.05,.16,4),STEEL,0,.62);
      if (s.harpoon) for (const dir of [-1, 1])
        shape(swapXbow, new THREE.ConeGeometry(.034, .14, 4), STEEL, dir * .047, .555).rotation.z = Math.PI + dir * .58;
      if(s.hipBlade||s.sash)scimitar(swapSword);else sword(swapSword,.54);
    }
    const sheath=new THREE.Group();sheath.position.set(-.15,.69,-.33);sheath.rotation.z=Math.PI+.55;
    shape(sheath,new THREE.BoxGeometry(.12,.5,.07),s.trim,0,.28);body.add(sheath);
  }
  if (s.hipBlade && !s.throwKind) { // the curved blade, sheathed at the right hip, its gold hilt forward
    const w = new THREE.Group(); w.position.set(0.2, 0.34, 0.26); w.rotation.set(0, 0, -1.95); body.add(w);
    for (let i = 0; i < 3; i++) shape(w, new THREE.BoxGeometry(0.075 + i * 0.01, 0.15, 0.045), i === 2 ? GOLD : s.trim, i * i * 0.018, -0.1 - i * 0.13).rotation.z = i * 0.16; // the scabbard, a gold chape
    shape(w, new THREE.BoxGeometry(0.16, 0.035, 0.06), GOLD, 0, 0.0); // the guard
    shape(w, new THREE.CylinderGeometry(0.025, 0.025, 0.12, 6), '#3a2210', 0, 0.07); // the grip
    shape(w, new THREE.SphereGeometry(0.035, 6, 4), GOLD, 0, 0.14);
  }
  if (s.crescent) { // the house's gold crescent on the chest
    const c = shape(body, new THREE.TorusGeometry(0.1, 0.025, 4, 10, Math.PI * 1.3), GOLD, 0, 0.56, 0.3);
    c.rotation.z = -Math.PI * 0.15 - Math.PI / 2;
  }
  if (s.hipSword && swapSword) { // 니코: a short arming sword, and its scabbard at the left hip
    sword(swapSword, 0.4);
    const sc = new THREE.Group(); sc.position.set(-0.25, 0.5, 0.1); sc.rotation.set(0.35, 0, Math.PI - 0.35); body.add(sc);
    shape(sc, new THREE.BoxGeometry(0.09, 0.38, 0.05), '#3a2a1c', 0, 0.24); shape(sc, new THREE.BoxGeometry(0.1, 0.05, 0.06), s.metal ?? STEEL, 0, 0.55);
  }
  if (s.backSword && swapSword) { // separate grip-centred greatsword, carried on the back or in the hands
    shape(swapSword, new THREE.BoxGeometry(0.08, 0.95, 0.035), s.metal ?? STEEL, 0, .60);
    shape(swapSword, new THREE.BoxGeometry(0.28, 0.045, 0.06), s.gold ? GOLD : DARK, 0, .13);
    shape(swapSword, new THREE.CylinderGeometry(.033, .033, .34, 6), '#3a2a1c', 0, -.04);
    shape(swapSword, new THREE.SphereGeometry(.045, 6, 4), s.gold ? GOLD : DARK, 0, -.23);
  }
  if (s.sash) { // 남방: a wide cloth sash, its ends hanging at the side
    shape(body, new THREE.CylinderGeometry(0.3, 0.31, 0.09, 8), s.sash, 0, 0.36);
    shape(body, new THREE.BoxGeometry(0.08, 0.26, 0.03), s.sash, 0.2, 0.24, 0.2).rotation.z = 0.2;
  }
  if (s.whiteCross) {
    shape(body,new THREE.BoxGeometry(.36,.51,.045),'#9d3d35',0,.42,.28);
    shape(body,new THREE.BoxGeometry(.08,.28,.05),'#eee7d6',0,.45,.31);
    shape(body,new THREE.BoxGeometry(.25,.08,.05),'#eee7d6',0,.46,.31);
  }
  if (s.lion) { // 황금사자: a red surcoat with the gold lion on the chest
    shape(body,new THREE.BoxGeometry(.36,.51,.045),'#a8322b',0,.42,.28);
    shape(body,new THREE.BoxGeometry(.1,.18,.05),GOLD,0,.46,.31);
    shape(body,new THREE.BoxGeometry(.09,.08,.05),GOLD,.03,.58,.31);
  }
  if (s.wolf) { // 푸른늑대: the blue coat's crossed front, a silver wolf's head
    shape(body,new THREE.BoxGeometry(.36,.51,.045),s.body,0,.42,.28);
    shape(body,new THREE.BoxGeometry(.05,.4,.05),s.trim,.06,.44,.305).rotation.z=-.35;
    shape(body,new THREE.BoxGeometry(.12,.09,.05),'#dfe4ea',-.07,.56,.31);
    for(const e of [-1,1]) shape(body,new THREE.BoxGeometry(.03,.05,.05),'#dfe4ea',-.07+e*.04,.62,.31);
    shape(body,new THREE.BoxGeometry(.38,.06,.05),'#5a4630',0,.24,.3); // the belt
  }
  if (s.hawk) { // 흰매 부족: a pale coat, the white hawk's wings spread on the chest
    shape(body,new THREE.BoxGeometry(.36,.51,.045),s.body,0,.42,.28);
    for(const e of [-1,1]) shape(body,new THREE.BoxGeometry(.14,.05,.05),'#ffffff',e*.08,.55,.31).rotation.z=e*.3;
    shape(body,new THREE.BoxGeometry(.05,.12,.05),'#ffffff',0,.5,.31);
    shape(body,new THREE.BoxGeometry(.38,.06,.05),s.trim,0,.24,.3);
  }
  if (s.lasso) { // 올가미: a coil of rope at the left hand
    const c = shape(handL, new THREE.TorusGeometry(.13,.025,4,12), '#b89a64', 0, 0, .06);
    c.rotation.y = Math.PI / 2;
  }
  if (s.ashen) { // 잿빛 장원 가문: halved grey and blue, a silver tower
    shape(body,new THREE.BoxGeometry(.18,.51,.045),'#8d9196',-.09,.42,.28);
    shape(body,new THREE.BoxGeometry(.18,.51,.045),'#2d4466',.09,.42,.28);
    shape(body,new THREE.BoxGeometry(.1,.16,.05),'#d8dce2',0,.47,.31);
  }
  if (s.isle === 'crow') {
    // An iron mask under the hood, ragged feather mantle and a compact offhand crossbow.
    shape(head,new THREE.BoxGeometry(.246,.185,.08),'#8d9898',0,-.04,.194);
    shape(head,new THREE.BoxGeometry(.198,.035,.025),'#131b1c',0,.004,.24);
    shape(head,new THREE.ConeGeometry(.068,.24,5),'#535b63',0,-.095,.255).rotation.x = 3.7;
    for (const dir of [-1,1]) for (let i=0;i<5;i++) {
      const feather = shape(body,new THREE.OctahedronGeometry(.1),i%2 ? '#19212c' : '#34414b',dir*(.24+i*.044),.78-i*.025,-.08);
      feather.scale.set(.85,2.1,.86);
      feather.rotation.z = -dir*(.32+i*.16);
    }
    shape(handL,new THREE.BoxGeometry(.07,.075,.57),WOOD,0,.02,.16);
    shape(handL,new THREE.BoxGeometry(.54,.04,.065),'#69747c',0,.04,.35);
    shape(handL,new THREE.BoxGeometry(.03,.035,.5),GOLD,0,.075,.26);
  }
  if (s.isle === 'sail') {
    // Gold-edged coat, eye patch and hooked left hand.
    shape(head,new THREE.BoxGeometry(.36,.026,.04),DARK,0,-.032,.155).rotation.z = -.22;
    shape(head,new THREE.CylinderGeometry(.065,.06,.05,7).rotateX(Math.PI/2),DARK,.078,-.05,.18);
    shape(head,new THREE.SphereGeometry(.17,8,5),'#42271d',0,-.165,.066).scale.y=.6;
    for (const dir of [-1,1]) {
      shape(body,new THREE.BoxGeometry(.05,.46,.035),GOLD,dir*.093,.57,.267);
      shape(body,new THREE.CylinderGeometry(.154,.155,.09,8),GOLD,dir*.3,.76,0);
    }
    shape(handL,new THREE.CylinderGeometry(.083,.071,.15,7),GOLD,0,.06,0);
    shape(handL,new THREE.TorusGeometry(.135,.034,6,16,Math.PI*1.6),STEEL,0,.257,0).rotation.z = -Math.PI/2;
    shape(handL,new THREE.ConeGeometry(.034,.118,6),STEEL,-.11,.16,0).rotation.z = 3.85;
  }
  if (s.crownMark) { // a low-relief three-point brass crown on charcoal cloth
    const brass='#b99b61';
    shape(body,new THREE.BoxGeometry(.34,.49,.04),'#28262b',0,.42,.28);
    shape(body,new THREE.BoxGeometry(.23,.035,.05),brass,0,.48,.31);
    for (const x of [-.084,0,.084]) {
      shape(body,new THREE.BoxGeometry(.035,x===0?.13:.09,.05),brass,x,.53,.31);
      shape(body,new THREE.ConeGeometry(.027,.045,4),brass,x,x===0?.61:.59,.31);
    }
  }
  if (s.tabard) { // 서방: the kingdom's surcoat, one red bar down it
    shape(body, new THREE.BoxGeometry(0.34, 0.55, 0.04), '#2a2b30', 0, 0.42, 0.27);
    shape(body, new THREE.BoxGeometry(0.08, 0.55, 0.045), s.tabard, 0, 0.42, 0.28);
    if (s.gold) shape(body, new THREE.BoxGeometry(0.2, 0.06, 0.05), '#a88a3a', 0, 0.58, 0.29); // dark gold chevron
  }
  if (s.plate) for (const x of [-1, 1]) { // plate on the shoulders
    const p = shape(body, new THREE.SphereGeometry(0.15, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), s.metal ?? STEEL, x * 0.28, 0.72);
    p.scale.set(1.1, 0.7, 1.1);
  }
  if (armShield) { // 해안 방패 석궁병: both hands are on the crossbow, so a small buckler is strapped to the outside of the left forearm (drawn on that segment: +Y runs down to the hand)
    const face = new THREE.Vector3(-0.85, 0.5, 0).normalize(), up = new THREE.Vector3(0, 1, 0);
    for (const [geo, c, d] of [[new THREE.CylinderGeometry(0.17, 0.17, 0.04, 12), s.cape ?? s.trim, 0], [new THREE.CylinderGeometry(0.185, 0.185, 0.025, 12), s.gold ? GOLD : STEEL, -0.012], [new THREE.SphereGeometry(0.055, 6, 4), s.metal ?? STEEL, 0.02]] as const) {
      const m = shape(armShield, geo, c, -0.04 + face.x * (0.1 + d), GRIP_SEGMENT * 0.12 + face.y * (0.1 + d), face.z * (0.1 + d)); m.quaternion.setFromUnitVectors(up, face);
    }
  } else if (s.shield === 'buckler' && s.hipSword) { // 니코: a small round steel buckler strapped to the left forearm, facing out, a boss in the middle
    const face = new THREE.Vector3(-0.55, 0.1, 0.83).normalize(), up = new THREE.Vector3(0, 1, 0);
    for (const [geo, c, d] of [[new THREE.CylinderGeometry(0.17, 0.17, 0.035, 12), s.metal ?? STEEL, 0], [new THREE.CylinderGeometry(0.175, 0.175, 0.02, 12), s.trim, -0.012], [new THREE.SphereGeometry(0.055, 6, 4), GOLD, 0.02]] as const) {
      const m = shape(armL, geo, c, -0.055 + face.x * d, -0.11 + face.y * d, 0.29 + face.z * d); m.quaternion.setFromUnitVectors(up, face); // held by its centre grip: the fist behind the boss, never through the board
    }
  } else if (s.shield === 'buckler') { // 남방: a small round shield of hide on wood, a bright boss
    const sh = shape(handL, new THREE.CylinderGeometry(0.17, 0.17, 0.04, 10), '#8a5a32', 0, 0, 0.1);
    sh.rotation.x = Math.PI / 2;
    shape(handL, new THREE.TorusGeometry(0.17, 0.02, 4, 12), s.trim, 0, 0, 0.1);
    shape(handL, new THREE.SphereGeometry(0.05, 6, 4), s.gold ? GOLD : '#c8a060', 0, 0, 0.13);
    handL.rotation.y = -0.35;
  } else if (s.shield === 'rect') { // 서방: a big oblong shield of black iron, rimmed, the red bar and a gold boss on it
    shape(handL, new THREE.BoxGeometry(0.46, 0.66, 0.06), '#2a2b30', 0, 0.06, 0.1);
    shape(handL, new THREE.BoxGeometry(0.5, 0.04, 0.07), s.metal ?? STEEL, 0, 0.39, 0.1);
    shape(handL, new THREE.BoxGeometry(0.5, 0.04, 0.07), s.metal ?? STEEL, 0, -0.27, 0.1);
    if (!s.look?.face) { // a hero's shield shows its own face instead
      shape(handL, new THREE.BoxGeometry(0.08, 0.62, 0.02), s.tabard ?? '#7a1e1a', 0, 0.06, 0.135);
      shape(handL, new THREE.SphereGeometry(0.06, 6, 4), s.gold ? GOLD : '#7a6a4a', 0, 0.06, 0.15);
    }
    handL.rotation.y = -0.35;
  } else if (s.shield && s.pavise) { // 방패 석궁병: the pavise rides on the back, taller than its bearer's shoulders, painted with a band
    // slung flat on the back, close against it (no cloak under it), held by two straps over the shoulders
    const back = new THREE.Group(); if (s.plant) pavisePart = back; else { back.position.set(0, 0.66, -0.37); back.rotation.x = -0.06; body.add(back); }
    shape(back, new THREE.BoxGeometry(0.56, 1.05, 0.09), s.trim, 0, 0, 0);
    shape(back, new THREE.BoxGeometry(0.16, 1.05, 0.095), s.cape ?? s.body, 0, 0, -0.002); // its painted band
    shape(back, new THREE.BoxGeometry(0.58, 0.06, 0.11), s.gold ? GOLD : STEEL, 0, 0.51, 0); // the iron rim along the top
    shape(back, new THREE.BoxGeometry(0.58, 0.06, 0.11), s.gold ? GOLD : STEEL, 0, -0.51, 0);
    for (const x of [-0.15, 0.15]) { // the straps, over each shoulder and down the chest
      shape(body, new THREE.BoxGeometry(0.06, 0.03, 0.62), '#4a3424', x, 0.84, -0.04);
      shape(body, new THREE.BoxGeometry(0.06, 0.3, 0.03), '#4a3424', x, 0.68, 0.275);
    }
  } else if (s.shield) {
    const G = s.greatShield ? 1.3 : 1; // 거목 방패: the tower shield made half as big again
    const sh = s.shield === 'round' || s.shield === 'spiked' ? shape(handL, new THREE.CylinderGeometry(0.3, 0.3, 0.05, 10), s.trim, 0, 0, 0.1)
      : shape(handL, new THREE.BoxGeometry(s.shield === 'tower' ? 0.44 * G : 0.34, s.shield === 'tower' ? 0.72 * G : 0.48, s.greatShield ? 0.09 : 0.05), s.greatShield ? '#6b5434' : s.trim, 0, s.shield === 'tower' ? 0.08 * G : 0, 0.1);
    if (s.shield === 'round' || s.shield === 'spiked') sh.rotation.x = Math.PI / 2;
    if (s.greatShield) for (const x of [-0.1, 0.1]) shape(handL, new THREE.BoxGeometry(0.025, 0.72 * G, 0.02), '#4a3a24', x, 0.08 * G, 0.15); // the planks of the old tree
    handL.rotation.y = -0.35;
    const boss = s.shield === 'spiked' ? new THREE.ConeGeometry(0.08, 0.2, 6).rotateX(Math.PI / 2) : new THREE.SphereGeometry(0.07, 6, 4);
    if (!s.look?.face) shape(handL, boss, s.gold ? GOLD : STEEL, 0, 0, s.shield === 'spiked' ? 0.2 : 0.14);
    if (s.lion && !s.look?.face) { // the gold lion on the red shield
      const y = s.shield === 'tower' ? 0.08 : 0;
      shape(handL, new THREE.BoxGeometry(0.1, 0.18, 0.02), GOLD, 0, y + 0.02, 0.135);
      shape(handL, new THREE.BoxGeometry(0.08, 0.07, 0.02), GOLD, 0.03, y + 0.13, 0.135);
    }
    if (s.house) { // the house's cross, quartering the shield's face
      const round = s.shield === 'round', h = round ? 0.56 : s.shield === 'tower' ? 0.68 : 0.44, w = round ? 0.56 : s.shield === 'tower' ? 0.4 : 0.3, y = s.shield === 'tower' ? 0.08 : 0;
      shape(handL, new THREE.BoxGeometry(0.07, h, 0.02), s.house, 0, y, 0.13);
      shape(handL, new THREE.BoxGeometry(w, 0.07, 0.02), s.house, 0, y + (round ? 0 : h * 0.12), 0.13);
    }
    if (s.gold) {
      if (s.shield === 'tower' || s.shield === 'kite')
        shape(handL, new THREE.BoxGeometry(s.shield === 'tower' ? 0.46 * G : 0.36, 0.05, s.greatShield ? 0.1 : 0.06), GOLD, 0, s.shield === 'tower' ? 0.42 * G + 0.04 * (G - 1) : 0.24, 0.1);
      else shape(handL, new THREE.TorusGeometry(0.3, 0.03, 4, 12), GOLD, 0, 0, 0.1);
    }
  }

  // 장수: the face of its shield, and what it carries about it
  if (L?.face && s.shield) {
    const f = L.face, round = s.shield === 'round' || s.shield === 'spiked', rect = s.shield === 'rect';
    if (round) shape(handL, new THREE.CylinderGeometry(0.27, 0.27, 0.012, 12), f.color, 0, 0, 0.128).rotation.x = Math.PI / 2;
    else shape(handL, new THREE.BoxGeometry(rect ? 0.42 : s.shield === 'tower' ? 0.4 : 0.3, rect ? 0.6 : s.shield === 'tower' ? 0.66 : 0.44, 0.012), f.color, 0, rect ? 0.06 : s.shield === 'tower' ? 0.08 : 0, rect ? 0.137 : 0.128);
    const z = rect ? 0.146 : 0.137;
    switch (f.mark) {
      case 'lighthouse': // a white tower, its lamp lit
        shape(handL, new THREE.BoxGeometry(0.06, 0.2, 0.012), '#f2f0ea', 0, -0.06, z);
        shape(handL, new THREE.BoxGeometry(0.09, 0.05, 0.012), '#f2d36a', 0, 0.065, z);
        shape(handL, new THREE.ConeGeometry(0.055, 0.06, 4), '#f2f0ea', 0, 0.12, z);
        break;
      case 'chalice': // a silver cup on a stem
        shape(handL, new THREE.CylinderGeometry(0.075, 0.035, 0.09, 8), '#b8bec8', 0, 0.06, z).rotation.x = 0;
        shape(handL, new THREE.BoxGeometry(0.022, 0.11, 0.012), '#b8bec8', 0, -0.04, z);
        shape(handL, new THREE.BoxGeometry(0.1, 0.022, 0.012), '#b8bec8', 0, -0.1, z);
        break;
      case 'crescent': { const c = shape(handL, new THREE.TorusGeometry(0.13, 0.03, 4, 12, Math.PI * 1.3), GOLD, 0, 0, z + 0.01); c.rotation.z = -Math.PI * 0.15 - Math.PI / 2; break; }
      case 'stone': for (const [x, y, w] of [[-0.12, 0.08, 0.14], [0.08, -0.1, 0.16], [0.1, 0.13, 0.1], [-0.08, -0.14, 0.1]]) shape(handL, new THREE.BoxGeometry(w, 0.02, 0.012), '#5e5a52', x, y, z); break;
      case 'scratched': for (const y of [-0.08, 0.04, 0.16]) { const k = shape(handL, new THREE.BoxGeometry(0.3, 0.018, 0.012), '#8a8c92', 0, y, z); k.rotation.z = 0.5; } break;
    }
  }
  if (L && s.helm === 'hood' && s.veil) shape(head, new THREE.BoxGeometry(0.2, 0.09, 0.03), s.veil, 0, -0.07, 0.22); // a cloth over the mouth, eyes left bare
  if (s.pelt) { // a wolf's pelt, its head on the back of the neck and its forepaws down the chest
    shape(body, new THREE.TorusGeometry(0.28, 0.09, 5, 12).rotateX(Math.PI / 2), '#8a8c90', 0, 0.79);
    shape(body, new THREE.BoxGeometry(0.19, 0.13, 0.22), '#7a7c80', 0, 0.9, -0.21);
    shape(body, new THREE.BoxGeometry(0.1, 0.07, 0.12), '#5e6064', 0, 0.88, -0.05);
    for (const x of [-1, 1]) { shape(body, new THREE.ConeGeometry(0.04, 0.09, 4), '#7a7c80', x * 0.06, 1.0, -0.23); shape(body, new THREE.BoxGeometry(0.06, 0.28, 0.04), '#8a8c90', x * 0.13, 0.62, 0.29); }
  }
  if (s.backBow) { // a bow in its case, slung across the back
    const c = shape(body, new THREE.BoxGeometry(0.16, 0.62, 0.06), '#5a3a22', 0.05, 0.5, -0.31); c.rotation.z = 0.5;
    shape(body, new THREE.BoxGeometry(0.17, 0.05, 0.07), s.gold ? GOLD : '#8a6a44', 0.05, 0.5, -0.33).rotation.z = 0.5;
  }
  if (s.standard) { // a commander's flag on a pole from the back, high over the helm
    shape(body, new THREE.CylinderGeometry(0.025, 0.025, 1.5, 5), '#5a3a1e', 0, 1.05, -0.33);
    const flag = shape(body, new THREE.PlaneGeometry(0.34, 0.46), s.lion ? '#a8322b' : s.trim, 0.19, 1.55, -0.33, true);
    shape(body, new THREE.BoxGeometry(0.4, 0.03, 0.03), GOLD, 0.19, 1.8, -0.33);
    if (s.lion) { shape(body, new THREE.PlaneGeometry(0.14, 0.24), GOLD, 0.19, 1.54, -0.325, true); shape(body, new THREE.PlaneGeometry(0.1, 0.09), GOLD, 0.22, 1.69, -0.325, true); }
    flag.position.z -= 0.001; shape(body, new THREE.ConeGeometry(0.04, 0.14, 4), GOLD, 0, 1.87, -0.33);
  }
  if (s.slashed) { // 은고개: puffed shoulders and a doublet striped through with the house colour
    for (const x of [-1, 1]) { const p = shape(body, new THREE.SphereGeometry(0.15, 8, 6), s.slashed, x * 0.28, 0.7); p.scale.set(1, 0.9, 1); shape(body, new THREE.BoxGeometry(0.04, 0.24, 0.3), s.trim, x * 0.28, 0.7, 0); }
    for (const x of [-0.1, 0, 0.1]) shape(body, new THREE.BoxGeometry(0.045, 0.44, 0.04), x === 0 ? s.slashed : s.trim, x, 0.44, 0.3);
  }
  const accent = L?.accent ?? s.trim;
  const sleeve = (arm: THREE.Object3D, c: string) => { const b = shape(arm, new THREE.CylinderGeometry(0.064, 0.064, 0.05, 6), c, 0, -0.125, 0.12); b.rotation.x = Math.PI / 2; };
  for (const g of L?.gear ?? []) switch (g) {
    case 'keys': // a ring of gate keys at the right hip
      shape(body, new THREE.TorusGeometry(0.045, 0.012, 4, 8), '#8a8e96', 0.22, 0.36, 0.2);
      for (const x of [-0.02, 0, 0.02]) shape(body, new THREE.BoxGeometry(0.014, 0.08, 0.01), '#8a8e96', 0.22 + x, 0.29, 0.21);
      break;
    case 'fur': shape(body, new THREE.TorusGeometry(0.27, 0.08, 5, 12).rotateX(Math.PI / 2), '#6b5040', 0, 0.79); break; // a bear's fur on the shoulders
    case 'woad': for (const [y, r] of [[0.64, 0.3], [0.52, -0.3], [0.4, 0.3]] as const) for (const z of [0.285, -0.285]) { const w = shape(body, new THREE.BoxGeometry(0.38, 0.035, 0.02), accent, 0, y, z); w.rotation.z = r; } break; // 토르핀: blue war paint, chest and back
    case 'armRings': for (const arm of [armR, armL]) for (const z of [0.05, 0.2]) shape(arm, new THREE.TorusGeometry(0.07, 0.017, 4, 10), GOLD, 0, -0.125, z); break; // gold rings won in the raids
    case 'ruff': shape(body, new THREE.TorusGeometry(0.19, 0.06, 5, 14).rotateX(Math.PI / 2), '#f4f0e8', 0, 0.84); break; // 이자벨: a white pleated collar
    case 'pennant': { // 레오폴트: the order's banner on a pole at the back, red over gold, cut in two tails
      shape(body, new THREE.CylinderGeometry(0.014, 0.014, 0.8, 5), '#5a3a1e', -0.14, 1.0, -0.24);
      shape(body, new THREE.BoxGeometry(0.012, 0.16, 0.24), '#a8322b', -0.14, 1.28, -0.36);
      shape(body, new THREE.BoxGeometry(0.013, 0.05, 0.24), GOLD, -0.14, 1.18, -0.36);
      for (const y of [1.24, 1.32]) shape(body, new THREE.BoxGeometry(0.012, 0.05, 0.08), '#a8322b', -0.14, y, -0.51);
      shape(body, new THREE.SphereGeometry(0.03, 5, 4), GOLD, -0.14, 1.41, -0.24);
      break;
    }
    case 'wolf': { // a wolf's pelt, its head on the back of the neck
      shape(body, new THREE.TorusGeometry(0.27, 0.08, 5, 12).rotateX(Math.PI / 2), '#6a6a6e', 0, 0.79);
      shape(body, new THREE.BoxGeometry(0.17, 0.12, 0.2), '#5e5e62', 0, 0.88, -0.2);
      shape(body, new THREE.BoxGeometry(0.09, 0.06, 0.1), '#4a4a4e', 0, 0.86, -0.06);
      for (const x of [-1, 1]) shape(body, new THREE.ConeGeometry(0.035, 0.08, 4), '#5e5e62', x * 0.055, 0.97, -0.22);
      break;
    }
    case 'backShield': { const b = shape(body, new THREE.CylinderGeometry(0.17, 0.17, 0.04, 10), '#8a5a32', 0, 0.55, -0.31); b.rotation.x = Math.PI / 2; shape(body, new THREE.SphereGeometry(0.04, 6, 4), STEEL, 0, 0.55, -0.34); break; }
    case 'baton': { const b = shape(body, new THREE.BoxGeometry(0.035, 0.3, 0.035), '#5a3a1e', -0.24, 0.34, 0.16); b.rotation.z = 0.4; shape(body, new THREE.SphereGeometry(0.03, 6, 4), GOLD, -0.3, 0.47, 0.16); break; }
    case 'chestBand': { const b = shape(body, new THREE.BoxGeometry(0.08, 0.62, 0.03), accent, 0, 0.55, 0.29); b.rotation.z = 0.6; break; }
    case 'wraps': sleeve(armR, '#8a6a48'); sleeve(armL, '#8a6a48'); break;
    case 'bracer': sleeve(armL, accent); break;
    case 'handAxe': {
      const w = new THREE.Group(); w.position.set(-0.25, 0.3, 0.1); w.rotation.z = 0.35; body.add(w);
      shape(w, new THREE.CylinderGeometry(0.018, 0.018, 0.3, 5), WOOD, 0, 0);
      shape(w, new THREE.BoxGeometry(0.1, 0.08, 0.02), STEEL, 0.05, 0.11);
      break;
    }
    case 'shoulderCloth': { // one shoulder draped in crimson, front and back
      for (const z of [0.25, -0.25]) { const c = shape(body, new THREE.BoxGeometry(0.2, 0.5, 0.03), accent, -0.12, 0.6, z); c.rotation.z = 0.5; }
      shape(body, new THREE.SphereGeometry(0.13, 6, 4), accent, -0.25, 0.76, 0);
      break;
    }
    case 'quiver': {
      const q = new THREE.Group(); q.position.set(0.14, 0.64, -0.3); q.rotation.z = -0.35; body.add(q);
      shape(q, new THREE.CylinderGeometry(0.07, 0.06, 0.46, 7), '#6a4a2c', 0, 0);
      for (const x of [-0.025, 0.025]) shape(q, new THREE.BoxGeometry(0.03, 0.1, 0.012), '#ece6d6', x, 0.28, 0);
      if (L?.gear?.includes('leaf')) shape(q, new THREE.PlaneGeometry(0.08, 0.13), '#5a8a3a', 0.06, 0.2, 0.03, true);
      if (L?.gear?.includes('lantern')) { shape(q, new THREE.BoxGeometry(0.075, 0.1, 0.075), '#f2d36a', -0.09, -0.08, 0.02); shape(q, new THREE.BoxGeometry(0.09, 0.02, 0.09), DARK, -0.09, -0.02, 0.02); }
      break;
    }
    case 'charm': shape(body, new THREE.ConeGeometry(0.025, 0.14, 4), '#d8cfa8', 0.21, 0.31, 0.22).rotation.x = Math.PI; break;
    case 'epaulette': for (const x of [-1, 1]) shape(body, new THREE.BoxGeometry(0.14, 0.04, 0.17), accent, x * 0.27, 0.79, 0); break;
    case 'pouch': shape(body, new THREE.BoxGeometry(0.1, 0.1, 0.06), '#5a3a1e', -0.22, 0.34, 0.2); break;
    case 'flask': shape(body, new THREE.CylinderGeometry(0.038, 0.038, 0.1, 6), '#cfe3f0', 0.22, 0.33, 0.2); shape(body, new THREE.CylinderGeometry(0.02, 0.02, 0.03, 5), WOOD, 0.22, 0.395, 0.2); break;
    case 'rosary': shape(body, new THREE.TorusGeometry(0.13, 0.012, 4, 12), '#5a3a1e', 0, 0.72, 0.24); shape(body, new THREE.BoxGeometry(0.022, 0.07, 0.012), '#c9ced6', 0, 0.58, 0.29); shape(body, new THREE.BoxGeometry(0.05, 0.02, 0.012), '#c9ced6', 0, 0.59, 0.29); break;
    case 'boneNecklace':
      shape(body, new THREE.TorusGeometry(0.17, 0.015, 4, 12).rotateX(Math.PI / 2), accent, 0, 0.8);
      for (const x of [-0.07, 0, 0.07]) shape(body, new THREE.ConeGeometry(0.02, 0.07, 4), accent, x, 0.74, 0.22).rotation.x = Math.PI;
      break;
    case 'rope': { const r = shape(body, new THREE.TorusGeometry(0.09, 0.022, 4, 10), '#b8a070', -0.27, 0.38, 0.06); r.rotation.y = Math.PI / 2; break; }
    case 'waterskin': { const w = shape(body, new THREE.SphereGeometry(0.09, 6, 5), '#8a5a32', -0.24, 0.32, 0.14); w.scale.set(0.8, 1.1, 0.7); break; }
    case 'paviseBack': // a big square pavise on the back, a dark stripe down it
      shape(body, new THREE.BoxGeometry(0.44, 0.6, 0.05), '#6a5a48', 0, 0.55, -0.35);
      shape(body, new THREE.BoxGeometry(0.08, 0.6, 0.02), '#3a2e24', 0, 0.55, -0.38);
      break;
    case 'brigandine': { // 니코: a dark leather brigandine over the coat, rows of steel rivets, laced at the side
      shape(body, new THREE.CylinderGeometry(0.295, 0.305, 0.4, 8, 1, true), '#3a2c24', 0, 0.6, 0, true);
      for (let r = 0; r < 4; r++) for (let c = -2; c <= 2; c++) shape(body, new THREE.SphereGeometry(0.014, 4, 3), '#c9ced6', c * 0.07, 0.46 + r * 0.09, 0.3);
      for (let r = 0; r < 3; r++) for (const c of [-1, 1]) shape(body, new THREE.SphereGeometry(0.014, 4, 3), '#c9ced6', c * 0.08, 0.5 + r * 0.1, -0.3);
      break;
    }
    case 'boltBag': { // 니코: a stiff leather bolt bag at the right hip, the fletched ends of the bolts standing out of it
      const q = new THREE.Group(); q.position.set(0.25, 0.3, 0.08); q.rotation.set(0.25, 0, -0.15); body.add(q);
      shape(q, new THREE.BoxGeometry(0.1, 0.2, 0.08), '#5a3a22', 0, 0);
      shape(q, new THREE.BoxGeometry(0.11, 0.03, 0.09), accent, 0, 0.09);
      for (const [x, z] of [[-0.025, -0.015], [0.015, 0.015], [0.03, -0.02]]) { shape(q, new THREE.CylinderGeometry(0.008, 0.008, 0.12, 4), '#8a6a44', x, 0.15, z); shape(q, new THREE.BoxGeometry(0.03, 0.04, 0.005), '#e8e0d0', x, 0.2, z); }
      break;
    }
    case 'robe': { // 하겐: the habit falls to the ankles, its hem frayed; the sleeves wide at the wrist
      shape(body, new THREE.CylinderGeometry(0.31, 0.36, 0.34, 9, 1, true), s.body, 0, 0.23, 0, true);
      shape(body, new THREE.CylinderGeometry(0.365, 0.365, 0.03, 9, 1, true), s.trim, 0, 0.07, 0, true);
      for (const arm of [armR, armL]) { const cuff = shape(arm, new THREE.CylinderGeometry(0.06, 0.1, 0.12, 7, 1, true), s.body, 0, -0.125, 0.15, true); cuff.rotation.x = Math.PI / 2 - 0.4; }
      break;
    }
    case 'ropeBelt': { // 하겐: a knotted rope for a belt, its three-knotted end hanging at the front
      shape(body, new THREE.TorusGeometry(0.31, 0.022, 4, 14).rotateX(Math.PI / 2), accent, 0, 0.42);
      for (let i = 0; i < 3; i++) { shape(body, new THREE.CylinderGeometry(0.016, 0.016, 0.1, 4), accent, 0.07, 0.34 - i * 0.1, 0.31); shape(body, new THREE.SphereGeometry(0.028, 5, 4), accent, 0.07, 0.3 - i * 0.1, 0.31); }
      break;
    }
    case 'beads': { // 하겐: a long string of wooden prayer beads looped from the belt, a plain wooden cross at its end
      for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI; shape(body, new THREE.SphereGeometry(0.02, 4, 3), '#5a3a1e', -0.16 - Math.sin(a) * 0.05, 0.4 - (1 - Math.cos(a)) * 0.09, 0.29); }
      shape(body, new THREE.BoxGeometry(0.022, 0.09, 0.015), '#4a3020', -0.16, 0.18, 0.3); shape(body, new THREE.BoxGeometry(0.06, 0.02, 0.015), '#4a3020', -0.16, 0.2, 0.3);
      break;
    }
    case 'gourd': { // 하겐: a dried gourd for water, hanging at the right hip by a cord
      const g1 = shape(body, new THREE.SphereGeometry(0.075, 7, 5), '#c09a52', 0.27, 0.26, 0.06); g1.scale.set(1, 1.05, 1);
      shape(body, new THREE.SphereGeometry(0.05, 6, 4), '#c09a52', 0.27, 0.36, 0.06);
      shape(body, new THREE.CylinderGeometry(0.015, 0.015, 0.05, 5), '#5a3a1e', 0.27, 0.42, 0.06);
      break;
    }
    case 'apron': shape(body, new THREE.BoxGeometry(0.34, 0.42, 0.03), '#5a3a20', 0, 0.32, 0.3); break;
    case 'tools': for (const [x, h] of [[0.2, 0.16], [0.25, 0.12]]) shape(body, new THREE.BoxGeometry(0.03, h, 0.03), '#6e7078', x, 0.3, 0.2); break;
    case 'slashed': // 백십자 용병: red and white slashed cloth, puffed sleeves
      for (const x of [-0.12, 0, 0.12]) shape(body, new THREE.BoxGeometry(0.04, 0.3, 0.03), s.trim, x, 0.56, 0.29);
      shape(armR, new THREE.SphereGeometry(0.1, 6, 5), s.trim, 0, -0.05, 0.02); shape(armL, new THREE.SphereGeometry(0.1, 6, 5), s.body, 0, -0.05, 0.02);
      break;
  }

  if (s.kit === 'siege' && crossbowPart) { // 성벽 쇠뇌: a steel prod as wide as a man, cord, a spear of a bolt, a windlass
    const c = crossbowPart, X = -.3;
    shape(c, new THREE.BoxGeometry(.13, .11, .95), '#5a3a20', X, .03, .26);
    for (const z of [-.02, .3, .62]) shape(c, new THREE.BoxGeometry(.145, .125, .045), GOLD, X, .03, z);
    for (const d of [-1, 1]) {
      const a = shape(c, new THREE.BoxGeometry(.32, .07, .08), '#c9ced6', X + d * .17, .08, .64); a.rotation.y = d * .22;
      const b = shape(c, new THREE.BoxGeometry(.3, .055, .06), '#c9ced6', X + d * .44, .08, .53); b.rotation.y = d * .5;
      shape(c, new THREE.BoxGeometry(.05, .08, .07), GOLD, X + d * .57, .08, .45);
      const cord = shape(c, new THREE.CylinderGeometry(.011, .011, .62, 4), '#efe6d0', X + d * .29, .1, .29); cord.rotation.set(0, d * .52, Math.PI / 2);
    }
    const bolt = shape(c, new THREE.CylinderGeometry(.026, .026, .8, 6), '#a07a4a', X, .125, .5); bolt.rotation.x = Math.PI / 2;
    shape(c, new THREE.ConeGeometry(.065, .2, 4).rotateX(Math.PI / 2), '#e8edf2', X, .125, .98);
    for (const d of [-1, 1]) { const wheel = shape(c, new THREE.CylinderGeometry(.1, .1, .03, 8), DARK, X + d * .1, .04, -.16); wheel.rotation.z = Math.PI / 2; shape(c, new THREE.BoxGeometry(.03, .2, .035), STEEL, X + d * .13, .04, -.16).rotation.x = d * .6; }
  }
  if (s.kit === 'siege') { // 굵은 볼트: a case of bolts on the back
    const q = new THREE.Group(); q.position.set(.2, .62, -.42); q.rotation.z = -.4; body.add(q);
    shape(q, new THREE.BoxGeometry(.2, .5, .15), '#3a2a1c', 0, 0);
    shape(q, new THREE.BoxGeometry(.21, .045, .16), GOLD, 0, .2); shape(q, new THREE.BoxGeometry(.21, .045, .16), GOLD, 0, -.16);
    for (const x of [-.05, .05]) { shape(q, new THREE.CylinderGeometry(.02, .02, .3, 5), '#a07a4a', x, .36); for (const ry of [0, Math.PI / 2]) shape(q, new THREE.BoxGeometry(.1, .12, .012), '#2fb8a8', x, .47).rotation.y = ry; }
  }
  if (s.kit === 'siege') { shape(body, new THREE.CylinderGeometry(.3, .315, .3, 8), '#aeb6c0', 0, .6); shape(body, new THREE.BoxGeometry(.05, .3, .04), GOLD, 0, .6, .3); }
  if (s.kit === 'shade') { // 찢긴 망토, 긴 목도리
    for (let i = -2; i <= 2; i++) { const t = shape(body, new THREE.ConeGeometry(.085, .42 + (i % 2 ? .1 : 0), 3), i % 2 ? '#1c1430' : '#251a3a', i * .13, .16, -.32 + Math.abs(i) * .035, true); t.rotation.x = Math.PI; }
    shape(body, new THREE.TorusGeometry(.2, .07, 5, 12).rotateX(Math.PI / 2), '#b03a9c', 0, .82);
    for (const d of [-1, 1]) { const t = shape(body, new THREE.BoxGeometry(.11, .42, .03), '#b03a9c', d * .08, .62, -.36, true); t.rotation.set(.14, 0, d * .16); }
    for (const d of [-1, 1]) shape(body, new THREE.BoxGeometry(.05, .62, .03), '#5a2350', 0, .54, .285).rotation.z = d * .55;
    shape(body, new THREE.SphereGeometry(.04, 6, 4), GOLD, 0, .54, .31);
    for (const d of [-1, 1]) shape(head, new THREE.BoxGeometry(.045, .02, .02), '#f0b8ff', d * .05, .005, .225);
  }
  if (s.kit === 'rider') { // 화살통: a full quiver at the hip
    { const q = new THREE.Group(); q.position.set(.33, .42, -.1); q.rotation.set(-.55, 0, -.12); body.add(q);
      shape(q, new THREE.CylinderGeometry(.085, .065, .5, 7), '#4a2c1a', 0, 0); shape(q, new THREE.CylinderGeometry(.092, .092, .05, 7), GOLD, 0, .22);
      for (const [x, z] of [[-.035, 0], [.035, .02], [0, -.035]]) { shape(q, new THREE.CylinderGeometry(.009, .009, .2, 4), '#a07a4a', x, .33, z); shape(q, new THREE.BoxGeometry(.05, .1, .012), '#f2ead6', x, .39, z); } }
  }
  if (s.kit === 'rider') for (let r = 0; r < 4; r++) { shape(body, new THREE.CylinderGeometry(.292 + r * .004, .306 + r * .004, .085, 10), r % 2 ? '#7d765f' : '#b3a988', 0, .7 - r * .085); } // 비늘갑옷

  // cape from tier 2; under a hood it is a cloak round the body instead
  // (the cape hangs from its own pivot at the shoulders, so it can stir in the wind and stream out behind a run)
  let cape: ReturnType<typeof bake> | null = null;
  if (s.cape && s.pavise) { /* 방패 석궁병: no cloak, the pavise covers the back (its colour is the board's band) */ }
  else if (s.cape && s.helm !== 'hood') {
    const g = new THREE.Group();
    const c = shape(g, new THREE.PlaneGeometry(0.5, 0.75), s.cape, 0, -0.375, 0, true);
    if (s.gold) shape(g, new THREE.BoxGeometry(0.52, 0.05, 0.03), GOLD, 0, -0.735, -0.05);
    c.rotation.x = 0.12;
    cape = bake(g);
  } else if (s.cape) {
    shape(body, new THREE.ConeGeometry(0.36, 0.8, 8, 1, true), s.cape, 0, 0.45, -0.04, true);
  }
  const headY = head.position.y;
  head.position.y = 0;
  return { body: bake(body), head: bake(head), headY, feet, gripWeapon: gripWeapon ? bake(gripWeapon) : null, gripUpper: gripUpper ? bake(gripUpper) : null, gripFore: gripFore ? bake(gripFore) : null, armShield: armShield ? bake(armShield) : null, throwPart: throwPart ? bake(throwPart) : null, lancePart: lancePart ? bake(lancePart) : null, bowPart: bowPart ? bake(bowPart) : null, crossbowPart: crossbowPart ? bake(crossbowPart) : null, pavisePart: pavisePart ? bake(pavisePart) : null, armR: bake(armR), armL: bake(armL), cape, swapXbow: swapXbow ? bake(swapXbow) : null, swapSword: swapSword ? bake(swapSword) : null };
}

/** How a horse is shaped. Legs tuck into the body; the seat and hips follow from these. */
type HorseShape = {
  body: 'box' | 'round' | 'oct'; w: number; h: number; len: number;
  leg: number; legR: number; neck: number; tilt: number; head: number; round: boolean;
};
const HORSE: HorseShape = { body: 'oct', w: 0.52, h: 0.38, len: 0.8, leg: 0.22, legR: 0.075, neck: 0.22, tilt: 0.6, head: 1.1, round: false };
/** 남방: a light, long-legged horse with a slim body and a high head. */
const LIGHT_HORSE: HorseShape = { body: 'round', w: 0.42, h: 0.32, len: 0.82, leg: 0.3, legR: 0.055, neck: 0.28, tilt: 0.45, head: 0.95, round: true };
/** 낙타: long legs, a long neck thrust forward, a small head. */
const CAMEL: HorseShape = { body: 'round', w: 0.44, h: 0.36, len: 0.86, leg: 0.48, legR: 0.055, neck: 0.42, tilt: 0.95, head: 0.85, round: true };
const top = (H: HorseShape) => H.leg + H.h - 0.04;
const hips = (H: HorseShape): [number, number][] => {
  const x = H.w / 2 - H.legR - 0.03, z = H.len / 2 - H.legR - 0.08;
  return [[-x, z], [x, z], [-x, -z], [x, -z]];
};

/** A low, stocky horse: one baked body, and one short leg the figure swings four times. Built at rider scale 1. */
function buildHorse(s: Spec, H = HORSE) {
  const g = new THREE.Group(), leg = new THREE.Group();
  const coat = s.horse!, dark = '#2a2220';
  const cy = H.leg + H.h / 2 - 0.04, t = top(H);
  const barrel = (r: number, color: string, cloth = false) => {
    let m: THREE.Mesh;
    if (H.body === 'box') m = shape(g, new THREE.BoxGeometry(H.w + r, H.h + r, H.len + r), color, 0, cy, 0, cloth);
    else {
      const geo = H.body === 'round'
        ? new THREE.CapsuleGeometry(H.h / 2 + r / 2, H.len - H.h, 3, 10)
        : new THREE.CylinderGeometry(H.h / 2 + r / 2, H.h / 2 + r / 2, H.len + r, 8, 1, false, Math.PI / 8);
      m = shape(g, geo, color, 0, cy, 0, cloth);
      m.rotation.x = Math.PI / 2;
      m.scale.set((H.w + r) / (H.h + r), 1, 1);
    }
    return m;
  };
  barrel(0, coat);
  // neck rises from the front of the back, the head hangs off its top
  const k = H.head, fz = H.len / 2 - 0.08;
  const nx = Math.sin(H.tilt) * H.neck / 2, ny = Math.cos(H.tilt) * H.neck / 2;
  const nb = H.round ? new THREE.CapsuleGeometry(0.09 * k, H.neck - 0.1, 3, 8) : new THREE.BoxGeometry(0.17 * k, H.neck, 0.19 * k);
  shape(g, nb, coat, 0, t - 0.04 + ny, fz + nx).rotation.x = H.tilt;
  const hy = t - 0.04 + 2 * ny + 0.02, hz = fz + 2 * nx + 0.08 * k;
  const hb = H.round ? new THREE.CapsuleGeometry(0.1 * k, 0.16 * k, 3, 8) : new THREE.BoxGeometry(0.17 * k, 0.17 * k, 0.32 * k);
  const head = shape(g, hb, coat, 0, hy, hz);
  head.rotation.x = H.round ? 1.3 : 0.25;
  for (const x of [-0.06 * k, 0.06 * k]) {
    shape(g, new THREE.BoxGeometry(0.03, 0.03, 0.03), dark, x * 1.45, hy + 0.04 * k, hz - 0.02); // eyes
    shape(g, new THREE.ConeGeometry(0.035 * k, 0.09 * k, 4), coat, x, hy + 0.12 * k, hz - 0.1 * k); // ears
  }
  shape(g, new THREE.BoxGeometry(0.06, H.neck * 0.9, 0.1), dark, 0, t - 0.02 + ny, fz + nx - 0.08).rotation.x = H.tilt; // mane
  const tail = shape(g, new THREE.BoxGeometry(0.08, 0.3, 0.1), dark, 0, cy, -H.len / 2 - 0.08);
  tail.rotation.x = -0.45;
  if (s.camel) { // the hump behind the seat, a tuft of darker wool on it
    const hu = shape(g, new THREE.SphereGeometry(0.25, 10, 8), coat, 0, t + 0.1, -0.3); hu.scale.set(0.95, 1.15, 1.2);
    shape(g, new THREE.SphereGeometry(0.11, 6, 4), '#8a6a44', 0, t + 0.36, -0.3);
  }
  if (s.barding) barrel(0.06, s.cape ?? s.trim, true);
  shape(g, new THREE.BoxGeometry(H.w + 0.04, 0.05, 0.4), s.cape ?? s.trim, 0, t + 0.01, -0.02, true); // saddle cloth
  if (s.gold) shape(g, new THREE.BoxGeometry(H.w + 0.06, 0.02, 0.42), GOLD, 0, t - 0.01, -0.02);
  if (s.kit === 'rider') { // 말 이마 가리개와 가슴 장식
    const m = shape(g, new THREE.BoxGeometry(.13, .04, .27), '#b3a988', 0, hy + .085, hz + .02); m.rotation.x = .3; shape(g, new THREE.ConeGeometry(.035, .16, 5), '#41666a', 0, hy + .2, hz - .06);
    shape(g, new THREE.BoxGeometry(H.w + .1, .05, .06), GOLD, 0, cy + .04, H.len / 2 - .02);
  }
  const lg = H.round ? new THREE.CapsuleGeometry(H.legR, Math.max(0.01, H.leg - 2 * H.legR), 3, 6) : new THREE.BoxGeometry(H.legR * 2, H.leg, H.legR * 2);
  shape(leg, lg, coat, 0, -H.leg / 2, 0);
  shape(leg, new THREE.BoxGeometry(H.legR * 2.3, 0.07, H.legR * 2.5), dark, 0, -H.leg + 0.035, 0.01);
  return { torso: bake(g), leg: bake(leg), seat: t - 0.3, hipY: H.leg, hips: hips(H) };
}

/** 사냥개: a lean hound on four legs, built in the horse's frame (torso, one leg swung four times) so it runs,
 * bobs, lunges and falls the way a horse does, with no rider on it. A red lion collar from the royal kennels. */
function buildHound(s: Spec) {
  const g = new THREE.Group(), leg = new THREE.Group();
  const coat = s.horse!, dark = '#3a2a1c', pale = '#c8a878';
  const L = 0.24, len = 0.62, w = 0.22, h = 0.24, cy = L + h / 2 - 0.03, t = cy + h / 2;
  const barrel = shape(g, new THREE.CapsuleGeometry(h / 2, len - h, 3, 8), coat, 0, cy, 0);
  barrel.rotation.x = Math.PI / 2; barrel.scale.set(w / h, 1, 1);
  shape(g, new THREE.BoxGeometry(w * 0.7, h * 0.5, len * 0.45), pale, 0, cy - h * 0.28, 0.05); // the pale belly
  // a neck rising forward, the long head with its snout and dropped ears
  const fz = len / 2 - 0.02;
  shape(g, new THREE.BoxGeometry(0.13, 0.2, 0.14), coat, 0, t + 0.02, fz).rotation.x = 0.7;
  const hy = t + 0.1, hz = fz + 0.1;
  shape(g, new THREE.BoxGeometry(0.15, 0.14, 0.17), coat, 0, hy, hz);
  shape(g, new THREE.BoxGeometry(0.09, 0.08, 0.15), coat, 0, hy - 0.025, hz + 0.14); // snout
  shape(g, new THREE.BoxGeometry(0.05, 0.04, 0.04), dark, 0, hy - 0.005, hz + 0.22); // nose
  for (const x of [-0.05, 0.05]) {
    shape(g, new THREE.BoxGeometry(0.025, 0.025, 0.02), dark, x, hy + 0.03, hz + 0.08); // eyes
    shape(g, new THREE.BoxGeometry(0.04, 0.11, 0.07), dark, x * 1.7, hy - 0.01, hz - 0.03).rotation.z = x > 0 ? -0.25 : 0.25; // ears
  }
  shape(g, new THREE.CylinderGeometry(0.085, 0.085, 0.04, 8), s.trim, 0, t + 0.0, fz + 0.04).rotation.x = 0.7; // collar
  shape(g, new THREE.BoxGeometry(0.04, 0.04, 0.02), GOLD, 0, t - 0.05, fz + 0.11); // its lion tag
  const tail = shape(g, new THREE.BoxGeometry(0.04, 0.26, 0.04), coat, 0, cy + 0.12, -len / 2 - 0.06);
  tail.rotation.x = -0.7;
  const r = 0.035;
  shape(leg, new THREE.BoxGeometry(r * 2, L, r * 2), coat, 0, -L / 2, 0);
  shape(leg, new THREE.BoxGeometry(r * 2.3, 0.05, r * 2.8), dark, 0, -L + 0.025, 0.012);
  const x = w / 2 - r, z = len / 2 - r - 0.06;
  return { torso: bake(g), leg: bake(leg), seat: t - 0.3, hipY: L, hips: [[-x, z], [x, z], [-x, -z], [x, -z]] as [number, number][] };
}

/** Flatten a group of plain coloured meshes into a solid mesh and a two-sided cloth mesh with vertex colours. */
function bake(g: THREE.Object3D) {
  g.updateMatrixWorld(true);
  const solid: THREE.BufferGeometry[] = [], cloth: THREE.BufferGeometry[] = [];
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = m.material as THREE.MeshBasicMaterial;
    const geo = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld);
    geo.deleteAttribute('uv');
    const n = geo.getAttribute('position').count, c = mat.color, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    (mat.side === THREE.DoubleSide ? cloth : solid).push(geo);
  });
  return { solid: solid.length ? mergeGeometries(solid) : null, cloth: cloth.length ? mergeGeometries(cloth) : null };
}

const baked = new Map<string, ReturnType<typeof build>>();

/** One of the dead, by tier: a ragged red cloak from tier 2, gold and a bigger frame at tier 3. */
function foeSpec(kind: UnitKind, tier: number): Spec {
  const s = SPECS[kind];
  if (tier < 2 || treeKind(kind)) return s; // a tree's kinds wear their own gear; only specials and bosses dress up by tier
  return { ...s, cape: s.cape ?? '#5a1a1e', gold: tier >= 3 || s.gold, size: s.size * (tier >= 3 ? 1.1 : 1.04) };
}
const horses = new Map<UnitKind, ReturnType<typeof buildHorse>>();

// ---------- moving ----------
export type Move = 'staffThrust' | 'staffSwing' | 'staffLow' | 'staffSpin' | 'staffBlock' | 'bucklerPunch' | 'bucklerBash' | 'lanceCouch' | 'parryRiposte' | 'fencerLunge' | 'fencerFlick' | 'leapChop' | 'chop' | 'sweep' | 'upper' | 'stab' | 'deepStab' | 'spearSweep' | 'lanceDrive' | 'braceThrust' | 'lanceSweep' | 'heavySpin' | 'shoot' | 'shootBrace' | 'shootTwist' | 'hit' | 'guard' | 'dodge' | 'cheer' | 'block';
const LENGTH: Record<Move, number> = { staffThrust: 0.42, staffSwing: 0.46, staffLow: 0.5, staffSpin: 1.0, staffBlock: 0.42, bucklerPunch: 0.4, bucklerBash: 0.62, lanceCouch: 0.6, parryRiposte: 0.72, fencerLunge: 0.5, fencerFlick: 0.36, leapChop: 0.8, chop: 0.48, sweep: 0.46, upper: 0.44, stab: 0.42, deepStab: 0.5, spearSweep: 0.48, lanceDrive: 0.46, braceThrust: 0.62, lanceSweep: 0.5, heavySpin: 0.62, shoot: 0.38, shootBrace: 0.44, shootTwist: 0.46, hit: 0.3, guard: 0.4, dodge: 0.34, cheer: 0.9, block: 0.9 };
const SWINGS: Move[] = ['chop', 'sweep', 'upper'];
const ease = (k: number) => k * k * (3 - 2 * k);
const clamp01 = (k: number) => Math.min(1, Math.max(0, k));

/** One unit's body: put `root` in the scene, call `update` every frame. */
/** A struck body: a weight on a spring. The blow sets it moving, it gives, and comes back: nothing ever jumps to a pose.
 *  k, c: the spring and its damping; top: the fastest it can be set moving (radians a second); most: the farthest it leans. */
const SWAY = { k: 150, c: 13, top: 6.5, most: 0.5, heavy: 5.2, light: 2.8, shot: 1.5, block: 1.6, step: 0.36 };
/** A falling body: it topples about its feet, slowly at first and then faster, and hardly bounces. */
const TOPPLE = { g: 17, bounce: 0.2 };
/** Which way a blow pushes, in the figure's own frame (z ahead, x to its left). */
export type Push = { x: number; z: number };
const LUNGE = { time: 0.32, reach: 0.18 };
const CAPE_TOP = 0.825; // where a cape hangs from, in body units
/** Small things a soldier does while it waits: plant the spear, rest the blade on the shoulder, settle the shield,
 * try the bowstring, look over the crossbow, glance back, stretch, shift its feet (a horse paws the ground). */
type Fidget = 'plant' | 'shoulder' | 'shield' | 'string' | 'check' | 'lookback' | 'stretch' | 'shuffle';
const FIDGET_LEN: Record<Fidget, number> = { plant: 1.1, shoulder: 2.4, shield: 1.1, string: 1.7, check: 1.8, lookback: 1.9, stretch: 1.7, shuffle: 1.0 }; // a hand-to-hand blow: how long the step in and back takes, and how far

export class Figure {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private armR = new THREE.Group();
  private armL = new THREE.Group();
  private horse: THREE.Group | null = null;
  private seat = 0;
  private legs: THREE.Group[] = [];
  private solid: THREE.MeshLambertMaterial;
  private ownedGeometry = new Set<THREE.BufferGeometry>();
  private ownedMaterials = new Set<THREE.Material>();
  private cloth = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  private spec: Spec;
  private ranged: boolean;
  private stabber: boolean;
  /** 양손 무기 (대검, 방패 없는 큰도끼): both hands on the grip, and every swing made heavy with the body. */
  private great = false;
  private gripWeapon: THREE.Group | null = null;
  private armShield: THREE.Group | null = null; // a buckler strapped to the left forearm
  private bareArm = 0; // the shield broken: 0..1, settling into the stance of a man without one
  private lostShield = false;
  private gripArms: GripArm[] = [];
  private gripFrame: { move: Move; k: number } | null = null;
  private poleLow = 0; // a spear: 0 carried upright at ease, 1 levelled with both hands
  private get twoHandGrip() { return this.gripArms.length === 2 && (this.great || (!this.shield && !this.horse && (poleMelee(this.spec.weapon) || staffMelee(this.spec.weapon)))); }
  /** 공격 간격 (s): a slow striker winds up longer and recovers longer, so the gap between blows is filled by the blow itself. */
  private attackGap = 0;
  setAttackPace(cooldown: number) { this.attackGap = Number.isFinite(cooldown) && cooldown > 0 ? cooldown : 0; }
  private get meleeAnticipation() { const base = this.great ? .46 : this.twoHandGrip ? .36 : .3; return Math.max(base, Math.min(this.attackGap * .4, .85)); }
  get anticipationWindow() { return this.bowPart || this.spec.weapon==='crossbow' ? Math.max(.68, Math.min(this.attackGap * .45, 1)) : this.meleeAnticipation; }
  /** How long the follow-through and recovery after a blow take: the clip's own, stretched toward a third of the gap. */
  private recoveryFor(move: Move) { const rest = .52 * this.moveLength(move) / this.tempo; return Math.max(rest, Math.min(this.attackGap * .33, .9)); }
  private isAttackMove(move: Move | null) { return !!move && move !== 'hit' && move !== 'guard' && move !== 'dodge' && move !== 'cheer' && move !== 'block' && move !== 'staffBlock'; }
  private moveLength(move: Move) {
    const attack = move === 'chop' || move === 'sweep' || move === 'upper' || move === 'heavySpin';
    const thrust = move === 'stab' || move === 'deepStab' || move === 'spearSweep';
    if ((this.bowPart || this.spec.weapon==='crossbow') && ['shoot','shootBrace','shootTwist'].includes(move)) return 1.12;
    return LENGTH[move] * (this.great && attack ? 1.4 : this.twoHandGrip && thrust ? 1.18 : 1);
  }
  private shield: boolean;
  private shR = SHOULDER_R;
  private shL = SHOULDER_L;
  private sculpted = false;
  private bakeId = '';
  private legsAt: { leg: THREE.Group; hip: THREE.Vector3 }[] = []; // a model's own legs: right, then left
  private bodyAt = new THREE.Vector3(); // a model's body joint (a rider's saddle), in figure units
  private weapon: THREE.Group | null = null; // a model's weapon, on its own so it can turn in the hand, be thrown or put away
  private weaponAt = new THREE.Vector3();
  private twoHanded = false;
  private crossbowReload = 0;
  /** A built crossbowman: jointed arms that hold the stock, right hand at the trigger, left under the fore-end. */
  private get crossbowHands() { return this.twoHanded && !this.sculpted && this.gripArms.length === 2 && !!this.weapon; }
  private citadelXbow: THREE.Group | null = null;
  private citadelBlade: THREE.Group | null = null;
  private citadelBlend = 0;
  private throwAvailable = true;
  setThrowAvailable(available: boolean) { this.throwAvailable=available; }
  private aimYaw = 0;
  /** 무빙샷: how far the rider turns in the saddle (radians, left +) to shoot while the horse runs on; the view sets it */
  riderTurn = 0;
  private riderTurnNow = 0;
  private aim = 0; // 0..1: a crossbow raised to the shoulder
  private throwPart: THREE.Group | null = null;
  private lancePart: THREE.Group | null = null;
  private bowPart: THREE.Group | null = null;
  private bowStrings: THREE.Mesh[] = [];
  private heldArrow: THREE.Group | null = null;
  private dualHands: (1|-1)[] = [];
  private strikeHand: 1|-1 = 1;
  private lanceBlend = 0;
  private chargeContact = false;
  private thrown = 0; // seconds the javelin in hand stays gone after a throw
  private head: THREE.Object3D | null = null;
  private neckRig: ReturnType<typeof makeNeckRig> | null = null; // a model's head, on the neck
  private headAt = new THREE.Vector3();
  private headGeo: THREE.BufferGeometry | null = null; // a model's head, to wrap a bandage round
  private hhead: THREE.Group | null = null; // a model horse's head and neck
  private hheadAt = new THREE.Vector3();
  private life = Math.random() * 10; // seconds alive, for breathing and the like
  private look = 0; // where the head is turned, easing toward lookTo
  private lookTo = 0;
  private lookIn = 1 + Math.random() * 3; // seconds until the next glance
  /** Set by the view each frame: 1 when a foe is near or a wave is about to rise, so it stands ready; 0 at ease. */
  alert = 0;
  private ready = 0; // eases toward alert
  private cape: THREE.Group | null = null;
  private fidgets: Fidget[] = [];
  private fidget: { kind: Fidget; t: number; side: number } | null = null;
  private fidgetIn = 2 + Math.random() * 10;
  private toss = -1; // seconds into a horse's toss of its head, or -1
  private tossIn = 3 + Math.random() * 6;
  // every soldier keeps its own rhythm, so a line of them never moves in step
  private tempo = 0.85 + Math.random() * 0.3;
  private seed = Math.random() * 100;
  private phase = 0;
  private gait = 0;
  private preparing = false;
  private prepRanged = false;
  private retreatingPose = false;
  private contactFrame = false;
  private stance = 0; // 0..1, eases in when a fight starts and out when it ends
  private fightT = 0;
  private move: Move | null = null;
  private lastAttackMove: Move | null = null;
  private t = 0;
  private flash = 0;
  /** How far the body leans from upright (toward its own x and z) and how fast that is changing. */
  private sway = { x: 0, z: 0, vx: 0, vz: 0 };
  /** The lean its own walking asks for: into a start, back against a stop (set by the view). */
  drive = { x: 0, z: 0 };
  private step = -1; // seconds into the step a heavy blow forces, or -1
  private hitDir: Push = { x: 0, z: -1 }; // the way the last blow pushed it
  private biteT = 0; // seconds its own weapon still hangs in what it struck
  /** 0.244: the walk keeps time with the ground actually covered (1 = the usual pace), so feet do not skate. */
  stepRate = 1;
  get down() { return this.fell >= 0; }
  private topple = { a: 0, v: 0 }; // falling: the angle from upright and its speed
  private hitSide = 0; // -1/1: side of the last impact in the figure's local space
  private lunge = -1; // seconds into a step in with a blow, or -1
  private fell = -1; // seconds since falling, or -1
  private crumble = false;
  private rise = -1; // seconds into climbing out of the ground, or -1

  readonly kind: UnitKind;
  constructor(kind: UnitKind, tier = 0, look = 0) {
    kind = baseOf(kind); // a played foe kind is its foe's figure
    this.kind = kind;
    this.spec = foeSpec(kind, tier);
    // a hero's colour: its cloak and trim (the first look is the red every hero once wore)
    const own = kind.startsWith('hero') ? heroSpec(kind, look) : null;
    if (own) this.spec = own;
    else if (look && kind.startsWith('hero')) { const c = HERO_LOOKS[look % HERO_LOOKS.length].color; this.spec = { ...this.spec, trim: c, cape: c, plume: c }; }
    const model = models.get(kind);
    if (model) {
      // sculpted soldiers are all one man's height: rank shows in kit, not stature (a rider is already sized to match;
      // a foe's rank still adds its own few percent)
      if (!model.horse) this.spec = { ...this.spec, size: (this.spec.size / SPECS[kind].size) * MODEL_SIZE };
      this.sculpted = true;
      // both sides: where a turned head or a nodding horse's neck opens a crack at a cut, it shows the inside and not the ground
      this.solid = new THREE.MeshLambertMaterial({ map: model.map, side: THREE.DoubleSide });
      const mesh = (geo: THREE.BufferGeometry, into: THREE.Object3D) => { const m = new THREE.Mesh(geo, this.solid); m.castShadow = true; into.add(m); };
      mesh(model.body.geo, this.body); mesh(model.armR.geo, this.armR); mesh(model.armL.geo, this.armL);
      this.bodyAt = model.body.at;
      this.shR = model.armR.at; this.shL = model.armL.at;
      for (const l of model.legs) {
        const leg = new THREE.Group();
        mesh(l.geo, leg); this.body.add(leg);
        this.legsAt.push({ leg, hip: l.at });
      }
      if (model.weapon) {
        const w = new THREE.Group();
        mesh(model.weapon.geo, w);
        this.twoHanded = model.twoHanded; this.aimYaw = model.aim;
        // held in one hand it rides on the arm (its joint relative to the shoulder); in two, on the body
        this.weaponAt = this.twoHanded ? model.weapon.at.clone() : model.weapon.at.clone().sub(model.armR.at);
        (this.twoHanded ? this.body : this.armR).add(w);
        this.weapon = w;
      }
      if (model.head) {
        this.headAt = model.head.at; this.headGeo = model.head.geo;
        // Trial only on the coast conscript. The existing head animation now drives the head bone,
        // while the new weighted neck stays joined to the torso. Other models retain the old path.
        if (kind === 'conscript') {
          this.neckRig = makeNeckRig(this.body, model.head.at, model.head.geo, model.neck?.r, model.neck?.color ?? '#4b4038');
          this.head = this.neckRig.head;
        } else {
          this.head = new THREE.Group();
          this.body.add(this.head);
        }
        mesh(model.head.geo, this.head);
        if (model.neck && !this.neckRig) { // original static plug for other sculpted models
          const n = model.neck;
          const plug = new THREE.Mesh(NECK_GEO, new THREE.MeshLambertMaterial({ color: n.color }));
          plug.scale.set(n.r, n.h, n.r);
          plug.position.set(model.head.at.x, model.head.at.y + n.y, model.head.at.z);
          this.body.add(plug);
          this.ownedMaterials.add(plug.material);
        }
        if (model.skull) { // inside the head, turning with it
          const k = model.skull;
          const core = new THREE.Mesh(NECK_GEO, new THREE.MeshLambertMaterial({ color: model.neck?.color ?? '#3a2c22' }));
          core.scale.set(k.r, k.h, k.r);
          core.position.set(k.x, k.y, k.z);
          this.head.add(core);
          this.ownedMaterials.add(core.material);
        }
      }
      if (model.horse) {
        const horse = new THREE.Group();
        mesh(model.horse.geo, horse);
        if (model.hhead) {
          this.hhead = new THREE.Group();
          mesh(model.hhead.geo, this.hhead);
          this.hheadAt = model.hhead.at;
          horse.add(this.hhead);
        }
        for (const l of model.hooves) { const g = new THREE.Group(); g.position.copy(l.at); mesh(l.geo, g); horse.add(g); this.legs.push(g); }
        horse.scale.setScalar(this.spec.size * 0.85);
        this.root.add(horse);
        this.horse = horse;
      }
    } else {
      this.solid = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
      const id = `${kind}${tier}${look ? `L${look}` : ''}`;
      this.bakeId = id;
      let b = baked.get(id);
      if (!b) { b = build(this.spec); baked.set(id, b); }
      const attach = (part: ReturnType<typeof bake>, into: THREE.Group) => {
        for (const [geo, mat] of [[part.solid, this.solid], [part.cloth, this.cloth]] as const) {
          if (geo) { const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; into.add(mesh); }
        }
      };
      if (b.gripWeapon) {
        this.gripWeapon = new THREE.Group(); this.gripWeapon.name = 'twohand-weapon';
        attach(b.gripWeapon, this.gripWeapon); this.body.add(this.gripWeapon);
      }
      if (b.gripUpper && b.gripFore) {
        for (const side of [1,-1]) {
          const upper = new THREE.Group(), fore = new THREE.Group(), hand = new THREE.Object3D();
          upper.name = 'grip-upper-' + (side === 1 ? 'right' : 'left');
          fore.name = 'grip-fore-' + (side === 1 ? 'right' : 'left');
          hand.name = 'grip-hand-' + (side === 1 ? 'right' : 'left');
          hand.position.y = GRIP_SEGMENT;
          attach(b.gripUpper, upper); attach(b.gripFore, fore); fore.add(hand);
          if (side === -1 && b.armShield) { this.armShield = new THREE.Group(); this.armShield.name = 'arm-shield'; attach(b.armShield, this.armShield); fore.add(this.armShield); }
          this.body.add(upper, fore); this.gripArms.push({upper, fore, hand, side});
        }
      }
      const head = new THREE.Group(); head.name = 'head-joint';
      this.headAt.set(0, b.headY, 0); head.position.copy(this.headAt);
      attach(b.head, head); this.head = head; this.body.add(head);
      b.feet.forEach((part, i) => {
        const leg = new THREE.Group(); leg.name = i === 0 ? 'right-hip' : 'left-hip';
        const hip = new THREE.Vector3(i === 0 ? 0.12 : -0.12, 0.17, 0);
        leg.position.copy(hip); attach(part, leg); this.body.add(leg); this.legsAt.push({ leg, hip });
      });
      if (b.bowPart) {
        this.bowPart = new THREE.Group(); this.bowPart.name = 'held-bow';
        attach(b.bowPart,this.bowPart); this.body.add(this.bowPart);
      }
      if (b.lancePart) {
        const lance = new THREE.Group(); lance.name = 'mounted-lance';
        lance.position.set(0, -.12, .2); attach(b.lancePart, lance); this.armR.add(lance); this.lancePart = lance;
      }
      if (b.crossbowPart) {
        this.weapon = new THREE.Group(); this.weapon.name = 'held-crossbow';
        this.twoHanded = true; this.weaponAt.set(.30,.50,.40); // carried out in front: the butt just clear of the belly
        this.weapon.position.copy(this.weaponAt); attach(b.crossbowPart,this.weapon);this.body.add(this.weapon);
      }
      if (b.pavisePart) { this.pavise = new THREE.Group(); this.pavise.name = 'pavise'; attach(b.pavisePart, this.pavise); this.root.add(this.pavise); }
      if (b.throwPart) {
        const weapon = new THREE.Group(); weapon.name = 'held-javelin';
        weapon.position.set(0, -.12, .2); attach(b.throwPart, weapon);
        this.armR.add(weapon); this.throwPart = weapon;
      }
      if (b.swapXbow && b.swapSword) {
        const part = (geo: ReturnType<typeof bake>, name: string) => {
          const g = new THREE.Group(); g.name = name;
          if (geo.solid) { const mesh = new THREE.Mesh(geo.solid, this.solid); mesh.castShadow = true; g.add(mesh); }
          if (geo.cloth) { const mesh = new THREE.Mesh(geo.cloth, this.cloth); mesh.castShadow = true; g.add(mesh); }
          this.body.add(g); return g;
        };
        const slung = this.spec.weapon === 'swordbow' || !!this.spec.horseMelee;
        this.citadelXbow = part(b.swapXbow, this.spec.throwKind === 'javelin' ? 'held-javelin' : this.spec.throwKind ? 'held-throwable' : slung ? 'swordbow-bow' : 'citadel-crossbow');
        this.citadelBlade = part(b.swapSword, slung ? 'swordbow-sword' : 'citadel-greatsword');
      }
      if (b.cape) { this.cape = new THREE.Group(); this.cape.position.set(0, CAPE_TOP, -0.3); this.body.add(this.cape); }
      for (const [part, into] of [[b.body, this.body], [b.armR, this.armR], [b.armL, this.armL], ...(b.cape && this.cape ? [[b.cape, this.cape] as const] : [])] as const) {
        for (const [geo, mat] of [[part.solid, this.solid], [part.cloth, this.cloth]] as const) {
          if (!geo) continue;
          const m = new THREE.Mesh(geo, mat);
          m.castShadow = true;
          into.add(m);
        }
      }
    }
    if (this.spec.weapon === 'swordbow' || this.spec.horseMelee) this.bowPart = this.citadelXbow;
    if (this.bowPart) {
      for (let i=0;i<2;i++) {
        const line = new THREE.Mesh(BOW_STRING_GEO,BOW_STRING_MAT); line.name = 'bowstring-'+i;
        this.bowPart.add(line); this.bowStrings.push(line);
      }
      const arrow = new THREE.Group(); arrow.name = 'nocked-arrow';
      const shaft = new THREE.Mesh(BOW_ARROW_GEO,BOW_ARROW_MAT); shaft.rotation.x = Math.PI/2; shaft.position.z = .37; arrow.add(shaft);
      const point = new THREE.Mesh(BOW_TIP_GEO,BOW_TIP_MAT); point.rotation.x=Math.PI/2; point.position.z=.78; arrow.add(point);
      arrow.visible = false; this.bowPart.add(arrow); this.heldArrow=arrow;
    }
    this.armR.rotation.order = 'YXZ'; // tip the weapon forward first, then swing it round the body
    this.body.add(this.armR, this.armL);
    this.root.add(this.body);
    if (this.spec.horse && !this.horse) {
      let h = horses.get(kind);
      if (!h) { h = this.spec.hound ? buildHound(this.spec) : buildHorse(this.spec, this.spec.camel ? CAMEL : this.spec.light ? LIGHT_HORSE : HORSE); horses.set(kind, h); }
      const horse = new THREE.Group();
      const add = (part: ReturnType<typeof bake>, into: THREE.Object3D) => {
        for (const [geo, mat] of [[part.solid, this.solid], [part.cloth, this.cloth]] as const) if (geo) { const m = new THREE.Mesh(geo, mat); m.castShadow = true; into.add(m); }
      };
      add(h.torso, horse);
      for (const [x, z] of h.hips) { const l = new THREE.Group(); l.position.set(x, h.hipY, z); add(h.leg, l); horse.add(l); this.legs.push(l); }
      horse.scale.setScalar(this.spec.size * 1.15);
      this.root.add(horse);
      this.horse = horse;
      this.seat = h.seat;
      if (this.spec.hound) this.body.visible = false; // a dog: only the beast, no one on it
    }
    this.ranged = !!UNITS[kind].ranged;
    this.stabber = this.spec.weapon === 'spear' || this.spec.weapon === 'pike' || this.spec.weapon === 'javelins';
    this.shield = !!this.spec.shield;
    this.great = heavyMelee(this.spec.weapon) && !this.shield && !this.horse;
    this.armR.position.copy(this.shR); this.armL.position.copy(this.shL);
    if (this.citadelBlade) this.poseHybridWeapon();
    this.poseGripWeapon();
    this.poseBow();
    this.poseCrossbowHands();
    { // what this one fidgets with, by what it carries
      const w = this.spec.weapon, dead = this.spec.helm === 'skull' || kind === 'skeleton' || kind.endsWith('Skel');
      const f: Fidget[] = ['lookback', 'shuffle'];
      if (!dead && !this.spec.horse) f.push('stretch');
      if (w === 'spear' || w === 'pike' || w === 'staff') f.push('plant');
      if (w === 'sword' || w === 'mace' || w === 'axe' || w === 'bigaxe' || w === 'warhammer' || w === 'greatsword' || w === 'axes' || w === 'dagger' || w === 'daggers') f.push('shoulder');
      if (this.shield) f.push('shield');
      if (w === 'bow' || w === 'longbow' || w === 'swordbow') f.push('string');
      if (w === 'crossbow') f.push('check');
      this.fidgets = f;
    }
  }

  /** Seconds the current one-shot move still owns the body. */
  get busy() { return this.fell >= 0 ? Infinity : this.move ? this.moveLength(this.move) / this.tempo - this.t : 0; }

  play(m: Move) {
    if (this.fell >= 0) return;
    this.move = m;
    this.t = 0;
    this.preparing = this.contactFrame = this.retreatingPose = false;
  }
  /** Choose a visibly different strike for each weapon family; avoid repeating the last choice. */
  private chooseAttack(options: Move[]): Move {
    const choices = options.filter((m) => m !== this.lastAttackMove);
    const picked = (choices.length ? choices : options)[Math.floor(Math.random() * (choices.length || options.length))];
    this.lastAttackMove = picked;
    return picked;
  }
  setCitadelWeapon(blend: number) {
    if (!this.citadelBlade) return;
    const next = clamp01(blend);
    // Drop a previous attack pose as soon as the swordbow actually switches weapon.
    if ((this.spec.weapon === 'swordbow' || this.spec.throwKind || this.spec.horseMelee || this.spec.hipSword) && next !== this.citadelBlend && next > 0 && next < 1) {
      this.move = null; this.preparing = this.retreatingPose = this.contactFrame = false; this.lunge = -1;
    }
    this.citadelBlend = next;
    this.great = !!this.spec.backSword && next >= 1;
    this.ranged = next < 1;
  }
  private nextStrikeHand() {
    if (this.spec.throwKind || !dualWeapon(this.spec.weapon)) return;
    if (!this.dualHands.length) this.dualHands = Math.random() < .5 ? [1,-1] : [-1,1];
    this.strikeHand = this.dualHands.shift()!;
  }
  private meleeMove(): Move {
    let options: Move[];
    if (this.spec.throwKind) options = this.spec.throwKind==='axe'?['chop','sweep']:['chop','upper','stab'];
    else if (staffMelee(this.spec.weapon)) options = ['staffThrust', 'staffSwing', 'staffLow']; // 막대술: a straight drive, a swing at the head, a sweep at the ankles
    else if (this.spec.hipSword && !this.ranged) options = ['stab', 'sweep', 'bucklerPunch']; // 니코: a short thrust, a cut from the wrist, the buckler's rim in the face
    else if (this.spec.rapier) options = ['fencerLunge', 'fencerFlick', 'fencerLunge']; // 결투검: a fencer's lunge, now and then a quick flick of the point
    else if (this.spec.backSword && this.great) options = ['chop', 'sweep', 'heavySpin'];
    else if (this.spec.horseMelee && !this.ranged) options = this.spec.horseMelee === 'axe' ? ['chop', 'sweep'] : ['sweep', 'upper']; // 궁기병's drawn blade, not a lance
    else if (this.horse && !this.ranged) options = ['stab', 'lanceDrive', 'lanceSweep'];
    else if (this.spec.weapon === 'spear' || this.spec.weapon === 'pike') options = ['stab', 'deepStab', 'spearSweep'];
    else if (['bigaxe', 'greatsword', 'warhammer', 'anchor'].includes(this.spec.weapon)) options = ['chop', 'sweep', 'heavySpin'];
    else if (['axe', 'axes', 'mace'].includes(this.spec.weapon)) options = ['chop', 'sweep'];
    else if (['dagger', 'daggers'].includes(this.spec.weapon)) options = ['stab', 'upper'];
    else if (['scimitar', 'scimitars'].includes(this.spec.weapon)) options = ['sweep', 'upper'];
    else if (this.twoHanded) options = ['chop', 'sweep', 'upper'];
    else if (this.stabber) options = ['stab', 'deepStab', 'spearSweep'];
    else options = SWINGS;
    return this.chooseAttack(options);
  }
  private rangedMove(): Move {
    if (this.spec.throwKind || this.spec.weapon === 'javelins' || this.spec.weapon === 'crossbow') return 'shoot';
    return this.chooseAttack(['shoot', 'shootBrace', 'shootTwist']);
  }
  /** A visual-only anticipation. The simulation still decides if and when a blow occurs. */
  prepare(remaining: number, ranged: boolean) {
    const window = ranged ? this.anticipationWindow : this.meleeAnticipation;
    const recovering = !!this.move && !this.preparing && this.isAttackMove(this.move) && (this.t * this.tempo) / this.moveLength(this.move) > .6;
    if (this.fell >= 0 || !Number.isFinite(remaining) || remaining < 0 || remaining > window ||
        (this.move && !this.preparing && !recovering)) return;
    if (recovering) { this.move = null; this.t = 0; } // the last blow's recovery gives way to the next wind-up
    if (!this.preparing || ranged !== this.prepRanged) {
      if (!ranged) this.nextStrikeHand();
      this.move = ranged ? this.rangedMove() : this.meleeMove();
      this.preparing = true; this.prepRanged = ranged;
    }
    this.retreatingPose = false;
    const duration = this.moveLength(this.move!) / this.tempo;
    // the wind-up spread over the whole window: drawn back slowly from its start, still just short of the blow at the end
    this.t = Math.max(0, Math.min(.44 * duration, .48 * duration * (1 - remaining / window)));
  }
  cancelPreparation() {
    if (this.preparing) this.retreatingPose = true;
  }
  private commitAttack(ranged: boolean, contact: boolean, charging = false) {
    if (this.fell >= 0) return;
    if (!ranged && !(this.preparing && this.prepRanged === ranged && this.move)) this.nextStrikeHand();
    const move = charging && this.lancePart ? 'lanceDrive' : this.preparing && this.prepRanged === ranged && this.move ? this.move : ranged ? this.rangedMove() : this.meleeMove();
    this.play(move);
    this.chargeContact = charging && !!this.lancePart;
    // In combat the event is the contact/release frame; previews play the whole clip.
    if (contact) { this.t = this.moveLength(move) * .48 / this.tempo; this.contactFrame = true; }
    if (!ranged) this.lunge = contact ? -1 : 0;
    if (ranged && contact && (this.throwPart || this.spec.throwKind)) this.thrown = .42;
  }
  attack(contact = false, charging = false) { this.commitAttack(false, contact, charging); }
  /** 저지: the set-spear thrust that stops a charge, a big two-handed drive with a lunge. */
  brace() {
    if (this.fell >= 0) return;
    this.preparing = false;
    this.play('braceThrust');
    this.t = 0; // from the crouch: a short sink behind the shaft, then the drive
    this.lunge = 0;
  }
  /** 창끝 돌파: while set, the rider stays couched behind his levelled lance; let go, he sits up again. */
  couch = false;
  /** 은고개 파비스: set by the view, true while the board stands planted; the figure plays taking it off the back and slinging it again. */
  planted = false;
  private pavise: THREE.Group | null = null;
  /** 거목 방벽: set by the view while the great shield stands planted (a second standing); raised high, then driven down in front. */
  wall = false;
  private wallK = 0;
  private poseWall(dt: number) {
    const { body, armL } = this;
    this.wallK = this.wall ? Math.min(1, this.wallK + dt / 0.45) : Math.max(0, this.wallK - dt / 0.35);
    const k = this.wallK;
    if (k <= 0) return;
    const e = ease(k), heave = this.wall ? Math.sin(Math.PI * clamp01(k / 0.55)) * (1 - clamp01((k - 0.55) / 0.2)) : 0; // up before it comes down
    armL.position.z += 0.3 * e; armL.position.x += 0.18 * e; // out in front of the body, across it
    armL.position.y += -0.05 * e + 0.3 * heave; // its foot just bitten into the earth, not sunk
    armL.rotation.x += -0.22 * e - 0.6 * heave; // standing upright, not leant out over the foe
    body.position.y -= 0.05 * e; body.rotation.x += 0.12 * e + 0.1 * heave; // crouched behind it, leaning in
  }
  private paviseK = 0; // 0 on the back, 1 planted in front
  private static readonly PAVISE_BACK = new THREE.Vector3(0, 0.66, -0.37);
  /** The board from the back, up over the head, and down into the ground in front (and back again); the arms carry it. */
  private posePavise(dt: number, size: number) {
    const p = this.pavise!, { body, armR, armL } = this;
    const want = this.planted ? 1 : 0;
    this.paviseK = want ? Math.min(1, this.paviseK + dt / 0.5) : Math.max(0, this.paviseK - dt / 0.6); // settles at 1 or 0, never flickering between
    const k = this.paviseK, e = ease(k);
    body.updateMatrix();
    const back = Figure.PAVISE_BACK.clone().applyMatrix4(body.matrix);
    // planted: low enough that the crossbow lies on its top rim, leaned a little back toward its bearer
    const tilt = 0.18, h = 1.05 * size, ground = new THREE.Vector3(0, 0.5 * h * Math.cos(tilt) - 0.27 * h, 0.78 * size + 0.5 * h * Math.sin(tilt));
    p.position.lerpVectors(back, ground, e);
    p.position.y += Math.sin(Math.PI * e) * 0.75 * size; // carried up over the head
    p.position.z -= Math.sin(Math.PI * e) * 0.15 * size;
    p.rotation.set((-0.06 + body.rotation.x) * (1 - e) + (Math.PI - tilt) * e, body.rotation.y * (1 - e), body.rotation.z * (1 - e));
    p.scale.setScalar(size);
    if (k > 0 && k < 1) { // both hands on its edges the whole way: up behind the head, over, and pressed down; the crossbow hangs at the hip meanwhile
      body.rotation.x += 0.22 * Math.sin(Math.PI * e) * e; // leans into the drive at the end
      body.updateMatrix();
      if (this.weapon) { this.weapon.position.set(0.3, 0.32, 0.12); this.weapon.rotation.set(1.25, 0, 0.2); }
      p.updateMatrix();
      const inv = body.matrix.clone().invert();
      const hand = (x: number) => new THREE.Vector3(x, 0.05, 0).applyMatrix4(p.matrix).applyMatrix4(inv);
      if (this.crossbowHands) this.solveGripArms(hand(0.3), hand(-0.3));
      else { const reach = -2.9 * Math.sin(Math.PI * Math.min(1, e * 1.15)) - 0.9 * e; armR.rotation.x = armL.rotation.x = reach; }
    }
  }
  /** 응수: a wide beat that throws the blow aside, a half step back, then the riposte driven straight in. */
  parry() {
    if (this.fell >= 0) return;
    this.preparing = false;
    this.play('parryRiposte');
    this.t = 0;
    this.lunge = 0;
  }
  /** 피의 도약: both axes high overhead in the air, crashing down as it lands (the view lifts the body on the arc). */
  /** 방패 쳐내기 (니코): the buckler swung hard into the one at the sword, then half a step back. */
  bucklerBash() {
    if (this.fell >= 0) return;
    this.preparing = false; this.play('bucklerBash'); this.t = 0;
  }
  /** 회전 휩쓸기 (하겐): the staff up over the head and swung flat right round with the whole body. */
  staffSpin() {
    if (this.fell >= 0) return;
    this.preparing = false; this.play('staffSpin'); this.t = 0;
  }
  /** 막대술: a blow caught flat on the shaft. */
  staffBlock() {
    if (this.fell >= 0 || this.move === 'staffSpin') return;
    this.preparing = false; this.play('staffBlock'); this.t = 0;
  }
  leapChop() {
    if (this.fell >= 0) return;
    this.preparing = false;
    this.play('leapChop');
    this.t = 0;
    this.lunge = 0;
  }
  shoot(contact = false) { this.commitAttack(true, contact); }
  get attackStyle(): Move | null { return this.move; }
  /** Took a blow: flash, get shoved back, and flinch or (with a shield) brace behind it. */
  private push(d: Push, v: number) {
    const w = this.sway, l = Math.hypot(d.x, d.z) || 1;
    w.vx += (d.x / l) * v; w.vz += (d.z / l) * v;
    const f = Math.hypot(w.vx, w.vz);
    if (f > SWAY.top) { w.vx *= SWAY.top / f; w.vz *= SWAY.top / f; }
  }
  /** One step of the body's weight on its spring. */
  private settleSway(dt: number) {
    const w = this.sway;
    for (let left = Math.min(dt, 0.25); left > 1e-6; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      w.vx += (-SWAY.k * (w.x - this.drive.x) - SWAY.c * w.vx) * h; w.vz += (-SWAY.k * (w.z - this.drive.z) - SWAY.c * w.vz) * h;
      w.x += w.vx * h; w.z += w.vz * h;
      const far = Math.hypot(w.x, w.z);
      if (far > SWAY.most) { w.x *= SWAY.most / far; w.z *= SWAY.most / far; }
    }
  }
  /** A nearby collision rattles the line without applying damage or a gameplay stun. */
  jolt() { const a = this.life * 7 + this.seed * 5; this.push({ x: Math.sin(a), z: Math.cos(a) }, 0.9); }
  /** Took a blow: pushed the way it came, by its weight; or (with a shield) braced behind it. */
  hurt(heavy: boolean, ranged = false, dir: Push = { x: 0, z: -1 }, mass = 1) {
    this.flash = ranged ? 0.72 : 1;
    this.hitDir = dir;
    this.hitSide = Math.abs(dir.x) > 0.25 ? -Math.sign(dir.x) : 0;
    this.push(dir, (heavy ? SWAY.heavy : ranged ? SWAY.shot : SWAY.light) / Math.sqrt(mass));
    if (heavy && this.step < 0) this.step = 0;
    // Shield users sometimes catch the blow on the shield; heavy hits can still break their stance.
    if (this.busy <= 0 || heavy) this.play(!ranged && this.shield && !heavy && Math.random() < 0.72 ? 'guard' : 'hit');
  }
  /** 0.244 방패 방어: a blow caught on the shield: the shield arm gives first, the body after it. */
  block(dir: Push = { x: 0, z: -1 }) {
    if (this.fell >= 0 || !this.shield) return false;
    this.hitDir = dir;
    this.push(dir, SWAY.block); this.flash = Math.max(this.flash, 0.2);
    if (this.busy <= 0) this.play('guard');
    return true;
  }
  /** Its own blow went home: the weapon hangs in what it struck for a moment before it comes free. */
  bite(seconds: number) { if (this.isAttackMove(this.move)) this.biteT = Math.max(this.biteT, seconds); }
  /** A near miss prompts an occasional quick lean-and-step, never a gameplay dodge or invulnerability. */
  evade() {
    if (this.fell >= 0 || this.busy > 0 || Math.random() > 0.38) return;
    this.hitSide = Math.random() < 0.5 ? -1 : 1;
    this.play('dodge');
  }
  /** 노잡이: the weapon put away and the shield arm swapped for a bare one (the right arm, mirrored), for a levy at an oar. */
  rower() {
    if (this.weapon) this.weapon.visible = false;
    if (this.gripWeapon) this.gripWeapon.visible = false;
    this.shield = false;
    for (const { leg } of this.legsAt) leg.visible = false; // sat on the thwart: the legs are under it, never through the hull
    if (!this.sculpted) { // drawn: both arms rebuilt empty-handed
      const key = `${this.bakeId || this.kind}rower`;
      let b = baked.get(key);
      if (!b) { b = build({ ...this.spec, shield: undefined, weapon: 'none' as Weapon }); baked.set(key, b); }
      for (const [arm, part] of [[this.armR, b.armR], [this.armL, b.armL]] as const) {
        for (const m of [...arm.children]) if (m instanceof THREE.Mesh) arm.remove(m);
        for (const [geo, mat] of [[part.solid, this.solid], [part.cloth, this.cloth]] as const) if (geo) { const m = new THREE.Mesh(geo, mat); m.castShadow = true; arm.add(m); }
      }
      return;
    }
    const bare = this.armR.children.find((c): c is THREE.Mesh => c instanceof THREE.Mesh);
    if (!bare) return;
    for (const c of [...this.armL.children]) this.armL.remove(c);
    const geo = bare.geometry.clone().scale(-1, 1, 1); this.ownedGeometry.add(geo);
    const m = new THREE.Mesh(geo, bare.material); m.castShadow = true; this.armL.add(m);
    this.armL.position.set(-this.shR.x, this.shR.y, this.shR.z);
  }
  /** Each arm at rest, shoulder to hand (its farthest point): the reach turns that onto a target, and its length is the arm's. */
  private restHand(arm: THREE.Group) {
    const d = new THREE.Vector3(0, -0.2, 0), v = new THREE.Vector3(); let far = 0;
    for (const m of arm.children) if (m instanceof THREE.Mesh) {
      const p = m.geometry.getAttribute('position');
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const l = v.lengthSq(); if (l > far) { far = l; d.copy(v); } }
    }
    return d;
  }
  private rest: [THREE.Vector3, THREE.Vector3] | null = null;
  /** The arms pointed at two spots given in the body's own units (right hand, left hand), `k` 0 letting them hang; returns
   *  where the hands really are, in the world (an arm only reaches so far), so a held thing can be laid through them. */
  reachHands(r: THREE.Vector3, l: THREE.Vector3, k = 1): [THREE.Vector3, THREE.Vector3] {
    this.rest ??= [this.restHand(this.armR), this.restHand(this.armL)];
    const q = new THREE.Quaternion(), d = new THREE.Vector3(), out: THREE.Vector3[] = [];
    for (const [arm, at, rest] of [[this.armR, r, this.rest[0]], [this.armL, l, this.rest[1]]] as const) {
      d.copy(at).sub(arm.position).normalize();
      q.setFromUnitVectors(rest.clone().normalize(), d);
      arm.quaternion.identity().slerp(q, k);
      arm.updateWorldMatrix(true, false);
      out.push(arm.localToWorld(rest.clone()));
    }
    return [out[0], out[1]];
  }
  /** The general throws its shield away: the left arm is rebuilt bare, and the body no longer braces behind it. */
  dropShield() {
    if (!this.shield || this.sculpted) return;
    this.shield = false;
    this.great = heavyMelee(this.spec.weapon) && !this.horse;
    const key = `${this.bakeId || this.kind}bare`; // its own tier and look, the shield alone gone
    let b = baked.get(key);
    if (!b) { b = build({ ...this.spec, shield: undefined }); baked.set(key, b); }
    const bare = (from: { solid: THREE.BufferGeometry | null; cloth: THREE.BufferGeometry | null }, into: THREE.Group) => {
      for (const m of [...into.children]) if (m instanceof THREE.Mesh) into.remove(m);
      for (const [geo, mat] of [[from.solid, this.solid], [from.cloth, this.cloth]] as const) {
        if (!geo) continue;
        const m = new THREE.Mesh(geo, mat);
        m.castShadow = true;
        into.add(m);
      }
    };
    bare(b.armL, this.armL);
    if (this.armShield) { this.armShield.removeFromParent(); this.armShield = null; }
    this.lostShield = true;
    this.fidgets = this.fidgets.filter((f) => f !== 'shield'); if (this.fidget?.kind === 'shield') this.fidget = null;
    if (b.gripWeapon && b.gripUpper && b.gripFore && !this.gripWeapon) { // a spear held beside a shield: the freed hand takes the shaft too
      const attach = (part: ReturnType<typeof bake>, into: THREE.Group) => bare(part, into);
      bare(b.armR, this.armR);
      this.gripWeapon = new THREE.Group(); this.gripWeapon.name = 'twohand-weapon'; attach(b.gripWeapon, this.gripWeapon); this.body.add(this.gripWeapon);
      for (const side of [1, -1]) {
        const upper = new THREE.Group(), fore = new THREE.Group(), hand = new THREE.Object3D();
        hand.position.y = GRIP_SEGMENT; attach(b.gripUpper, upper); attach(b.gripFore, fore); fore.add(hand);
        this.body.add(upper, fore); this.gripArms.push({ upper, fore, hand, side });
      }
      this.poleLow = 0; // one hand first, then both bring it level
    }
    if (this.spec.pavise) { bare(b.body, this.body); if (this.pavise) { this.root.remove(this.pavise); this.pavise = null; } this.planted = false; this.paviseK = 0; } // the board rode on its back
  }
  private fadeMats: THREE.Material[] | null = null;
  /** Gone into the ground: 0 whole, 1 nothing left. Its own copies of the paints, so no living one fades with it. */
  fadeOut(k: number, entering = false) {
    if (!this.fadeMats) {
      const own = new Map<THREE.Material, THREE.Material>();
      const mine = (m: THREE.Material) => { let c = own.get(m); if (!c) { c = m.clone(); own.set(m, c); } return c; };
      this.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map(mine) : mine(m.material);
      });
      this.fadeMats = [...own.values()];
    }
    for (const m of this.fadeMats) { m.transparent = k > 0; m.opacity = 1 - k; m.depthWrite = k < 0.02; }
    if (!entering && k > 0.3) this.root.traverse((o) => { o.castShadow = false; });
  }
  /** 도끼 부대: the shield broken. Where it was and what it was made of, for its pieces; then the arm goes bare and the man reels. */
  breakShield(): { at: THREE.Vector3; face: string; rim: string; boss: string; size: number } | null {
    if (!this.shield || this.sculpted || this.fell >= 0) return null;
    const s = this.spec;
    this.root.updateMatrixWorld(true);
    const at = this.armShield ? this.armShield.getWorldPosition(new THREE.Vector3()) : this.armL.localToWorld(new THREE.Vector3(0, -0.12, 0.3));
    const face = s.greatShield ? '#6b5434' : s.shield === 'rect' ? '#2a2b30' : s.shield === 'buckler' ? '#8a5a32' : s.trim;
    const size = (s.shield === 'buckler' ? 0.34 : s.shield === 'tower' ? (s.greatShield ? 0.94 : 0.72) : s.shield === 'rect' ? 0.66 : 0.56) * s.size;
    this.dropShield();
    this.flash = 1; this.push(this.hitDir, SWAY.heavy);
    this.play('hit');
    return { at, face, rim: s.metal ?? STEEL, boss: s.gold ? GOLD : STEEL, size };
  }
  /** 부상: went into the fight hurt — a white bandage round the head (the forehead, under any helmet's brim). */
  /** Bandage the wounded place; returns the cloth, so a picture can find where it sits. */
  bandage(where: 'head' | 'body' | 'arm' | 'leg' = 'head'): THREE.Object3D | null {
    const mat = new THREE.MeshLambertMaterial({ color: '#f2efe6', flatShading: true });
    this.ownedMaterials.add(mat);
    // an arm or a leg: wound round the limb itself, a little above its middle; a limb with no mesh of its own falls back to the head
    const limb = where === 'arm' ? this.armR : where === 'leg' ? this.legsAt[0]?.leg : where === 'body' ? this.body : null;
    let first: THREE.Object3D | null = null;
    if (limb) {
      this.root.updateMatrixWorld(true);
      // the limb's own flesh only: its direct meshes, not the shield, weapon or (for the body) the arms and head hung on it
      const box = new THREE.Box3();
      for (const ch of limb.children) if ((ch as THREE.Mesh).isMesh && !(ch as THREE.Mesh).userData.weapon) box.expandByObject(ch);
      if (!box.isEmpty()) {
        const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
        const body = where === 'body';
        const at = limb.worldToLocal(new THREE.Vector3(c.x, box.min.y + size.y * (body ? 0.45 : where.startsWith('arm') ? 0.55 : 0.6), c.z));
        const wr = limb.getWorldScale(new THREE.Vector3()).x || 1;
        // sized off the torso, so a sleeve holding a shield or a thin leg still gets a band that shows
        const torso = new THREE.Box3();
        for (const ch of this.body.children) if ((ch as THREE.Mesh).isMesh) torso.expandByObject(ch);
        const tw = torso.isEmpty() ? Math.max(size.x, size.z) : Math.max(torso.getSize(new THREE.Vector3()).x, torso.getSize(new THREE.Vector3()).z);
        // the body: wound round the outside of the torso itself (a band narrower than the torso sank out of sight inside a robe or mail)
        const r = body ? Math.max(size.x, size.z) * 0.36 / wr : tw * 0.12 / wr;
        for (const [dy, tilt] of [[0, 0.18], [r * (body ? 0.4 : 0.9), -0.12]] as const) { // two turns of cloth, crossed a little
          const band = new THREE.Mesh(new THREE.TorusGeometry(r, r * (body ? 0.12 : 0.34), 5, 14).rotateX(Math.PI / 2), mat);
          band.position.set(at.x, at.y + dy, at.z); band.rotation.z = tilt;
          limb.add(band);
          this.ownedGeometry.add(band.geometry);
          first ??= band;
        }
        return first;
      }
    }
    if (this.head && this.headGeo) {
      this.headGeo.computeBoundingBox();
      const box = this.headGeo.boundingBox!, size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
      const r = Math.max(size.x, size.z) * 0.5;
      // the box takes in any helmet's brim: a little inside it, so the cloth shows under and through the helmet's edge
      const band = new THREE.Mesh(new THREE.TorusGeometry(r * 0.84, size.y * 0.06, 5, 14).rotateX(Math.PI / 2), mat);
      band.position.set(mid.x, box.min.y + size.y * 0.46, mid.z); band.rotation.set(0.12, 0, 0.2); // slanted, as a bandage is wound
      this.head.add(band);
      this.ownedGeometry.add(band.geometry);
      return band;
    } else { // a figure built in parts: its head sits at 0.92 on the body, radius about 0.21
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.035, 5, 14).rotateX(Math.PI / 2), mat);
      band.position.set(0, this.head ? -0.02 : 0.9, 0); band.rotation.set(0.15, 0, 0.32);
      (this.head ?? this.body).add(band);
      this.ownedGeometry.add(band.geometry);
      return band;
    }
  }

  /** Down: pushed over the way the blow sent it (`force` 0 to 3: how hard). `crumble`: a heap of bones instead. */
  fall(crumble = false, dir: Push = { x: 0, z: -1 }, force = 1) {
    const l = Math.hypot(dir.x, dir.z) || 1;
    this.hitDir = { x: dir.x / l, z: dir.z / l };
    this.topple = { a: 0.06, v: 0.9 + 1.5 * Math.min(3, force) };
    this.fell = 0; this.move = null; this.preparing = false; this.contactFrame = false; this.crumble = crumble; this.flash = 1;
  }
  climb() { this.rise = 0; }

  /** Follow rung progress, so pausing on the ladder also freezes the stride. */
  onLadder(rung: number) {
    if (this.horse) return;
    const reach = Math.sin(Math.PI*rung);
    this.body.rotation.set(.18,0,.035*reach);
    this.armR.rotation.set(-1.65-.58*reach,0,.08);
    this.armL.rotation.set(-1.65+.58*reach,0,-.08);
    this.legsAt.forEach(({leg},i)=>{ leg.rotation.x=-.41+(i?-1:1)*.4*reach; });
  }
  /** Done coming in at once: a man marched in (4장 대회전) is not one climbing out of the earth. */
  settle() { if (this.rise >= 0) this.rise = 1.2; }
  /** Come ashore: up out of the shallows, no shaking loose of earth. */
  wade() { this.rise = 0; this.wading = true; }
  private wading = false;
  dispose() {
    this.neckRig?.dispose(); this.solid.dispose(); this.cloth.dispose();
    // Baked body/weapon shapes are shared. Only individually created accessories belong to this figure.
    for (const geometry of this.ownedGeometry) geometry.dispose();
    for (const material of this.ownedMaterials) material.dispose();
    this.ownedGeometry.clear(); this.ownedMaterials.clear();
  }

  /** Anatomical preview frame. Weapons, shields, banners and back equipment can be
   * baked into an arm or torso, so never use their outer extent as standing height.
   * Riders are measured from hooves to the rider's head. */
  previewBounds() {
    this.root.updateMatrixWorld(true);
    const bounds = new THREE.Box3();
    for (const child of this.body.children) if (child instanceof THREE.Mesh) bounds.union(new THREE.Box3().setFromObject(child));
    for (const {leg} of this.legsAt) bounds.union(new THREE.Box3().setFromObject(leg));
    if (this.horse) bounds.union(new THREE.Box3().setFromObject(this.horse));
    const head = this.head ? new THREE.Box3().setFromObject(this.head) : null;
    if (head && !head.isEmpty()) bounds.union(head);
    if (bounds.isEmpty()) return new THREE.Box3().setFromObject(this.root);
    // Even if a backpack or attached prop extends above the head, its height
    // does not alter the body scale. The actual head and boot/hoof are authoritative.
    if (head && !head.isEmpty()) bounds.max.y=head.max.y;
    bounds.min.y=this.previewFootY();
    return bounds;
  }

  /** Actual ground contact: hooves for riders, leg meshes for infantry, body base as fallback. */
  previewFootY() {
    this.root.updateMatrixWorld(true);
    const contact = this.horse ?? (this.legsAt.length ? null : this.body);
    const bounds = new THREE.Box3();
    if (contact === this.horse && contact) return bounds.setFromObject(contact).min.y;
    // a body on its own: only its own meshes, not what hangs from it (a bow held low reaches below the feet)
    if (contact) { for (const m of contact.children) if (m instanceof THREE.Mesh) bounds.union(new THREE.Box3().setFromObject(m)); if (!bounds.isEmpty()) return bounds.min.y; }
    for (const { leg } of this.legsAt) bounds.union(new THREE.Box3().setFromObject(leg));
    return bounds.isEmpty() ? new THREE.Box3().setFromObject(this.root).min.y : bounds.min.y;
  }

  update(dt: number, running: boolean, fighting = false, charging = false) {
    const { body, armR, armL } = this;
    this.gripFrame = null;
    const size = this.spec.size * 0.85;
    let sy = 1, sxz = 1;
    const at = this.bodyAt;
    const seat = this.sculpted ? at.y * size : this.horse ? this.seat * this.spec.size * 1.15 : 0;
    body.position.set(at.x * size, seat, at.z * size);
    if (this.horse || this.riderTurn || this.riderTurnNow) { // 바야르 on foot too: the body turns to its mark, the legs run on
      const lim = this.horse ? 1.9 : 1.7, want = Math.max(-lim, Math.min(lim, this.riderTurn));
      this.riderTurnNow += (want - this.riderTurnNow) * Math.min(1, dt * 7);
      if (!this.horse && Math.abs(this.riderTurnNow) < 1e-3 && !this.riderTurn) this.riderTurnNow = 0;
    }
    body.rotation.set(0, this.riderTurnNow, 0); // a mounted archer twists in the saddle, the horse runs straight on
    if (this.horse) { this.horse.position.set(0, 0, 0); this.horse.rotation.set(0, 0, 0); for (const l of this.legs) l.rotation.x = 0; }
    armR.position.copy(this.shR); armR.rotation.set(0, 0, 0);
    armL.position.copy(this.shL); armL.rotation.set(0, 0, 0);
    for (const { leg, hip } of this.legsAt) { leg.position.copy(hip); leg.rotation.set(0, 0, 0); }
    if (this.riderTurnNow) { // 무빙샷: only the rider's body turns, the legs stay astride the horse (or run on, under 바야르)
      const t = -this.riderTurnNow, c = Math.cos(t), sn = Math.sin(t);
      for (const { leg, hip } of this.legsAt) { leg.position.set(hip.x * c + hip.z * sn, hip.y, -hip.x * sn + hip.z * c); leg.rotation.y = t; }
    }
    if (this.weapon) { this.weapon.position.copy(this.weaponAt); this.weapon.rotation.set(0, 0, 0); }
    const head = this.head, hh = this.hhead;
    if (head) { head.position.copy(this.headAt); head.rotation.set(0, 0, 0); }
    if (hh) { hh.position.copy(this.hheadAt); hh.rotation.set(0, 0, 0); }
    this.life += dt;
    if (this.spec.throwKind) this.thrown=Math.max(0,this.thrown-dt);
    if (this.throwPart) {
      this.thrown = Math.max(0, this.thrown - dt);
      this.throwPart.visible = this.thrown <= 0;
    }

    this.flash = Math.max(0, this.flash - dt * 6);
    const glow = HIT_GLOW.on ? this.flash : 0; // a soft red, not a white blink (설정: 타격 표시)
    this.solid.emissive.setRGB(glow * 0.28, glow * 0.04, glow * 0.03);
    this.cloth.emissive.setRGB(glow * 0.28, glow * 0.04, glow * 0.03);
    this.settleSway(dt);
    if (this.lunge >= 0) {
      this.lunge += dt;
      if (this.lunge < LUNGE.time) body.position.z += Math.sin((Math.PI * this.lunge) / LUNGE.time) * LUNGE.reach;
      else this.lunge = -1;
    }

    if (this.fell >= 0) {
      this.lanceBlend = 0; this.chargeContact = false; if (this.lancePart) this.lancePart.rotation.set(0,0,0);
      this.fell += dt;
      if (this.crumble) { // the bones give way and the heap settles
        const k = ease(clamp01(this.fell / 0.35));
        sy = 1 - 0.8 * k; sxz = 1 + 0.35 * k;
        body.rotation.z = 0.4 * k;
      } else {
        const drop = ease(clamp01(this.fell / 0.5));
        if (this.horse) { // the horse goes down on its side and throws the rider
          const k = ease(clamp01(this.fell / 0.5));
          this.horse.rotation.z = (Math.PI / 2) * k;
          this.horse.position.x = -0.25 * k;
          body.position.set(0.5 * k, seat * (1 - k), -0.3 * k);
        }
        const k = drop;
        if (!this.horse) { // over about its feet, like anything tall pushed off its balance
          const t = this.topple, d = this.hitDir, flat = Math.PI / 2;
          for (let left = Math.min(dt, 0.25); left > 1e-6; left -= 1 / 120) {
            const h = Math.min(left, 1 / 120);
            t.v += TOPPLE.g * Math.sin(Math.max(0.06, t.a)) * h; t.a += t.v * h;
            if (t.a >= flat) { t.a = flat; t.v = t.v > 1.5 ? -t.v * TOPPLE.bounce : 0; }
          }
          const s = Math.sin(t.a), r1 = Math.sin(this.seed * 3.7), r2 = Math.sin(this.seed * 5.3), give = Math.sin(Math.PI * clamp01(this.fell / 0.45));
          body.quaternion.setFromAxisAngle(new THREE.Vector3(d.z, 0, -d.x), t.a).multiply(new THREE.Quaternion().setFromAxisAngle(ARM_AXIS, 0.6 * r1 * s)); // no two turn quite alike on the way down
          body.position.y += 0.1 * size * s - 0.07 * size * give; // the knees give first; lying, it rests on the ground, not half in it
          // the limbs hang back behind the fall, then drop where they are
          const lag = Math.max(-0.9, Math.min(0.9, t.v * 0.13));
          this.legsAt.forEach(({ leg }, i) => { leg.rotation.x = 0.5 * give * (i ? 0.7 : 1) + 0.3 * (i ? r2 : r1) * s; leg.rotation.z = (i ? -1 : 1) * 0.14 * s; });
          armR.rotation.x = d.z * lag - 0.25 * s; armL.rotation.x = d.z * lag - 0.2 * s;
          armR.rotation.z = -d.x * lag + (0.45 + 0.25 * r1) * s; armL.rotation.z = -d.x * lag - (0.45 + 0.25 * r2) * s;
          if (head) { head.rotation.x = -d.z * lag * 0.5 + 0.2 * s; head.rotation.z = d.x * lag * 0.5 + 0.3 * r2 * s; }
        } else {
          body.rotation.x = -(Math.PI / 2) * k;
          body.position.y += 0.12 * Math.sin(Math.PI * clamp01(this.fell / 0.5));
          armR.rotation.x = -0.72 * drop; armL.rotation.x = -0.58 * drop;
          if (head) { head.rotation.x = 0.5 * k; head.rotation.z = 0.35 * k * Math.sign(Math.sin(this.seed)); }
        }
        if (hh) hh.rotation.x = 0.6 * k;
      }
      if ((this.spec.weapon === 'swordbow' || this.spec.horseMelee) && this.citadelBlade) this.poseSwordbow(false);
      else if (this.citadelBlade) this.poseHybridWeapon();
      this.poseGripWeapon();
      this.poseBow();
      this.poseCrossbowHands();
      body.scale.set(size * sxz, size * sy, size * sxz);
      return;
    }
    if (this.rise >= 0) {
      this.rise += dt;
      const k = clamp01(this.rise / 1.2);
      if (this.wading) body.position.y = -0.45 * (1 - ease(k)); // waist-deep, then up the beach
      else {
        body.position.y = -1.1 * (1 - ease(k));
        body.rotation.z = Math.sin(this.rise * 18) * 0.12 * (1 - k); // shakes itself loose of the earth
        if (head) head.rotation.y = Math.sin(this.rise * 14) * 0.3 * (1 - k);
      }
      if (k >= 1) { this.rise = -1; this.wading = false; }
    }
    this.gait += ((running ? 1 : 0) - this.gait) * (1 - Math.exp(-dt * 13));
    const gait = this.gait;
    if (gait > .015 && this.horse) {
      // a gallop: legs reach and gather in pairs, the horse rocks nose to tail, the rider rides it
      this.phase += dt * 9 * this.tempo * this.stepRate;
      const p = this.phase;
      this.legs.forEach((l, i) => { l.rotation.x = Math.sin(p + (i < 2 ? 0 : Math.PI) + (i % 2) * 0.5) * 0.7 * gait; });
      this.horse.rotation.x = Math.sin(p) * 0.06 * gait;
      this.horse.position.y = Math.abs(Math.sin(p)) * 0.045 * gait;
      body.position.y += this.horse.position.y;
      body.rotation.x = (0.1 + Math.sin(p) * 0.05) * gait;
      if (hh) hh.rotation.x = Math.sin(p + 0.8) * 0.16; // the neck pumps against the rock of the body
      if (head) head.rotation.x = -body.rotation.x * 0.6; // the rider keeps eyes ahead
    } else if (gait > .015) {
      // a waddling trot: hop on each step, rock side to side, lean in, arms swinging
      // (a figure with its own legs walks on them: only a slight rise on each step and a little sway)
      this.phase += dt * 11 * this.tempo * this.stepRate;
      const legged = this.legsAt.length > 0;
      body.position.y += Math.abs(Math.sin(this.phase)) * (legged ? 0.012 : 0.04) * gait;
      body.rotation.z = Math.sin(this.phase) * (legged ? 0.025 : 0.045) * gait;
      body.rotation.x = (legged ? 0.045 : 0.08) * gait;
      armR.rotation.x = -Math.sin(this.phase) * (this.ranged ? .09 : .25) * gait;
      armL.rotation.x = Math.sin(this.phase) * (this.shield || this.ranged ? .12 : .35) * gait;
      // legs stride against the arms: the right leg back as the right arm comes forward
      this.legsAt.forEach(({ leg }, i) => { leg.rotation.x = (i ? -1 : 1) * Math.sin(this.phase) * (this.sculpted ? .55 : .45) * gait; });
      if (legged) {
        body.rotation.y += Math.sin(this.phase) * 0.07 * gait; // the hips turn with each stride
        armL.rotation.z = -0.06 * gait; armR.rotation.z = 0.06 * gait; // arms clear of the body
      }
      if (head) { // the head stays level and looking ahead, nodding a little with the steps
        head.rotation.y = -(body.rotation.y - this.riderTurnNow) * 0.8;
        head.rotation.x = -body.rotation.x * 0.7 + Math.sin(this.phase * 2) * 0.04;
      }
    } else {
      this.phase %= Math.PI * 2;
      // standing: breathing, the weight going from foot to foot, the hips turning a little, the arms easing with it;
      // big enough to read from the battle camera, each on its own clock so a line never moves as one
      const calm = 1 - this.stance, T = this.life * this.tempo, sd = this.seed, mount = this.horse ? 0.3 : 1;
      const b = Math.sin(T * 1.9 + sd), w = Math.sin(T * 0.55 + sd * 1.7);
      sy *= 1 + b * 0.008 * calm;
      body.position.y += b * 0.008 * calm;
      const shift = w * 0.03 * calm * mount;
      body.position.x += shift;
      body.rotation.z += w * 0.04 * calm * mount;
      body.rotation.y += Math.sin(T * 0.37 + sd * 2.3) * 0.08 * calm;
      for (const { leg } of this.legsAt) { leg.rotation.z -= w * 0.04 * calm * mount; leg.position.x -= shift / size; } // the feet stay put
      armL.rotation.z += (-0.04 - b * 0.05) * calm; armR.rotation.z += (0.04 + b * 0.05) * calm;
      armR.rotation.x += Math.sin(T * 0.8 + sd) * 0.07 * calm;
      if (head) head.rotation.x += -b * 0.04 * calm;
    }

    // the head glances about now and then while standing; ahead when moving or fighting
    if (head) {
      this.lookIn -= dt;
      if (this.lookIn <= 0) {
        this.lookIn = 1.5 + Math.random() * 3.5;
        this.lookTo = Math.random() < 0.35 ? 0 : (Math.random() - 0.5) * 1.1;
      }
      const to = running || fighting || this.ready > 0.5 ? 0 : this.lookTo; // ready: eyes on the foe
      this.look += (to - this.look) * Math.min(1, dt * 5);
      head.rotation.y += this.look;
    }
    // a standing horse tosses its head now and then
    if (hh && !running) {
      hh.rotation.x = Math.sin(this.life * 1.3 + this.seed) * 0.04;
      if (this.toss < 0 && (this.tossIn -= dt) <= 0) { this.toss = 0; this.tossIn = 4 + Math.random() * 7; }
      if (this.toss >= 0) {
        this.toss += dt;
        const k = clamp01(this.toss / 0.8);
        hh.rotation.x -= 0.25 * Math.sin(Math.PI * k);
        hh.rotation.y = Math.sin(k * Math.PI * 3) * 0.18 * (1 - k);
        if (k >= 1) this.toss = -1;
      }
    }

    // fighting stance: knees bent, weight shifting foot to foot, weapon up and ready
    this.stance += ((fighting && !running ? 1 : 0) - this.stance) * Math.min(1, dt * 6);
    if (this.stance > 0.01) {
      this.fightT += dt * this.tempo;
      const f = this.fightT, s = this.seed, st = this.stance;
      body.position.y += st * (this.spec.weapon==='crossbow' && this.ranged ? -.018 : (-0.03 + Math.abs(Math.sin(f * 6 + s)) * 0.035));
      body.position.x += st * Math.sin(f * 1.4 + s) * 0.08;
      body.rotation.y += st * Math.sin(f * 0.9 + s) * 0.18;
      body.rotation.z += st * Math.sin(f * 1.4 + s) * -0.05;
      body.rotation.x += st * 0.08;
      sy *= 1 - st * 0.012;
      const weapon = this.spec.backSword && this.great ? 'greatsword' : this.spec.weapon;
      const heavy = weapon === 'axe' || weapon === 'bigaxe' || weapon === 'warhammer' || weapon === 'axes' || weapon === 'greatsword' || weapon === 'halberd';
      const polearm = weapon === 'spear' || weapon === 'pike' || weapon === 'staff';
      if (!this.ranged) {
        // Polearms stay extended to control distance; heavy weapons sit lower and load the rear shoulder.
        armR.rotation.x += st * (polearm ? 0.22 : heavy ? 0.12 : 0.35 + Math.sin(f * 3 + s) * 0.08);
        if (polearm) armR.position.z += st * 0.035;
        if (heavy) { body.rotation.x += st * 0.045; body.position.y -= st * 0.012; }
      } else if (weapon === 'bow' || weapon === 'longbow' || weapon === 'swordbow') {
        // Archers keep the bow arm forward and the drawing hand back, rather than using a melee guard.
        armL.rotation.x += st * 0.28;
        armR.rotation.x -= st * (weapon === 'longbow' ? 0.2 : 0.14);
        body.rotation.x -= st * 0.035;
      }
      armL.rotation.x += st * (this.shield ? 0.25 : this.ranged ? 0.08 : 0.15);
      if (this.shield) { armL.position.z += st * 0.06; armL.position.y += st * 0.025; }
      if (this.lostShield && !this.ranged && !this.horse && !this.twoHandGrip) { // no shield to stand behind: weapon shoulder forward, the free hand drawn back and low
        this.bareArm += (1 - this.bareArm) * Math.min(1, dt * 4);
        const k = this.bareArm * st;
        body.rotation.y -= 0.38 * k; if (head) head.rotation.y += 0.38 * k;
        armL.rotation.x += 0.45 * k; armL.rotation.z -= 0.28 * k; armL.position.z -= 0.05 * k;
      }
      if (head) { head.rotation.x += st * (heavy ? 0.07 : 0.1); head.rotation.y -= st * Math.sin(f * 0.9 + s) * 0.14; } // eyes on the foe
      if (hh) hh.rotation.x += st * Math.sin(f * 2.4 + s) * 0.1;
    }

    // ready, not yet fighting: knees bent, weapon and shield up, bouncing lightly; at ease the weapon leans back
    this.ready += ((!running && !fighting ? this.alert : 0) - this.ready) * Math.min(1, dt * 2.5);
    {
      const r = this.ready * (1 - this.stance), sd = this.seed;
      if (r > 0.01) {
        body.position.y += r * (-0.025 + Math.abs(Math.sin(this.life * 3.2 + sd)) * 0.012);
        body.rotation.x += r * 0.07;
        if (!this.ranged) armR.rotation.x += r * 0.3;
        armL.rotation.x += r * (this.shield ? 0.22 : this.ranged ? 0.25 : 0.1);
        if (this.shield) armL.position.z += r * 0.04;
        if (head) head.rotation.x += r * 0.06;
      }
      if (!this.ranged && !running) armR.rotation.x -= (1 - this.ready) * (1 - this.stance) * 0.12;
    }
    this.fidgetPose(dt, running, fighting, sy);
    sy = this.fidgetSy;
    if (this.cape) { // the cape stirs while standing and streams out behind a run
      const T = this.life * this.tempo;
      this.cape.rotation.x = running ? 0.55 + Math.sin(this.phase * 2) * 0.1 : 0.05 + Math.sin(T * 1.3 + this.seed) * 0.07 + Math.sin(T * 2.9 + this.seed * 2) * 0.04 + this.stance * 0.08;
      this.cape.rotation.z = Math.sin(T * 0.9 + this.seed) * 0.05;
    }

    if (this.couch && this.fell < 0 && this.move !== 'lanceCouch') this.play('lanceCouch');
    if (this.move) {
      if (this.preparing && this.retreatingPose) {
        this.t = Math.max(0, this.t - dt * 2.5);
        
      }
      if (!this.preparing && !this.contactFrame && this.move) {
        const len = this.moveLength(this.move) / this.tempo;
        // after the blow lands: follow through and recover at the striker's own pace, not in a blink
        const held = this.biteT > 0 ? 0.15 : 1; this.biteT = Math.max(0, this.biteT - dt);
        this.t += held * (this.isAttackMove(this.move) && this.attackGap > 0 && this.t >= .48 * len ? dt * (.52 * len) / this.recoveryFor(this.move) : dt);
        if (this.couch && this.move === 'lanceCouch') this.t = Math.min(this.t, 0.4 * len); // held down behind the lance for the whole ride
      }
      this.contactFrame = false;
      const k = clamp01((this.t * this.tempo) / this.moveLength(this.move));
      if (this.twoHandGrip) this.gripFrame = { move: this.move, k };
      // Five readable beats within the existing move duration: load, accelerate, impact, follow-through, recover.
      const wind = ease(clamp01(k / 0.28)) * (1 - ease(clamp01((k - 0.3) / 0.12)));
      const strike = ease(clamp01((k - 0.28) / 0.2)) * (1 - ease(clamp01((k - 0.58) / 0.14)));
      const follow = ease(clamp01((k - 0.48) / 0.14)) * (1 - ease(clamp01((k - 0.82) / 0.18)));
      const recover = ease(clamp01((k - 0.76) / 0.24));
      const squash = () => { sy *= 1 - 0.025 * wind + 0.018 * strike; sxz *= 1 + 0.012 * wind; };
      const restR = armR.rotation.x, restL = armL.rotation.x;
      const mirror = dualWeapon(this.spec.weapon) && this.strikeHand === -1 && ['chop','sweep','upper','stab','deepStab'].includes(this.move);
      const mbase = mirror ? {r:armR.rotation.clone(),l:armL.rotation.clone(),rp:armR.position.clone(),lp:armL.position.clone(),body:body.rotation.clone(),x:body.position.x,headY:head?.rotation.y} : null;
      switch (this.move) {
        case 'chop': // lift high, drop through the target, then let the heavy blade carry past the body
          armR.rotation.x = -1.1 * wind + 1.6 * strike - 0.22 * follow;
          armR.rotation.z += 0.08 * follow;
          body.position.z += 0.26 * strike + 0.07 * follow - 0.06 * wind;
          body.rotation.x += 0.2 * strike - 0.1 * wind - 0.07 * follow;
          body.rotation.y -= 0.12 * follow;
          if (head) head.rotation.x += 0.22 * strike - 0.12 * wind - 0.05 * follow;
          squash();
          break;
        case 'sweep': // hips lead the cut; shoulders and blade continue a fraction after the torso
          armR.rotation.x = 1.35 * Math.min(1, k * 4) * (1 - ease(clamp01((k - 0.75) / 0.25))) - 0.12 * follow;
          armR.rotation.y = 1.1 * wind - 1.4 * strike - 0.18 * follow;
          body.rotation.y += 0.45 * wind - 0.55 * strike + 0.16 * follow;
          body.rotation.z += 0.045 * follow;
          if (head) head.rotation.y -= (0.45 * wind - 0.55 * strike) * 0.6 + 0.08 * follow;
          body.position.z += 0.18 * strike + 0.045 * follow;
          squash();
          break;
        case 'upper': // carry the blade upward from the feet (no rise off the ground), then settle the shoulders
          armR.rotation.x = 2.2 * wind - 0.5 * strike - 0.16 * follow;
          body.position.z += 0.2 * strike + 0.04 * follow;
          body.rotation.x += 0.15 * wind - 0.1 * strike - 0.06 * follow;
          if (head) head.rotation.x += 0.1 * wind - 0.18 * strike - 0.04 * follow;
          squash();
          break;
        case 'stab': // draw the point back, drive from the rear foot, then absorb the extension
          armR.rotation.x = 1.3 * Math.min(1, k * 4) * (1 - ease(clamp01((k - 0.7) / 0.3))) - 0.1 * follow;
          if (this.sculpted) body.position.z += 0.16 * strike - 0.05 * wind;
          else armR.position.z += -0.12 * wind + 0.38 * strike - 0.04 * follow;
          body.position.z += 0.2 * strike + 0.04 * follow - 0.05 * wind;
          body.rotation.x += 0.14 * strike - 0.055 * follow;
          if (head) head.rotation.x += 0.14 * strike - 0.04 * follow;
          squash();
          break;
        case 'deepStab': // pull the point back, sink the hips, then drive forward off the rear foot
          armR.rotation.x = 0.95 * wind - 0.82 * strike - 0.12 * follow;
          armR.position.z += -0.08 * wind + 0.18 * strike - 0.035 * follow;
          body.position.z += 0.32 * strike + 0.055 * follow - 0.07 * wind;
          body.position.y -= 0.045 * wind;
          body.rotation.x += 0.2 * strike - 0.06 * wind - 0.07 * follow;
          if (this.legsAt[0]) this.legsAt[0].leg.rotation.x -= 0.28 * strike;
          if (this.legsAt[1]) this.legsAt[1].leg.rotation.x += 0.18 * wind;
          if (head) head.rotation.x += 0.16 * strike;
          squash();
          break;
        case 'lanceCouch': { // 창끝 돌파: lance couched level under the arm, shield up before the chest, the rider folded low over the neck
          const on = ease(clamp01(k / 0.3)) * (1 - ease(clamp01((k - 0.5) / 0.5)));
          armR.rotation.x = -0.62 * on; // as a lance drive at its height, held there
          armL.rotation.x = restL - 0.9 * on;
          body.rotation.x += 0.36 * on;
          body.position.z += 0.16 * on;
          body.position.y -= 0.09 * on;
          if (head) head.rotation.x -= 0.25 * on; // eyes up along the lance
          if (hh) hh.rotation.x -= 0.2 * on; // the horse's head stretched out at the gallop
          break;
        }
        case 'parryRiposte': { // 응수: blade up and swept wide across (the beat), body back and turned away; then the point straight in
          const beat = ease(clamp01(k / 0.16)) * (1 - ease(clamp01((k - 0.34) / 0.12)));
          const lunge = ease(clamp01((k - 0.4) / 0.14)) * (1 - ease(clamp01((k - 0.74) / 0.26)));
          armR.rotation.x = -1.25 * beat + 1.5 * lunge;
          armR.rotation.y = -1.45 * beat;
          armR.position.z += 0.38 * lunge;
          armL.rotation.x = restL - 1.5 * beat + 0.9 * lunge; armL.rotation.z += 0.5 * lunge; // the dagger up to catch, then back behind
          body.rotation.y += 0.7 * beat - 0.55 * lunge;
          body.position.z += -0.18 * beat + 0.5 * lunge;
          body.position.y -= 0.1 * lunge;
          body.rotation.x += -0.12 * beat + 0.1 * lunge;
          if (this.legsAt[0]) this.legsAt[0].leg.rotation.x -= 0.65 * lunge;
          if (this.legsAt[1]) this.legsAt[1].leg.rotation.x += 0.3 * beat + 0.42 * lunge;
          if (head) head.rotation.y += -0.5 * beat + 0.45 * lunge;
          squash();
          break;
        }
        case 'staffThrust': // 막대: the step in behind the drive, the hips square to the foe
          body.position.z += -0.08 * wind + 0.3 * strike + 0.06 * follow;
          body.rotation.y += -0.2 * wind + 0.25 * strike;
          body.rotation.x += 0.1 * strike - 0.05 * wind;
          if (this.legsAt[0]) this.legsAt[0].leg.rotation.x -= 0.45 * strike;
          if (this.legsAt[1]) this.legsAt[1].leg.rotation.x += 0.25 * strike;
          squash();
          break;
        case 'staffSwing': // the hips wind to the right and unwind through the swing, the shoulders a beat after
          body.rotation.y += 0.55 * wind - 0.65 * strike - 0.2 * follow;
          body.position.z += 0.15 * strike + 0.04 * follow;
          body.rotation.z += 0.05 * strike;
          if (head) head.rotation.y -= 0.3 * wind - 0.4 * strike;
          if (this.legsAt[0]) this.legsAt[0].leg.rotation.x -= 0.25 * strike;
          squash();
          break;
        case 'staffLow': { // down into the knees for the sweep at the ankles, then up again
          const low = Math.max(wind * 0.5, strike, follow * 0.8);
          body.position.y -= 0.09 * low;
          body.rotation.y += 0.5 * wind - 0.7 * strike - 0.2 * follow;
          body.rotation.x += 0.18 * strike;
          body.position.z += 0.1 * strike;
          if (this.legsAt[0]) this.legsAt[0].leg.rotation.x -= 0.5 * low;
          if (this.legsAt[1]) this.legsAt[1].leg.rotation.x += 0.35 * low;
          sy *= 1 - 0.03 * low;
          break;
        }
        case 'staffSpin': { // 회전 휩쓸기: raised, then the whole body turns once round with the staff flat across the chest
          const turn = ease(clamp01((k - 0.24) / 0.56)), crouch = Math.sin(Math.PI * clamp01((k - 0.18) / 0.7));
          body.rotation.y += Math.PI * 2 * turn - 0.4 * wind;
          body.position.y -= 0.1 * crouch;
          body.rotation.x += 0.08 * crouch;
          if (this.legsAt[0]) this.legsAt[0].leg.rotation.x -= 0.35 * crouch;
          if (this.legsAt[1]) this.legsAt[1].leg.rotation.x += 0.35 * crouch;
          sy *= 1 - 0.05 * crouch;
          break;
        }
        case 'staffBlock': { // the shaft up flat and the body rocked back by the blow
          const g = Math.sin(Math.PI * k);
          body.position.z -= 0.1 * g; body.rotation.x -= 0.1 * g;
          if (head) head.rotation.x -= 0.08 * g;
          break;
        }
        case 'bucklerPunch': { // 니코: the left shoulder turns in and the buckler's rim is punched into the face, the sword held back
          const on = Math.min(1, k * 5) * (1 - recover);
          armL.rotation.x = restL - 1.35 * on; armL.position.z += 0.22 * strike; armL.position.x += 0.1 * strike;
          armR.rotation.x = restR + 0.35 * on;
          body.rotation.y += -0.3 * wind + 0.45 * strike;
          body.position.z += 0.18 * strike;
          if (this.legsAt[1]) this.legsAt[1].leg.rotation.x -= 0.35 * strike;
          squash();
          break;
        }
        case 'bucklerBash': { // 방패 쳐내기: coiled low, a big swing of the buckler with a lunge behind it, then half a step back
          const on = Math.min(1, k * 4) * (1 - recover), back = Math.sin(Math.PI * clamp01((k - 0.6) / 0.4));
          armL.rotation.x = restL - 1.5 * on; armL.rotation.y += -0.6 * wind + 0.5 * strike;
          armL.position.z += 0.32 * strike; armL.position.x += 0.14 * strike;
          armR.rotation.x = restR + 0.4 * on;
          body.rotation.y += -0.6 * wind + 0.8 * strike;
          body.position.z += -0.08 * wind + 0.42 * strike - 0.2 * back;
          body.position.y -= 0.08 * wind + 0.04 * strike;
          body.rotation.x += 0.14 * strike - 0.06 * wind;
          if (this.legsAt[1]) this.legsAt[1].leg.rotation.x -= 0.6 * strike;
          if (this.legsAt[0]) this.legsAt[0].leg.rotation.x += 0.3 * strike - 0.3 * back;
          sy *= 1 - 0.05 * wind + 0.03 * strike;
          break;
        }
        case 'fencerLunge': { // 결투검: side-on, the off hand up behind, the point driven home off a long front step, then back on guard
          const on = Math.min(1, k * 6) * (1 - recover);
          armR.rotation.x = 1.5 * on - 0.08 * follow;
          armR.position.z += -0.1 * wind + 0.34 * strike - 0.05 * follow;
          armL.rotation.x = restL + 1.0 * on; armL.rotation.z += 0.55 * on; // the dagger hand raised behind for balance
          body.rotation.y += -0.55 * on;
          body.position.z += 0.46 * strike + 0.08 * follow - 0.06 * wind;
          body.position.y -= 0.09 * strike + 0.03 * wind;
          body.rotation.x += 0.1 * strike - 0.03 * wind;
          if (this.legsAt[0]) this.legsAt[0].leg.rotation.x -= 0.62 * strike + 0.1 * follow;
          if (this.legsAt[1]) this.legsAt[1].leg.rotation.x += 0.42 * strike;
          if (head) head.rotation.y += 0.45 * on; // the eyes stay on the foe while the shoulders turn
          squash();
          break;
        }
        case 'fencerFlick': { // a short quick thrust from the wrist, hardly a step
          const on = Math.min(1, k * 7) * (1 - recover);
          armR.rotation.x = 1.4 * on;
          armR.position.z += -0.06 * wind + 0.24 * strike;
          armL.rotation.x = restL + 0.7 * on; armL.rotation.z += 0.4 * on;
          body.rotation.y += -0.4 * on;
          body.position.z += 0.14 * strike;
          if (head) head.rotation.y += 0.32 * on;
          if (this.legsAt[0]) this.legsAt[0].leg.rotation.x -= 0.2 * strike;
          break;
        }
        case 'leapChop': { // 피의 도약: knees tucked, both axes raised high in the air, then down together as it lands
          const up = ease(clamp01(k / 0.3)) * (1 - ease(clamp01((k - 0.4) / 0.1)));
          const down = ease(clamp01((k - 0.38) / 0.12)) * (1 - ease(clamp01((k - 0.72) / 0.28)));
          armR.rotation.x = -2.2 * up + 1.25 * down;
          armL.rotation.x = restL - 2.7 * up - 0.8 * down;
          body.rotation.x += -0.22 * up + 0.4 * down;
          body.position.z += 0.18 * down;
          if (this.legsAt[0]) this.legsAt[0].leg.rotation.x -= 0.7 * up;
          if (this.legsAt[1]) this.legsAt[1].leg.rotation.x -= 0.4 * up - 0.3 * down;
          if (head) head.rotation.x += -0.15 * up + 0.25 * down;
          sy *= 1 - 0.12 * down; sxz *= 1 + 0.06 * down; // the landing: down into the knees
          break;
        }
        case 'braceThrust': // 저지: sink low behind the planted shaft, both hands on it, then drive it up into the oncoming chest
          armL.rotation.x = restL - 1.15 * wind - 0.55 * strike - 0.2 * follow;
          armL.position.z += 0.06 * wind + 0.12 * strike;
          armR.rotation.x = 1.15 * wind - 1.05 * strike - 0.2 * follow;
          armR.position.z += -0.1 * wind + 0.24 * strike - 0.04 * follow;
          body.position.y -= 0.22 * wind + 0.06 * strike;
          body.position.z += 0.5 * strike + 0.12 * follow - 0.18 * wind;
          body.rotation.x += 0.12 * strike - 0.24 * wind - 0.04 * follow;
          if (this.legsAt[0]) this.legsAt[0].leg.rotation.x -= 0.4 * wind + 0.25 * strike;
          if (this.legsAt[1]) this.legsAt[1].leg.rotation.x += 0.32 * wind + 0.12 * strike;
          if (head) head.rotation.x += 0.2 * strike - 0.1 * wind;
          sy *= 1 - 0.06 * wind + 0.03 * strike; sxz *= 1 + 0.03 * wind;
          break;
        case 'spearSweep': // turn the hips first, then sweep the shaft across the front
          armR.rotation.x = 0.75 * wind + 0.35 * strike - 0.1 * follow;
          armR.rotation.y = 0.85 * wind - 1.15 * strike - 0.16 * follow;
          body.rotation.y += -0.38 * wind + 0.72 * strike - 0.14 * follow;
          body.position.z += 0.12 * strike + 0.035 * follow;
          if (head) head.rotation.y += 0.3 * wind - 0.48 * strike + 0.07 * follow;
          squash();
          break;
        case 'lanceDrive': // rider folds low and drives the lance with the horse's forward momentum
          armR.rotation.x = 0.72 * wind - 0.62 * strike - 0.12 * follow;
          body.position.z += 0.34 * strike + 0.055 * follow - 0.08 * wind;
          body.rotation.x += 0.28 * strike - 0.12 * wind - 0.07 * follow;
          body.position.y -= 0.045 * strike;
          if (head) head.rotation.x += 0.2 * strike - 0.08 * wind;
          if (hh) hh.rotation.x -= 0.12 * strike;
          squash();
          break;
        case 'lanceSweep': // a mounted side pass: the rider twists across the saddle without losing the lance grip
          armR.rotation.x = 0.55 * wind + 0.22 * strike - 0.12 * follow;
          armR.rotation.y = 0.95 * wind - 1.25 * strike - 0.18 * follow;
          body.rotation.y += -0.5 * wind + 0.82 * strike - 0.16 * follow;
          body.rotation.x += 0.12 * strike - 0.05 * follow;
          if (head) head.rotation.y -= 0.42 * strike + 0.07 * follow;
          if (hh) hh.rotation.y += 0.18 * strike;
          squash();
          break;
        case 'heavySpin': { // heavy weapon: broad wind-up, hips lead, then a weighty follow-through
          const follow = Math.sin(Math.PI * clamp01((k - 0.48) / 0.52));
          armR.rotation.x = -0.8 * wind + 1.2 * strike - 0.28 * follow;
          armR.rotation.y = 1.0 * wind - 1.55 * strike - 0.24 * follow;
          body.rotation.y += -0.62 * wind + 0.95 * strike + 0.2 * follow;
          body.rotation.x += 0.18 * strike - 0.08 * follow;
          body.position.z += 0.16 * strike + 0.055 * follow;
          if (head) head.rotation.y -= 0.35 * strike + 0.08 * follow;
          sy *= 1 - 0.02 * wind + 0.01 * follow;
          sxz *= 1 + 0.01 * wind;
          break;
        }
        case 'shoot': {
          const crossbow = this.spec.weapon === 'crossbow';
          const long = this.spec.weapon === 'longbow';
          body.rotation.x -= (crossbow ? 0.1 : 0.14) * Math.sin(Math.PI * k);
          body.position.z -= (crossbow ? 0.045 : 0.08) * strike;
          if (this.spec.throwKind || this.spec.weapon === 'javelins') {
            if ((this.throwPart || this.spec.throwKind) && k >= .48 && k < .75) {
              this.thrown = Math.max(this.thrown, .24);
              if(this.throwPart) this.throwPart.visible = false;
            }
            armR.rotation.x = -1.7 * wind + 1.35 * strike + 0.7 * follow;
            armR.position.z += -.11 * wind + .16 * strike;
            body.rotation.y += -.35 * wind + .4 * strike;
            body.position.z += .12 * strike;
            armL.rotation.x = -.25 * wind + .22 * follow;
          } else if (crossbow) {
            // Settle the stock against the shoulder; the release is a compact mechanical kick.
            armL.rotation.x = armR.rotation.x = -0.28 - 0.15 * wind + 0.09 * strike;
            body.rotation.y += 0.035 * strike;
          } else {
            // Bow arm stays extended while the drawing arm pulls back, then both soften on release.
            armL.rotation.x = -0.45 - 0.25 * wind + 0.08 * follow;
            armR.rotation.x = -0.4 - (long ? 0.34 : 0.24) * wind + 0.18 * strike;
            armR.position.z -= (long ? .25 : .18) * wind;
            armR.rotation.y = 0.12 * wind - 0.08 * strike;
            body.rotation.y += -0.12 * wind + 0.16 * strike;
          }
          if (head) head.rotation.x += 0.14 * Math.sin(Math.PI * k) - 0.12 * strike;
          break;
        }
        case 'shootBrace': { // lower and brace; longbows draw farther, crossbows stay compact
          const crossbow = this.spec.weapon === 'crossbow';
          body.position.y -= 0.075 * Math.sin(Math.PI * k);
          body.rotation.x -= 0.12 * wind;
          armL.rotation.x = crossbow ? -0.35 : -0.5 - .22 * wind;
          armR.rotation.x = crossbow ? 0.42 + 0.08 * Math.sin(Math.PI * k) : -0.18 - (this.spec.weapon === 'longbow' ? 0.38 : 0.28) * Math.sin(Math.PI * k);
          body.position.z -= (crossbow ? 0.05 : 0.1) * strike;
          if (head) head.rotation.x += 0.08 * wind - 0.15 * strike;
          break;
        }
        case 'shootTwist': { // rotate the archer's shoulders into the shot; a crossbow pivots as one braced unit
          const crossbow = this.spec.weapon === 'crossbow';
          body.rotation.y += -0.34 * wind + 0.46 * strike;
          armL.rotation.x = crossbow ? -0.35 : -0.5 - .18 * wind;
          armR.rotation.x = crossbow ? 0.4 : -0.16 - 0.26 * Math.sin(Math.PI * k);
          armR.rotation.y = crossbow ? 0 : 0.28 * wind - 0.18 * strike;
          if (head) head.rotation.y += 0.2 * wind - 0.28 * strike;
          body.position.z -= 0.06 * strike;
          break;
        }
        case 'hit': {
          const recoil = k < 0.25 ? ease(k / 0.25) : 1 - ease((k - 0.25) / 0.75), d = this.hitDir; // it gives, then gathers itself
          body.rotation.x += d.z * 0.1 * recoil;
          body.rotation.z -= d.x * 0.1 * recoil;
          body.rotation.y += this.hitSide * 0.12 * recoil;
          body.position.y -= 0.02 * recoil;
          armR.rotation.z -= this.hitSide * 0.16 * recoil;
          armL.rotation.z += this.hitSide * 0.12 * recoil;
          if (head) { head.rotation.x += d.z * 0.12 * recoil; head.rotation.z -= d.x * 0.1 * recoil; }
          if (hh) hh.rotation.x -= 0.35 * recoil;
          break;
        }
        case 'dodge': {
          const slip = Math.sin(Math.PI * k);
          body.position.x += this.hitSide * 0.13 * slip;
          body.rotation.z -= this.hitSide * 0.3 * slip;
          body.rotation.y += this.hitSide * 0.16 * slip;
          body.position.y -= 0.035 * slip;
          armR.rotation.z += this.hitSide * 0.12 * slip;
          armL.rotation.z += this.hitSide * 0.08 * slip;
          if (this.legsAt.length) this.legsAt.forEach(({ leg }, i) => { leg.rotation.z += this.hitSide * (i ? -0.12 : 0.18) * slip; });
          if (head) head.rotation.z -= this.hitSide * 0.12 * slip;
          break;
        }
        case 'guard': { // turn the shield toward the incoming blow and tuck behind its rim
          const g = Math.sin(Math.PI * k);
          armL.position.z += 0.2 * g; armL.position.y += 0.12 * g; armL.position.x += 0.14 * g;
          armL.rotation.x -= 0.32 * g;
          armL.rotation.y += this.hitSide * 0.12 * g;
          body.position.y -= 0.065 * g;
          body.position.z -= 0.035 * g;
          body.rotation.x += 0.14 * g;
          body.rotation.z += this.hitSide * 0.08 * g;
          if (head) { head.rotation.x += 0.2 * g; head.rotation.z += this.hitSide * 0.08 * g; }
          break;
        }
        case 'cheer':
          // no hop: the body stays on the ground, only the arm goes up
          armR.rotation.x = -0.6 * Math.sin(Math.PI * k);
          armR.position.y += 0.25 * Math.sin(Math.PI * k);
          if (head) head.rotation.x -= 0.35 * Math.sin(Math.PI * k);
          if (hh) hh.rotation.x -= 0.3 * Math.sin(Math.PI * k);
          break;
        case 'block':
          body.position.y -= 0.06 * Math.sin(Math.PI * k);
          armL.position.z += 0.15 * Math.sin(Math.PI * k);
          armL.position.x += 0.12 * Math.sin(Math.PI * k);
          break;
      }
      // Weight travels through the planted legs and hips before the heavy weapon follows.
      if (this.great && (this.move === 'chop' || this.move === 'sweep' || this.move === 'upper' || this.move === 'heavySpin')) {
        const over = this.move === 'chop' || this.move === 'upper';
        body.rotation.y += (over ? .22 : .52) * wind - (over ? .20 : .56) * strike - .14 * follow;
        body.rotation.x += -.20 * wind + .24 * strike + .10 * follow;
        body.position.y -= .035 * wind + .078 * strike + .03 * follow;
        body.position.z += .09 * strike - .04 * wind;
        body.rotation.z += .08 * wind - .09 * strike;
        this.legsAt.forEach(({leg},i) => { leg.rotation.z += (i ? .12 : -.12) * (wind+strike*.8); leg.rotation.x += (i ? -.22 : .27) * strike; });
        if (head) head.rotation.y -= .22 * wind - .22 * strike;
      } else if (this.twoHandGrip && poleMelee(this.spec.weapon) && (this.move === 'stab' || this.move === 'deepStab' || this.move === 'spearSweep')) {
        body.position.y -= .03 * wind + .045 * strike;
        body.rotation.x += -.06 * wind + .09 * strike;
      }
      // Feet catch up after the upper body: a short planted step and a small counter-shift sell the weight.
      if (this.legsAt.length && !this.ranged && !this.horse) {
        this.legsAt.forEach(({ leg }, i) => {
          const lead = i === 0 ? 1 : -0.62;
          leg.rotation.x += lead * (0.16 * strike - 0.07 * follow) + (i === 0 ? -0.035 : 0.025) * recover;
        });
      }
      if (this.horse && !this.ranged) {
        this.horse.rotation.x += 0.035 * wind - 0.075 * strike + 0.035 * follow;
        this.horse.position.y += 0.018 * strike;
      }
      // Recovery is deliberately soft; it eases the weapon arm and shoulders back rather than snapping at k=1.
      if (recover > 0 && this.move !== 'hit' && this.move !== 'guard') {
        armR.rotation.z += 0.035 * Math.sin(Math.PI * recover);
        body.rotation.z += 0.018 * Math.sin(Math.PI * recover) * Math.sign(this.seed || 1);
      }
      const restBlend = Math.max(recover, 1 - ease(clamp01(k / .12)));
      if (restBlend > 0) {
        armR.rotation.x += (restR - armR.rotation.x) * restBlend;
        armL.rotation.x += (restL - armL.rotation.x) * restBlend;
      }
      if (mbase) {
        const {r:baseR,l:baseL,rp:baseRP,lp:baseLP,body:baseBody,x:baseX,headY:baseHeadY}=mbase;
        const dr=[armR.rotation.x-baseR.x,armR.rotation.y-baseR.y,armR.rotation.z-baseR.z], dl=[armL.rotation.x-baseL.x,armL.rotation.y-baseL.y,armL.rotation.z-baseL.z];
        const pr=armR.position.clone().sub(baseRP), pl=armL.position.clone().sub(baseLP);
        armR.rotation.set(baseR.x+dl[0],baseR.y-dl[1],baseR.z-dl[2]);
        armL.rotation.set(baseL.x+dr[0],baseL.y-dr[1],baseL.z-dr[2]);
        armR.position.copy(baseRP).add(new THREE.Vector3(-pl.x,pl.y,pl.z));
        armL.position.copy(baseLP).add(new THREE.Vector3(-pr.x,pr.y,pr.z));
        body.rotation.y=2*baseBody.y-body.rotation.y; body.rotation.z=2*baseBody.z-body.rotation.z;
        body.position.x=2*baseX-body.position.x;
        if (head && baseHeadY !== undefined) head.rotation.y=2*baseHeadY-head.rotation.y;
      }
      if (k >= 1 || (this.retreatingPose && k <= 0)) { this.move = null; this.preparing = this.retreatingPose = false; }
    }
    const w = this.sway;
    { // what hangs from the body comes after it
      const ax = THREE.MathUtils.clamp(w.vz * 0.05, -0.3, 0.3), az = THREE.MathUtils.clamp(-w.vx * 0.05, -0.3, 0.3);
      armR.rotation.x += ax; armL.rotation.x += ax; armR.rotation.z += az; armL.rotation.z += az;
    }
    if (this.step >= 0) { // a heavy blow: a foot goes out the way it was pushed, the other after it
      this.step += dt;
      const d = this.hitDir;
      this.legsAt.forEach(({ leg }, i) => { const q = Math.sin(Math.PI * clamp01((this.step - i * 0.12) / (SWAY.step - 0.12))); leg.rotation.x -= d.z * 0.5 * q; leg.rotation.z += d.x * 0.35 * q; });
      if (this.step >= SWAY.step) this.step = -1;
    }
    if (this.horse) this.horse.position.z = body.position.z - at.z * size; // the horse goes with the rider's lunge, knock and thrust
    if (!this.sculpted) {
      // A shoulder may reach a little but cannot be pulled away from the torso.
      // Inward movement for two-handed grips is retained.
      for (const [arm, joint] of [[armR, this.shR], [armL, this.shL]] as const) {
        arm.position.z = THREE.MathUtils.clamp(arm.position.z, joint.z - .10, joint.z + .12);
        arm.position.y = THREE.MathUtils.clamp(arm.position.y, joint.y - .10, joint.y + .10);
      }
    }
    if (this.lancePart) {
      const impact = this.chargeContact && this.move === 'lanceDrive';
      const target = charging || impact || this.couch ? 1 : 0; // 창끝 돌파: couched level for the whole ride
      this.lanceBlend += (target - this.lanceBlend) * Math.min(1, dt * 12);
      if (!impact) this.chargeContact = false;
      // The shaft pivots at the gauntlet, independent of the shoulder.
      // +Y is the upright spear axis, +Z is the animal's forward direction.
      const melee = !impact && (this.move === 'stab' || this.move === 'lanceDrive' || this.move === 'lanceSweep');
      const normal = melee ? .95 * Math.sin(Math.PI * clamp01(this.t * this.tempo / this.moveLength(this.move!))) : .03;
      const pitch = normal * (1 - this.lanceBlend) + (Math.PI / 2 - .08) * this.lanceBlend;
      this.lancePart.rotation.x = pitch - armR.rotation.x - body.rotation.x;
      this.lancePart.rotation.y = -armR.rotation.y * this.lanceBlend;
    }
    if (this.horse && this.shield && this.fell < 0) { this.armL.rotation.y -= 0.6; this.armL.position.x -= 0.02; } // a rider's shield turned out along the horse's flank, never through its neck
    if (this.weapon) this.poseWeapon(dt);
    if (this.citadelBlade) this.poseHybridWeapon();
    this.poseGripWeapon();
    this.poseBow();
    this.poseCrossbowHands();
    if (head && !this.sculpted) {
      head.rotation.x = THREE.MathUtils.clamp(head.rotation.x, -.28, .28);
      head.rotation.z = THREE.MathUtils.clamp(head.rotation.z, -.16, .16);
    }
    { // leaning about its feet; a rider only from the saddle up, and less
      const k = this.horse ? 0.5 : 1;
      body.rotation.x += w.z * k; body.rotation.z -= w.x * k;
      if (head) { head.rotation.x -= THREE.MathUtils.clamp(w.vz * 0.035, -0.16, 0.16); head.rotation.z += THREE.MathUtils.clamp(w.vx * 0.035, -0.16, 0.16); } // the head is the last to follow
    }
    body.scale.set(size * sxz, size * sy, size * sxz);
    if (this.pavise) this.posePavise(dt, size);
    if (this.wall || this.wallK > 0) this.poseWall(dt);
  }

  /** Model-space bow grip, two string segments sharing the nock, and elbow-linked hands.
   * Align the weapon to the unit's facing, independent of the decorative torso sway. */
  private poseBow() {
    const bow=this.bowPart;
    if (!bow) return;
    const hybrid=this.spec.weapon==='swordbow'||!!this.spec.horseMelee, stowed=hybrid && this.citadelBlend>0;
    const grip=(arm: THREE.Group)=>CANONICAL_HAND.clone().applyQuaternion(arm.quaternion).add(arm.position);
    const shot=!stowed && this.fell<0 && this.move && ['shoot','shootBrace','shootTwist'].includes(this.move);
    const k=shot?clamp01(this.t*this.tempo/this.moveLength(this.move!)+1e-8):0;
    const lift=shot?ease(clamp01(k/.16))*(1-ease(clamp01((k-.74)/.26))):0;
    const draw=shot?ease(clamp01((k-.08)/.31))*(1-ease(clamp01((k-.48)/.09))):0;
    const radius=this.spec.weapon==='longbow'?.70:hybrid?.46:.50;
    const height=.035;
    // 측면 사격 자세: the shoulders turn side-on to the mark (left one forward) and the head turns back to it,
    // so the bow stands out ahead and the drawing hand stops in front of the chest rather than inside it
    const twist=shot?.62*lift:0;
    if (twist) { this.body.rotation.y+=twist; if (this.head) this.head.rotation.y-=twist*.9; }
    // aimed where the archer looks: the unit's facing turned by its twist toward the mark (무빙샷, 바야르 on foot), not the way its legs run
    const turnQ=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),this.riderTurnNow);
    const toBody=(v:THREE.Vector3)=>v.applyQuaternion(turnQ).applyQuaternion(this.body.quaternion.clone().invert());
    if (!stowed) {
      const rest=grip(this.armL), aim=toBody(new THREE.Vector3(-.05,.79,this.spec.weapon==='longbow'?.74:.68));
      const neutral=this.armL.quaternion.clone(), target=new THREE.Quaternion().setFromEuler(new THREE.Euler(-.04,0,0));
      target.premultiply(turnQ).premultiply(this.body.quaternion.clone().invert());
      bow.position.copy(rest).lerp(aim,lift);
      bow.quaternion.copy(neutral).slerp(target,lift);
      // at ease a tall bow would stand with its lower tip in the earth: lean its top forward, just enough that the tip clears the ground
      if (!this.horse && lift < 1) {
        const ground = (.06 - this.body.position.y) / this.spec.size, base = bow.quaternion.clone(), q = new THREE.Quaternion(), x = new THREE.Vector3(1, 0, 0);
        const low = (a: number) => { q.copy(base).multiply(new THREE.Quaternion().setFromAxisAngle(x, a)); return Math.min(new THREE.Vector3(0, -radius, -.1).applyQuaternion(q).y, new THREE.Vector3(0, -radius, 0).applyQuaternion(q).y) + bow.position.y; };
        let tilt = 0; while (tilt < 1.4 && low(tilt) < ground) tilt += .05;
        // the coarse step alone made the bow jump a notch at a time as the idle breath bobbed the body: home in on the exact lean between the last two steps
        if (tilt > 0 && tilt < 1.4) { let lo = tilt - .05, hi = tilt; for (let i = 0; i < 8; i++) { const mid = (lo + hi) / 2; if (low(mid) < ground) lo = mid; else hi = mid; } tilt = hi; }
        if (tilt) bow.quaternion.copy(base).multiply(new THREE.Quaternion().setFromAxisAngle(x, tilt * (1 - lift)));
      }
    }
    const end=new THREE.Vector3(0,height,-.28-(this.spec.weapon==='longbow'?.14:.1)*draw); // a short visible draw: the nock stays out in front of the chest
    for(let i=0;i<2;i++){
      const tip=new THREE.Vector3(0,i?radius:-radius,-.28), d=end.clone().sub(tip), len=d.length();
      const line=this.bowStrings[i]; line.position.copy(tip).lerp(end,.5);line.quaternion.setFromUnitVectors(ARM_AXIS,d.normalize());line.scale.set(1,len,1);
    }
    if(this.heldArrow){this.heldArrow.visible=!!shot && k>=.08 && k<.48;this.heldArrow.position.copy(end);}
    if (!shot || lift<.001 || this.gripArms.length!==2) return;
    // One hand is exactly on the central grip. The other follows the nock until release, then follows through to the cheek.
    this.armR.visible=this.armL.visible=false;
    const nock=end.clone().applyQuaternion(bow.quaternion).add(bow.position);
    const released=toBody(new THREE.Vector3(.12,.8,.3));
    const right=k>=.08&&k<.48?nock:grip(this.armR).lerp(k<.48?nock:released,lift);
    for(const arm of this.gripArms){
      arm.upper.visible=arm.fore.visible=true;
      const shoulder=arm.side===1?this.shR:this.shL, hand=arm.side===1?right:bow.position;
      const delta=hand.clone().sub(shoulder), distance=Math.max(.001,delta.length()), along=delta.clone().divideScalar(distance);
      const bend=new THREE.Vector3(arm.side,-.55,-.4);bend.addScaledVector(along,-bend.dot(along)).normalize();
      const length=Math.max(.225,distance*.5+.012), elbow=shoulder.clone().lerp(hand,.5).addScaledVector(bend,Math.sqrt(Math.max(0,length*length-distance*distance*.25)));
      for(const [part,from,to] of [[arm.upper,shoulder,elbow],[arm.fore,elbow,hand]] as const){
        const v=to.clone().sub(from), l=Math.max(.001,v.length());part.position.copy(from);part.quaternion.setFromUnitVectors(ARM_AXIS,v.divideScalar(l));part.scale.set(1,l/GRIP_SEGMENT,1);
      }
    }
  }

  /** Both hands stay on the crossbow: the right at the trigger, the left under the fore-end (the right lets go to span it on a reload). */
  private poseCrossbowHands() {
    // 흑철 성채: the crossbow before the greatsword comes out is a two-hand one too, both hands on the stock, never floating before the belly
    const citadel = !this.weapon && !!this.citadelXbow && this.citadelBlend === 0 && this.spec.weapon === 'crossbow' && !this.spec.hipSword && !this.sculpted && this.gripArms.length === 2;
    if ((!this.crossbowHands && !citadel) || this.fell >= 0) return;
    const w = this.weapon ?? this.citadelXbow!;
    const on = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(w.quaternion).add(w.position);
    const natural = (arm: THREE.Group) => CANONICAL_HAND.clone().applyQuaternion(arm.quaternion).add(arm.position);
    const right = on(-.3, .0, .03).lerp(natural(this.armR), this.crossbowReload * .8), left = on(-.3, .0, .17);
    this.solveGripArms(right, left);
  }

  /** Two elbow-linked segments per arm, from each shoulder to a hand point in body space. */
  private solveGripArms(right: THREE.Vector3, left: THREE.Vector3) {
    this.armR.visible = this.armL.visible = false;
    for (const arm of this.gripArms) {
      arm.upper.visible = arm.fore.visible = true;
      const shoulder = arm.side === 1 ? this.shR : this.shL, hand = arm.side === 1 ? right : left;
      const delta = hand.clone().sub(shoulder), distance = Math.max(.001, delta.length()), along = delta.clone().divideScalar(distance);
      const bend = new THREE.Vector3(arm.side, -.6, -.2); bend.addScaledVector(along, -bend.dot(along)).normalize();
      const length = Math.max(.225, distance * .5 + .012), elbow = shoulder.clone().lerp(hand, .5).addScaledVector(bend, Math.sqrt(Math.max(0, length * length - distance * distance * .25)));
      for (const [part, from, to] of [[arm.upper, shoulder, elbow], [arm.fore, elbow, hand]] as const) {
        const v = to.clone().sub(from), l = Math.max(.001, v.length());
        part.position.copy(from); part.quaternion.setFromUnitVectors(ARM_AXIS, v.divideScalar(l)); part.scale.set(1, l / GRIP_SEGMENT, 1);
      }
    }
  }

  /** Both gauntlets target the same weapon's shaft/grip. Two short elbow-linked
   * arm segments solve to these points, so neither hand can slip during a swing. */
  private poseGripWeapon() {
    const active = this.twoHandGrip;
    if (!this.gripWeapon && !this.gripArms.length) return;
    this.armR.visible = this.armL.visible = !active;
    for (const arm of this.gripArms) arm.upper.visible = arm.fore.visible = active;
    const weapon = this.gripWeapon ?? (active ? this.citadelBlade : null);
    if (!weapon) return;
    // a spearman at ease carries his spear upright in one hand; with a foe near (or fighting) both hands bring it down level
    const staff = staffMelee(this.spec.weapon);
    const poleNow = active && (poleMelee(this.spec.weapon) || staff);
    const lowered = poleNow ? Math.max(this.stance, this.ready, this.gripFrame ? 1 : 0) : 1;
    this.poleLow = this.gripFrame ? 1 : this.poleLow + (lowered - this.poleLow) * 0.18; // a thrust takes both hands at once
    const carrying = poleNow && this.poleLow < 0.5;
    if (poleNow) { this.armL.visible = carrying; for (const arm of this.gripArms) if (arm.side !== 1) arm.upper.visible = arm.fore.visible = !carrying; }
    if (!active) {
      // Shield-bearers still wield their weapon one-handed until a shield is discarded.
      weapon.position.copy(CANONICAL_HAND).applyQuaternion(this.armR.quaternion).add(this.armR.position);
      weapon.quaternion.copy(this.armR.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),-.3));
      return;
    }
    const pole = poleMelee(this.spec.weapon) || staff;
    const carry = staff ? STAFF_CARRY : POLE_CARRY, guard = staff ? STAFF_REST : POLE_REST;
    const lo = ease(clamp01(this.poleLow)), rest: GripPose = pole ? carry.map((c, i) => c + (guard[i] - c) * lo) as unknown as GripPose : HEAVY_REST;
    const frame = this.gripFrame;
    const poses = frame ? (staff ? STAFF_POSES : pole ? POLE_POSES : HEAVY_POSES)[frame.move] : undefined;
    let a = rest, b = rest, k = 0;
    if (poses && frame) {
      let i = 0;
      while (i < 3 && frame.k > GRIP_KEYS[i+1]) i++;
      a = poses[i]; b = poses[i+1]; k = ease(clamp01((frame.k-GRIP_KEYS[i])/(GRIP_KEYS[i+1]-GRIP_KEYS[i])));
    }
    const x = a[0]+(b[0]-a[0])*k, y = a[1]+(b[1]-a[1])*k, z = a[2]+(b[2]-a[2])*k;
    weapon.position.set(x,y,z);
    const dir = new THREE.Vector3(a[3]+(b[3]-a[3])*k,a[4]+(b[4]-a[4])*k,a[5]+(b[5]-a[5])*k).normalize();
    if (poses && frame && !(staff && (frame.move === 'staffSpin' || frame.move === 'staffBlock' || frame.move === 'staffLow'))) {
      // At contact, compensate for the torso twist/lean so the weapon actually
      // points toward the opponent, not off to the side of the visual hit.
      const contact = 1-ease(clamp01(Math.abs(frame.k-.48)/.16));
      if (contact > 0) {
        const aim = new THREE.Vector3(0,pole ? .02 : -.12,1).applyQuaternion(this.body.quaternion.clone().invert()).normalize();
        dir.lerp(aim,contact).normalize();
      }
    }
    weapon.quaternion.setFromUnitVectors(ARM_AXIS,dir);
    // The lead hand sits nearer the point on a polearm; the other hand sits
    // below the right hand on a sword/axe/hammer, on the very same shaft.
    const leftOffset = dir.clone().multiplyScalar(staff ? .38 : pole ? .20 : -.16); // a staff: the hands well apart
    for (let pass=0;pass<2;pass++) {
      for (const arm of this.gripArms) {
        if (carrying && arm.side !== 1) continue;
        const shoulder = arm.side === 1 ? this.shR : this.shL;
        const delta = weapon.position.clone().add(arm.side === 1 ? new THREE.Vector3() : leftOffset).sub(shoulder);
        const d = delta.length();
        if (d > .54) weapon.position.addScaledVector(delta,-(d-.54)/d);
      }
    }
    for (const arm of this.gripArms) {
      if (carrying && arm.side !== 1) continue; // the left hand is off the shaft
      const shoulder = arm.side === 1 ? this.shR : this.shL;
      const hand = weapon.position.clone();
      if (arm.side !== 1) hand.add(leftOffset);
      const delta = hand.clone().sub(shoulder), distance = Math.max(.001,delta.length()), along = delta.clone().divideScalar(distance);
      const bend = new THREE.Vector3(arm.side,-.5,-.18);
      bend.addScaledVector(along,-bend.dot(along)).normalize();
      const length = Math.max(.225,distance*.5+.012);
      const elbow = shoulder.clone().addScaledVector(delta,.5).addScaledVector(bend,Math.sqrt(Math.max(0,length*length-distance*distance*.25)));
      const segment = (group: THREE.Group, from: THREE.Vector3, to: THREE.Vector3) => {
        const v=to.clone().sub(from), l=Math.max(.001,v.length());
        group.position.copy(from); group.quaternion.setFromUnitVectors(ARM_AXIS,v.divideScalar(l)); group.scale.set(1,l/GRIP_SEGMENT,1);
      };
      segment(arm.upper,shoulder,elbow); segment(arm.fore,elbow,hand);
    }
  }

  private poseHybridWeapon() {
    if (this.spec.weapon === 'swordbow' || this.spec.horseMelee) this.poseSwordbow();
    else this.poseCitadel();
  }

  /** The bow is slung over the left shoulder, then the right hand extracts the sword.
   * The exact same path is played backward on sheathing. Both weapons stay visible, never teleport. */
  private poseSwordbow(animateArms = true) {
    const bow = this.citadelXbow!, blade = this.citadelBlade!, k = this.citadelBlend;
    const r = this.armR, l = this.armL;
    const handOffset = new THREE.Vector3(0, -.12, .20);
    const grip = (arm: THREE.Group) => handOffset.clone().applyQuaternion(arm.quaternion).add(arm.position);
    const reach = (arm: THREE.Group, target: THREE.Vector3, strength: number) => {
      const dir = target.clone().sub(arm.position);
      if (dir.lengthSq() < .00001) return;
      const desired = new THREE.Quaternion().setFromUnitVectors(handOffset.clone().normalize(), dir.normalize());
      arm.quaternion.slerp(desired, clamp01(strength));
    };
    // slung flat across the back (the bow's plane along the back, not standing out from it like a fin), close against it
    const backBow = new THREE.Vector3(-.06, .6, -.34);
    const backBowQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, -.65, 'ZYX'));
    const backSword = new THREE.Vector3(.2, .85, -.29);
    const backSwordQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI - .43));
    const sling = ease(clamp01(k / .43));
    const draw = ease(clamp01((k - .38) / .62));
    const withdraw = ease(clamp01(draw / .52));
    const swingSword = ease(clamp01((draw - .42) / .58));
    const extracted = backSword.clone().addScaledVector(new THREE.Vector3(0, -1, 0).applyQuaternion(backSwordQ), .45 * withdraw);
    if (animateArms && k > 0 && k < 1) {
      const swing = Math.sin(Math.PI * sling);
      const leftTarget = grip(l).lerp(backBow, sling).add(new THREE.Vector3(-.18 * swing, .18 * swing, 0));
      reach(l, leftTarget, Math.sin(Math.PI * clamp01(k / .67)));
      const rightTarget = extracted.clone().lerp(grip(r), swingSword);
      reach(r, rightTarget, Math.sin(Math.PI * clamp01((k - .15) / .85)));
      this.body.rotation.y += .13 * Math.sin(Math.PI * k);
    }
    // Stay on the hand while swinging, and slide onto the back only at the end.
    const dock = ease(clamp01((sling - .52) / .48));
    bow.position.copy(grip(l)).lerp(backBow, dock);
    bow.quaternion.copy(l.quaternion).slerp(backBowQ, sling);
    // Slide clear of the sheath along its axis before turning toward the right hand.
    blade.position.copy(extracted).lerp(grip(r), swingSword);
    blade.quaternion.copy(backSwordQ).slerp(r.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -.25))), swingSword);
  }

  /** Continuous reversible swap: sling the crossbow, reach over the shoulder and draw the sword. */
  private poseCitadel() {
    const xbow = this.citadelXbow!, blade = this.citadelBlade!, k = this.citadelBlend;
    const arm = this.armR, l = this.armL;
    const mid = Math.sin(Math.PI * k);
    const hip = !!this.spec.hipSword; // 니코: the crossbow hooked at the back of the right hip, the short sword drawn across from the left
    if (hip && k > 0 && k < 1) {
      const reach = Math.sin(Math.PI * clamp01((k - 0.2) / 0.8));
      arm.rotation.set(0.55 * reach, -0.95 * reach, 0.1 * reach); // down and across to the left hip
      l.rotation.x = 0.25 * mid;
      this.body.rotation.y += 0.28 * mid; // the left hip turned back to meet the hand
    } else if (k > 0 && k < 1) {
      // Crossbow is lowered first; the right hand then reaches above the shoulder for the sword.
      const reach = Math.sin(Math.PI * clamp01((k - .25) / .75));
      arm.rotation.set(-1.65 * reach + .25 * mid, -.45 * reach, .40 * reach);
      l.rotation.x = .38 * mid;
      this.body.rotation.y -= .17 * mid;
    }
    if(k===0 && this.spec.weapon==='crossbow' && this.move==='shoot'){
      const shot=clamp01(this.t*this.tempo/this.moveLength(this.move));
      const reload=ease(clamp01((shot-.56)/.15))*(1-ease(clamp01((shot-.86)/.14)));
      arm.rotation.x=-.70+.62*reload;l.rotation.x=-.70+.25*reload;
      arm.position.z-=.09*reload;
    }
    const hand = new THREE.Vector3(0, -.12, .20).applyEuler(arm.rotation).add(arm.position);
    const handQ = new THREE.Quaternion().setFromEuler(arm.rotation);
    // Crossbow stays visible on a sling at the opposite hip while the blade is drawn.
    const xb = ease(clamp01(k / .36));
    xbow.position.copy(hand).lerp(hip ? new THREE.Vector3(.12, .62, -.3) : new THREE.Vector3(-.14, .43, -.23), xb);
    if(this.spec.throwKind) xbow.visible=this.thrown<=0 && (this.throwAvailable||k<.25);
    xbow.quaternion.copy(handQ).slerp(new THREE.Quaternion().setFromEuler(hip ? new THREE.Euler(.15, Math.PI / 2, .25) : new THREE.Euler(.95, 0, -.7)), xb);
    if (k === 0 && this.spec.weapon === 'crossbow' && this.move === 'shoot') xbow.quaternion.setFromEuler(new THREE.Euler(0, arm.rotation.y, arm.rotation.z)); // the arms come up, the bolt stays level at the foe
    if (hip) xbow.position.add(new THREE.Vector3(.27 * (1 - xb), 0, 0).applyQuaternion(xbow.quaternion)); // 니코 holds the light crossbow one-handed: its stock in that hand, at that side, not across the belly
    const draw = ease(clamp01((k - .32) / .68));
    if (hip) { // out of the scabbard at the left hip, point down, then swept up across into the guard
      blade.position.set(-.25, .5, .1).lerp(hand, draw); // sheathed: exactly in the scabbard, the hilt standing out of its mouth
      blade.position.z += .14 * Math.sin(Math.PI * draw);
      blade.quaternion.setFromEuler(new THREE.Euler(.35, 0, Math.PI - .1)).slerp(handQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -.25))), draw);
      return;
    }
    blade.position.set(-.15, .96, -.36).lerp(hand, draw);
    blade.position.y += .33 * Math.sin(Math.PI * draw);
    blade.position.z -= .12 * Math.sin(Math.PI * draw);
    blade.quaternion.setFromEuler(new THREE.Euler(0, 0, Math.PI + .55)).slerp(handQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -.25))), draw);
  }

  private fidgetSy = 1;
  /** Now and then, while it waits at ease, one small thing: its own kind of fidget, a second or two long. */
  private fidgetPose(dt: number, running: boolean, fighting: boolean, sy: number) {
    this.fidgetSy = sy;
    const idle = !running && !fighting && !this.move && this.ready < 0.3 && this.rise < 0 && this.fell < 0;
    if (!this.fidget) {
      if (!idle || (this.fidgetIn -= dt) > 0) return;
      this.fidgetIn = 5 + Math.random() * 10;
      this.fidget = { kind: this.fidgets[Math.floor(Math.random() * this.fidgets.length)], t: 0, side: Math.random() < 0.5 ? -1 : 1 };
    }
    const f = this.fidget;
    f.t += dt * (idle ? 1 : 4); // called away: it finishes quickly
    const k = clamp01(f.t / FIDGET_LEN[f.kind]);
    if (k >= 1) { this.fidget = null; return; }
    const g = Math.sin(Math.PI * k); // in and out
    const hold = ease(clamp01(k / 0.25)) * (1 - ease(clamp01((k - 0.75) / 0.25))); // in, a while, out
    const { body, armR, armL } = this, head = this.head;
    switch (f.kind) {
      case 'plant': { // lift the shaft and thump it down
        const up = k < 0.6 ? ease(k / 0.6) : 1 - ease(clamp01((k - 0.6) / 0.12));
        armR.position.y += 0.07 * up;
        armR.rotation.x -= 0.15 * up;
        if (k > 0.72 && k < 0.92) body.position.y -= 0.02 * Math.sin((Math.PI * (k - 0.72)) / 0.2);
        break;
      }
      case 'shoulder': // the blade rests on the shoulder a moment
        armR.rotation.x -= 0.75 * hold;
        armR.rotation.z += 0.15 * hold;
        if (head) head.rotation.y += 0.2 * hold * f.side;
        break;
      case 'shield': // shift the shield on the arm
        armL.position.z += 0.07 * g;
        armL.rotation.x += 0.25 * g;
        armL.rotation.y += 0.3 * Math.sin(Math.PI * 2 * k) * g;
        body.rotation.y -= 0.1 * g;
        break;
      case 'string': // raise the bow and try the string
        armL.rotation.x += 0.7 * hold;
        armR.rotation.x += 0.5 * hold;
        armR.position.z -= 0.07 * hold * Math.abs(Math.sin(k * Math.PI * 4));
        if (head) head.rotation.y -= 0.2 * hold;
        break;
      case 'check': // lift the crossbow and look it over (poseWeapon raises it)
        if (head) head.rotation.x += 0.15 * hold;
        break;
      case 'lookback': // a look over the shoulder
        if (head) head.rotation.y += 1.0 * hold * f.side;
        body.rotation.y += 0.35 * hold * f.side;
        break;
      case 'stretch':
        body.rotation.x -= 0.14 * hold;
        armL.rotation.z -= 0.35 * hold; armR.rotation.z += 0.35 * hold;
        if (head) head.rotation.x -= 0.25 * hold;
        this.fidgetSy = sy * (1 + 0.03 * hold);
        break;
      case 'shuffle': // a half step in place, a little turn; a horse paws the ground
        if (this.horse && this.legs.length) {
          this.legs[0].rotation.x = -0.7 * Math.abs(Math.sin(k * Math.PI * 3)) * g;
          if (this.hhead) this.hhead.rotation.x += 0.15 * g;
        } else {
          this.legsAt.forEach(({ leg }, i) => { const half = i ? clamp01(k * 2 - 1) : clamp01(k * 2); leg.rotation.x -= 0.4 * Math.sin(Math.PI * half); });
          body.position.y += 0.015 * Math.abs(Math.sin(Math.PI * 2 * k));
          body.rotation.y += 0.25 * g * f.side;
        }
        break;
    }
  }
  private get checking() { return this.fidget?.kind === 'check' ? Math.sin(Math.PI * clamp01(this.fidget.t / FIDGET_LEN.check)) : 0; }

  /** A model's weapon: the moves above tip the right arm as if the weapon stood up from a hand held out in front. */
  private poseWeapon(dt: number) {
    const { armR, armL } = this, w = this.weapon!;
    const k = this.move ? clamp01((this.t * this.tempo) / this.moveLength(this.move)) : 0;
    const wind = ease(clamp01(k / 0.28)) * (1 - ease(clamp01((k - 0.3) / 0.12)));
    const strike = ease(clamp01((k - 0.28) / 0.2)) * (1 - ease(clamp01((k - 0.58) / 0.14)));
    const follow = ease(clamp01((k - 0.48) / 0.14)) * (1 - ease(clamp01((k - 0.82) / 0.18)));
    if (this.twoHanded) {
      // a crossbow comes up to the shoulder, pointed ahead, while fighting and through each shot; the bolt kicks it back
      const shooting = this.move === 'shoot' || this.move === 'shootBrace' || this.move === 'shootTwist', blow = !!this.move && this.move !== 'hit' && this.move !== 'cheer';
      this.aim += (Math.max(this.stance, this.ready * 0.45, this.checking * 0.7, shooting || blow ? 1 : 0) - this.aim) * Math.min(1, dt * 8);
      armR.rotation.y = 0;
      const a = ease(this.aim);
      armR.rotation.x = armR.rotation.x * (1 - a) - 0.7 * a;
      armL.rotation.x = armL.rotation.x * (1 - a) - 0.7 * a;
      w.rotation.y = this.aimYaw * a;
      w.position.y += 0.16 * a + 0.1 * this.paviseK * this.paviseK; // 은고개: laid on the planted pavise's rim
      if (!this.crossbowHands) w.position.z += 0.30 * a; // a model's crossbow: shouldered, the stock out ahead of the chest, never through the body
      this.crossbowReload = 0;
      if (shooting) {
        const reload = ease(clamp01((k-.56)/.15))*(1-ease(clamp01((k-.86)/.14)));
        this.crossbowReload = reload;
        w.position.z -= this.crossbowHands ? .03*strike+.02*reload : .07*strike+.08*reload; w.position.y -= .09*reload;
        w.rotation.x = -.18*strike-.40*reload;
        armR.rotation.x += .62*reload; armR.position.z -= .09*reload;
        armL.rotation.x += .25*reload;
      }
      w.rotation.z = 0.35 * Math.sin(Math.PI * 2 * clamp01((this.fidget?.t ?? 0) / FIDGET_LEN.check)) * this.checking; // turned in the hands, looked over
      return;
    }
    // the arm hangs at the side: reach forward with it and turn the weapon in the hand for the rest of the tilt
    let tilt = armR.rotation.x, arm = tilt > 0 ? -0.6 * tilt : 1.2 * tilt;
    if (this.move === 'shoot' && this.spec.weapon === 'javelins') {
      // a throw: drawn back over the shoulder, then the arm comes through and lets go
      arm = -2.6 * wind - 1.0 * strike - 0.2 * follow;
      tilt = 1.25;
      if (k > 0.5 && this.thrown <= 0) this.thrown = 0.7;
    } else if (this.move === 'braceThrust') {
      // the point starts low by the ground, butt braced, then rises level-to-up as it is driven home
      arm += 0.55 * wind - 0.6 * strike - 0.1 * follow;
      tilt += 0.15 * wind + 0.95 * strike + 0.5 * follow;
    } else if (this.move === 'lanceCouch') {
      arm += -0.55 * ease(clamp01(k / 0.3)) * (1 - ease(clamp01((k - 0.5) / 0.5))); // the lance level, point out ahead
    } else if (this.move === 'parryRiposte') {
      // the blade across, edge out, for the beat; then level and point first for the riposte
      const lunge = ease(clamp01((k - 0.4) / 0.14)) * (1 - ease(clamp01((k - 0.74) / 0.26)));
      arm += -0.7 * lunge;
      w.rotation.z = -1.1 * ease(clamp01(k / 0.16)) * (1 - ease(clamp01((k - 0.34) / 0.12)));
    } else if (this.move === 'fencerLunge' || this.move === 'fencerFlick') {
      // the rapier held level, point first, the whole length of the arm behind it
      arm += 0.25 * wind - 0.7 * strike - 0.08 * follow;
    } else if (this.move === 'stab' || this.move === 'deepStab' || this.move === 'lanceDrive') {
      // a thrust: draw the weapon back, then drive it level through the shoulder and torso
      arm += (this.move === 'lanceDrive' ? 0.28 : 0.35) * wind - 0.55 * strike - 0.08 * follow;
    } else if (this.move === 'spearSweep' || this.move === 'lanceSweep') {
      arm += 0.22 * wind - 0.38 * strike - 0.08 * follow;
      w.rotation.y = this.move === 'lanceSweep' ? -0.7 * strike - 0.12 * follow : -0.55 * strike - 0.1 * follow;
    }
    armR.rotation.x = arm;
    w.rotation.x = tilt - arm;
    this.thrown = Math.max(0, this.thrown - dt);
    w.visible = this.thrown <= 0;
  }
}


