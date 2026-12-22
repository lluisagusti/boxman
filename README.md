# BOXMAN: OPERATION STARFALL

**A Mario 64–shaped, low-poly 3D platform shooter starring a cigar-chomping cardboard soldier.**

![BOXMAN: Operation Starfall key art](art/keyart.jpg)

> Four climate zones. Twenty-four Star Cores. One cigar that refuses to go out.

**Play now:** open [`index.html`](index.html) in a modern desktop browser (Chrome, Edge, Firefox, Safari). That is the whole install. The game is a single self-contained HTML file — no backend, no network calls, no external assets. Everything is embedded, including the live-synthesized soundtrack.

![Title screen](screenshots/title.png)

---

## What's in the box

- **A real 3D platformer** in the spirit of Mario 64: open island arenas, stepping stones, sea stacks, frozen floes, glowing tree canopies, gantries above lava, a third-person orbit camera, double jump and a little bit of momentum.
- **Guns, a shotgun and grenades** — a full-auto Crate Carbine, the 8-pellet Boomstick, and the Pin Puller grenade (selected with `3` or quick-thrown with `G`). Muzzle flashes, tracer rounds, recoil, hit feedback, chunky explosions, shockwave rings, debris, smoke and screen shake.
- **Enemies with actual AI** — Octo-Sentries, Tin Soldiers (androids in human masks), Box Hounds, Box Rams and the three-phase boss **THE QUARTERMASTER**. They perceive you with range, field-of-view and line-of-sight checks, hear gunfire, wake nearby friends, take up positions, strafe, flank, throw grenades, retreat, blink, charge, self-stun, summon backup and telegraph heavy attacks.
- **Six Star Cores per sector — all six required.** Four are hidden in the open; one unlocks after collecting all 5 dog tags; one unlocks after defeating every hostile. The next climate zone stays locked until the current one reaches 6/6. Progress is saved per sector, so you can finish the hunt across attempts if you have to.
- **Three difficulty levels** — **RECRUIT**, **VETERAN** and **LEGEND** — with meaningfully different enemy health, damage, fire rate, movement speed, boss health and grenade regeneration. Legend does not mess around.
- **Four climates and moods**, each with its own 3D art direction, lighting, weather particles, water/lava shader and enemies: Cobalt Cove (tropical coast), Frostbite Ridge (alpine ice field), Neon Mangrove (bioluminescent cyber swamp) and Cinder Caldera (volcanic forge).
- **Four original, fully synthesized soundtracks**, one per sector, plus combat, pickup, boss and UI SFX generated live with WebAudio. No audio files are downloaded; the music is sequenced in code with a look-ahead scheduler.
- **A hero who dances when you stop pressing buttons.** Leave BoxMan alone for a few seconds in a calm moment and he turns to the camera and performs the **Supply Shuffle** — the title screen does it automatically when idle.
- **A field manual full of lore**, with a Flux-generated cover and Flux-generated concept portraits of every major enemy.
- **Flux-generated art** woven throughout: a hero key art poster, four sector cards and five enemy/boss dossier portraits. See [Flux art & assets](#flux-art--assets).

![Sector map](screenshots/sector-map.png)

---

## How to play

### Controls

| Input | Action |
|---|---|
| `W` `A` `S` `D` / arrows | Move, relative to the camera |
| Mouse | Look. Click the game once to capture the pointer (pointer lock). If pointer lock is unavailable, hold **right mouse** and drag to look, or use `Q`/`E`. |
| `Q` / `E` | Turn the camera without pointer lock |
| `Space` | Jump — press again in mid-air for a double jump |
| `Shift` | Sprint |
| Left mouse | Fire the selected weapon |
| Right mouse | Aim: closer camera, tighter spread |
| `R` | Reload |
| `1` `2` `3` / mouse wheel | Crate Carbine / Boomstick / Pin Puller |
| `G` | Quick-throw a grenade, whatever weapon is in your hands |
| `Esc` | Pause. (`P` resumes when the game is paused without pointer lock.) |

### Weapons

| Weapon | Role | Details |
|---|---|---|
| **CRATE CARBINE** (`1`) | All-rounder | Full-auto, 30-round mag, tap or hold fire. Reliable at any range. |
| **BOOMSTICK** (`2`) | Close-range problem solver | 8 pellets, 5-shell tube, heavy spread, damage falls off with distance. Devastating inside 8 metres. |
| **PIN PULLER** (`3`, or `G` to quick-throw) | Crowd control | Lobbed, bouncy, 1.9-second fuse, 5.2 m blast radius. Grenades regenerate over time (faster on Recruit) and can drop from enemies. You can hurt yourself if you cook one at your feet. |

### The rules of the tour

1. **Each sector hides 6 Star Cores.**
   - **4 direct Star Cores** are placed in the open — on the main path, crates, sea stacks, ridge tops, temple roofs and tree canopies.
   - **1 Dog Tag Star** is unlocked by finding all **5 dog tags** scattered around the sector.
   - **1 Combat Star** is unlocked by defeating **every hostile** in the sector. In Cinder Caldera that includes **THE QUARTERMASTER** and any backup he summons.
2. **All 6 are required to unlock the next sector.** Collecting 5 leaves the next zone stubbornly locked. Collected stars are saved immediately, so a sector stays partially complete between attempts.
3. **The Star Cores also persist across per-attempt resets.** Replaying a sector only shows the Star Cores you have not collected yet — the ones already in your save are gone from the pedestals.
4. **Checkpoints are automatic.** Every couple of seconds on safe ground BoxMan marks a quiet spot; falling into water/lava, or being knocked out, redeploys you there with full health. Enemies and collected items stay as they are.
5. **Combat grace:** hostiles do not notice you for the first ~2.4 seconds of a drop, and unalerted enemies only detect you at close range. Firing a gun wakes everyone who hears it. Use the quiet to get your bearings.

### Difficulty levels

| | RECRUIT (Easy) | VETERAN (Normal) | LEGEND (Hard) |
|---|---|---|---|
| Enemy health | ×0.72 | ×1.00 | ×1.35 |
| Enemy damage | ×0.58 | ×1.00 | ×1.55 |
| Enemy fire rate | ×0.72 | ×1.00 | ×1.28 |
| Enemy move speed | ×0.88 | ×1.00 | ×1.12 |
| Damage you take | ×0.65 | ×1.00 | ×1.40 |
| Boss health | ×0.70 | ×1.00 | ×1.40 |
| Grenade regen | 3.8 s | 5.5 s | 7.5 s |

Pick a difficulty on the Sector Map. Your choice is saved with the tour.

---

## The Supply Shuffle

> BoxMan does not retreat. BoxMan does not blink. BoxMan does not stop dancing.

Leave the controls alone for about 3 seconds while BoxMan is grounded and no alerted enemy is close (or 2.4 seconds on the title screen) and he turns to face the camera and taps out the **Supply Shuffle**: a bounce, a hip sway, alternating arm waves and a full show-off spin every couple of seconds. Cigar smoke puffs out colourful notes. Any input, a jump, aiming, or an enemy entering combat range stops the dance immediately. On the title screen the "IDLE HERO — He's doing the Supply Shuffle" card slides in while he dances.

The title screen uses the same dancer: wait a few seconds after the page loads and he goes for it.

---

## Enemies and AI

Every enemy is a lightweight state machine with shared perception (distance + FOV + raycast line-of-sight against platform geometry), squad alerts and a leash to its home platform. All movement and attack logic lives in [`src/enemies.js`](src/enemies.js).

| Enemy | Base HP | What it does |
|---|---|---|
| **Octo-Sentry** | 72 | Hovers and orbit-strafes at 7–10 m, fires 3–4 round ink bursts with lead prediction, and **blinks away** with a purple smoke puff when pressured and wounded. Its huge eye tracks you. |
| **Tin Soldier** | 100 | Patrols in a human mask. On alert the mask drops, the red robot face and antenna pop out, and it opens a rifle. It fires **3–4 round bursts**, lobs **frag grenades with a visible 1.5 s fuse**, **retreats to open space when below ~36% health**, strafes, radios nearby friends, and shoves you if you hug it. |
| **Box Hound** | 58 | Pack hunter built from boxes. It **circles on the opposite flank from its packmate**, crouches and telegraphs, then **leaps** with a 2.2 m arc and bites. Fast, fragile, annoying in pairs. |
| **Box Ram** | 185 | Armoured freight-train. Pawing the ground and lowering its horn is the tell; then it **locks direction and charges at 16.5 m/s**. If it slams into a platform edge it is **stunned for ~1.5 s** and takes bonus punishment. Slow turn rate during the charge means you can sidestep it. |
| **THE QUARTERMASTER** (boss, Cinder Caldera) | 620 | Three phases. **Phase 1:** hammer slam with a ground ring, triple-to-five shell cannon volleys, slow shuffle. **Phase 2 (≤66%):** marked **missile strikes** on your position plus a one-time **summon of two Box Hounds**. **Phase 3 (≤33%):** faster, longer cannon volleys, and **lava geysers** with ground warnings. Every heavy attack is telegraphed. |

**Shared AI details**

- **Perception:** distance, a forward-facing view cone, and raycasts against platform colliders. Unalerted enemies have a short aggro range (~9–11 m); once alerted, they can see and shoot from much farther.
- **Squad alerts:** when one enemy notices you, friends within ~16 m wake up 0.2–0.5 s later and investigate. Gunfire also wakes everything within 24–28 m.
- **Investigation:** enemies that lose sight of you move to your last known position and scan before giving up.
- **Leashes:** ground enemies stay on their home platform (so no accidental cliff dives); Octo-Sentries fly within a radius of their anchor. The boss is clamped to the arena.
- **Telegraphs:** Box Ram paw/glow, Box Hound crouch/jaw, boss slam rings / strike rings / geyser circles.
- **Feedback:** red/white hit flash, floating damage numbers, billboard health bars after first damage, hitmarkers on the crosshair, and a different death explosion for each weight class.

![Field manual — enemy dossier](screenshots/manual-enemies.png)

![Sector cleared screen](screenshots/sector-cleared.png)

---

## Sectors

| # | Sector | Climate / mood | Star Core highlights | Soundtrack |
|---|---|---|---|---|
| 01 | **COBALT COVE** | Tropical coast · sunbaked war games | Beach, crate stack, sea-stack hop, lighthouse tower | *Sunburn Drill* — 126 BPM, C major, surf-march |
| 02 | **FROSTBITE RIDGE** | Alpine ice field · aurora & whiteout | Frozen floes, high west ridge, east spire, crashed cargo plane | *Aurora Patrol* — 100 BPM, D minor, synthwave arps |
| 03 | **NEON MANGROVE** | Bioluminescent swamp · synthwave after midnight | Dock, glowing tree canopy, neon spire, temple roof | *Neon Mangrove Shuffle* — 112 BPM, swing, electro-jungle funk |
| 04 | **CINDER CALDERA** | Volcanic forge · lava & heavy metal | Forge gate, west/east gantries, foundry roof, boss arena | *Cinder March* — 144 BPM, E minor, double-kick metal |

Each sector has its own sky gradient + night star field, lighting, ground and cliff palette, water/lava shader, ambient particles (pollen, snow, fireflies, embers), landmarks, enemy palette and music. All four sectors have been verified every-platform-reachable against the actual jump envelope, and each Star Core/dog tag sits above a reachable platform.

### Music & sound

- **Four complete, hand-sequenced songs** — bassline, pads, arpeggios, lead melody, drum kit and fills — are synthesized live. Each loops across 8 bars and is selected automatically when a sector starts. The title uses *Sunburn Drill*.
- **Everything is synthesized:** no samples, no audio files. WebAudio oscillators, filtered noise, a generated plate reverb, a compressor on the master bus, and a 25 ms look-ahead 16th-note scheduler.
- SFX include distinct carbine/shotgun blasts, reload clicks, grenade bounce, explosion booms, ink shots, enemy fire, medals, dog-tag chimes, medkits, hitmarkers, pause UI clicks, a boss alarm, a boss-death chain and full sector-clear fanfares.
- Music and SFX can be toggled independently from the title screen or pause menu; the choice is saved.

---

## The BoxMan Dossier (lore)

> **Sgt. BoxMan was never supposed to be a hero.** He was a flat-packed infantry unit from CrateWorks' 4th Cardboard Division: 1.2 kilograms of reinforced corrugate, a smiley face printed on the front, and a fusion cigar that has not gone out since the Third Supply War.

Then **the Board of Order** rerouted the sky. It knocked the **Star Cores** out of orbit and scattered them across four hostile climate zones. Without them, every night ends at 8:14 p.m. sharp, and the Board files the missing light under "acceptable seasonal variance."

HQ found BoxMan at the bottom of a ration crate, doing the Supply Shuffle. They gave him a carbine, a shotgun, a pouch of grenades and a one-line briefing: *"Get the stars back up there, soldier."*

The Board sent everything it had: **Octo-Sentries** that paint the ground with ink, **Tin Soldiers** — androids wearing surplus army faces — and the **Box Beasts**, geometric animals assembled from shipping crates and bad intentions.

BoxMan does not retreat. BoxMan does not blink. BoxMan does not stop dancing.

**The Star Cores:** each is a palm-sized fusion lamp with a smiley-shaped plasma core. Six together reopen a sector's orbital chain; four sectors' worth puts the night sky back where the Board found it. Only the Board knows why the stars were stolen. The working theory at HQ is "budget." The other working theory is "spite."

**The Board of Order:** a bureaucracy with a private army and excellent stationery. Its field policy is “compliance through climate.” Its final auditor is **THE QUARTERMASTER**, a cargo-container mech with a monitor for a face and a monstrous performance-review process.

**Epilogues:**

- *Cobalt Cove:* the orbital chain sputters back to life. Somewhere on the beach, a crab files a complaint about the noise.
- *Frostbite Ridge:* six Star Cores burn through the aurora. The listening post radios HQ three words: "Sky looks good."
- *Neon Mangrove:* the data-farm falls silent. The neon trees dim, the swamp hums a lower note, and the Board loses another spreadsheet.
- *Cinder Caldera:* the forge goes cold. The Quartermaster's last audit is stamped **REJECTED**. The stars climb back into the dark one by one, as a cigar ember watches them go. Sgt. BoxMan lights a fresh cigar from the ember of the old one, does a slow three-sixty for the cameras, and waits for the next supply crate. He is smiling. He is always smiling.

The same lore lives in the in-game **FIELD MANUAL**, reachable from the title screen and the pause menu.

---

## Flux art & assets

![Neon Mangrove Flux sector card](art/sector-swamp.jpg)

All illustrations below were generated with **Black Forest Labs FLUX** (`black-forest-labs/flux-3-1-image`) via OpenRouter's image API, then optimized for embedding:

| File | Use |
|---|---|
| [`art/keyart.jpg`](art/keyart.jpg) | Splash/loading screen background, Field Manual cover, README hero |
| [`art/sector-cove.jpg`](art/sector-cove.jpg) | Cobalt Cove sector card |
| [`art/sector-frost.jpg`](art/sector-frost.jpg) | Frostbite Ridge sector card |
| [`art/sector-swamp.jpg`](art/sector-swamp.jpg) | Neon Mangrove sector card |
| [`art/sector-caldera.jpg`](art/sector-caldera.jpg) | Cinder Caldera sector card |
| [`art/enemy-octo.jpg`](art/enemy-octo.jpg) | Octo-Sentry dossier portrait |
| [`art/enemy-soldier.jpg`](art/enemy-soldier.jpg) | Tin Soldier dossier portrait |
| [`art/enemy-hound.jpg`](art/enemy-hound.jpg) | Box Hound dossier portrait |
| [`art/enemy-ram.jpg`](art/enemy-ram.jpg) | Box Ram dossier portrait |
| [`art/enemy-boss.jpg`](art/enemy-boss.jpg) | The Quartermaster boss card / dossier banner / HUD thumbnail |

Optimised web copies (1600×900 key art, 1000×562 sector cards and boss, 640×640 enemy portraits) live in [`art/web/`](art/web/) and are the ones embedded in the game. The originals are kept for print/README use.

**Everything else is generated in code:**

- **BoxMan character:** Jan Bláha's original *Boxman* model from [swift502/Web](https://github.com/swift502/Web) (`public/sketchbook/0.4/build/assets/boxman.glb`), used under the MIT License. The game adds a cigar mesh, a weapon mount, arm-blend aim poses, and its own animation-driving layer on top of the rig. No mesh or original animation is replaced.
- **Procedural textures** (canvas 2D → `THREE.CanvasTexture`): sand, grass, snow, ice, moss, basalt, stone tiles, wood, metal, hazard stripes, crates with stencilled labels, glowing matter, glow sprites, light-shaft beams, signs, holograms, billboard text and more. See [`src/textures.js`](src/textures.js).
- **Everything else** — enemy models, boss, guns, grenades, pickups, star meshes, platforms, palm trees, lighthouse, snowmen, radar, crashed plane, neon mushrooms, temple, cranes, furnace, volcano, chains, flags, particles, shockwaves, tracers, title diorama, UI, HUD and minimap — is built procedurally in [`src/models.js`](src/models.js), [`src/world.js`](src/world.js) and [`src/game.js`](src/game.js).
- **Fonts:** Space Grotesk (Florian Karsten), Press Start 2P (CodeMan38) and Instrument Serif (Instrument), all under the SIL Open Font License 1.1, embedded as WOFF2.

![Field Manual cover — Flux key art](screenshots/manual-cover.png)

![Loading splash](screenshots/loading-splash.png)

---

## How it's built

```
BOXMAN/
├── index.html            ← built, self-contained game (open this)
├── build.mjs             ← esbuild bundle + inline fonts/GLB/art + favicon
├── server.mjs            ← tiny zero-dependency local static server
├── package.json
├── src/
│   ├── main.js           ← screens, HUD, minimap, save data, UI wiring
│   ├── game.js           ← player physics, camera, weapons, projectiles, level state
│   ├── world.js          ← sky, water, platforms, landmarks, collectibles, title diorama
│   ├── enemies.js        ← enemy classes + AI state machines + boss
│   ├── models.js         ← BoxMan rig, weapons, enemy/boss meshes, stars, pickups
│   ├── effects.js        ← instanced particles, explosions, rings, tracers, lights, shake
│   ├── levels.js         ← sector data: platforms, stars, tags, enemies, themes, difficulty
│   ├── audio.js          ← WebAudio engine, 4 songs, 25+ SFX
│   ├── textures.js       ← procedural canvas textures / sign and glow generators
│   └── styles.css        ← title, sector map, HUD, pause, complete, manual
├── assets/               ← boxman.glb, fonts, licence
├── art/                  ← Flux originals + art/web embedded copies
├── screenshots/          ← in-game captures
└── tests/                ← automated browser tests (Playwright + Chromium)
```

- **Engine:** Three.js r169, bundled with esbuild into one IIFE. No framework, no runtime dependencies.
- **Renderer:** WebGL2, ACES Filmic tone mapping, PCF shadow maps (2048²), instanced-mesh particle pools, procedural sky dome and water/lava shader with fog integration.
- **Build:** `node build.mjs` (requires `npm install` first). It inlines the GLB, WOFF2 fonts, CSS and optimized Flux art into `index.html`.
- **Local serve:** `npm run serve` → <http://127.0.0.1:8765/>. Opening `index.html` directly works too.
- **Deploy:** `gh auth login` then `npm install` and `npm run deploy` builds `dist/` and publishes it to the `gh-pages` branch. Enable GitHub Pages for the repository with that branch as the source if it is not already enabled. The site is at <https://lluisagusti.github.io/boxman/>.
- **Test mode:** add `?test=1` to disable the realtime render loop and drive the simulation deterministically with `window.__boxmanStep(seconds)`; `window.__boxmanRenderOnce()` renders one frame on demand. `?lowfx=1` disables shadows/antialiasing and caps the pixel ratio for very weak GPUs.

### Save data

Progress is stored under `localStorage["boxman_save_v2"]`:

```json
{ "unlocked": 2, "difficulty": "veteran", "music": true, "sfx": true,
  "stars": { "cove": ["cove_1", "..."], "frost": [], "swamp": [], "caldera": [] },
  "bestTime": { "cove": 412.5 }, "completed": false }
```

`unlocked` is the number of sectors currently available (1–4). A sector unlocks the next one as soon as its star list reaches 6.

---

## Verification

The final build was exercised in headless Chromium via Playwright, all without a single console error or page exception:

- **`tests/functional.mjs`** — title → idle dance card → DEPLOY (Cobalt Cove) → WASD movement → jump/double jump/landing → carbine fire, weapon switch, quick grenade, reload → pause/resume (paused simulation frozen) → crosshair hitscan aim and damage → partial stars don't unlock → collect all 6 in Cobalt Cove → overlays, save, next-sector unlock → NEXT button → complete Frostbite Ridge, Neon Mangrove and Cinder Caldera (boss included) → final "THE SKY IS BACK" ending, 4/4 sectors unlocked, `completed: true`, localStorage persisted.
- **`tests/ai.mjs`** — boss alert, forced phase 2 summons, forced phase 3, telegraphed attacks (slam / cannon / marked strikes), boss death and combat-star unlock; a full AI soak in Cove/Frost/Swamp where every hostile was woken and given time to act (ink bolts, bullets, leaping hounds, charging and stunned rams and live enemy grenades were all observed) with no enemy dying or despawning accidentally; Recruit < Veteran < Legend health/damage scaling; title **and in-game** Supply Shuffle triggers and cancellation.
- **`tests/ui.mjs`** — Flux art embedded and visible (key art in loading/manual headers, 4 thumbnail cards, 5 dossier portraits); sector map lock states (5/6 does not unlock, 6/6 does); difficulty selection + persistence; card launch with the chosen difficulty; pause → manual → close → resume; abandon to title; audio engine initialises and a track scheduler runs without errors.
- A separate structural reachability pass checked that every platform in all four sectors is reachable from the spawn within the jump envelope, and that all 24 Star Cores and 20 dog tags sit on reachable platforms at grabbable heights.

Tests run against the local server on port 8765 (`node server.mjs`). See [`tests/README.md`](tests/README.md) for how to point the scripts at your own Playwright/Chromium install.

---

## Credits & licences

- **BoxMan character model:** `boxman.glb` is from [swift502/Web](https://github.com/swift502/Web) by **Jan Bláha**, used under the **MIT License** (see [`assets/LICENSE-swift502-Web.txt`](assets/LICENSE-swift502-Web.txt)). The reference sketchbook is [jblaha.art/sketchbook/0.4](https://jblaha.art/sketchbook/0.4/).
- **Generated art:** FLUX (`black-forest-labs/flux-3-1-image`) via OpenRouter. See [`assets/README.md`](assets/README.md).
- **Fonts:** SIL Open Font License 1.1 — Space Grotesk, Press Start 2P, Instrument Serif.
- **Engine:** [Three.js](https://threejs.org/) r169 (MIT).
- **Everything else** (code, levels, music, sound design, procedural models, textures, UI, lore) was made for this project.

*No backend. No telemetry. No install. No microtransactions. One very relaxed cigar.*
