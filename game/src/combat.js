// combat.js — damage forecasts, hit/crit rolls, counters, doubling and experience.
// The forecast the player sees is exactly what resolveStrike rolls against.

import { terrainAt } from './data.js';
import { manhattan } from './pathfinding.js';
import { rollPercent } from './rng.js';

export function effectiveAttack(unit) {
  return unit.atk + (unit.rallyBonus || 0);
}

export function effectiveDefence(chapter, unit) {
  const terrain = terrainAt(chapter, unit.x, unit.y);
  return unit.def + (terrain ? terrain.defence : 0) + (unit.aegisBonus || 0);
}

// One strike's numbers. Bows punish flyers; magic halves defence; terrain adds avoid.
export function strikeForecast(chapter, attacker, defender, bonus) {
  const extra = bonus || {};
  const terrain = terrainAt(chapter, defender.x, defender.y);
  const isBow = attacker.range[0] >= 2;
  let power = effectiveAttack(attacker) + (extra.power || 0);
  if (isBow && defender.flying) power += 6;
  const guard = attacker.magic
    ? Math.floor(effectiveDefence(chapter, defender) / 2)
    : effectiveDefence(chapter, defender);
  const damage = Math.max(1, power - guard);
  const hit = Math.max(5, Math.min(100,
    attacker.hit + (extra.hit || 0) - (terrain ? terrain.avoid : 0) - Math.max(0, defender.spd - attacker.spd) * 2));
  return { damage, hit, crit: attacker.crit, lethal: damage >= defender.hp };
}

export function canCounter(defender, attacker) {
  if (defender.hp <= 0) return false;
  const d = manhattan(defender, attacker);
  return d >= defender.range[0] && d <= defender.range[1];
}

// Faster units strike twice (speed lead of 4+), the classic tactics double.
export function strikesTwice(attacker, defender) {
  return attacker.spd - defender.spd >= 4;
}

// Full exchange preview shown in the forecast panel before the player commits.
export function exchangeForecast(chapter, attacker, defender, bonus) {
  const first = strikeForecast(chapter, attacker, defender, bonus);
  const counter = canCounter(defender, attacker) && !first.lethal
    ? strikeForecast(chapter, defender, attacker)
    : null;
  return {
    attacker: first,
    attackerDoubles: strikesTwice(attacker, defender),
    defender: counter,
    defenderDoubles: counter ? strikesTwice(defender, attacker) : false,
  };
}

// Roll one strike; returns an event the renderer turns into floaters and sound.
export function resolveStrike(rng, chapter, attacker, defender, bonus) {
  const f = strikeForecast(chapter, attacker, defender, bonus);
  if (!rollPercent(rng, f.hit)) {
    return { kind: 'miss', attacker, defender, damage: 0, forecast: f };
  }
  const crit = rollPercent(rng, f.crit);
  const damage = crit ? f.damage * 2 : f.damage;
  defender.hp = Math.max(0, defender.hp - damage);
  return {
    kind: defender.hp <= 0 ? 'kill' : 'hit',
    attacker, defender, damage, crit, forecast: f,
  };
}

// Experience: chip damage teaches a little, kills teach a lot, bosses most of all.
export function experienceFor(attacker, defender, killed) {
  if (!killed) return 12;
  return defender.boss ? 90 : 34 + Math.max(0, defender.level - attacker.level) * 6;
}

export function applyExperience(unit, amount) {
  if (unit.side !== 'player') return null;
  unit.xp += amount;
  if (unit.xp < 100) return null;
  unit.xp -= 100;
  unit.level += 1;
  const gains = { hp: 3, atk: 1, def: unit.level % 2 ? 1 : 0, spd: unit.level % 3 ? 0 : 1 };
  unit.maxHp += gains.hp;
  unit.hp = Math.min(unit.maxHp, unit.hp + gains.hp);
  unit.atk += gains.atk;
  unit.def += gains.def;
  unit.spd += gains.spd;
  return gains;
}
