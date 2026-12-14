// render-board.js — canvas painting of the battlefield: terrain, overlays and
// unit silhouettes. Every class has a distinct shape so the board reads at a glance.

import { COLS, ROWS, terrainKeyAt } from './data.js';
import { keyOf } from './pathfinding.js';

export const VIEW = { w: 1280, h: 720 };
export const BOARD = { x: 24, y: 92, tile: 66 };
export const PANEL = { x: 840, y: 92, w: 416, h: 528 };

export function tileCentre(x, y) {
  return { px: BOARD.x + x * BOARD.tile + BOARD.tile / 2, py: BOARD.y + y * BOARD.tile + BOARD.tile / 2 };
}
export function tileAtPixel(px, py) {
  const x = Math.floor((px - BOARD.x) / BOARD.tile);
  const y = Math.floor((py - BOARD.y) / BOARD.tile);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export { roundRect };

function paintTerrainTile(ctx, chapter, x, y, tick) {
  const { tile } = BOARD;
  const px = BOARD.x + x * tile;
  const py = BOARD.y + y * tile;
  const key = terrainKeyAt(chapter, x, y);
  const pal = chapter.palette;
  ctx.fillStyle = (x + y) % 2 ? pal.groundA : pal.groundB;
  if (key === 'W') ctx.fillStyle = (x + y) % 2 ? '#3a6e96' : '#34648a';
  if (key === 'S') ctx.fillStyle = (x + y) % 2 ? '#c9b083' : '#bda276';
  if (key === 'L') ctx.fillStyle = '#5c4038';
  if (key === 'r' || key === 'B') ctx.fillStyle = key === 'B' ? '#8a7a63' : '#b39b6d';
  ctx.fillRect(px, py, tile, tile);
  ctx.strokeStyle = 'rgba(20,16,10,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);

  const cx = px + tile / 2;
  const cy = py + tile / 2;
  if (key === 'F') {
    for (const [ox, oy, s] of [[-14, 8, 1], [12, 10, 0.85], [0, -6, 1.1]]) {
      ctx.fillStyle = '#2e5c33';
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - 24 * s);
      ctx.lineTo(cx + ox - 13 * s, cy + oy + 10 * s);
      ctx.lineTo(cx + ox + 13 * s, cy + oy + 10 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#4a3421';
      ctx.fillRect(cx + ox - 2, cy + oy + 8 * s, 4, 8);
    }
  } else if (key === 'M') {
    ctx.fillStyle = '#7d7a72';
    ctx.beginPath();
    ctx.moveTo(cx - 26, cy + 20); ctx.lineTo(cx - 4, cy - 24); ctx.lineTo(cx + 12, cy + 20);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#98948a';
    ctx.beginPath();
    ctx.moveTo(cx + 2, cy + 20); ctx.lineTo(cx + 18, cy - 14); ctx.lineTo(cx + 30, cy + 20);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4f1e8';
    ctx.beginPath();
    ctx.moveTo(cx - 11, cy - 12); ctx.lineTo(cx - 4, cy - 24); ctx.lineTo(cx + 3, cy - 12);
    ctx.lineTo(cx - 1, cy - 8); ctx.lineTo(cx - 5, cy - 13); ctx.lineTo(cx - 8, cy - 8);
    ctx.closePath(); ctx.fill();
  } else if (key === 'W') {
    ctx.strokeStyle = 'rgba(220,240,255,0.65)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 17 + Math.sin(tick / 700 + x + i) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 8, wy);
      ctx.quadraticCurveTo(px + tile / 2, wy - 6, px + tile - 8, wy);
      ctx.stroke();
    }
  } else if (key === 'B') {
    ctx.fillStyle = '#6e5f4a';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 4, py + 8 + i * 14, tile - 8, 5);
    ctx.fillStyle = '#57493a';
    ctx.fillRect(px + 2, py, 6, tile);
    ctx.fillRect(px + tile - 8, py, 6, tile);
  } else if (key === 'V' || key === 'C') {
    const big = key === 'C';
    ctx.fillStyle = big ? '#9a948a' : '#c9b18c';
    ctx.fillRect(cx - (big ? 24 : 17), cy - 6, big ? 48 : 34, big ? 30 : 24);
    ctx.fillStyle = big ? '#6e3a2e' : '#8a4a32';
    ctx.beginPath();
    ctx.moveTo(cx - (big ? 28 : 20), cy - 6);
    ctx.lineTo(cx, cy - (big ? 30 : 24));
    ctx.lineTo(cx + (big ? 28 : 20), cy - 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a2c1e';
    ctx.fillRect(cx - 5, cy + 4, 10, big ? 20 : 14);
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(cx - (big ? 18 : 13), cy + 2, 7, 7);
    ctx.fillRect(cx + (big ? 11 : 7), cy + 2, 7, 7);
    if (big) {
      ctx.fillStyle = '#e06a2e';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 30); ctx.lineTo(cx + 16, cy - 25); ctx.lineTo(cx, cy - 20);
      ctx.closePath(); ctx.fill();
    }
  } else if (key === 'L') {
    ctx.fillStyle = '#e06a2e';
    ctx.beginPath(); ctx.ellipse(cx, cy + 6, 20, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.ellipse(cx, cy + 5, 11, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,180,90,0.8)';
    ctx.beginPath(); ctx.arc(cx - 8, cy - 12 - (tick / 90 + x * 7) % 14, 3, 0, Math.PI * 2); ctx.fill();
  } else if (key === '.' || key === 'S') {
    ctx.strokeStyle = key === 'S' ? 'rgba(120,95,55,0.5)' : 'rgba(50,80,35,0.45)';
    ctx.lineWidth = 2;
    for (const ox of [-16, 2, 18]) {
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + 18);
      ctx.quadraticCurveTo(cx + ox + 3, cy + 8, cx + ox + 6, cy + 4);
      ctx.stroke();
    }
  }
}

function paintOverlay(ctx, tiles, fill, stroke) {
  const { tile } = BOARD;
  for (const t of tiles) {
    const px = BOARD.x + t.x * tile;
    const py = BOARD.y + t.y * tile;
    ctx.fillStyle = fill;
    ctx.fillRect(px + 2, py + 2, tile - 4, tile - 4);
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 3, py + 3, tile - 6, tile - 6);
    }
  }
}

// Distinct silhouette per class: shield, bow, hat, wings, cross, tower shield,
// axe, hood, hammer, wyvern wings, crowned warlord.
function paintUnitFigure(ctx, unit, cx, cy, tick) {
  const bob = unit.flying ? Math.sin(tick / 320 + unit.uid) * 3 - 4 : 0;
  const y = cy + bob;
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 22, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  const body = unit.colour;
  const dark = unit.dark;
  const skin = unit.side === 'player' ? '#f0c8a0' : '#c9a184';

  if (unit.flying) { // wings behind the body
    ctx.fillStyle = dark;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx, y - 6);
      ctx.quadraticCurveTo(cx + s * 30, y - 26, cx + s * 34, y - 4);
      ctx.quadraticCurveTo(cx + s * 18, y - 2, cx, y + 4);
      ctx.closePath(); ctx.fill();
    }
  }
  // cloak / body
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(cx - 13, y + 20);
  ctx.quadraticCurveTo(cx - 14, y - 8, cx, y - 12);
  ctx.quadraticCurveTo(cx + 14, y - 8, cx + 13, y + 20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = dark;
  ctx.fillRect(cx - 13, y + 14, 26, 6);
  // head
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(cx, y - 18, 9, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = dark;
  ctx.fillStyle = dark;
  ctx.lineWidth = 3;
  const cls = unit.cls;
  if (cls === 'knight' || cls === 'warlord') {
    ctx.fillStyle = cls === 'knight' ? '#e8e4da' : '#3a3a42';
    ctx.beginPath(); ctx.arc(cx, y - 20, 10, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#e06a2e'; // ember plume / crown flame
    ctx.beginPath();
    ctx.moveTo(cx, y - 38); ctx.quadraticCurveTo(cx + 7, y - 28, cx + 2, y - 26);
    ctx.quadraticCurveTo(cx - 5, y - 28, cx, y - 38);
    ctx.fill();
    ctx.strokeStyle = '#d8dce2'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx + 12, y + 12); ctx.lineTo(cx + 24, y - 16); ctx.stroke();
    ctx.fillStyle = cls === 'knight' ? '#b84a2e' : '#22222a';
    roundRect(ctx, cx - 24, y - 8, 14, 24, 4); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(cx - 17, y + 4, 3.5, 0, Math.PI * 2); ctx.fill();
  } else if (cls === 'archer' || cls === 'bowman') {
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.arc(cx, y - 20, 10, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(cx + 14, y - 2, 17, -Math.PI * 0.42, Math.PI * 0.42); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + 14 + 17 * Math.cos(-Math.PI * 0.42), y - 2 + 17 * Math.sin(-Math.PI * 0.42));
    ctx.lineTo(cx + 14 + 17 * Math.cos(Math.PI * 0.42), y - 2 + 17 * Math.sin(Math.PI * 0.42));
    ctx.stroke();
  } else if (cls === 'mage' || cls === 'hexer') {
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(cx - 15, y - 22); ctx.lineTo(cx + 3, y - 44); ctx.lineTo(cx + 14, y - 22);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(cx - 16, y - 24, 32, 4);
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(cx + 14, y + 16); ctx.lineTo(cx + 18, y - 22); ctx.stroke();
    ctx.fillStyle = cls === 'mage' ? '#ffb347' : '#b49ae0';
    ctx.beginPath(); ctx.arc(cx + 18, y - 26, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(cx + 16, y - 28, 2, 0, Math.PI * 2); ctx.fill();
  } else if (cls === 'lancer' || cls === 'wyvern') {
    ctx.strokeStyle = '#d8dce2'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx + 8, y + 18); ctx.lineTo(cx + 26, y - 24); ctx.stroke();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.moveTo(cx + 26, y - 30); ctx.lineTo(cx + 20, y - 18); ctx.lineTo(cx + 30, y - 19);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.arc(cx, y - 20, 10, Math.PI, 0); ctx.fill();
  } else if (cls === 'medic') {
    ctx.fillStyle = '#f7f2e4';
    ctx.beginPath(); ctx.arc(cx, y - 20, 10.5, Math.PI * 0.85, Math.PI * 2.15); ctx.fill();
    ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(cx + 15, y + 16); ctx.lineTo(cx + 15, y - 24); ctx.stroke();
    ctx.fillStyle = '#3f9e5f';
    ctx.fillRect(cx + 10, y - 30, 10, 4);
    ctx.fillRect(cx + 13, y - 33, 4, 10);
    ctx.fillRect(cx - 3, y - 4, 6, 14);
    ctx.fillRect(cx - 7, y, 14, 6);
  } else if (cls === 'warden') {
    ctx.fillStyle = '#c9ccd4';
    ctx.beginPath(); ctx.arc(cx, y - 20, 10, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#524a7d';
    roundRect(ctx, cx - 26, y - 16, 20, 38, 5); ctx.fill();
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2.5;
    roundRect(ctx, cx - 23, y - 13, 14, 32, 4); ctx.stroke();
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx + 14, y + 14); ctx.lineTo(cx + 20, y - 8); ctx.stroke();
    ctx.fillStyle = '#8a8f9a';
    ctx.fillRect(cx + 14, y - 18, 13, 11);
  } else if (cls === 'raider') {
    ctx.fillStyle = '#3a2c22';
    ctx.beginPath(); ctx.arc(cx, y - 20, 10, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx + 12, y + 14); ctx.lineTo(cx + 20, y - 12); ctx.stroke();
    ctx.fillStyle = '#b8bcc4';
    ctx.beginPath();
    ctx.moveTo(cx + 20, y - 20); ctx.quadraticCurveTo(cx + 34, y - 12, cx + 22, y - 2);
    ctx.closePath(); ctx.fill();
  } else if (cls === 'brute') {
    ctx.fillStyle = '#4a3428';
    ctx.beginPath(); ctx.arc(cx, y - 20, 11, Math.PI, 0); ctx.fill();
    ctx.fillStyle = body;
    roundRect(ctx, cx - 18, y - 12, 36, 34, 9); ctx.fill();
    ctx.strokeStyle = '#57493a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(cx + 16, y + 12); ctx.lineTo(cx + 24, y - 14); ctx.stroke();
    ctx.fillStyle = '#6e6a62';
    roundRect(ctx, cx + 15, y - 26, 19, 14, 3); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(cx + 24, y - 19, 3, 0, Math.PI * 2); ctx.fill();
  }
}

export function paintBattleBoard(ctx, battle, ui, tick) {
  const { chapter } = battle;
  // board frame
  ctx.fillStyle = '#241a12';
  roundRect(ctx, BOARD.x - 8, BOARD.y - 8, COLS * BOARD.tile + 16, ROWS * BOARD.tile + 16, 12);
  ctx.fill();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) paintTerrainTile(ctx, chapter, x, y, tick);

  if (ui.showDanger && ui.danger) {
    paintOverlay(ctx, [...ui.danger.keys()].map((k) => { const [x, y] = k.split(',').map(Number); return { x, y }; }),
      'rgba(224,60,50,0.20)', null);
  }
  if (ui.moveTiles) paintOverlay(ctx, ui.moveTiles.values(), 'rgba(70,150,255,0.42)', 'rgba(190,225,255,0.85)');
  if (ui.attackTiles) paintOverlay(ctx, ui.attackTiles, 'rgba(255,70,50,0.45)', 'rgba(255,190,170,0.95)');
  if (ui.healTiles) paintOverlay(ctx, ui.healTiles, 'rgba(80,220,140,0.45)', 'rgba(200,255,220,0.95)');
  if (ui.pathPreview && ui.pathPreview.length > 1) {
    ctx.strokeStyle = 'rgba(255,240,190,0.95)';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ui.pathPreview.forEach((p, i) => {
      const c = tileCentre(p.x, p.y);
      if (i === 0) ctx.moveTo(c.px, c.py); else ctx.lineTo(c.px, c.py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (ui.hoverTile) {
    const px = BOARD.x + ui.hoverTile.x * BOARD.tile;
    const py = BOARD.y + ui.hoverTile.y * BOARD.tile;
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 3;
    ctx.strokeRect(px + 2, py + 2, BOARD.tile - 4, BOARD.tile - 4);
  }

  const sorted = battle.units.filter((u) => u.hp > 0).slice().sort((a, b) => a.y - b.y);
  for (const unit of sorted) {
    const anim = ui.animations.get(unit.uid);
    const pos = anim ? anim : tileCentre(unit.x, unit.y);
    const px = BOARD.x + unit.x * BOARD.tile;
    const py = BOARD.y + unit.y * BOARD.tile;
    // side ring: blue heroes, red enemies; grey when the unit has acted
    ctx.strokeStyle = unit.acted && unit.side === 'player' ? 'rgba(160,160,160,0.75)'
      : unit.side === 'player' ? '#4aa3ff' : '#ff5a4a';
    ctx.lineWidth = ui.selected === unit ? 4.5 : 3;
    ctx.beginPath();
    ctx.ellipse(pos.px, pos.py + 22, 21, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (ui.selected === unit) {
      ctx.strokeStyle = '#ffe9a8';
      ctx.lineWidth = 3;
      ctx.strokeRect(px + 3, py + 3, BOARD.tile - 6, BOARD.tile - 6);
    }
    ctx.save();
    if (unit.acted && unit.side === 'player') ctx.globalAlpha = 0.55;
    paintUnitFigure(ctx, unit, pos.px, pos.py, tick);
    ctx.restore();
    // HP bar + level
    const hpFrac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = 'rgba(10,8,6,0.75)';
    roundRect(ctx, px + 7, py + BOARD.tile - 13, BOARD.tile - 14, 8, 3); ctx.fill();
    ctx.fillStyle = hpFrac > 0.5 ? '#5fc45f' : hpFrac > 0.25 ? '#e8b64c' : '#e04a3a';
    if (hpFrac > 0) { roundRect(ctx, px + 8, py + BOARD.tile - 12, (BOARD.tile - 16) * hpFrac, 6, 3); ctx.fill(); }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(unit.hp + '', px + BOARD.tile / 2, py + BOARD.tile - 16);
    ctx.fillStyle = unit.side === 'player' ? '#1d4e7d' : '#7d241d';
    ctx.beginPath(); ctx.arc(px + 11, py + 11, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 10px Georgia, serif';
    ctx.fillText('L' + unit.level, px + 11, py + 14.5);
    // enemy intent marker: sword + planned target, or advancing arrow
    if (unit.side === 'enemy' && battle.phase === 'player') {
      const intent = battle.intents.get(unit.uid);
      if (intent) {
        const label = intent.kind === 'attack' ? '⚔ ' + intent.targetName + ' ' + intent.damage : '➤ ' + intent.targetName;
        ctx.font = 'bold 11px Georgia, serif';
        const w = ctx.measureText(label).width + 12;
        ctx.fillStyle = intent.kind === 'attack' ? 'rgba(140,30,22,0.92)' : 'rgba(70,55,35,0.88)';
        roundRect(ctx, pos.px - w / 2, py - 2, w, 17, 8); ctx.fill();
        ctx.fillStyle = '#ffe9d8';
        ctx.fillText(label, pos.px, py + 10.5);
      }
    }
    if (unit.pinned) {
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 12px Georgia, serif';
      ctx.fillText('⛓ pinned', pos.px, py + 24);
    }
  }

  // floating combat text and particles
  for (const f of ui.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.age / 1100);
    ctx.font = 'bold ' + (f.big ? 30 : 21) + 'px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(20,10,5,0.85)';
    ctx.strokeText(f.text, f.px, f.py - f.age / 22);
    ctx.fillStyle = f.colour;
    ctx.fillText(f.text, f.px, f.py - f.age / 22);
    ctx.globalAlpha = 1;
  }
  for (const p of ui.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / 650);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.px, p.py, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  void keyOf;
}
