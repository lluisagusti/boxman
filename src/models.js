// ---------------------------------------------------------------------------
// Characters, enemies, weapons and collectible meshes.
// BoxMan himself comes from Jan Bláha's open-source Boxman model (MIT).
// Every other mesh in the game is assembled here from simple geometry.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
import {
  crateTexture, metalTexture, glowTexture, FACE_MASK_TEXTURE, ROBOT_FACE_TEXTURE,
  TAU, canvasTexture
} from './textures.js';

const PI = Math.PI;
const lerp = THREE.MathUtils.lerp;
const flatMat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, flatShading: true, ...extra });
const glowMat = (color, intensity = 1.5, extra = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.4, ...extra });
const box = (w, h, d, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
};
const sphere = (r, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 8) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)), mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; return m;
};
const cyl = (r1, r2, h, mat, x = 0, y = 0, z = 0, seg = 10) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat);
  m.position.set(x, y, z); m.castShadow = true; return m;
};
const cone = (r, h, mat, x = 0, y = 0, z = 0, seg = 6) => {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat);
  m.position.set(x, y, z); m.castShadow = true; return m;
};
const group = (x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); return g; };

// A soft billboard glow that keeps low-poly shapes popping.
export function glowSprite(color = '#ffd24a', size = 2, opacity = 0.7) {
  const tex = glowTexture(color);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  const s = new THREE.Sprite(mat); s.scale.setScalar(size); return s;
}

// ===========================================================================
// BOXMAN RIG
// ===========================================================================
export class BoxManRig {
  constructor(gltf, opts = {}) {
    const scale = opts.scale ?? 1.35;
    this.scale = scale;
    this.group = new THREE.Group();          // gameplay transform (feet at origin, faces +Z)
    this.visual = new THREE.Group();         // bounce / dance offsets
    this.visual.scale.setScalar(scale);
    this.group.add(this.visual);
    this.model = skeletonClone(gltf.scene);
    this.model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
        if (o.material) {
          o.material = o.material.clone();
          o.material.roughness = 0.82; o.material.metalness = 0.0;
          if (opts.tint) o.material.color.multiply(new THREE.Color(opts.tint));
        }
      }
    });
    this.visual.add(this.model);
    this.clips = new Map();
    this.mixer = new THREE.AnimationMixer(this.model);
    for (const clip of gltf.animations) this.clips.set(clip.name, clip);
    this.actions = new Map();
    this.current = null;
    this.bones = {};
    for (const name of ['arm_upperR', 'arm_lowerR', 'arm_upperL', 'arm_lowerL', 'head', 'body_upper', 'body_lower', 'leg_upperR', 'leg_upperL', 'leg_lowerR', 'leg_lowerL']) {
      this.bones[name] = this.model.getObjectByName(name);
    }
    this.aimTargets = {
      arm_upperR: new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.0, -0.95, 1.0)),
      arm_lowerR: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 1.0)),
      arm_upperL: new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.0, 0.55, -1.0)),
      arm_lowerL: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -1.0))
    };
    this.danceTargets = {
      arm_upperR: new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.25, 0.0, 1.35)),
      arm_lowerR: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 1.0)),
      arm_upperL: new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.25, 0.0, -1.35)),
      arm_lowerL: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -1.0))
    };
    this._q = new THREE.Quaternion();
    this.aim = 0;
    this.dance = 0;
    this.cigarTip = new THREE.Object3D();
    this._cigarTipWorld = new THREE.Vector3();
    this._addCigar();
    // Weapon mount sits at BoxMan's right hand when the aim pose is active.
    this.weaponMount = new THREE.Group();
    this.weaponMount.position.set(-0.27, 0.77, 0.46);
    this.group.add(this.weaponMount);
  }

  _addCigar() {
    const g = new THREE.Group();
    const leaf = flatMat(0x6b3f24, { roughness: 0.9 });
    const body = cyl(0.028, 0.035, 0.24, leaf, 0, 0, 0.06, 8);
    body.rotation.x = PI / 2;
    g.add(body);
    const band = cyl(0.04, 0.04, 0.045, flatMat(0xffcf3e, { metalness: 0.5, roughness: 0.35 }), 0, 0, 0.04, 10);
    band.rotation.x = PI / 2; g.add(band);
    const ember = sphere(0.037, glowMat(0xff5a1f, 3.0), 0, 0, 0.18, 1, 1, 1, 6);
    g.add(ember);
    const glow = glowSprite('#ff8a2a', 0.35, 0.8); glow.position.z = 0.2; g.add(glow);
    this.cigarTip.position.set(0, 0, 0.23);
    g.add(this.cigarTip);
    g.position.set(0.095, 0.71, 0.165);
    g.rotation.set(-0.16, 0.24, 0.08);
    this.model.add(g);
    this.visual.updateMatrixWorld(true);
    const head = this.bones.head || this.model;
    if (head) head.attach(g);
    this.cigar = g;
  }

  getCigarTip(target = this._cigarTipWorld) {
    this.cigarTip.getWorldPosition(target);
    return target;
  }

  _action(name) {
    let a = this.actions.get(name);
    if (!a) {
      const clip = this.clips.get(name) || this.clips.get('idle');
      if (!clip) return null;
      a = this.mixer.clipAction(clip);
      const once = ['stop', 'start_forward', 'reset', 'drop_idle', 'drop_running_roll'];
      if (once.includes(name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions.set(name, a);
    }
    return a;
  }

  play(name, fade = 0.14, timeScale = 1) {
    const a = this._action(name);
    if (!a) return;
    a.timeScale = timeScale;
    if (this.current === name) return;
    const prev = this.current ? this.actions.get(this.current) : null;
    if (prev) prev.fadeOut(fade);
    a.reset().setEffectiveWeight(1).fadeIn(fade).play();
    this.current = name;
  }

  update(dt) {
    this.mixer.update(dt);
  }

  // Blend the animation with the over-the-shoulder gun pose.
  applyAim(blend) {
    this.aim = blend;
    if (blend <= 0.001) return;
    for (const name of Object.keys(this.aimTargets)) {
      const b = this.bones[name];
      if (!b) continue;
      b.quaternion.slerp(this.aimTargets[name], blend);
    }
  }

  // Alternate arm waves for the idle Supply Shuffle.
  applyDance(blend, phase) {
    this.dance = blend;
    if (blend <= 0.001) return;
    const wave = 0.5 + 0.5 * Math.sin(phase * TAU);
    const leftBlend = blend * (0.25 + 0.75 * wave);
    const rightBlend = blend * (0.25 + 0.75 * (1 - wave));
    for (const name of ['arm_upperR', 'arm_lowerR', 'arm_upperL', 'arm_lowerL']) {
      const b = this.bones[name];
      if (!b) continue;
      let q = this.danceTargets[name];
      // Arms swing in opposite phases.
      if (name.endsWith('R')) {
        b.quaternion.slerp(q, rightBlend);
      } else {
        b.quaternion.slerp(q, leftBlend);
      }
    }
  }
}

// ===========================================================================
// WEAPONS
// ===========================================================================
export const WEAPONS = {
  rifle: { key: 'rifle', name: 'CRATE CARBINE', short: 'CARBINE', desc: 'Reliable full-auto. 30-round mag.', mag: 30, damage: 17, fireRate: 9.5, reload: 1.25, pellets: 1, spread: 0.012, auto: true, kick: 0.055, range: 90, color: '#ffcf3e' },
  shotgun: { key: 'shotgun', name: 'BOOMSTICK', short: 'SHOTGUN', desc: '8 pellets. Point blank is a rumor.', mag: 5, damage: 13, fireRate: 1.55, reload: 1.7, pellets: 8, spread: 0.085, auto: false, kick: 0.16, range: 45, color: '#ff5a2c' },
  grenade: { key: 'grenade', name: 'PIN PULLER', short: 'GRENADES', desc: 'Lobbed, bouncy, extremely persuasive.', mag: 4, damage: 0, fireRate: 1.05, reload: 0, pellets: 1, spread: 0, auto: false, kick: 0.08, range: 60, color: '#7fe07a', grenade: true }
};

export function createWeaponModels() {
  const metal = flatMat(0x2b303c, { metalness: 0.45, roughness: 0.42 });
  const metal2 = flatMat(0x4a5364, { metalness: 0.5, roughness: 0.36 });
  const orange = flatMat(0xff5a2c, { roughness: 0.55 });
  const yellow = flatMat(0xffcf3e, { roughness: 0.55 });
  const grip = flatMat(0x1a1d24, { roughness: 0.95 });
  const wood = flatMat(0x8c5a34, { roughness: 0.85 });
  const out = {};

  // --- Carbine -------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.add(box(0.11, 0.14, 0.46, metal, 0, 0.02, 0.1));
    g.add(box(0.13, 0.05, 0.3, metal2, 0, 0.12, 0.04));
    const barrel = cyl(0.032, 0.032, 0.36, metal2, 0, 0.04, 0.48, 8); barrel.rotation.x = PI / 2; g.add(barrel);
    const muzzle = cyl(0.05, 0.045, 0.09, orange, 0, 0.04, 0.68, 8); muzzle.rotation.x = PI / 2; g.add(muzzle);
    g.add(box(0.09, 0.22, 0.12, grip, 0, -0.12, -0.03));
    const magazine = box(0.085, 0.24, 0.13, metal2, 0, -0.16, 0.18); magazine.rotation.x = 0.25; g.add(magazine);
    g.add(box(0.1, 0.12, 0.26, wood, 0, 0.0, -0.2));
    g.add(box(0.03, 0.09, 0.05, yellow, 0, 0.17, 0.3));
    g.add(box(0.17, 0.025, 0.04, metal2, 0, 0.16, -0.04));
    const mz = new THREE.Object3D(); mz.position.set(0, 0.04, 0.74); g.add(mz);
    out.rifle = { group: g, muzzle: mz };
  }
  // --- Shotgun -------------------------------------------------------------
  {
    const g = new THREE.Group();
    g.add(box(0.14, 0.15, 0.34, metal, 0, 0.02, 0.08));
    const barrel = cyl(0.06, 0.055, 0.6, metal2, 0, 0.07, 0.5, 10); barrel.rotation.x = PI / 2; g.add(barrel);
    const under = cyl(0.05, 0.05, 0.42, orange, 0, -0.02, 0.42, 10); under.rotation.x = PI / 2; g.add(under);
    g.add(box(0.15, 0.13, 0.28, wood, 0, 0.0, -0.2));
    g.add(box(0.14, 0.2, 0.12, wood, 0, -0.1, -0.36));
    g.add(box(0.09, 0.2, 0.11, grip, 0, -0.11, -0.03));
    g.add(box(0.16, 0.06, 0.16, metal2, 0, -0.085, 0.38));
    g.add(box(0.19, 0.035, 0.1, orange, 0, 0.15, 0.66));
    g.add(box(0.03, 0.06, 0.12, metal2, 0, 0.14, 0.63));
    const mz = new THREE.Object3D(); mz.position.set(0, 0.07, 0.82); g.add(mz);
    out.shotgun = { group: g, muzzle: mz };
  }
  // --- Grenade launcher ----------------------------------------------------
  {
    const g = new THREE.Group();
    g.add(box(0.16, 0.17, 0.3, metal, 0, 0.02, 0.06));
    const barrel = cyl(0.085, 0.085, 0.32, metal2, 0, 0.08, 0.36, 10); barrel.rotation.x = PI / 2; g.add(barrel);
    const drum = cyl(0.16, 0.16, 0.15, flatMat(0x48533f, { roughness: 0.7 }), 0, -0.06, 0.12, 12); drum.rotation.z = PI / 2; g.add(drum);
    const ring = cyl(0.17, 0.17, 0.035, yellow, 0, -0.06, 0.12, 12); ring.rotation.z = PI / 2; g.add(ring);
    g.add(box(0.1, 0.22, 0.12, grip, 0, -0.13, -0.04));
    g.add(box(0.13, 0.14, 0.24, flatMat(0x3d4a33, { roughness: 0.8 }), 0, 0.01, -0.2));
    g.add(box(0.2, 0.05, 0.62, metal2, 0, 0.17, 0.34));
    const mz = new THREE.Object3D(); mz.position.set(0, 0.08, 0.55); g.add(mz);
    out.grenade = { group: g, muzzle: mz };
  }
  for (const k of Object.keys(out)) {
    out[k].group.visible = false;
    out[k].group.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  }
  return out;
}

export function createGrenadeMesh() {
  const g = new THREE.Group();
  g.add(sphere(0.16, flatMat(0x3f5a3a, { roughness: 0.7 }), 0, 0, 0, 1, 1.15, 1, 8));
  g.add(cyl(0.06, 0.06, 0.09, flatMat(0xffcf3e, { metalness: 0.5 }), 0, 0.2, 0, 8));
  g.add(cyl(0.035, 0.035, 0.14, flatMat(0xff5a2c), 0, 0.28, 0.03, 6));
  const l = new THREE.PointLight(0xff5a2c, 0.6, 2.2); l.position.y = 0.2; g.add(l);
  return g;
}

// ===========================================================================
// ENEMY / BOSS MESHES
// ===========================================================================
function basePalette(theme) {
  return theme.enemyColors || {
    octo: { body: 0x7b4bd8, body2: 0x3b2a75, eye: 0xffe14a, accent: 0xff5a8a },
    soldier: { uniform: 0x6b7a3b, trim: 0x323a1e, metal: 0x6a7280 },
    hound: { body: 0xc4a23a, body2: 0x4a3b1c, glow: 0xff4b2c },
    ram: { body: 0x8b5a3c, body2: 0x3a2a1e, glow: 0xff6b2c },
    boss: { body: 0x9e4f2f, trim: 0x2c2420, glow: 0xff5226 }
  };
}

export function createOctopusMesh(theme) {
  const c = basePalette(theme).octo;
  const g = new THREE.Group();
  const bodyMat = flatMat(c.body, { roughness: 0.65 });
  const body2 = flatMat(c.body2, { roughness: 0.7 });
  const eyeMat = glowMat(c.eye, 0.6, { roughness: 0.3 });
  const black = flatMat(0x0c0e14, { roughness: 0.3 });
  const body = sphere(0.8, bodyMat, 0, 0, 0, 1.12, 0.95, 1.02, 10); g.add(body);
  // mantle / head crest
  const crest = sphere(0.55, body2, 0, 0.58, -0.14, 1.0, 0.95, 1.05, 8); g.add(crest);
  const finL = cone(0.3, 0.55, body2, 0.6, 0.82, -0.25, 5); finL.rotation.z = -0.65; g.add(finL);
  const finR = cone(0.3, 0.55, body2, -0.6, 0.82, -0.25, 5); finR.rotation.z = 0.65; g.add(finR);
  // giant eye
  const eye = sphere(0.34, eyeMat, 0, 0.1, 0.68, 1.0, 0.86, 0.5, 12); g.add(eye);
  const pupil = sphere(0.16, black, 0, 0.08, 0.86, 1, 1.15, 0.5, 10); g.add(pupil);
  const iris = sphere(0.08, glowMat(0xffffff, 0.8), 0.055, 0.14, 0.94, 1, 1, 0.6, 8); g.add(iris);
  const visor = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.055, 6, 20), flatMat(c.accent, { roughness: 0.5 }));
  visor.position.set(0, 0.1, 0.72); visor.scale.set(1.12, 0.98, 1); visor.castShadow = true; g.add(visor);
  // spots
  for (const [x, y, z] of [[-0.55, 0.35, 0.5], [0.6, 0.25, 0.42], [0.35, 0.74, 0.2], [-0.25, 0.8, 0.24], [0.72, -0.2, 0.2], [-0.65, -0.22, 0.18]]) {
    const s = sphere(0.1, flatMat(c.accent), x, y, z, 1, 1, 0.4, 6); g.add(s);
  }
  // tentacles: six 3-segment chains
  const tentacles = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    const root = group(Math.cos(a) * 0.5, -0.5, Math.sin(a) * 0.5);
    const segs = [];
    let parent = root;
    for (let s = 0; s < 3; s++) {
      const mat = s % 2 ? body2 : bodyMat;
      const seg = box(0.22 - s * 0.04, 0.32, 0.22 - s * 0.04, mat, 0, -0.16, 0);
      const pivot = new THREE.Group(); pivot.position.set(0, s === 0 ? 0 : -0.32, 0);
      pivot.add(seg); parent.add(pivot); segs.push(pivot); parent = pivot;
      if (s === 2) {
        const pad = sphere(0.12, flatMat(c.accent), 0, -0.28, 0, 1.0, 0.5, 1.0, 6); pivot.add(pad);
      }
    }
    root.rotation.y = -a + PI / 2;
    g.add(root);
    tentacles.push({ root, segs, phase: i * 1.1, baseAngle: a });
  }
  return { group: g, body, crest, eye, pupil, iris, visor, tentacles, hitRadius: 1.15, hitY: -0.1 };
}

export function createHitFlashMeshes(mesh) {
  const mats = [];
  mesh.traverse((o) => { if (o.isMesh && o.material && o.material.emissive !== undefined) mats.push(o.material); });
  return mats;
}

export function createSoldierMesh(theme) {
  const c = basePalette(theme).soldier;
  const g = new THREE.Group();
  const uniform = flatMat(c.uniform, { roughness: 0.9 });
  const trim = flatMat(c.trim, { roughness: 0.85 });
  const metal = flatMat(c.metal, { metalness: 0.55, roughness: 0.4 });
  const skin = flatMat(0xb98a64, { roughness: 0.85 });
  const dark = flatMat(0x161a22, { roughness: 0.9 });
  const red = glowMat(0xff3b30, 1.6);

  // legs
  const legR = group(-0.2, 0.86, 0), legL = group(0.2, 0.86, 0);
  for (const [lg, side] of [[legR, -1], [legL, 1]]) {
    lg.add(box(0.26, 0.48, 0.3, trim, 0, -0.24, 0));
    const shin = box(0.25, 0.46, 0.32, uniform, 0, -0.67, 0.02); lg.add(shin);
    lg.add(box(0.3, 0.2, 0.46, dark, 0, -0.88, 0.09));
    g.add(lg);
  }
  // torso
  const torso = group(0, 1.24, 0);
  torso.add(box(0.78, 0.92, 0.44, uniform, 0, 0.12, 0));
  torso.add(box(0.84, 0.18, 0.48, trim, 0, -0.28, 0));       // belt
  torso.add(box(0.2, 0.26, 0.06, trim, -0.2, 0.12, 0.24));    // pockets
  torso.add(box(0.2, 0.26, 0.06, trim, 0.2, 0.12, 0.24));
  torso.add(box(0.36, 0.2, 0.05, metal, 0, 0.44, 0.24));      // chest plate
  torso.add(box(0.11, 0.11, 0.07, red, 0.3, 0.44, 0.27));     // AI core light
  // backpack
  torso.add(box(0.56, 0.62, 0.24, trim, 0, 0.14, -0.32));
  torso.add(box(0.16, 0.4, 0.16, metal, 0.18, 0.16, -0.45));
  torso.add(cyl(0.05, 0.05, 0.25, dark, -0.18, 0.5, -0.35, 8));
  g.add(torso);
  // head
  const head = group(0, 1.98, 0);
  head.add(box(0.52, 0.52, 0.5, metal, 0, 0, 0));
  head.add(box(0.58, 0.2, 0.58, trim, 0, 0.25, 0));            // helmet
  head.add(box(0.62, 0.06, 0.68, trim, 0, 0.15, 0.06));        // brim
  // human mask & robot face
  const maskMat = new THREE.MeshStandardMaterial({ map: FACE_MASK_TEXTURE, roughness: 0.9 });
  const mask = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.44), maskMat);
  mask.position.set(0, -0.01, 0.253); head.add(mask);
  const robotMat = new THREE.MeshStandardMaterial({ map: ROBOT_FACE_TEXTURE, roughness: 0.55, emissive: 0x220000, emissiveIntensity: 0.6 });
  const robotFace = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.44), robotMat);
  robotFace.position.set(0, -0.01, 0.256); robotFace.visible = false; head.add(robotFace);
  const antenna = group(0.2, 0.35, 0);
  antenna.add(cyl(0.02, 0.02, 0.34, metal, 0, 0.17, 0, 5));
  antenna.add(sphere(0.055, red, 0, 0.36, 0, 1, 1, 1, 6));
  antenna.visible = false; head.add(antenna);
  g.add(head);
  // arms, pivoted at shoulders, hanging along -Y
  const armR = group(-0.5, 1.62, 0), armL = group(0.5, 1.62, 0);
  for (const [arm, side] of [[armR, -1], [armL, 1]]) {
    arm.add(box(0.22, 0.34, 0.28, uniform, 0, -0.17, 0));
    arm.add(box(0.2, 0.38, 0.26, trim, 0, -0.5, 0.02));
    arm.add(box(0.22, 0.16, 0.24, skin, 0, -0.76, 0.03));
    g.add(arm);
  }
  // rifle carried in front (revealed when alerted)
  const gun = group(0.32, 1.32, 0.4);
  gun.add(box(0.11, 0.14, 0.64, dark, 0, 0, 0));
  gun.add(box(0.08, 0.08, 0.42, metal, 0, 0.03, 0.46));
  gun.add(box(0.09, 0.23, 0.12, trim, 0, -0.16, -0.08));
  gun.add(box(0.16, 0.12, 0.22, trim, 0, -0.01, -0.3));
  gun.visible = false;
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.03, 0.7); gun.add(muzzle);
  g.add(gun);
  // health bar
  const bar = makeHealthBar(1.1);
  bar.position.set(0, 2.65, 0); g.add(bar);
  return { group: g, legR, legL, armR, armL, torso, head, mask, robotFace, antenna, gun, muzzle, bar, hitRadius: 0.92, hitY: 1.25, height: 2.35 };
}

export function createHoundMesh(theme) {
  const c = basePalette(theme).hound;
  const g = new THREE.Group();
  const bodyMat = flatMat(c.body, { roughness: 0.7 });
  const body2 = flatMat(c.body2, { roughness: 0.8 });
  const glow = glowMat(c.glow, 1.6);
  const metal = flatMat(0x30343d, { metalness: 0.5, roughness: 0.4 });
  const body = group(0, 0.92, 0);
  body.add(box(1.12, 0.5, 0.66, bodyMat, 0, 0, 0));
  body.add(box(1.22, 0.12, 0.5, body2, 0, 0.3, 0));
  body.add(box(0.16, 0.3, 0.5, metal, -0.6, 0.06, 0));
  body.add(box(0.16, 0.3, 0.5, metal, 0.6, 0.06, 0));
  // glowing side vents
  for (const sx of [-0.3, 0.1]) body.add(box(0.22, 0.08, 0.03, glow, sx, 0.02, 0.335));
  // head
  const head = group(0, 1.13, 0.5);
  head.add(box(0.5, 0.44, 0.48, bodyMat, 0, 0, 0));
  head.add(box(0.34, 0.26, 0.32, body2, 0, -0.12, 0.34));         // snout
  head.add(box(0.42, 0.1, 0.36, metal, 0, 0.25, 0.02));            // brow plate
  head.add(sphere(0.07, glow, -0.14, 0.07, 0.25, 1, 1, 0.6, 6));
  head.add(sphere(0.07, glow, 0.14, 0.07, 0.25, 1, 1, 0.6, 6));
  head.add(box(0.1, 0.06, 0.08, metal, 0, -0.15, 0.5));            // nose
  const earL = box(0.14, 0.28, 0.1, body2, 0.18, 0.34, -0.08); earL.rotation.z = -0.15; head.add(earL);
  const earR = box(0.14, 0.28, 0.1, body2, -0.18, 0.34, -0.08); earR.rotation.z = 0.15; head.add(earR);
  const jaw = box(0.3, 0.1, 0.3, body2, 0, -0.26, 0.33); head.add(jaw);
  body.add(head);
  g.add(body);
  // legs
  const legs = [];
  for (const [x, z, side] of [[-0.4, 0.26, 1], [0.4, 0.26, -1], [-0.4, -0.26, 1], [0.4, -0.26, -1]]) {
    const pivot = group(x, 0.68, z);
    pivot.add(box(0.22, 0.42, 0.24, body2, 0, -0.21, 0));
    pivot.add(box(0.24, 0.3, 0.26, metal, 0, -0.52, 0.03));
    pivot.add(box(0.28, 0.12, 0.36, bodyMat, 0, -0.68, 0.08));
    g.add(pivot); legs.push({ pivot, phase: (x > 0 ? PI : 0) + (z > 0 ? 0 : PI) });
  }
  // tail antenna
  const tail = group(0, 1.0, -0.6);
  tail.add(box(0.09, 0.09, 0.55, metal, 0, 0.12, -0.26));
  const tailTip = sphere(0.11, glow, 0, 0.28, -0.5, 1, 1, 1, 6); tail.add(tailTip);
  tail.rotation.x = -0.5; g.add(tail);
  const bar = makeHealthBar(1.15); bar.position.set(0, 1.95, 0); g.add(bar);
  return { group: g, body, head, jaw, legs, tail, tailTip, bar, hitRadius: 0.92, hitY: 0.95, height: 1.7 };
}

export function createRamMesh(theme) {
  const c = basePalette(theme).ram;
  const g = new THREE.Group();
  const bodyMat = flatMat(c.body, { roughness: 0.75 });
  const body2 = flatMat(c.body2, { roughness: 0.85 });
  const glow = glowMat(c.glow, 1.7);
  const metal = flatMat(0x343942, { metalness: 0.55, roughness: 0.4 });
  const body = group(0, 1.35, 0);
  body.add(box(1.9, 1.1, 1.15, bodyMat, 0, 0, 0));
  body.add(box(2.02, 0.28, 1.25, body2, 0, 0.54, 0));
  body.add(box(0.2, 0.7, 1.0, metal, -1.02, 0, 0));
  body.add(box(0.2, 0.7, 1.0, metal, 1.02, 0, 0));
  // vents
  for (const z of [-0.2, 0.15]) {
    body.add(box(0.06, 0.18, 0.28, glow, -1.13, 0.05, z));
    body.add(box(0.06, 0.18, 0.28, glow, 1.13, 0.05, z));
  }
  // armor plates
  for (let i = -1; i <= 1; i++) {
    body.add(box(0.55, 0.16, 0.6, metal, i * 0.6, 0.68, 0));
    const spike = cone(0.14, 0.42, body2, i * 0.6, 0.95, 0, 5); body.add(spike);
  }
  // head
  const head = group(0, 1.25, 0.8);
  head.add(box(0.95, 0.85, 0.85, body2, 0, 0, 0));
  head.add(box(0.8, 0.22, 0.7, metal, 0, 0.47, 0));
  head.add(sphere(0.09, glow, -0.26, 0.15, 0.43, 1, 1, 0.6, 6));
  head.add(sphere(0.09, glow, 0.26, 0.15, 0.43, 1, 1, 0.6, 6));
  // horn
  const horn = cone(0.28, 1.15, flatMat(0xf2e4c4, { roughness: 0.6 }), 0, 0.05, 0.95, 7);
  horn.rotation.x = PI / 2; head.add(horn);
  const horn2 = cone(0.16, 0.6, flatMat(0xf2e4c4, { roughness: 0.6 }), 0, 0.5, 0.55, 6);
  horn2.rotation.x = PI / 2 - 0.3; head.add(horn2);
  // tusk
  head.add(box(0.14, 0.4, 0.14, flatMat(0xf2e4c4), -0.3, -0.4, 0.5));
  head.add(box(0.14, 0.4, 0.14, flatMat(0xf2e4c4), 0.3, -0.4, 0.5));
  body.add(head);
  g.add(body);
  const legs = [];
  for (const [x, z] of [[-0.72, 0.42], [0.72, 0.42], [-0.72, -0.42], [0.72, -0.42]]) {
    const pivot = group(x, 0.88, z);
    pivot.add(box(0.36, 0.56, 0.36, body2, 0, -0.28, 0));
    pivot.add(box(0.42, 0.36, 0.44, metal, 0, -0.72, 0.02));
    pivot.add(box(0.48, 0.16, 0.56, bodyMat, 0, -0.9, 0.06));
    g.add(pivot); legs.push({ pivot, phase: (x > 0 ? PI : 0) + (z > 0 ? 0 : PI) });
  }
  const tail = group(0, 1.45, -0.62);
  tail.add(box(0.12, 0.12, 0.5, metal, 0, 0.1, -0.25));
  tail.add(sphere(0.12, glow, 0, 0.24, -0.5, 1, 1, 1, 6));
  tail.rotation.x = -0.4; g.add(tail);
  const bar = makeHealthBar(1.7); bar.position.set(0, 2.7, 0); g.add(bar);
  return { group: g, body, head, horn, legs, tail, bar, hitRadius: 1.35, hitY: 1.25, height: 2.4 };
}

export function createBossMesh(theme) {
  const c = basePalette(theme).boss;
  const g = new THREE.Group();
  const bodyMat = flatMat(c.body, { roughness: 0.75 });
  const trim = flatMat(c.trim, { roughness: 0.7, metalness: 0.35 });
  const metal = flatMat(0x3d424d, { metalness: 0.55, roughness: 0.4 });
  const glow = glowMat(c.glow, 2.2);
  const eye = glowMat(0xffd23e, 2.4);
  const crateMat = new THREE.MeshStandardMaterial({ map: crateTexture('#9b4a2e', '#ffcf3e', 'BOOM'), roughness: 0.8 });
  // Medals on the chest
  const torso = group(0, 2.85, 0);
  const chest = box(3.0, 1.9, 1.7, crateMat, 0, 0, 0); torso.add(chest);
  torso.add(box(3.2, 0.34, 1.9, trim, 0, 0.84, 0));
  torso.add(box(3.1, 0.26, 1.82, trim, 0, -0.92, 0));
  // glowing reactor core
  const core = sphere(0.42, glow, 0, 0.1, 0.9, 1, 1, 0.45, 10); torso.add(core);
  const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.08, 6, 18), eye);
  coreRing.position.set(0, 0.1, 0.86); torso.add(coreRing);
  torso.add(box(0.5, 0.3, 0.08, eye, -0.95, 0.35, 0.87));
  torso.add(box(0.5, 0.3, 0.08, eye, 0.95, 0.35, 0.87));
  // head: monitor with a glowing face
  const head = group(0, 1.42, 0.1);
  head.add(box(1.15, 0.92, 0.95, metal, 0, 0, 0));
  head.add(box(1.3, 0.18, 1.05, trim, 0, 0.5, -0.05));
  const screenMat = new THREE.MeshStandardMaterial({ map: ROBOT_FACE_TEXTURE, roughness: 0.45, emissive: 0x330000, emissiveIntensity: 0.8 });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.7), screenMat); screen.position.set(0, 0, 0.481); head.add(screen);
  // crowning antenna / smokestack
  head.add(cyl(0.08, 0.12, 0.7, metal, 0.4, 0.85, -0.1, 8));
  head.add(sphere(0.11, glow, 0.4, 1.22, -0.1, 1, 1, 1, 6));
  torso.add(head);
  // shoulder pauldrons
  const shoulderR = group(-1.75, 0.62, 0), shoulderL = group(1.75, 0.62, 0);
  for (const s of [shoulderR, shoulderL]) {
    s.add(box(1.0, 0.75, 1.3, bodyMat, 0, 0, 0));
    s.add(box(1.08, 0.2, 1.4, trim, 0, 0.32, 0));
    s.add(box(0.2, 0.3, 1.1, glow, 0, -0.1, 0));
    torso.add(s);
  }
  // right arm: giant hammer
  const armR = group(-1.95, 0.3, 0);
  armR.add(box(0.75, 1.35, 0.8, bodyMat, 0, -0.7, 0));
  armR.add(box(0.9, 0.5, 0.95, trim, 0, -1.35, 0));
  const hammer = group(0, -1.85, 0.15);
  hammer.add(cyl(0.16, 0.16, 1.5, metal, 0, 0, 0, 8));
  hammer.add(cyl(0.55, 0.55, 0.9, trim, 0, -0.8, 0, 10));
  hammer.add(cyl(0.6, 0.6, 0.14, glow, 0, -0.47, 0, 10));
  armR.add(hammer);
  torso.add(armR);
  // left arm: triple cannon
  const armL = group(1.95, 0.3, 0);
  armL.add(box(0.75, 1.35, 0.8, bodyMat, 0, -0.7, 0));
  armL.add(box(0.9, 0.5, 0.95, trim, 0, -1.35, 0));
  const cannon = group(0, -1.75, 0.35);
  for (const [x, y] of [[0, 0], [-0.28, -0.25], [0.28, -0.25]]) {
    const b = cyl(0.14, 0.16, 1.35, metal, x, y, 0.55, 8); b.rotation.x = PI / 2; cannon.add(b);
    const mouth = cyl(0.19, 0.19, 0.14, glow, x, y, 1.2, 8); mouth.rotation.x = PI / 2; cannon.add(mouth);
  }
  armL.add(cannon);
  torso.add(armL);
  const cannonMuzzle = new THREE.Object3D(); cannonMuzzle.position.set(0, -1.75, 1.4); armL.add(cannonMuzzle);
  g.add(torso);
  // legs
  const legR = group(-0.95, 1.9, 0), legL = group(0.95, 1.9, 0);
  for (const [lg] of [[legR], [legL]]) {
    lg.add(box(0.9, 0.9, 1.0, metal, 0, -0.45, 0));
    lg.add(box(1.05, 1.0, 1.15, trim, 0, -1.35, 0.05));
    lg.add(box(1.2, 0.3, 1.55, bodyMat, 0, -1.8, 0.12));
    g.add(lg);
  }
  const bar = makeHealthBar(4.4); bar.position.set(0, 5.6, 0); bar.visible = false; g.add(bar);
  return { group: g, torso, head, core, coreRing, armR, armL, shoulderR, shoulderL, legR, legL, hammer, cannon, cannonMuzzle, bar, hitRadius: 2.5, hitY: 2.7, height: 5.3 };
}

// ---------------------------------------------------------------- health bar
export function makeHealthBar(width = 1) {
  const g = new THREE.Group();
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.12), new THREE.MeshBasicMaterial({ color: 0x0b0e14, transparent: true, opacity: 0.8, depthTest: false, depthWrite: false }));
  bg.renderOrder = 20; g.add(bg);
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.04, 0.075), new THREE.MeshBasicMaterial({ color: 0xff5a3c, depthTest: false, depthWrite: false }));
  fill.position.z = 0.001; fill.renderOrder = 21; g.add(fill);
  g.userData = { fill, width: width - 0.04 };
  g.visible = false;
  return g;
}
export function setHealthBar(bar, pct) {
  if (!bar) return;
  bar.visible = pct < 0.999 && pct > 0;
  const f = bar.userData.fill;
  f.scale.x = Math.max(0.001, pct);
  f.position.x = -(bar.userData.width * (1 - pct)) / 2;
  f.material.color.setHex(pct > 0.5 ? 0x8bf06a : pct > 0.25 ? 0xffcf3e : 0xff5a3c);
}

// ===========================================================================
// COLLECTIBLES / PICKUPS
// ===========================================================================
export function createStarMesh(color = 0xffd24a) {
  const shape = new THREE.Shape();
  const spikes = 5, outer = 0.62, inner = 0.27;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -PI / 2 + (i * PI) / spikes;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: true, bevelSize: 0.055, bevelThickness: 0.055, bevelSegments: 2, curveSegments: 1 });
  geo.center();
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55, metalness: 0.35, roughness: 0.28, flatShading: true });
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true;
  const g = new THREE.Group(); g.add(mesh);
  const glow = glowSprite('#ffd24a', 1.8, 0.3); g.add(glow);
  return g;
}

export function createDogTagMesh() {
  const g = new THREE.Group();
  const gold = flatMat(0xffd35a, { metalness: 0.65, roughness: 0.28, emissive: 0x6b4a00, emissiveIntensity: 0.35 });
  const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 20), gold);
  tag.rotation.x = PI / 2; tag.scale.set(0.78, 1.0, 1.25); tag.castShadow = true; g.add(tag);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.022, 6, 12), gold);
  ring.position.y = 0.34; g.add(ring);
  const stamp = box(0.045, 0.2, 0.02, flatMat(0x4a3a12, { roughness: 0.9 }), 0, -0.06, 0.055); g.add(stamp);
  const glow = glowSprite('#ffcf3e', 1.0, 0.35); g.add(glow);
  return g;
}

export function createMedkitMesh() {
  const g = new THREE.Group();
  const white = flatMat(0xf4efe2, { roughness: 0.65 });
  g.add(box(0.46, 0.34, 0.36, white, 0, 0, 0));
  g.add(box(0.24, 0.08, 0.02, flatMat(0xe33b2c), 0, 0.02, 0.185));
  g.add(box(0.08, 0.24, 0.02, flatMat(0xe33b2c), 0, 0.02, 0.185));
  g.add(box(0.3, 0.08, 0.06, flatMat(0x9e9787), 0, 0.2, 0));
  return g;
}

export function createGrenadePickupMesh() {
  const g = new THREE.Group();
  g.add(box(0.44, 0.32, 0.36, flatMat(0x3f5a3a, { roughness: 0.8 }), 0, 0, 0));
  g.add(box(0.46, 0.06, 0.38, flatMat(0xffcf3e), 0, 0.18, 0));
  g.add(sphere(0.11, flatMat(0x1d2a1a), 0, 0.26, 0, 1, 1, 1, 8));
  return g;
}

// Ammo crate used as decor + as a pickup source for grenades/health.
export function createSupplyCrateMesh(accent = '#ff5a2c') {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: crateTexture('#b97a44', accent, 'SUPPLY'), roughness: 0.85 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), mat); m.position.y = 0.7; m.castShadow = true; m.receiveShadow = true;
  g.add(m);
  return g;
}
