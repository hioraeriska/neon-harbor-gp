# Neon Harbor GP — 12-Kart Midnight Marina Racer

![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)
![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/hioraeriska/neon-harbor-gp/rank.svg)
![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/hioraeriska/neon-harbor-gp/reward.svg)

A complete original kart racer that runs in a desktop browser from static
files with no network requests. Twelve named racers line up on a midnight
marina circuit — ferris wheel, lighthouse, sailboats, grandstands and neon
string-lights — and race three laps under a start gantry.

## How to play

- **Enter / click** — start the race from the menu
- **A/D or ←/→** — steer · **W/↑** — gas · **S/↓** — brake
- **Shift + steer** — drift; release at full charge for a boost
- **Space** — use your item (double-click also works; hold mouse to drive)
- **P / Esc** — pause · **R** — restart · **M** — mute

## What's in the race

- 12-kart grid with start lights, countdown, lap counter and a finish
  gantry you can cross first, then a full results table
- Item boxes in rows of five with a roulette: Turbo Pepper, Bubble Shield,
  Comet Star, Slick Jam and the homing Seagull Seeker — draws favour
  racers further back, so comebacks are always live
- Drift charging with smoke and boost flames, boost pads, rival AI with
  racing lines and rubber-band catch-up, collisions and spin-outs
- A glowing pier **shortcut** lane: hold the right-hand boardwalk through
  the harbour bend to skip it
- Live standings, minimap with every kart, speedometer, drift meter
- Synthesized engine, drift, item and fanfare audio (no audio files)

## Layout

- `game/index.html` — the playable game (static, offline)
- `game/src/track.js` — circuit, racers and items
- `game/src/render.js` — pseudo-3D marina, karts and HUD
- `game/src/main.js` — race logic, AI, items and input
- `game/src/audio.js` — synthesized sound bank
- `main.ts` — hand-in program that writes the dossier
- `screenshots/` — real renders of the game running

MIT licensed. All art, names and sounds are original.
