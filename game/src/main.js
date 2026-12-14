// main.js — Ember Banner screen flow, input, action resolution and screenshot staging.
// Screens: campaign map -> battle (player phase / enemy phase) -> victory or defeat.

import { CHAPTERS } from './data.js';
import { movementRange, attackTilesFrom, pathTo, unitAt, manhattan, keyOf } from './pathfinding.js';
import { exchangeForecast, resolveStrike, experienceFor, applyExperience } from './combat.js';
import { planEnemyMove, computeIntents, combinedDanger } from './ai.js';
import {
  loadProgress, saveProgress, startBattle, living, checkBattleEnd,
  beginPhase, finishEnemyPhase, recordVictory, victoryStars,
} from './state.js';
import { VIEW, tileAtPixel, tileCentre, paintBattleBoard } from './render-board.js';
import {
  paintBackdrop, paintTopBar, paintSidePanel, paintTurnStrip,
  paintCampaign, paintHowTo, paintUnitDetail, paintPause, paintResult,
} from './render-ui.js';
import { makeRng } from './rng.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261214);

const progress = loadProgress();
setMuted(!!progress.muted);

const ui = {
  screen: 'campaign', battle: null, buttons: [], actions: [],
  selected: null, focusUnit: null, mode: 'idle', // idle|selected|action|skill|heal
  moveTiles: null, moveParent: null, attackTiles: null, healTiles: null,
  hoverTile: null, pathPreview: null, forecast: null,
  showDanger: false, danger: null, busy: false, paused: false,
  showHowTo: false, detailUnit: null, hint: '', muted: isMuted(),
  floaters: [], particles: [], animations: new Map(),
  undoSnapshot: null, skillArmed: false,
};

function announce(text) { statusEl.textContent = text; }
function logLine(text) {
  ui.battle.log.push(text);
  announce(text);
}
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function addFloater(unit, text, colour, big) {
  const c = tileCentre(unit.x, unit.y);
  ui.floaters.push({ px: c.px, py: c.py - 34, text, colour, big: !!big, age: 0 });
}
function burst(unit, colour, count) {
  const c = tileCentre(unit.x, unit.y);
  for (let i = 0; i < (count || 14); i++) {
    const angle = (i / (count || 14)) * Math.PI * 2;
    ui.particles.push({
      px: c.px, py: c.py - 8, r: 2.5 + (i % 3), colour, age: 0,
      vx: Math.cos(angle) * 1.7, vy: Math.sin(angle) * 1.7 - 0.8,
    });
  }
}

// ---- battle setup -----------------------------------------------------------

function enterChapter(index) {
  ui.battle = startBattle(index, progress, makeRng(seed + index * 7919));
  ui.screen = 'battle';
  ui.selected = null;
  ui.focusUnit = null;
  ui.mode = 'idle';
  ui.showDanger = false;
  ui.paused = false;
  ui.detailUnit = null;
  ui.hint = 'Click a hero to move. Red tags = enemy intent.';
  announce(ui.battle.chapter.name + '. ' + ui.battle.chapter.objective);
  sfx.turnStart();
}

function clearSelection() {
  ui.selected = null;
  ui.mode = 'idle';
  ui.moveTiles = null;
  ui.attackTiles = null;
  ui.healTiles = null;
  ui.pathPreview = null;
  ui.forecast = null;
  ui.skillArmed = false;
  ui.undoSnapshot = null;
}

function selectUnit(unit) {
  ui.selected = unit;
  ui.focusUnit = unit;
  ui.skillArmed = false;
  if (unit.side === 'player' && !unit.acted && ui.battle.phase === 'player' && !ui.busy) {
    const { reachable, parent } = movementRange(ui.battle.chapter, ui.battle.units, unit);
    ui.moveTiles = reachable;
    ui.moveParent = parent;
    // Red fringe: tiles this unit could attack after moving, beyond its blue move tiles.
    const fringe = new Map();
    for (const tile of reachable.values()) {
      for (const t of attackTilesFrom(tile.x, tile.y, unit.range)) {
        if (!reachable.has(keyOf(t.x, t.y))) fringe.set(keyOf(t.x, t.y), t);
      }
    }
    ui.attackTiles = [...fringe.values()];
    ui.mode = 'selected';
    ui.hint = unit.name + ': click a blue tile to move, or Wait to stay.';
  } else {
    ui.moveTiles = null;
    ui.attackTiles = attackTilesFrom(unit.x, unit.y, unit.range);
    ui.mode = 'idle';
    ui.hint = unit.name + ' — ' + unit.title + '.';
  }
  sfx.select();
  updateForecast();
}

function targetsInRange(unit, side) {
  return living(ui.battle, side).filter((t) => {
    const d = manhattan(unit, t);
    return d >= unit.range[0] && d <= unit.range[1];
  });
}

function afterMove(unit) {
  ui.mode = 'action';
  ui.moveTiles = null;
  ui.pathPreview = null;
  ui.attackTiles = attackTilesFrom(unit.x, unit.y, unit.range);
  ui.hint = unit.name + ' moved. Click a red-ringed enemy, use a skill, or Wait.';
  updateForecast();
}

async function animateMove(unit, path) {
  for (let i = 1; i < path.length; i++) {
    const from = tileCentre(path[i - 1].x, path[i - 1].y);
    const to = tileCentre(path[i].x, path[i].y);
    const started = performance.now();
    await new Promise((resolve) => {
      const step = (now) => {
        const t = Math.min(1, (now - started) / 130);
        ui.animations.set(unit.uid, {
          px: from.px + (to.px - from.px) * t,
          py: from.py + (to.py - from.py) * t - Math.sin(t * Math.PI) * 7,
        });
        if (t < 1) requestAnimationFrame(step);
        else { ui.animations.delete(unit.uid); resolve(); }
      };
      requestAnimationFrame(step);
    });
    unit.x = path[i].x;
    unit.y = path[i].y;
  }
}

async function moveSelectedTo(tile) {
  const unit = ui.selected;
  ui.undoSnapshot = { unit, x: unit.x, y: unit.y };
  const path = pathTo(ui.moveParent, unit, tile.x, tile.y);
  unit.movedTiles = path.length - 1;
  ui.busy = true;
  sfx.move();
  await animateMove(unit, path);
  ui.busy = false;
  ui.focusUnit = unit;
  afterMove(unit);
  checkEnd();
}

function undoMove() {
  if (!ui.undoSnapshot || ui.mode !== 'action') return false;
  const { unit, x, y } = ui.undoSnapshot;
  unit.x = x;
  unit.y = y;
  unit.movedTiles = 0;
  ui.undoSnapshot = null;
  selectUnit(unit);
  ui.hint = 'Move undone. ' + unit.name + ' can choose again.';
  return true;
}

// ---- combat resolution ------------------------------------------------------

async function strikeSequence(attacker, defender, bonus, opts) {
  const battle = ui.battle;
  const options = opts || {};
  const events = [];
  const doStrike = async (a, d, b) => {
    const event = resolveStrike(battle.rng, battle.chapter, a, d, b);
    events.push(event);
    if (event.kind === 'miss') {
      addFloater(d, 'MISS', '#d8e6f2');
      sfx.miss();
      logLine(a.name + ' missed ' + d.name + ' (' + event.forecast.hit + '% to hit).');
    } else {
      addFloater(d, (event.crit ? 'CRIT ' : '') + '-' + event.damage, event.crit ? '#ffd23a' : '#ff7a5c', event.crit);
      burst(d, a.magic ? '#ffb347' : '#ff9a6a', event.crit ? 22 : 13);
      if (a.cls === 'archer' || a.cls === 'bowman') sfx.bow();
      else if (a.magic) sfx.fire();
      else sfx.sword();
      if (a.side === 'player') battle.damageDealt += event.damage;
      logLine(a.name + ' hit ' + d.name + ' for ' + event.damage + (event.crit ? ' (critical!)' : '') + '.');
      if (event.kind === 'kill') {
        addFloater(d, '☠', '#fff', true);
        if (d.side === 'enemy') battle.kills += 1;
        logLine(d.name + ' falls!');
      }
    }
    await delay(430);
    return event;
  };

  const first = await doStrike(attacker, defender, bonus);
  if (defender.hp > 0 && !options.noCounter) {
    const d = manhattan(defender, attacker);
    if (d >= defender.range[0] && d <= defender.range[1]) {
      await doStrike(defender, attacker);
    }
  }
  if (attacker.hp > 0 && defender.hp > 0 && attacker.spd - defender.spd >= 4) {
    addFloater(attacker, 'DOUBLE!', '#8fc7ff');
    await doStrike(attacker, defender, bonus);
  }
  if (first.kind !== 'miss' && attacker.side === 'player') {
    const xp = experienceFor(attacker, defender, defender.hp <= 0);
    const gains = applyExperience(attacker, xp);
    addFloater(attacker, '+' + xp + ' XP', '#8fc7ff');
    if (gains) {
      addFloater(attacker, 'LEVEL UP!', '#ffd23a', true);
      burst(attacker, '#ffd23a', 26);
      sfx.levelUp();
      logLine(attacker.name + ' reached level ' + attacker.level + '!');
      await delay(500);
    }
  }
  return events;
}

async function finishUnitAction(unit) {
  unit.acted = true;
  ui.battle.intents = computeIntents(ui.battle.chapter, ui.battle.units);
  clearSelection();
  ui.focusUnit = unit;
  if (checkEnd()) return;
  const remaining = living(ui.battle, 'player').filter((u) => !u.acted);
  ui.hint = remaining.length
    ? remaining.length + ' hero(es) still to act. E ends the turn.'
    : 'All heroes acted — press E / END TURN.';
}

async function playerAttack(defender, useSkill) {
  const unit = ui.selected;
  if (!unit || ui.busy) return;
  ui.busy = true;
  let bonus = {};
  let noCounter = false;
  if (useSkill && unit.skill) {
    if (unit.skill.kind === 'pin') bonus = { power: unit.skill.power - unit.atk + 4 };
    if (unit.skill.kind === 'dive') bonus = unit.movedTiles >= 4 ? { power: 5, hit: 20 } : {};
    if (unit.skill.kind === 'nova') { bonus = { power: unit.skill.power - unit.atk + 5 }; noCounter = true; }
    logLine(unit.name + ' uses ' + unit.skill.name + '!');
  }
  await strikeSequence(unit, defender, bonus, { noCounter });
  if (useSkill && unit.skill && unit.skill.kind === 'pin' && defender.hp > 0) {
    defender.pinned = true;
    addFloater(defender, 'PINNED', '#ffe9a8', true);
    logLine(defender.name + ' is pinned and cannot move next phase.');
  }
  if (useSkill && unit.skill && unit.skill.kind === 'nova') {
    const neighbours = living(ui.battle, 'enemy').filter((e) => e !== defender && manhattan(e, defender) === 1);
    for (const foe of neighbours) {
      foe.hp = Math.max(0, foe.hp - 7);
      addFloater(foe, '-7 splash', '#ffb347');
      burst(foe, '#ffb347', 16);
      if (foe.hp <= 0) { ui.battle.kills += 1; logLine(foe.name + ' is caught in the nova and falls!'); }
    }
    if (neighbours.length) await delay(420);
  }
  ui.busy = false;
  await finishUnitAction(unit);
}

async function playerHeal(target) {
  const unit = ui.selected;
  ui.busy = true;
  const healed = Math.min(unit.skill.power, target.maxHp - target.hp);
  target.hp += healed;
  addFloater(target, '+' + healed + ' HP', '#7fe6a0', true);
  burst(target, '#7fe6a0', 18);
  sfx.heal();
  logLine(unit.name + ' mends ' + target.name + ' for ' + healed + ' HP.');
  await delay(460);
  ui.busy = false;
  await finishUnitAction(unit);
}

async function playerSelfSkill() {
  const unit = ui.selected;
  ui.busy = true;
  if (unit.skill.kind === 'rally') {
    let count = 0;
    for (const ally of living(ui.battle, 'player')) {
      if (manhattan(ally, unit) <= 2) { ally.rallyBonus = 3; count++; addFloater(ally, '+3 ATK', '#ffd23a'); }
    }
    logLine(unit.name + ' rallies ' + count + ' allies: +3 attack this turn.');
    sfx.turnStart();
  } else if (unit.skill.kind === 'aegis') {
    unit.aegisBonus = 5;
    addFloater(unit, 'AEGIS +5 DEF', '#b8aef0', true);
    burst(unit, '#b8aef0', 18);
    logLine(unit.name + ' takes Aegis Stance: +5 defence, enemies target him.');
    sfx.select();
  }
  await delay(460);
  ui.busy = false;
  await finishUnitAction(unit);
}

// ---- enemy phase ------------------------------------------------------------

async function runEnemyPhase() {
  const battle = ui.battle;
  ui.busy = true;
  clearSelection();
  battle.phase = 'enemy';
  sfx.enemyTurn();
  logLine('Enemy turn ' + battle.turn + ' — they move on their intent.');
  await delay(650);
  for (const event of beginPhase(battle, 'enemy')) {
    addFloater(event.unit, event.kind === 'heal' ? '+' + event.amount : event.note, event.kind === 'heal' ? '#7fe6a0' : '#ffb347');
  }
  for (const enemy of living(battle, 'enemy')) {
    if (battle.result) break;
    if (enemy.hp <= 0) continue;
    ui.focusUnit = enemy;
    const plan = planEnemyMove(battle.chapter, battle.units, enemy);
    if (!enemy.pinned && (plan.moveTo.x !== enemy.x || plan.moveTo.y !== enemy.y)) {
      const { parent } = movementRange(battle.chapter, battle.units, enemy);
      const path = pathTo(parent, enemy, plan.moveTo.x, plan.moveTo.y);
      sfx.move();
      await animateMove(enemy, path);
    }
    enemy.acted = true;
    if (plan.target && plan.target.hp > 0) {
      const d = manhattan(enemy, plan.target);
      if (d >= enemy.range[0] && d <= enemy.range[1]) {
        await strikeSequence(enemy, plan.target);
        if (checkEnd()) break;
      }
    }
    await delay(240);
  }
  ui.busy = false;
  if (!battle.result && !checkEnd()) {
    finishEnemyPhase(battle);
    for (const event of beginPhase(battle, 'player')) {
      addFloater(event.unit, event.kind === 'heal' ? '+' + event.amount + ' HP' : '-' + event.amount + ' ' + event.note,
        event.kind === 'heal' ? '#7fe6a0' : '#ffb347');
      logLine(event.unit.name + (event.kind === 'heal' ? ' recovers ' + event.amount + ' HP at the ' : ' is scorched by the ') + event.note + '.');
    }
    ui.danger = combinedDanger(battle.chapter, battle.units);
    sfx.turnStart();
    logLine('Your turn ' + battle.turn + '. ' + battle.chapter.objective + '.');
    ui.hint = 'Your turn. Red tags show fresh enemy intent.';
  }
}

function checkEnd() {
  const battle = ui.battle;
  if (!battle || battle.result) return battle && battle.result;
  const result = checkBattleEnd(battle);
  if (!result) return null;
  battle.result = result;
  clearSelection();
  if (result === 'victory') {
    recordVictory(progress, battle);
    sfx.victory();
    logLine('Victory! The banner holds ' + battle.chapter.name + '.');
  } else {
    sfx.defeat();
    logLine('Defeat. The banner falls — but embers can be rekindled.');
  }
  return result;
}

// ---- forecast & actions -----------------------------------------------------

function updateForecast() {
  ui.forecast = null;
  const unit = ui.selected;
  if (!unit || !ui.hoverTile || unit.side !== 'player') return;
  const target = unitAt(ui.battle.units, ui.hoverTile.x, ui.hoverTile.y);
  if (!target || target.side !== 'enemy') return;
  // Forecast from the best tile the unit can strike from (current or reachable).
  let from = null;
  const dNow = manhattan(unit, target);
  if (dNow >= unit.range[0] && dNow <= unit.range[1]) from = { x: unit.x, y: unit.y };
  else if (ui.moveTiles) {
    for (const tile of ui.moveTiles.values()) {
      const d = manhattan(tile, target);
      if (d >= unit.range[0] && d <= unit.range[1]) { from = tile; break; }
    }
  }
  if (!from) return;
  const ghost = { ...unit, x: from.x, y: from.y };
  let bonus = {};
  let skillName = null;
  if (ui.skillArmed && unit.skill) {
    skillName = unit.skill.name;
    if (unit.skill.kind === 'pin') bonus = { power: unit.skill.power - unit.atk + 4 };
    if (unit.skill.kind === 'dive' && unit.movedTiles >= 4) bonus = { power: 5, hit: 20 };
    if (unit.skill.kind === 'nova') bonus = { power: unit.skill.power - unit.atk + 5 };
  }
  const f = exchangeForecast(ui.battle.chapter, ghost, target, bonus);
  ui.forecast = { ...f, attackerName: unit.name, defenderName: target.name, skillName };
  if (ui.skillArmed && unit.skill && unit.skill.kind === 'nova') ui.forecast.defender = null;
}

function buildActions() {
  ui.actions = [];
  const battle = ui.battle;
  if (!battle || battle.result || ui.busy || battle.phase !== 'player') return;
  const unit = ui.selected;
  if (unit && unit.side === 'player' && !unit.acted) {
    if (ui.mode === 'action') {
      const foes = targetsInRange(unit, 'enemy');
      ui.actions.push({ id: 'attackHint', label: foes.length ? '⚔ Click enemy' : '⚔ No target', w: 150, enabled: foes.length > 0 });
      if (unit.skill) {
        ui.actions.push({
          id: 'skill', label: '✦ ' + unit.skill.name, w: 190,
          active: ui.skillArmed || ui.mode === 'heal',
        });
      }
      ui.actions.push({ id: 'wait', label: '⏳ Wait', w: 104 });
      ui.actions.push({ id: 'undo', label: '↩ Undo move', w: 140 });
    } else if (ui.mode === 'selected') {
      ui.actions.push({ id: 'wait', label: '⏳ Wait here', w: 140 });
      if (unit.skill && (unit.skill.kind === 'rally' || unit.skill.kind === 'aegis' || unit.skill.kind === 'mend')) {
        ui.actions.push({ id: 'skillHere', label: '✦ ' + unit.skill.name, w: 190 });
      }
    }
    ui.actions.push({ id: 'detail', label: '🔍 Details', w: 128 });
  } else if (ui.focusUnit) {
    ui.actions.push({ id: 'detail', label: '🔍 Unit details', w: 170 });
  }
}

// ---- input ------------------------------------------------------------------

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    px: (event.clientX - rect.left) * (VIEW.w / rect.width),
    py: (event.clientY - rect.top) * (VIEW.h / rect.height),
  };
}

async function handleButton(button) {
  const battle = ui.battle;
  sfx.click();
  switch (button.id) {
    case 'chapter': enterChapter(button.data); break;
    case 'howTo': ui.showHowTo = true; break;
    case 'closeHowTo': ui.showHowTo = false; break;
    case 'mute':
      setMuted(!isMuted());
      ui.muted = isMuted();
      progress.muted = ui.muted;
      saveProgress(progress);
      break;
    case 'danger':
      ui.showDanger = !ui.showDanger;
      if (ui.showDanger) ui.danger = combinedDanger(battle.chapter, battle.units);
      break;
    case 'endTurn':
      if (battle.phase === 'player' && !ui.busy && !battle.result) runEnemyPhase();
      break;
    case 'wait':
      if (ui.selected) { logLine(ui.selected.name + ' waits.'); await finishUnitAction(ui.selected); }
      break;
    case 'undo': undoMove(); break;
    case 'detail': ui.detailUnit = ui.selected || ui.focusUnit; break;
    case 'closeDetail': ui.detailUnit = null; break;
    case 'skillHere': {
      const unit = ui.selected;
      ui.undoSnapshot = { unit, x: unit.x, y: unit.y };
      ui.mode = 'action';
      ui.moveTiles = null;
      ui.attackTiles = attackTilesFrom(unit.x, unit.y, unit.range);
      handleSkillButton();
      break;
    }
    case 'skill': handleSkillButton(); break;
    case 'attackHint':
      ui.skillArmed = false;
      ui.healTiles = null;
      ui.hint = 'Click a highlighted enemy to attack (forecast on hover).';
      updateForecast();
      break;
    case 'resume': ui.paused = false; break;
    case 'restartChapter': enterChapter(battle.chapterIndex); break;
    case 'nextChapter': enterChapter(Math.min(CHAPTERS.length - 1, battle.chapterIndex + 1)); break;
    case 'toCampaign':
      ui.screen = 'campaign';
      ui.battle = null;
      ui.paused = false;
      clearSelection();
      break;
    default: break;
  }
}

function handleSkillButton() {
  const unit = ui.selected;
  if (!unit || !unit.skill) return;
  const kind = unit.skill.kind;
  if (kind === 'rally' || kind === 'aegis') { playerSelfSkill(); return; }
  if (kind === 'mend') {
    ui.mode = 'heal';
    ui.skillArmed = true;
    ui.healTiles = living(ui.battle, 'player')
      .filter((a) => a !== unit && manhattan(a, unit) <= 2)
      .map((a) => ({ x: a.x, y: a.y }));
    ui.attackTiles = null;
    ui.hint = 'Mend: click a wounded ally within 2 tiles.';
    return;
  }
  ui.skillArmed = !ui.skillArmed;
  ui.mode = 'action';
  ui.attackTiles = attackTilesFrom(unit.x, unit.y, unit.range);
  ui.hint = ui.skillArmed
    ? unit.skill.name + ' armed — click an enemy in range.'
    : 'Skill disarmed. Click an enemy for a normal attack.';
  updateForecast();
}

async function handleTileClick(tile) {
  const battle = ui.battle;
  if (!battle || battle.result || ui.busy || battle.phase !== 'player' || ui.paused || ui.detailUnit) return;
  const clicked = unitAt(battle.units, tile.x, tile.y);
  const unit = ui.selected;

  if (unit && ui.mode === 'heal' && clicked && clicked.side === 'player' && clicked !== unit
      && manhattan(clicked, unit) <= 2) {
    await playerHeal(clicked);
    return;
  }
  if (unit && ui.mode === 'action' && clicked && clicked.side === 'enemy') {
    const d = manhattan(unit, clicked);
    if (d >= unit.range[0] && d <= unit.range[1]) {
      await playerAttack(clicked, ui.skillArmed);
      return;
    }
  }
  if (unit && ui.mode === 'selected' && ui.moveTiles && ui.moveTiles.has(keyOf(tile.x, tile.y))
      && !(tile.x === unit.x && tile.y === unit.y)) {
    await moveSelectedTo(tile);
    return;
  }
  if (clicked) {
    if (clicked === unit && ui.mode === 'selected') {
      // second click on the hero: stay and open actions
      ui.undoSnapshot = { unit, x: unit.x, y: unit.y };
      afterMove(unit);
    } else selectUnit(clicked);
    return;
  }
  if (unit && ui.mode === 'selected') { clearSelection(); ui.focusUnit = null; }
}

canvas.addEventListener('pointermove', (event) => {
  const { px, py } = canvasPoint(event);
  ui.hoverTile = ui.screen === 'battle' ? tileAtPixel(px, py) : null;
  if (ui.selected && ui.mode === 'selected' && ui.hoverTile && ui.moveTiles
      && ui.moveTiles.has(keyOf(ui.hoverTile.x, ui.hoverTile.y))) {
    ui.pathPreview = pathTo(ui.moveParent, ui.selected, ui.hoverTile.x, ui.hoverTile.y);
  } else ui.pathPreview = null;
  if (ui.screen === 'battle' && ui.battle && ui.hoverTile && !ui.selected) {
    const hovered = unitAt(ui.battle.units, ui.hoverTile.x, ui.hoverTile.y);
    if (hovered) ui.focusUnit = hovered;
  }
  updateForecast();
});

canvas.addEventListener('pointerdown', async (event) => {
  const { px, py } = canvasPoint(event);
  const button = ui.buttons.slice().reverse().find((b) => b.enabled !== false
    && px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
  if (button) { await handleButton(button); return; }
  if (ui.screen !== 'battle' || ui.showHowTo) return;
  const tile = tileAtPixel(px, py);
  if (tile) await handleTileClick(tile);
});

window.addEventListener('keydown', async (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { handleButton({ id: 'mute' }); return; }
  if (ui.screen !== 'battle' || !ui.battle) return;
  if (key === 'escape') {
    if (ui.detailUnit) ui.detailUnit = null;
    else if (!undoMove()) ui.paused = !ui.paused;
    return;
  }
  if (key === 'p') { ui.paused = !ui.paused; return; }
  if (ui.paused || ui.busy || ui.battle.result) return;
  if (key === 'e' && ui.battle.phase === 'player') runEnemyPhase();
  else if (key === 'd') handleButton({ id: 'danger' });
  else if (key === 'tab') {
    event.preventDefault();
    const ready = living(ui.battle, 'player').filter((u) => !u.acted);
    if (ready.length) selectUnit(ready[0]);
  } else if (['1', '2', '3', '4', '5', '6'].includes(key)) {
    const heroes = living(ui.battle, 'player');
    const hero = heroes[Number(key) - 1];
    if (hero) selectUnit(hero);
  } else if (key.startsWith('arrow')) {
    event.preventDefault();
    const cur = ui.hoverTile || { x: 5, y: 4 };
    const next = { ...cur };
    if (key === 'arrowleft') next.x = Math.max(0, cur.x - 1);
    if (key === 'arrowright') next.x = Math.min(11, cur.x + 1);
    if (key === 'arrowup') next.y = Math.max(0, cur.y - 1);
    if (key === 'arrowdown') next.y = Math.min(7, cur.y + 1);
    ui.hoverTile = next;
    updateForecast();
  } else if (key === 'enter' && ui.hoverTile) {
    await handleTileClick(ui.hoverTile);
  }
});

// ---- screenshot staging (?shot=cover|map|detail|victory) --------------------
// Real game states arranged deterministically; rendering is the game's own code.

function stageShot(name) {
  if (name === 'map') {
    progress.unlocked = Math.max(progress.unlocked, 4);
    progress.cleared = [0, 1, 2];
    ui.screen = 'campaign';
    return;
  }
  if (name === 'victory') {
    enterChapter(5);
    const battle = ui.battle;
    battle.turn = 8;
    battle.kills = 8;
    battle.damageDealt = 164;
    for (const enemy of battle.units.filter((u) => u.side === 'enemy')) enemy.hp = 0;
    for (const hero of living(battle, 'player')) { hero.level += 3; hero.hp = Math.max(9, hero.hp - 7); }
    battle.result = 'victory';
    return;
  }
  if (name === 'detail') {
    enterChapter(2);
    const sable = ui.battle.units.find((u) => u.id === 'sable');
    sable.level = 5;
    sable.xp = 64;
    sable.atk += 4; sable.maxHp += 12; sable.hp = sable.maxHp - 5;
    ui.battle.turn = 4;
    ui.detailUnit = sable;
    ui.focusUnit = sable;
    return;
  }
  // cover: mid-battle on the Stone Bridge chapter, Rowan selected with
  // movement + attack fringe, forecast on the brute, intent tags visible.
  enterChapter(1);
  const battle = ui.battle;
  battle.turn = 4;
  const place = (id, x, y, hp) => {
    const u = battle.units.find((unit) => unit.id === id || unit.cls === id && unit.side === 'enemy' && !unit.placed);
    if (u) { u.x = x; u.y = y; if (hp) u.hp = hp; u.placed = true; }
    return u;
  };
  place('rowan', 3, 3, 24);
  place('brom', 4, 3, 31);
  place('wren', 3, 5, 19);
  place('sable', 2, 2, 17);
  place('kite', 5, 6, 22);
  place('mira', 2, 4, 21);
  const foes = battle.units.filter((u) => u.side === 'enemy');
  const spots = [[6, 3, 30], [7, 2, 18], [8, 4, 19], [8, 5, 21], [9, 3, 18], [10, 2, 24], [10, 6, 15]];
  foes.forEach((foe, i) => { const [x, y, hp] = spots[i]; foe.x = x; foe.y = y; foe.hp = hp; });
  for (const hero of living(battle, 'player')) { hero.level = 3; hero.xp = 45; }
  battle.log = [
    'Brom holds the bridge — raiders break on his shield.',
    'Wren pins the bowman: he cannot move next phase.',
    'Enemy intent shows the brute hunting Rowan.',
  ];
  battle.intents = computeIntents(battle.chapter, battle.units);
  const rowan = battle.units.find((u) => u.id === 'rowan');
  selectUnit(rowan);
  ui.hoverTile = { x: 6, y: 3 }; // the brute: forecast from a reachable tile
  ui.pathPreview = pathTo(ui.moveParent, rowan, 5, 3);
  updateForecast();
  ui.hint = 'Rowan selected: blue = move, red = attack after moving. Forecast vs the brute →';
}

// ---- render loop --------------------------------------------------------------

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.width = VIEW.w;
  canvas.height = VIEW.h;
  canvas.style.width = Math.floor(VIEW.w * scale) + 'px';
  canvas.style.height = Math.floor(VIEW.h * scale) + 'px';
  canvas.style.left = Math.floor((window.innerWidth - VIEW.w * scale) / 2) + 'px';
  canvas.style.top = Math.floor((window.innerHeight - VIEW.h * scale) / 2) + 'px';
  canvas.style.position = 'fixed';
}
window.addEventListener('resize', resize);
resize();

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(50, now - lastFrame);
  lastFrame = now;
  for (const f of ui.floaters) f.age += dt;
  ui.floaters = ui.floaters.filter((f) => f.age < 1150);
  for (const p of ui.particles) { p.age += dt; p.px += p.vx; p.py += p.vy; p.vy += 0.03; }
  ui.particles = ui.particles.filter((p) => p.age < 680);

  ui.buttons = [];
  if (ui.screen === 'campaign') {
    paintCampaign(ctx, progress, ui, now);
  } else if (ui.battle) {
    buildActions();
    paintBackdrop(ctx, now);
    paintTopBar(ctx, ui.battle, ui);
    paintBattleBoard(ctx, ui.battle, ui, now);
    paintSidePanel(ctx, ui.battle, ui);
    paintTurnStrip(ctx, ui.battle, ui);
    if (ui.detailUnit) paintUnitDetail(ctx, ui.battle, ui.detailUnit, ui);
    else if (ui.battle.result) paintResult(ctx, ui.battle, ui, victoryStars(ui.battle));
    else if (ui.paused) paintPause(ctx, ui);
  }
  if (ui.showHowTo) paintHowTo(ctx, ui);
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) stageShot(shot);
else if (params.get('chapter')) enterChapter(Math.min(CHAPTERS.length - 1, Number(params.get('chapter')) || 0));
requestAnimationFrame(frame);
