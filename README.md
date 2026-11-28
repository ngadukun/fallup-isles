# Fallup Isles

[![Make Minecraft entry](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/c/make-minecraft-01)
[![Entry rank](https://make.fun/badge/make-minecraft-01/ngadukun/fallup-isles/rank.svg)](https://make.fun/c/make-minecraft-01)
[![Entry reward](https://make.fun/badge/make-minecraft-01/ngadukun/fallup-isles/reward.svg)](https://make.fun/c/make-minecraft-01)
Built for the [Make Minecraft bounty](https://make.fun/bounty/make-minecraft-01) on make.fun.

A first-person voxel sandbox that runs entirely in the browser. You explore a floating
island in a warm daytime sky, and the same land hangs upside-down above it, mirrored
block for block. Eight glowing **Sun Shards** are scattered across both isles — four on
the island you start on, four on the underside of the inverted twin, which you can only
reach by reversing gravity.

Press **G** to flip gravity: the world rolls, you fall the other way, and you land on the
other island. Collect all eight shards before the five-minute day runs out. Fall off the
isles or let the timer hit zero and the run is over.

Everything is original: the textures (turf, soil, slate, timber, fronds, dune, prism
crystal), the blocky drifting clouds and the sky gradient are painted in code. There are
no image or audio files, no libraries, and no network requests — the renderer is a small
hand-written WebGL2 program.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrows | Move |
| Mouse | Look (click the game to capture the pointer) |
| Space | Jump |
| G | Flip gravity |
| Left click | Break the highlighted block |
| Right click | Place the selected block |
| 1-7 / mouse wheel | Pick a block type |
| Esc | Release the mouse (click to resume) |

## Build and run

Requires Node 22 or newer (Node runs the TypeScript build script directly; nothing to
install).

```sh
node main.ts
```

This regenerates the static `game/` folder from the sources in `web/` and validates the
result. Then open **`game/index.html`** in Chrome — double-clicking the file is enough,
there is no server and no build step at play time.

The build script itself imports `vendor/makefun-game.ts`, which is copied unchanged from
the provided kit and used only to check the finished `game/` tree. The game does not load
it.

## Screenshots

Real renders of the game live in `screenshots/`: the title screen, the first island, the
flipped twin isle and a Sun Shard close-up.

## Layout

```
main.ts                 build: web/ -> game/, then validate
web/index.html          page, HUD, title/win/lose screens and styles
web/src/config.js       constants, block definitions, math helpers
web/src/textures.js     procedural texture atlas painted on a canvas
web/src/world.js        island generation, mirrored twin, meshing, block picking
web/src/renderer.js     WebGL2 renderer (voxels, sky, clouds, shards, outlines)
web/src/player.js       movement, collision, gravity flip and camera basis
web/src/shards.js       shard placement and pickup
web/src/hud.js          HUD, hotbar and overlay wiring
web/src/input.js        keyboard, mouse look and pointer lock
web/src/game.js         title / playing / won / lost loop
web/src/main.js         boot
vendor/makefun-game.ts  kit library, unchanged, build-time validation only
game/                   generated output (open game/index.html)
screenshots/            real renders of the game
```

## License

MIT — see [LICENSE](LICENSE).
