# Automated checks

The three suites drive the real built game (`index.html`) in headless Chromium through Playwright. They use **test mode** (`?test=1`), which disables the live render loop so the simulation can be advanced deterministically with `window.__boxmanStep(seconds)` at full CPU speed without a GPU. `window.__boxmanRenderOnce()` renders a single frame when needed.

## Run

1. Start the local server from the project root:

   ```bash
   node server.mjs          # http://127.0.0.1:8765/
   ```

2. Provide Playwright and a Chromium headless shell. The defaults used while building this project are:

   ```bash
   PLAYWRIGHT_CORE=/root/.dsh/bot/workspace/datosprivados/node_modules/playwright-core/index.mjs
   CHROME_BIN=/root/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell
   BOXMAN_URL=http://127.0.0.1:8765/index.html?test=1
   ```

   Any recent `playwright-core` and Chromium can be substituted. The tests launch Chromium with `--no-sandbox --enable-unsafe-swiftshader --ignore-gpu-blocklist --mute-audio`.

3. Run:

   ```bash
   node tests/functional.mjs   # full tour: movement, combat, stars, unlock gating, endings, save
   node tests/ai.mjs           # boss phases, AI soak for every enemy, difficulty scaling, idle dance
   node tests/ui.mjs           # Flux art, sector map locks, difficulty, pause/manual, audio scheduler
   ```

Expected final lines: `ALL FUNCTIONAL TESTS PASSED`, `ALL AI / DIFFICULTY / DANCE TESTS PASSED`, `ALL UI / STORAGE / AUDIO TESTS PASSED`.

## What they cover

- **functional.mjs** — boot → title idle dance card → DEPLOY → movement, jump, double jump, landing → carbine fire, weapon switch, quick grenade, reload → pause/resume → hitscan crosshair aiming → 2/6 stars do not unlock the next sector → collect all 6 → completion overlay + save + unlock → NEXT sector → complete Frostbite Ridge, Neon Mangrove and Cinder Caldera (boss included) → final ending, `completed: true`, persistent localStorage.
- **ai.mjs** — boss alert, forced phase 2 summon, forced phase 3, telegraphed attacks, defeat + combat star; full AI soak in Cove/Frost/Swamp (every enemy woken and attacked, counting enemy projectiles, no accidental deaths/despawns); Recruit/Veteran/Legend stat scaling; title and in-game Supply Shuffle trigger/cancel.
- **ui.mjs** — Flux art embedded (key art, four sector cards, five dossier portraits); lock states at 5/6 and 6/6; difficulty selection and persistence; launching Frostbite Ridge on LEGEND; pause → manual → close → resume; abandon to title; WebAudio scheduler smoke test.

If a test fails, run with `BOXMAN_DEBUG=1 node build.mjs` for a readable unminified stack trace, then rebuild with `node build.mjs` when done.
