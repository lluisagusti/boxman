// ---------------------------------------------------------------------------
// BOXMAN: OPERATION STARFALL — front end.
// Title, sector map, HUD, minimap, pause, mission complete and field manual.
// ---------------------------------------------------------------------------
import { BoxmanGame } from './game.js';
import { BoxAudio } from './audio.js';
import { LEVELS, DIFFICULTIES, getLevel } from './levels.js';
import { __SONGS } from './audio.js';

const $ = (sel) => document.querySelector(sel);
const THUMBS = window.__BOXMAN_THUMBS__ || {};
const ART = window.__BOXMAN_ART__ || {};
const STORE_KEY = 'boxman_save_v2';
const DEFAULT_SAVE = () => ({
  unlocked: 1, difficulty: 'veteran', music: true, sfx: true,
  stars: Object.fromEntries(LEVELS.map((l) => [l.id, []])),
  bestTime: {}, completed: false
});
function loadSave() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (!raw || typeof raw !== 'object') return DEFAULT_SAVE();
    const s = { ...DEFAULT_SAVE(), ...raw };
    s.stars = { ...DEFAULT_SAVE().stars, ...(raw.stars || {}) };
    for (const l of LEVELS) if (!Array.isArray(s.stars[l.id])) s.stars[l.id] = [];
    s.unlocked = Math.max(1, Math.min(LEVELS.length, Number(s.unlocked) || 1));
    if (!DIFFICULTIES[s.difficulty]) s.difficulty = 'veteran';
    return s;
  } catch (e) { return DEFAULT_SAVE(); }
}
let save = loadSave();
let selectedDifficulty = save.difficulty;
let currentLevelId = null;
let manualReturn = 'title';
let audio = null, game = null;
let lastHud = null;
let hudFrame = 0;
let lastStarCount = 0;

// ---------------------------------------------------------------------------
// Flux-generated dossier cards
// ---------------------------------------------------------------------------
function enemyDossierCards() {
  const card = (code, name, key, alt, body, counter, boss = false) => `
    <div class="enemy-card${boss ? ' boss' : ''}">
      ${ART[key] ? `<div class="enemy-art"><img src="${ART[key]}" alt="${alt}" loading="lazy"></div>` : ''}
      <div class="enemy-copy"><span class="e-code">${code}</span><h4>${name}</h4><p>${body}</p><em>${counter}</em></div>
    </div>`;
  return [
    card('OCT-01', 'Octo-Sentry', 'octo', 'Octo-Sentry concept art', 'A hovering cephalopod surveillance unit with one enormous eye and six opinions. It strafes, leads its ink bursts, and blinks away when hurt. Keep moving sideways.', 'Counter: strafe, then unload while it repositions.'),
    card('SNT-02', 'Tin Soldier', 'soldier', 'Tin Soldier concept art', 'An android in a human mask and surplus uniform. Once the mask drops, it fires three-round bursts, lobs frag grenades, backs off to open space when wounded, and radios nearby friends.', 'Counter: close the gap during its reload beat; don’t hug its melee range.'),
    card('BXD-03', 'Box Hound', 'hound', 'Box Hound concept art', 'A pack hunter built from a crate, four pistons and a glowing tail antenna. It circles to flank, crouches, then leaps. One hound is a nuisance; two are a pincer.', 'Counter: jump or back off on the crouch; shoot during the recovery.'),
    card('BXR-04', 'Box Ram', 'ram', 'Box Ram concept art', 'A freight-train on stubby legs. It paws the ground, locks its horn on you, then charges across the platform. Miss the charge and it slams into the edge, stunned and wide open.', 'Counter: bait the charge sideways, then punish the stun.'),
    card('THE BOARD', 'The Quartermaster', 'boss', 'The Quartermaster boss concept art', 'The Board’s final auditor, a cargo-container mech with a monitor for a face. Three phases: hammer slams and cannon bursts, marked missile strikes with backup hounds, then lava geysers and a full meltdown.', 'Counter: watch the ground rings, keep moving, save grenades for phase 3.', true)
  ].join('');
}

// ---------------------------------------------------------------------------
// Static DOM
// ---------------------------------------------------------------------------
const root = $('#app');
root.insertAdjacentHTML('beforeend', `
<section id="title-screen" class="overlay title-screen hidden">
  <div class="title-vignette"></div>
  <div class="title-left">
    <div class="kicker"><i class="dot"></i>CRATEWORKS 4TH CARDBOARD DIVISION PRESENTS</div>
    <h1 class="logo" aria-label="BoxMan"><span class="logo-box">BOX</span><span class="logo-man">MAN</span><span class="logo-star">★</span></h1>
    <div class="subtitle-row"><span class="strap">OPERATION STARFALL</span><span class="strap-sub">A LOW-POLY PLATFORM SHOOTER</span></div>
    <p class="tagline">He’s flat-packed, fully armed, and he <em>will</em> dance over your paperwork.</p>
    <p class="lede">Four climate zones. Twenty-four Star Cores. One cigar that refuses to go out.</p>
    <div class="title-actions">
      <button id="btn-deploy" class="btn btn-primary btn-xl"><span class="btn-play">▶</span> DEPLOY</button>
      <button id="btn-sectors" class="btn btn-ghost">SECTOR MAP</button>
      <button id="btn-manual" class="btn btn-ghost">FIELD MANUAL</button>
    </div>
    <div class="title-meta">4 SECTORS · 6 STAR CORES EACH · 3 DIFFICULTIES · 1 VERY RELAXED CIGAR</div>
  </div>
  <div class="title-right">
    <div id="title-dance" class="title-dance">
      <span class="disc">♪</span>
      <div><strong>IDLE HERO</strong><span>He’s doing the Supply Shuffle</span></div>
    </div>
    <div class="title-stamp">SGT. BOXMAN<br><em>“Still smiling.”</em></div>
  </div>
  <div class="title-foot">
    <div class="title-audio">
      <button id="btn-music-title" class="chip">MUSIC: ON</button>
      <button id="btn-sfx-title" class="chip">SFX: ON</button>
    </div>
    <div class="title-credit">Character model: Jan Bláha’s BoxMan (MIT) · Key art, sector cards and dossier portraits generated with Flux · Gameplay assets, textures and tunes generated live</div>
  </div>
</section>

<section id="level-select" class="overlay level-select hidden">
  <div class="ls-inner">
    <header class="ls-head">
      <div>
        <div class="kicker"><i class="dot"></i>THE BOARD OF ORDER HAS YOUR FILE</div>
        <h2 class="screen-title">CHOOSE YOUR DROP ZONE</h2>
        <p class="screen-sub">Every sector hides <b>6 Star Cores</b>. Collect <b>all six</b> to reopen the orbital chain and unlock the next climate zone. There is no partial credit in the cardboard army.</p>
      </div>
      <button id="btn-ls-back" class="btn btn-ghost">← BACK</button>
    </header>
    <div class="diff-panel">
      <div class="diff-top"><span class="label">DIFFICULTY</span><div id="diff-buttons" class="diff-buttons"></div></div>
      <p id="diff-desc" class="diff-desc"></p>
    </div>
    <div id="level-cards" class="level-cards"></div>
    <footer class="ls-foot">THREE DIFFICULTIES: <b>RECRUIT</b> softer enemies · <b>VETERAN</b> intended tour · <b>LEGEND</b> they remember your name.</footer>
  </div>
</section>

<div id="hud" class="hud hidden">
  <div class="hud-top">
    <div class="hud-left panel">
      <div class="hp-row"><span class="icon-heart">♥</span><div class="hp-bar"><div id="hp-fill"></div></div><span id="hp-text">100</span></div>
      <div class="hud-id"><span class="kicker-mini">SGT. BOXMAN</span><span id="hud-diff" class="tag-mini">VETERAN</span></div>
    </div>
    <div class="hud-center">
      <div class="stars-panel panel">
        <div class="hud-level-line"><span id="hud-sector">SECTOR 01</span><strong id="hud-level">COBALT COVE</strong></div>
        <div id="star-pips" class="star-pips"></div>
        <div class="hud-objectives">
          <span id="obj-tags" class="obj"><i class="dot gold"></i>DOG TAGS <b id="hud-tags">0/5</b></span>
          <span id="obj-combat" class="obj"><i class="dot red"></i>HOSTILES <b id="hud-hostiles">0</b></span>
        </div>
      </div>
      <div id="boss-bar" class="boss-bar panel hidden">
        <div class="boss-head"><img id="boss-thumb" class="boss-thumb" alt="" aria-hidden="true"><span class="boss-tag">AUDIT IN PROGRESS</span><strong id="boss-name">THE QUARTERMASTER</strong><span id="boss-phase">PHASE 1</span></div>
        <div class="boss-track"><div id="boss-fill"></div></div>
      </div>
    </div>
    <div class="hud-right">
      <div class="timer-panel panel"><span class="timer-label">TOUR TIME</span><strong id="timer">00:00</strong></div>
      <div class="minimap-wrap panel"><canvas id="minimap" width="380" height="380"></canvas><div class="minimap-n">N</div></div>
    </div>
  </div>
  <div id="crosshair" class="crosshair"><i></i><i></i><i></i><i></i><b></b></div>
  <div id="dance-chip" class="dance-chip hidden">♪ SUPPLY SHUFFLE</div>
  <div id="hit-flash" class="hit-flash"></div>
  <div class="hud-bottom">
    <div class="missions panel">
      <div class="missions-title">STAR CORE CHECKLIST</div>
      <div id="mission-tags" class="mission"><span class="star-ico">★</span><div><b>Dog Tag Star</b><small id="mission-tags-note">Recover 5 dog tags</small></div></div>
      <div id="mission-combat" class="mission"><span class="star-ico">★</span><div><b>Combat Star</b><small id="mission-combat-note">Clear all hostiles</small></div></div>
      <div class="mission-hint">Collect all <b>6 Star Cores</b> to unlock the next sector.</div>
    </div>
    <div id="hud-hint" class="hud-hint">
      <span><kbd>WASD</kbd> move</span><span><kbd>SPACE</kbd> ×2 jump</span><span><kbd>LMB</kbd> fire</span><span><kbd>RMB</kbd> aim</span><span><kbd>R</kbd> reload</span><span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> weapons</span><span><kbd>G</kbd> grenade</span>
    </div>
    <div class="weapon-panel panel">
      <div class="weapon-slots">
        <div class="wslot" data-w="rifle"><span>1</span><b>CARBINE</b></div>
        <div class="wslot" data-w="shotgun"><span>2</span><b>BOOMSTICK</b></div>
        <div class="wslot" data-w="grenade"><span>3</span><b>PIN PULLER</b></div>
      </div>
      <div class="weapon-main">
        <div class="weapon-info"><span class="weapon-name" id="weapon-name">CRATE CARBINE</span><span class="weapon-desc" id="weapon-desc">Reliable full-auto</span></div>
        <div class="ammo"><strong id="weapon-ammo">30</strong><span id="weapon-mag">/ 30</span></div>
      </div>
      <div class="reload-track"><div id="reload-fill"></div></div>
      <div class="grenade-row">
        <span class="g-label">GRENADES</span><div id="grenade-pips" class="grenade-pips"></div><span class="g-hint">G quick throw</span>
      </div>
      <div class="regen-line"><i id="grenade-regen"></i></div>
    </div>
  </div>
  <div id="vignette" class="vignette"></div>
</div>

<div id="banner" class="banner">
  <div id="banner-stripe" class="banner-stripe"></div>
  <div class="banner-kicker" id="banner-sub">SECTOR 01 · TROPICAL COAST</div>
  <div class="banner-name" id="banner-name">COBALT COVE</div>
  <div class="banner-tag" id="banner-tag">Sun’s out, guns out.</div>
</div>

<div id="toasts" class="toasts"></div>
<div id="damage-layer" class="damage-layer"></div>

<section id="pause-screen" class="overlay pause-screen hidden">
  <div class="pause-card">
    <div class="kicker"><i class="dot"></i>AUDIT SUSPENDED</div>
    <h2 class="screen-title">HOLD YOUR FIRE</h2>
    <p class="pause-sub">BoxMan will wait. He’s very good at waiting.</p>
    <div class="pause-actions">
      <button id="btn-resume" class="btn btn-primary">▶ RESUME</button>
      <button id="btn-restart" class="btn btn-ghost">RESTART SECTOR</button>
      <button id="btn-pause-map" class="btn btn-ghost">SECTOR MAP</button>
      <button id="btn-pause-title" class="btn btn-ghost">ABANDON TO TITLE</button>
    </div>
    <div class="pause-audio">
      <button id="btn-music-pause" class="chip">MUSIC: ON</button>
      <button id="btn-sfx-pause" class="chip">SFX: ON</button>
      <button id="btn-pause-manual" class="chip">FIELD MANUAL</button>
    </div>
    <div class="pause-controls">
      <span><kbd>WASD</kbd> move</span><span><kbd>SPACE</kbd> jump / double jump</span><span><kbd>SHIFT</kbd> sprint</span><span><kbd>LMB</kbd> fire</span><span><kbd>RMB</kbd> aim</span><span><kbd>R</kbd> reload</span><span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> / wheel: weapons</span><span><kbd>G</kbd> quick grenade</span><span><kbd>Q</kbd><kbd>E</kbd> turn camera</span>
    </div>
  </div>
</section>

<section id="complete-screen" class="overlay complete-screen hidden">
  <div id="complete-card" class="complete-card">
    <div id="complete-banner" class="complete-banner"></div>
    <div class="kicker" id="complete-kicker">SECTOR 01 // COMPLETE</div>
    <h2 class="complete-title" id="complete-title">SECTOR CLEARED</h2>
    <p class="complete-sub" id="complete-sub"></p>
    <div id="complete-stars" class="complete-stars"></div>
    <p class="complete-lore" id="complete-lore"></p>
    <div class="stats-grid">
      <div><span>TOUR TIME</span><b id="stat-time">00:00</b></div>
      <div><span>HOSTILES DOWN</span><b id="stat-kills">0</b></div>
      <div><span>REDEPLOYMENTS</span><b id="stat-deaths">0</b></div>
      <div><span>DIFFICULTY</span><b id="stat-diff">VETERAN</b></div>
    </div>
    <div class="complete-actions">
      <button id="btn-next" class="btn btn-primary">NEXT SECTOR →</button>
      <button id="btn-replay" class="btn btn-ghost">REPLAY SECTOR</button>
      <button id="btn-complete-map" class="btn btn-ghost">SECTOR MAP</button>
    </div>
  </div>
</section>

<section id="manual-screen" class="overlay manual-screen hidden">
  <div class="manual-sheet">
    <header class="manual-head">
      <div>
        <div class="kicker"><i class="dot"></i>FIELD MANUAL // MORALE COPY // KEEP DRY</div>
        <h2 class="screen-title">THE BOXMAN DOSSIER</h2>
      </div>
      <button id="btn-manual-close" class="btn btn-ghost">× CLOSE</button>
    </header>
    <div class="manual-body">
      <article class="dossier lead">
        <div class="stamp">APPROVED FOR MORALE</div>
        <p class="dropcap">Sgt. BoxMan was never supposed to be a hero. He was a flat-packed infantry unit from CrateWorks’ 4th Cardboard Division: 1.2 kilograms of reinforced corrugate, a smiley face printed on the front, and a fusion cigar that has not gone out since the Third Supply War.</p>
        <p>Then the <b>Board of Order</b> rerouted the sky. It knocked the <b>Star Cores</b> out of orbit and scattered them across four hostile climate zones. Without them, every night ends at 8:14 p.m. sharp, and the Board files the missing light under “acceptable seasonal variance.”</p>
        <p>HQ found BoxMan at the bottom of a ration crate, doing the Supply Shuffle. They gave him a carbine, a shotgun, a pouch of grenades and a one-line briefing: <em>“Get the stars back up there, soldier.”</em></p>
        <p>The Board sent everything it had: Octo-Sentries that paint the ground with ink, Tin Soldiers — androids wearing surplus army faces — and the Box Beasts, geometric animals assembled from shipping crates and bad intentions.</p>
        <p class="pull">BoxMan does not retreat. BoxMan does not blink. BoxMan does not stop dancing.</p>
      </article>

      <article class="dossier">
        <h3>Rules of Engagement</h3>
        <ul class="rules">
          <li><b>Six stars or no exit.</b> Every sector holds 6 Star Cores. The next sector stays locked until you collect all six — across as many attempts as it takes.</li>
          <li><b>Direct Star Cores</b> float in the open. Some are on the main path; some are on crate stacks, sea stacks, frozen ridges, glowing tree canopies, or temple roofs.</li>
          <li><b>Dog Tag Star.</b> Find all 5 dog tags hidden around the sector to unlock the depot pedestal and its Star Core.</li>
          <li><b>Combat Star.</b> Defeat every hostile in the sector to unlock the last pedestal. In Cinder Caldera that includes THE QUARTERMASTER.</li>
          <li><b>Difficulty is permanent for the tour</b> unless you change it on the Sector Map: Recruit, Veteran or Legend.</li>
        </ul>
      </article>

      <article class="dossier">
        <h3>Hostile Cabinet</h3>
        <div class="enemy-grid">${enemyDossierCards()}</div>
      </article>

      <article class="dossier">
        <h3>The Supply Shuffle</h3>
        <p>Leave the controls alone for a few seconds and BoxMan will turn to face you, tap out a beat with his boots and perform the <b>Supply Shuffle</b>: a dance of pure optimism, with arms, hips and a full show-off spin. It is the only official morale weapon approved for use on soldiers, mascots and nearby paperwork.</p>
        <p class="pull">No input. No enemies close. Cigar lit. Dance engaged.</p>
      </article>

      <article class="dossier">
        <h3>Star Cores &amp; the Orbital Chain</h3>
        <p>Each Star Core is a palm-sized fusion lamp with a smiley-shaped plasma core. Alone, one can light a foxhole. Six together reopen a sector’s orbital chain; four sectors’ worth puts the night sky back where the Board found it.</p>
        <p>Only the <b>Board of Order</b> knows why the stars were stolen. The working theory at HQ is “budget.” The other working theory is “spite.”</p>
      </article>

      <article class="dossier">
        <h3>The Four Sectors</h3>
        <div class="sector-list">
          <div><span>SECTOR 01</span><b>COBALT COVE</b><p>Tropical coast · sunbaked war games. Warm-up beach, crate stacks, sea-stack hops, a lighthouse with a climb and nine hostiles. Soundtrack: <em>“Sunburn Drill”</em> — surf-march in C major.</p></div>
          <div><span>SECTOR 02</span><b>FROSTBITE RIDGE</b><p>Alpine ice field · aurora &amp; whiteout. Twin spires, a crashed cargo plane and a frozen lake with a Box Ram. Soundtrack: <em>“Aurora Patrol”</em> — 100 bpm synthwave arps.</p></div>
          <div><span>SECTOR 03</span><b>NEON MANGROVE</b><p>Bioluminescent swamp · synthwave after midnight. Glowing tree canopies, temple roofs and very smug chrome troopers. Soundtrack: <em>“Neon Mangrove Shuffle”</em> — syncopated electro-jungle funk.</p></div>
          <div><span>SECTOR 04</span><b>CINDER CALDERA</b><p>Volcanic forge · lava &amp; heavy metal. Gantries above the magma, a foundry roof, and THE QUARTERMASTER’s arena. Soundtrack: <em>“Cinder March”</em> — 144 bpm double-kick metal.</p></div>
        </div>
      </article>

      <article class="dossier">
        <h3>Controls</h3>
        <div class="control-grid">
          <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span>Move (camera-relative)</span></div>
          <div><kbd>SPACE</kbd><span>Jump — tap again in mid-air for a double jump</span></div>
          <div><kbd>SHIFT</kbd><span>Sprint</span></div>
          <div><kbd>LMB</kbd><span>Fire selected weapon</span></div>
          <div><kbd>RMB</kbd><span>Aim (tighter spread, closer camera)</span></div>
          <div><kbd>R</kbd><span>Reload</span></div>
          <div><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><span>Carbine / Boomstick / Pin Puller</span></div>
          <div><kbd>G</kbd><span>Quick-throw a grenade</span></div>
          <div><kbd>Q</kbd><kbd>E</kbd><span>Turn the camera without a mouse lock</span></div>
          <div><kbd>MOUSE</kbd><span>Look — click the game once to capture the pointer</span></div>
          <div><kbd>ESC</kbd><span>Pause</span></div>
        </div>
        <p class="fineprint">No backend. No install. Progress is stored only in this browser’s localStorage. Sound is synthesized live with WebAudio; the music never downloads a single byte.</p>
      </article>
    </div>
  </div>
</section>

<div id="fade" class="fade"></div>
<div id="loading" class="loading">
  <div class="loading-box">
    <div class="loading-crate">★</div>
    <div class="loading-strap">OPERATION STARFALL</div>
    <div class="loading-title">BOXMAN</div>
    <div class="loading-sub">UNPACKING THE CARDBOARD DIVISION…<br>FOUR CLIMATES · SIX STARS EACH · ONE VERY RELAXED CIGAR</div>
    <div class="loading-bar"><i></i></div>
  </div>
</div>
`);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const el = (id) => document.getElementById(id);
const fmtTime = (t) => { t = Math.max(0, Math.floor(t)); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
function show(id) { el(id).classList.remove('hidden'); }
function hide(id) { el(id).classList.add('hidden'); }
function setOnly(ids) { ['title-screen', 'level-select', 'pause-screen', 'complete-screen', 'manual-screen'].forEach((x) => { if (ids.includes(x)) show(x); else hide(x); }); }
function starString(n, total = 6) { return '★'.repeat(n) + '☆'.repeat(Math.max(0, total - n)); }
function persist() {
  save.difficulty = selectedDifficulty; save.music = audio ? audio.musicOn : true; save.sfx = audio ? audio.sfxOn : true;
  try { localStorage.setItem(STORE_KEY, JSON.stringify(save)); } catch (e) {}
}
function levelStars(id) { return (save.stars[id] || []).length; }
function prevLevelName(index) { return index > 0 ? LEVELS[index - 1].name : ''; }
function firstOpenLevel() {
  for (let i = 0; i < LEVELS.length; i++) if (i < save.unlocked && levelStars(LEVELS[i].id) < 6) return i;
  for (let i = LEVELS.length - 1; i >= 0; i--) if (i < save.unlocked) return i;
  return 0;
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
async function boot() {
  audio = new BoxAudio();
  audio.musicOn = save.music !== false; audio.sfxOn = save.sfx !== false;
  const canvas = el('game-canvas');
  game = new BoxmanGame(canvas, audio);
  window.__boxman = { game, audio, save, launchLevel, openLevelSelect, showTitle, LEVELS, DIFFICULTIES };
  window.__boxmanRenderOnce = () => game.renderOnce();
  window.__boxmanStep = (sec, dt = 1/60) => game.manualStep(sec, dt);
  window.__boxmanHideUI = (hide) => { document.querySelectorAll('.overlay,#loading,.hud,.banner,.toasts,.damage-layer').forEach((e) => { e.style.visibility = hide ? 'hidden' : ''; }); };
  wireGame();
  wireUI();
  try {
    const bootStart = performance.now();
    await game.init();
    const remain = Math.max(0, 1700 - (performance.now() - bootStart));
    if (remain > 0) await new Promise((resolve) => setTimeout(resolve, remain));
  } catch (e) {
    console.error(e);
    el('loading').innerHTML = '<div class="loading-box"><div class="loading-title">LOAD FAILED</div><div class="loading-sub">WebGL could not start. Open this file in a modern desktop browser with hardware acceleration.</div></div>';
    return;
  }
  if (ART.boss) { const bt = el('boss-thumb'); bt.src = ART.boss; bt.style.display = ''; } else { el('boss-thumb').style.display = 'none'; }
  hide('loading');
  audio.startMusic('cove');
  syncAudioButtons();
  renderDiffButtons();
  updateTitleView();
}

function wireGame() {
  game.on('mode', ({ mode }) => {
    if (mode === 'title') {
      setOnly(['title-screen']);
      hide('hud');
      document.body.classList.remove('in-game');
      hide('banner'); hide('toasts'); hide('damage-layer');
      updateTitleView();
      audio.startMusic('cove');
    } else if (mode === 'playing') {
      setOnly([]);
      show('hud');
      document.body.classList.add('in-game');
      updateTitleView();
    }
  });
  game.on('paused', ({ paused }) => {
    if (paused) { setOnly(['pause-screen']); hide('hud'); document.body.classList.remove('in-game'); }
    else { setOnly([]); show('hud'); document.body.classList.add('in-game'); }
  });
  game.on('pauseRequested', () => {
    if (game.mode === 'playing' && !game.paused) { game.setPaused(true); }
  });
  game.on('levelStart', ({ level, difficulty, stars }) => {
    currentLevelId = level.id; lastHud = null; hudFrame = 0; lastStarCount = stars; lastHudEmitT = 0;
    el('hud-sector').textContent = level.sector;
    el('hud-level').textContent = level.name;
    el('hud-diff').textContent = DIFFICULTIES[difficulty].name;
    el('banner-sub').textContent = `${level.sector} · ${level.climate.toUpperCase()} · ${DIFFICULTIES[difficulty].name}`;
    el('banner-name').textContent = level.name;
    el('banner-tag').textContent = level.tagline;
    el('banner-stripe').style.background = `var(--accent, ${level.accent})`;
    el('banner').classList.add('show');
    clearTimeout(window.__bannerTimer);
    window.__bannerTimer = setTimeout(() => el('banner').classList.remove('show'), 4000);
    // style theme accent variables
    document.documentElement.style.setProperty('--theme-accent', level.accent || '#ff5a2c');
    document.documentElement.style.setProperty('--theme-accent2', level.accent2 || '#ffcf3e');
    clearFloats(); clearToasts();
    el('boss-bar').classList.add('hidden');
    el('vignette').className = 'vignette';
    el('hud-hint').classList.remove('fade');
    setTimeout(() => { const h = el('hud-hint'); if (h) h.classList.add('fade'); }, 14000);
  });
  game.on('hud', (d) => { lastHud = d; updateHud(d); });
  game.on('toast', ({ text, tone, big }) => addToast(text, tone, big));
  game.on('starCollected', ({ levelId, starId, count, total, name }) => {
    const arr = save.stars[levelId] || (save.stars[levelId] = []);
    if (!arr.includes(starId)) arr.push(starId);
    const idx = LEVELS.findIndex((l) => l.id === levelId);
    if (arr.length >= total) {
      if (idx + 1 < LEVELS.length) save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, idx + 2));
      else save.completed = true;
    }
    persist();
    lastStarCount = arr.length;
    el('star-pips').classList.remove('pulse'); void el('star-pips').offsetWidth; el('star-pips').classList.add('pulse');
    if (lastHud) updateHud(lastHud, true);
  });
  game.on('damageFloat', ({ x, y, text, color }) => addDamageFloat(x, y, text, color));
  game.on('hitmarker', ({ kill }) => { const c = el('crosshair'); c.classList.remove('hit', 'kill'); void c.offsetWidth; c.classList.add('hit'); if (kill) c.classList.add('kill'); setTimeout(() => c.classList.remove('hit', 'kill'), kill ? 220 : 90); });
  game.on('playerHurt', ({ hp, maxHp }) => { const v = el('vignette'); v.classList.remove('hurt'); void v.offsetWidth; v.classList.add('hurt'); updateHealthVisual(hp, maxHp); });
  game.on('playerDown', () => { el('vignette').classList.add('down'); addToast('YOU ARE DOWN — REDEPLOYING…', 'red', true); el('crosshair').style.opacity = 0; });
  game.on('respawn', ({ hp }) => { el('vignette').classList.remove('down'); el('crosshair').style.opacity = 1; updateHealthVisual(hp, 100); });
  game.on('bossAlert', () => { el('boss-bar').classList.remove('hidden'); });
  game.on('bossDown', () => { /* keep bar visible but empty for a beat */ });
  game.on('levelComplete', (res) => showComplete(res));
  game.on('titleDance', ({ dancing }) => { el('title-dance').classList.toggle('show', !!dancing); });
}

// ---------------------------------------------------------------------------
// Title / level select
// ---------------------------------------------------------------------------
function updateTitleView() {
  const showTitle = !game || game.mode === 'title';
  el('btn-deploy').innerHTML = save.unlocked > 1 || levelStars('cove') > 0 ? '<span class="btn-play">▶</span> CONTINUE TOUR' : '<span class="btn-play">▶</span> DEPLOY';
  if (showTitle) el('title-dance').classList.remove('show');
}
function renderDiffButtons() {
  el('diff-buttons').innerHTML = Object.values(DIFFICULTIES).map((d) =>
    `<button class="diff-btn ${d.id === selectedDifficulty ? 'active' : ''}" data-diff="${d.id}"><span class="diff-stars">${starString(d.stars, 3)}</span><b>${d.name}</b><small>${d.label}</small></button>`
  ).join('');
  el('diff-desc').textContent = DIFFICULTIES[selectedDifficulty].desc;
  document.querySelectorAll('.diff-btn').forEach((b) => b.addEventListener('click', () => {
    selectedDifficulty = b.dataset.diff; save.difficulty = selectedDifficulty; persist(); audio.play('ui'); renderDiffButtons();
  }));
}
function openLevelSelect() {
  renderDiffButtons();
  const cards = LEVELS.map((l, i) => {
    const locked = i >= save.unlocked;
    const count = levelStars(l.id);
    const t = THUMBS[l.id];
    const artStyle = t ? `background-image:linear-gradient(180deg, rgba(8,10,20,.05), rgba(8,10,20,.55)), url('${t}'); background-size: cover; background-position: center;` : '';
    return `<article class="level-card ${locked ? 'locked' : ''} ${count >= 6 ? 'cleared' : ''}" style="--card-a:${l.theme.accent};--card-b:${l.theme.accent2}">
      <div class="card-art art-${l.id} ${t ? 'has-thumb' : ''}" style="${artStyle}">
        <div class="card-art-deco"></div>
        <div class="card-sector">${l.sector}</div>
        <div class="card-stars">${starString(count, 6)}</div>
        ${locked ? `<div class="lock"><span class="lock-pill">LOCKED</span><small>Collect all 6 Star Cores in ${prevLevelName(i)}</small></div>` : ''}
        ${count >= 6 ? '<div class="cleared-ribbon">CLEARED</div>' : ''}
      </div>
      <div class="card-body">
        <div class="card-title-row"><h3>${l.name}</h3><span class="card-count">${count}/6</span></div>
        <p class="card-tag">${l.tagline}</p>
        <div class="card-meta"><span>${l.climate}</span><span>${l.mood}</span></div>
        <p class="card-brief">${l.brief}</p>
        <button class="btn ${locked ? 'btn-ghost' : 'btn-primary'} card-btn" data-level="${l.id}" ${locked ? 'disabled' : ''}>${locked ? 'LOCKED' : 'DEPLOY →'}</button>
      </div>
    </article>`;
  }).join('');
  el('level-cards').innerHTML = cards;
  document.querySelectorAll('.card-btn').forEach((b) => b.addEventListener('click', () => {
    if (b.disabled) return;
    audio.play('ui'); launchLevel(b.dataset.level);
  }));
  setOnly(['level-select']);
  hide('hud'); document.body.classList.remove('in-game');
}
function showTitle() {
  game.backToTitle();
  setOnly(['title-screen']);
  updateTitleView();
}

// ---------------------------------------------------------------------------
// Start/stop a level
// ---------------------------------------------------------------------------
function launchLevel(levelId) {
  if (!audio.ctx) audio.init();
  audio.resume();
  selectedDifficulty = save.difficulty && DIFFICULTIES[save.difficulty] ? save.difficulty : selectedDifficulty;
  currentLevelId = levelId;
  hide('level-select'); hide('pause-screen'); hide('complete-screen'); hide('manual-screen'); hide('title-screen'); show('hud');
  // quick fade so the new world has a clean entrance
  const f = el('fade'); f.classList.add('on'); setTimeout(() => f.classList.remove('on'), 60);
  game.startLevel(levelId, selectedDifficulty, { stars: save.stars[levelId] || [] });
}

// ---------------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------------
let lastHudEmitT = 0;
function updateHealthVisual(hp, maxHp) {
  const pct = Math.max(0, Math.min(1, hp / maxHp));
  el('hp-fill').style.width = `${pct * 100}%`;
  el('hp-fill').style.background = pct > 0.55 ? 'linear-gradient(90deg,#6fe36a,#b9f36a)' : pct > 0.28 ? 'linear-gradient(90deg,#ffcf3e,#ffad2e)' : 'linear-gradient(90deg,#ff3c2e,#ff6a4a)';
  el('hp-text').textContent = Math.ceil(hp);
  el('hp-fill').classList.toggle('low', pct <= 0.28);
  el('vignette').classList.toggle('low', pct <= 0.33 && game && game.mode === 'playing' && game.player && game.player.alive);
}
function updateHud(d, force) {
  updateHealthVisual(d.hp, d.maxHp);
  // star pips
  const pips = el('star-pips');
  if (pips.children.length !== d.totalStars) {
    pips.innerHTML = Array.from({ length: d.totalStars }, (_, i) => `<span class="pip" data-i="${i}">★</span>`).join('');
  }
  for (let i = 0; i < d.totalStars; i++) { const p = pips.children[i]; if (p) p.classList.toggle('on', i < d.stars); }
  el('hud-tags').textContent = `${d.tags}/${d.totalTags}`;
  el('hud-hostiles').textContent = String(d.enemiesLeft);
  el('obj-tags').classList.toggle('done', d.tagStarReady);
  el('obj-combat').classList.toggle('done', d.combatStarReady);
  el('mission-tags').classList.toggle('done', d.tagStarReady);
  el('mission-combat').classList.toggle('done', d.combatStarReady);
  el('mission-tags-note').textContent = d.tagStarReady ? 'Star Core unlocked at its pedestal' : `Recover 5 dog tags (${d.tags}/${d.totalTags})`;
  el('mission-combat-note').textContent = d.combatStarReady ? 'Star Core unlocked at its pedestal' : `Clear all hostiles (${d.enemiesLeft} left)`;
  // timer
  el('timer').textContent = fmtTime(d.time);
  // weapon
  const w = { rifle: ['CRATE CARBINE', 'Reliable full-auto · 30-round mag'], shotgun: ['BOOMSTICK', '8 pellets · point blank is a rumour'], grenade: ['PIN PULLER', 'Lobbed, bouncy, extremely persuasive'] }[d.weapon];
  el('weapon-name').textContent = w[0]; el('weapon-desc').textContent = w[1];
  el('weapon-ammo').textContent = String(d.ammo).padStart(2, '0'); el('weapon-mag').textContent = `/ ${d.mag}`;
  el('weapon-ammo').classList.toggle('low', d.ammo <= Math.max(1, Math.floor(d.mag * 0.25)));
  document.querySelectorAll('.wslot').forEach((s) => s.classList.toggle('active', s.dataset.w === d.weapon));
  el('reload-fill').style.width = `${Math.round(d.reloadPct * 100)}%`;
  el('reload-fill').classList.toggle('on', !!d.reloading);
  // grenade pips
  const gp = el('grenade-pips');
  if (gp.children.length !== d.grenadeMax) gp.innerHTML = Array.from({ length: d.grenadeMax }, () => '<span class="gp"></span>').join('');
  for (let i = 0; i < d.grenadeMax; i++) gp.children[i].classList.toggle('on', i < d.grenades);
  el('grenade-regen').style.width = `${Math.round((d.grenades >= d.grenadeMax ? 0 : d.grenadeRegenPct) * 100)}%`;
  // boss
  const bb = el('boss-bar');
  if (d.bossActive) {
    bb.classList.remove('hidden');
    el('boss-name').textContent = d.bossName;
    el('boss-phase').textContent = `PHASE ${d.bossPhase || 1}`;
    el('boss-fill').style.width = `${Math.max(0, (d.bossHp / d.bossMax) * 100)}%`;
    el('boss-fill').style.background = d.bossPhase >= 3 ? 'linear-gradient(90deg,#ff2e2e,#ffb02e)' : d.bossPhase === 2 ? 'linear-gradient(90deg,#ff5a2c,#ffcf3e)' : 'linear-gradient(90deg,#ff8a2e,#ffcf3e)';
  } else {
    const bossDownRecently = game && game.boss && !game.boss.alive && game._bossDeathTimer > 0;
    if (!bossDownRecently) bb.classList.add('hidden');
  }
  // dance chip
  el('dance-chip').classList.toggle('hidden', !d.dancing);
  // crosshair dim when aiming? classes
  el('crosshair').classList.toggle('aiming', !!d.aiming);
  // minimap (throttled)
  if ((hudFrame++ % 3 === 0) || force) drawMinimap(d);
}
function drawMapStar(ctx, x, y, r, color) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 === 0 ? r : r * 0.45; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}
function drawMinimap(d) {
  if (!game || !game.world) return;
  const c = el('minimap'); if (!c) return;
  const ctx = c.getContext('2d'); const W = c.width, H = c.height;
  ctx.clearRect(0, 0, W, H);
  // background
  ctx.fillStyle = 'rgba(9,12,20,0.82)'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(i * W / 6, 0); ctx.lineTo(i * W / 6, H); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i * H / 6); ctx.lineTo(W, i * H / 6); ctx.stroke(); }
  // bounds from colliders
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of game.colliders) {
    minX = Math.min(minX, p.x - p.w / 2); maxX = Math.max(maxX, p.x + p.w / 2);
    minZ = Math.min(minZ, p.z - p.d / 2); maxZ = Math.max(maxZ, p.z + p.d / 2);
  }
  // include enemies / tags / stars in bounds so nothing falls off the map
  const addPt = (x, z) => { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); };
  for (const s of game.world.stars) addPt(s.data.x, s.data.z);
  for (const t of game.world.tags) addPt(t.data.x, t.data.z);
  for (const e of game.enemies) if (e.alive) addPt(e.pos.x, e.pos.z);
  const pad = 3; minX -= pad; maxX += pad; minZ -= pad; maxZ += pad;
  const scale = Math.min((W - 24) / (maxX - minX), (H - 24) / (maxZ - minZ));
  const ox = (W - (maxX - minX) * scale) / 2 - minX * scale;
  const oy = (H - (maxZ - minZ) * scale) / 2 - minZ * scale;
  const px = (x) => ox + x * scale, pz = (z) => oy + z * scale;
  // water tint
  ctx.fillStyle = game.world.theme.water ? 'rgba(22,68,88,0.35)' : 'rgba(12,12,20,0.3)'; ctx.fillRect(0, 0, W, H);
  // platforms
  for (const p of game.colliders) {
    const x = px(p.x - p.w / 2), z = pz(p.z - p.d / 2), w = p.w * scale, h = p.d * scale;
    ctx.fillStyle = p.kind === 'crate' ? 'rgba(220,150,84,0.65)' : p.kind === 'metal' ? 'rgba(150,163,185,0.62)' : p.kind === 'wood' ? 'rgba(190,140,90,0.62)' : p.kind === 'temple' ? 'rgba(124,112,255,0.6)' : 'rgba(205,185,130,0.62)';
    if (game.world.theme.id === 'frost' && p.kind === 'ground') ctx.fillStyle = 'rgba(200,230,255,0.72)';
    if (game.world.theme.id === 'swamp' && p.kind === 'ground') ctx.fillStyle = 'rgba(64,160,140,0.65)';
    if (game.world.theme.id === 'caldera' && p.kind === 'ground') ctx.fillStyle = 'rgba(120,100,105,0.72)';
    ctx.fillRect(x, z, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.75, z + 0.75, w - 1.5, h - 1.5);
  }
  // tags
  for (const t of game.world.tags) if (!t.collected) { ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(px(t.data.x), pz(t.data.z), 3.2, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#3a2a10'; ctx.lineWidth = 1; ctx.stroke(); }
  // stars
  for (const s of game.world.stars) {
    if (s.collected) continue;
    const active = s.kind === 'direct' || s.unlocked;
    drawMapStar(ctx, px(s.data.x), pz(s.data.z), active ? 7.5 : 5, active ? '#ffd24a' : 'rgba(190,195,205,0.55)');
    if (!active) { ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(px(s.data.x), pz(s.data.z), 9, 0, Math.PI * 2); ctx.stroke(); }
  }
  // enemies
  for (const e of game.enemies) {
    if (!e.alive) continue;
    const x = px(e.pos.x), z = pz(e.pos.z);
    if (e.kind === 'boss') { ctx.fillStyle = '#ff3b30'; ctx.fillRect(x - 6, z - 6, 12, 12); ctx.strokeStyle = '#ffcf3e'; ctx.lineWidth = 2; ctx.strokeRect(x - 6, z - 6, 12, 12); }
    else { ctx.fillStyle = e.alerted ? '#ff4a3a' : 'rgba(255,90,70,0.62)'; ctx.beginPath(); ctx.arc(x, z, e.kind === 'ram' ? 4.2 : 2.8, 0, Math.PI * 2); ctx.fill(); }
  }
  // player arrow
  const p = game.player; if (p) {
    const x = px(p.pos.x), z = pz(p.pos.z);
    ctx.save(); ctx.translate(x, z); ctx.rotate(-p.yaw + Math.PI); // world +Z maps down; arrow tip drawn up
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 7); ctx.lineTo(0, 3); ctx.lineTo(-7, 7); ctx.closePath();
    ctx.fillStyle = '#ff9a3c'; ctx.fill(); ctx.strokeStyle = '#fff4dc'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
  }
  // N arrow
  ctx.fillStyle = 'rgba(255,244,220,0.7)'; ctx.font = '700 16px "Press Start 2P", monospace'; ctx.textAlign = 'center'; ctx.fillText('N', W - 22, 26);
  ctx.beginPath(); ctx.moveTo(W - 22, 38); ctx.lineTo(W - 27, 50); ctx.lineTo(W - 17, 50); ctx.closePath(); ctx.fill();
}

// ---------------------------------------------------------------------------
// Toasts, floating damage
// ---------------------------------------------------------------------------
function addToast(text, tone = 'yellow', big = false) {
  const box = el('toasts');
  while (box.children.length >= 4) box.removeChild(box.firstChild);
  const t = document.createElement('div');
  t.className = `toast tone-${tone}${big ? ' big' : ''}`;
  t.textContent = text;
  box.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); t.classList.add('out'); setTimeout(() => t.remove(), 420); }, big ? 3000 : 2200);
}
function clearToasts() { const b = el('toasts'); if (b) b.innerHTML = ''; }
function addDamageFloat(x, y, text, color = '#fff4dc') {
  const layer = el('damage-layer'); if (!layer) return;
  if (layer.children.length > 18) layer.removeChild(layer.firstChild);
  const d = document.createElement('div');
  d.className = 'dmg-float'; d.textContent = text; d.style.left = `${x}px`; d.style.top = `${y}px`; d.style.color = color;
  layer.appendChild(d);
  setTimeout(() => d.remove(), 820);
}
function clearFloats() { const l = el('damage-layer'); if (l) l.innerHTML = ''; }

// ---------------------------------------------------------------------------
// Complete screen
// ---------------------------------------------------------------------------
const LEVEL_EPILOGUES = {
  cove: 'The orbital chain over Cobalt Cove sputters back to life. Somewhere on the beach, a crab files a complaint about the noise.',
  frost: 'Six Star Cores burn through the aurora. The listening post radios HQ three words: “Sky looks good.”',
  swamp: 'The data-farm falls silent. The neon trees dim, the swamp hums a lower note, and the Board loses another spreadsheet.',
  caldera: 'The forge goes cold. The Quartermaster’s last audit is stamped REJECTED. The stars climb back into the dark, one by one, as a cigar ember watches them go.'
};
function showComplete(res) {
  setOnly(['complete-screen']);
  const artUrl = THUMBS[res.levelId] || ART.keyart || '';
  el('complete-banner').style.backgroundImage = artUrl ? `linear-gradient(180deg, rgba(15,21,36,0.02) 30%, rgba(15,21,36,0.78) 78%, #0f1524 100%), url('${artUrl}')` : '';
  el('complete-card').classList.toggle('final', res.levelId === 'caldera');
  hide('hud'); document.body.classList.remove('in-game');
  game.exitPointerLock();
  const idx = LEVELS.findIndex((l) => l.id === res.levelId);
  const isFinal = idx === LEVELS.length - 1;
  const next = LEVELS[idx + 1];
  el('complete-kicker').textContent = isFinal ? 'OPERATION STARFALL // COMPLETE' : `${LEVELS[idx].sector} // COMPLETE`;
  el('complete-title').textContent = isFinal ? 'THE SKY IS BACK' : 'SECTOR CLEARED';
  if (isFinal) {
    el('complete-sub').textContent = 'All 24 Star Cores are home. The night ends at a reasonable hour. The Board of Order has been asked to fill out a form about its conduct.';
  } else {
    el('complete-sub').textContent = `${LEVELS[idx].name} is clean. ${next.name} has been unlocked — all 6 Star Cores were required, and you brought all 6.`;
  }
  el('complete-stars').innerHTML = Array.from({ length: 6 }, (_, i) => `<span style="animation-delay:${i * 0.08}s">★</span>`).join('');
  el('complete-lore').textContent = isFinal
    ? 'Sgt. BoxMan lights a fresh cigar from the ember of the old one, does a slow three-sixty for the cameras, and waits for the next supply crate. He is smiling. He is always smiling.'
    : LEVEL_EPILOGUES[res.levelId] || '';
  el('stat-time').textContent = fmtTime(res.time);
  el('stat-kills').textContent = `${res.kills} / ${res.enemies}`;
  el('stat-deaths').textContent = String(res.deaths);
  el('stat-diff').textContent = DIFFICULTIES[res.difficulty]?.name || 'VETERAN';
  if (isFinal) {
    el('btn-next').classList.add('hidden');
    el('btn-next').textContent = 'NEXT SECTOR →';
    el('btn-replay').classList.add('hidden');
  } else {
    el('btn-next').classList.remove('hidden');
    el('btn-next').textContent = `NEXT: ${next.name} →`;
    el('btn-replay').classList.remove('hidden');
  }
  // record best time
  const prev = save.bestTime[res.levelId];
  if (!prev || res.time < prev) { save.bestTime[res.levelId] = res.time; persist(); }
  lastStarCount = 6;
}

// ---------------------------------------------------------------------------
// Audio buttons
// ---------------------------------------------------------------------------
function syncAudioButtons() {
  const m = audio && audio.musicOn !== false, s = audio && audio.sfxOn !== false;
  for (const id of ['btn-music-title', 'btn-music-pause']) { const b = el(id); if (b) { b.textContent = `MUSIC: ${m ? 'ON' : 'OFF'}`; b.classList.toggle('off', !m); } }
  for (const id of ['btn-sfx-title', 'btn-sfx-pause']) { const b = el(id); if (b) { b.textContent = `SFX: ${s ? 'ON' : 'OFF'}`; b.classList.toggle('off', !s); } }
}
function toggleMusic() { if (!audio) return; if (!audio.ctx) audio.init(); audio.setMusicEnabled(!audio.musicOn); if (audio.musicOn && game.mode === 'title') audio.startMusic('cove'); save.music = audio.musicOn; persist(); syncAudioButtons(); audio.play('ui'); }
function toggleSfx() { if (!audio) return; if (!audio.ctx) audio.init(); audio.setSfxEnabled(!audio.sfxOn); save.sfx = audio.sfxOn; persist(); syncAudioButtons(); audio.play('ui'); }

// ---------------------------------------------------------------------------
// UI wiring
// ---------------------------------------------------------------------------
function openManual(returnTo = 'title') {
  manualReturn = returnTo;
  show('manual-screen'); el('manual-screen').scrollTop = 0;
}
function closeManual() {
  hide('manual-screen');
  if (manualReturn === 'pause') { /* pause stayed visible underneath */ }
  else if (manualReturn === 'title') { /* title stayed visible underneath */ }
}
function wireUI() {
  // first interaction unlocks WebAudio (browser autoplay rules)
  const unlock = () => { if (!audio.ctx) { audio.init(); if (game.mode === 'title') audio.startMusic('cove'); } audio.resume(); window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
  window.addEventListener('pointerdown', unlock); window.addEventListener('keydown', unlock);
  el('btn-deploy').addEventListener('click', () => { audio.play('ui'); const idx = firstOpenLevel(); if (LEVELS[idx] && levelStars(LEVELS[idx].id) < 6 && idx < save.unlocked) launchLevel(LEVELS[idx].id); else openLevelSelect(); });
  el('btn-sectors').addEventListener('click', () => { audio.play('ui'); openLevelSelect(); });
  el('btn-manual').addEventListener('click', () => { audio.play('ui'); openManual('title'); });
  el('btn-manual-close').addEventListener('click', () => { audio.play('ui'); closeManual(); });
  el('btn-ls-back').addEventListener('click', () => { audio.play('ui'); setOnly(['title-screen']); updateTitleView(); });
  el('btn-music-title').addEventListener('click', toggleMusic); el('btn-sfx-title').addEventListener('click', toggleSfx);
  el('btn-music-pause').addEventListener('click', toggleMusic); el('btn-sfx-pause').addEventListener('click', toggleSfx);
  el('btn-resume').addEventListener('click', () => { audio.play('ui'); hide('pause-screen'); game.resumeFromUI(); });
  el('btn-restart').addEventListener('click', () => { audio.play('ui'); hide('pause-screen'); launchLevel(currentLevelId || firstOpenLevel().id); });
  el('btn-pause-map').addEventListener('click', () => { audio.play('ui'); hide('pause-screen'); game.backToTitle(); openLevelSelect(); });
  el('btn-pause-title').addEventListener('click', () => { audio.play('ui'); hide('pause-screen'); game.backToTitle(); setOnly(['title-screen']); updateTitleView(); });
  el('btn-pause-manual').addEventListener('click', () => { audio.play('ui'); openManual('pause'); });
  el('btn-next').addEventListener('click', () => {
    audio.play('ui'); const idx = LEVELS.findIndex((l) => l.id === currentLevelId); const next = LEVELS[idx + 1];
    if (next) launchLevel(next.id); else { game.backToTitle(); setOnly(['title-screen']); updateTitleView(); }
  });
  el('btn-replay').addEventListener('click', () => { audio.play('ui'); launchLevel(currentLevelId || 'cove'); });
  el('btn-complete-map').addEventListener('click', () => { audio.play('ui'); game.backToTitle(); openLevelSelect(); });
  // Esc / P pause fallback (especially when pointer lock is unavailable)
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Escape' && e.code !== 'KeyP') return;
    if (game.mode === 'playing') {
      if (!game.paused) game.setPaused(true); else if (e.code === 'KeyP') { hide('pause-screen'); game.resumeFromUI(); }
    }
  });
}
// Expose for debugging and automated tests.
window.__boxmanUI = {
  get save() { return save; }, launchLevel, openLevelSelect, showTitle, openManual, closeManual,
  resetSave() { save = DEFAULT_SAVE(); persist(); selectedDifficulty = save.difficulty; updateTitleView(); },
  addStars(levelId, ids) { save.stars[levelId] = Array.from(new Set([...(save.stars[levelId] || []), ...ids])); const idx = LEVELS.findIndex((l) => l.id === levelId); if (save.stars[levelId].length >= 6 && idx + 1 < LEVELS.length) save.unlocked = Math.max(save.unlocked, idx + 2); persist(); }
};

boot().catch((e) => { console.error(e); const l = el('loading'); if (l) l.innerHTML = `<div class="loading-box"><div class="loading-title">BOOT ERROR</div><div class="loading-sub">${String(e && e.message || e)}</div></div>`; });
