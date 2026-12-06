// Every balance number lives here. Distances are in tiles, times in seconds.
export type UnitKind = 'conscript' | 'spearman' | 'crossbow' | 'heroRally' | 'heroWall' | 'skeleton' | 'charger';

export interface UnitStats {
  name: string;
  hp: number;
  dmg: number;
  cooldown: number;
  range: number; // 1 = neighbouring tile
  speed: number; // tiles per second
  ranged?: boolean;
  antiCharge?: boolean;
  charge?: boolean;
}

export const UNITS: Record<UnitKind, UnitStats> = {
  conscript: { name: '해안 징집병', hp: 40, dmg: 6, cooldown: 1.2, range: 1, speed: 1.1 },
  spearman: { name: '창병', hp: 60, dmg: 9, cooldown: 1.3, range: 1, speed: 1.0, antiCharge: true },
  crossbow: { name: '석궁병', hp: 35, dmg: 15, cooldown: 2.8, range: 4, speed: 1.0, ranged: true },
  heroRally: { name: '함성의 장수', hp: 160, dmg: 14, cooldown: 1.1, range: 1, speed: 1.2 },
  heroWall: { name: '방패의 장수', hp: 200, dmg: 10, cooldown: 1.2, range: 1, speed: 1.1 },
  skeleton: { name: '망자 병사', hp: 45, dmg: 8, cooldown: 1.4, range: 1, speed: 0.8 },
  charger: { name: '망자 돌격병', hp: 45, dmg: 10, cooldown: 1.2, range: 1, speed: 2.0, charge: true },
};

export const PROMOTIONS: Partial<Record<UnitKind, UnitKind[]>> = { conscript: ['spearman', 'crossbow'] };

export const BATTLE = {
  islandRadius: 6,
  houses: 4,
  houseHp: 60,
  tileCap: 3, // units per tile, so a one-tile path lets only a few fight at once
  aggro: 3, // tiles an ally strays from its post to fight; enemies notice allies this far away
  slowMo: 0.2,
  waves: [6, 10, 16],
  firstWave: 6, // seconds before the first fog appears
  waveBreak: 6, // seconds after a wave is cleared before the next fog
  spawnEvery: 0.35,
  fogWarning: 10,
  fogLingers: 4, // seconds the fog stays after the first enemy steps out
  fogDamageTaken: 0.5,
  chargeHitMul: 2, // a charger's first blow
  chargeStun: 1.5, // ...unless it runs into a spearman
  spearVsChargeMul: 2,
  heightRange: 1, // extra range per level a shooter stands above its target
  heightDmg: 0.25, // extra damage per level above
};

export const SKILLS = {
  rally: { name: '함성', cooldown: 20, duration: 6, radius: 3, dmgMul: 1.5 },
  wall: { name: '방패벽', cooldown: 20, duration: 5, takenMul: 0.4 },
};

export const CAMPAIGN = {
  squadCap: 6, // soldiers per hero (the hero's command)
  deathChance: 0.5, // a soldier who falls dies for good this often
  xpPerKill: 10,
  promoteXp: 20,
  goldPerHouse: 50,
  goldPerKill: 5,
};
