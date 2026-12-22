// ---------------------------------------------------------------------------
// BOXMAN: OPERATION STARFALL — playable core.
// Third-person platforming, camera, weapons, projectiles, stars, boss events.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import boxmanGlb from '../assets/boxman.glb';
import { LEVELS, getLevel, DIFFICULTIES, platformTopAt } from './levels.js';
import { buildLevelWorld, buildTitleScene } from './world.js';
import { BoxManRig, createWeaponModels, WEAPONS, createGrenadeMesh, createMedkitMesh, createGrenadePickupMesh, setHealthBar } from './models.js';
import { createEnemy } from './enemies.js';
import { FX } from './effects.js';

const PI = Math.PI;
const TAU = PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = THREE.MathUtils.lerp;
const rand = (a, b) => a + Math.random() * (b - a);
const UP = new THREE.Vector3(0, 1, 0);

// Silly maths helpers --------------------------------------------------------
function rayBox(o, d, minX, maxX, minY, maxY, minZ, maxZ, maxDist = 1e9) {
  let tmin = 0, tmax = maxDist;
  for (const [oo, dd, lo, hi] of [[o.x, d.x, minX, maxX], [o.y, d.y, minY, maxY], [o.z, d.z, minZ, maxZ]]) {
    if (Math.abs(dd) < 1e-7) { if (oo < lo || oo > hi) return null; continue; }
    let t1 = (lo - oo) / dd, t2 = (hi - oo) / dd;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  return tmin;
}
function raySphere(o, d, center, radius) {
  const ox = o.x - center.x, oy = o.y - center.y, oz = o.z - center.z;
  const b = ox * d.x + oy * d.y + oz * d.z;
  const c = ox * ox + oy * oy + oz * oz - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  let t = -b - s; if (t < 0) t = -b + s;
  return t >= 0 ? t : null;
}

export class BoxmanGame {
  constructor(canvas, audio) {
    this.canvas = canvas; this.audio = audio;
    this.handlers = {};
    this.mode = 'loading'; this.paused = false;
    this.time = 0; this.lastTime = 0;
    this.gltf = null;
    this.query = new URLSearchParams(location.search);
    this.lowFx = this.query.has('lowfx');
    this.testMode = this.query.has('test');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.lowFx, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(this.lowFx ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = !this.lowFx; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 600);
    this.keys = new Set(); this.pressed = new Set();
    this.fireDown = false; this.fireQueued = false; this.aimDown = false; this.aimToggle = false;
    this.yaw = 0; this.pitch = 0.2; this.camDist = 7.4;
    this.lastInput = performance.now() / 1000;
    this.titleNoInput = 0; this.titleDancing = false;
    this.locked = false; this._ignoreUnlock = false;
    this.enemies = []; this.projectiles = []; this.strikes = []; this.pickups = []; this.damageQueue = [];
    this._bindEvents();
    this._loop = this._loop.bind(this);
  }

  // ---------------------------------------------------------------- events / UI hooks
  on(type, fn) { this.handlers[type] = fn; return this; }
  emit(type, payload) { const h = this.handlers[type]; if (h) { try { h(payload); } catch (e) { console.error('[emit ' + type + ']', e); } } }

  _bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight; this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked && this.mode === 'playing' && !this.paused && !this._ignoreUnlock) this.emit('pauseRequested');
    });
    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && this.mode === 'playing') e.preventDefault();
      if (this.mode === 'playing' && !this.paused) {
        this.keys.add(e.code); this.pressed.add(e.code); this.lastInput = performance.now() / 1000;
        if (e.code === 'KeyR') this._reload();
        if (e.code === 'Digit1') this._switchWeapon('rifle');
        if (e.code === 'Digit2') this._switchWeapon('shotgun');
        if (e.code === 'Digit3') this._switchWeapon('grenade');
        if (e.code === 'KeyG') this.quickGrenade = true;
      } else if (this.mode === 'title') {
        this.titleNoInput = 0;
      }
    }, { passive: false });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); });
    window.addEventListener('blur', () => { this.keys.clear(); this.fireDown = false; this.aimDown = false; });
    this.canvas.addEventListener('mousedown', (e) => {
      if (this.mode === 'title') { this.titleNoInput = 0; return; }
      if (this.mode !== 'playing' || this.paused) return;
      this.lastInput = performance.now() / 1000;
      if (!this.locked && e.button === 0) this.requestPointerLock();
      if (e.button === 0) { this.fireDown = true; this.fireQueued = true; }
      if (e.button === 2) { this.aimDown = true; this.dragging = true; }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.fireDown = false;
      if (e.button === 2) { this.aimDown = false; this.dragging = false; }
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('mousemove', (e) => {
      if (this.mode === 'title') { this.titleNoInput = 0; return; }
      if (this.mode !== 'playing' || this.paused) return;
      if (this.locked) {
        this.yaw -= (e.movementX || 0) * 0.0024;
        this.pitch = clamp(this.pitch + (e.movementY || 0) * 0.0021, -0.18, 1.02);
        this.lastInput = performance.now() / 1000;
      } else if (this.dragging) {
        this.yaw -= (e.movementX || 0) * 0.0035;
        this.pitch = clamp(this.pitch + (e.movementY || 0) * 0.0028, -0.18, 1.02);
        this.lastInput = performance.now() / 1000;
      }
    });
    this.canvas.addEventListener('wheel', (e) => {
      if (this.mode !== 'playing' || this.paused) return;
      e.preventDefault();
      const order = ['rifle', 'shotgun', 'grenade'];
      const i = order.indexOf(this.currentWeapon || 'rifle');
      this._switchWeapon(order[(i + (e.deltaY > 0 ? 1 : 2)) % 3]);
    }, { passive: false });
  }

  requestPointerLock() {
    if (this.locked || this.mode !== 'playing') return;
    try {
      const p = this.canvas.requestPointerLock?.();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* pointer lock is a nice-to-have; Q/E + right-drag still work */ }
  }
  exitPointerLock() {
    this._ignoreUnlock = true;
    if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) {} }
    setTimeout(() => { this._ignoreUnlock = false; }, 100);
  }

  // ---------------------------------------------------------------- boot
  async init() {
    this.gltf = await new GLTFLoader().loadAsync(boxmanGlb);
    this._showTitle();
    this.lastTime = performance.now();
    requestAnimationFrame(this._loop);
    return this;
  }

  _resizeCamera() {
    this.camera.near = 0.1; this.camera.far = 800;
    this.camera.aspect = window.innerWidth / window.innerHeight; this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

  // =========================================================================
  // TITLE SCENE
  // =========================================================================
  _showTitle() {
    this.mode = 'title'; this.paused = false;
    if (this.titleWorld) { try { this.titleWorld.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); } catch (e) {} }
    this.titleWorld = buildTitleScene(this.lowFx);
    this.scene = this.titleWorld.scene;
    this.camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 800);
    this.camera.position.set(0, 2.55, 7.6);
    this.titleRig = new BoxManRig(this.gltf, { scale: 2.15 });
    this.titleRig.group.position.set(0.55, 0.03, 0.75);
    this.titleRig.group.rotation.y = 0.14;
    this.scene.add(this.titleRig.group);
    this.titleRig.play('idle');
    this.titleFx = this.lowFx ? null : new FX(this.scene);
    this.titleTime = 0; this.titleNoInput = 0; this.titleDancing = false; this.titleDanceBlend = 0; this.titleDanceSpin = 0;
    this.emit('mode', { mode: 'title' });
  }
  backToTitle() {
    this.exitPointerLock();
    this.audio.stopMusic();
    this._showTitle();
  }

  _updateTitle(dt) {
    const t = (this.titleTime += dt);
    this.titleWorld.update(dt, t);
    if (this.titleFx) this.titleFx.update(dt);
    this.titleNoInput += dt;
    const wantDance = this.titleNoInput > 2.4;
    if (wantDance && !this.titleDancing) { this.titleDancing = true; this.audio.play('dance', { volume: 0.6 }); this.emit('titleDance', { dancing: true }); }
    if (!wantDance && this.titleDancing) { this.titleDancing = false; this.emit('titleDance', { dancing: false }); }
    this.titleDanceBlend = clamp(this.titleDanceBlend + (wantDance ? dt * 3.5 : -dt * 6), 0, 1);
    const rig = this.titleRig;
    rig.update(dt);
    rig.visual.position.set(0, 0, 0); rig.visual.rotation.set(0, 0, 0);
    if (this.titleDanceBlend > 0.001) {
      const b = this.titleDanceBlend;
      const beat = t * 2.2;
      rig.visual.position.y = Math.abs(Math.sin(beat * PI)) * 0.07 * b;
      rig.visual.rotation.z = Math.sin(beat * PI) * 0.13 * b;
      rig.visual.rotation.y = Math.sin(beat * PI * 0.5) * 0.75 * b + Math.sin(t * 0.42) * 0.0;
      rig.applyDance(b, beat * 0.5);
      // cigar puffs
      const tip = rig.getCigarTip(new THREE.Vector3());
      this._smokeAcc = (this._smokeAcc || 0) + dt;
      if (this.titleFx && this._smokeAcc > 0.2) { this._smokeAcc = 0; this.titleFx.smokePuff(tip, 0xd9d2c8, 0.32, new THREE.Vector3(0, 0.5, 0)); }
    } else {
      rig.applyAim(0);
      // gentle idle lean
      rig.visual.rotation.y = Math.sin(t * 0.5) * 0.06;
    }
    // slow hero orbit
    const a = 0.16 + Math.sin(t * 0.13) * 0.2;
    const focus = new THREE.Vector3(-0.65, 1.3, 0.6);
    const radius = 7.9;
    const desired = new THREE.Vector3(focus.x + Math.sin(a) * radius, 2.45 + Math.sin(t * 0.25) * 0.16, focus.z + Math.cos(a) * radius);
    this.camera.position.lerp(desired, 1 - Math.exp(-dt * 1.8));
    this.camera.lookAt(focus.x, focus.y, focus.z);
  }

  // =========================================================================
  // START A SECTOR
  // =========================================================================
  startLevel(levelId, difficultyId = 'veteran', opts = {}) {
    const level = getLevel(levelId);
    const difficulty = DIFFICULTIES[difficultyId] || DIFFICULTIES.veteran;
    this.level = level; this.difficulty = difficulty;
    this.collectedStars = new Set(opts.stars || []);
    this.totalStars = level.stars.length;
    this.time = 0; this.playTime = 0; this.paused = false; this.mode = 'playing';
    this.enemies = []; this.projectiles = []; this.strikes = []; this.pickups = [];
    this._completeScheduled = false; this.completeTimer = 0; this._stageDone = false; this.graceTime = 2.4;
    this.overTimer = 0; this.downTimer = 0; this.bossDefeated = false; this.boss = null;
    this.tagsCollected = 0; this.kills = 0; this.deaths = 0; this.shotsFired = 0; this.starsThisRun = 0;
    this.aimBlend = 0; this.aimHold = 0; this.shootingHold = 0; this.recoil = 0; this.spinT = 0; this.dancing = false; this.danceBlend = 0; this.danceTime = 0;
    this.reloadT = 0; this.reloading = false; this.fireCd = 0; this.throwCd = 0; this.grenadeRegen = 0; this.quickGrenade = false;
    this.lastDamageAt = -99; this.invuln = 0; this.lastSafeAt = 0; this.tagStarUnlocked = false; this.combatStarUnlocked = false;
    this._hudStarPulse = 0; this._bossHpShown = -1;
    this._deadCounted = new Set(); this._bossDeathTimer = 0; this.bossDefeatedFinal = false; this._cigarSmokeT = 0;
    this.updateCameraSnap = true;
    this.fx = null;

    // fresh world
    if (this.world) { try { this.fx.dispose?.(); } catch (e) {} try { this.world.dispose(); } catch (e) {} }
    this.world = buildLevelWorld(level, this.lowFx);
    this.scene = this.world.scene;
    this.colliders = this.world.colliders;
    this.fx = new FX(this.scene);
    this.audio.startMusic(level.music);

    // player
    this.player = {
      pos: new THREE.Vector3(level.spawn.x, level.spawn.y, level.spawn.z),
      vel: new THREE.Vector3(), yaw: level.spawn.yaw, onGround: false, alive: true,
      radius: 0.42, height: 1.5, jumpsLeft: 2, coyote: 0, jumpBuf: 0, jumpHeld: false,
      checkpoint: new THREE.Vector3(level.spawn.x, level.spawn.y, level.spawn.z),
      hp: 100, maxHp: 100, ground: null, spinT: 0, moving: 0
    };
    this.rig = new BoxManRig(this.gltf, { scale: 1.45 });
    this.rig.group.position.copy(this.player.pos);
    this.rig.group.rotation.y = this.player.yaw;
    this.scene.add(this.rig.group);
    this.rig.play('idle');
    this.weapons = createWeaponModels();
    for (const k of Object.keys(this.weapons)) this.rig.weaponMount.add(this.weapons[k].group);
    this.currentWeapon = 'rifle'; this._showWeapon('rifle');
    this.weaponState = {
      rifle: { ammo: WEAPONS.rifle.mag, mag: WEAPONS.rifle.mag },
      shotgun: { ammo: WEAPONS.shotgun.mag, mag: WEAPONS.shotgun.mag },
      grenade: { ammo: 4, mag: 4 }
    };
    this.camDist = 6.5; this.yaw = 0; this.pitch = 0.19;
    this.fovTarget = 60; this.camera.fov = 60; this._resizeCamera();
    this.camera.position.set(level.spawn.x, level.spawn.y + 3.0, level.spawn.z + 6.5);

    // stars that were already collected in previous runs
    for (const s of this.world.stars) {
      if (this.collectedStars.has(s.data.id)) {
        s.collected = true; s.group.visible = false;
        if (s.base) s.base.visible = false;
        if (s.kind === 'tags') this.tagStarUnlocked = true;
        if (s.kind === 'combat') this.combatStarUnlocked = true;
      }
    }
    // enemies
    for (const def of level.enemies) {
      const e = createEnemy(this, { ...def, theme: level.theme });
      this.enemies.push(e);
      if (e.kind === 'boss') this.boss = e;
    }
    this.enemiesTotal = this.enemies.length;
    // reset tags
    this.tagsTotal = this.world.tags.length;
    for (const t of this.world.tags) { t.collected = false; t.group.visible = true; }

    this.keys.clear(); this.pressed.clear(); this.fireDown = false; this.shotgunQueued = false; this.quickGrenade = false; this.aimDown = false; this.aimToggle = false;
    this.lastInput = performance.now() / 1000;
    this.audio.setMusicEnabled(this.audio.musicOn); this.audio.resume();
    this.emit('mode', { mode: 'playing' });
    this.emit('levelStart', { level: this._levelMeta(level), difficulty: difficulty.id, stars: this.collectedStars.size });
    this._emitHud(true);
    // capture the mouse right away (called from a click handler)
    try { this.requestPointerLock(); } catch (e) {}
    setTimeout(() => { try { if (this.mode === 'playing' && !this.locked) this.requestPointerLock(); } catch (e) {} }, 120);
    return true;
  }

  homeFor(def) {
    let best = null, bestTop = -Infinity;
    for (const c of this.colliders || []) {
      if (def.x < c.x - c.w / 2 - 0.35 || def.x > c.x + c.w / 2 + 0.35 || def.z < c.z - c.d / 2 - 0.35 || def.z > c.z + c.d / 2 + 0.35) continue;
      if (c.top > def.y + 0.55) continue;
      if (c.top > bestTop) { bestTop = c.top; best = c; }
    }
    if (!best) {
      const r = Math.max(4, def.radius || 4);
      return { cx: def.x, cz: def.z, top: def.y, w: r * 2, d: r * 2 };
    }
    return { cx: best.x, cz: best.z, top: best.top, w: best.w, d: best.d, ref: best };
  }

  _levelMeta(level) {
    return { id: level.id, name: level.name, sector: level.sector, climate: level.climate, mood: level.mood, tagline: level.tagline, brief: level.brief, index: level.index, accent: level.theme.accent, accent2: level.theme.accent2, music: level.music };
  }
  _showWeapon(key) {
    for (const k of Object.keys(this.weapons)) this.weapons[k].group.visible = k === key;
  }
  _switchWeapon(key) {
    if (!WEAPONS[key] || key === this.currentWeapon) return;
    this._cancelReload();
    this.currentWeapon = key; this._showWeapon(key); this.fireCd = Math.max(this.fireCd, 0.18); this.fireQueued = false;
    this.audio.play('switch');
    this.emit('weapon', { weapon: key });
  }
  _cancelReload() { if (this.reloading) { this.reloading = false; this.reloadT = 0; } }
  _reload() {
    if (this.reloading || this.currentWeapon === 'grenade') return;
    const w = WEAPONS[this.currentWeapon], st = this.weaponState[this.currentWeapon];
    if (st.ammo >= w.mag) return;
    this.reloading = true; this.reloadT = w.reload; this.reloadTotal = w.reload; this.audio.play('reload');
  }

  setPaused(p) {
    if (this.mode !== 'playing') return;
    this.paused = p;
    if (p) { this.fireDown = false; this.aimDown = false; this.keys.clear(); this.exitPointerLock(); }
    else { this.requestPointerLock(); }
    this.emit('paused', { paused: p });
  }
  resumeFromUI() {
    if (this.mode !== 'playing') return;
    this.paused = false; this.requestPointerLock(); this.emit('paused', { paused: false });
  }

  // =========================================================================
  // MAIN LOOP
  // =========================================================================
  _loop(now) {
    requestAnimationFrame(this._loop);
    if (this.testMode) { this.lastTime = now; return; } // tests drive the simulation with manualStep()
    let dt = (now - this.lastTime) / 1000; this.lastTime = now;
    if (!isFinite(dt) || dt <= 0) return;
    dt = Math.min(dt, 0.05);
    this.time += dt;
    if (this.mode === 'title') { this._updateTitle(dt); if (!this.testMode) this.renderer.render(this.scene, this.camera); return; }
    if (this.mode === 'playing') {
      if (!this.paused) this._updatePlaying(dt);
      if (!this.testMode) this.renderer.render(this.scene, this.camera);
      return;
    }
    if (this.mode === 'complete') {
      this._updateComplete(dt);
      if (!this.testMode) this.renderer.render(this.scene, this.camera);
    }
  }

  // =========================================================================
  // PLAY UPDATE
  // =========================================================================
  _updatePlaying(dt) {
    this.playTime += dt;
    if (this.graceTime > 0) this.graceTime -= dt;
    this._updateWeaponTimers(dt);
    if (this.player.alive) this._updateControls(dt);
    this._updateRig(dt);
    this._updateCamera(dt);
    this.world.update(dt, this.time, this.player.pos);
    this.fx.update(dt);
    // enemies
    for (const e of this.enemies) if (e.alive) e.update(dt);
    this._updateProjectiles(dt);
    this._updateStrikes(dt);
    this._updatePickups(dt);
    this._updatePickupsAndCollectibles(dt);
    this._updatePlayerStatus(dt);
    this._updateBossRelated(dt);
    if (this.completeTimer > 0) {
      this.completeTimer -= dt;
      if (this.completeTimer <= 0 && !this._stageDone) this._finishStage();
    }
    this._emitHud(false);
    this.pressed.clear(); this.fireQueued = this.fireQueued && !this.player.alive ? false : this.fireQueued;
  }

  _updateWeaponTimers(dt) {
    if (this.fireCd > 0) this.fireCd -= dt;
    if (this.throwCd > 0) this.throwCd -= dt;
    if (this.reloading) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) {
        this.reloading = false; const w = WEAPONS[this.currentWeapon]; if (w && w.mag) this.weaponState[this.currentWeapon].ammo = w.mag;
      }
    }
    const gs = this.weaponState.grenade;
    if (gs.ammo < gs.mag) {
      this.grenadeRegen += dt;
      if (this.grenadeRegen >= this.difficulty.grenadeRegen) { this.grenadeRegen = 0; gs.ammo++; this.emit('toast', { text: '+1 GRENADE', tone: 'green' }); }
    } else this.grenadeRegen = 0;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.aimHold > 0) this.aimHold -= dt;
    if (this.shootingHold > 0) this.shootingHold -= dt;
    if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 5.5);
  }

  _updateControls(dt) {
    const p = this.player, keys = this.keys;
    // camera rotation from Q/E (works with or without pointer lock)
    if (keys.has('KeyQ')) { this.yaw += dt * 2.0; this.lastInput = performance.now() / 1000; }
    if (keys.has('KeyE')) { this.yaw -= dt * 2.0; this.lastInput = performance.now() / 1000; }
    // falling into water / off the world
    const killY = (this.world.theme.water?.y ?? -2) - 0.55;
    if (p.pos.y < killY) { this._fallIn(); return; }

    let ix = 0, iz = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) iz += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) iz -= 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
    if (ix || iz) this.lastInput = performance.now() / 1000;
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    let dx = fx * iz + rx * ix, dz = fz * iz + rz * ix;
    const dl = Math.hypot(dx, dz);
    if (dl > 0) { dx /= dl; dz /= dl; }

    const aimingNow = this.aimDown || this.aimToggle;
    const sprinting = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && !aimingNow;
    let speed = sprinting ? 9.4 : 7.2;
    if (aimingNow) speed = 5.2;
    if (this.dancing) speed = 0;
    const targetVx = dx * speed, targetVz = dz * speed;
    const accel = p.onGround ? 48 : 22;
    if (dl > 0) {
      p.vel.x = this._approach(p.vel.x, targetVx, accel * dt);
      p.vel.z = this._approach(p.vel.z, targetVz, accel * dt);
    } else {
      const fric = p.onGround ? 38 : 3;
      p.vel.x = this._approach(p.vel.x, 0, fric * dt);
      p.vel.z = this._approach(p.vel.z, 0, fric * dt);
    }
    p.moving = Math.hypot(p.vel.x, p.vel.z);

    // jump buffer + coyote
    if (this.pressed.has('Space')) { p.jumpBuf = 0.14; this.lastInput = performance.now() / 1000; }
    p.jumpBuf = Math.max(0, p.jumpBuf - dt);
    p.coyote = p.onGround ? 0.12 : Math.max(0, p.coyote - dt);
    if (p.jumpBuf > 0 && (p.onGround || p.coyote > 0)) {
      p.jumpBuf = 0; p.coyote = 0; p.vel.y = 11.4; p.onGround = false; p.jumpsLeft = 1; p.spinT = 0;
      this.rig.play(p.moving > 2 ? 'jump_running' : 'jump_idle', 0.08);
      this.audio.play('jump');
      this.fx.ring(p.pos.clone().setY(p.pos.y + 0.05), this.world.theme.accent2, 0.3, 1.1, 0.25, 0.35);
      this.dancing = false; this.danceTime = 0;
    } else if (p.jumpBuf > 0 && p.jumpsLeft > 0) {
      p.jumpBuf = 0; p.jumpsLeft--; p.vel.y = 10.4; p.spinT = 0.42; p.spinDir = p.vel.x * fx + p.vel.z * fz >= 0 ? 1 : -1;
      this.audio.play('doublejump');
      this.fx.ring(p.pos.clone().setY(p.pos.y + 0.35), '#ffffff', 0.3, 1.5, 0.28, 0.55);
      this.fx.burst(p.pos.clone().setY(p.pos.y + 0.2), { count: 7, colors: [0xffffff, this.world.theme.accent2], speedMin: 1, speedMax: 4, lifeMin: 0.2, lifeMax: 0.4, sizeMin: 0.05, sizeMax: 0.1, gravity: 3, drag: 1.5 });
    }
    if (!keys.has('Space') && p.vel.y > 2.5) p.vel.y -= 26 * dt * 0.9; // short hop when released

    // aim / facing
    const wantAim = aimingNow || this.shootingHold > 0;
    if (wantAim) {
      const targetYaw = this.yaw + PI;
      p.yaw = this._angleApproach(p.yaw, targetYaw, 18 * dt);
    } else if (dl > 0) {
      p.yaw = this._angleApproach(p.yaw, Math.atan2(dx, dz), 13 * dt);
    }

    // idle dance trigger
    const now = performance.now() / 1000;
    const anyDanger = this.enemies.some((e) => e.alive && e.alerted && e.pos.distanceTo(p.pos) < 16);
    if (!this.dancing) {
      if (now - this.lastInput > 3.0 && p.onGround && p.moving < 0.4 && !wantAim && !anyDanger && this.downTimer <= 0) {
        this.dancing = true; this.danceTime = 0; this.audio.play('dance', { volume: 0.75 });
        this.emit('toast', { text: '♪ THE SUPPLY SHUFFLE ♪', tone: 'yellow', big: true });
      }
    } else {
      if (now - this.lastInput < 0.2 || !p.onGround || p.moving > 1 || wantAim || anyDanger) {
        this.dancing = false; this.danceTime = 0;
      }
    }
    if (this.dancing) {
      // turn to face the camera so the smiley does the work
      p.yaw = this._angleApproach(p.yaw, this.yaw, 6 * dt);
    }

    // weapons
    if (this.quickGrenade) { this.quickGrenade = false; this._tryThrowGrenade(true); }
    if (this.downTimer <= 0) this._handleShooting(dt, aimingNow);

    // vertical physics + collisions
    p.vel.y -= 27 * dt;
    if (p.vel.y < -30) p.vel.y = -30;
    this._movePlayer(dt);

    // keep inside generous horizontal bounds
    p.pos.x = clamp(p.pos.x, -58, 58); p.pos.z = clamp(p.pos.z, -58, 58);

    // spin visual (double jump)
    if (p.spinT > 0) p.spinT -= dt;
    if (p.onGround) { p.jumpsLeft = 2; }
  }
  _approach(v, target, maxDelta) { const d = target - v; if (Math.abs(d) <= maxDelta) return target; return v + Math.sign(d) * maxDelta; }
  _angleApproach(cur, target, maxDelta) {
    let d = ((target - cur + PI) % TAU + TAU) % TAU - PI;
    if (Math.abs(d) <= maxDelta) return target;
    return cur + Math.sign(d) * maxDelta;
  }

  _movePlayer(dt) {
    const p = this.player, r = p.radius, height = p.height, cs = this.colliders;
    // horizontal X
    p.pos.x += p.vel.x * dt;
    for (const c of cs) {
      if (p.pos.y + 0.12 >= c.top || p.pos.y + height <= c.top - c.h) continue;
      if (p.pos.z + r <= c.z - c.d / 2 || p.pos.z - r >= c.z + c.d / 2) continue;
      const minX = c.x - c.w / 2, maxX = c.x + c.w / 2;
      if (p.pos.x + r > minX && p.pos.x - r < maxX) {
        if (p.vel.x > 0) p.pos.x = minX - r; else if (p.vel.x < 0) p.pos.x = maxX + r;
        p.vel.x = 0;
      }
    }
    // horizontal Z
    p.pos.z += p.vel.z * dt;
    for (const c of cs) {
      if (p.pos.y + 0.12 >= c.top || p.pos.y + height <= c.top - c.h) continue;
      if (p.pos.x + r <= c.x - c.w / 2 || p.pos.x - r >= c.x + c.w / 2) continue;
      const minZ = c.z - c.d / 2, maxZ = c.z + c.d / 2;
      if (p.pos.z + r > minZ && p.pos.z - r < maxZ) {
        if (p.vel.z > 0) p.pos.z = minZ - r; else if (p.vel.z < 0) p.pos.z = maxZ + r;
        p.vel.z = 0;
      }
    }
    // vertical
    const prevY = p.pos.y;
    p.pos.y += p.vel.y * dt;
    let landed = null, landTop = -Infinity;
    const wasGround = p.onGround;
    p.onGround = false; p.ground = null;
    if (p.vel.y <= 0) {
      for (const c of cs) {
        if (p.pos.x + r <= c.x - c.w / 2 + 0.02 || p.pos.x - r >= c.x + c.w / 2 - 0.02) continue;
        if (p.pos.z + r <= c.z - c.d / 2 + 0.02 || p.pos.z - r >= c.z + c.d / 2 - 0.02) continue;
        if (prevY >= c.top - 0.06 && p.pos.y <= c.top + 0.06) {
          if (c.top > landTop) { landTop = c.top; landed = c; }
        }
      }
      if (landed) {
        p.pos.y = landTop; p.vel.y = 0; p.onGround = true; p.ground = landed;
        if (!wasGround) {
          const impact = Math.abs(p.prevFallSpeed || 0);
          if (impact > 6) { this.audio.play('land', { volume: clamp(impact / 20, 0.4, 1) }); this.fx.ring(p.pos.clone(), this.world.theme.accent2, 0.2, 0.9, 0.22, 0.25); }
        }
      }
    } else {
      // head bump
      for (const c of cs) {
        if (p.pos.x + r <= c.x - c.w / 2 || p.pos.x - r >= c.x + c.w / 2) continue;
        if (p.pos.z + r <= c.z - c.d / 2 || p.pos.z - r >= c.z + c.d / 2) continue;
        const bottom = c.top - c.h;
        if (prevY + height <= bottom + 0.06 && p.pos.y + height > bottom) { p.pos.y = bottom - height; p.vel.y = Math.min(0, p.vel.y); }
      }
    }
    p.prevFallSpeed = p.onGround ? 0 : Math.min(p.prevFallSpeed || 0, p.vel.y);
    // safe checkpoint
    if (p.onGround) {
      const danger = this.enemies.some((e) => e.alive && e.alerted && e.pos.distanceTo(p.pos) < 11);
      if (!danger && this.playTime - this.lastSafeAt > 2.2 && !this.dancing) {
        this.lastSafeAt = this.playTime; p.checkpoint.copy(p.pos);
      }
    }
  }

  _fallIn() {
    const p = this.player;
    this.audio.play('hurt');
    this.deaths++;
    this.emit('toast', { text: 'SPLASH — REDEPLOYED', tone: 'red' });
    p.pos.copy(p.checkpoint); p.vel.set(0, 0, 0); p.onGround = false; p.spinT = 0; this.dancing = false;
    p.hp = Math.max(p.hp, 55); this.invuln = 1.2; this.downTimer = 0; p.alive = true;
    this.rig.group.visible = true;
    this.fx.starBurst(p.pos.clone().setY(p.pos.y + 1)); this.fx.addShake(0.3);
    this.updateCameraSnap = true;
  }

  // ------------------------------------------------------------------ shooting
  _isAiming() { return this.aimDown || this.aimToggle; }
  _handleShooting(dt, aimingNow) {
    if (this.fireCd > 0 || this.reloading || !this.player.alive) { return; }
    const w = WEAPONS[this.currentWeapon], st = this.weaponState[this.currentWeapon];
    if (this.currentWeapon === 'grenade') {
      if (this.fireDown && (this.fireQueued || true) && st.ammo > 0) {
        if (this.fireQueued) { this.fireQueued = false; this._tryThrowGrenade(false); }
      } else if (this.fireQueued && st.ammo <= 0) { this.fireQueued = false; this.audio.play('empty'); this.emit('toast', { text: 'NO GRENADES — THEY REGENERATE', tone: 'red' }); }
      return;
    }
    const wants = w.auto ? this.fireDown : this.fireQueued;
    if (!wants) return;
    if (st.ammo <= 0) { this.fireQueued = false; this.audio.play('empty'); this._reload(); return; }
    this.fireQueued = false;
    st.ammo--;
    this.shotsFired++;
    this.fireCd = 1 / (w.fireRate * (this._isAiming() ? 1.12 : 1));
    this.aimHold = Math.max(this.aimHold, w.pellets > 1 ? 1.0 : 0.8);
    this.shootingHold = Math.max(this.shootingHold, 0.35);
    this.recoil = Math.max(this.recoil, w.kick * 2.2);
    this.fx.addShake(w.pellets > 1 ? 0.17 : 0.045);
    this.pitch = clamp(this.pitch + w.kick * 0.16, -0.18, 1.02);
    this.audio.play(w.pellets > 1 ? 'shoot_shotgun' : 'shoot_rifle');
    this.dancing = false; this.danceTime = 0;
    // alert nearby enemies to the gunfire
    this._alertNoise(this.player.pos, w.pellets > 1 ? 28 : 24);
    const muzzle = this._muzzleWorld();
    this.fx.muzzle(muzzle, w.pellets > 1 ? '#ffb347' : '#ffe08a');
    if (w.pellets > 1) this.fx.flash(muzzle, '#ffcf6a', 2.0, 0.07);
    this._fireHitscan(w, muzzle);
    if (st.ammo <= 0) setTimeout(() => { if (this.player.alive && this.weaponState[this.currentWeapon].ammo <= 0) this._reload(); }, 180);
  }
  _muzzleWorld() {
    const m = this.weapons[this.currentWeapon]?.muzzle;
    const v = new THREE.Vector3();
    if (m) m.getWorldPosition(v);
    else { const f = new THREE.Vector3(Math.sin(this.player.yaw), 0, Math.cos(this.player.yaw)); v.copy(this.player.pos).addScaledVector(f, 0.6).setY(this.player.pos.y + 0.9); }
    return v;
  }
  _aimTarget(maxDist = 90) {
    // What is under the crosshair? Ray from the camera, nearest enemy before world geometry.
    const origin = this.camera.position.clone();
    const dir = new THREE.Vector3(); this.camera.getWorldDirection(dir);
    let worldT = maxDist, worldHit = null, worldCol = null;
    for (const c of this.colliders) {
      const t = rayBox(origin, dir, c.x - c.w / 2, c.x + c.w / 2, c.top - c.h, c.top, c.z - c.d / 2, c.z + c.d / 2, worldT);
      if (t !== null && t > 0.05 && t < worldT) { worldT = t; worldCol = c; }
    }
    let enemyHit = null, enemyT = worldT;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const c = e.center;
      const t = raySphere(origin, dir, c, e.hitRadius + (this._isAiming() ? 0.35 : 0.2));
      if (t !== null && t > 0.3 && t < enemyT) { enemyT = t; enemyHit = e; }
    }
    const point = origin.clone().addScaledVector(dir, enemyHit ? enemyT : Math.min(worldT, maxDist));
    return { origin, dir, point, enemy: enemyHit, worldT, enemyT, worldCol };
  }
  _fireHitscan(w, muzzle) {
    const aim = this._aimTarget();
    const spreadMul = this._isAiming() ? 0.55 : 1;
    const perEnemy = new Map();
    for (let i = 0; i < w.pellets; i++) {
      let dir = aim.point.clone().sub(muzzle);
      if (dir.lengthSq() < 0.01) dir.copy(aim.dir);
      dir.normalize();
      if (w.spread > 0) {
        const sp = w.spread * spreadMul * (w.pellets > 1 ? rand(0.55, 1.15) : rand(0.4, 1.0));
        const right = new THREE.Vector3().crossVectors(dir, UP).normalize();
        const up = new THREE.Vector3().crossVectors(right, dir).normalize();
        const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * sp;
        dir.addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
      }
      // nearest enemy along the shot
      let hitEnemy = null, hitT = w.range, hitPoint = null;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const t = raySphere(muzzle, dir, e.center, e.hitRadius * 1.08);
        if (t !== null && t > 0.15 && t < hitT) { hitT = t; hitEnemy = e; hitPoint = muzzle.clone().addScaledVector(dir, t); }
      }
      // world blocking
      let worldT = hitT;
      let blocked = false;
      for (const c of this.colliders) {
        const t = rayBox(muzzle, dir, c.x - c.w / 2, c.x + c.w / 2, c.top - c.h, c.top, c.z - c.d / 2, c.z + c.d / 2, worldT);
        if (t !== null && t > 0.1 && t < worldT - 0.01) { worldT = t; blocked = true; }
      }
      let endPoint, hit = null;
      if (hitEnemy && !(blocked && worldT < hitT)) {
        endPoint = hitPoint; hit = hitEnemy;
        perEnemy.set(hitEnemy, (perEnemy.get(hitEnemy) || 0) + w.damage);
        this.fx.impact(hitPoint, w.pellets > 1 ? '#ffb347' : '#ffe08a', w.pellets > 1 ? 3 : 5);
      } else if (blocked) {
        endPoint = muzzle.clone().addScaledVector(dir, worldT);
        this.fx.impact(endPoint, '#ffe08a', 4);
      } else {
        endPoint = muzzle.clone().addScaledVector(dir, w.range);
      }
      this.fx.tracer(muzzle, endPoint, hit ? '#ffd24a' : '#ffe8b0');
    }
    let killed = false;
    for (const [e, dmg] of perEnemy) {
      let final = dmg;
      if (w.pellets > 1) {
        const d = e.pos.distanceTo(this.player.pos);
        final = dmg * clamp(1.08 - d / 32, 0.35, 1);
      }
      const before = e.hp;
      e.takeDamage(final, e.center.clone());
      if (before > 0 && e.hp <= 0) killed = true;
    }
    if (perEnemy.size > 0) { this.audio.play('hit'); this.emit('hitmarker', { kill: killed }); }
  }
  _alertNoise(pos, radius) {
    for (const e of this.enemies) {
      if (!e.alive || e.alerted) continue;
      if (e.pos.distanceTo(pos) < radius) {
        e.lastKnown.copy(pos);
        // enemies facing away from the noise investigate rather than instantly knowing
        if (!e.playerVisible(radius, -0.2)) { e.alerted = true; if (e.enterAlert) e.enterAlert(); e.lastKnown.copy(pos); e.fireCd = Math.max(e.fireCd, 0.6); }
        else e.provoke(pos, true);
      }
    }
  }

  quickGrenadeThrow() {
    if (this.mode !== 'playing' || this.paused || !this.player.alive) return;
    this._tryThrowGrenade(true);
  }
  _tryThrowGrenade(quick) {
    if (this.throwCd > 0 || !this.player.alive) return;
    const st = this.weaponState.grenade;
    if (st.ammo <= 0) { this.audio.play('empty'); if (!quick) this.emit('toast', { text: 'NO GRENADES — THEY REGENERATE', tone: 'red' }); return; }
    st.ammo--;
    this.throwCd = 0.75; this.fireCd = Math.max(this.fireCd, 0.25);
    this.aimHold = 0.9; this.shootingHold = 0.3; this.recoil = 0.35;
    this.audio.play('throw');
    this.dancing = false; this.danceTime = 0;
    const aim = this._aimTarget(60);
    const start = new THREE.Vector3(this.player.pos.x, this.player.pos.y + 1.25, this.player.pos.z);
    const fwd = new THREE.Vector3(Math.sin(this.player.yaw), 0, Math.cos(this.player.yaw));
    start.addScaledVector(fwd, 0.6);
    let target = aim.point.clone();
    const dist = start.distanceTo(target);
    if (dist > 36) target = start.clone().lerp(target, 36 / dist);
    // don't let it land right under our boots
    if (target.distanceTo(start) < 4) target = start.clone().addScaledVector(fwd, 5).setY(start.y);
    const t = clamp(dist / 16, 0.7, 1.55), g = 24;
    const vel = new THREE.Vector3((target.x - start.x) / t, (target.y - start.y) / t + 0.5 * g * t, (target.z - start.z) / t);
    const mesh = createGrenadeMesh(); mesh.position.copy(start); this.scene.add(mesh);
    const light = new THREE.PointLight(0xff5a2c, 1.5, 3, 2); mesh.add(light);
    this.projectiles.push({ type: 'playerGrenade', pos: start.clone(), prev: start.clone(), vel, gravity: g, fuse: 1.9, life: 2.4, radius: 5.2, damage: 105, mesh, owner: null, bounced: 0, light, trailT: 0 });
    this.emit('weapon', { weapon: 'grenade' });
  }

  // ------------------------------------------------------------------ projectiles
  enemyShoot(o) {
    const mesh = new THREE.Group();
    const c = new THREE.Color(o.color || 0xffaa55);
    const core = new THREE.Mesh(new THREE.SphereGeometry(o.radius || 0.2, 8, 6), new THREE.MeshBasicMaterial({ color: o.color || 0xffaa55, toneMapped: false }));
    core.scale.z = 2.0; mesh.add(core);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: (this.fx.flashTexture), color: c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    halo.scale.setScalar((o.radius || 0.2) * 6); mesh.add(halo);
    if (o.type === 'shell') { const l = new THREE.PointLight(0xff8a3a, 2.2, 5, 2); mesh.add(l); }
    mesh.position.copy(o.from); this.scene.add(mesh);
    this.projectiles.push({
      type: o.type || 'bullet', pos: o.from.clone(), prev: o.from.clone(), vel: (o.dir || new THREE.Vector3(0, 0, 1)).clone().multiplyScalar(o.speed || 20),
      gravity: o.gravity || 0, damage: o.damage || 8, radius: o.radius || 0.2, color: o.color || 0xffaa55, owner: o.owner, mesh,
      life: 4.5, explosive: !!o.explosive, explodeRadius: o.explodeRadius || 2.4, trailT: 0, kind: 'enemy'
    });
  }
  enemyGrenade(o) {
    const mesh = createGrenadeMesh(); mesh.position.copy(o.pos); this.scene.add(mesh);
    this.projectiles.push({ type: 'enemyBomb', pos: o.pos.clone(), prev: o.pos.clone(), vel: o.vel.clone(), gravity: o.gravity || 19, fuse: o.fuse || 1.5, life: 6, radius: o.radius || 3.8, damage: o.damage || 20, mesh, owner: o.owner, kind: 'enemy', trailT: 0, bounced: 0 });
    this.audio.play('throw', { volume: 0.55 });
  }
  _updateProjectiles(dt) {
    const p = this.player;
    const remove = [];
    for (let i = 0; i < this.projectiles.length; i++) {
      const pr = this.projectiles[i];
      pr.prev.copy(pr.pos);
      if (pr.type === 'playerGrenade' || pr.type === 'enemyBomb') {
        pr.vel.y -= pr.gravity * dt;
        pr.pos.addScaledVector(pr.vel, dt);
        // ground collision with the top faces of platforms
        let landed = false;
        for (const c of this.colliders) {
          if (pr.pos.x < c.x - c.w / 2 || pr.pos.x > c.x + c.w / 2 || pr.pos.z < c.z - c.d / 2 || pr.pos.z > c.z + c.d / 2) continue;
          if (pr.prev.y >= c.top - 0.02 && pr.pos.y <= c.top + 0.05 && pr.vel.y < 0) {
            pr.pos.y = c.top + 0.08; pr.vel.y = -pr.vel.y * 0.42; pr.vel.x *= 0.72; pr.vel.z *= 0.72;
            if (Math.abs(pr.vel.y) > 1.4) { if (pr.bounced++ < 3) this.audio.play('bounce', { volume: 0.5 }); }
            landed = true;
          }
        }
        // walls
        if (!landed) {
          for (const c of this.colliders) {
            const minX = c.x - c.w / 2, maxX = c.x + c.w / 2, minZ = c.z - c.d / 2, maxZ = c.z + c.d / 2, bot = c.top - c.h;
            if (pr.pos.y < bot || pr.pos.y > c.top) continue;
            if (pr.pos.x > minX && pr.pos.x < maxX && pr.pos.z > minZ && pr.pos.z < maxZ) {
              // push out along the axis of least penetration
              const px = Math.min(pr.pos.x - minX, maxX - pr.pos.x), pz = Math.min(pr.pos.z - minZ, maxZ - pr.pos.z);
              if (px < pz) { pr.pos.x = pr.pos.x - minX < maxX - pr.pos.x ? minX - 0.12 : maxX + 0.12; pr.vel.x *= -0.45; }
              else { pr.pos.z = pr.pos.z - minZ < maxZ - pr.pos.z ? minZ - 0.12 : maxZ + 0.12; pr.vel.z *= -0.45; }
            }
          }
        }
        // enemy contact for player grenades (proximity trigger)
        if (pr.type === 'playerGrenade') {
          for (const e of this.enemies) if (e.alive && e.pos.distanceTo(pr.pos) < e.hitRadius + 0.7) { pr.fuse = Math.min(pr.fuse, 0.06); break; }
        }
        pr.fuse -= dt; pr.life -= dt;
        if (pr.mesh) { pr.mesh.position.copy(pr.pos); pr.mesh.rotation.x += dt * 6; pr.mesh.rotation.z += dt * 4; }
        if (pr.light) pr.light.intensity = pr.fuse < 0.7 ? 1.5 + Math.sin(this.time * 45) * 1.2 : 1.2;
        // fuse explosion
        if (pr.fuse <= 0 || pr.life <= 0) {
          remove.push(pr);
          this._explodeGrenade(pr);
          continue;
        }
        // trail spark
        pr.trailT -= dt;
        if (pr.trailT <= 0) { pr.trailT = 0.05; this.fx.smokePuff(pr.pos, 0x9b9186, 0.35, new THREE.Vector3(0, 0.2, 0)); }
        continue;
      }
      // enemy bullets / shells
      if (pr.gravity) pr.vel.y -= pr.gravity * dt;
      pr.pos.addScaledVector(pr.vel, dt);
      pr.life -= dt;
      if (pr.mesh) { pr.mesh.position.copy(pr.pos); pr.mesh.rotation.z += dt * 8; }
      let hit = false;
      // world collision along the segment
      let worldT = 1.0;
      for (const c of this.colliders) {
        const t = rayBox(pr.prev, pr.vel, c.x - c.w / 2, c.x + c.w / 2, c.top - c.h, c.top, c.z - c.d / 2, c.z + c.d / 2, 1.0);
        if (t !== null && t > 0 && t < worldT) { worldT = t; }
      }
      if (worldT < 1.0) {
        const hp = pr.prev.clone().addScaledVector(pr.vel, worldT);
        hit = true;
        if (pr.explosive) { remove.push(pr); this._explodeEnemyShell(pr, hp); continue; }
        this.fx.impact(hp, '#' + new THREE.Color(pr.color).getHexString(), 6); this.audio.play('thud', { volume: 0.35 }); remove.push(pr); continue;
      }
      // player collision (slab test on the player AABB)
      if (p.alive && this.downTimer <= 0) {
        const t = rayBox(pr.prev, pr.vel, p.pos.x - 0.46, p.pos.x + 0.46, p.pos.y, p.pos.y + 1.55, p.pos.z - 0.46, p.pos.z + 0.46, 1.0);
        if (t !== null && t > 0 && t < 1.0) {
          const hp = pr.prev.clone().addScaledVector(pr.vel, t);
          hit = true;
          if (pr.explosive) { remove.push(pr); this._explodeEnemyShell(pr, hp); continue; }
          this.damagePlayer(pr.damage, hp, 'projectile');
          this.fx.burst(hp, { count: 8, colors: [pr.color, 0xffffff], speedMin: 2, speedMax: 6, lifeMin: 0.2, lifeMax: 0.45, sizeMin: 0.05, sizeMax: 0.12, gravity: 6, drag: 1 });
          this.fx.flash(hp, '#ffd0a0', 1.2, 0.08);
          remove.push(pr); continue;
        }
      }
      if (pr.life <= 0 || pr.pos.y < ((this.world.theme.water?.y ?? -2) - 0.4)) { if (pr.explosive) { this._explodeEnemyShell(pr, pr.pos.clone()); } remove.push(pr); continue; }
      pr.trailT -= dt;
      if (pr.trailT <= 0) {
        pr.trailT = pr.type === 'ink' ? 0.06 : 0.035;
        this.fx.burst(pr.pos, { count: 1, colors: [pr.color, 0xffffff], speedMin: 0, speedMax: 0.6, lifeMin: 0.12, lifeMax: 0.25, sizeMin: 0.04, sizeMax: pr.radius * 0.55, gravity: 0, drag: 2, fade: 1 });
      }
    }
    for (const pr of remove) {
      const idx = this.projectiles.indexOf(pr); if (idx >= 0) this.projectiles.splice(idx, 1);
      if (pr.mesh) this.scene.remove(pr.mesh);
    }
  }
  _explodeGrenade(pr) {
    const pos = pr.pos.clone(); pos.y = Math.max(pos.y, this._groundNear(pos.x, pos.z, pos.y) + 0.1);
    if (pr.type === 'playerGrenade') {
      this.fx.explode(pos, { color: 0xff8a2a, big: 1.15, radius: pr.radius, shake: 0.55 });
      this.audio.play('explode');
      // enemies
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const d = e.center.distanceTo(pos);
        if (d < pr.radius + e.hitRadius) {
          const f = clamp(1 - d / (pr.radius + e.hitRadius), 0.25, 1);
          e.takeDamage(pr.damage * (0.5 + 0.5 * f), e.center.clone(), { explosive: true });
        }
      }
      // self-damage (reduced) if too close
      const pd = this.player.pos.distanceTo(pos);
      if (pd < pr.radius * 0.75) this.damagePlayer(22 * (1 - pd / (pr.radius * 0.75)), pos, 'explosion');
      // alert all nearby enemies
      this._alertNoise(pos, 34);
    } else {
      this.fx.explode(pos, { color: 0xff7a2a, big: 1.0, radius: pr.radius, shake: 0.35 });
      this.audio.play('explode', { volume: 0.7 });
      const pd = this.player.pos.distanceTo(pos);
      if (pd < pr.radius) this.damagePlayer(pr.damage * (0.45 + 0.55 * clamp(1 - pd / pr.radius, 0, 1)), pos, 'explosion');
    }
    if (pr.owner && pr.owner !== 'player') { /* nothing */ }
  }
  _explodeEnemyShell(pr, at) {
    const pos = at.clone();
    this.fx.explode(pos, { color: 0xff7a2a, big: 0.95, radius: pr.explodeRadius, shake: 0.35 });
    this.audio.play('explode', { volume: 0.65 });
    const pd = this.player.pos.distanceTo(pos);
    if (pd < pr.explodeRadius + 0.4) this.damagePlayer(pr.damage * (0.5 + 0.5 * clamp(1 - pd / (pr.explodeRadius + 0.4), 0, 1)), pos, 'explosion');
  }
  _groundNear(x, z, y) {
    let best = -Infinity;
    for (const c of this.colliders) {
      if (x >= c.x - c.w / 2 && x <= c.x + c.w / 2 && z >= c.z - c.d / 2 && z <= c.z + c.d / 2 && c.top <= y + 1.2) best = Math.max(best, c.top);
    }
    return best === -Infinity ? ((this.world.theme.water?.y ?? -2)) : best;
  }

  // ------------------------------------------------------------------ boss strikes
  bossStrikes(kind, targets, delay, radius, damage) {
    const baseY = this.boss ? this.boss.home.top : 0;
    for (const t of targets) {
      const y = this._groundNear(t.x, t.z, baseY + 0.4);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.0, 40), new THREE.MeshBasicMaterial({ color: kind === 'geyser' ? 0xff7a24 : 0xff3b2f, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
      ring.rotation.x = -PI / 2; ring.position.set(t.x, y + 0.08, t.z); ring.scale.setScalar(radius); ring.visible = true; this.scene.add(ring);
      const inner = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: kind === 'geyser' ? 0xff5a1f : 0xff3b2f, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
      inner.rotation.x = -PI / 2; inner.position.set(t.x, y + 0.06, t.z); inner.scale.setScalar(radius); this.scene.add(inner);
      this.strikes.push({ kind, x: t.x, z: t.z, y, radius, damage, t: 0, delay, ring, inner, done: false });
    }
    this.audio.play('alarm', { volume: 0.6 });
  }
  _updateStrikes(dt) {
    for (let i = this.strikes.length - 1; i >= 0; i--) {
      const s = this.strikes[i]; s.t += dt;
      const k = clamp(s.t / s.delay, 0, 1);
      s.ring.scale.setScalar(s.radius * (1.15 - 0.15 * k));
      s.ring.material.opacity = 0.45 + 0.45 * Math.abs(Math.sin(s.t * 16));
      s.inner.material.opacity = 0.1 + 0.3 * k;
      s.inner.scale.setScalar(s.radius * (0.3 + 0.7 * k));
      if (!s.done && s.t >= s.delay) {
        s.done = true;
        const pos = new THREE.Vector3(s.x, s.y + 0.3, s.z);
        this.fx.explode(pos, { color: s.kind === 'geyser' ? 0xff5a1f : 0xff7a2a, big: s.kind === 'geyser' ? 1.2 : 1.0, radius: s.radius, shake: 0.42 });
        // a rising column for geysers
        if (s.kind === 'geyser') this.fx.burst(pos, { count: 26, colors: [0xff5a1f, 0xffcf3e, 0xffe8a0], speedMin: 7, speedMax: 22, lifeMin: 0.35, lifeMax: 0.9, sizeMin: 0.1, sizeMax: 0.24, gravity: 9, drag: 0.4, minUp: 0.4, maxUp: 1.3 });
        this.fx.light(pos, 0xff7a2a, 50, 0.3, 18);
        this.audio.play('explode', { volume: 0.8 });
        const pd = this.player.pos.distanceTo(pos);
        if (pd < s.radius) this.damagePlayer(s.damage * (0.45 + 0.55 * clamp(1 - pd / s.radius, 0, 1)), pos, 'explosion');
      }
      if (s.t >= s.delay + 0.22) {
        this.scene.remove(s.ring); this.scene.remove(s.inner);
        s.ring.geometry.dispose(); s.ring.material.dispose(); s.inner.geometry.dispose(); s.inner.material.dispose();
        this.strikes.splice(i, 1);
      }
    }
  }
  bossShockwave(pos, radius) {
    this.fx.ring(new THREE.Vector3(pos.x, pos.y + 0.2, pos.z), '#ffcf3e', 1.0, radius * 1.1, 0.45, 0.85);
    this.fx.addShake(0.5);
    // knock the player back if grounded nearby
    const p = this.player; if (!p.alive) return;
    const dx = p.pos.x - pos.x, dz = p.pos.z - pos.z, d = Math.hypot(dx, dz);
    if (d < radius + 1.2) { p.vel.y = Math.max(p.vel.y, 5.5); p.vel.addScaledVector(new THREE.Vector3(dx, 0, dz).normalize(), 5); }
  }
  bossSummon(boss) {
    const y = boss.home.top;
    const defs = [
      { kind: 'hound', x: boss.pos.x - 5.5, y, z: boss.pos.z - 2.5, radius: 6, pack: 0, theme: this.level.theme, summoned: true },
      { kind: 'hound', x: boss.pos.x + 5.5, y, z: boss.pos.z - 2.5, radius: 6, pack: 1, theme: this.level.theme, summoned: true }
    ];
    for (const def of defs) {
      // keep summons on the arena surface
      def.x = clamp(def.x, boss.home.cx - boss.home.w / 2 + 2, boss.home.cx + boss.home.w / 2 - 2);
      def.z = clamp(def.z, boss.home.cz - boss.home.d / 2 + 2, boss.home.cz + boss.home.d / 2 - 2);
      const e = createEnemy(this, def); this.enemies.push(e);
      this.fx.ring(new THREE.Vector3(def.x, y + 0.2, def.z), '#ff5a2c', 0.4, 3.2, 0.5, 0.9);
      this.fx.flash(new THREE.Vector3(def.x, y + 1.0, def.z), '#ffb347', 3.0, 0.25);
    }
    this.enemiesTotal = this.enemies.length;
    this.emit('toast', { text: 'QUARTERMASTER CALLS FOR BACKUP!', tone: 'red', big: true });
    this.audio.play('alarm');
  }
  onBossAlert(boss) {
    this.emit('bossAlert', { name: boss.def.name || 'THE QUARTERMASTER', maxHp: boss.maxHp });
    this.audio.play('alarm');
    this.emit('toast', { text: '⚠ THE QUARTERMASTER HAS ENTERED THE AUDIT', tone: 'red', big: true });
  }
  onBossPhase(boss, phase) {
    if (phase === 2) this.emit('toast', { text: 'PHASE 2 — MISSILE AUDIT', tone: 'orange', big: true });
    if (phase === 3) this.emit('toast', { text: 'PHASE 3 — FULL MELTDOWN', tone: 'red', big: true });
  }
  onBossDying(boss) {
    this.bossDefeated = true; this.kills++;
    this.emit('toast', { text: 'THE QUARTERMASTER IS DOWN', tone: 'yellow', big: true });
    this.exitPointerLock();
    // cancel pending strikes and enemy projectiles for a clean finale
    for (const s of this.strikes) { this.scene.remove(s.ring); this.scene.remove(s.inner); }
    this.strikes.length = 0;
    for (const pr of this.projectiles) if (pr.kind === 'enemy' && pr.mesh) this.scene.remove(pr.mesh);
    this.projectiles = this.projectiles.filter((pr) => pr.kind !== 'enemy');
    this.invuln = 6;
    this._bossDeathTimer = 2.6;
    this.emit('bossDown', {});
  }
  _updateBossRelated(dt) {
    if (this._bossDeathTimer > 0) {
      this._bossDeathTimer -= dt;
      if (this._bossDeathTimer <= 0) {
        this.bossDefeatedFinal = true;
        this._maybeUnlockCombat();
      }
    }
  }

  // ------------------------------------------------------------------ enemies killed / unlocks
  onEnemyKilled(enemy, pos) {
    if (!this._deadCounted) this._deadCounted = new Set();
    if (this._deadCounted.has(enemy)) return;
    this._deadCounted.add(enemy);
    if (enemy.kind === 'boss') return;
    this.kills++;
    this.emit('enemyKilled', { kind: enemy.kind, kills: this.kills });
    // drops
    const top = enemy.home ? enemy.home.top : enemy.pos.y;
    const dropPos = new THREE.Vector3(enemy.pos.x, top + 0.5, enemy.pos.z);
    let roll = Math.random();
    if (enemy.kind === 'ram') { this._spawnPickup('medkit', dropPos); if (Math.random() < 0.5) this._spawnPickup('grenade', dropPos.clone().add(new THREE.Vector3(1.2, 0, 0.4))); }
    else if (enemy.kind === 'soldier') { if (roll < 0.3) this._spawnPickup('medkit', dropPos); else if (roll < 0.55) this._spawnPickup('grenade', dropPos); }
    else if (enemy.kind === 'hound') { if (roll < 0.18) this._spawnPickup('medkit', dropPos); }
    else if (enemy.kind === 'octo') { if (roll < 0.25) this._spawnPickup('grenade', dropPos); }
    // combat star after all enemies are down
    const alive = this.enemies.filter((e) => e.alive).length;
    if (alive === 0) this._maybeUnlockCombat();
  }
  _maybeUnlockCombat() {
    if (this.combatStarUnlocked) return;
    const alive = this.enemies.filter((e) => e.alive).length;
    if (alive > 0) return;
    if (this.boss && !this.bossDefeated) return;
    this.combatStarUnlocked = true;
    const star = this.world.stars.find((s) => s.kind === 'combat');
    if (star && !star.collected) this._unlockPostStar(star, 'ALL HOSTILES CLEARED', 'Combat Star Core unlocked');
  }
  _spawnPickup(kind, pos) {
    const mesh = kind === 'medkit' ? createMedkitMesh() : createGrenadePickupMesh();
    mesh.position.copy(pos); this.scene.add(mesh);
    this.pickups.push({ kind, pos: pos.clone(), mesh, t: 0, life: 28, baseY: pos.y, taken: false });
  }
  _updatePickups(dt) {
    const p = this.player;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i]; pk.t += dt; pk.life -= dt;
      pk.mesh.rotation.y += dt * 1.8;
      pk.mesh.position.y = pk.baseY + Math.sin(pk.t * 2.6) * 0.14;
      const d = Math.hypot(p.pos.x - pk.pos.x, p.pos.z - pk.pos.z);
      if (d < 1.5 && Math.abs(p.pos.y + 0.9 - pk.pos.y) < 2.2 && p.alive) {
        if (pk.kind === 'medkit') {
          if (p.hp >= p.maxHp - 1) { pk.mesh.visible = false; pk.taken = true; }
          else { p.hp = Math.min(p.maxHp, p.hp + 32); pk.taken = true; this.emit('toast', { text: '+32 HEALTH', tone: 'green' }); this.audio.play('medkit'); this._healFx(pk.pos); }
        } else {
          const gs = this.weaponState.grenade;
          if (gs.ammo < gs.mag) { gs.ammo++; pk.taken = true; this.emit('toast', { text: '+1 GRENADE', tone: 'green' }); this.audio.play('grenade_pickup'); this._healFx(pk.pos); }
          else { pk.mesh.visible = false; pk.taken = true; }
        }
        if (pk.taken) { this.scene.remove(pk.mesh); this.pickups.splice(i, 1); continue; }
      }
      if (pk.life <= 0 || pk.mesh.position.y < (this.world.theme.water?.y ?? -2) - 0.2) { this.scene.remove(pk.mesh); this.pickups.splice(i, 1); }
    }
  }
  _healFx(pos) {
    this.fx.burst(pos, { count: 12, colors: [0x8bf06a, 0xffffff, 0xffcf3e], speedMin: 1, speedMax: 4, lifeMin: 0.4, lifeMax: 0.8, sizeMin: 0.06, sizeMax: 0.13, gravity: 2, drag: 1.2 });
    this.fx.ring(pos, '#8bf06a', 0.3, 1.8, 0.35, 0.6);
  }

  _updatePickupsAndCollectibles(dt) {
    const p = this.player; if (!p.alive) return;
    const chest = new THREE.Vector3(p.pos.x, p.pos.y + 0.95, p.pos.z);
    // direct and unlocked stars
    for (const s of this.world.stars) {
      if (s.collected) continue;
      if (!s.group.visible) continue;
      if (s.kind === 'direct' || (s.unlocked && s.group.visible)) {
        const d = Math.hypot(chest.x - s.data.x, chest.z - s.data.z);
        if (d < 1.5 && Math.abs(chest.y - s.data.y) < 2.1) this._collectStar(s);
      }
    }
    // dog tags
    for (const t of this.world.tags) {
      if (t.collected) continue;
      const d = Math.hypot(chest.x - t.data.x, chest.z - t.data.z);
      if (d < 1.35 && Math.abs(chest.y - t.data.y) < 2.0) {
        t.collected = true; t.group.visible = false; this.tagsCollected++;
        this.fx.burst(t.data, { count: 10, colors: [0xffd35a, 0xffffff], speedMin: 1.5, speedMax: 4, lifeMin: 0.3, lifeMax: 0.6, sizeMin: 0.05, sizeMax: 0.12, gravity: 2, drag: 1.4 });
        this.fx.ring(t.data, '#ffd35a', 0.2, 1.4, 0.3, 0.55);
        this.audio.play('pickup_tag');
        this.emit('tag', { count: this.tagsCollected, total: this.tagsTotal });
        if (this.tagsCollected >= this.tagsTotal) {
          this.tagStarUnlocked = true;
          const star = this.world.stars.find((s) => s.kind === 'tags');
          if (star && !star.collected) this._unlockPostStar(star, 'ALL DOG TAGS RECOVERED', 'Dog Tag Star Core unlocked');
        } else this.emit('toast', { text: `DOG TAG ${this.tagsCollected}/${this.tagsTotal}`, tone: 'yellow' });
      }
    }
  }
  _unlockPostStar(star, text, sub) {
    if (star.unlocked) return;
    star.unlocked = true; star.active = true; star.group.visible = true; star.beam.visible = true; star.light.visible = true;
    if (star.sign) star.sign.material = star.signMatReady;
    if (star.base) {
      this.fx.ring(new THREE.Vector3(star.base.position.x, star.base.position.y + 0.9, star.base.position.z), '#ffd24a', 0.5, 4.0, 0.6, 0.9);
      this.fx.flash(new THREE.Vector3(star.data.x, star.data.y, star.data.z), '#ffe36a', 4.5, 0.35);
      this.fx.burst(new THREE.Vector3(star.data.x, star.data.y, star.data.z), { count: 20, colors: [0xffd24a, 0xffffff], speedMin: 2, speedMax: 7, lifeMin: 0.4, lifeMax: 0.9, sizeMin: 0.07, sizeMax: 0.16, gravity: 3, drag: 1.2 });
    }
    this.audio.play('medkit');
    this.emit('toast', { text, tone: 'yellow', big: true });
    this.emit('starUnlocked', { kind: star.kind, name: star.data.name });
  }
  _collectStar(star) {
    if (star.collected) return;
    star.collected = true; star.group.visible = false;
    if (star.base) star.base.visible = false;
    const pos = new THREE.Vector3(star.data.x, star.data.y, star.data.z);
    this.fx.starBurst(pos); this.audio.play('star');
    this.collectedStars.add(star.data.id); this.starsThisRun++;
    const count = this.collectedStars.size;
    this.emit('starCollected', { levelId: this.level.id, starId: star.data.id, count, total: this.totalStars, name: star.data.name, kind: star.kind });
    this.emit('toast', { text: `★ ${star.data.name.toUpperCase()} — STAR CORE ${count}/${this.totalStars}`, tone: 'yellow', big: true });
    if (count >= this.totalStars && !this._completeScheduled) {
      this._completeScheduled = true; this.completeTimer = 1.15;
      this.emit('toast', { text: 'ALL STAR CORES RECOVERED', tone: 'yellow', big: true });
    }
  }
  _finishStage() {
    if (this._stageDone) return;
    this._stageDone = true; this.mode = 'complete';
    this.exitPointerLock();
    this.dancing = false; this.fireDown = false;
    this.audio.play('level_complete');
    const result = { levelId: this.level.id, levelName: this.level.name, stars: this.collectedStars.size, total: this.totalStars, time: this.playTime, kills: this.kills, enemies: this.enemiesTotal, deaths: this.deaths, shots: this.shotsFired, difficulty: this.difficulty.id };
    this._completeT = 0;
    this.emit('levelComplete', result);
  }
  _updateComplete(dt) {
    this._completeT = (this._completeT || 0) + dt;
    this.time += dt;
    this.world.update(dt, this.time, this.player.pos);
    this.fx.update(dt);
    // BoxMan celebrates by doing the shuffle, facing the camera
    const p = this.player;
    p.yaw = this.yaw; p.vel.set(0, 0, 0);
    this.rig.update(dt);
    this.danceBlend = Math.min(1, this.danceBlend + dt * 3);
    const beat = this._completeT * 2.2;
    this.rig.visual.position.y = Math.abs(Math.sin(beat * PI)) * 0.08 * this.danceBlend;
    this.rig.visual.rotation.z = Math.sin(beat * PI) * 0.14 * this.danceBlend;
    this.rig.applyDance(this.danceBlend, beat * 0.5);
    // camera slow orbit
    const focus = new THREE.Vector3(p.pos.x, p.pos.y + 1.4, p.pos.z);
    const a = this.yaw + Math.sin(this._completeT * 0.15) * 0.25;
    const desired = new THREE.Vector3(focus.x + Math.sin(a) * 6.4, focus.y + 2.0, focus.z + Math.cos(a) * 6.4);
    this.camera.position.lerp(desired, 1 - Math.exp(-dt * 2.2));
    this.camera.lookAt(focus.x, focus.y, focus.z);
    this.rig.group.position.copy(p.pos); this.rig.group.rotation.y = p.yaw;
    this.rig.weaponMount.visible = false;
  }

  // ------------------------------------------------------------------ player status / damage
  _updatePlayerStatus(dt) {
    const p = this.player;
    if (this.downTimer > 0) {
      this.downTimer -= dt;
      if (this.downTimer <= 0) this._respawn();
      return;
    }
    if (p.hp < p.maxHp && this.time - this.lastDamageAt > 5.5 && p.alive) {
      p.hp = Math.min(p.maxHp, p.hp + 8.5 * dt);
    }
    // regenerate safety rotation
  }
  damagePlayer(amount, sourcePos, kind) {
    const p = this.player;
    if (this.mode !== 'playing' || !p.alive || this.downTimer > 0 || this.invuln > 0) return;
    const dmg = Math.max(1, Math.round(amount * this.difficulty.playerDamage));
    p.hp -= dmg; this.lastDamageAt = this.time; this.invuln = 0.18;
    const chest = new THREE.Vector3(p.pos.x, p.pos.y + 0.9, p.pos.z);
    this.fx.addShake(0.28 + dmg * 0.004);
    this.fx.burst(chest, { count: 7, colors: [0xff3b30, 0xffb199, 0xffffff], speedMin: 2, speedMax: 5, lifeMin: 0.2, lifeMax: 0.4, sizeMin: 0.06, sizeMax: 0.13, gravity: 8, drag: 1.2 });
    this.audio.play('hurt');
    this.emit('playerHurt', { hp: p.hp, maxHp: p.maxHp, amount: dmg, kind });
    if (p.hp <= 0) {
      p.hp = 0; p.alive = false; this.downTimer = 1.45; this.deaths++;
      this.dancing = false; this.fireDown = false; this.reloading = false;
      this.rig.group.visible = false;
      this.fx.explode(chest, { color: 0xff7a2a, big: 0.8, radius: 2.2, shake: 0.65, chunkColor: 0xd9d3c4 });
      this.emit('playerDown', { deaths: this.deaths });
    }
  }
  _respawn() {
    const p = this.player;
    p.alive = true; p.hp = p.maxHp; p.pos.copy(p.checkpoint); p.vel.set(0, 0, 0); p.onGround = false; p.spinT = 0; p.jumpsLeft = 2;
    this.invuln = 2.2; this.rig.group.visible = true; this.rig.weaponMount.visible = true; this.dancing = false; this.reloading = false;
    this.rig.visual.position.set(0, 0, 0); this.rig.visual.rotation.set(0, 0, 0);
    // clear enemy projectiles and strikes around spawn to avoid insta-death
    for (const s of this.strikes) { this.scene.remove(s.ring); this.scene.remove(s.inner); }
    this.strikes.length = 0;
    this.fx.flash(new THREE.Vector3(p.pos.x, p.pos.y + 1, p.pos.z), '#9fe8ff', 4.5, 0.4);
    this.fx.ring(p.pos.clone().setY(p.pos.y + 0.1), '#9fe8ff', 0.4, 3.0, 0.5, 0.7);
    this.audio.play('medkit');
    this.emit('respawn', { hp: p.hp });
    this.emit('toast', { text: 'REDEPLOYED AT LAST CHECKPOINT', tone: 'blue' });
    this.updateCameraSnap = true;
  }

  // =========================================================================
  // RIG / CAMERA
  // =========================================================================
  _updateRig(dt) {
    const p = this.player, rig = this.rig, t = this.time;
    rig.group.position.copy(p.pos);
    rig.group.rotation.y = p.yaw;
    // aim pose blend
    const aimingNow = this.aimDown || this.aimToggle;
    this.aimBlend = clamp(this.aimBlend + ((this.aimHold > 0 || aimingNow) ? dt * 9 : -dt * 7), 0, 1);
    // dance blend
    this.danceBlend = clamp(this.danceBlend + (this.dancing ? dt * 4.5 : -dt * 7), 0, 1);
    rig.update(dt);
    rig.visual.position.set(0, 0, 0); rig.visual.rotation.set(0, 0, 0);
    if (p.spinT > 0) rig.visual.rotation.x = (1 - p.spinT / 0.42) * TAU;
    if (this.dancing && this.danceBlend > 0.01) {
      this.danceTime += dt;
      const beat = this.danceTime * 2.2;
      const b = this.danceBlend;
      rig.visual.position.y = Math.abs(Math.sin(beat * PI)) * 0.085 * b;
      rig.visual.rotation.z = Math.sin(beat * PI) * 0.15 * b;
      rig.visual.rotation.y = Math.sin(beat * PI * 0.5) * 0.65 * b;
      // every ~2.4 seconds, a full show-off spin
      const spin = (this.danceTime % 2.5) / 2.5;
      if (spin > 0.82) rig.visual.rotation.y += ((spin - 0.82) / 0.18) * TAU * b;
      rig.applyDance(b, beat * 0.5);
      if (this.aimBlend > 0.01) rig.applyAim(this.aimBlend * (1 - b));
    } else if (this.aimBlend > 0.01) {
      rig.applyAim(this.aimBlend);
    } else if (this.danceBlend > 0.01) {
      rig.applyDance(this.danceBlend, t * 1.1);
    }
    // animation state selection
    if (p.alive && this.dancing) {
      rig.play('idle', 0.2);
    } else if (p.onGround) {
      if (p.moving > 6.9) rig.play('sprint', 0.12, clamp(p.moving / 9.4, 0.8, 1.15));
      else if (p.moving > 1.0) rig.play('run', 0.12, clamp(p.moving / 7.2, 0.65, 1.1));
      else rig.play('idle', 0.18);
    } else if (p.vel.y > 1.2) {
      rig.play(p.moving > 2.2 ? 'jump_running' : 'jump_idle', 0.1);
    } else {
      rig.play('falling', 0.16);
    }
    // weapon bob / kick
    const kick = this.recoil;
    rig.weaponMount.position.set(-0.27, 0.77 - Math.abs(Math.sin(t * 7)) * 0.015 * (p.moving > 6.9 ? 1 : 0), 0.46 - kick * 0.35);
    rig.weaponMount.visible = p.alive && !this.dancing;
    // cigar smoke
    const tip = rig.getCigarTip(new THREE.Vector3());
    this._cigarSmokeT = (this._cigarSmokeT || 0) + dt;
    if (this._cigarSmokeT > (this.dancing ? 0.16 : 0.34)) {
      this._cigarSmokeT = 0;
      this.fx.smokePuff(tip, 0xd8d2c8, 0.24 + (this.dancing ? 0.06 : 0), new THREE.Vector3(Math.sin(t) * 0.15, 0.65, Math.cos(t) * 0.15));
      if (this.dancing && Math.random() < 0.55) this.fx.burst(tip, { count: 1, colors: [0xffcf3e, 0xffffff, 0xff5a8a, 0x5fe0ff], speedMin: 0.5, speedMax: 1.8, lifeMin: 0.7, lifeMax: 1.2, sizeMin: 0.07, sizeMax: 0.11, gravity: -1.2, drag: 0.8, minUp: 0.6, maxUp: 1.4 });
    }
  }

  _updateCamera(dt) {
    const p = this.player;
    const aiming = this._isAiming();
    const targetFov = aiming ? 49 : 60;
    this.camera.fov = lerp(this.camera.fov, targetFov, 1 - Math.exp(-dt * 8)); this.camera.updateProjectionMatrix();
    // desired distance: a little closer while aiming, plus zoom wheel
    const baseDist = aiming ? Math.min(this.camDist, 5.8) : this.camDist;
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const focus = new THREE.Vector3(p.pos.x, p.pos.y + 1.46, p.pos.z);
    const shoulder = aiming ? 0.72 : 0.56;
    const lookAt = focus.clone().addScaledVector(right, shoulder);
    const dir = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    let dist = baseDist;
    // camera collision against platform boxes
    let camT = 1.0;
    for (const c of this.colliders) {
      const t = rayBox(lookAt, dir, c.x - c.w / 2, c.x + c.w / 2, c.top - c.h, c.top, c.z - c.d / 2, c.z + c.d / 2, dist);
      if (t !== null && t > 0.05 && t < camT) camT = t;
    }
    if (camT < 1.0) dist = Math.max(2.6, camT - 0.35);
    const desired = lookAt.clone().addScaledVector(dir, dist);
    desired.y = Math.max(desired.y, p.pos.y + 0.55);
    if (this.updateCameraSnap) { this.camera.position.copy(desired); this.updateCameraSnap = false; }
    else this.camera.position.lerp(desired, 1 - Math.exp(-dt * 16));
    // shake offset
    const sh = this.fx ? this.fx.shake : 0;
    if (sh > 0) {
      this.camera.position.x += rand(-1, 1) * sh * 0.16;
      this.camera.position.y += rand(-1, 1) * sh * 0.16;
      this.camera.position.z += rand(-1, 1) * sh * 0.12;
    }
    this.camera.lookAt(lookAt);
    if (sh > 0) this.camera.rotation.z += rand(-1, 1) * sh * 0.014;
  }

  // =========================================================================
  // HUD
  // =========================================================================
  _emitHud(force) {
    const p = this.player; if (!p) return;
    const w = WEAPONS[this.currentWeapon]; const st = this.weaponState[this.currentWeapon];
    const aliveEnemies = this.enemies.filter((e) => e.alive).length;
    const boss = this.boss;
    const bossActive = !!(boss && boss.alerted && boss.alive);
    const data = {
      hp: p.hp, maxHp: p.maxHp, stars: this.collectedStars.size, totalStars: this.totalStars,
      tags: this.tagsCollected, totalTags: this.tagsTotal, weapon: this.currentWeapon, weaponName: w ? w.name : '', ammo: st.ammo, mag: st.mag,
      reloading: this.reloading, reloadPct: this.reloading ? 1 - this.reloadT / this.reloadTotal : 1,
      grenades: this.weaponState.grenade.ammo, grenadeMax: this.weaponState.grenade.mag, grenadeRegenPct: this.weaponState.grenade.ammo >= this.weaponState.grenade.mag ? 1 : this.grenadeRegen / this.difficulty.grenadeRegen,
      enemiesLeft: aliveEnemies, enemiesTotal: this.enemiesTotal, tagStarReady: this.tagStarUnlocked, combatStarReady: this.combatStarUnlocked,
      bossActive, bossName: boss ? (boss.def.name || 'THE QUARTERMASTER') : '', bossHp: boss ? Math.max(0, boss.hp) : 0, bossMax: boss ? boss.maxHp : 1, bossPhase: boss ? boss.phase : 0,
      time: this.playTime, dancing: this.dancing, aiming: this._isAiming(), alive: p.alive, levelName: this.level.name, difficulty: this.difficulty.id,
      noLock: !this.locked, reloadText: this.reloading ? 'RELOADING' : ''
    };
    this.emit('hud', data);
  }
  // project a 3D point to CSS pixels for damage numbers
  _emitDamageScreen(pos, text, color) {
    const v = pos.clone().project(this.camera);
    if (v.z > 1 || v.z < -1) return;
    const x = (v.x * 0.5 + 0.5) * window.innerWidth, y = (-v.y * 0.5 + 0.5) * window.innerHeight;
    this.emit('damageFloat', { x, y, text, color });
  }
  showDamage(pos, amount, color = '#fff4dc') {
    this._emitDamageScreen(pos.clone().add(new THREE.Vector3(rand(-0.25, 0.25), 0.25, rand(-0.25, 0.25))), String(amount), color);
  }
  // housing for state used by main.js
  getState() { return { mode: this.mode, paused: this.paused, levelId: this.level?.id || null, difficulty: this.difficulty?.id || null, stars: this.collectedStars ? [...this.collectedStars] : [] }; }

  // Deterministic simulation for automated tests (?test=1). Advances in small fixed steps.
  manualStep(seconds, dt = 1 / 60) {
    let remaining = Math.max(0, seconds);
    let guard = 0;
    while (remaining > 1e-6 && guard++ < 20000) {
      const h = Math.min(dt, remaining);
      remaining -= h;
      this.time += h;
      if (this.mode === 'title') this._updateTitle(h);
      else if (this.mode === 'playing') { if (!this.paused) this._updatePlaying(h); }
      else if (this.mode === 'complete') this._updateComplete(h);
    }
  }
  // One-shot render for screenshot capture in test mode.
  renderOnce() {
    this.renderer.render(this.scene, this.camera);
  }

  disposeLevel() {
    this.exitPointerLock();
    if (this.world) { try { this.world.dispose(); } catch (e) {} }
    this.world = null;
  }
}

// Helpers for the debug/test API so automated checks can drive the game.
export function debugTeleport(game, x, y, z) {
  if (!game.player) return;
  game.player.pos.set(x, y, z); game.player.vel.set(0, 0, 0);
  game.updateCameraSnap = true;
}
