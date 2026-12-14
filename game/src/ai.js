// ai.js — enemy intent and decisions. The AI scores every reachable tile by
// expected damage, kill chance, terrain safety and distance to its quarry,
// then the same plan is telegraphed to the player as an intent marker.

import { terrainAt } from './data.js';
import { movementRange, attackTilesFrom, manhattan, keyOf } from './pathfinding.js';
import { strikeForecast } from './combat.js';

function targetValue(enemy, target) {
  let value = 10;
  if (target.id === 'rowan') value += 14;            // the banner leader is worth hunting
  if (target.cls === 'medic') value += 9;            // healers die first
  if (target.cls === 'mage') value += 6;
  if (target.flying && enemy.range[0] >= 2) value += 10; // bows love flyers
  value += (1 - target.hp / target.maxHp) * 16;      // finish the wounded
  if (target.aegisBonus) value += 22;                // Aegis Stance draws fire
  return value;
}

// Best plan for one enemy: { moveTo, target|null, score, expected }.
export function planEnemyMove(chapter, units, enemy) {
  const heroes = units.filter((u) => u.side === 'player' && u.hp > 0);
  if (!heroes.length) return { moveTo: { x: enemy.x, y: enemy.y }, target: null, score: 0 };
  const { reachable } = movementRange(chapter, units, enemy);
  let best = null;

  for (const tile of reachable.values()) {
    const terrain = terrainAt(chapter, tile.x, tile.y);
    const safety = (terrain ? terrain.defence * 2 + terrain.avoid / 10 : 0);
    const ghost = { ...enemy, x: tile.x, y: tile.y };
    let attacked = false;
    for (const target of heroes) {
      const d = manhattan(tile, target);
      if (d < enemy.range[0] || d > enemy.range[1]) continue;
      attacked = true;
      const f = strikeForecast(chapter, ghost, target);
      const expected = (f.damage * f.hit) / 100;
      let score = expected * 3 + targetValue(enemy, target) + safety;
      if (f.lethal) score += 40;
      if (enemy.spd - target.spd >= 4) score += expected * 2; // doubling
      // Prefer not standing where three heroes can hit back.
      const exposure = heroes.filter((h) => manhattan(h, tile) <= h.move + h.range[1]).length;
      score -= exposure * 1.6;
      if (!best || score > best.score) best = { moveTo: tile, target, score, expected, forecast: f };
    }
    if (!attacked) {
      // No shot from here: advance toward the most valuable reachable quarry.
      const quarry = heroes.slice().sort((a, b) => targetValue(enemy, b) - targetValue(enemy, a))[0];
      const dist = manhattan(tile, quarry);
      const score = -dist * 2 + safety - tile.cost * 0.1;
      if (!best || score > best.score) best = { moveTo: tile, target: null, score, quarry };
    }
  }
  return best || { moveTo: { x: enemy.x, y: enemy.y }, target: null, score: 0 };
}

// Intent shown during the player phase: who each enemy currently plans to hit.
export function computeIntents(chapter, units) {
  const intents = new Map();
  for (const enemy of units.filter((u) => u.side === 'enemy' && u.hp > 0)) {
    const plan = planEnemyMove(chapter, units, enemy);
    intents.set(enemy.uid, plan.target
      ? { kind: 'attack', targetId: plan.target.id, targetName: plan.target.name, damage: plan.forecast.damage, hit: plan.forecast.hit }
      : { kind: 'advance', targetName: plan.quarry ? plan.quarry.name : '' });
  }
  return intents;
}

// Tiles the whole enemy force could strike next phase — the danger overlay (key D).
export function combinedDanger(chapter, units) {
  const danger = new Map();
  for (const enemy of units.filter((u) => u.side === 'enemy' && u.hp > 0)) {
    const { reachable } = movementRange(chapter, units, enemy);
    for (const tile of reachable.values()) {
      for (const t of attackTilesFrom(tile.x, tile.y, enemy.range)) {
        const k = keyOf(t.x, t.y);
        danger.set(k, (danger.get(k) || 0) + 1);
      }
    }
  }
  return danger;
}
