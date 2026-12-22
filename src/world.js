// ---------------------------------------------------------------------------
// World builder: sky, climate effects, platforms, landmarks, stars and tags.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import {
  groundTopTexture, groundSideTexture, crateTexture, metalTexture, woodTexture,
  glowTexture, softCircleTexture, beamTexture, textTexture, TAU
} from './textures.js';
import { createStarMesh, createDogTagMesh, glowSprite, createSupplyCrateMesh } from './models.js';
import { LEVELS, THEMES, platformTopAt } from './levels.js';

const PI = Math.PI;
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.88, metalness: 0.05, flatShading: true, ...extra });
const emat = (color, intensity = 1.5, extra = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.45, ...extra });
const boxMesh = (w, h, d, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
};
const cylMesh = (r1, r2, h, material, x = 0, y = 0, z = 0, seg = 8) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), material);
  m.position.set(x, y, z); m.castShadow = true; return m;
};
const coneMesh = (r, h, material, x = 0, y = 0, z = 0, seg = 7) => {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), material);
  m.position.set(x, y, z); m.castShadow = true; return m;
};
const sphMesh = (r, material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 8) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)), material);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; return m;
};
const dodeca = (r, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), material);
  m.position.set(x, y, z); m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3); m.castShadow = true; m.receiveShadow = true; return m;
};
const groupAt = (x, y, z, rot = 0, s = 1) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; g.scale.setScalar(s); return g; };
function seeded(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }
const cloneTex = (t, rx, ry) => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(rx, ry); return c; };

// ===========================================================================
// SKY + WATER
// ===========================================================================
function createSky(theme, opts = {}) {
  const group = new THREE.Group();
  const uniforms = {
    topColor: { value: new THREE.Color(theme.skyTop) },
    horizonColor: { value: new THREE.Color(theme.skyHorizon) },
    bottomColor: { value: new THREE.Color(theme.skyBottom) }
  };
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 topColor; uniform vec3 horizonColor; uniform vec3 bottomColor; varying vec3 vDir;
      void main(){
        float h = normalize(vDir).y;
        vec3 col = mix(horizonColor, topColor, smoothstep(0.0, 0.55, h));
        col = mix(col, bottomColor, smoothstep(0.0, -0.35, h));
        // warm glow near the horizon
        float glow = pow(max(0.0, 1.0 - abs(h)), 8.0) * 0.16;
        col += vec3(1.0, 0.75, 0.5) * glow;
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(420, 24, 16), material);
  dome.renderOrder = -10; group.add(dome);

  // star field for night / dusk sectors
  if (opts.stars !== false) {
    const count = 360;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const rng = seeded(500 + (theme.id || 'x').length * 37);
    for (let i = 0; i < count; i++) {
      const a = rng() * TAU, e = Math.asin(0.08 + rng() * 0.92);
      const r = 360;
      pos[i * 3] = Math.cos(a) * Math.cos(e) * r;
      pos[i * 3 + 1] = Math.sin(e) * r;
      pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
      const b = 0.55 + rng() * 0.45;
      col[i * 3] = b; col[i * 3 + 1] = b; col[i * 3 + 2] = b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, fog: false, toneMapped: false }));
    pts.renderOrder = -9; group.add(pts);
  }
  // Sun / moon
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(theme.sunColor), color: theme.sunColor, transparent: true, opacity: 0.95, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  sun.position.set(theme.sunPos[0] * 3.2, theme.sunPos[1] * 3.2 + 20, theme.sunPos[2] * 3.2);
  sun.scale.setScalar(70); group.add(sun);
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(7.5, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff3d0', fog: false, toneMapped: false }));
  sunDisc.position.copy(sun.position); group.add(sunDisc);
  return { group, uniforms, sun };
}

function createWater(theme) {
  const w = theme.water;
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      time: { value: 0 }, speed: { value: w.speed },
      colorA: { value: new THREE.Color(w.a) }, colorB: { value: new THREE.Color(w.b) },
      colorC: { value: new THREE.Color(w.c) }, emissiveColor: { value: new THREE.Color(w.emissive || '#000000') }
    }
  ]);
  const material = new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: false,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 vWorld;
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float time; uniform float speed; uniform vec3 colorA; uniform vec3 colorB; uniform vec3 colorC; uniform vec3 emissiveColor;
      varying vec3 vWorld;
      void main(){
        float t = time * speed;
        float w1 = sin(vWorld.x * 0.22 + t * 1.1) + sin(vWorld.z * 0.31 - t * 0.8);
        float w2 = sin((vWorld.x + vWorld.z) * 0.73 + t * 1.5) + sin(vWorld.x * 0.5 - vWorld.z * 0.4 - t * 0.6);
        vec3 col = mix(colorA, colorB, clamp(0.5 + 0.26 * w1, 0.0, 1.0));
        float streak = smoothstep(0.72, 1.0, 0.5 + 0.5 * sin(vWorld.x * 0.13 + vWorld.z * 0.57 + t * 0.9) + 0.14 * w2);
        col = mix(col, colorC, streak * 0.55);
        col += emissiveColor * (0.16 + 0.1 * w2) * (0.6 + 0.4 * sin(vWorld.z * 0.1 + t * 0.5));
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }`
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(700, 700, 1, 1), material);
  mesh.rotation.x = -PI / 2; mesh.position.y = w.y; mesh.receiveShadow = false; mesh.renderOrder = -2;
  return { mesh, material };
}

// ===========================================================================
// AMBIENT PARTICLES
// ===========================================================================
class AmbientParticles {
  constructor(scene, mode, theme) {
    this.mode = mode; this.scene = scene;
    let count = 260, size = 0.3, color = [1, 1, 1], additive = false, opacity = 0.85;
    if (mode === 'snow') { count = 520; size = 0.34; color = [0.92, 0.97, 1]; opacity = 0.9; }
    if (mode === 'leaves') { count = 110; size = 0.28; color = [1, 0.92, 0.6]; additive = false; opacity = 0.8; }
    if (mode === 'fireflies') { count = 130; size = 0.42; color = [0.5, 1, 0.9]; additive = true; }
    if (mode === 'embers') { count = 320; size = 0.24; color = [1, 0.55, 0.2]; additive = true; }
    this.count = count; this.size = size; this.additive = additive; this.baseColors = color;
    const pos = new Float32Array(count * 3);
    const cols = new Float32Array(count * 3);
    this.vel = [];
    const rng = seeded(777 + mode.length * 11);
    this.rng = rng;
    for (let i = 0; i < count; i++) this._reset(pos, cols, i, rng, true);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    this.geo = geo;
    this.tex = softCircleTexture('#ffffff');
    this.mat = new THREE.PointsMaterial({
      size, map: this.tex, vertexColors: true, transparent: true, opacity, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true, alphaTest: 0.02, fog: false, toneMapped: false
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false; this.points.renderOrder = 4;
    scene.add(this.points);
    this._col = new THREE.Color();
  }
  _reset(pos, cols, i, rng, initial = false) {
    const mode = this.mode;
    const x = (rng() - 0.5) * 100;
    const z = (rng() - 0.5) * 100;
    let y;
    if (mode === 'embers') y = initial ? rng() * 26 - 2 : -2.5 - rng() * 3;
    else if (mode === 'fireflies') y = 0.5 + rng() * 9;
    else y = initial ? rng() * 34 : 16 + rng() * 24;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    const v = mode === 'snow' ? [-0.7 - rng() * 0.7, -1.5 - rng() * 1.7, 0.2 + rng() * 0.5]
      : mode === 'leaves' ? [0.5 + rng() * 0.9, -0.5 - rng() * 0.8, -0.2 + rng() * 0.7]
      : mode === 'fireflies' ? [(rng() - 0.5) * 1.2, (rng() - 0.5) * 0.5, (rng() - 0.5) * 1.2]
      : [(rng() - 0.5) * 0.9, 1.3 + rng() * 2.0, (rng() - 0.5) * 0.9];
    this.vel[i] = v;
    const c = this.baseColors; const b = 0.65 + rng() * 0.35;
    const extra = mode === 'fireflies' && rng() > 0.6 ? [1, 0.45, 0.85] : mode === 'leaves' && rng() > 0.6 ? [0.6, 0.85, 0.45] : c;
    cols[i * 3] = extra[0] * b; cols[i * 3 + 1] = extra[1] * b; cols[i * 3 + 2] = extra[2] * b;
  }
  update(dt, time) {
    const pos = this.geo.attributes.position.array, cols = this.geo.attributes.color.array;
    const rng = this.rng;
    for (let i = 0; i < this.count; i++) {
      const v = this.vel[i];
      let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      if (this.mode === 'fireflies') {
        x += (v[0] + Math.sin(time * 0.7 + i * 2.3) * 0.5) * dt;
        y += (v[1] + Math.sin(time * 1.1 + i * 1.7) * 0.3) * dt;
        z += (v[2] + Math.cos(time * 0.6 + i * 1.3) * 0.5) * dt;
        if (y < 0.4) v[1] = Math.abs(v[1]); if (y > 10) v[1] = -Math.abs(v[1]);
        if (x < -48) x = 48; if (x > 48) x = -48; if (z < -48) z = 48; if (z > 48) z = -48;
      } else if (this.mode === 'embers') {
        x += (v[0] + Math.sin(time * 1.5 + i) * 0.4) * dt;
        y += v[1] * dt; z += (v[2] + Math.cos(time * 1.2 + i * 0.8) * 0.4) * dt;
        if (y > 27 || x < -50 || x > 50 || z < -50 || z > 50) { this._reset(pos, cols, i, rng); continue; }
      } else {
        x += (v[0] + (this.mode === 'snow' ? Math.sin(time + i) * 0.3 : 0)) * dt;
        y += v[1] * dt; z += v[2] * dt;
        if (y < -2) { this._reset(pos, cols, i, rng); }
        if (x > 52) x = -52; if (x < -52) x = 52; if (z > 52) z = -52; if (z < -52) z = 52;
      }
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      if (this.mode === 'embers' || this.mode === 'fireflies') {
        const fl = 0.6 + 0.4 * Math.sin(time * 3.2 + i * 1.9);
        const base = this.mode === 'embers' ? [1, 0.5, 0.16] : [0.5, 1, 0.9];
        cols[i * 3] = base[0] * fl; cols[i * 3 + 1] = base[1] * fl; cols[i * 3 + 2] = base[2] * fl;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    if (this.mode === 'embers' || this.mode === 'fireflies') this.geo.attributes.color.needsUpdate = true;
  }
}

// ===========================================================================
// PLATFORM MESHES
// ===========================================================================
function makeTextureBank(theme) {
  const bank = {};
  bank.groundTop = groundTopTexture(theme.topStyle, theme);
  bank.groundSide = groundSideTexture(theme.sideStyle, theme);
  bank.crate = crateTexture(theme.crateBase, theme.accent, 'BOX');
  bank.metal = metalTexture(theme.metalBase, theme.accent);
  bank.wood = woodTexture(theme.woodBase);
  bank.templeTop = groundTopTexture('temple', { ...theme, topBase: '#282a4a', topAlt: '#171a30', topLine: '#0e1020', glow: theme.accent2 || '#39f5dc' });
  bank.templeSide = groundSideTexture('stone', { ...theme, sideBase: '#272742', sideAlt: '#12121f' });
  bank.hazardTop = groundTopTexture('hazard', { topBase: '#2a2b31', topAlt: theme.accent, topLine: '#111' });
  return bank;
}

function makeMaterial(tex, rx, ry, opts = {}) {
  const map = cloneTex(tex, rx, ry);
  return new THREE.MeshStandardMaterial({
    map, color: opts.color ?? 0xffffff, roughness: opts.roughness ?? 0.9, metalness: opts.metalness ?? 0.02,
    flatShading: false, emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.emissiveIntensity ?? 0
  });
}

function buildPlatform(p, theme, bank) {
  const g = new THREE.Group();
  const h = p.h, w = p.w, d = p.d;
  let rxTop = Math.max(0.5, w / 5), rzTop = Math.max(0.5, d / 5);
  if (p.kind === 'crate') { rxTop = 1; rzTop = 1; }
  if (p.kind === 'ground') {
    const lipH = 0.26, bodyH = Math.max(0.2, h - lipH);
    const topMat = makeMaterial(bank.groundTop, rxTop, rzTop, { roughness: 0.95 });
    const lipMat = makeMaterial(bank.groundSide, Math.max(0.5, w / 4), 0.25, { roughness: 0.9 });
    const bodyMat = makeMaterial(bank.groundSide, Math.max(0.5, w / 4), Math.max(0.5, bodyH / 2.6), { roughness: 0.95 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, lipH, d), [lipMat, lipMat, topMat, bodyMat, lipMat, lipMat]);
    slab.position.y = p.top - lipH / 2; slab.castShadow = true; slab.receiveShadow = true; g.add(slab);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w * 0.985, bodyH, d * 0.985), bodyMat);
    body.position.y = p.top - lipH - bodyH / 2; body.castShadow = true; body.receiveShadow = true; g.add(body);
    // little rocky underside in the theme's side colour
    const underside = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, Math.min(1.4, bodyH * 0.5), d * 0.82), lipMat);
    underside.position.y = p.top - h - 0.35; underside.castShadow = true; g.add(underside);
  } else {
    const bankMap = p.kind === 'crate' ? bank.crate : p.kind === 'metal' ? bank.metal : p.kind === 'wood' ? bank.wood : p.kind === 'temple' ? bank.templeTop : bank.hazardTop;
    const sideMap = p.kind === 'crate' ? bank.crate : p.kind === 'metal' ? bank.metal : p.kind === 'wood' ? bank.wood : p.kind === 'temple' ? bank.templeSide : bank.metal;
    const topMat = makeMaterial(bankMap, rxTop, rzTop, { roughness: p.kind === 'metal' ? 0.55 : 0.9, metalness: p.kind === 'metal' ? 0.4 : 0.03, color: p.kind === 'wood' ? 0xffffff : 0xffffff });
    const sideMat = p.kind === 'crate' ? makeMaterial(sideMap, 1, 1, { roughness: 0.85 }) : makeMaterial(sideMap, Math.max(0.5, w / 4), Math.max(0.5, h / 3), { roughness: 0.85, metalness: p.kind === 'metal' ? 0.35 : 0.03 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
    m.position.y = p.top - h / 2; m.castShadow = true; m.receiveShadow = true; g.add(m);
    if (p.kind === 'crate') {
      // small trim planks make the crate read as a chunky box
      const trim = mat(0x3a2a1c, { roughness: 0.95 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const post = boxMesh(0.18, h * 0.96, 0.18, trim, sx * (w / 2 - 0.09), p.top - h / 2, sz * (d / 2 - 0.09));
        g.add(post);
      }
    }
    if (p.kind === 'metal') {
      const beamMat = mat(theme.accent, { roughness: 0.6, metalness: 0.3 });
      for (const sx of [-1, 1]) {
        const rail = boxMesh(0.16, 0.2, d, beamMat, sx * (w / 2 - 0.08), p.top + 0.06, 0);
        rail.castShadow = false; g.add(rail);
      }
    }
  }
  return g;
}

// ===========================================================================
// LANDMARKS
// ===========================================================================
function makePalm(x, z, y, s, rot, swayers) {
  const g = groupAt(x, y, z, rot, s);
  const bark = mat(0x8a5d36, { roughness: 0.95 });
  const bark2 = mat(0x6f4728, { roughness: 0.95 });
  const leaf = mat(0x3c9d4f, { roughness: 0.85 });
  const leaf2 = mat(0x2e7f44, { roughness: 0.85 });
  let px = 0, py = 0, pz = 0;
  for (let i = 0; i < 6; i++) {
    const seg = cylMesh(0.22 - i * 0.015, 0.26 - i * 0.015, 1.05, i % 2 ? bark : bark2, px, py + 0.5, pz, 7);
    seg.rotation.z = 0.05 * i; seg.rotation.x = 0.06 * i; g.add(seg);
    py += 0.98; px += 0.10 + i * 0.035; pz += 0.03;
  }
  const crown = new THREE.Group(); crown.position.set(px, py + 0.1, pz);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.25;
    const leafGroup = new THREE.Group(); leafGroup.rotation.y = a;
    const frond = sphMesh(0.3, i % 2 ? leaf : leaf2, 1.3, 0.12, 0, 1.0, 0.16, 3.5, 7);
    frond.rotation.x = 0.25 + (i % 2) * 0.18; frond.rotation.z = -0.25;
    frond.castShadow = true;
    leafGroup.add(frond); crown.add(leafGroup);
  }
  for (let i = 0; i < 3; i++) crown.add(sphMesh(0.17, mat(0x5b3b1f, { roughness: 0.9 }), Math.cos(i * 2.1) * 0.25, -0.18, Math.sin(i * 2.1) * 0.25));
  g.add(crown);
  if (swayers) swayers.push({ obj: crown, kind: 'palm', phase: x * 0.3 + z * 0.2, amp: 0.035 });
  return g;
}

function makeFlag(x, y, z, color, swayers) {
  const g = groupAt(x, y, z, 0, 1);
  g.add(cylMesh(0.05, 0.06, 3.2, mat(0xd9d3c4, { metalness: 0.3 }), 0, 1.6, 0, 6));
  g.add(sphMesh(0.11, mat(0xffcf3e, { metalness: 0.5 }), 0, 3.25, 0, 1, 1, 1, 8));
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.85, 6, 3), mat(color, { side: THREE.DoubleSide, roughness: 0.8 }));
  cloth.position.set(0.78, 2.65, 0); cloth.rotation.y = 0.12; cloth.castShadow = true;
  g.add(cloth);
  if (swayers) swayers.push({ obj: cloth, kind: 'flag', phase: x + z, amp: 0.16, baseY: 2.65, baseX: 0.78, mesh: true });
  return g;
}

function makeLighthouse(x, z, y, s) {
  const g = groupAt(x, y, z, 0.2, s);
  const white = mat(0xf2ead8, { roughness: 0.85 });
  const red = mat(0xe24a2e, { roughness: 0.8 });
  const dark = mat(0x29303b, { roughness: 0.7, metalness: 0.3 });
  g.add(cylMesh(2.3, 2.7, 0.6, mat(0x8e8576), 0, 0.3, 0, 10));
  let yy = 0.6;
  for (let i = 0; i < 5; i++) {
    const r1 = 1.75 - i * 0.13, r2 = 1.88 - i * 0.13;
    g.add(cylMesh(r1, r2, 1.9, i % 2 ? red : white, 0, yy + 0.95, 0, 12));
    yy += 1.9;
  }
  g.add(cylMesh(1.4, 1.55, 0.28, dark, 0, yy + 0.14, 0, 12));
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.add(cylMesh(0.045, 0.045, 0.75, dark, Math.cos(a) * 1.35, yy + 0.62, Math.sin(a) * 1.35, 5)); }
  const rail = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.05, 6, 20), dark); rail.rotation.x = PI / 2; rail.position.y = yy + 1.0; g.add(rail);
  const lamp = cylMesh(0.8, 0.92, 1.25, emat(0xffe28a, 2.3, { transparent: true, opacity: 0.92, roughness: 0.2 }), 0, yy + 0.9, 0, 10); g.add(lamp);
  g.add(coneMesh(1.15, 1.0, red, 0, yy + 2.02, 0, 10));
  g.add(cylMesh(0.05, 0.05, 0.6, dark, 0, yy + 2.75, 0, 6));
  const glow = glowSprite('#ffe28a', 6, 0.55); glow.position.set(0, yy + 0.9, 0.5); g.add(glow);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(2.4, 24, 14, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe7a0', transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  beam.position.set(0, yy + 0.95, 8); beam.rotation.x = PI / 2 - 0.1; g.add(beam);
  g.userData.beam = beam;
  return g;
}

function makePine(x, z, y, s, rot) {
  const g = groupAt(x, y, z, rot, s);
  const trunk = mat(0x5b3a24, { roughness: 0.95 });
  const green = mat(0x245840, { roughness: 0.9 });
  const green2 = mat(0x1d4836, { roughness: 0.9 });
  const snow = mat(0xf3fbff, { roughness: 0.8 });
  g.add(cylMesh(0.24, 0.34, 2.2, trunk, 0, 1.1, 0, 7));
  let yy = 1.5, r = 1.7;
  for (let i = 0; i < 5; i++) {
    g.add(coneMesh(r, 1.65, i % 2 ? green : green2, 0, yy + 0.5, 0, 7));
    g.add(coneMesh(r * 0.72, 0.55, snow, 0, yy + 0.95, 0, 7));
    yy += 0.95; r *= 0.78;
  }
  return g;
}

function makeSnowman(x, z, y, s, rot) {
  const g = groupAt(x, y, z, rot, s);
  const white = mat(0xf4fbff, { roughness: 0.85 });
  g.add(sphMesh(0.75, white, 0, 0.7, 0, 1, 1, 1, 10));
  g.add(sphMesh(0.52, white, 0, 1.62, 0, 1, 1, 1, 10));
  g.add(sphMesh(0.37, white, 0, 2.28, 0, 1, 1, 1, 10));
  const coal = mat(0x181a1f);
  for (const sx of [-0.12, 0.12]) g.add(sphMesh(0.045, coal, sx, 2.35, 0.335, 1, 1, 1, 6));
  const nose = coneMesh(0.06, 0.36, mat(0xff8a2a), 0, 2.26, 0.52, 6); nose.rotation.x = PI / 2; g.add(nose);
  for (let i = 0; i < 3; i++) g.add(sphMesh(0.045, coal, 0, 1.42 + i * 0.18, 0.5, 1, 1, 1, 6));
  const stick = mat(0x4a3020);
  for (const sx of [-1, 1]) { const arm = boxMesh(0.9, 0.05, 0.05, stick, sx * 0.78, 1.75, 0); arm.rotation.z = sx * 0.45; g.add(arm); }
  const hat = groupAt(0, 2.58, 0, 0, 1);
  hat.add(cylMesh(0.42, 0.42, 0.05, mat(0x22252b), 0, 0, 0, 10));
  hat.add(cylMesh(0.24, 0.27, 0.42, mat(0x22252b), 0, 0.23, 0, 10));
  hat.add(cylMesh(0.285, 0.285, 0.08, mat(0xff5a2c), 0, 0.12, 0, 10));
  g.add(hat);
  // festive scarf
  const scarf = cylMesh(0.35, 0.37, 0.16, emat(0xff4d6d, 0.25, { roughness: 0.8 }), 0, 1.95, 0, 10); g.add(scarf);
  return g;
}

function makeRadar(x, z, y, s, rot) {
  const g = groupAt(x, y, z, rot, s);
  const metal = mat(0x6f7c8d, { metalness: 0.45, roughness: 0.45 });
  const dark = mat(0x2b323e, { metalness: 0.4, roughness: 0.5 });
  g.add(boxMesh(2.4, 0.4, 2.4, mat(0xd7e4ee), 0, 0.2, 0));
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const leg = cylMesh(0.07, 0.09, 4.2, metal, sx * 0.8 * 0.55, 2.2, sz * 0.8 * 0.55, 5);
    leg.rotation.z = -sx * 0.2; leg.rotation.x = sz * 0.2; g.add(leg);
  }
  g.add(boxMesh(1.8, 0.22, 1.8, dark, 0, 4.2, 0));
  const dishPivot = new THREE.Group(); dishPivot.position.set(0, 4.6, 0);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(1.35, 14, 8, 0, TAU, 0, 1.1), metal);
  dish.scale.set(1, 0.55, 1); dish.rotation.x = -1.15; dish.position.y = 1.0; dish.castShadow = true; dishPivot.add(dish);
  dishPivot.add(cylMesh(0.05, 0.05, 1.6, dark, 0, 1.25, 0.75, 5));
  dishPivot.add(sphMesh(0.1, emat(0xff4d3a, 2.2), 0, 2.05, 0.75, 1, 1, 1, 6));
  g.add(dishPivot);
  g.userData.spin = dishPivot;
  const glow = glowSprite('#59e1ff', 2.2, 0.3); glow.position.set(0, 5.2, 0); g.add(glow);
  return g;
}

function makeIceSpike(x, z, y, s) {
  const g = groupAt(x, y, z, x * 0.7, s);
  const ice = new THREE.MeshStandardMaterial({ color: 0xa8e2ff, emissive: 0x2a88cc, emissiveIntensity: 0.45, roughness: 0.25, metalness: 0.1, flatShading: true, transparent: true, opacity: 0.9 });
  const ice2 = ice.clone(); ice2.color.set(0xd9f3ff); ice2.emissiveIntensity = 0.3;
  const heights = [2.6, 1.7, 1.2, 0.8];
  heights.forEach((h, i) => {
    const m = coneMesh(0.34 + i * 0.08, h, i % 2 ? ice : ice2, (i % 2 ? -1 : 1) * (0.25 + i * 0.22), h / 2, (i - 1) * 0.25, 5);
    m.rotation.z = (i % 2 ? 1 : -1) * (0.12 + i * 0.05); m.rotation.x = (i % 2 ? -1 : 1) * 0.08; g.add(m);
  });
  return g;
}

function makeCrashedPlane(x, z, y, rot, s) {
  const g = groupAt(x, y, z, rot, s);
  const hull = mat(0x7d94aa, { metalness: 0.4, roughness: 0.55 });
  const hull2 = mat(0x5b7188, { metalness: 0.4, roughness: 0.6 });
  const dark = mat(0x2a323d, { metalness: 0.4, roughness: 0.5 });
  const red = mat(0xff4d6d, { roughness: 0.7 });
  const snow = mat(0xf3fbff, { roughness: 0.85 });
  const fus = boxMesh(9.2, 1.5, 3.0, hull, 0, 0.75, 0); g.add(fus);
  g.add(boxMesh(9.6, 0.28, 2.0, hull2, 0, 1.55, 0));
  g.add(boxMesh(7.2, 0.25, 3.05, red, 0, 0.72, 0));
  // cockpit
  g.add(boxMesh(1.5, 0.75, 2.2, dark, 3.9, 1.35, 0));
  g.add(boxMesh(0.25, 0.55, 2.3, hull, 4.65, 1.25, 0));
  // wings (mostly visual, swept back)
  for (const sz of [-1, 1]) {
    const wing = boxMesh(4.0, 0.3, 5.8, hull2, -0.8, 0.55, sz * 3.9);
    wing.rotation.x = sz * 0.06; g.add(wing);
    const stripe = boxMesh(4.05, 0.08, 0.7, red, -0.8, 0.73, sz * 4.4); g.add(stripe);
    const engine = cylMesh(0.55, 0.6, 2.3, dark, -1.1, 0.35, sz * 3.1, 10); engine.rotation.x = PI / 2; g.add(engine);
    const snowPile = sphMesh(1.4, snow, -1.2, 0.85, sz * 4.8, 1.0, 0.24, 1.1, 8); g.add(snowPile);
  }
  // tail
  const fin = boxMesh(1.7, 2.8, 0.25, hull2, -4.2, 2.1, 0); fin.rotation.z = 0.22; g.add(fin);
  g.add(boxMesh(0.26, 2.4, 0.25, red, -4.0, 2.45, 0));
  const tailW = boxMesh(1.1, 0.2, 3.2, hull2, -4.3, 1.35, 0); g.add(tailW);
  // broken cargo door + snow
  g.add(boxMesh(2.0, 0.6, 0.4, dark, 2.2, 0.6, 1.5)); g.add(sphMesh(1.2, snow, 2.8, 1.55, 0.9, 1.1, 0.2, 0.8, 8));
  g.add(sphMesh(1.5, snow, -2.4, 1.6, -0.6, 1.2, 0.22, 0.8, 8));
  return g;
}

function makeMushroom(x, z, y, s, color) {
  const g = groupAt(x, y, z, (x + z) * 0.2, s);
  const stemCol = 0xcdbfa8;
  const stem = mat(stemCol, { roughness: 0.85 });
  const cap = emat(new THREE.Color(color), 0.55, { roughness: 0.55 });
  const glowC = emat(new THREE.Color(color), 2.2, { roughness: 0.4 });
  const under = mat(0x2c1d36, { roughness: 0.9 });
  g.add(cylMesh(0.34, 0.52, 2.4, stem, 0, 1.2, 0, 8));
  g.add(cylMesh(0.8, 0.5, 0.24, under, 0, 2.4, 0, 12));
  const capMesh = sphMesh(1.35, cap, 0, 2.52, 0, 1.0, 0.62, 1.0, 12); g.add(capMesh);
  for (let i = 0; i < 7; i++) {
    const a = i * 1.9, rr = 0.5 + (i % 3) * 0.22;
    g.add(sphMesh(0.12 + (i % 2) * 0.06, glowC, Math.cos(a) * rr, 3.03 + (i % 3) * 0.08, Math.sin(a) * rr, 1, 0.35, 1, 7));
  }
  const tip = new THREE.Group(); tip.position.set(0, 0, 0); tip.add(glowSprite(color, 5.0 * s, 0.34)); tip.position.y = 2.9; g.add(tip);
  return g;
}

function makeNeonSign(x, z, y, rot, text, sub, color, w = 5) {
  const g = groupAt(x, y, z, rot, 1);
  const dark = mat(0x1a1b28, { metalness: 0.3, roughness: 0.6 });
  g.add(boxMesh(w + 0.5, 1.5, 0.22, dark, 0, 3.2, 0));
  const tex = textTexture(text, { w: 768, h: 192, bg: '#0b0a18', color: '#fff6ff', accent: color, font: '700 62px Space Grotesk, Arial', sub, border: true });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.28), new THREE.MeshStandardMaterial({ map: tex, emissive: new THREE.Color(color), emissiveIntensity: 0.55, roughness: 0.5 }));
  board.position.set(0, 3.2, 0.13); g.add(board);
  for (const sx of [-1, 1]) g.add(cylMesh(0.09, 0.11, 2.6, dark, sx * (w * 0.35), 1.3, -0.05, 6));
  const glow = glowSprite(color, w * 0.9, 0.25); glow.position.set(0, 3.2, 0.4); g.add(glow);
  return g;
}

function makePipe(x, z, y, s, rot) {
  const g = groupAt(x, y, z, rot, s);
  const metal = mat(0x3d3a58, { metalness: 0.5, roughness: 0.45 });
  const metal2 = mat(0x59537a, { metalness: 0.5, roughness: 0.4 });
  const glow = emat(0x39f5dc, 1.8);
  g.add(cylMesh(0.32, 0.32, 3.2, metal, 0, 1.6, 0, 10));
  g.add(cylMesh(0.42, 0.42, 0.22, metal2, 0, 0.35, 0, 10));
  g.add(cylMesh(0.42, 0.42, 0.22, glow, 0, 1.1, 0, 10));
  g.add(cylMesh(0.4, 0.3, 0.5, metal, 0, 3.35, 0, 10));
  const arm = cylMesh(0.24, 0.24, 2.0, metal2, 0.85, 2.9, 0, 9); arm.rotation.z = PI / 2; g.add(arm);
  const armGlow = cylMesh(0.3, 0.3, 0.14, glow, 1.75, 2.9, 0, 9); armGlow.rotation.z = PI / 2; g.add(armGlow);
  const valve = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.07, 6, 14), metal2); valve.position.set(0, 1.8, 0.32); g.add(valve);
  return g;
}

function makeRootArch(x, z, y, w, h, color) {
  const g = groupAt(x, y, z, 0, 1);
  const root = mat(0x36304f, { roughness: 0.9 });
  const glow = emat(0x39f5dc, 1.8);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const c = cylMesh(0.24 - i * 0.03, 0.28 - i * 0.03, h / 3.4, i % 2 ? root : mat(0x2a2742, { roughness: 0.9 }), sx * (w / 2 - 0.4 - i * 0.12), (i + 0.5) * h / 4, 0, 7);
      c.rotation.z = sx * (0.1 + i * 0.08); g.add(c);
    }
  }
  const top = cylMesh(0.35, 0.35, w * 0.82, root, 0, h - 0.4, 0, 8); top.rotation.z = PI / 2; g.add(top);
  g.add(cylMesh(0.2, 0.2, w * 0.72, glow, 0, h - 0.7, 0.1, 6).rotateZ(PI / 2));
  for (let i = 0; i < 5; i++) {
    const l = cylMesh(0.04, 0.05, 0.8 + (i % 3) * 0.4, glow, -w * 0.34 + i * w * 0.17, h - 1.1 - (i % 2) * 0.25, 0.2, 5); g.add(l);
  }
  return g;
}

function makeLantern(x, z, y, color) {
  const g = groupAt(x, y, z, 0, 1);
  const dark = mat(0x1c1c2a, { metalness: 0.3, roughness: 0.6 });
  g.add(cylMesh(0.06, 0.08, 2.8, dark, 0, 1.4, 0, 6));
  g.add(boxMesh(0.5, 0.08, 0.08, dark, 0.22, 2.75, 0));
  g.add(sphMesh(0.22, emat(new THREE.Color(color), 2.1), 0.42, 2.55, 0, 1, 1.25, 1, 8));
  const glow = glowSprite(color, 1.8, 0.55); glow.position.set(0.42, 2.55, 0); g.add(glow);
  return g;
}

function makeShrine(x, z, y, s) {
  const g = groupAt(x, y, z, 0, s);
  const stone = mat(0x2d2d4e, { roughness: 0.8 });
  const teal = emat(0x39f5dc, 2.0);
  const pink = emat(0xff3fa4, 1.8);
  g.add(boxMesh(3.6, 0.4, 2.6, stone, 0, 0.2, 0));
  g.add(boxMesh(2.7, 0.4, 1.9, stone, 0, 0.6, 0));
  g.add(boxMesh(1.9, 0.4, 1.3, stone, 0, 1.0, 0));
  for (const sx of [-1, 1]) g.add(boxMesh(0.3, 2.2, 0.3, stone, sx * 1.15, 2.1, -0.5));
  g.add(boxMesh(2.6, 0.3, 0.4, stone, 0, 3.25, -0.5));
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), teal); crystal.position.set(0, 2.3, 0.1); crystal.scale.set(0.8, 1.5, 0.8); g.add(crystal);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 6, 20), pink); ring.position.set(0, 2.3, 0.1); ring.rotation.x = 0.5; g.add(ring);
  const glow = glowSprite('#39f5dc', 3.6, 0.35); glow.position.set(0, 2.4, 0.2); g.add(glow);
  g.userData.spin = crystal; g.userData.ring = ring;
  return g;
}

function makeCrane(x, z, y, s, rot) {
  const g = groupAt(x, y, z, rot, s);
  const steel = mat(0x4b4652, { metalness: 0.45, roughness: 0.5 });
  const steel2 = mat(0x2e2b35, { metalness: 0.4, roughness: 0.55 });
  const hazard = mat(0xff6a24, { roughness: 0.6 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(boxMesh(0.28, 10, 0.28, steel, sx * 1.2, 5, sz * 1.0));
  for (let i = 0; i < 4; i++) g.add(boxMesh(2.7, 0.2, 0.2, steel2, 0, 1.4 + i * 2.4, 0));
  g.add(boxMesh(3.4, 0.45, 2.6, steel, 0, 10.2, 0));
  const arm = boxMesh(12, 0.4, 0.5, steel, 4.2, 10.6, 0); g.add(arm);
  g.add(boxMesh(12.4, 0.12, 0.62, hazard, 4.2, 10.86, 0));
  g.add(boxMesh(0.14, 7.0, 0.14, steel2, 8.4, 7.0, 0));
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.1, 6, 12, PI * 1.4), steel); hook.position.set(8.4, 3.4, 0); hook.rotation.z = 0.8; g.add(hook);
  g.add(boxMesh(1.6, 1.2, 1.2, mat(0x3a3640, { metalness: 0.3 }), 0, 11.1, 0));
  g.add(sphMesh(0.16, emat(0xff5a1f, 2.4), 1.4, 11.4, 0, 1, 1, 1, 6));
  return g;
}

function makeFurnace(x, z, y, s, rot = 0) {
  const g = groupAt(x, y, z, rot, s);
  const metal = mat(0x3f3a3c, { metalness: 0.45, roughness: 0.55 });
  const metal2 = mat(0x554b48, { metalness: 0.4, roughness: 0.5 });
  const fire = emat(0xff6a24, 2.6);
  const hot = emat(0xffcf3e, 2.2);
  g.add(cylMesh(1.6, 1.85, 3.2, metal, 0, 1.6, 0, 10));
  g.add(cylMesh(1.72, 1.75, 0.35, metal2, 0, 3.25, 0, 10));
  const mouth = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.2), fire); mouth.position.set(0, 1.55, 1.74); g.add(mouth);
  g.add(boxMesh(1.6, 0.22, 0.3, metal2, 0, 2.25, 1.7));
  const chimney = cylMesh(0.35, 0.45, 3.0, metal2, -0.85, 4.7, -0.6, 8); g.add(chimney);
  g.add(cylMesh(0.46, 0.5, 0.25, hot, -0.85, 6.15, -0.6, 8));
  for (let i = 0; i < 3; i++) { const p = cylMesh(0.15, 0.15, 2.2, metal, 1.4, 1.2 + i * 0.55, 0.3, 7); p.rotation.z = PI / 2; g.add(p); }
  const glow = glowSprite('#ff7a2a', 3.6, 0.4); glow.position.set(0, 1.6, 2.0); g.add(glow);
  return g;
}

function makeGirder(x, z, y, s, rot = 0) {
  const g = groupAt(x, y, z, rot, s);
  const steel = mat(0x3d3a44, { metalness: 0.5, roughness: 0.5 });
  const hot = emat(0xff6a24, 1.6);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(boxMesh(0.22, 5.5, 0.22, steel, sx * 0.9, 2.75, sz * 0.7));
  for (let i = 0; i < 4; i++) g.add(boxMesh(1.9, 0.18, 0.18, steel, 0, 1.1 + i * 1.3, 0.7));
  g.add(boxMesh(2.2, 0.3, 1.7, steel, 0, 5.6, 0));
  g.add(boxMesh(2.0, 0.14, 0.2, hot, 0, 4.9, 0.75));
  return g;
}

function makeLavaFall(x, z, y, s) {
  const g = groupAt(x, y, z, 0, s);
  const tex = textTexture('', { w: 64, h: 256, bg: '#ff5a1f', color: '#ffcf3e', border: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 9), new THREE.MeshBasicMaterial({ color: '#ff7a24', transparent: true, opacity: 0.85, toneMapped: false }));
  m.position.set(0, 2.2, 0); g.add(m);
  const glow = glowSprite('#ff5a1f', 8, 0.5); glow.position.set(0, 2.0, 0.4); g.add(glow);
  g.userData.fall = m;
  return g;
}

function makeChain(x, z, y, s) {
  const g = groupAt(x, y, z, 0, s);
  const dark = mat(0x2b2a31, { metalness: 0.6, roughness: 0.5 });
  const length = 6.5;
  for (let i = 0; i < 12; i++) {
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.055, 5, 10), dark);
    link.position.y = -i * (length / 12); link.rotation.y = (i % 2) * PI / 2; link.castShadow = true; g.add(link);
  }
  g.add(boxMesh(0.7, 0.35, 0.7, mat(0x4a3a30, { metalness: 0.4 }), 0, -length - 0.2, 0));
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.08, 6, 12, PI * 1.4), dark); hook.position.y = -length - 1.0; hook.rotation.z = 0.7; g.add(hook);
  return g;
}

function makeVolcano(x, z, y, s) {
  const g = groupAt(x, y, z, 0, s);
  const rock = mat(0x2b1a1a, { roughness: 0.95 });
  const rock2 = mat(0x3e2220, { roughness: 0.95 });
  const lava = emat(0xff5a1f, 2.4);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(10, 38, 44, 12, 1, true), rock); base.position.y = 22; g.add(base);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(9, 37, 44, 12, 1, true), rock2); inner.position.y = 21.6; inner.scale.set(0.99, 0.99, 0.99); g.add(inner);
  g.add(cylMesh(10.2, 12, 2.2, rock2, 0, 44, 0, 12));
  const crater = cylMesh(8.2, 8.2, 1.4, lava, 0, 44.6, 0, 12); g.add(crater);
  for (let i = 0; i < 5; i++) {
    const a = 0.5 + i * 1.15;
    const flow = boxMesh(1.3, 26, 0.5, lava, Math.cos(a) * 13, 30, Math.sin(a) * 13 + 3);
    flow.rotation.z = Math.cos(a) * 0.55; flow.rotation.x = Math.sin(a) * 0.55; flow.castShadow = false; g.add(flow);
  }
  const glow = glowSprite('#ff6a24', 80, 0.65); glow.position.set(0, 48, 0); g.add(glow);
  const smoke = sphMesh(17, mat(0x231417, { roughness: 1 }), 0, 58, 0, 1, 0.4, 1, 8); smoke.material.transparent = true; smoke.material.opacity = 0.75; g.add(smoke);
  g.userData.lava = crater;
  return g;
}

function makeSmallDecor(level, p, theme, group, rng, spawn) {
  if (p.noDecor || p.kind !== 'ground') return;
  const n = Math.min(10, Math.floor((p.w * p.d) / 26));
  const avoid = [];
  const sp = level.spawn; if (sp) avoid.push([sp.x, sp.z, 2.4]);
  for (const s of level.stars) if (s.kind === 'direct') avoid.push([s.x, s.z, 1.6]);
  for (const t of level.tags) avoid.push([t.x, t.z, 1.2]);
  const lid = theme.decor;
  const colors = {
    cove: [0x4ea34c, 0x35873f, 0xffe27a, 0xe5b887],
    frost: [0xffffff, 0xcfe9ff, 0x9ed5f5],
    swamp: [0x39f5dc, 0xff3fa4, 0xffcf3e, 0x2d5c55],
    caldera: [0x3d343c, 0x5b4038, 0xff6a24, 0x2a2228]
  }[lid] || [0x888888];
  for (let i = 0; i < n; i++) {
    let x = p.x + (rng() - 0.5) * (p.w - 2.2), z = p.z + (rng() - 0.5) * (p.d - 2.2);
    let ok = true;
    for (const [ax, az, r] of avoid) if ((x - ax) ** 2 + (z - az) ** 2 < r * r) { ok = false; break; }
    if (!ok) continue;
    const pick = rng();
    if (lid === 'cove') {
      if (pick < 0.55) {
        const tuft = new THREE.Group();
        for (let k = 0; k < 3; k++) {
          const c = coneMesh(0.06, 0.34 + rng() * 0.22, mat(colors[k % 2], { roughness: 0.9 }), (rng() - 0.5) * 0.18, 0.17, (rng() - 0.5) * 0.18, 4);
          c.castShadow = false; tuft.add(c);
        }
        tuft.position.set(x, p.top, z); group.add(tuft);
      } else if (pick < 0.8) {
        group.add(sphMesh(0.16 + rng() * 0.12, mat(colors[3]), x, p.top + 0.08, z, 1, 0.55, 1, 6));
      } else {
        // tiny starfish / shell
        const sf = new THREE.Group();
        for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; const arm = boxMesh(0.07, 0.05, 0.24, mat(0xff8a6a, { roughness: 0.8 }), Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12); arm.rotation.y = a; arm.castShadow = false; sf.add(arm); }
        sf.position.set(x, p.top + 0.03, z); group.add(sf);
      }
    } else if (lid === 'frost') {
      if (pick < 0.6) group.add(sphMesh(0.3 + rng() * 0.3, mat(colors[0], { roughness: 0.82 }), x, p.top + 0.06, z, 1.2, 0.38, 1.1, 7));
      else if (pick < 0.85) {
        const ice = coneMesh(0.15 + rng() * 0.1, 0.5 + rng() * 0.4, new THREE.MeshStandardMaterial({ color: colors[2], roughness: 0.25, transparent: true, opacity: 0.85, emissive: 0x2d83c4, emissiveIntensity: 0.3, flatShading: true }), x, p.top + 0.35, z, 5);
        ice.rotation.z = (rng() - 0.5) * 0.3; group.add(ice);
      } else {
        const rock = dodeca(0.14 + rng() * 0.12, mat(0x50627c), x, p.top + 0.08, z); group.add(rock);
      }
    } else if (lid === 'swamp') {
      if (pick < 0.5) {
        const stem = cylMesh(0.03, 0.05, 0.3 + rng() * 0.2, mat(0x29564f), x, p.top + 0.16, z, 5);
        group.add(stem);
        const glowC = rng() > 0.5 ? colors[0] : colors[1];
        group.add(sphMesh(0.09 + rng() * 0.06, emat(glowC, 1.8), x, p.top + 0.36, z, 1, 0.8, 1, 6));
      } else if (pick < 0.78) {
        const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.16 + rng() * 0.1, 0), emat(colors[2], 1.2, { roughness: 0.3 })); c.position.set(x, p.top + 0.18, z); c.scale.y = 1.6; group.add(c);
      } else {
        const leaf = coneMesh(0.25, 0.3, mat(0x1e5049), x, p.top + 0.15, z, 5); group.add(leaf);
      }
    } else {
      if (pick < 0.55) {
        const rock = dodeca(0.12 + rng() * 0.2, mat(colors[0]), x, p.top + 0.1, z); group.add(rock);
      } else if (pick < 0.85) {
        const shard = coneMesh(0.14, 0.4 + rng() * 0.25, mat(colors[1]), x, p.top + 0.2, z, 5); shard.rotation.z = (rng() - 0.5) * 0.4; group.add(shard);
      } else {
        const ember = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), emat(0xff6a24, 2.2)); ember.position.set(x, p.top + 0.06, z); group.add(ember);
        const gl = glowSprite('#ff7a2a', 0.8, 0.4); gl.position.copy(ember.position); group.add(gl);
      }
    }
  }
}

function makeLandmark(l, theme, level, world) {
  switch (l.type) {
    case 'palm': return makePalm(l.x, l.z, l.y, l.s, l.rot || 0, world.swayers);
    case 'flag': return makeFlag(l.x, l.y, l.z, l.color, world.swayers);
    case 'lighthouse': return makeLighthouse(l.x, l.z, l.y, l.s || 1);
    case 'supply': { const c = createSupplyCrateMesh(theme.accent); c.position.set(l.x, l.y, l.z); c.rotation.y = l.rot || 0; c.scale.setScalar(l.s || 1); return c; }
    case 'barrels': {
      const g = groupAt(l.x, l.y, l.z, 0, 1);
      const m1 = mat(0xc7472d, { metalness: 0.35, roughness: 0.55 }), m2 = mat(0x39404d, { metalness: 0.35, roughness: 0.5 }), band = mat(0x1e2229, { metalness: 0.4 });
      for (let i = 0; i < (l.n || 3); i++) {
        const a = i * 2.1;
        const bx = Math.cos(a) * 0.55 * (i ? 1 : 0), bz = Math.sin(a) * 0.55 * (i ? 1 : 0);
        const b = groupAt(bx, 0, bz, a, 1);
        b.add(cylMesh(0.42, 0.42, 1.1, i % 2 ? m1 : m2, 0, 0.55, 0, 10));
        b.add(cylMesh(0.44, 0.44, 0.08, band, 0, 0.32, 0, 10)); b.add(cylMesh(0.44, 0.44, 0.08, band, 0, 0.85, 0, 10));
        b.add(cylMesh(0.36, 0.36, 0.04, band, 0, 1.11, 0, 10));
        g.add(b);
      }
      return g;
    }
    case 'umbrella': {
      const g = groupAt(l.x, l.y, l.z, l.rot || 0, 1);
      g.add(cylMesh(0.05, 0.06, 2.6, mat(0xe8e0cf), 0, 1.3, 0, 6));
      const canopy = coneMesh(2.2, 0.75, mat(l.color || 0xff5a2c, { roughness: 0.75, side: THREE.DoubleSide }), 0, 2.75, 0, 8); g.add(canopy);
      g.add(coneMesh(1.35, 0.5, mat(0xfff1d6, { roughness: 0.75, side: THREE.DoubleSide }), 0, 2.95, 0, 8));
      return g;
    }
    case 'boat': {
      const g = groupAt(l.x, l.y, l.z, l.rot || 0, l.s || 1);
      const hull = mat(0xf1e6d2, { roughness: 0.6 }), trim = mat(0xff5a2c, { roughness: 0.6 }), wood = mat(0x9a6b3f);
      g.add(boxMesh(5.6, 0.9, 2.0, hull, 0, 0.4, 0)); g.add(boxMesh(5.9, 0.28, 2.2, trim, 0, 0.95, 0));
      const bow = coneMesh(1.35, 2.2, hull, 0, 0.4, 0, 4); bow.rotation.z = -PI / 2; bow.rotation.y = 0; bow.scale.set(0.8, 1, 1); bow.position.x = 3.8; g.add(bow);
      g.add(boxMesh(1.8, 1.1, 1.5, wood, -0.8, 1.5, 0)); g.add(boxMesh(0.08, 3.2, 0.08, wood, 0.5, 2.6, 0));
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), mat(0xfff4dc, { side: THREE.DoubleSide })); sail.position.set(1.35, 2.6, 0); sail.rotation.y = 0.1; g.add(sail);
      g.add(boxMesh(0.4, 1.0, 1.6, trim, 3.3, 1.4, 0)); g.add(cylMesh(1.5, 1.7, 0.2, hull, -0.5, 1.05, 0, 8));
      world.bobbers.push({ obj: g, baseY: g.position.y, phase: l.x * 0.2, amp: 0.16, rotAmp: 0.025 });
      return g;
    }
    case 'rocks': {
      const g = groupAt(l.x, l.y, l.z, 0, l.s || 1);
      const rock = mat(0x6d665f, { roughness: 0.95 }), moss = mat(0x4c7a43, { roughness: 0.95 });
      const rng = seeded(Math.abs(l.x * 33 + l.z * 17) + 5);
      for (let i = 0; i < 5; i++) {
        const r = 0.8 + rng() * 0.9;
        const m = dodeca(r, i === 0 ? moss : rock, (rng() - 0.5) * 2.6, r * 0.4, (rng() - 0.5) * 2.0);
        m.scale.y = 0.65 + rng() * 0.4; g.add(m);
      }
      return g;
    }
    case 'sign': {
      const g = groupAt(l.x, l.y, l.z, l.rot || 0, 1);
      const wood = mat(0x4a3a2a, { roughness: 0.9 });
      const w = 6.4, h = 1.45, yy = 4.2;
      for (const sx of [-1, 1]) { g.add(cylMesh(0.14, 0.18, yy + 0.6, wood, sx * (w * 0.36), (yy + 0.6) / 2, 0, 7)); }
      g.add(boxMesh(w + 0.4, h + 0.26, 0.2, wood, 0, yy, 0));
      const tex = textTexture(l.text, { w: 1024, h: 232, bg: '#121621', color: '#fff4dc', accent: l.accent || theme.accent, font: '700 92px Space Grotesk, Arial', sub: l.sub || '', border: true });
      const board = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissive: 0x111111, emissiveIntensity: 0.2 }));
      board.position.set(0, yy, 0.12); g.add(board);
      // back face
      const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: 0x2b2620, roughness: 0.9 })); back.position.set(0, yy, -0.12); back.rotation.y = PI; g.add(back);
      return g;
    }
    case 'pine': return makePine(l.x, l.z, l.y, l.s || 1, l.rot || 0);
    case 'snowman': return makeSnowman(l.x, l.z, l.y, l.s || 1, l.rot || 0);
    case 'radar': {
      const r = makeRadar(l.x, l.z, l.y, l.s || 1, l.rot || 0);
      if (r.userData.spin) world.spinners.push({ obj: r.userData.spin, speed: 0.55 });
      return r;
    }
    case 'iceSpike': return makeIceSpike(l.x, l.z, l.y, l.s || 1);
    case 'crashedPlane': return makeCrashedPlane(l.x, l.z, l.y, l.rot || 0, l.s || 1);
    case 'mushroom': return makeMushroom(l.x, l.z, l.y, l.s || 1, l.color || '#ff3fa4');
    case 'neonSign': return makeNeonSign(l.x, l.z, l.y, l.rot || 0, l.text, l.sub || '', l.color || '#ff3fa4', l.w || 5);
    case 'pipe': return makePipe(l.x, l.z, l.y, l.s || 1, l.rot || 0);
    case 'rootArch': return makeRootArch(l.x, l.z, l.y, l.w || 10, l.h || 5, l.color);
    case 'lantern': return makeLantern(l.x, l.z, l.y, l.color || '#39f5dc');
    case 'shrine': {
      const r = makeShrine(l.x, l.z, l.y, l.s || 1);
      if (r.userData.spin) { world.spinners.push({ obj: r.userData.spin, speed: 0.8 }); world.spinners.push({ obj: r.userData.ring, speed: -0.5, axis: 'y' }); }
      return r;
    }
    case 'crane': return makeCrane(l.x, l.z, l.y, l.s || 1, l.rot || 0);
    case 'furnace': return makeFurnace(l.x, l.z, l.y, l.s || 1, l.rot || 0);
    case 'girder': return makeGirder(l.x, l.z, l.y, l.s || 1, l.rot || 0);
    case 'lavaFall': { const r = makeLavaFall(l.x, l.z, l.y, l.s || 1); world.spinners.push({ obj: r, speed: 0, pulse: true }); return r; }
    case 'chain': {
      const r = makeChain(l.x, l.z, l.y, l.s || 1); world.swayers.push({ obj: r, kind: 'chain', phase: l.x * 0.3, amp: 0.06, whole: true }); return r;
    }
    case 'volcano': { const r = makeVolcano(l.x, l.z, l.y, l.s || 1); world.bobbers.push({ obj: r.userData.lava, baseY: r.userData.lava.position.y, phase: 1.2, amp: 0.4, rotAmp: 0 }); return r; }
    default: return null;
  }
}

// ===========================================================================
// STAR + TAG COLLECTIBLES
// ===========================================================================
function makeBeam(color = '#ffd24a') {
  const tex = beamTexture(color);
  const material = new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
  const g = new THREE.Group();
  for (const ry of [0, PI / 2]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 16), material);
    m.position.y = 8; m.rotation.y = ry; g.add(m);
  }
  return g;
}

function makeStarCollectible(s, theme, active) {
  const g = new THREE.Group(); g.position.set(s.x, s.y, s.z);
  const meshGroup = new THREE.Group();
  const star = createStarMesh(0xffd24a); meshGroup.add(star);
  const halo = glowSprite('#ffd24a', 2.0, 0.24); meshGroup.add(halo);
  g.add(meshGroup);
  const beam = makeBeam('#ffd24a'); beam.position.set(0, -s.y + 0.4, 0); g.add(beam);
  const light = new THREE.PointLight(0xffcf3a, 4, 9, 2); light.position.y = 0.2; g.add(light);
  g.visible = active; beam.visible = active; light.visible = active;
  return { group: g, mesh: meshGroup, beam, light, halo, baseY: s.y };
}

function makePedestalStar(s, theme, level, signInfo) {
  const g = new THREE.Group(); g.position.set(s.x, s.y, s.z);
  const starGroup = new THREE.Group(); starGroup.add(createStarMesh(0xffd24a));
  const halo = glowSprite('#ffd24a', 2.0, 0.26); starGroup.add(halo);
  g.add(starGroup);
  const beam = makeBeam('#ffd24a'); beam.position.set(0, -s.y + 0.4, 0); g.add(beam);
  const light = new THREE.PointLight(0xffcf3a, 5, 9, 2); light.position.y = 0.2; g.add(light);
  g.visible = false;
  // pedestal base sits on the ground beneath the star
  const top = platformTopAt(level, s.x, s.z);
  const base = new THREE.Group(); base.position.set(s.x, top, s.z);
  const padMat = mat(0x2c2e36, { metalness: 0.4, roughness: 0.55 });
  const trim = mat(theme.accent, { metalness: 0.35, roughness: 0.5 });
  base.add(cylMesh(1.1, 1.35, 0.28, padMat, 0, 0.14, 0, 12));
  base.add(cylMesh(0.78, 0.9, 0.5, padMat, 0, 0.5, 0, 12));
  base.add(cylMesh(0.86, 0.86, 0.09, trim, 0, 0.72, 0, 12));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.055, 6, 24), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: theme.accent, emissiveIntensity: 1.8, roughness: 0.4 }));
  ring.rotation.x = PI / 2; ring.position.y = 0.79; base.add(ring);
  base.userData.ring = ring;
  // holographic instruction card
  const makeSignMat = (locked) => {
    const main = locked ? signInfo.locked : signInfo.ready;
    const sub = locked ? signInfo.lockedSub : signInfo.readySub;
    const tex = textTexture(main, { w: 640, h: 160, bg: 'rgba(10,13,22,0.88)', color: locked ? '#ffe8bd' : '#fff6c8', accent: locked ? '#7a8599' : '#ffd24a', font: '700 64px Space Grotesk, Arial', sub, border: true });
    return new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  };
  const signMatLocked = makeSignMat(true), signMatReady = makeSignMat(false);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 0.78), signMatLocked);
  sign.position.set(0, 2.65, -0.28); base.add(sign);
  // sign floats above the star; put sign above beam start
  const post = new THREE.Group(); post.position.set(0, 3.1, -0.4);
  base.add(cylMesh(0.04, 0.04, 1.0, padMat, -1.35, 0.4, 0, 5));
  base.add(cylMesh(0.04, 0.04, 1.0, padMat, 1.35, 0.4, 0, 5));
  base.remove(sign); sign.position.set(0, 3.55, 0); base.add(sign);
  return { group: g, starGroup, beam, light, halo, base, signMatLocked, signMatReady, baseY: s.y, active: false, baseRing: ring, sign };
}

// ===========================================================================
// BUILD A SECTOR
// ===========================================================================
export function buildLevelWorld(level, lowFx = false) {
  const theme = level.theme;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(theme.fog, theme.fogNear, theme.fogFar);
  const world = {
    scene, level, theme, colliders: [], movers: [], stars: [], tags: [], postStars: [], swayers: [], bobbers: [], spinners: [],
    landmarks: [], time: 0, _disposed: false
  };
  const root = new THREE.Group(); root.name = 'world'; scene.add(root); world.root = root;
  // Sky, fog, lights
  world.sky = createSky(theme, { stars: true }); scene.add(world.sky.group);
  const hemi = new THREE.HemisphereLight(theme.hemiSky, theme.hemiGround, theme.hemiIntensity); scene.add(hemi);
  const sun = new THREE.DirectionalLight(theme.sunColor, theme.sunIntensity);
  sun.position.set(...theme.sunPos); sun.target.position.set(0, 0, -4); scene.add(sun.target);
  sun.castShadow = !lowFx; sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -52; sun.shadow.camera.right = 52; sun.shadow.camera.top = 56; sun.shadow.camera.bottom = -56;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 190; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun); world.sun = sun;
  const fill = new THREE.DirectionalLight(theme.accent, 0.22); fill.position.set(-theme.sunPos[0], 24, -theme.sunPos[2]); scene.add(fill);
  // Water / lava
  world.water = createWater(theme); scene.add(world.water.mesh);
  // Texture bank
  const bank = makeTextureBank(theme); world.bank = bank;
  // Clouds / aurora
  if (theme.id === 'cove') {
    const cloudMat = mat(0xffffff, { roughness: 1, transparent: true, opacity: 0.92 });
    const rng = seeded(4242);
    for (let i = 0; i < 9; i++) {
      const c = new THREE.Group();
      const cx = (rng() - 0.5) * 150, cz = -60 - rng() * 110, cy = 32 + rng() * 26;
      for (let k = 0; k < 4; k++) { const s = sphMesh(4 + rng() * 4, cloudMat, k * 5.2 - 7, rng() * 1.6, (rng() - 0.5) * 4, 1, 0.55, 1, 7); s.castShadow = false; c.add(s); }
      c.position.set(cx, cy, cz); scene.add(c); world.bobbers.push({ obj: c, baseY: cy, phase: i * 1.7, amp: 0.8, rotAmp: 0, drift: 0.25 + rng() * 0.3 });
    }
  }
  if (theme.id === 'frost') {
    const auroraMat = (c1, c2) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { time: { value: 0 }, c1: { value: new THREE.Color(c1) }, c2: { value: new THREE.Color(c2) } },
      vertexShader: `uniform float time; varying vec2 vUv; void main(){ vUv=uv; vec3 p=position; p.x += sin(uv.x*9.0 + time*0.3)*3.0; p.y += sin(uv.x*5.0 + time*0.2)*1.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
      fragmentShader: `uniform float time; uniform vec3 c1; uniform vec3 c2; varying vec2 vUv; void main(){ float edge=sin(vUv.x*3.14159); float bands=0.5+0.5*sin(vUv.x*18.0 + time*0.5 + vUv.y*4.0); float vert=smoothstep(1.0,0.15,vUv.y)*smoothstep(0.0,0.12,vUv.y); vec3 col=mix(c1,c2,0.5+0.5*sin(vUv.x*6.0+time*0.2)); float a=edge*vert*(0.25+0.35*bands); gl_FragColor=vec4(col,a*0.55); }`
    });
    world.auroras = [];
    [['#3dffb0', '#7a5cff', -35, 62, -120, 150, 26], ['#59e1ff', '#ff8bd8', 40, 72, -140, 170, 30], ['#5cffcb', '#2f7dff', 0, 54, -100, 120, 20]].forEach(([c1, c2, x, y, z, w, h], i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 24, 4), auroraMat(c1, c2)); m.position.set(x, y, z); m.rotation.z = (i - 1) * 0.08; m.renderOrder = -5; scene.add(m); world.auroras.push(m);
    });
    // distant peaks
    const peak = mat(0x3c5678, { roughness: 0.95 });
    const snowM = mat(0xe6f3ff, { roughness: 0.9 });
    for (const [x, z, s] of [[-72, -78, 26], [68, -88, 32], [-20, -105, 38], [100, -60, 20], [-110, -45, 22]]) {
      const g = new THREE.Group(); g.position.set(x, -4, z);
      const c = coneMesh(s * 0.75, s * 1.6, peak, 0, s * 0.8, 0, 6); g.add(c);
      const cap = coneMesh(s * 0.36, s * 0.6, snowM, 0, s * 1.42, 0, 6); g.add(cap);
      scene.add(g);
    }
  }
  if (theme.id === 'swamp') {
    // distant giant neon trees
    const rng = seeded(1313);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + rng() * 0.3, r = 62 + rng() * 22;
      const x = Math.cos(a) * r, z = Math.sin(a) * r - 8;
      const g = new THREE.Group(); g.position.set(x, -3, z);
      g.add(cylMesh(1.0 + rng(), 1.8 + rng(), 26 + rng() * 12, mat(0x1b1630, { roughness: 1 }), 0, 13, 0, 6));
      const c = i % 2 ? 0xff3fa4 : 0x39f5dc;
      const glow = glowSprite('#' + c.toString(16).padStart(6, '0'), 16, 0.25); glow.position.y = 28; g.add(glow);
      for (let k = 0; k < 3; k++) { const cap = sphMesh(5 + rng() * 4, mat(0x261b3d, { roughness: 0.95 }), (rng() - 0.5) * 8, 24 + k * 3, (rng() - 0.5) * 8, 1, 0.3, 1, 7); g.add(cap); }
      scene.add(g);
    }
  }
  if (theme.id === 'caldera') {
    // smoke columns and distant ridges
    const rng = seeded(2020);
    for (let i = 0; i < 7; i++) {
      const x = -90 + i * 30 + rng() * 10, z = -78 - rng() * 20;
      const g = new THREE.Group(); g.position.set(x, -2, z);
      for (let k = 0; k < 4; k++) g.add(sphMesh(7 + rng() * 5, mat(0x241417, { roughness: 1, transparent: true, opacity: 0.7 }), (rng() - 0.5) * 10, 24 + k * 8, 0, 1, 0.6, 1, 7));
      scene.add(g);
    }
    for (const [x, z, s] of [[-75, -48, 22], [78, -40, 26], [-95, 20, 18], [96, 12, 20]]) {
      const c = coneMesh(s * 0.8, s * 1.5, mat(0x2a1718, { roughness: 1 }), x, s * 0.6, z, 6); c.castShadow = false; scene.add(c);
    }
  }
  // Platforms
  for (const p of level.platforms) {
    const mesh = buildPlatform(p, theme, bank);
    mesh.position.set(p.x, 0, p.z); root.add(mesh);
    const collider = { x: p.x, z: p.z, top: p.top, w: p.w, d: p.d, h: p.h, kind: p.kind, mesh, base: { x: p.x, z: p.z, top: p.top }, move: p.move || null, moving: null };
    if (p.move) { collider.base.y = p.top; collider.moving = { ...p.move }; collider.phase = p.move.phase || 0; world.movers.push(collider); }
    world.colliders.push(collider);
  }
  // Small auto decor
  const rng = seeded(1000 + level.index * 137);
  for (const p of level.platforms) makeSmallDecor(level, p, theme, root, rng, level.spawn);
  // Landmarks
  for (const l of level.landmarks) {
    const m = makeLandmark(l, theme, level, world);
    if (m) { root.add(m); world.landmarks.push(m); }
  }
  // Stars and tags
  for (const s of level.stars) {
    if (s.kind === 'direct') {
      const c = makeStarCollectible(s, theme, true);
      root.add(c.group);
      const obj = { data: s, kind: s.kind, ...c, starGroup: c.mesh, active: true, collected: false, sign: null };
      world.stars.push(obj); obj.root = c.group;
    } else {
      const signInfo = s.kind === 'tags'
        ? { locked: '5 DOG TAGS', lockedSub: 'STAR CORE LOCKED', ready: 'STAR CORE READY', readySub: 'COLLECT IT, SOLDIER' }
        : { locked: 'CLEAR HOSTILES', lockedSub: 'STAR CORE LOCKED', ready: 'STAR CORE READY', readySub: 'ALL CLEAR' };
      const c = makePedestalStar(s, theme, level, signInfo);
      root.add(c.group);
      root.add(c.base);
      const obj = { data: s, kind: s.kind, group: c.group, starGroup: c.starGroup, beam: c.beam, light: c.light, halo: c.halo, base: c.base, signMatLocked: c.signMatLocked, signMatReady: c.signMatReady, sign: c.sign, baseRing: c.baseRing, baseY: c.baseY, active: false, collected: false, unlocked: false, baseGroup: c.base };
      world.stars.push(obj); world.postStars.push(obj);
    }
  }
  for (const t of level.tags) {
    const g = new THREE.Group(); g.position.set(t.x, t.y, t.z);
    g.add(createDogTagMesh());
    const glow = glowSprite('#ffcf3e', 1.3, 0.35); g.add(glow);
    // little spinning ring so tags read from a distance
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 5, 20), new THREE.MeshBasicMaterial({ color: '#ffd35a', transparent: true, opacity: 0.55, toneMapped: false }));
    ring.rotation.x = PI / 2; g.add(ring);
    root.add(g);
    world.tags.push({ data: t, group: g, ring, collected: false, baseY: t.y });
  }
  // Ambient particles
  world.ambient = new AmbientParticles(scene, theme.particles, theme);
  // Player light for dark sectors (soft fill)
  const playerLight = new THREE.PointLight(theme.id === 'cove' ? 0xfff0dd : 0xbfd8ff, theme.id === 'cove' ? 4 : 12, 16, 2);
  playerLight.position.set(0, 3.5, 0); scene.add(playerLight); world.playerLight = playerLight;

  world.update = (dt, time, playerPos) => {
    world.time += dt; const t = world.time;
    world.water.material.uniforms.time.value = t;
    if (world.auroras) for (const a of world.auroras) a.material.uniforms.time.value = t;
    world.sky.group.position.set(playerPos?.x || 0, 0, playerPos?.z || 0);
    if (world.ambient) world.ambient.update(dt, t);
    for (const s of world.stars) {
      if (!s.group.visible) continue;
      s.starGroup.rotation.y += dt * 1.4;
      s.starGroup.position.y = Math.sin(t * 2.1 + (s.data.x || 0)) * 0.16;
      if (s.baseRing) s.baseRing.rotation.z += dt * 1.0;
    }
    for (const tag of world.tags) {
      if (tag.collected) continue;
      tag.group.rotation.y += dt * 1.8;
      tag.group.position.y = tag.baseY + Math.sin(t * 2.4 + tag.data.x) * 0.1;
      tag.ring.rotation.z += dt * 1.5;
    }
    for (const s of world.swayers) {
      if (s.whole) s.obj.rotation.z = Math.sin(t * 0.9 + s.phase) * s.amp;
      else if (s.kind === 'flag' && s.mesh) {
        s.obj.rotation.y = 0.12 + Math.sin(t * 4.2 + s.phase) * s.amp;
        s.obj.position.x = s.baseX + Math.sin(t * 3.1 + s.phase) * 0.05;
      } else if (s.obj) s.obj.rotation.z = Math.sin(t * 1.3 + s.phase) * s.amp;
    }
    for (const b of world.bobbers) {
      b.obj.position.y = b.baseY + Math.sin(t * (b.drift ? 0.25 : 0.9) + b.phase) * b.amp;
      if (b.rotAmp) b.obj.rotation.z = Math.sin(t * 0.7 + b.phase) * b.rotAmp;
      if (b.drift) b.obj.position.x += b.drift * dt;
    }
    for (const sp of world.spinners) {
      if (sp.axis === 'y') sp.obj.rotation.y += sp.speed * dt;
      else if (sp.pulse) { sp.obj.scale.y = 1 + Math.sin(t * 3.2 + sp.obj.position.x) * 0.06; }
      else sp.obj.rotation.y += sp.speed * dt;
    }
    for (const l of world.landmarks) {
      if (l.userData && l.userData.spin) l.userData.spin.rotation.y += dt * 0.55;
      if (l.userData && l.userData.beam) l.userData.beam.rotation.x += dt * 0.25;
    }
    // moving platforms (none in the shipped sectors, but supported)
    for (const m of world.movers) {
      const mv = m.moving || m.move; const ph = m.phase;
      const off = Math.sin(t * mv.speed + ph) * mv.dist;
      const nx = m.base.x + (mv.axis === 'x' ? off : 0), nz = m.base.z + (mv.axis === 'z' ? off : 0), nt = m.base.y + (mv.axis === 'y' ? off : 0);
      m.mesh.position.set(nx - m.base.x, mv.axis === 'y' ? nt - m.base.y : 0, nz - m.base.z);
      m.x = nx; m.z = nz; m.top = nt;
    }
    if (world.playerLight && playerPos) world.playerLight.position.set(playerPos.x, playerPos.y + 3.2, playerPos.z);
  };
  world.dispose = () => {
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) { if (m.map && m.map.dispose) m.map.dispose(); m.dispose(); }
      }
    });
  };
  return world;
}

// ===========================================================================
// TITLE DIORAMA — a little dusk beach stage for BoxMan
// ===========================================================================
export function buildTitleScene(lowFx = false) {
  const theme = {
    ...THEMES.cove,
    id: 'title',
    skyTop: '#0c1233', skyHorizon: '#ff7c4d', skyBottom: '#3b1f4e',
    fog: '#6a2e46', fogNear: 24, fogFar: 95,
    sunColor: '#ffd3a0', sunIntensity: 2.1, sunPos: [-26, 24, 20], hemiSky: '#ffc7a0', hemiGround: '#281a33', hemiIntensity: 1.0,
    water: { y: -2.0, a: '#150b2c', b: '#5c2350', c: '#ff9a6a', emissive: '#250b2c', speed: 0.8 },
    accent: '#ffcf3e', accent2: '#ff5a2c', accent3: '#4fe3ff',
    topStyle: 'sand', topBase: '#d2a26a', topAlt: '#e5b67a', topLine: '#9b6a45', sideBase: '#8c5c4a', sideAlt: '#5a3540', topLine2: '#f7c98d'
  };
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(theme.fog, theme.fogNear, theme.fogFar);
  const world = { scene, theme, swayers: [], bobbers: [], spinners: [], landmarks: [], stars: [], time: 0 };
  const root = new THREE.Group(); scene.add(root);
  const sky = createSky(theme, { stars: true }); scene.add(sky.group); world.sky = sky;
  scene.add(new THREE.HemisphereLight(theme.hemiSky, theme.hemiGround, theme.hemiIntensity));
  const sun = new THREE.DirectionalLight(theme.sunColor, theme.sunIntensity); sun.position.set(...theme.sunPos); sun.castShadow = !lowFx;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.left = -11; sun.shadow.camera.right = 11; sun.shadow.camera.top = 12; sun.shadow.camera.bottom = -8; sun.shadow.camera.near = 1; sun.shadow.camera.far = 90; sun.shadow.bias = -0.0005;
  scene.add(sun);
  const rim = new THREE.DirectionalLight('#ff7fa8', 1.1); rim.position.set(7, 5, -7); scene.add(rim);
  const fill = new THREE.DirectionalLight('#5f7dff', 0.65); fill.position.set(-8, 4, 6); scene.add(fill);
  world.water = createWater(theme); scene.add(world.water.mesh);
  // hero island
  const bank = makeTextureBank({ ...theme, accent: '#ff5a2c', crateBase: '#b97a44' });
  const p = { x: 0, z: 0.5, top: 0, w: 13, d: 8, h: 2.4, kind: 'ground' };
  const island = buildPlatform(p, theme, bank); island.position.set(p.x, 0, p.z); root.add(island);
  // crates, palms, flags, star
  const add = (m) => { if (m) { root.add(m); world.landmarks.push(m); } };
  add(makePalm(-4.9, -1.2, 0, 1.05, 0.7, world.swayers));
  add(makePalm(5.1, -1.6, 0, 1.15, 2.2, world.swayers));
  add(makePalm(3.3, -3.0, 0, 0.85, 4.0, world.swayers));
  add(makeFlag(-4.2, 0, 1.9, '#ffcf3e', world.swayers));
  add(makeFlag(4.3, 0, 1.6, '#ff5a2c', world.swayers));
  const sup = createSupplyCrateMesh('#ff5a2c'); sup.position.set(-3.2, 0, 1.3); sup.rotation.y = 0.35; sup.scale.setScalar(0.85); root.add(sup);
  const sup2 = createSupplyCrateMesh('#ffcf3e'); sup2.position.set(-4.1, 0, 0.2); sup2.rotation.y = -0.2; sup2.scale.setScalar(0.7); root.add(sup2);
  const sup3 = createSupplyCrateMesh('#39f5dc'); sup3.position.set(3.9, 0, 0.9); sup3.rotation.y = -0.28; sup3.scale.setScalar(0.8); root.add(sup3);
  // hero star core
  const star = new THREE.Group(); star.position.set(3.7, 2.15, -2.3); star.scale.setScalar(0.85); star.add(createStarMesh(0xffd24a));
  const halo = glowSprite('#ffd24a', 2.2, 0.26); star.add(halo); const starBeam = makeBeam('#ffd24a'); star.add(starBeam); root.add(star);
  const beamLight = new THREE.PointLight(0xffcf3a, 4, 12, 2); beamLight.position.set(3.7, 2.2, -2.2); root.add(beamLight);
  // small stand for star
  const stand = new THREE.Group(); stand.position.set(3.7, 0, -2.3);
  stand.add(cylMesh(0.65, 0.85, 1.55, mat(0x2d2f3a, { metalness: 0.4, roughness: 0.55 }), 0, 0.775, 0, 10));
  stand.add(cylMesh(0.72, 0.72, 0.12, mat(0xffcf3e, { metalness: 0.4, roughness: 0.4 }), 0, 1.61, 0, 10));
  root.add(stand);
  // scattered little details
  const rng = seeded(99);
  for (let i = 0; i < 10; i++) {
    const x = (rng() - 0.5) * 10.5, z = (rng() - 0.5) * 5.8;
    if (Math.abs(x) < 1.4 && Math.abs(z - 0.8) < 1.2) continue;
    if (rng() > 0.5) { add(sphMesh(0.2 + rng() * 0.25, mat(0xd9c39a), x, 0.06, z, 1.2, 0.4, 1.1, 6)); }
    else { const tuft = new THREE.Group(); for (let k = 0; k < 3; k++) tuft.add(coneMesh(0.06, 0.3 + rng() * 0.25, mat(0x4f9d4c), (rng() - 0.5) * 0.2, 0.15, (rng() - 0.5) * 0.2, 4)); tuft.position.set(x, 0.02, z); add(tuft); }
  }
  // floating embers/fireflies
  world.ambient = new AmbientParticles(scene, 'fireflies', theme);
  // distant rock silhouettes
  const rng2 = seeded(321);
  for (let i = 0; i < 6; i++) { const r = 5 + rng2() * 6; const m = dodeca(r, mat(0x2b1b2c, { roughness: 1 }), -48 + i * 19 + rng2() * 6, -2.8, -26 - rng2() * 24); m.scale.y = 0.55 + rng2() * 0.5; m.castShadow = false; scene.add(m); }
  // particle stars for the title (bigger sparkle)
  world.update = (dt, time, playerPos) => {
    world.time += dt; const t = world.time;
    world.water.material.uniforms.time.value = t;
    world.ambient.update(dt, t);
    star.rotation.y += dt * 0.6; star.position.y = 2.15 + Math.sin(t * 1.5) * 0.1;
    beamLight.intensity = 5 + Math.sin(t * 2.4) * 2;
    for (const s of world.swayers) {
      if (s.kind === 'flag') { s.obj.rotation.y = 0.12 + Math.sin(t * 4.2 + s.phase) * s.amp; s.obj.position.x = s.baseX + Math.sin(t * 3.1 + s.phase) * 0.05; }
      else s.obj.rotation.z = Math.sin(t * 1.3 + s.phase) * s.amp;
    }
    for (const b of world.bobbers) b.obj.position.y = b.baseY + Math.sin(t * 0.9 + b.phase) * b.amp;
    if (world.sky) world.sky.group.position.set(0, 0, 0);
  };
  return world;
}
