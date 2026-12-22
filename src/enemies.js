// ---------------------------------------------------------------------------
// Enemy roster and AI: Octo-Sentries, Tin Soldiers, Box Hounds, Box Rams and
// THE QUARTERMASTER. Each enemy is a small state machine with perception,
// line-of-sight, squad alerts, telegraphed attacks and movement around its home.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import {
  createOctopusMesh, createSoldierMesh, createHoundMesh, createRamMesh, createBossMesh,
  setHealthBar
} from './models.js';

const PI = Math.PI;
const TAU = PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = THREE.MathUtils.lerp;
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();

export const BASE_HP = { octo: 72, soldier: 100, hound: 58, ram: 185, boss: 620 };

function boxBlocked(ax, ay, az, bx, by, bz, colliders) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  for (const c of colliders) {
    const minX = c.x - c.w / 2, maxX = c.x + c.w / 2;
    const minY = c.top - c.h, maxY = c.top;
    const minZ = c.z - c.d / 2, maxZ = c.z + c.d / 2;
    let tmin = 0, tmax = 1, ok = true;
    for (const [o, d, lo, hi] of [[ax, dx, minX, maxX], [ay, dy, minY, maxY], [az, dz, minZ, maxZ]]) {
      if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { ok = false; break; } continue; }
      let t1 = (lo - o) / d, t2 = (hi - o) / d;
      if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) { ok = false; break; }
    }
    if (ok && tmax > 0.03 && tmin < 0.97) return true;
  }
  return false;
}

// ===========================================================================
class Enemy {
  constructor(game, def, meshData, kind) {
    this.game = game; this.def = def; this.kind = kind;
    // Unalerted enemies only notice the player at close range; gunfire wakes them from further away.
    this.aggroRange = { octo: 11, soldier: 10, hound: 9, ram: 11, boss: 22 }[kind] || 11;
    this.meshData = meshData; this.mesh = meshData.group;
    this.alive = true; this.dead = false;
    this.alerted = false; this.state = 'patrol'; this.stateTime = 0;
    this.yaw = rand(-PI, PI);
    this.pos = new THREE.Vector3(def.x, def.y, def.z);   // feet (or body centre for flying)
    this.vel = new THREE.Vector3();
    this.anchor = new THREE.Vector2(def.x, def.z);
    this.lastKnown = new THREE.Vector3(def.x, def.y, def.z);
    this.home = game.homeFor(def);
    this.hitRadius = meshData.hitRadius; this.hitY = meshData.hitY;
    this.baseHp = BASE_HP[kind] || 80;
    this.maxHp = kind === 'boss' ? this.baseHp * game.difficulty.bossHp : this.baseHp * game.difficulty.enemyHp;
    this.hp = this.maxHp;
    this.fireCd = rand(0.8, 2.0); this.burstLeft = 0; this.burstTimer = 0;
    this.grenadeCd = rand(4, 8); this.retreatCd = 0; this.meleeCd = 0;
    this.stateTimer = 0; this.seenTimer = 0; this.lostTimer = 0;
    this.flash = 0; this._origColors = [];
    this.mesh.traverse((o) => {
      if (o.isMesh && o.material && o.material.color && !this._isGlow(o.material)) {
        this._origColors.push({ mat: o.material, color: o.material.color.clone() });
      }
    });
    this._flashColor = new THREE.Color(0xffb199);
    // detach the health bar so it can always face the camera
    this.bar = meshData.bar || null;
    if (this.bar && kind !== 'boss') {
      if (this.bar.parent) this.bar.parent.remove(this.bar);
      game.scene.add(this.bar); this.bar.visible = false;
    } else if (this.bar) { this.bar.visible = false; this.bar = null; }
    this.barHeight = (meshData.height || 2) + 0.35;
    // put the mesh in the scene
    this.mesh.position.copy(this.pos); this.mesh.rotation.y = this.yaw;
    game.scene.add(this.mesh);
    this.deadFx = 0;
  }
  _isGlow(m) { return (m.emissiveIntensity && m.emissiveIntensity > 0.55) || m.isMeshBasicMaterial; }
  get difficulty() { return this.game.difficulty; }
  get player() { return this.game.player; }
  get fx() { return this.game.fx; }
  get audio() { return this.game.audio; }
  get center() { return _v3.set(this.pos.x, this.pos.y + this.hitY, this.pos.z); }
  get eye() { return _v1.set(this.pos.x, this.pos.y + (this.eyeHeight || this.hitY + 0.3), this.pos.z); }
  playerChest(out = _v2) { return out.set(this.player.pos.x, this.player.pos.y + 0.95, this.player.pos.z); }
  playerVisible(range = 30, fov = 0.15) {
    if (this.game.graceTime > 0) return false;
    const p = this.player; if (!p.alive) return false;
    const dx = p.pos.x - this.pos.x, dy = p.pos.y - this.pos.y, dz = p.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    if (!this.alerted && dist > this.aggroRange) return false;
    if (dist > range || Math.abs(dy) > 14) return false;
    if (!this.alerted && dist > 5) {
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      if ((dx * fx + dz * fz) / (dist || 1) < fov) return false;
    }
    const eye = this.eye.clone(), pc = this.playerChest(new THREE.Vector3());
    return !boxBlocked(eye.x, eye.y, eye.z, pc.x, pc.y, pc.z, this.game.colliders);
  }
  provoke(fromPos = null, propagate = true) {
    if (!this.alive) return;
    if (fromPos) this.lastKnown.set(fromPos.x, fromPos.y, fromPos.z);
    if (!this.alerted) {
      this.alerted = true;
      this.enterAlert();
      if (propagate) {
        for (const o of this.game.enemies) {
          if (o !== this && o.alive && !o.alerted && o.pos.distanceTo(this.player.pos) < 18) {
            // don't chain infinitely: just wake nearby friends once
            const d = Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z);
            if (d < 16 && !o._provokedBySquad) { o._provokedBySquad = true; setTimeout(() => { if (o.alive && !o.alerted) o.provoke(this.player.pos, false); }, 220 + Math.random() * 280); }
          }
        }
      }
    }
  }
  enterAlert() { this.state = 'combat'; this.stateTime = 0; }
  takeDamage(amount, hitPoint, opts = {}) {
    if (!this.alive) return 0;
    const dmg = Math.max(1, Math.round(amount));
    this.hp -= dmg; this.flash = 0.12;
    this.provoke(hitPoint || this.player.pos, true);
    this.fx.burst(hitPoint || (this.center.clone()), { count: 4, colors: [0xffe08a, 0xffffff, 0xff8a5c], speedMin: 1.5, speedMax: 5, lifeMin: 0.12, lifeMax: 0.3, sizeMin: 0.04, sizeMax: 0.09, gravity: 8, drag: 1.5 });
    this.audio.play('hit');
    if (this.bar) setHealthBar(this.bar, this.hp / this.maxHp);
    this.game.showDamage(this.center.clone(), dmg, opts.explosive ? '#ffcf3e' : '#fff4dc');
    if (this.hp <= 0) { this.die(opts); return dmg; }
    return dmg;
  }
  die(opts = {}) {
    if (!this.alive) return;
    this.alive = false; this.dead = true;
    if (this.bar) { this.game.scene.remove(this.bar); this.bar = null; }
    const p = this.center.clone();
    const big = this.kind === 'ram' ? 1.25 : this.kind === 'boss' ? 2.4 : 0.85;
    this.fx.explode(p, { color: this.kind === 'octo' ? 0xc04dff : 0xff7a2a, big, radius: 2.0 + big * 1.6, shake: this.kind === 'boss' ? 1.1 : 0.32 * big, chunkColor: opts.chunkColor || 0x704a2f });
    this.audio.play(this.kind === 'ram' || this.kind === 'boss' ? 'enemy_big' : 'enemy_down');
    this.game.onEnemyKilled(this, p);
  }
  baseUpdate(dt) {
    this.stateTime += dt;
    if (this.flash > 0) {
      this.flash -= dt;
      for (const o of this._origColors) o.mat.color.copy(this._flashColor);
      if (this.flash <= 0) for (const o of this._origColors) o.mat.color.copy(o.color);
    }
    if (this.bar) {
      const p = this.center; this.bar.position.set(this.pos.x, this.pos.y + this.hitY + this.barHeight * 0.7, this.pos.z);
      this.bar.quaternion.copy(this.game.camera.quaternion);
      setHealthBar(this.bar, this.hp / this.maxHp);
    }
    this.mesh.position.copy(this.pos); this.mesh.rotation.y = this.yaw;
  }
  turnToward(targetYaw, dt, rate = 7) {
    let d = ((targetYaw - this.yaw + PI) % TAU + TAU) % TAU - PI;
    this.yaw += d * Math.min(1, rate * dt);
  }
  facePoint(x, z, dt, rate = 7) { this.turnToward(Math.atan2(x - this.pos.x, z - this.pos.z), dt, rate); }
  clampToHome(inset = 0.5, padX = 0, padZ = 0) {
    const h = this.home;
    this.pos.x = clamp(this.pos.x, h.cx - h.w / 2 + inset - padX, h.cx + h.w / 2 - inset + padX);
    this.pos.z = clamp(this.pos.z, h.cz - h.d / 2 + inset - padZ, h.cz + h.d / 2 - inset + padZ);
  }
  moveInDirection(dx, dz, speed, dt, inset = 0.5) {
    const l = Math.hypot(dx, dz) || 1;
    this.pos.x += (dx / l) * speed * dt; this.pos.z += (dz / l) * speed * dt;
    this.clampToHome(inset);
  }
  pickPatrolPoint(radius) {
    const a = Math.random() * TAU, r = Math.random() * radius;
    return { x: this.anchor.x + Math.cos(a) * r, z: this.anchor.y + Math.sin(a) * r };
  }
  patrolMove(dt, speed = 1.4, radius = 4) {
    if (this.stateTime > (this._patrolWait || 0)) {
      this._patrolWait = this.stateTime + rand(1.8, 4.2);
      const q = this.pickPatrolPoint(radius);
      this.patrolTarget = q;
    }
    const t = this.patrolTarget;
    if (t) {
      const dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d > 0.4) { this.pos.x += (dx / d) * speed * dt; this.pos.z += (dz / d) * speed * dt; this.clampToHome(0.6); this.facePoint(t.x, t.z, dt, 4); return true; }
    }
    return false;
  }
}

// ===========================================================================
// OCTO-SENTRY — hovering ink artillery, blinks when hurt, leads its shots.
// ===========================================================================
export class OctoEnemy extends Enemy {
  constructor(game, def) {
    const md = createOctopusMesh(def.theme || game.level.theme);
    super(game, def, md, 'octo');
    this.eyeHeight = 0;
    this.hoverY = this.home.top + 2.15;
    this.pos.y = this.hoverY;
    this.radius = def.radius || 4;
    this.orbitDir = Math.random() > 0.5 ? 1 : -1;
    this.mesh.scale.setScalar(0.9); this.hitRadius = 1.06;
    this.orbitTimer = rand(2, 4.5);
    this.blinkCd = rand(3, 6);
    this.dashT = 0;
    this.hitRadius = 1.15; this.hitY = -0.05;
    this.heading = 0;
    this.baseHp = 72;
    this.maxHp = this.baseHp * game.difficulty.enemyHp; this.hp = this.maxHp;
  }
  enterAlert() {
    this.state = 'combat'; this.stateTime = 0;
    this.alerted = true;
    this.orbitDir = Math.random() > 0.5 ? 1 : -1;
    this.audio.play('ink', { volume: 0.7 });
    this.fx.burst(this.center, { count: 8, color: 0xff4fb4, speedMin: 2, speedMax: 5, lifeMin: 0.3, lifeMax: 0.6, sizeMin: 0.08, sizeMax: 0.16, gravity: 2 });
  }
  update(dt) {
    if (!this.alive) return;
    const p = this.player; if (!p.alive) { this.baseUpdate(dt); this.animate(dt); return; }
    this._ai(dt);
    this.pos.y = this.hoverY + Math.sin(this.game.time * 2.0 + this.anchor.x) * 0.22 + (this.dashT > 0 ? -0.2 : 0);
    this.animate(dt);
    this.baseUpdate(dt);
  }
  _ai(dt) {
    const p = this.player;
    const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    const sees = this.playerVisible(34);
    this.fireCd -= dt; this.orbitTimer -= dt; this.blinkCd -= dt;
    this._provokedBySquad = false;

    if (!this.alerted) {
      // lazy hover around the anchor
      const a = this.game.time * 0.45 + this.anchor.x;
      const tx = this.anchor.x + Math.cos(a) * 1.4, tz = this.anchor.y + Math.sin(a * 1.3) * 1.1;
      this.pos.x = lerp(this.pos.x, tx, Math.min(1, dt * 1.2));
      this.pos.z = lerp(this.pos.z, tz, Math.min(1, dt * 1.2));
      this.yaw = Math.sin(this.game.time * 0.7 + this.anchor.y) * 0.8 + (this.def.rot || 0);
      if (sees || (dist < 5.5 && this.game.graceTime <= 0)) this.provoke(p.pos, true);
      return;
    }
    if (!sees) { this.lostTimer += dt; } else { this.lostTimer = 0; this.lastKnown.copy(p.pos); }
    if (this.lostTimer > 9 || dist > 42) {
      // disengage / drift home
      this.alerted = false; this.state = 'patrol'; this.lostTimer = 0;
      this.pos.x = lerp(this.pos.x, this.anchor.x, dt * 0.7); this.pos.z = lerp(this.pos.z, this.anchor.y, dt * 0.7);
      return;
    }
    this.facePoint(p.pos.x, p.pos.z, dt, 5);
    const speed = 3.1 * this.difficulty.enemySpeed;

    if (this.orbitTimer <= 0) { this.orbitDir *= -1; this.orbitTimer = rand(2.0, 4.0); }
    // radial control: keep a 7–10 m firing envelope
    let mx = 0, mz = 0;
    const inv = 1 / (dist || 1);
    if (dist > 11) { mx += dx * inv; mz += dz * inv; }
    else if (dist < 6.5) { mx -= dx * inv * 1.2; mz -= dz * inv * 1.2; }
    // tangential strafe around the player
    mx += -dz * inv * this.orbitDir * 0.8; mz += dx * inv * this.orbitDir * 0.8;
    const ml = Math.hypot(mx, mz) || 1;
    this.pos.x += (mx / ml) * speed * dt; this.pos.z += (mz / ml) * speed * dt;
    // leash: stay near the anchor's platform, even if the player runs away
    const lx = this.pos.x - this.anchor.x, lz = this.pos.z - this.anchor.y;
    const leash = this.radius + 3;
    const ld = Math.hypot(lx, lz);
    if (ld > leash) { this.pos.x = this.anchor.x + (lx / ld) * leash; this.pos.z = this.anchor.y + (lz / ld) * leash; }
    this.clampToHome(0.5, 2.4, 2.4);

    // blink-away when pressured
    if (this.blinkCd <= 0 && this.hp < this.maxHp * 0.62 && dist < 9) {
      this.blinkCd = this.difficulty.id === 'legend' ? 3.2 : 5.0;
      const ang = Math.atan2(this.pos.z - p.pos.z, this.pos.x - p.pos.x) + rand(-1.1, 1.1);
      const nx = this.anchor.x + Math.cos(ang) * (this.radius + 1.5), nz = this.anchor.y + Math.sin(ang) * (this.radius + 1.5);
      this.fx.smokePuff(this.center, 0x8a4bd8, 1.6, new THREE.Vector3(0, 0.6, 0));
      this.fx.burst(this.center, { count: 16, color: 0xc04dff, speedMin: 3, speedMax: 8, lifeMin: 0.3, lifeMax: 0.6, sizeMin: 0.09, sizeMax: 0.2, gravity: 1 });
      this.pos.x = lerp(this.pos.x, nx, 1); this.pos.z = lerp(this.pos.z, nz, 1);
      this.fx.smokePuff(this.center, 0xc04dff, 1.9, new THREE.Vector3(0, 0.6, 0));
      this.fx.flash(this.center, '#d58aff', 3.2, 0.25);
      this.audio.play('ink');
    }

    // burst fire with lead
    if (this.burstLeft > 0) {
      this.burstTimer -= dt;
      if (this.burstTimer <= 0) {
        this.burstLeft--; this.burstTimer = 0.16 / this.difficulty.enemyFireRate;
        const from = this.center.clone(); from.y -= 0.15;
        const pc = this.playerChest(new THREE.Vector3());
        const speedP = 15.5, t = dist / speedP;
        const lead = this.difficulty.id === 'recruit' ? 0.2 : this.difficulty.id === 'legend' ? 0.9 : 0.55;
        pc.x += p.vel.x * t * lead; pc.z += p.vel.z * t * lead;
        const dir = pc.sub(from).normalize();
        dir.x += rand(-1, 1) * 0.045; dir.y += rand(-0.5, 0.5) * 0.035; dir.z += rand(-1, 1) * 0.045;
        this.game.enemyShoot({ from, dir, speed: speedP, damage: 9 * this.difficulty.enemyDamage, color: 0xd05bff, radius: 0.3, owner: this, type: 'ink', trail: 0.16, gravity: 0 });
        this.audio.play('enemy_shot', { volume: 0.8 });
        this.fx.flash(from, '#e0a0ff', 1.0, 0.06);
        this.meshData.pupil.scale.set(1.3, 1.3, 0.5);
      }
    } else if (this.fireCd <= 0 && sees && dist < 24) {
      this.fireCd = (2.1 + Math.random() * 0.8) / this.difficulty.enemyFireRate;
      this.burstLeft = this.difficulty.id === 'legend' ? 4 : 3; this.burstTimer = 0;
    }
  }
  animate(dt) {
    const t = this.game.time;
    const md = this.meshData;
    md.body.rotation.z = Math.sin(t * 1.7 + this.anchor.x) * 0.06;
    md.crest.position.y = 0.58 + Math.sin(t * 2.6 + this.anchor.y) * 0.04;
    for (const tt of md.tentacles) {
      const w = Math.sin(t * 3.3 + tt.phase) * 0.38;
      tt.segs[0].rotation.x = w * 0.5; tt.segs[0].rotation.z = Math.cos(t * 2.9 + tt.phase) * 0.35;
      tt.segs[1].rotation.x = Math.sin(t * 3.6 + tt.phase + 1) * 0.45; tt.segs[1].rotation.z = Math.cos(t * 3.1 + tt.phase + 1) * 0.3;
      tt.segs[2].rotation.x = Math.sin(t * 4.0 + tt.phase + 2) * 0.5; tt.segs[2].rotation.z = Math.cos(t * 3.4 + tt.phase + 2) * 0.25;
    }
    // pupil tracks the player if close, otherwise idles
    if (this.player && this.alerted) {
      const dx = this.player.pos.x - this.pos.x, dz = this.player.pos.z - this.pos.z;
      const ang = Math.atan2(dx, dz) - this.yaw;
      md.pupil.position.x = clamp(Math.sin(ang) * 0.12, -0.12, 0.12); md.pupil.position.y = 0.08 + clamp((this.player.pos.y + 1 - this.pos.y) * 0.05, -0.08, 0.08);
    } else {
      md.pupil.position.x *= 0.92; md.pupil.position.y = lerp(md.pupil.position.y, 0.08, dt * 4);
    }
    md.pupil.scale.x = lerp(md.pupil.scale.x, 1, dt * 10); md.pupil.scale.y = lerp(md.pupil.scale.y, 1.15, dt * 10);
    const hp = this.hp / this.maxHp;
    md.eye.material.emissiveIntensity = 0.6 + (1 - hp) * 1.2 + (this.alerted ? 0.3 : 0);
  }
  die(opts = {}) {
    if (!this.alive) return;
    const p = this.center.clone();
    this.fx.smokePuff(p, 0xc04dff, 2.4, new THREE.Vector3(0, 1, 0));
    super.die(opts);
  }
}

// ===========================================================================
// TIN SOLDIER — patrols, unmasks, throws grenades, fires bursts, retreats hurt.
// ===========================================================================
export class SoldierEnemy extends Enemy {
  constructor(game, def) {
    const md = createSoldierMesh(def.theme || game.level.theme);
    super(game, def, md, 'soldier');
    this.eyeHeight = 1.65;
    this.hitRadius = 0.92; this.hitY = 1.25;
    this.maskOn = true;
    this.burstCount = 0;
    this.strafeDir = Math.random() > 0.5 ? 1 : -1;
    this.strafeTimer = rand(1.5, 3.2);
    this.coverCd = 0; this.isRetreating = false; this.retreatTimer = 0;
    this.walkPhase = Math.random() * 10;
    this.moveSpeed = 0;
    this.burstDmgDone = false;
  }
  enterAlert() {
    this.state = 'combat'; this.stateTime = 0; this.alerted = true;
    if (this.maskOn) {
      this.maskOn = false;
      this.meshData.mask.visible = false; this.meshData.robotFace.visible = true; this.meshData.antenna.visible = true;
      this.meshData.gun.visible = true;
      this.meshData.head.scale.set(1.18, 1.18, 1.18);
      this.fx.burst(this.eye, { count: 10, colors: [0xff5533, 0xffcf3e], speedMin: 2, speedMax: 6, lifeMin: 0.2, lifeMax: 0.45, sizeMin: 0.05, sizeMax: 0.12, gravity: 3 });
      this.fx.flash(this.eye, '#ff6a4a', 1.6, 0.14);
      this.audio.play('enemy_big', { volume: 0.55 });
    }
  }
  update(dt) {
    if (!this.alive) return;
    const p = this.player; if (!p.alive) { this.meshData.head.scale.setScalar(1); this.baseUpdate(dt); return; }
    this._ai(dt);
    this.animate(dt);
    this.baseUpdate(dt);
  }
  _ai(dt) {
    const p = this.player;
    const md = this.meshData;
    md.head.scale.setScalar(lerp(md.head.scale.x, 1, dt * 6));
    const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    const inv = 1 / (dist || 1);
    const sees = this.playerVisible(30, 0.1);
    this.fireCd -= dt; this.grenadeCd -= dt; this.coverCd -= dt; this.meleeCd -= dt; this.strafeTimer -= dt;
    this._provokedBySquad = false;
    this.moveSpeed = 0;

    if (!this.alerted) {
      // patrol
      if (this.patrolMove(dt, 1.5, Math.min(this.def.radius || 4, 5))) this.moveSpeed = 1.5;
      if (sees && dist < 22) this.provoke(p.pos, true);
      else if (dist < 4.2 && sees) this.provoke(p.pos, true);
      return;
    }
    this.facePoint(p.pos.x, p.pos.z, dt, 8);
    if (!sees) { this.lostTimer += dt; } else { this.lostTimer = 0; this.lastKnown.copy(p.pos); }
    if (this.lostTimer > 7 || dist > 36) {
      // investigate the last known position, then give up
      this.state = 'investigate';
      if (this.stateTime > 5) { this.alerted = false; this.state = 'patrol'; this.lostTimer = 0; this.lostTimer = 0; this.maskOn = false; return; }
      const lx = this.lastKnown.x - this.pos.x, lz = this.lastKnown.z - this.pos.z, ld = Math.hypot(lx, lz);
      if (ld > 1) { this.moveInDirection(lx, lz, 2.4 * this.difficulty.enemySpeed, dt); this.moveSpeed = 2.4; }
      return;
    }
    this.state = 'combat';
    const speed = 2.9 * this.difficulty.enemySpeed;

    // Low-health retreat: break contact, find space, then re-engage.
    if (this.isRetreating) {
      this.retreatTimer -= dt;
      const rx = -dx * inv, rz = -dz * inv;
      this.moveInDirection(rx - dz * inv * this.strafeDir * 0.6, rz + dx * inv * this.strafeDir * 0.6, 4.2 * this.difficulty.enemySpeed, dt);
      this.moveSpeed = 4.2;
      if (this.retreatTimer <= 0) { this.isRetreating = false; this.coverCd = 8; }
    } else {
      if (this.hp < this.maxHp * 0.36 && this.coverCd <= 0 && this.burstLeft === 0) {
        this.isRetreating = true; this.retreatTimer = this.difficulty.id === 'legend' ? 1.2 : 1.8;
        this.audio.play('enemy_shot', { volume: 0.5 });
        return;
      }
      // spacing + strafing like a skirmisher
      let mx = 0, mz = 0;
      if (dist > 13) { mx += dx * inv; mz += dz * inv; }
      else if (dist < 6) { mx -= dx * inv * 1.15; mz -= dz * inv * 1.15; }
      if (this.strafeTimer <= 0) { this.strafeDir *= -1; this.strafeTimer = rand(1.6, 3.6); }
      mx += -dz * inv * this.strafeDir * (sees ? 0.75 : 0.3); mz += dx * inv * this.strafeDir * (sees ? 0.75 : 0.3);
      const ml = Math.hypot(mx, mz) || 1;
      this.moveInDirection(mx / ml, mz / ml, speed, dt);
      this.moveSpeed = speed;
    }

    // melee shove if the player hugs him
    if (dist < 1.9 && this.meleeCd <= 0) {
      this.meleeCd = 1.4;
      this.game.damagePlayer(12 * this.difficulty.enemyDamage, this.pos, 'melee');
      this.fx.burst(this.playerChest(new THREE.Vector3()), { count: 6, colors: [0xffffff, 0xff6a4a], speedMin: 1, speedMax: 4, lifeMin: 0.15, lifeMax: 0.3, sizeMin: 0.05, sizeMax: 0.1, gravity: 2 });
      this.audio.play('thud');
    }

    // burst fire
    if (this.burstLeft > 0) {
      this.burstTimer -= dt;
      if (this.burstTimer <= 0) {
        this.burstLeft--; this.burstTimer = 0.115 / this.difficulty.enemyFireRate;
        const from = this.eye.clone(); from.y = this.pos.y + 1.45; from.z += Math.cos(this.yaw) * 0.4; from.x += Math.sin(this.yaw) * 0.4;
        const pc = this.playerChest(new THREE.Vector3());
        const t = dist / 26; const lead = this.difficulty.id === 'recruit' ? 0.25 : this.difficulty.id === 'legend' ? 0.85 : 0.5;
        pc.x += p.vel.x * t * lead; pc.z += p.vel.z * t * lead;
        const dir = pc.sub(from).normalize();
        dir.x += rand(-1, 1) * 0.03; dir.y += rand(-0.5, 0.5) * 0.022; dir.z += rand(-1, 1) * 0.03;
        this.game.enemyShoot({ from, dir, speed: 26, damage: 9 * this.difficulty.enemyDamage, color: 0xffb347, radius: 0.18, owner: this, type: 'bullet', trail: 0.1, gravity: 0 });
        this.audio.play('enemy_shot', { volume: 0.7 });
        this.fx.muzzle(from, '#ffd27a');
        this.meshData.gun.position.z = 0.36; // recoil
      }
    } else if (this.fireCd <= 0 && sees && dist < 26) {
      this.fireCd = (2.15 + Math.random() * 0.7) / this.difficulty.enemyFireRate;
      this.burstLeft = this.difficulty.id === 'legend' ? 4 : 3; this.burstTimer = 0.05;
    }

    // frag grenade every so often, with a visible bounce and fuse
    if (this.grenadeCd <= 0 && sees && dist > 5 && dist < 17 && !this.isRetreating) {
      this.grenadeCd = (7.0 + Math.random() * 3.0) / this.difficulty.enemyFireRate;
      const from = new THREE.Vector3(this.pos.x + Math.sin(this.yaw) * 0.35, this.pos.y + 1.9, this.pos.z + Math.cos(this.yaw) * 0.35);
      const target = new THREE.Vector3(p.pos.x + p.vel.x * 0.55 / 7, p.pos.y + 0.3, p.pos.z + p.vel.z * 0.55 / 7);
      const t = 1.55; const g = 19;
      const vel = new THREE.Vector3((target.x - from.x) / t, (target.y - from.y + 0.5 * g * t * t) / t, (target.z - from.z) / t);
      this.game.enemyGrenade({ pos: from, vel, fuse: t, radius: 3.8, damage: 24 * this.difficulty.enemyDamage, owner: this, gravity: g });
      this.audio.play('throw', { volume: 0.7 });
    }
  }
  animate(dt) {
    const md = this.meshData;
    const speed = this.moveSpeed;
    this.walkPhase += dt * (speed > 0.2 ? 9 + speed * 0.6 : 2.2);
    const swing = speed > 0.2 ? Math.sin(this.walkPhase) * 0.62 : Math.sin(this.walkPhase) * 0.06;
    md.legR.rotation.x = swing; md.legL.rotation.x = -swing;
    if (this.alerted) {
      md.armR.rotation.x = lerp(md.armR.rotation.x, -1.25 + Math.sin(this.walkPhase) * 0.06, Math.min(1, dt * 9));
      md.armL.rotation.x = lerp(md.armL.rotation.x, -1.35 + Math.sin(this.walkPhase + 0.5) * 0.06, Math.min(1, dt * 9));
      md.armR.rotation.z = lerp(md.armR.rotation.z, 0.28, dt * 9); md.armL.rotation.z = lerp(md.armL.rotation.z, -0.24, dt * 9);
    } else {
      md.armR.rotation.x = lerp(md.armR.rotation.x, -swing * 0.7, Math.min(1, dt * 7));
      md.armL.rotation.x = lerp(md.armL.rotation.x, swing * 0.7, Math.min(1, dt * 7));
      md.armR.rotation.z = lerp(md.armR.rotation.z, 0.04, dt * 7); md.armL.rotation.z = lerp(md.armL.rotation.z, -0.04, dt * 7);
    }
    md.gun.position.z = lerp(md.gun.position.z, 0.4, Math.min(1, dt * 14));
    md.torso.rotation.z = Math.sin(this.walkPhase * 0.5) * 0.02;
    md.head.rotation.x = this.alerted ? Math.sin(this.game.time * 1.5) * 0.03 : 0;
  }
}

// ===========================================================================
// BOX HOUND — pack flanker. Circles, telegraphs, then leaps at the player.
// ===========================================================================
export class HoundEnemy extends Enemy {
  constructor(game, def) {
    const md = createHoundMesh(def.theme || game.level.theme);
    super(game, def, md, 'hound');
    this.eyeHeight = 1.0;
    this.hitRadius = 0.92; this.hitY = 0.95;
    this.pack = def.pack || 0;
    this.lungeCd = rand(1.0, 2.2); this.lungeT = 0; this.leapT = 0; this.hitDone = false;
    this.circleDir = this.pack % 2 === 0 ? 1 : -1;
    this.walkPhase = Math.random() * 10; this.speedNow = 0; this.jump = 0;
    this.orbitTimer = rand(1.5, 3.2);
    this.alerted = false;
  }
  enterAlert() { this.state = 'chase'; this.stateTime = 0; this.alerted = true; this.audio.play('enemy_shot', { volume: 0.5 }); }
  update(dt) {
    if (!this.alive) return;
    const p = this.player; if (!p.alive) { this.baseUpdate(dt); return; }
    this._ai(dt); this.animate(dt); this.baseUpdate(dt);
  }
  _ai(dt) {
    const p = this.player;
    const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz); const inv = 1 / (dist || 1);
    const sees = this.playerVisible(24, 0.0);
    this.lungeCd -= dt; this.orbitTimer -= dt; this.fireCd -= dt;
    this._provokedBySquad = false;
    this.speedNow = 0;
    if (!this.alerted) {
      if (this.patrolMove(dt, 1.9, Math.min(this.def.radius || 3.5, 5))) this.speedNow = 1.9;
      if (sees && (dist < 19 || dist < 6)) this.provoke(p.pos, true);
      return;
    }
    this.facePoint(p.pos.x, p.pos.z, dt, 8);
    if (!sees && dist > 20) { this.lostTimer += dt; } else this.lostTimer = 0;
    if (this.lostTimer > 6 || dist > 34) {
      this.alerted = false; this.state = 'patrol'; this.lostTimer = 0; return;
    }
    const speed = 4.3 * this.difficulty.enemySpeed;

    if (this.state === 'windup') {
      // crouch & telegraph before the leap
      if (this.stateTime > (this.difficulty.id === 'legend' ? 0.36 : 0.48)) {
        this.state = 'leap'; this.stateTime = 0; this.leapT = 0; this.hitDone = false;
        this.leapDirX = dx * inv; this.leapDirZ = dz * inv;
        this.leapFrom = this.pos.clone();
        this.leapTo = new THREE.Vector3(clamp(p.pos.x, this.anchor.x - 10, this.anchor.x + 10), this.home.top, clamp(p.pos.z, this.anchor.y - 10, this.anchor.y + 10));
        this.jumpPeak = 2.2 + Math.min(2.0, dist * 0.15);
        this.audio.play('jump', { volume: 0.65 });
        this.fx.smokePuff(new THREE.Vector3(this.pos.x, this.pos.y + 0.1, this.pos.z), 0x8a7a6a, 0.8, new THREE.Vector3(0, 0.3, 0));
      }
      return;
    }
    if (this.state === 'leap') {
      this.leapT += dt;
      const dur = 0.42;
      const k = Math.min(1, this.leapT / dur);
      this.pos.x = lerp(this.leapFrom.x, this.leapTo.x, k); this.pos.z = lerp(this.leapFrom.z, this.leapTo.z, k);
      this.clampToHome(0.5);
      this.jump = Math.sin(k * PI) * this.jumpPeak;
      if (!this.hitDone && p.alive) {
        const pd = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
        if (pd < 1.65 && Math.abs(p.pos.y - this.home.top) < 2.6) {
          this.hitDone = true;
          this.game.damagePlayer(14 * this.difficulty.enemyDamage, this.pos, 'melee');
          this.audio.play('thud');
          this.fx.burst(this.playerChest(new THREE.Vector3()), { count: 8, colors: [0xff8a5c, 0xffffff], speedMin: 1.5, speedMax: 5, lifeMin: 0.2, lifeMax: 0.4, sizeMin: 0.05, sizeMax: 0.12, gravity: 6 });
        }
      }
      if (k >= 1) { this.state = 'chase'; this.stateTime = 0; this.jump = 0; this.lungeCd = rand(1.3, 2.2) / (this.difficulty.enemyFireRate * 0.85); }
      return;
    }

    // chase / circle at mid range; lunge when the timing is right
    if (dist < 1.7 && this.fireCd <= 0) {
      this.fireCd = 1.1;
      this.game.damagePlayer(11 * this.difficulty.enemyDamage, this.pos, 'melee'); this.audio.play('thud');
      this.fx.burst(this.playerChest(new THREE.Vector3()), { count: 5, colors: [0xffffff, 0xff6a4a], speedMin: 1, speedMax: 4, lifeMin: 0.15, lifeMax: 0.3, sizeMin: 0.05, sizeMax: 0.1, gravity: 2 });
      return;
    }
    if (this.lungeCd <= 0 && dist > 2.2 && dist < 7.2 && Math.abs(p.pos.y - this.home.top) < 2.4) {
      this.state = 'windup'; this.stateTime = 0;
      this.audio.play('enemy_shot', { volume: 0.35 });
      return;
    }
    if (this.orbitTimer <= 0) { this.circleDir *= -1; this.orbitTimer = rand(1.4, 2.8); }
    let mx = 0, mz = 0;
    if (dist > 6.0) { mx += dx * inv; mz += dz * inv; }
    else if (dist < 3.6) { mx -= dx * inv; mz -= dz * inv; }
    // circle opposite to the rest of the pack
    const flank = this.circleDir * (this.pack === 0 ? 1 : -1);
    mx += -dz * inv * flank * 0.9; mz += dx * inv * flank * 0.9;
    const ml = Math.hypot(mx, mz) || 1;
    this.moveInDirection(mx / ml, mz / ml, speed, dt, 0.6);
    this.speedNow = speed;
  }
  animate(dt) {
    const md = this.meshData;
    const running = this.speedNow > 0.2 || this.state === 'leap' || this.state === 'windup';
    this.walkPhase += dt * (running ? 17 : 2.4);
    const swing = running ? Math.sin(this.walkPhase) * 0.75 : Math.sin(this.walkPhase) * 0.08;
    md.legs.forEach((l, i) => { l.pivot.rotation.x = (i === 0 || i === 3) ? swing : -swing; });
    const wind = this.state === 'windup';
    const leap = this.state === 'leap';
    md.body.rotation.x = lerp(md.body.rotation.x, leap ? 0.25 : wind ? 0.2 : 0, Math.min(1, dt * 10));
    md.body.position.y = lerp(md.body.position.y, 0.92 + (wind ? -0.18 : 0) + (running ? Math.abs(Math.sin(this.walkPhase)) * 0.05 : 0), Math.min(1, dt * 10));
    md.jaw.rotation.x = lerp(md.jaw.rotation.x, wind || leap ? 0.5 : 0.05, Math.min(1, dt * 10));
    md.head.rotation.x = lerp(md.head.rotation.x, wind ? 0.25 : 0, Math.min(1, dt * 8));
    md.tail.rotation.z = Math.sin(this.game.time * 5 + this.pack) * 0.35;
    this.mesh.position.y = this.pos.y + this.jump;
    // eyes flare during the windup
    const glow = wind ? 2.8 : 1.6;
    md.tailTip.material.emissiveIntensity = glow;
  }
}

// ===========================================================================
// BOX RAM — armored charger. Telegraphs, charges, stuns itself on walls.
// ===========================================================================
export class RamEnemy extends Enemy {
  constructor(game, def) {
    const md = createRamMesh(def.theme || game.level.theme);
    super(game, def, md, 'ram');
    this.eyeHeight = 1.65; this.hitRadius = 1.35; this.hitY = 1.25;
    this.chargeCd = rand(1.5, 3.0); this.chargeDir = new THREE.Vector2(0, 1);
    this.chargeT = 0; this.hitDone = false; this.speedNow = 0; this.walkPhase = Math.random() * 10;
    this.stunShake = 0;
  }
  enterAlert() { this.state = 'combat'; this.stateTime = 0; this.alerted = true; this.audio.play('enemy_big', { volume: 0.7 }); }
  update(dt) {
    if (!this.alive) return;
    const p = this.player; if (!p.alive) { this.baseUpdate(dt); return; }
    this._ai(dt); this.animate(dt); this.baseUpdate(dt);
  }
  _ai(dt) {
    const p = this.player;
    const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz); const inv = 1 / (dist || 1);
    const sees = this.playerVisible(28, -0.05);
    this.chargeCd -= dt; this._provokedBySquad = false;
    this.speedNow = 0;
    if (!this.alerted) {
      if (this.patrolMove(dt, 1.15, Math.min(this.def.radius || 5, 7))) this.speedNow = 1.15;
      if (sees && (dist < 20 || dist < 6)) this.provoke(p.pos, true);
      return;
    }
    this.facePoint(p.pos.x, p.pos.z, dt, this.state === 'charge' ? 0.6 : 4.5);
    if (!sees && dist > 24) this.lostTimer += dt; else this.lostTimer = 0;
    if (this.lostTimer > 7 || dist > 40) { this.alerted = false; this.state = 'patrol'; this.lostTimer = 0; return; }

    if (this.state === 'telegraph') {
      // paw the ground, lower the horn; direction locks near the end
      this.chargeDir.set(dx * inv, dz * inv);
      if (this.stateTime > (this.difficulty.id === 'legend' ? 0.62 : 0.82)) {
        this.state = 'charge'; this.stateTime = 0; this.chargeT = this.difficulty.id === 'legend' ? 1.05 : 0.95; this.hitDone = false;
        this.audio.play('enemy_big', { volume: 0.55 });
        this.fx.smokePuff(new THREE.Vector3(this.pos.x, this.pos.y + 0.2, this.pos.z), 0x8a7462, 1.3, new THREE.Vector3(0, 0.5, 0));
      }
      return;
    }
    if (this.state === 'charge') {
      this.chargeT -= dt;
      const speed = 16.5 * (this.difficulty.id === 'legend' ? 1.16 : 1);
      const beforeX = this.pos.x, beforeZ = this.pos.z;
      this.pos.x += this.chargeDir.x * speed * dt; this.pos.z += this.chargeDir.y * speed * dt;
      this.clampToHome(1.4);
      const moved = Math.hypot(this.pos.x - beforeX, this.pos.z - beforeZ);
      this.speedNow = speed;
      if (!this.hitDone && dist < 2.35 && Math.abs(p.pos.y - this.home.top) < 2.4) {
        this.hitDone = true;
        this.game.damagePlayer(26 * this.difficulty.enemyDamage, this.pos, 'charge');
        this.fx.burst(this.playerChest(new THREE.Vector3()), { count: 14, colors: [0xffcf3e, 0xffffff, 0xff6a2a], speedMin: 3, speedMax: 8, lifeMin: 0.2, lifeMax: 0.45, sizeMin: 0.06, sizeMax: 0.14, gravity: 5 });
        this.audio.play('thud');
      }
      if (moved < speed * dt * 0.35) {
        // hit a wall / platform edge: stunned!
        this.state = 'stunned'; this.stateTime = 0; this.chargeCd = 3.2;
        this.stunShake = 1.0;
        const c = new THREE.Vector3(this.pos.x + this.chargeDir.x * 1.4, this.pos.y + 1.3, this.pos.z + this.chargeDir.y * 1.4);
        this.fx.impact(c, 0xffcf3e, 14); this.fx.ring(new THREE.Vector3(this.pos.x, this.pos.y + 0.1, this.pos.z), 0xffcf3e, 0.6, 3.2, 0.4, 0.8);
        this.fx.addShake(0.3); this.audio.play('enemy_big', { volume: 0.8 });
      } else if (this.chargeT <= 0) {
        this.state = 'recover'; this.stateTime = 0; this.chargeCd = 1.6 / this.difficulty.enemyFireRate;
      }
      return;
    }
    if (this.state === 'stunned') {
      if (this.stateTime > (this.difficulty.id === 'legend' ? 0.9 : 1.5)) { this.state = 'recover'; this.stateTime = 0; this.chargeCd = 1.4 / this.difficulty.enemyFireRate; }
      return;
    }
    if (this.state === 'recover') {
      // back away a little then line up the next charge
      if (this.stateTime > 0.7) this.state = 'combat';
      this.moveInDirection(-dx * inv, -dz * inv, 1.8, dt, 1.2); this.speedNow = 1.8;
      return;
    }
    // combat: stalk toward the player, charge at mid range
    if (dist > 6.5) { this.moveInDirection(dx * inv, dz * inv, 1.9 * this.difficulty.enemySpeed, dt, 1.4); this.speedNow = 1.9; }
    else if (dist < 3.0) { this.moveInDirection(-dx * inv, -dz * inv, 1.4, dt, 1.4); this.speedNow = 1.4; }
    if (this.chargeCd <= 0 && dist > 3.0 && dist < 16 && sees) {
      this.state = 'telegraph'; this.stateTime = 0; this.chargeDir.set(dx * inv, dz * inv);
    }
  }
  animate(dt) {
    const md = this.meshData;
    const t = this.game.time;
    const running = this.speedNow > 0.2;
    this.walkPhase += dt * (this.state === 'charge' ? 20 : running ? 9 : 2.2);
    const swing = running ? Math.sin(this.walkPhase) * (this.state === 'charge' ? 0.85 : 0.45) : Math.sin(this.walkPhase) * 0.06;
    md.legs.forEach((l, i) => { l.pivot.rotation.x = (i === 0 || i === 3) ? swing : -swing; });
    const tele = this.state === 'telegraph', charge = this.state === 'charge', stunned = this.state === 'stunned';
    md.body.rotation.x = lerp(md.body.rotation.x, charge ? 0.14 : tele ? 0.1 : 0, Math.min(1, dt * 9));
    md.head.rotation.x = lerp(md.head.rotation.x, tele ? 0.36 : charge ? 0.12 : 0, Math.min(1, dt * 9));
    md.head.position.z = lerp(md.head.position.z, tele ? 0.65 : 0.8, Math.min(1, dt * 8));
    md.body.position.y = 1.35 + Math.sin(this.walkPhase * 2) * (running ? 0.035 : 0.01) + (tele ? Math.sin(t * 30) * 0.025 : 0);
    md.tail.rotation.z = Math.sin(t * 4.5) * 0.3;
    if (tele) {
      // pawing dust and glowing vents
      if (Math.random() < dt * 18) this.fx.smokePuff(new THREE.Vector3(this.pos.x - this.chargeDir.x * 1.2, this.pos.y + 0.15, this.pos.z - this.chargeDir.y * 1.2), 0xa8907a, 0.65, new THREE.Vector3(-this.chargeDir.x * 0.6, 0.5, -this.chargeDir.y * 0.6));
    }
    if (stunned) {
      this.stunShake = Math.max(0, this.stunShake - dt * 1.2);
      md.head.rotation.z = Math.sin(t * 22) * 0.14 * this.stunShake;
      md.body.rotation.z = Math.sin(t * 17) * 0.06 * this.stunShake;
    } else { md.head.rotation.z = lerp(md.head.rotation.z, 0, dt * 8); md.body.rotation.z = lerp(md.body.rotation.z, 0, dt * 8); }
  }
}

// ===========================================================================
// THE QUARTERMASTER — the Board's final auditor. Three phases, big hammer,
// cannon bursts, marked missile strikes and lava geysers.
// ===========================================================================
export class BossEnemy extends Enemy {
  constructor(game, def) {
    const md = createBossMesh(def.theme || game.level.theme);
    super(game, def, md, 'boss');
    this.eyeHeight = 4.3; this.hitRadius = 2.5; this.hitY = 2.7;
    this.phase = 0; this.action = null; this.actionT = 0; this.actionCd = 2.0;
    this.slamCd = 2.5; this.missileCd = 4.5; this.geyserCd = 3.2; this.shootCd = 2.0; this.summoned = false;
    this.moving = false; this.walkPhase = 0; this.chargeGlow = 0;
    this.armRRest = 0; this.armLRest = 0;
    this.attackSide = 1; this.deadTimer = 0;
    this._provokedBySquad = false;
    this.bossBarShown = false;
  }
  enterAlert() {
    this.state = 'combat'; this.stateTime = 0; this.alerted = true;
    if (!this.bossBarShown) { this.bossBarShown = true; this.game.onBossAlert(this); }
  }
  get arena() { return { minX: this.home.cx - this.home.w / 2 + 3.4, maxX: this.home.cx + this.home.w / 2 - 3.4, minZ: this.home.cz - this.home.d / 2 + 3.6, maxZ: this.home.cz + this.home.d / 2 - 3.2 }; }
  update(dt) {
    if (!this.alive) { this._updateDead(dt); return; }
    const p = this.player;
    if (!p.alive) { this.animate(dt, 0); this.baseUpdate(dt); return; }
    const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz), inv = 1 / (dist || 1);
    this.slamCd -= dt; this.missileCd -= dt; this.geyserCd -= dt; this.shootCd -= dt; this.actionCd -= dt;
    this._provokedBySquad = false;

    if (!this.alerted) {
      if (this.game.graceTime <= 0 && (dist < 27 || this.playerVisible(36, -0.2))) this.provoke(p.pos, false);
      this.facePoint(p.pos.x, p.pos.z, dt, 1.5);
      this.animate(dt, 0); this.baseUpdate(dt); return;
    }
    this.lastKnown.copy(p.pos);
    const ratio = this.hp / this.maxHp;
    const newPhase = ratio <= 0.33 ? 3 : ratio <= 0.66 ? 2 : 1;
    if (newPhase > this.phase) {
      this.phase = newPhase;
      this.game.onBossPhase(this, newPhase);
      this.fx.ring(this.center, 0xffcf3e, 1.0, 9, 0.7, 0.9); this.fx.ring(this.center, 0xff5a2c, 0.5, 12, 0.9, 0.6);
      this.fx.flash(this.center, '#ffd27a', 8, 0.35); this.fx.addShake(0.7);
      if (newPhase === 2 && !this.summoned) { this.summoned = true; this.game.bossSummon(this); }
      if (newPhase === 2) { this.missileCd = 1.5; }
      if (newPhase === 3) { this.geyserCd = 1.2; this.actionCd = 0.6; }
      this.audio.play('alarm');
    }
    this.facePoint(p.pos.x, p.pos.z, dt, 2.2);
    const enraged = this.phase === 3;
    const speed = (enraged ? 2.4 : 1.5) * this.difficulty.enemySpeed;

    // pick / advance actions
    if (this.action) {
      this.actionT += dt;
      const a = this.action;
      this._runAction(a, dt, p, dist, inv);
      this.animate(dt, 0); this.baseUpdate(dt); return;
    }
    // movement: pressure the player, keep firing lanes open
    this.moving = false;
    let mx = 0, mz = 0;
    if (dist > 9) { mx += dx * inv; mz += dz * inv; }
    if (dist < 4.5) { mx -= dx * inv; mz -= dz * inv; }
    // slow lateral shuffle
    mx += -dz * inv * Math.sin(this.game.time * 0.35) * 0.45; mz += dx * inv * Math.sin(this.game.time * 0.35) * 0.45;
    if (Math.abs(mx) + Math.abs(mz) > 0.05) {
      const ml = Math.hypot(mx, mz) || 1;
      this.pos.x += (mx / ml) * speed * dt; this.pos.z += (mz / ml) * speed * dt;
      this.moving = true;
    }
    const A = this.arena; this.pos.x = clamp(this.pos.x, A.minX, A.maxX); this.pos.z = clamp(this.pos.z, A.minZ, A.maxZ);

    // action selection with cooldowns
    if (dist < 7.2 && this.slamCd <= 0) { this._startAction('slam'); return; }
    if (this.phase >= 3 && this.geyserCd <= 0) { this._startAction('geysers'); return; }
    if (this.phase >= 2 && this.missileCd <= 0) { this._startAction('missiles'); return; }
    if (this.shootCd <= 0 && dist > 5) { this._startAction('shoot'); return; }
    if (dist < 3.3 && this.slamCd <= 0) { this._startAction('slam'); return; }
    this.animate(dt, speed);
    this.baseUpdate(dt);
  }
  _startAction(name) {
    this.action = name; this.actionT = 0; this.actionStep = 0;
    if (name === 'slam') this.audio.play('enemy_big', { volume: 0.8 });
    if (name === 'shoot') this.audio.play('boss_shot');
    if (name === 'missiles') this.audio.play('alarm');
    if (name === 'geysers') this.audio.play('boss_shot');
  }
  _endAction(cd = 1.2) { this.action = null; this.actionT = 0; this.actionCd = cd / this.difficulty.enemyFireRate; }
  _runAction(a, dt, p, dist, inv) {
    const md = this.meshData;
    if (a === 'slam') {
      const tele = this.difficulty.id === 'legend' ? 0.72 : 0.92;
      if (this.actionT < tele) {
        // raise the hammer high
        md.armR.rotation.x = lerp(md.armR.rotation.x, -2.1, Math.min(1, dt * 8));
        this.chargeGlow = 1;
        if (this.actionT > tele * 0.55) {
          this.fx.ring(new THREE.Vector3(this.pos.x, this.pos.y + 0.12, this.pos.z), 0xff5a2c, 1.2, 5.6, tele - this.actionT + 0.2, 0.75);
        }
      } else if (this.actionStep === 0) {
        this.actionStep = 1;
        md.armR.rotation.x = 0.85;
        const c = new THREE.Vector3(this.pos.x + Math.sin(this.yaw) * 2.2, this.pos.y + 0.3, this.pos.z + Math.cos(this.yaw) * 2.2);
        this.fx.explode(c, { color: 0xff7a2a, big: 1.5, radius: 6.2, shake: 0.85 });
        this.fx.ring(new THREE.Vector3(this.pos.x, this.pos.y + 0.15, this.pos.z), 0xffcf3e, 1.2, 6.2, 0.5, 0.9);
        this.audio.play('explode');
        this.slamCd = (this.phase >= 3 ? 2.2 : 3.3) / this.difficulty.enemyFireRate;
        const pd = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
        if (pd < 5.6 && Math.abs(p.pos.y - this.pos.y) < 3.2) this.game.damagePlayer(30 * this.difficulty.enemyDamage, this.pos, 'slam');
        this.game.bossShockwave(this.pos, 5.6);
      } else if (this.actionT > tele + 0.55) { this._endAction(0.9); md.armR.rotation.x = 0; }
    } else if (a === 'shoot') {
      const count = this.phase >= 3 ? 5 : this.phase === 2 ? 4 : 3;
      const gap = (this.difficulty.id === 'legend' ? 0.17 : 0.22) / this.difficulty.enemyFireRate;
      if (this.actionStep < count && this.actionT >= 0.32 + this.actionStep * gap) {
        this.actionStep++;
        const from = new THREE.Vector3(); md.cannonMuzzle.getWorldPosition(from);
        const pc = this.playerChest(new THREE.Vector3());
        const t = Math.hypot(pc.x - from.x, pc.z - from.z) / 19;
        pc.x += p.vel.x * t * 0.55 + rand(-1.8, 1.8); pc.z += p.vel.z * t * 0.55 + rand(-1.8, 1.8);
        const flat = new THREE.Vector3(pc.x - from.x, 0, pc.z - from.z); const fd = flat.length() || 1;
        const lead = this.difficulty.id === 'recruit' ? 0.25 : this.difficulty.id === 'legend' ? 0.75 : 0.5;
        pc.x = p.pos.x + p.vel.x * t * lead + rand(-2.4, 2.4); pc.z = p.pos.z + p.vel.z * t * lead + rand(-2.4, 2.4);
        const dir = pc.sub(from).normalize();
        this.game.enemyShoot({ from, dir, speed: 19, damage: 14 * this.difficulty.enemyDamage, color: 0xff8a2a, radius: 0.42, owner: this, type: 'shell', trail: 0.18, gravity: 8, explosive: true, explodeRadius: 2.6 });
        this.audio.play('boss_shot', { volume: 0.8 });
        this.fx.muzzle(from, '#ffcf3e');
        md.armL.rotation.x = 0.22;
      }
      md.armL.rotation.x = lerp(md.armL.rotation.x, 0, dt * 10);
      if (this.actionT > 0.4 + count * gap + 0.3) { this._endAction(1.25); this.shootCd = (this.phase >= 3 ? 1.5 : 2.5) / this.difficulty.enemyFireRate; }
    } else if (a === 'missiles') {
      if (this.actionStep === 0) {
        this.actionStep = 1;
        const count = this.difficulty.id === 'recruit' ? 3 : this.difficulty.id === 'legend' ? 5 : 4;
        const targets = [];
        for (let i = 0; i < count; i++) {
          const a = (i / count) * TAU + Math.random() * 0.4, r = i === 0 ? rand(0, 1.6) : rand(2.2, 5.2);
          targets.push({ x: p.pos.x + Math.cos(a) * r, z: p.pos.z + Math.sin(a) * r });
        }
        this.game.bossStrikes('missile', targets, 1.15, 3.2, 24 * this.difficulty.enemyDamage);
        this.audio.play('throw');
      }
      md.armL.rotation.x = lerp(md.armL.rotation.x, -1.5, dt * 6);
      if (this.actionT > 0.55) md.armL.rotation.x = lerp(md.armL.rotation.x, 0, dt * 6);
      if (this.actionT > 1.2) { this._endAction(0.8); this.missileCd = (this.phase >= 3 ? 3.4 : 5.0) / this.difficulty.enemyFireRate; }
    } else if (a === 'geysers') {
      if (this.actionStep === 0) {
        this.actionStep = 1;
        const targets = [{ x: p.pos.x, z: p.pos.z }];
        for (let i = 0; i < 2; i++) {
          const a = Math.random() * TAU, r = rand(2.6, 5.6);
          targets.push({ x: p.pos.x + Math.cos(a) * r, z: p.pos.z + Math.sin(a) * r });
        }
        this.game.bossStrikes('geyser', targets, 0.95, 2.7, 22 * this.difficulty.enemyDamage);
        this.audio.play('explode', { volume: 0.4 });
        this.chargeGlow = 1;
      }
      md.armR.rotation.x = lerp(md.armR.rotation.x, 0.6, dt * 5);
      if (this.actionT > 1.3) { this._endAction(0.7); this.geyserCd = (this.phase >= 3 ? 3.4 : 5.0) / this.difficulty.enemyFireRate; }
    }
  }
  animate(dt, moveSpeed = 0) {
    const md = this.meshData, t = this.game.time;
    this.walkPhase += dt * (moveSpeed > 0.1 ? 4.5 : 1.2);
    const sw = moveSpeed > 0.1 ? Math.sin(this.walkPhase) * 0.22 : 0;
    md.legR.rotation.x = sw; md.legL.rotation.x = -sw;
    md.torso.position.y = 2.85 + Math.sin(t * 1.4) * 0.035 + (this.action === 'slam' && this.actionT > 0.7 ? -0.22 : 0);
    md.core.scale.setScalar(1 + Math.sin(t * 4.2) * 0.06 + (this.phase >= 3 ? 0.15 : this.phase >= 2 ? 0.08 : 0));
    md.core.material.emissiveIntensity = 2.0 + Math.sin(t * 5.2) * 0.3 + this.phase * 0.5;
    md.coreRing.rotation.z += dt * (1.1 + this.phase * 0.6);
    md.head.rotation.x = Math.sin(t * 0.9) * 0.04;
    if (this.action !== 'slam' && this.action !== 'geysers') md.armR.rotation.x = lerp(md.armR.rotation.x, Math.sin(t * 1.2) * 0.08, dt * 4);
    if (this.action !== 'shoot' && this.action !== 'missiles') md.armL.rotation.x = lerp(md.armL.rotation.x, -Math.sin(t * 1.2) * 0.08, dt * 4);
    md.head.position.y = 1.42 + (this.phase >= 3 ? 0.05 : 0);
    this.mesh.position.y = this.pos.y + (this.phase >= 3 ? Math.sin(t * 14) * 0.015 : 0);
  }
  die() {
    if (!this.alive) return;
    this.alive = false; this.dead = true; this.deadTimer = 0;
    if (this.bar) { this.game.scene.remove(this.bar); this.bar = null; }
    this.game.onBossDying(this);
    this.audio.play('boss_down');
    const p = this.center.clone();
    this.fx.explode(p, { color: 0xff7a2a, big: 2.2, radius: 11, shake: 1.15 });
    this.fx.ring(p, 0xffcf3e, 1.0, 16, 1.0, 0.9);
    // chain of secondary blasts
    for (let i = 0; i < 6; i++) {
      const off = new THREE.Vector3(rand(-2.2, 2.2), rand(-1.5, 2.4), rand(-1.8, 1.8));
      setTimeout(() => { if (this.game && this.game.fx) { this.game.fx.explode(p.clone().add(off), { color: i % 2 ? 0xffcf3e : 0xff5a2c, big: 1.1, radius: 5, shake: 0.45 }); this.audio.play('explode', { volume: 0.6 }); } }, 260 + i * 230);
    }
  }
  _updateDead(dt) {
    this.deadTimer += dt;
    // topple forward and sink after the fireworks
    const md = this.meshData;
    md.torso.rotation.x = Math.min(1.1, this.deadTimer * 0.5);
    this.mesh.position.y = this.pos.y - Math.max(0, this.deadTimer - 2.0) * 1.2;
  }
}

// ===========================================================================
export function createEnemy(game, def) {
  switch (def.kind) {
    case 'octo': return new OctoEnemy(game, def);
    case 'soldier': return new SoldierEnemy(game, def);
    case 'hound': return new HoundEnemy(game, def);
    case 'ram': return new RamEnemy(game, def);
    case 'boss': return new BossEnemy(game, def);
    default: return new SoldierEnemy(game, def);
  }
}
