# Build task: Fallup Isles

Build a complete original voxel game called "Fallup Isles" in this repository.

## STRUCTURE (required)

- main.ts at the repo root: a Node 22 TypeScript program that, when run, generates the finished game into the game/ folder.
- Copy vendor/makefun-game.ts UNCHANGED from the kit folder at C:\Users\Admin\Downloads\make-minecraft-01-kit (find makefun-game.ts inside it) into this repo's vendor/ folder. Do not edit it.
- game/index.html: the playable game, fully static, must run by simply opening it in Chrome (no server, no build step at play time).
- README.md: what the game is and how to run it (node main.ts builds game/, then open game/index.html).
- LICENSE: MIT license text.

## THE GAME

- First-person voxel sandbox in the browser (true 3D voxels preferred). Pointer-lock mouse look, WASD movement, Space to jump, left-click break block, right-click place block, number keys or scroll to pick block type.
- World: one floating island in the sky, and a second island hanging upside-down beneath it (mirror of the first). THE TWIST: pressing G flips gravity, so the player falls to the other island and walks on it; the camera/view flips accordingly.
- All textures generated procedurally on a canvas in code (grass, dirt, stone, wood, leaves, sand, crystal). NO external assets, NO Minecraft names, textures, or branding anywhere — everything original.
- Goal: collect 8 glowing Sun Shards scattered across BOTH islands (some only reachable by flipping gravity). HUD shows shards collected (x/8) and a 5-minute day timer counting down.
- Screens: title screen with the game name, a Play button, and the controls listed; WIN screen when all 8 shards are collected; LOSE screen with a Restart button when the player falls off the world or the timer reaches zero.
- Sky gradient, drifting blocky clouds, warm daylight. Keep performance smooth.

Write all the code yourself in this session, run main.ts to generate game/, and verify game/index.html exists with everything it needs.
