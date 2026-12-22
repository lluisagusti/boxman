// ---------------------------------------------------------------------------
// Combat effects: instanced chunky particles, shockwaves, flash sprites,
// lights, bullets and camera shake. Everything is pooled.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { glowTexture, softCircleTexture } from './textures.js';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpV = new THREE.Vector3();
const tmpC = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

class ParticlePool {
  constructor(scene, count, geometry, material) {
    this.count = count;
    this.mesh = new THREE.InstancedMesh(geometry, material, count);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.renderOrder = 5;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(0), 3);
    this.parts = [];
    for (let i = 0; i < count; i++) {
      this.parts.push({ active: false, life: 0, maxLife: 1, pos: new THREE.Vector3(), vel: new THREE.Vector3(), size: 0.1, rot: new THREE.Vector3(), spin: new THREE.Vector3(), gravity: 1, drag: 0.02, color: new THREE.Color(1, 1, 1), grow: 0, bounce: 0, floor: -999, fade: 1 });
      tmpM.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, tmpM);
    }
    this.cursor = 0;
    scene.add(this.mesh);
  }
  spawn(o) {
    let p = null;
    for (let k = 0; k < this.count; k++) {
      const i = (this.cursor + k) % this.count;
      if (!this.parts[i].active) { p = this.parts[i]; this.cursor = (i + 1) % this.count; break; }
    }
    if (!p) { p = this.parts[this.cursor]; this.cursor = (this.cursor + 1) % this.count; }
    p.active = true; p.life = p.maxLife = o.life ?? 0.6;
    p.pos.copy(o.pos); p.vel.copy(o.vel || tmpV.set(0, 0, 0));
    p.size = o.size ?? 0.1; p.rot.set(rand(0, TAU), rand(0, TAU), rand(0, TAU));
    p.spin.set(rand(-8, 8), rand(-8, 8), rand(-8, 8));
    p.gravity = o.gravity ?? 18; p.drag = o.drag ?? 0.5;
    p.grow = o.grow ?? 0; p.bounce = o.bounce ?? 0; p.floor = o.floor ?? -999; p.fade = o.fade ?? 1;
    p.color.set(o.color ?? 0xffffff);
  }
  update(dt) {
    for (let i = 0; i < this.count; i++) {
      const p = this.parts[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false; tmpM.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, tmpM); continue;
      }
      p.vel.y -= p.gravity * dt;
      p.vel.multiplyScalar(Math.max(0, 1 - p.drag * dt));
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y < p.floor && p.vel.y < 0) {
        p.pos.y = p.floor; p.vel.y = Math.abs(p.vel.y) * p.bounce; p.vel.x *= 0.6; p.vel.z *= 0.6;
        if (p.bounce < 0.15) { p.vel.y = 0; p.vel.x *= 0.7; p.vel.z *= 0.7; }
      }
      const k = p.life / p.maxLife;
      const scale = p.size * (1 + p.grow * (1 - k)) * (0.25 + 0.75 * Math.min(1, k * 2.5));
      tmpE.set(p.rot.x + p.spin.x * dt, p.rot.y + p.spin.y * dt, p.rot.z + p.spin.z * dt);
      p.rot.copy(tmpE);
      tmpQ.setFromEuler(tmpE);
      tmpM.compose(p.pos, tmpQ, tmpV.set(scale, scale, scale));
      this.mesh.setMatrixAt(i, tmpM);
      tmpC.copy(p.color).multiplyScalar(0.15 + 0.85 * Math.pow(k, p.fade));
      this.mesh.setColorAt(i, tmpC);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.shake = 0;
    this.flashTexture = glowTexture('#ffffff');
    // Glowing bits (additive)
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.sparks = new ParticlePool(scene, 520, new THREE.BoxGeometry(0.11, 0.11, 0.11), sparkMat);
    // Solid chunky debris (dark low-poly bits)
    const chunkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.05, flatShading: true });
    this.chunks = new ParticlePool(scene, 420, new THREE.BoxGeometry(0.18, 0.18, 0.18), chunkMat);
    this.smoke = new SmokePool(scene, 90);
    // Shockwave rings
    this.rings = [];
    const ringGeo = new THREE.RingGeometry(0.82, 1.0, 44);
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const mesh = new THREE.Mesh(ringGeo, mat); mesh.rotation.x = -Math.PI / 2; mesh.visible = false; mesh.renderOrder = 6; scene.add(mesh);
      this.rings.push({ mesh, life: 0, maxLife: 1, from: 1, to: 6, active: false });
    }
    // Flash sprites
    this.flashes = [];
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.SpriteMaterial({ map: this.flashTexture, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const s = new THREE.Sprite(mat); s.visible = false; scene.add(s);
      this.flashes.push({ sprite: s, life: 0, maxLife: 1, size: 1, active: false });
    }
    // Lights
    this.lights = [];
    for (let i = 0; i < 5; i++) {
      const l = new THREE.PointLight(0xffaa55, 0, 22, 2); l.visible = false; scene.add(l);
      this.lights.push({ light: l, life: 0, maxLife: 1, intensity: 0, active: false });
    }
    // Tracers
    this.tracers = [];
    for (let i = 0; i < 28; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const mat = new THREE.LineBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const line = new THREE.Line(geo, mat); line.frustumCulled = false; line.visible = false; scene.add(line);
      this.tracers.push({ line, life: 0, maxLife: 0.08, active: false });
    }
    this._ti = 0; this._fi = 0; this._ri = 0; this._li = 0;
  }

  addShake(amount) { this.shake = Math.min(1.15, Math.max(this.shake, amount)); }

  burst(pos, opts = {}) {
    const n = opts.count ?? 12;
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), e = rand(opts.minUp ?? -0.2, opts.maxUp ?? 1.0);
      const sp = rand(opts.speedMin ?? 2, opts.speedMax ?? 8);
      const v = new THREE.Vector3(Math.cos(a) * Math.cos(e * 1.2) * sp, Math.sin(e * 1.2) * sp, Math.sin(a) * Math.cos(e * 1.2) * sp);
      const pool = opts.chunks ? this.chunks : this.sparks;
      pool.spawn({
        pos: opts.local ? tmpV.copy(pos).add(new THREE.Vector3(rand(-0.3, 0.3), rand(-0.3, 0.3), rand(-0.3, 0.3))) : pos,
        vel: v, life: rand(opts.lifeMin ?? 0.25, opts.lifeMax ?? 0.7),
        size: rand(opts.sizeMin ?? 0.06, opts.sizeMax ?? 0.16) * (opts.size ?? 1),
        color: Array.isArray(opts.colors) ? opts.colors[(Math.random() * opts.colors.length) | 0] : (opts.color ?? 0xffcf3e),
        gravity: opts.gravity ?? 14, drag: opts.drag ?? 0.8, bounce: opts.bounce ?? 0.25,
        floor: opts.floor ?? -999, grow: opts.grow ?? 0, fade: opts.fade ?? 1
      });
    }
  }

  ring(pos, color = 0xffaa55, from = 0.5, to = 6, life = 0.45, opacity = 0.9, vertical = false) {
    const r = this.rings[this._ri]; this._ri = (this._ri + 1) % this.rings.length;
    r.active = true; r.life = r.maxLife = life; r.from = from; r.to = to; r.opacity = opacity;
    r.mesh.position.copy(pos); r.mesh.rotation.set(vertical ? 0 : -Math.PI / 2, 0, 0);
    r.mesh.material.color.set(color); r.mesh.visible = true; r.mesh.scale.setScalar(from);
    r.mesh.material.opacity = opacity;
  }

  flash(pos, color = '#ffb347', size = 2.2, life = 0.14) {
    const f = this.flashes[this._fi]; this._fi = (this._fi + 1) % this.flashes.length;
    f.active = true; f.life = f.maxLife = life; f.size = size;
    f.sprite.position.copy(pos); f.sprite.material.color.set(color);
    f.sprite.scale.setScalar(size); f.sprite.visible = true; f.sprite.material.opacity = 1;
    f.sprite.material.rotation = rand(0, TAU);
  }

  light(pos, color = 0xff8a3c, intensity = 40, life = 0.28, distance = 24) {
    const l = this.lights[this._li]; this._li = (this._li + 1) % this.lights.length;
    l.active = true; l.life = l.maxLife = life; l.intensity = intensity;
    l.light.position.copy(pos); l.light.color.set(color); l.light.intensity = intensity; l.light.distance = distance; l.light.visible = true;
  }

  tracer(from, to, color = 0xffe08a) {
    const t = this.tracers[this._ti]; this._ti = (this._ti + 1) % this.tracers.length;
    const a = t.line.geometry.attributes.position;
    a.setXYZ(0, from.x, from.y, from.z); a.setXYZ(1, to.x, to.y, to.z); a.needsUpdate = true;
    t.line.material.color.set(color); t.line.material.opacity = 1; t.line.visible = true;
    t.active = true; t.life = t.maxLife = 0.075;
  }

  explode(pos, opts = {}) {
    const color = opts.color ?? 0xff7a2a;
    const big = opts.big ?? 1;
    const radius = opts.radius ?? 4;
    this.flash(pos, opts.flash ?? '#ffd27a', 4.2 * big, 0.18);
    this.flash(pos, color, 7.5 * big, 0.28);
    this.light(pos, opts.light ?? 0xff8a3c, 85 * big, 0.35, 26 + radius * 2);
    this.ring(pos, opts.ring ?? color, 0.5, radius * 1.15, 0.42, 0.9);
    this.ring(pos, '#ffffff', 0.2, radius * 0.7, 0.25, 0.7);
    this.ring(pos, color, 0.3, radius * 0.85, 0.55, 0.35, true);
    this.burst(pos, { count: Math.round(34 * big), colors: [color, 0xffe08a, 0xffffff, 0xff4b22], speedMin: 4, speedMax: 16 * big, lifeMin: 0.3, lifeMax: 0.85, sizeMin: 0.08, sizeMax: 0.22, size: big, gravity: 16, drag: 0.7, bounce: 0.35, floor: pos.y - 1.1 });
    this.burst(pos, { count: Math.round(18 * big), chunks: true, colors: [0x2b2d33, 0x5b3a28, 0x3f3f46, opts.chunkColor ?? 0x704a2f], speedMin: 5, speedMax: 14 * big, lifeMin: 0.7, lifeMax: 1.5, sizeMin: 0.1, sizeMax: 0.32, size: big, gravity: 24, drag: 0.25, bounce: 0.35, floor: pos.y - 1.1 });
    this.smoke.burst(pos, Math.round(7 * big), 1.4 + big * 0.6, opts.smoke ?? 0x3b3632, 0.55);
    this.addShake(opts.shake ?? 0.42 * big);
  }

  impact(pos, color = 0xffd27a, count = 5) {
    this.flash(pos, '#fff0b8', 0.8, 0.06);
    this.burst(pos, { count, colors: [color, 0xffffff], speedMin: 2, speedMax: 7, lifeMin: 0.15, lifeMax: 0.35, sizeMin: 0.04, sizeMax: 0.1, gravity: 10, drag: 1.2 });
  }

  muzzle(pos, color = '#ffd27a') {
    this.flash(pos, color, 1.25, 0.05);
    this.burst(pos, { count: 4, colors: [0xffe08a, 0xffa53c], speedMin: 1, speedMax: 4, lifeMin: 0.08, lifeMax: 0.2, sizeMin: 0.04, sizeMax: 0.09, gravity: 4, drag: 2 });
  }

  starBurst(pos) {
    this.flash(pos, '#ffe36a', 5, 0.3);
    this.ring(pos, '#ffd24a', 0.5, 4.5, 0.55, 0.9);
    this.burst(pos, { count: 36, colors: [0xffd24a, 0xfff4a8, 0xffffff], speedMin: 3, speedMax: 10, lifeMin: 0.5, lifeMax: 1.2, sizeMin: 0.08, sizeMax: 0.2, size: 1.2, gravity: 5, drag: 1.4 });
    this.addShake(0.12);
  }

  smokePuff(pos, color = 0xcfc8bb, size = 0.5, vel = null) {
    this.smoke.burst(pos, 1, size, color, 0.35, vel);
  }

  update(dt) {
    this.sparks.update(dt); this.chunks.update(dt); this.smoke.update(dt);
    for (const r of this.rings) {
      if (!r.active) continue;
      r.life -= dt; if (r.life <= 0) { r.active = false; r.mesh.visible = false; continue; }
      const k = 1 - r.life / r.maxLife;
      const s = r.from + (r.to - r.from) * (1 - Math.pow(1 - k, 2.4));
      r.mesh.scale.setScalar(s); r.mesh.material.opacity = r.opacity * Math.pow(1 - k, 1.6);
    }
    for (const f of this.flashes) {
      if (!f.active) continue;
      f.life -= dt; if (f.life <= 0) { f.active = false; f.sprite.visible = false; continue; }
      const k = f.life / f.maxLife;
      f.sprite.material.opacity = k; f.sprite.scale.setScalar(f.size * (1.15 - 0.35 * k));
    }
    for (const l of this.lights) {
      if (!l.active) continue;
      l.life -= dt; if (l.life <= 0) { l.active = false; l.light.visible = false; l.light.intensity = 0; continue; }
      l.light.intensity = l.intensity * Math.pow(l.life / l.maxLife, 1.4);
    }
    for (const t of this.tracers) {
      if (!t.active) continue;
      t.life -= dt; if (t.life <= 0) { t.active = false; t.line.visible = false; continue; }
      t.line.material.opacity = t.life / t.maxLife;
    }
    this.shake = Math.max(0, this.shake - dt * 2.4);
  }
}

class SmokePool {
  constructor(scene, count) {
    this.count = count;
    const map = softCircleTexture('#ffffff');
    this.group = new THREE.Group(); scene.add(this.group);
    this.parts = [];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({ map, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
      const s = new THREE.Sprite(mat); s.visible = false; this.group.add(s);
      this.parts.push({ sprite: s, active: false, life: 0, maxLife: 1, size: 1, vel: new THREE.Vector3(), grow: 1 });
    }
    this.cursor = 0;
  }
  burst(pos, n, size, color = 0x555555, life = 0.5, vel = null) {
    for (let k = 0; k < n; k++) {
      const p = this.parts[this.cursor]; this.cursor = (this.cursor + 1) % this.count;
      p.active = true; p.life = p.maxLife = life * rand(0.75, 1.25); p.size = size * rand(0.6, 1.2); p.grow = rand(1.2, 2.4);
      p.sprite.position.set(pos.x + rand(-0.4, 0.4) * size, pos.y + rand(-0.2, 0.4) * size, pos.z + rand(-0.4, 0.4) * size);
      p.vel.set(rand(-1, 1) * size, rand(0.4, 1.4) * size, rand(-1, 1) * size);
      if (vel) p.vel.add(vel);
      p.sprite.material.color.set(color); p.sprite.material.opacity = 0.55; p.sprite.scale.setScalar(p.size); p.sprite.visible = true;
      p.sprite.material.rotation = rand(0, TAU);
    }
  }
  update(dt) {
    for (const p of this.parts) {
      if (!p.active) continue;
      p.life -= dt; if (p.life <= 0) { p.active = false; p.sprite.visible = false; continue; }
      const k = p.life / p.maxLife;
      p.sprite.position.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(1 - 1.1 * dt); p.vel.y += 0.6 * dt;
      p.sprite.scale.setScalar(p.size * (1 + p.grow * (1 - k)));
      p.sprite.material.opacity = 0.55 * Math.min(1, k * 2.5) * k;
    }
  }
}
