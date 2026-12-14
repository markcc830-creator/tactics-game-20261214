// pathfinding.js — Dijkstra movement ranges, attack diamonds and path reconstruction.
// Terrain cost, flying, blocking units and zone-of-control all live here.

import { COLS, ROWS, terrainAt } from './data.js';

export const keyOf = (x, y) => x + ',' + y;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function unitAt(units, x, y) {
  return units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

function enterCost(chapter, unit, x, y) {
  const t = terrainAt(chapter, x, y);
  if (!t) return Infinity;
  if (unit.flying) return 1;
  return t.moveCost;
}

// Tiles a unit can end its move on, plus the cheapest cost to each.
// Enemies block passage; allies can be passed through but not stopped on.
// Entering a tile beside an enemy (zone of control) ends further movement.
export function movementRange(chapter, units, unit) {
  const start = keyOf(unit.x, unit.y);
  const cost = new Map([[start, 0]]);
  const parent = new Map();
  const frontier = [{ x: unit.x, y: unit.y, c: 0 }];
  const enemyTiles = new Set(
    units.filter((u) => u.hp > 0 && u.side !== unit.side).map((u) => keyOf(u.x, u.y)),
  );
  const inEnemyZone = (x, y) =>
    [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => enemyTiles.has(keyOf(x + dx, y + dy)));

  while (frontier.length) {
    frontier.sort((a, b) => a.c - b.c);
    const cur = frontier.shift();
    if (cur.c > cost.get(keyOf(cur.x, cur.y))) continue;
    const stoppedByZone = !(cur.x === unit.x && cur.y === unit.y) && !unit.flying && inEnemyZone(cur.x, cur.y);
    if (stoppedByZone) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      if (enemyTiles.has(keyOf(nx, ny))) continue;
      const step = enterCost(chapter, unit, nx, ny);
      if (!Number.isFinite(step)) continue;
      const total = cur.c + step;
      if (total > unit.move) continue;
      const k = keyOf(nx, ny);
      if (total < (cost.get(k) ?? Infinity)) {
        cost.set(k, total);
        parent.set(k, keyOf(cur.x, cur.y));
        frontier.push({ x: nx, y: ny, c: total });
      }
    }
  }

  const reachable = new Map();
  for (const [k, c] of cost) {
    const [x, y] = k.split(',').map(Number);
    const occupant = unitAt(units, x, y);
    if (occupant && occupant !== unit) continue;
    reachable.set(k, { x, y, cost: c });
  }
  return { reachable, parent, cost };
}

export function pathTo(parent, unit, x, y) {
  const path = [];
  let k = keyOf(x, y);
  const start = keyOf(unit.x, unit.y);
  while (k && k !== start) {
    const [px, py] = k.split(',').map(Number);
    path.unshift({ x: px, y: py });
    k = parent.get(k);
  }
  path.unshift({ x: unit.x, y: unit.y });
  return path;
}

// Every tile a weapon with range [min,max] can hit from (x,y).
export function attackTilesFrom(x, y, range) {
  const tiles = [];
  for (let dx = -range[1]; dx <= range[1]; dx++) {
    for (let dy = -range[1]; dy <= range[1]; dy++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d < range[0] || d > range[1]) continue;
      const tx = x + dx;
      const ty = y + dy;
      if (tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS) tiles.push({ x: tx, y: ty });
    }
  }
  return tiles;
}

// Union of attack tiles from every reachable move tile — the red danger fringe.
export function threatTiles(chapter, units, unit) {
  const { reachable } = movementRange(chapter, units, unit);
  const set = new Map();
  for (const tile of reachable.values()) {
    for (const t of attackTilesFrom(tile.x, tile.y, unit.range)) set.set(keyOf(t.x, t.y), t);
  }
  return set;
}
