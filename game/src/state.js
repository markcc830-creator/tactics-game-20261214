// state.js — campaign progress, battle construction, turn flow and win/lose checks.

import { CHAPTERS, HEROES, PLAYER_CLASSES, ENEMY_CLASSES, terrainAt } from './data.js';
import { computeIntents } from './ai.js';

const SAVE_KEY = 'ember-banner-save-v1';
let uidCounter = 1;

export function loadProgress() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (err) { /* private mode: play without saving */ }
  return { unlocked: 1, cleared: [], heroes: {}, muted: false };
}

export function saveProgress(progress) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(progress)); } catch (err) { /* ignore */ }
}

function makeUnit(side, cls, name, x, y, saved) {
  const base = side === 'player' ? PLAYER_CLASSES[cls] : ENEMY_CLASSES[cls];
  const level = saved ? saved.level : 1;
  const bonus = level - 1;
  return {
    uid: uidCounter++, side, cls, name, x, y,
    title: base.title, weapon: base.weapon, blurb: base.blurb,
    colour: base.colour, dark: base.dark, skill: base.skill || null,
    flying: !!base.flying, magic: !!base.magic, boss: !!base.boss,
    maxHp: base.hp + bonus * 3, hp: base.hp + bonus * 3,
    atk: base.atk + bonus, def: base.def + Math.floor(bonus / 2),
    spd: base.spd + Math.floor(bonus / 3), move: base.move,
    range: base.range, hit: base.hit, crit: base.crit,
    level, xp: saved ? saved.xp : 0,
    acted: false, movedTiles: 0, pinned: false, rallyBonus: 0, aegisBonus: 0,
  };
}

export function startBattle(chapterIndex, progress, rng) {
  const chapter = CHAPTERS[chapterIndex];
  const units = [];
  for (const [heroIndex, x, y] of chapter.heroes) {
    const hero = HEROES[heroIndex];
    const unit = makeUnit('player', hero.cls, hero.name, x, y, progress.heroes[hero.id]);
    unit.id = hero.id;
    units.push(unit);
  }
  const enemyLevel = { level: 1 + Math.floor(chapterIndex / 2), xp: 0 };
  for (const [cls, x, y] of chapter.enemies) {
    const unit = makeUnit('enemy', cls, ENEMY_CLASSES[cls].title, x, y, enemyLevel);
    unit.id = cls + '-' + unit.uid;
    units.push(unit);
  }
  const battle = {
    chapterIndex, chapter, units, rng,
    turn: 1, phase: 'player', log: [chapter.intro],
    intents: new Map(), result: null, kills: 0, damageDealt: 0,
  };
  battle.intents = computeIntents(chapter, units);
  return battle;
}

export function living(battle, side) {
  return battle.units.filter((u) => u.side === side && u.hp > 0);
}

// Returns 'victory' | 'defeat' | null for the chapter's win condition.
export function checkBattleEnd(battle) {
  const heroes = living(battle, 'player');
  const enemies = living(battle, 'enemy');
  const rowan = battle.units.find((u) => u.id === 'rowan');
  if (!heroes.length || (rowan && rowan.hp <= 0)) return 'defeat';
  const win = battle.chapter.win;
  if (win === 'rout' && !enemies.length) return 'victory';
  if (win === 'boss' && !enemies.some((u) => u.boss)) return 'victory';
  if (win === 'seize' && rowan) {
    const key = battle.chapter.map[rowan.y][rowan.x];
    if (key === 'C') return 'victory';
  }
  return null;
}

// Start-of-phase upkeep: terrain healing/hazard, status expiry, acted reset.
export function beginPhase(battle, side) {
  const events = [];
  for (const unit of living(battle, side)) {
    unit.acted = false;
    unit.movedTiles = 0;
    if (side === 'player') { unit.rallyBonus = 0; unit.aegisBonus = 0; }
    const terrain = terrainAt(battle.chapter, unit.x, unit.y);
    if (terrain && terrain.heal && unit.hp < unit.maxHp) {
      const healed = Math.min(terrain.heal, unit.maxHp - unit.hp);
      unit.hp += healed;
      events.push({ kind: 'heal', unit, amount: healed, note: terrain.name });
    }
    if (terrain && terrain.hazard && !unit.flying) {
      unit.hp = Math.max(1, unit.hp - terrain.hazard);
      events.push({ kind: 'hazard', unit, amount: terrain.hazard, note: terrain.name });
    }
    if (unit.pinned && side === 'enemy') {
      events.push({ kind: 'pinned', unit, amount: 0, note: 'Pinned — cannot move' });
    }
  }
  return events;
}

export function finishPlayerPhase(battle) {
  battle.phase = 'enemy';
  for (const unit of living(battle, 'enemy')) unit.pinned = unit.pinned; // pin lasts this phase
}

export function finishEnemyPhase(battle) {
  for (const unit of battle.units) unit.pinned = false;
  battle.turn += 1;
  battle.phase = 'player';
  battle.intents = computeIntents(battle.chapter, battle.units);
}

// Persist hero growth and chapter unlocks after a victory.
export function recordVictory(progress, battle) {
  for (const unit of living(battle, 'player')) {
    progress.heroes[unit.id] = { level: unit.level, xp: unit.xp };
  }
  if (!progress.cleared.includes(battle.chapterIndex)) progress.cleared.push(battle.chapterIndex);
  progress.unlocked = Math.max(progress.unlocked, Math.min(CHAPTERS.length, battle.chapterIndex + 2));
  saveProgress(progress);
}

// Star rating for the victory screen: speed against par, plus keeping everyone alive.
export function victoryStars(battle) {
  let stars = 1;
  if (battle.turn <= battle.chapter.par) stars += 1;
  if (living(battle, 'player').length === battle.chapter.heroes.length) stars += 1;
  return stars;
}
