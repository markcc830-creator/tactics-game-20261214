[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/markcc830-creator/tactics-game-20261214/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/markcc830-creator/tactics-game-20261214/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

# 🔥 Ember Banner

A complete, original **turn-based tactics game** that plays offline in a desktop
browser from static files. Raiders burned the tollhouse and scattered the old
banner; Rowan raises an ember one instead. Lead six heroes across six chapters —
rout raiders, hold a stone bridge, survive a pinewood ambush, seize a wyvern
fort, defend a burning village, and face the Pale Warlord.

## Play

Open `game/index.html` in Chrome (or serve the folder: `python3 -m http.server -d game`).
No network, no build step, no dependencies — all art is painted on canvas at
runtime and all sound is synthesized with WebAudio.

- **Grid tactics** — click a hero: blue tiles are movement (Dijkstra over
  terrain costs, zone-of-control stops), red fringe is where they can strike
  after moving. Hover an enemy for a full damage forecast: damage, hit %,
  crit, doubling and the counterattack, before you commit.
- **Enemy intent** — every enemy telegraphs its plan (⚔ target + damage, or
  ➤ advance). Press `D` for the combined danger zone. The AI scores expected
  damage, kills, terrain safety and exposure; it hunts healers and Rowan.
- **Six classes, six skills** — Banner Knight (Rallying Cry), Longbow Scout
  (Pinning Shot, range 2–3), Ember Mage (Cinder Nova splash), Sky Lancer
  (flying, Diving Strike), Field Medic (Mend), Shield Warden (Aegis Stance).
- **Terrain that changes the plan** — pinewood/crag defence and avoid,
  rivers only flyers cross, bridge chokepoints, healing villages and forts,
  ash sand, lava vents. Bows deal +6 to flyers; magic halves defence;
  speed lead of 4 strikes twice.
- **Campaign** — 6 chapters with rout / seize / boss objectives, par turns,
  star ratings, XP and levels that persist between chapters, progress saved
  in `localStorage`, pause (`Esc`/`P`), undo-move, keyboard play
  (`1–6`, arrows + Enter, `Tab`, `E` end turn, `M` mute).

## Layout

- `game/index.html` — page shell
- `game/src/data.js` — terrain rules, unit classes, skills, campaign maps
- `game/src/pathfinding.js` — Dijkstra movement, attack diamonds, paths
- `game/src/combat.js` — forecasts, hit/crit, counters, doubling, XP
- `game/src/ai.js` — enemy intent, target scoring, danger overlay
- `game/src/state.js` — campaign progress, battle setup, turn flow, win/lose
- `game/src/render-board.js` — terrain and unit-silhouette canvas painting
- `game/src/render-ui.js` — panels, forecast, campaign map, result screens
- `game/src/audio.js` — WebAudio synthesized sound effects
- `game/src/rng.js` — seeded RNG (reproducible battles and screenshots)
- `game/src/main.js` — screen flow, input, action resolution, `?shot=` staging

Screenshots are real renders of the game (`?shot=cover|map|detail|victory`).
