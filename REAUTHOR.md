# REAUTHOR — clean re-record round for "Fallup Isles" (read fully, then do everything without asking questions)

The polish round is already coded and pushed (commit ae8eecc). The previous attempt could
not submit: this competition's gate is strict_transcripts:true with strict_witness:full —
EVERY counted file must be written inside THIS witnessed recording, and the previous
session began before its recording started. This round is purely mechanical: re-author the
existing files byte-for-byte inside this session, rebuild, recapture, commit, submit.
Do NOT change any game content, wording, or behaviour anywhere.

## 0. Guards first
- This Freebuff session must have begun AFTER the recorder started. If it did not, STOP
  and report that — do not proceed.
- Delete this REAUTHOR.md from disk now (scaffolding, not a game file).

## 1. Re-author pass (one file per response, small steps)
For EVERY file below: read it, then write its complete content back to disk with
write_file, byte-for-byte identical — same bytes, no fixes, no reformatting:
- web/index.html
- web/src/config.js, web/src/textures.js, web/src/world.js, web/src/renderer.js,
  web/src/player.js, web/src/shards.js, web/src/hud.js, web/src/input.js,
  web/src/game.js, web/src/main.js
- main.ts
- package.json
- README.md
- LICENSE
Do NOT touch vendor/makefun-game.ts (the kit's starter copy — it does not count).

## 2. Rebuild
- Run: node main.ts — it must regenerate game/ from web/ inside this session (that
  re-authors every game/** file) and finish without errors.

## 3. Screenshots
- Re-capture the 4 screenshots into screenshots/ (same filenames: 1-title.jpg,
  2-island-a.jpg, 3-island-b.jpg, 4-shard.jpg) as real headless Chrome renders
  (~1000x650). Each MUST be a JPEG of at most 256 KiB.

## 4. Commit + push
- git add -A, commit with message "Fallup Isles: re-author polish round under full
  witness", push to origin main.
- If a GitHub sign-in window appears, STOP and wait for the person to click it, then
  continue.
- Run the kit's local check against the new commit and confirm it passes.

## 5. Seal and submit
- Follow the kit's AGENT.md (C:\Users\Admin\Downloads\make-minecraft-01-kit) exactly:
  stop the recording, then submit this repo for competition make-minecraft-01 with THIS
  session's recording id and the NEW commit sha. (The previous session derived this
  shape: makefun submit --recording <new id> --repo-url
  https://github.com/ngadukun/fallup-isles.git --commit <new sha> --title "Fallup Isles"
  --keypair C:\Users\Admin\.makefun\keypairs\https_make.fun.json --harness freebuff
  --harness-version 0.2.38 --provider deepseek --model "DeepSeek V4.1 Flash Efficient"
  --effort default --mcp none --instructions none — where the kit's AGENT.md differs,
  the kit wins.)
- The submission must pass ALL checks (0 fails). If the server rejects it, read the
  failing check, fix the cause in this session, and submit again — do not stop at a
  rejection.
- Report the new submission id and the server check results when done.
