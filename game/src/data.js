// data.js — terrain rules, unit classes, skills and the six-chapter campaign.
// Everything here is original: names, maps, numbers and flavour were written for Ember Banner.

export const COLS = 12;
export const ROWS = 8;

// Terrain: moveCost is paid to enter; Infinity blocks ground units.
// defence is subtracted from incoming damage; avoid lowers enemy hit chance.
export const TERRAIN = {
  '.': { name: 'Meadow', moveCost: 1, defence: 0, avoid: 0, blurb: 'Open ground. No cover.' },
  'r': { name: 'Old Road', moveCost: 1, defence: 0, avoid: 0, blurb: 'Fast going, no cover.' },
  'F': { name: 'Pinewood', moveCost: 2, defence: 2, avoid: 20, blurb: '+2 defence, +20 avoid. Slow to cross.' },
  'M': { name: 'Crag', moveCost: 3, defence: 3, avoid: 25, blurb: '+3 defence, +25 avoid. Flyers ignore the climb.' },
  'W': { name: 'River', moveCost: Infinity, defence: 0, avoid: 0, blurb: 'Ground units cannot enter. Flyers cross freely.' },
  'B': { name: 'Stone Bridge', moveCost: 1, defence: 1, avoid: 5, blurb: 'A chokepoint worth holding. +1 defence.' },
  'V': { name: 'Village', moveCost: 1, defence: 2, avoid: 10, heal: 6, blurb: '+2 defence. Restores 6 HP at turn start.' },
  'C': { name: 'Ember Fort', moveCost: 1, defence: 3, avoid: 15, heal: 8, blurb: '+3 defence. Restores 8 HP at turn start.' },
  'S': { name: 'Ash Sand', moveCost: 2, defence: 0, avoid: 10, blurb: 'Loose ash: slow, but hard to hit (+10 avoid).' },
  'L': { name: 'Lava Vent', moveCost: 2, defence: 0, avoid: 0, hazard: 4, blurb: 'Scalding ground: 4 damage at turn start.' },
};

// Six player classes. range is [min, max] in Manhattan tiles.
export const PLAYER_CLASSES = {
  knight: {
    title: 'Banner Knight', weapon: 'Ember Sword', hp: 30, atk: 11, def: 6, spd: 7, move: 5,
    range: [1, 1], hit: 92, crit: 8, colour: '#e8b64c', dark: '#8a5a1d',
    skill: { name: 'Rallying Cry', kind: 'rally', blurb: 'Allies within 2 tiles gain +3 attack this turn.' },
    blurb: 'Leader of the banner. If Rowan falls, the chapter is lost.',
  },
  archer: {
    title: 'Longbow Scout', weapon: 'Yew Longbow', hp: 22, atk: 10, def: 3, spd: 9, move: 5,
    range: [2, 3], hit: 88, crit: 14, colour: '#7fc46a', dark: '#3c6b2e',
    skill: { name: 'Pinning Shot', kind: 'pin', power: 6, blurb: 'A shot that also roots the target: it cannot move next turn.' },
    blurb: 'Strikes from 2–3 tiles. Cannot counter up close, so screen her.',
  },
  mage: {
    title: 'Ember Mage', weapon: 'Cinder Tome', hp: 20, atk: 13, def: 2, spd: 6, move: 4,
    range: [1, 2], hit: 86, crit: 10, colour: '#e06a4a', dark: '#8a2f1a', magic: true,
    skill: { name: 'Cinder Nova', kind: 'nova', power: 8, blurb: 'Blasts the target and every enemy beside it. No counter.' },
    blurb: 'Magic ignores half of defence. Fragile — keep her behind the line.',
  },
  lancer: {
    title: 'Sky Lancer', weapon: 'Gale Lance', hp: 25, atk: 10, def: 4, spd: 11, move: 7,
    range: [1, 1], hit: 90, crit: 10, colour: '#6ab8e0', dark: '#2e5f7d', flying: true,
    skill: { name: 'Diving Strike', kind: 'dive', power: 5, blurb: '+5 damage and +20 hit after flying at least 4 tiles.' },
    blurb: 'Flies over rivers and crags. Bows deal +6 damage to her.',
  },
  medic: {
    title: 'Field Medic', weapon: 'Mending Staff', hp: 21, atk: 5, def: 3, spd: 8, move: 5,
    range: [1, 1], hit: 85, crit: 0, colour: '#f2ead8', dark: '#9a8a68',
    skill: { name: 'Mend', kind: 'mend', power: 14, blurb: 'Restore 14 HP to an ally within 2 tiles.' },
    blurb: 'Her staff barely scratches, but Mend keeps the banner standing.',
  },
  warden: {
    title: 'Shield Warden', weapon: 'Tower Maul', hp: 36, atk: 9, def: 9, spd: 4, move: 4,
    range: [1, 1], hit: 88, crit: 4, colour: '#9a8fd0', dark: '#524a7d',
    skill: { name: 'Aegis Stance', kind: 'aegis', blurb: '+5 defence and draw enemy attacks until next turn.' },
    blurb: 'A walking wall. Park him on a bridge and watch raiders break.',
  },
};

export const HEROES = [
  { id: 'rowan', name: 'Rowan', cls: 'knight' },
  { id: 'wren', name: 'Wren', cls: 'archer' },
  { id: 'sable', name: 'Sable', cls: 'mage' },
  { id: 'kite', name: 'Kite', cls: 'lancer' },
  { id: 'mira', name: 'Mira', cls: 'medic' },
  { id: 'brom', name: 'Brom', cls: 'warden' },
];

// Enemy classes share the same stat shape; intent icons show what the AI plans.
export const ENEMY_CLASSES = {
  raider: { title: 'Ash Raider', weapon: 'Notched Axe', hp: 24, atk: 9, def: 3, spd: 6, move: 5, range: [1, 1], hit: 84, crit: 5, colour: '#c0554a', dark: '#6e2a22', blurb: 'Charges the nearest banner unit.' },
  bowman: { title: 'Dusk Bowman', weapon: 'Short Bow', hp: 19, atk: 9, def: 2, spd: 7, move: 4, range: [2, 2], hit: 84, crit: 8, colour: '#a86a9e', dark: '#5e3756', blurb: 'Hunts flyers and mages from two tiles away.' },
  hexer: { title: 'Hex Scribe', weapon: 'Gloom Tome', hp: 18, atk: 11, def: 1, spd: 5, move: 4, range: [1, 2], hit: 82, crit: 6, colour: '#7a5fd0', dark: '#40306e', magic: true, blurb: 'Magic halves defence. Kill him before he writes.' },
  brute: { title: 'Cinder Brute', weapon: 'Slag Hammer', hp: 38, atk: 13, def: 6, spd: 3, move: 4, range: [1, 1], hit: 78, crit: 4, colour: '#d07a3a', dark: '#7d441c', blurb: 'Slow, huge, and hits like a falling gate.' },
  wyvern: { title: 'Ash Wyvern', weapon: 'Talons', hp: 26, atk: 11, def: 4, spd: 10, move: 7, range: [1, 1], hit: 86, crit: 8, colour: '#5fae9e', dark: '#2c5c50', flying: true, blurb: 'Flies anywhere. Bows deal +6 damage to it.' },
  warlord: { title: 'The Pale Warlord', weapon: 'Winterbrand', hp: 52, atk: 15, def: 8, spd: 8, move: 5, range: [1, 1], hit: 90, crit: 12, colour: '#e8e4da', dark: '#6e6a5e', boss: true, blurb: 'He burned the banner once. Do not let him finish.' },
};

// Map rows use TERRAIN keys. spawns/enemies are [classOrHeroId, x, y] (hero index for players).
export const CHAPTERS = [
  {
    name: '1 · Ashes on the Road', objective: 'Rout every raider', win: 'rout', par: 6,
    intro: 'Raiders burned the tollhouse at dawn. Rowan raises the ember banner again.',
    palette: { groundA: '#7d9b57', groundB: '#72904e', edge: '#4c6234' },
    map: [
      '..FF....FF..',
      '.F..rr...F..',
      '....rr..M...',
      '.V..rr......',
      '....rr..FF..',
      '..F.rr......',
      '....rr...V..',
      '..FF....FF..',
    ],
    heroes: [[0, 1, 3], [1, 1, 5], [2, 0, 4], [3, 2, 2], [4, 0, 6], [5, 2, 4]],
    enemies: [['raider', 8, 2], ['raider', 9, 4], ['raider', 8, 5], ['bowman', 10, 3], ['raider', 10, 6], ['hexer', 11, 4]],
  },
  {
    name: '2 · The Stone Bridge', objective: 'Rout the bridge guard', win: 'rout', par: 7,
    intro: 'One bridge, one river, and a brute who has decided it is his.',
    palette: { groundA: '#6f9a63', groundB: '#649058', edge: '#40603a' },
    map: [
      '....WW.FF...',
      '.F..WW......',
      '....WW..M...',
      '..V.BB......',
      '....WW...F..',
      '.F..WW......',
      '....WW..V...',
      '..FF.WW.....',
    ],
    heroes: [[0, 2, 3], [1, 1, 5], [2, 1, 2], [3, 0, 4], [4, 0, 6], [5, 3, 4]],
    enemies: [['brute', 6, 3], ['raider', 7, 2], ['bowman', 8, 4], ['raider', 8, 5], ['hexer', 9, 3], ['raider', 10, 2], ['bowman', 10, 6]],
  },
  {
    name: '3 · Pinewood Ambush', objective: 'Survive the ambush — rout them', win: 'rout', par: 7,
    intro: 'The pines are too quiet. Wren nocks an arrow before anyone speaks.',
    palette: { groundA: '#5d8a52', groundB: '#527c47', edge: '#33512c' },
    map: [
      '.FF.FF.FF.F.',
      'F...FF...FF.',
      '.F.V..FF....',
      '..FF....F.M.',
      '.M..FF......',
      '....F..V.FF.',
      '.FF...FF....',
      'F..FF....FF.',
    ],
    heroes: [[0, 4, 4], [1, 3, 5], [2, 5, 5], [3, 4, 2], [4, 3, 3], [5, 5, 3]],
    enemies: [['raider', 1, 1], ['bowman', 10, 1], ['raider', 10, 6], ['hexer', 1, 6], ['raider', 7, 0], ['wyvern', 9, 4], ['raider', 2, 7], ['bowman', 6, 7]],
  },
  {
    name: '4 · Crags of the Wyverns', objective: 'Seize the Ember Fort (Rowan)', win: 'seize', par: 8,
    intro: 'Above the treeline the ash wyverns circle. The old fort still flies no flag.',
    palette: { groundA: '#8a9a68', groundB: '#7d8c5c', edge: '#525f3c' },
    map: [
      '..MM....MM.C',
      '.M...FF...M.',
      '....M....F..',
      '.F....MM....',
      '....WW......',
      '..F.WW..M...',
      '....WW...V..',
      '.V..WW......',
    ],
    heroes: [[0, 1, 6], [1, 0, 5], [2, 1, 4], [3, 2, 7], [4, 0, 7], [5, 2, 5]],
    enemies: [['wyvern', 6, 1], ['wyvern', 9, 3], ['bowman', 8, 0], ['raider', 9, 5], ['hexer', 10, 2], ['brute', 10, 4], ['raider', 7, 6]],
  },
  {
    name: '5 · Village of Embers', objective: 'Protect the village — rout the raiders', win: 'rout', par: 8,
    intro: 'Smoke over the rooftops. Mira is already running before Rowan gives the order.',
    palette: { groundA: '#9a9a5c', groundB: '#8c8c52', edge: '#5c5c34' },
    map: [
      '..F..VV..F..',
      '....V..V....',
      '.rr..rr..rr.',
      '..F..rr..F..',
      '....SrrS....',
      '.V..S..S..V.',
      '....rrrr....',
      '..F......F..',
    ],
    heroes: [[0, 5, 6], [1, 3, 6], [2, 7, 6], [3, 5, 4], [4, 4, 7], [5, 6, 7]],
    enemies: [['raider', 2, 1], ['raider', 9, 1], ['brute', 5, 1], ['bowman', 1, 3], ['bowman', 10, 3], ['hexer', 6, 0], ['wyvern', 8, 2], ['raider', 3, 0]],
  },
  {
    name: '6 · The Pale Warlord', objective: 'Defeat the Pale Warlord', win: 'boss', par: 9,
    intro: 'Ash sand, lava vents, and the man who burned the first banner waiting at the fort.',
    palette: { groundA: '#8c7a5c', groundB: '#7d6c50', edge: '#52452e' },
    map: [
      'SS..L..L..CC',
      '.S.F....F.C.',
      '..S..LL.....',
      '.F..S..S.F..',
      '....L..L....',
      '..F......F..',
      '.V..S..S..V.',
      '....rrrr....',
    ],
    heroes: [[0, 5, 7], [1, 3, 7], [2, 7, 7], [3, 4, 6], [4, 6, 6], [5, 5, 6]],
    enemies: [['warlord', 10, 1], ['brute', 9, 3], ['hexer', 8, 1], ['bowman', 11, 4], ['wyvern', 7, 2], ['raider', 8, 5], ['raider', 10, 6], ['hexer', 6, 3]],
  },
];

export function terrainAt(chapter, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[chapter.map[y][x]];
}
export function terrainKeyAt(chapter, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return chapter.map[y][x];
}
