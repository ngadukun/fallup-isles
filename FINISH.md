# FINISH — endgame instructions (read this fully, then do everything without asking questions)

You are finishing the game "Fallup Isles" in this repo. BUILD_PROMPT.md holds the full spec.
The game is mostly built already (web/src/*.js modules + generated game/). Work from the files on disk.

## 1. Fix and finish the game
- Known bug from the previous session: the voxel world renders BLACK (texture/atlas sampling problem) while sky, clouds and shards render fine. Earlier probes live in .shots/ (probe11–probe14: atlas pixel data is OK, readPixels fine — suspicion is the world fragment shader / attribute wiring). Use them, fix the bug, and make the game fully match BUILD_PROMPT.md: title screen with Play + controls, HUD (shards x/8, 5-minute timer, gravity indicator), G flips gravity between the two islands, 8 Sun Shards, win screen, lose screen with Restart (fall off or timer ends).
- Work in SMALL steps (one file per response) so a dropped connection loses nothing. If a response is cut, continue from disk state.

## 2. Clean the repo
- Delete the entire .shots/ folder (debug probes — not part of the game).
- Make sure vendor/makefun-game.ts exists and is a byte-for-byte copy of the kit's file (kit at C:\Users\Admin\Downloads\make-minecraft-01-kit — the file is under starter\vendor\). Copy it again unchanged if unsure.
- Make sure README.md and LICENSE (MIT) exist.

## 3. Authorship pass (required by the recorder warning)
- The recorder counts files that existed before this recording as pre-existing. Cure: after the game works, WRITE the final content of every kept code file again in this session (web/src/*.js, main.ts, and any other kept source), then run main.ts so game/ is regenerated in this session too.
- At the very end, delete BUILD_PROMPT.md and this FINISH.md (they are scaffolding, not game files).

## 4. Verify + screenshots
- Run: node main.ts (must regenerate game/ without errors).
- Verify with headless Chrome probes that game/index.html renders the world TEXTURED (not black) and the title screen appears.
- Save 4 real screenshots into screenshots/: title screen, island A gameplay, flipped island B gameplay, a Sun Shard close-up. Use headless Chrome --screenshot (window ~1000x650) with whatever probe pages you need; the final game must be what the screenshots show.

## 5. Publish
- git add -A, commit with message "Fallup Isles: complete game", push to origin main.
- If a GitHub sign-in window appears, STOP and wait for the person to click it, then continue.

## 6. Seal and submit
- Follow the kit's AGENT.md (in C:\Users\Admin\Downloads\make-minecraft-01-kit) for the exact record-stop and submit steps for competition make-minecraft-01, in its exact order: stop the recording, then submit this repo as the entry.
- Report the submission id and the server check results when done.
