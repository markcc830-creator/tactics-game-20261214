// render-ui.js — top bar, side panel (unit card, damage forecast, actions),
// turn-order strip, campaign map, unit detail, pause and victory screens.

import { CHAPTERS, TERRAIN, terrainKeyAt } from './data.js';
import { BOARD, PANEL, VIEW, roundRect } from './render-board.js';

export const INK = '#f2e8d5';
export const DIM = '#c9b896';
export const GOLD = '#e8b64c';

export function paintBackdrop(ctx, tick) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, '#2b1d13');
  grad.addColorStop(0.55, '#1d140d');
  grad.addColorStop(1, '#120d09');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // drifting embers
  for (let i = 0; i < 42; i++) {
    const ex = (i * 173 + tick / 38) % VIEW.w;
    const ey = VIEW.h - ((i * 97 + tick / 16) % VIEW.h);
    ctx.globalAlpha = 0.16 + 0.14 * Math.sin(tick / 500 + i);
    ctx.fillStyle = '#ff9a4a';
    ctx.beginPath(); ctx.arc(ex, ey, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawButton(ctx, ui, id, x, y, w, h, label, opts) {
  const o = opts || {};
  ui.buttons.push({ id, x, y, w, h, enabled: o.enabled !== false, data: o.data });
  ctx.fillStyle = o.enabled === false ? 'rgba(90,75,55,0.55)'
    : o.primary ? '#b84a2e' : o.active ? '#7d5a24' : 'rgba(74,56,36,0.92)';
  roundRect(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = o.primary ? '#ffb347' : 'rgba(232,182,76,0.55)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 9); ctx.stroke();
  ctx.fillStyle = o.enabled === false ? '#9a8a70' : '#fff3da';
  ctx.font = 'bold ' + (o.font || 16) + 'px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 5.5);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = String(text).split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (lines >= (maxLines || 4)) return y + lines * lineHeight;
      line = word;
    } else line = test;
  }
  if (line) { ctx.fillText(line, x, y + lines * lineHeight); lines++; }
  return y + lines * lineHeight;
}

export function paintTopBar(ctx, battle, ui) {
  ctx.fillStyle = 'rgba(24,16,10,0.92)';
  ctx.fillRect(0, 0, VIEW.w, 76);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 76, VIEW.w, 3);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('🔥 EMBER BANNER', 24, 42);
  ctx.fillStyle = DIM;
  ctx.font = '15px Georgia, serif';
  ctx.fillText(battle ? battle.chapter.name + '  ·  ' + battle.chapter.objective : 'A turn-based tactics campaign', 24, 66);
  if (battle) {
    const heroes = battle.units.filter((u) => u.side === 'player' && u.hp > 0).length;
    const foes = battle.units.filter((u) => u.side === 'enemy' && u.hp > 0).length;
    ctx.textAlign = 'right';
    ctx.fillStyle = battle.phase === 'player' ? '#8fc7ff' : '#ff9a8a';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText((battle.phase === 'player' ? '◆ YOUR TURN' : '◆ ENEMY TURN') + '  ·  Turn ' + battle.turn, 1256, 40);
    ctx.fillStyle = DIM;
    ctx.font = '15px Georgia, serif';
    ctx.fillText('Banner ' + heroes + ' standing   ·   Enemies ' + foes + ' remaining   ·   Par ' + battle.chapter.par + ' turns', 1256, 64);
  }
  void ui;
}

function statLine(ctx, label, value, x, y) {
  ctx.fillStyle = DIM;
  ctx.font = '14px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y);
  ctx.fillStyle = INK;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(value), x + 118, y);
}

export function paintSidePanel(ctx, battle, ui) {
  ctx.fillStyle = 'rgba(36,26,17,0.96)';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(232,182,76,0.5)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 14); ctx.stroke();
  const x = PANEL.x + 20;
  let y = PANEL.y + 34;
  const unit = ui.focusUnit;

  if (unit) {
    ctx.textAlign = 'left';
    ctx.fillStyle = unit.colour;
    ctx.beginPath(); ctx.arc(x + 14, y - 8, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1d140d';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(unit.name[0], x + 14, y - 3);
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.font = 'bold 25px Georgia, serif';
    ctx.fillText(unit.name + '  ·  Lv ' + unit.level, x + 38, y);
    ctx.fillStyle = DIM;
    ctx.font = '15px Georgia, serif';
    ctx.fillText(unit.title + ' — ' + unit.weapon, x + 38, y + 21);
    y += 42;
    // HP and XP bars
    const hpFrac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    roundRect(ctx, x, y, PANEL.w - 40, 17, 6); ctx.fill();
    ctx.fillStyle = hpFrac > 0.5 ? '#5fc45f' : hpFrac > 0.25 ? GOLD : '#e04a3a';
    if (hpFrac > 0) { roundRect(ctx, x + 2, y + 2, (PANEL.w - 44) * hpFrac, 13, 5); ctx.fill(); }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('HP ' + unit.hp + ' / ' + unit.maxHp, PANEL.x + PANEL.w / 2, y + 13);
    y += 26;
    if (unit.side === 'player') {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      roundRect(ctx, x, y, PANEL.w - 40, 10, 5); ctx.fill();
      ctx.fillStyle = '#6ab8e0';
      roundRect(ctx, x + 2, y + 2, (PANEL.w - 44) * Math.min(1, unit.xp / 100), 6, 3); ctx.fill();
      ctx.fillStyle = DIM;
      ctx.font = '12px Georgia, serif';
      ctx.fillText('XP ' + unit.xp + ' / 100', PANEL.x + PANEL.w / 2, y + 23);
      y += 40;
    }
    statLine(ctx, 'Attack', unit.atk + (unit.rallyBonus ? ' (+' + unit.rallyBonus + ')' : ''), x, y);
    statLine(ctx, 'Defence', unit.def + (unit.aegisBonus ? ' (+' + unit.aegisBonus + ')' : ''), x + 190, y);
    statLine(ctx, 'Speed', unit.spd, x, y + 22);
    statLine(ctx, 'Move', unit.move + (unit.flying ? ' ✈' : ''), x + 190, y + 22);
    statLine(ctx, 'Range', unit.range[0] === unit.range[1] ? unit.range[0] : unit.range[0] + '–' + unit.range[1], x, y + 44);
    statLine(ctx, 'Hit / Crit', unit.hit + '% / ' + unit.crit + '%', x + 190, y + 44);
    y += 60;
    const terrain = TERRAIN[terrainKeyAt(battle.chapter, unit.x, unit.y)];
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('Terrain: ' + terrain.name, x, y);
    ctx.fillStyle = DIM;
    ctx.font = '14px Georgia, serif';
    y = wrapText(ctx, terrain.blurb, x, y + 19, PANEL.w - 40, 18, 2) + 4;
    if (unit.skill) {
      ctx.fillStyle = '#ffb347';
      ctx.font = 'bold 15px Georgia, serif';
      ctx.fillText('Skill: ' + unit.skill.name, x, y);
      ctx.fillStyle = DIM;
      ctx.font = '14px Georgia, serif';
      y = wrapText(ctx, unit.skill.blurb, x, y + 19, PANEL.w - 40, 18, 2) + 4;
    }
    if (unit.side === 'enemy') {
      const intent = battle.intents.get(unit.uid);
      ctx.fillStyle = '#ff9a8a';
      ctx.font = 'bold 15px Georgia, serif';
      ctx.fillText(intent && intent.kind === 'attack'
        ? 'Intent: ⚔ attack ' + intent.targetName + ' for ' + intent.damage + ' (' + intent.hit + '%)'
        : 'Intent: ➤ advance toward ' + (intent ? intent.targetName : 'the banner'), x, y);
      y += 24;
    }
  } else {
    ctx.fillStyle = INK;
    ctx.font = 'bold 22px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('Command the banner', x, y);
    ctx.fillStyle = DIM;
    ctx.font = '15px Georgia, serif';
    y = wrapText(ctx, 'Click a blue-ringed hero to see movement (blue) and attack range (red). Hover an enemy for a damage forecast. Red tags show enemy intent — who they plan to hit, and for how much.', x, y + 26, PANEL.w - 40, 20, 5) + 8;
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText('Terrain guide', x, y);
    ctx.fillStyle = DIM;
    ctx.font = '14px Georgia, serif';
    y = wrapText(ctx, 'Pinewood +2 def/+20 avoid · Crag +3/+25 · Village & Fort heal · River blocks ground units · Bows +6 vs flyers · Magic halves defence · Speed +4 strikes twice.', x, y + 20, PANEL.w - 40, 19, 4) + 6;
  }

  // damage forecast box
  if (ui.forecast) {
    const f = ui.forecast;
    ctx.fillStyle = 'rgba(120,36,24,0.55)';
    roundRect(ctx, x - 6, y, PANEL.w - 28, 86, 10); ctx.fill();
    ctx.strokeStyle = '#ff9a6a';
    ctx.lineWidth = 1.4;
    roundRect(ctx, x - 6, y, PANEL.w - 28, 86, 10); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe9d8';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText('⚔ ' + f.attackerName + ' → ' + f.defenderName + (f.skillName ? ' · ' + f.skillName : ''), x + 6, y + 22);
    ctx.font = '15px Georgia, serif';
    ctx.fillText('Damage ' + f.attacker.damage + (f.attackerDoubles ? ' ×2' : '') + '   Hit ' + f.attacker.hit + '%   Crit ' + f.attacker.crit + '%' +
      (f.attacker.lethal ? '   ☠ LETHAL' : ''), x + 6, y + 44);
    if (f.defender) {
      ctx.fillStyle = '#ffb3a3';
      ctx.fillText('Counter: ' + f.defender.damage + (f.defenderDoubles ? ' ×2' : '') + ' dmg, ' + f.defender.hit + '% hit', x + 6, y + 66);
    } else {
      ctx.fillStyle = '#b8e6b8';
      ctx.fillText('No counterattack — a clean strike.', x + 6, y + 66);
      ctx.fillStyle = '#ffe9d8';
    }
    y += 86 + 12;
  }

  // action buttons
  const actions = ui.actions || [];
  let bx = x;
  for (const action of actions) {
    const w = action.w || 118;
    if (bx + w > PANEL.x + PANEL.w - 14) { bx = x; y += 50; }
    drawButton(ctx, ui, action.id, bx, y, w, 42, action.label, action);
    bx += w + 10;
  }
  if (actions.length) y += 56;

  // battle log (last lines)
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Battle log', x, Math.max(y + 6, PANEL.y + PANEL.h - 96));
  ctx.fillStyle = DIM;
  ctx.font = '13.5px Georgia, serif';
  const lines = battle.log.slice(-4);
  lines.forEach((line, i) => {
    const yy = Math.max(y + 6, PANEL.y + PANEL.h - 96) + 20 + i * 18;
    if (yy < PANEL.y + PANEL.h - 8) wrapText(ctx, '· ' + line, x, yy, PANEL.w - 40, 17, 1);
  });
}

export function paintTurnStrip(ctx, battle, ui) {
  const y = 636;
  ctx.fillStyle = 'rgba(24,16,10,0.92)';
  roundRect(ctx, 24, y, 792, 62, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(232,182,76,0.45)';
  roundRect(ctx, 24, y, 792, 62, 12); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText('TURN ORDER', 40, y + 22);
  const order = battle.units.filter((u) => u.hp > 0)
    .slice().sort((a, b) => (a.side === b.side ? b.spd - a.spd : a.side === 'player' ? -1 : 1));
  let cx = 40;
  for (const unit of order.slice(0, 13)) {
    ctx.globalAlpha = unit.acted && unit.side === 'player' ? 0.4 : 1;
    ctx.fillStyle = unit.colour;
    ctx.beginPath(); ctx.arc(cx + 13, y + 42, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = unit.side === 'player' ? '#4aa3ff' : '#ff5a4a';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(cx + 13, y + 42, 12, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#1d140d';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(unit.name[0], cx + 13, y + 46);
    ctx.fillStyle = DIM;
    ctx.font = '10.5px Georgia, serif';
    ctx.fillText(unit.name.split(' ').pop().slice(0, 7), cx + 13, y + 59);
    ctx.globalAlpha = 1;
    cx += 56;
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.font = '13px Georgia, serif';
  ctx.fillText(ui.hint || 'Click hero → move → attack / skill / wait · E end turn · D danger · Esc undo/pause', 168, y + 22);
  // end turn + danger buttons on the right of the strip area
  drawButton(ctx, ui, 'danger', 840, y, 196, 62, ui.showDanger ? '⚠ Danger: ON (D)' : '⚠ Danger zone (D)', { active: ui.showDanger, font: 16 });
  drawButton(ctx, ui, 'endTurn', 1050, y, 206, 62, 'END TURN  (E)  ▶', { primary: true, enabled: battle.phase === 'player' && !ui.busy, font: 17 });
  void BOARD;
}

// ---- full screens -----------------------------------------------------------

export function paintCampaign(ctx, progress, ui, tick) {
  paintBackdrop(ctx, tick);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('🔥 EMBER BANNER', VIEW.w / 2, 104);
  ctx.fillStyle = INK;
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText('Six chapters of grid tactics: terrain, intent, forecasts and a banner that must not fall.', VIEW.w / 2, 140);
  // winding campaign path
  const nodes = CHAPTERS.map((c, i) => ({ x: 190 + i * 180, y: 330 + (i % 2 ? -64 : 64), chapter: c, index: i }));
  ctx.strokeStyle = 'rgba(232,182,76,0.6)';
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 9]);
  ctx.beginPath();
  nodes.forEach((n, i) => { if (i === 0) ctx.moveTo(n.x, n.y); else ctx.quadraticCurveTo((n.x + nodes[i - 1].x) / 2, (n.y + nodes[i - 1].y) / 2 - 40, n.x, n.y); });
  ctx.stroke();
  ctx.setLineDash([]);
  for (const node of nodes) {
    const unlocked = node.index < progress.unlocked;
    const cleared = progress.cleared.includes(node.index);
    ui.buttons.push({ id: 'chapter', x: node.x - 62, y: node.y - 62, w: 124, h: 150, enabled: unlocked, data: node.index });
    ctx.fillStyle = cleared ? '#7d5a24' : unlocked ? '#b84a2e' : 'rgba(80,66,48,0.8)';
    ctx.beginPath(); ctx.arc(node.x, node.y, 44, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(node.x, node.y, 44, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff3da';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText(unlocked ? String(node.index + 1) : '🔒', node.x, node.y + 11);
    if (cleared) { ctx.font = '18px Georgia, serif'; ctx.fillText('★ cleared', node.x, node.y - 54); }
    ctx.fillStyle = unlocked ? INK : DIM;
    ctx.font = 'bold 15.5px Georgia, serif';
    const short = node.chapter.name.split('·')[1].trim();
    wrapText(ctx, short, node.x, node.y + 68, 160, 19, 2);
    ctx.fillStyle = DIM;
    ctx.font = '13px Georgia, serif';
    wrapText(ctx, node.chapter.objective, node.x, node.y + 106, 168, 16, 2);
  }
  ctx.fillStyle = DIM;
  ctx.font = '16px Georgia, serif';
  ctx.fillText('Heroes keep levels and XP between chapters · Progress saves in this browser · Click a chapter to march', VIEW.w / 2, 620);
  drawButton(ctx, ui, 'howTo', VIEW.w / 2 - 260, 640, 240, 48, '📖 How to play', {});
  drawButton(ctx, ui, 'mute', VIEW.w / 2 + 20, 640, 240, 48, ui.muted ? '🔇 Sound: off (M)' : '🔊 Sound: on (M)', {});
}

export function paintHowTo(ctx, ui) {
  ctx.fillStyle = 'rgba(10,7,4,0.78)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = '#2b1e12';
  roundRect(ctx, 300, 92, 680, 536, 18); ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  roundRect(ctx, 300, 92, 680, 536, 18); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 32px Georgia, serif';
  ctx.fillText('How to play', 340, 148);
  ctx.fillStyle = INK;
  ctx.font = '17px Georgia, serif';
  const lines = [
    '1. Click a hero — blue tiles are movement, red tiles are attack range.',
    '2. Click a blue tile to move (Esc undoes before you act).',
    '3. Hover an enemy to preview damage, hit %, crit and the counter.',
    '4. Attack, use a skill (nova, pin, mend, rally, aegis, dive) or Wait.',
    '5. Red intent tags show who each enemy plans to hit next phase.',
    '6. Press D for the full danger zone. Press E to end your turn.',
    '',
    'Terrain matters: pinewood and crags grant defence and avoid,',
    'villages and forts heal, rivers block ground units, lava burns.',
    'Bows deal +6 to flyers. Magic halves defence. Speed +4 doubles.',
    'Zone of control: moving beside an enemy stops your movement.',
    'If Rowan falls the chapter is lost. Heroes level up and persist.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 340, 192 + i * 30));
  drawButton(ctx, ui, 'closeHowTo', VIEW.w / 2 - 110, 552, 220, 50, 'To battle!', { primary: true });
}

export function paintUnitDetail(ctx, battle, unit, ui) {
  ctx.fillStyle = 'rgba(10,7,4,0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = '#2b1e12';
  roundRect(ctx, 330, 84, 620, 552, 18); ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  roundRect(ctx, 330, 84, 620, 552, 18); ctx.stroke();
  const x = 376;
  let y = 150;
  ctx.textAlign = 'left';
  ctx.fillStyle = unit.colour;
  ctx.beginPath(); ctx.arc(x + 26, y - 14, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d140d';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(unit.name[0], x + 26, y - 5);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = 'bold 36px Georgia, serif';
  ctx.fillText(unit.name + ' · Level ' + unit.level, x + 68, y);
  ctx.fillStyle = DIM;
  ctx.font = '18px Georgia, serif';
  ctx.fillText(unit.title + ' — ' + unit.weapon, x + 68, y + 28);
  y += 74;
  ctx.fillStyle = INK;
  ctx.font = '17px Georgia, serif';
  y = wrapText(ctx, unit.blurb, x, y, 528, 23, 3) + 14;
  const stats = [
    ['HP', unit.hp + ' / ' + unit.maxHp], ['Attack', unit.atk], ['Defence', unit.def],
    ['Speed', unit.spd], ['Move', unit.move + (unit.flying ? ' (flying)' : '')],
    ['Range', unit.range[0] + '–' + unit.range[1]], ['Hit', unit.hit + '%'], ['Crit', unit.crit + '%'],
  ];
  stats.forEach(([label, value], i) => {
    const sx = x + (i % 2) * 270;
    const sy = y + Math.floor(i / 2) * 34;
    ctx.fillStyle = DIM;
    ctx.font = '16px Georgia, serif';
    ctx.fillText(label, sx, sy);
    ctx.fillStyle = INK;
    ctx.font = 'bold 18px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(value), sx + 230, sy);
    ctx.textAlign = 'left';
  });
  y += 4 * 34 + 18;
  if (unit.skill) {
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('Skill — ' + unit.skill.name, x, y);
    ctx.fillStyle = DIM;
    ctx.font = '16.5px Georgia, serif';
    y = wrapText(ctx, unit.skill.blurb, x, y + 26, 528, 22, 3) + 12;
  }
  const terrain = TERRAIN[terrainKeyAt(battle.chapter, unit.x, unit.y)];
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('Standing on: ' + terrain.name, x, y);
  ctx.fillStyle = DIM;
  ctx.font = '16px Georgia, serif';
  wrapText(ctx, terrain.blurb, x, y + 24, 528, 21, 2);
  drawButton(ctx, ui, 'closeDetail', VIEW.w / 2 - 110, 556, 220, 50, 'Back to battle', { primary: true });
}

export function paintPause(ctx, ui) {
  ctx.fillStyle = 'rgba(10,7,4,0.74)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('⏸ Paused', VIEW.w / 2, 238);
  ctx.fillStyle = DIM;
  ctx.font = '17px Georgia, serif';
  ctx.fillText('The banner waits. No timers, no pressure — tactics at your pace.', VIEW.w / 2, 274);
  drawButton(ctx, ui, 'resume', VIEW.w / 2 - 150, 308, 300, 54, '▶ Resume (Esc)', { primary: true });
  drawButton(ctx, ui, 'restartChapter', VIEW.w / 2 - 150, 376, 300, 54, '↻ Restart chapter', {});
  drawButton(ctx, ui, 'toCampaign', VIEW.w / 2 - 150, 444, 300, 54, '🗺 Campaign map', {});
  drawButton(ctx, ui, 'mute', VIEW.w / 2 - 150, 512, 300, 54, ui.muted ? '🔇 Sound: off (M)' : '🔊 Sound: on (M)', {});
}

export function paintResult(ctx, battle, ui, stars) {
  const victory = battle.result === 'victory';
  ctx.fillStyle = victory ? 'rgba(30,22,8,0.80)' : 'rgba(28,8,6,0.84)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.font = '76px Georgia, serif';
  ctx.fillText(victory ? '🏆' : '💀', VIEW.w / 2, 168);
  ctx.fillStyle = victory ? '#ffd98a' : '#ff9a8a';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText(victory ? 'VICTORY!' : 'THE BANNER FALLS', VIEW.w / 2, 238);
  if (victory) {
    ctx.font = '44px Georgia, serif';
    ctx.fillStyle = GOLD;
    ctx.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), VIEW.w / 2, 292);
  }
  ctx.fillStyle = INK;
  ctx.font = '19px Georgia, serif';
  const heroesLeft = battle.units.filter((u) => u.side === 'player' && u.hp > 0).length;
  ctx.fillText(battle.chapter.name + ' — finished in ' + battle.turn + ' turns (par ' + battle.chapter.par + ')', VIEW.w / 2, 338);
  ctx.fillStyle = DIM;
  ctx.font = '17px Georgia, serif';
  ctx.fillText(heroesLeft + ' of ' + battle.chapter.heroes.length + ' heroes standing · ' + battle.kills + ' enemies defeated · ' +
    battle.damageDealt + ' damage dealt', VIEW.w / 2, 368);
  const leveled = battle.units.filter((u) => u.side === 'player' && u.hp > 0)
    .map((u) => u.name + ' Lv' + u.level).join('   ·   ');
  ctx.fillText(leveled, VIEW.w / 2, 398);
  if (victory && battle.chapterIndex < CHAPTERS.length - 1) {
    drawButton(ctx, ui, 'nextChapter', VIEW.w / 2 - 320, 440, 300, 56, '▶ Next chapter', { primary: true });
    drawButton(ctx, ui, 'toCampaign', VIEW.w / 2 + 20, 440, 300, 56, '🗺 Campaign map', {});
  } else if (victory) {
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 21px Georgia, serif';
    ctx.fillText('The Pale Warlord is beaten. The ember banner flies again. 🔥', VIEW.w / 2, 440);
    drawButton(ctx, ui, 'toCampaign', VIEW.w / 2 - 150, 470, 300, 56, '🗺 Campaign map', { primary: true });
  } else {
    drawButton(ctx, ui, 'restartChapter', VIEW.w / 2 - 320, 440, 300, 56, '↻ Try again', { primary: true });
    drawButton(ctx, ui, 'toCampaign', VIEW.w / 2 + 20, 440, 300, 56, '🗺 Campaign map', {});
  }
}
