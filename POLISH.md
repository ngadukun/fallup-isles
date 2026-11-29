# POLISH — improvement round for "Fallup Isles" (read fully, then do everything without asking questions)

You are improving the finished game "Fallup Isles" in this repo for a new submission round
of the make.fun competition make-minecraft-01. The game already works and is already
submitted once in a scored state — this round must keep it fully working and only make it
better. Work from the files on disk. Work in SMALL steps (one file per response) so a
dropped connection loses nothing. If a response is cut, continue from disk state.

## 0. Start clean
- Run `git pull` first so this checkout includes the latest README commit. If the pull
  fails or conflicts, STOP and report it — do not force anything.

## 1. The four improvements (in this priority order; if time runs short, drop from #4 up)

1. **Shard compass (HUD).** Add a small compass indicator to the HUD that always points
   toward the nearest uncollected Sun Shard: an arrow/chevron that rotates with the
   player's view direction relative to the shard's direction, plus the shard counter
   (x/8) staying visible. Implement in web/src/hud.js (and wire data through
   web/src/game.js / web/src/shards.js as needed). It must update every frame and hide
   on the title/win/lose screens.

2. **Shard pickup feedback.** When a shard is collected: a short burst of small glowing
   particles at the shard's position (renderer-level, simple points/quads in
   web/src/renderer.js, fed from web/src/shards.js) and a brief scale/color pulse on the
   HUD shard counter. No audio, no image files.

3. **Dusk sky progression.** As the 5-minute round timer runs down, lerp the sky gradient
   and light warmth from warm daytime toward a soft dusk orange (top color, horizon
   color and fog/light tint in web/src/renderer.js, driven by the remaining-time
   fraction from web/src/game.js). At t=0 it should read as late dusk, never black.
   Keep the world clearly readable at all times.

4. **End-screen run stats.** Count gravity flips (in the flip path in
   web/src/player.js, exposed via web/src/game.js). On the win screen show: time
   remaining and flips used. On the lose screen show: shards collected (x/8) and flips
   used. Wire through web/src/hud.js / web/index.html overlays.

## 2. Hard constraints
- Edit ONLY the sources under web/ (and web/index.html). NEVER edit game/ by hand —
  regenerate it with `node main.ts`.
- No new libraries, no image/audio files, no network requests. Everything stays
  procedural and original, like the current game.
- Do NOT change gameplay balance: 8 shards, 300-second round, gravity flip on G,
  break/place blocks, hotbar — all stay as they are.
- Do NOT touch vendor/makefun-game.ts, README.md, or LICENSE.

## 3. Authorship pass (required by the recorder)
- For every code file you change in this round, write its FINAL full content in this
  session (a complete rewrite of that file carrying your changes — not small patch
  edits), so the changed code is authored inside this recording.
- At the very end, delete this POLISH.md (scaffolding, not a game file).

## 4. Verify + screenshots
- Run: `node main.ts` — it must regenerate game/ without errors.
- Verify with headless Chrome probes that game/index.html still renders the world
  TEXTURED (not black), the title screen appears, the compass shows during play, and
  the win/lose overlays still work.
- Re-capture the 4 screenshots into screenshots/ (same filenames: 1-title.jpg,
  2-island-a.jpg, 3-island-b.jpg, 4-shard.jpg) so they show the current game, as real
  renders via headless Chrome (~1000x650). Each file MUST be a JPEG of at most
  256 KiB — compress until it fits.

## 5. Publish
- `git add -A`, commit with message "Fallup Isles: polish round — compass, pickup
  feedback, dusk sky, run stats", push to origin main.
- If a GitHub sign-in window appears, STOP and wait for the person to click it, then
  continue.

## 6. Seal and submit
- Follow the kit's AGENT.md (in C:\Users\Admin\Downloads\make-minecraft-01-kit) for the
  exact record-stop and submit steps for competition make-minecraft-01, in its exact
  order: stop the recording, then submit this repo as the new entry.
- The new submission must pass ALL checks (0 fails) like the current scored one. If the
  server rejects it, read the failing check, fix the cause in this session, and submit
  again — do not stop at a rejection.
- Report the new submission id and the server check results when done.
