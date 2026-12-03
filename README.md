# Special Spoon

### Our First Unity Game, finally finished

Special Spoon was the suggested name given by GitHub for this repo. Years later the name became the plot:

> Every year, the village of Brothbury holds the Great Soup Festival, and the soup may only be stirred with the legendary **Special Spoon**. This year the greedy **Slime King** slurped it right out of the pot. Armed with a drawer full of ordinary spoons, you set off to get it back.

Special Spoon is a 2D platformer that runs in any modern browser on desktop or mobile. It uses the original sprites from this repo: the running hero sheet, the slime monster, the grass and dirt tiles, and the sky and mountain backgrounds.

## Play

Open `game/index.html` in a browser. Nothing needs installing or building, and it also works straight from disk.

If you prefer a local server:

```powershell
python -m http.server 8000 --directory game
```

Then open http://localhost:8000.

To put it online, upload the `game/` folder to any static host, such as GitHub Pages or itch.io (as an HTML5 game, zip the contents of `game/`).

## Controls

| Action | Keyboard | Gamepad | Touch |
| --- | --- | --- | --- |
| Move | Arrows / A D | D-pad / left stick | ◀ ▶ |
| Jump (hold for higher) | Space / Z / W / K | A | JUMP |
| Throw a spoon | X / J / Shift | X / B / RB | THROW |
| Drop through a ledge | Down + Jump | Down + A | ▼ + JUMP |
| Pause | Esc / P | Start | II |
| Fullscreen | F | | |

## What's in it

- **9 levels across 3 worlds**: Spoonmeadow (day), Sunset Cliffs, and Night of Slime, ending in a two-phase boss fight against the Slime King.
- **6 enemy types**: green walkers, blue hoppers, tough red slimes, spiky slimes (spoons only, no stomping), flying slimes, and the Slime King with summoned minions, shockwaves, charges and goo rain.
- **Level hazards and gadgets**: spikes, deadly goo, crumbling blocks, springs, one-way ledges, and sideways and vertical moving platforms.
- **Collectibles**: a silver spoon count for every level, plus **3 hidden golden spoons per level (24 in all)**. Finding all 24 unlocks the Golden Hero skin in Options.
- **Progress saving** (in the browser's localStorage): unlocked levels, golden spoons, best times, fewest tumbles.
- Checkpoints, a story intro and ending, a world map, a pause menu, and options for music and SFX volume, screen shake and fullscreen.
- **Synthesized audio**: all music and sound effects are generated live with WebAudio, so the game ships no audio files.

## Project layout

```
game/                  the finished game (ship this folder)
  index.html
  assets/              web-ready sprites made from /Sprites
  js/engine.js         constants, input (keyboard/gamepad/touch), save data, asset loading
  js/audio.js          sound effects + chiptune sequencer and songs
  js/levels.js         all level layouts (edit these!)
  js/world.js          level runtime, physics, player, slimes, Slime King
  js/render.js         backgrounds, terrain, props and UI drawing helpers
  js/game.js           screens, gameplay loop, HUD
  js/main.js           boot + fixed-timestep loop
Sprites/               the original 2017 sprites
Special Spoon/         the original (empty) Unity 5.6 project
tools/build_assets.py  rebuilds game/assets from Sprites (needs Pillow)
tools/check_levels.js  checks every level's exit and golden spoons are reachable
```

## Making levels

Levels are built in `game/js/levels.js` with a small builder: `L.g(x0, x1, top)` lays ground, `L.p(x, y, width)` adds a one-way ledge, `L.s(x, y, 'chars')` places things, and `L.sign(x, y, 'text')` adds a hint sign. The legend at the top of the file lists every character: `g` is a slime, `G` a golden spoon, `T` a spring, `M` a moving platform, and so on.

After editing, run the reachability check:

```powershell
node tools/check_levels.js
```
