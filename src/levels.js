// ---------------------------------------------------------------------------
// Sectors, climates, themes, star locations, enemies and difficulty tuning.
// Coordinate convention: Y is up. A platform's `top` is its walkable surface.
// Every F(x, z, top, w, d, opts) is an axis-aligned box collider.
// ---------------------------------------------------------------------------
export const DIFFICULTIES = {
  recruit: {
    id: 'recruit', name: 'RECRUIT', stars: 1, label: 'Easy',
    desc: 'For soldiers who read the manual. Softer enemies, slower attacks, extra grenades.',
    enemyHp: 0.72, enemyDamage: 0.58, enemyFireRate: 0.72, enemySpeed: 0.88, playerDamage: 0.65, grenadeRegen: 3.8, bossHp: 0.7
  },
  veteran: {
    id: 'veteran', name: 'VETERAN', stars: 2, label: 'Normal',
    desc: 'The intended tour of duty. Enemies hit hard and think harder.',
    enemyHp: 1, enemyDamage: 1, enemyFireRate: 1, enemySpeed: 1, playerDamage: 1, grenadeRegen: 5.5, bossHp: 1
  },
  legend: {
    id: 'legend', name: 'LEGEND', stars: 3, label: 'Hard',
    desc: 'They remember your name. Sharper, faster, meaner — and proud of it.',
    enemyHp: 1.35, enemyDamage: 1.55, enemyFireRate: 1.28, enemySpeed: 1.12, playerDamage: 1.4, grenadeRegen: 7.5, bossHp: 1.4
  }
};

export const THEMES = {
  cove: {
    id: 'cove',
    skyTop: '#2f8df0', skyHorizon: '#c7f3ff', skyBottom: '#7cc9e8',
    fog: '#a9ddf2', fogNear: 55, fogFar: 175,
    sunColor: '#fff0cf', sunIntensity: 2.7, sunPos: [-38, 62, 28], hemiSky: '#d8efff', hemiGround: '#7c6540', hemiIntensity: 1.25,
    topStyle: 'sand', topBase: '#ecd38f', topAlt: '#f8e6b7', topLine: '#b99a5d', flower: '#fff3c2',
    sideStyle: 'sand', sideBase: '#b68753', sideAlt: '#8d6540',
    accent: '#ff5a2c', accent2: '#ffcf3e', accent3: '#1fb6c9', crateBase: '#c98a50', metalBase: '#6d7684', woodBase: '#9a6b3f',
    water: { y: -1.5, a: '#0f7ea6', b: '#3fc8dc', c: '#c9f7ff', emissive: '#0a4a63', speed: 1.0 },
    particles: 'leaves', decor: 'cove', music: 'cove',
    enemyColors: {
      octo: { body: 0x7a4bd8, body2: 0x36276f, eye: 0xffe24a, accent: 0xff5a8a },
      soldier: { uniform: 0x707d40, trim: 0x2f381d, metal: 0x7a838f },
      hound: { body: 0xd7a53a, body2: 0x4f3d1f, glow: 0xff5a2c },
      ram: { body: 0xa9633c, body2: 0x3e2c1e, glow: 0xff6a2c },
      boss: { body: 0x9b4a2e, trim: 0x30261f, glow: 0xff5a2c }
    }
  },
  frost: {
    id: 'frost',
    skyTop: '#07152f', skyHorizon: '#78b9ff', skyBottom: '#b9dcff',
    fog: '#9bc4ec', fogNear: 48, fogFar: 165,
    sunColor: '#d8ecff', sunIntensity: 1.8, sunPos: [34, 50, -20], hemiSky: '#bcdcff', hemiGround: '#3c4a66', hemiIntensity: 1.35,
    topStyle: 'snow', topBase: '#eaf5ff', topAlt: '#c8e0f7', topLine: '#9ab8d8', flower: '#ffffff',
    sideStyle: 'ice', sideBase: '#7fa8cf', sideAlt: '#5a7fa8',
    accent: '#ff4d6d', accent2: '#59e1ff', accent3: '#a78bfa', crateBase: '#6f8fae', metalBase: '#7a8799', woodBase: '#70543e',
    water: { y: -1.8, a: '#0c2747', b: '#265a86', c: '#c6ebff', emissive: '#071b33', speed: 0.55 },
    particles: 'snow', decor: 'frost', music: 'frost',
    enemyColors: {
      octo: { body: 0x4aa3d8, body2: 0x1c3c68, eye: 0xb8f5ff, accent: 0xff5f8a },
      soldier: { uniform: 0xd7e4ee, trim: 0x31435f, metal: 0x8d9eb2 },
      hound: { body: 0xbfe6ff, body2: 0x35506f, glow: 0x59e1ff },
      ram: { body: 0x7e9cbc, body2: 0x2a3d57, glow: 0x66e7ff },
      boss: { body: 0x48648c, trim: 0x1a2638, glow: 0x59e1ff }
    }
  },
  swamp: {
    id: 'swamp',
    skyTop: '#140a31', skyHorizon: '#ff3c9a', skyBottom: '#4c1e78',
    fog: '#371a59', fogNear: 42, fogFar: 150,
    sunColor: '#ffb0e2', sunIntensity: 1.25, sunPos: [-28, 44, 24], hemiSky: '#8a6cff', hemiGround: '#152a2c', hemiIntensity: 1.2,
    topStyle: 'moss', topBase: '#194b43', topAlt: '#23665a', topLine: '#3cc9a4', glow: '#54ffe2', glow2: '#ff4fb4', flower: '#ff86d8',
    sideStyle: 'moss', sideBase: '#2c2340', sideAlt: '#17142a',
    accent: '#ff3fa4', accent2: '#39f5dc', accent3: '#ffcf3e', crateBase: '#4e3b6e', metalBase: '#3c3d5c', woodBase: '#4a3a52',
    water: { y: -1.5, a: '#06172a', b: '#0b3c4a', c: '#41f5d5', emissive: '#0a3540', speed: 0.7 },
    particles: 'fireflies', decor: 'swamp', music: 'swamp',
    enemyColors: {
      octo: { body: 0xe14fa6, body2: 0x5c1b62, eye: 0x6cffe0, accent: 0xffd24a },
      soldier: { uniform: 0x23233f, trim: 0x0d0d1c, metal: 0x4b5170 },
      hound: { body: 0x3dd6b0, body2: 0x143f48, glow: 0xff3fa4 },
      ram: { body: 0x7a3ea8, body2: 0x2a1844, glow: 0x39f5dc },
      boss: { body: 0x4d2a80, trim: 0x160b2c, glow: 0xff3fa4 }
    }
  },
  caldera: {
    id: 'caldera',
    skyTop: '#1d0e1b', skyHorizon: '#ff6a30', skyBottom: '#73201c',
    fog: '#431c1c', fogNear: 40, fogFar: 160,
    sunColor: '#ffd09a', sunIntensity: 2.0, sunPos: [26, 40, 36], hemiSky: '#ffb080', hemiGround: '#3a1c18', hemiIntensity: 1.4,
    topStyle: 'basalt', topBase: '#3a3540', topAlt: '#4c3f45', topLine: '#16131a', glow: '#ff7a2e', flower: '#ffb347',
    sideStyle: 'basalt', sideBase: '#403035', sideAlt: '#24181c',
    accent: '#ff6a24', accent2: '#ffcf3e', accent3: '#ff2e2e', crateBase: '#7c3c2a', metalBase: '#4a4854', woodBase: '#4a352d',
    water: { y: -2.4, a: '#2a0906', b: '#a2270c', c: '#ffd14a', emissive: '#ff4a12', speed: 1.4 },
    particles: 'embers', decor: 'caldera', music: 'caldera',
    enemyColors: {
      octo: { body: 0xd8522e, body2: 0x50180f, eye: 0xffe24a, accent: 0xffcf3e },
      soldier: { uniform: 0x3a2e2a, trim: 0x171210, metal: 0x7d6a5e },
      hound: { body: 0x8b3d24, body2: 0x2c1710, glow: 0xff8424 },
      ram: { body: 0x5d382c, body2: 0x24130f, glow: 0xff5a1f },
      boss: { body: 0x9b4a2e, trim: 0x2c2420, glow: 0xff5226 }
    }
  }
};

// Platform helper.
const F = (x, z, top, w, d, o = {}) => ({ x, z, top, w, d, h: o.h ?? 2.6, kind: o.kind ?? 'ground', move: o.move, lip: o.lip, label: o.label, noDecor: o.noDecor });

// ===========================================================================
// SECTOR 1 — COBALT COVE
// ===========================================================================
const cove = {
  id: 'cove', index: 0, sector: 'SECTOR 01', name: 'COBALT COVE', climate: 'Tropical coast', mood: 'Sunbaked war games',
  tagline: 'Sun’s out, guns out.',
  brief: 'A postcard atoll turned live-fire training ground. Warm up on the beach, climb the old lighthouse, and make sure nobody leaves with a tan and a grudge.',
  theme: THEMES.cove, music: 'cove',
  unlockAfter: 'frost',
  spawn: { x: 0, y: 0.05, z: 34, yaw: Math.PI },
  platforms: [
    F(0, 29, 0, 34, 24, { h: 3.4 }),
    F(0, 6, 0, 20, 14, { h: 2.5 }),
    F(0, -8, 0.5, 6, 5, { h: 2.2 }),
    F(0, -25, 1.0, 30, 22, { h: 5.2 }),
    F(-23, 15, 1.2, 10, 10, { h: 4.2 }),
    F(24, 14, 1.6, 10, 12, { h: 4.8 }),
    F(21, 5, 2.0, 6, 6, { h: 3.4 }),
    F(27, -1, 3.2, 5, 5, { h: 4.6 }),
    F(22, -7, 4.4, 5, 5, { h: 5.8 }),
    F(-14, -21, 2.2, 4, 4, { h: 3.4, kind: 'wood' }),
    F(-10, -22, 3.4, 4, 4, { h: 4.6, kind: 'wood' }),
    F(-13, -26, 4.7, 4, 4, { h: 5.6, kind: 'wood' }),
    F(-9, -28, 6.0, 5, 5, { h: 7.2, kind: 'wood' }),
    F(11, 32, 1.2, 2.6, 2.6, { h: 2.4, kind: 'crate', label: 'CIGAR' }),
    F(9.6, 31.8, 2.4, 2.2, 2.2, { h: 3.6, kind: 'crate', label: 'BOOM' }),
    F(13.2, 29.4, 0.9, 2, 2, { h: 2, kind: 'crate', label: 'R&R' })
  ],
  stars: [
    { id: 'cove_1', kind: 'direct', name: 'Warm-Up', x: 0, y: 1.3, z: 20, hint: 'Right in front of you, soldier.' },
    { id: 'cove_2', kind: 'direct', name: 'Crate Stack', x: 9.6, y: 3.75, z: 31.8, hint: 'Stacked crates, east side of the beach.' },
    { id: 'cove_3', kind: 'direct', name: 'Buoy Hop', x: 22, y: 5.65, z: -7, hint: 'Follow the sea stacks off the east rocks.' },
    { id: 'cove_4', kind: 'direct', name: 'Lighthouse', x: -9, y: 7.2, z: -28, hint: 'The old lighthouse on the fort.' },
    { id: 'cove_5', kind: 'tags', name: 'Dog Tag Depot', x: 0, y: 1.65, z: 4, hint: 'Recover all 5 dog tags.' },
    { id: 'cove_6', kind: 'combat', name: 'Last Flag', x: 7, y: 2.65, z: -20, hint: 'Clear every hostile in the sector.' }
  ],
  tags: [
    { x: 13, y: 1.15, z: 37 }, { x: -14, y: 1.15, z: 22 }, { x: 11.5, y: 2.65, z: 32.2 }, { x: -23, y: 2.35, z: 15 }, { x: 0, y: 1.65, z: -8 }
  ],
  enemies: [
    { kind: 'octo', x: 8, y: 0, z: 22, radius: 5 },
    { kind: 'octo', x: -9, y: 0, z: 25, radius: 4 },
    { kind: 'soldier', x: 0, y: 0, z: 8, radius: 5 },
    { kind: 'octo', x: -5, y: 0, z: 3, radius: 3.5 },
    { kind: 'hound', x: -23, y: 1.2, z: 15, radius: 3.5, pack: 0 },
    { kind: 'hound', x: -21, y: 1.2, z: 18, radius: 3.5, pack: 1 },
    { kind: 'soldier', x: 24, y: 1.6, z: 14, radius: 3.5 },
    { kind: 'octo', x: 8, y: 1.0, z: -22, radius: 5 },
    { kind: 'soldier', x: -3, y: 1.0, z: -25, radius: 5 },
    { kind: 'octo', x: 13, y: 1.0, z: -30, radius: 4 }
  ],
  landmarks: [
    { type: 'sign', x: 0, z: 40.2, y: 0, rot: Math.PI, text: 'COBALT COVE', sub: 'SECTOR 01 · BOOT CAMP', accent: '#ff5a2c' },
    { type: 'palm', x: 15.5, z: 20.5, y: 0, s: 1.0, rot: 0.4 },
    { type: 'palm', x: -15.5, z: 38.8, y: 0, s: 1.15, rot: 2.1 },
    { type: 'palm', x: 16, z: 38, y: 0, s: 0.9, rot: 4.0 },
    { type: 'palm', x: -15.8, z: 19.5, y: 0, s: 1.05, rot: 1.2 },
    { type: 'palm', x: -8.5, z: 12.3, y: 0, s: 0.95, rot: 3.2 },
    { type: 'palm', x: 8.8, z: 1.2, y: 0, s: 0.9, rot: 5.1 },
    { type: 'palm', x: -13.2, z: 1.6, y: 1.0, s: 1.0, rot: 2.8 },
    { type: 'palm', x: 13.5, z: -33.5, y: 1.0, s: 1.1, rot: 0.2 },
    { type: 'palm', x: -6, z: -32, y: 1.0, s: 0.85, rot: 3.6 },
    { type: 'lighthouse', x: -10.5, z: -33.5, y: 1.0, s: 1.0 },
    { type: 'flag', x: 10.2, z: 36.4, y: 0, color: '#ffcf3e' },
    { type: 'flag', x: -10.2, z: 36.4, y: 0, color: '#ff5a2c' },
    { type: 'flag', x: 5, z: -16.5, y: 1.0, color: '#ffcf3e' },
    { type: 'supply', x: 6.2, z: 37.2, y: 0, rot: 0.3, s: 0.9 },
    { type: 'supply', x: -8, z: 36.6, y: 0, rot: -0.2, s: 0.85 },
    { type: 'supply', x: 10.2, z: -24.5, y: 1.0, rot: 0.5, s: 0.9 },
    { type: 'barrels', x: 14, z: 24, y: 0, n: 3 },
    { type: 'umbrella', x: -12.5, z: 26.5, y: 0, rot: 0.4 },
    { type: 'umbrella', x: 9.5, z: 17.8, y: 0, rot: 2.2 },
    { type: 'boat', x: -31, z: 4, y: -1.5, rot: 0.8, s: 1.1 },
    { type: 'rocks', x: -29, z: 32, y: -1.4, s: 2.4 },
    { type: 'rocks', x: 31, z: 30, y: -1.4, s: 1.8 },
    { type: 'rocks', x: 30, z: -22, y: -1.4, s: 2.2 }
  ]
};

// ===========================================================================
// SECTOR 2 — FROSTBITE RIDGE
// ===========================================================================
const frost = {
  id: 'frost', index: 1, sector: 'SECTOR 02', name: 'FROSTBITE RIDGE', climate: 'Alpine ice field', mood: 'Aurora & whiteout',
  tagline: 'Cold hands. Hot lead.',
  brief: 'A frozen listening post at the top of the world. The aurora hides a supply beacon, the supply beacon hides six Star Cores, and the ice hides absolutely no mercy.',
  theme: THEMES.frost, music: 'frost',
  unlockAfter: 'swamp',
  spawn: { x: 0, y: 0.05, z: 35, yaw: Math.PI },
  platforms: [
    F(0, 27, 0, 30, 22, { h: 4.0 }),
    F(0, 10, 0.3, 10, 8, { h: 2.5 }),
    F(8, 2, 0.9, 8, 8, { h: 3.0 }),
    F(-2, -6, 1.4, 9, 8, { h: 3.4 }),
    F(0, -23, 1.5, 34, 24, { h: 5.0 }),
    F(-22, 20, 2.0, 8, 8, { h: 4.2 }),
    F(-27, 11, 3.6, 6, 6, { h: 5.2 }),
    F(-24, 2, 5.2, 6, 6, { h: 6.6 }),
    F(-23, -7, 6.8, 6, 6, { h: 8.0 }),
    F(23, 22, 0.6, 8, 8, { h: 3.6 }),
    F(26, 13, 2.2, 6, 6, { h: 4.8 }),
    F(24, 5, 3.8, 6, 6, { h: 6.0 }),
    F(26, -3, 5.4, 6, 6, { h: 7.4 }),
    F(10, -26, 3.0, 9, 5, { h: 2.4, kind: 'metal', label: 'CARGO' }),
    F(5.2, -25.2, 2.2, 3.4, 3.2, { h: 2.4, kind: 'crate', label: 'RATIONS' })
  ],
  stars: [
    { id: 'frost_1', kind: 'direct', name: 'Cold Open', x: 0, y: 1.3, z: 22, hint: 'Base camp, straight ahead.' },
    { id: 'frost_2', kind: 'direct', name: 'Ridge Ascent', x: -23, y: 8.0, z: -7, hint: 'The high west ridge. Keep climbing.' },
    { id: 'frost_3', kind: 'direct', name: 'Aurora Spire', x: 26, y: 6.6, z: -3, hint: 'The east spire, high above the ice field.' },
    { id: 'frost_4', kind: 'direct', name: 'Crashed Cargo', x: 10, y: 4.25, z: -26, hint: 'On the roof of the downed cargo plane.' },
    { id: 'frost_5', kind: 'tags', name: 'Frozen Orders', x: -8, y: 1.65, z: 28, hint: 'Recover all 5 dog tags.' },
    { id: 'frost_6', kind: 'combat', name: 'Whiteout', x: 8, y: 3.15, z: -18, hint: 'Clear every hostile in the sector.' }
  ],
  tags: [
    { x: 12, y: 1.15, z: 34 }, { x: -12, y: 1.15, z: 22 }, { x: 0, y: 1.45, z: 10 }, { x: 8, y: 2.05, z: 2 }, { x: -24, y: 3.2, z: 20 }
  ],
  enemies: [
    { kind: 'soldier', x: -6, y: 0, z: 25, radius: 5 },
    { kind: 'soldier', x: 9, y: 0, z: 30, radius: 5 },
    { kind: 'octo', x: 0, y: 0, z: 15, radius: 4 },
    { kind: 'hound', x: 6, y: 0.9, z: 2, radius: 3, pack: 0 },
    { kind: 'hound', x: 10, y: 0.9, z: 2, radius: 3, pack: 1 },
    { kind: 'soldier', x: -22, y: 2.0, z: 20, radius: 3 },
    { kind: 'octo', x: -2, y: 1.4, z: -6, radius: 3.5 },
    { kind: 'soldier', x: 6, y: 1.5, z: -18, radius: 5 },
    { kind: 'hound', x: -9, y: 1.5, z: -28, radius: 5, pack: 0 },
    { kind: 'hound', x: -6, y: 1.5, z: -31, radius: 5, pack: 1 },
    { kind: 'ram', x: 0, y: 1.5, z: -30, radius: 6 },
    { kind: 'octo', x: 14, y: 1.5, z: -22, radius: 4 }
  ],
  landmarks: [
    { type: 'sign', x: 0, z: 41.2, y: 0, rot: Math.PI, text: 'FROSTBITE RIDGE', sub: 'SECTOR 02 · LISTENING POST', accent: '#59e1ff' },
    { type: 'radar', x: 11.5, z: 31.5, y: 0, s: 1.0, rot: 0 },
    { type: 'snowman', x: 12, z: 20.5, y: 0, s: 1.0, rot: -0.4 },
    { type: 'snowman', x: -12.5, z: 18.3, y: 0, s: 0.85, rot: 0.5 },
    { type: 'pine', x: -13.5, z: 36, y: 0, s: 1.15, rot: 0.2 },
    { type: 'pine', x: 13.5, z: 36.5, y: 0, s: 1.0, rot: 1.5 },
    { type: 'pine', x: -13.8, z: 20, y: 0, s: 0.9, rot: 2.4 },
    { type: 'pine', x: 13.6, z: 19, y: 0, s: 1.1, rot: 0.8 },
    { type: 'pine', x: 12.8, z: -18, y: 1.5, s: 1.2, rot: 0.3 },
    { type: 'pine', x: -13.8, z: -31, y: 1.5, s: 1.05, rot: 2.0 },
    { type: 'pine', x: 14.2, z: -32.5, y: 1.5, s: 0.95, rot: 4.1 },
    { type: 'pine', x: -11.8, z: -17.4, y: 1.5, s: 0.85, rot: 5.0 },
    { type: 'flag', x: 10.5, z: 36.2, y: 0, color: '#59e1ff' },
    { type: 'flag', x: -10.5, z: 36.2, y: 0, color: '#ff4d6d' },
    { type: 'supply', x: 5.5, z: 34.2, y: 0, rot: 0.2, s: 0.9 },
    { type: 'supply', x: -9, z: 33.2, y: 0, rot: -0.3, s: 0.85 },
    { type: 'iceSpike', x: -25.5, z: 23.5, y: 2.0, s: 1.2 },
    { type: 'iceSpike', x: 26.5, z: 23.5, y: 0.6, s: 1.0 },
    { type: 'iceSpike', x: -28, z: -10, y: 6.8, s: 1.1 },
    { type: 'iceSpike', x: 28, z: -7, y: 5.4, s: 0.9 },
    { type: 'crashedPlane', x: 10, z: -26, y: 1.5, rot: 0.25, s: 1.0 },
    { type: 'rocks', x: -30, z: 36, y: -1.6, s: 2.6 },
    { type: 'rocks', x: 32, z: 34, y: -1.6, s: 2.0 },
    { type: 'rocks', x: 0, z: -44, y: -1.6, s: 3.2 }
  ]
};

// ===========================================================================
// SECTOR 3 — NEON MANGROVE
// ===========================================================================
const swamp = {
  id: 'swamp', index: 2, sector: 'SECTOR 03', name: 'NEON MANGROVE', climate: 'Bioluminescent swamp', mood: 'Synthwave after midnight',
  tagline: 'The swamp bites back.',
  brief: 'A flooded data-farm where the trees glow, the water hums and the Board’s chrome troopers patrol the boardwalks. Stay on the roots or learn to swim in static.',
  theme: THEMES.swamp, music: 'swamp',
  unlockAfter: 'caldera',
  spawn: { x: 0, y: 0.05, z: 35, yaw: Math.PI },
  platforms: [
    F(0, 28, 0, 28, 20, { h: 3.2 }),
    F(0, 10, 0.4, 10, 8, { h: 2.6 }),
    F(-9, 2, 0.8, 8, 8, { h: 3.0 }),
    F(-2, -6, 1.2, 8, 8, { h: 3.4 }),
    F(8, -11, 1.6, 8, 8, { h: 3.8 }),
    F(0, -26, 2.0, 30, 22, { h: 5.4 }),
    F(-22, 16, 1.5, 8, 8, { h: 4.2 }),
    F(-26, 8, 3.3, 6, 6, { h: 5.6 }),
    F(-22, 0, 5.1, 6, 6, { h: 7.0 }),
    F(-26, -8, 6.9, 6, 6, { h: 8.6 }),
    F(22, 18, 1.0, 8, 8, { h: 4.0 }),
    F(26, 10, 2.8, 6, 6, { h: 5.4 }),
    F(23, 2, 4.6, 6, 6, { h: 6.8 }),
    F(26, -6, 6.4, 6, 6, { h: 8.2 }),
    F(0, -22, 3.6, 7, 7, { h: 4.2, kind: 'temple' }),
    F(0, -29, 5.2, 7, 7, { h: 5.8, kind: 'temple' })
  ],
  stars: [
    { id: 'swamp_1', kind: 'direct', name: 'Warm Neon', x: 0, y: 1.3, z: 22, hint: 'On the landing dock.' },
    { id: 'swamp_2', kind: 'direct', name: 'Canopy Climb', x: -26, y: 8.15, z: -8, hint: 'The tallest glowing tree, west side.' },
    { id: 'swamp_3', kind: 'direct', name: 'Holo Spire', x: 26, y: 7.65, z: -6, hint: 'The neon arch off the east boardwalk.' },
    { id: 'swamp_4', kind: 'direct', name: 'Temple Top', x: 0, y: 6.45, z: -29, hint: 'The roof of the signal temple.' },
    { id: 'swamp_5', kind: 'tags', name: 'Ghost Signal', x: 10, y: 1.65, z: 32, hint: 'Recover all 5 dog tags.' },
    { id: 'swamp_6', kind: 'combat', name: 'Blackout', x: 8, y: 3.65, z: -20, hint: 'Clear every hostile in the sector.' }
  ],
  tags: [
    { x: -11, y: 1.15, z: 36 }, { x: 11, y: 1.15, z: 25 }, { x: -9, y: 1.95, z: 2 }, { x: 8, y: 2.75, z: -11 }, { x: 26, y: 3.95, z: 10 }
  ],
  enemies: [
    { kind: 'soldier', x: 7, y: 0, z: 28, radius: 5 },
    { kind: 'soldier', x: -8, y: 0, z: 23, radius: 5 },
    { kind: 'hound', x: 0, y: 0.4, z: 10, radius: 3, pack: 0 },
    { kind: 'hound', x: 2, y: 0.4, z: 8, radius: 3, pack: 1 },
    { kind: 'octo', x: -9, y: 0.8, z: 2, radius: 3.5 },
    { kind: 'octo', x: 0, y: 1.2, z: -6, radius: 3 },
    { kind: 'soldier', x: 8, y: 1.6, z: -11, radius: 3 },
    { kind: 'hound', x: 8, y: 2.0, z: -22, radius: 5, pack: 0 },
    { kind: 'hound', x: 11, y: 2.0, z: -20, radius: 5, pack: 1 },
    { kind: 'octo', x: -8, y: 2.0, z: -27, radius: 4 },
    { kind: 'ram', x: 9, y: 2.0, z: -31, radius: 5 },
    { kind: 'soldier', x: -24, y: 3.3, z: 8, radius: 2.5 },
    { kind: 'soldier', x: 25, y: 2.8, z: 10, radius: 2.5 }
  ],
  landmarks: [
    { type: 'sign', x: 0, z: 40.2, y: 0, rot: Math.PI, text: 'NEON MANGROVE', sub: 'SECTOR 03 · DATA SWAMP', accent: '#39f5dc' },
    { type: 'mushroom', x: -11.5, z: 33.5, y: 0, s: 1.55, color: '#ff3fa4' },
    { type: 'mushroom', x: 12, z: 22, y: 0, s: 1.2, color: '#39f5dc' },
    { type: 'mushroom', x: -12.5, z: 20.3, y: 0, s: 1.05, color: '#ffcf3e' },
    { type: 'mushroom', x: -12.5, z: -35, y: 2.0, s: 1.8, color: '#39f5dc' },
    { type: 'mushroom', x: 13, z: -35.5, y: 2.0, s: 1.35, color: '#ff3fa4' },
    { type: 'mushroom', x: 12.8, z: -17, y: 2.0, s: 1.0, color: '#ffcf3e' },
    { type: 'neonSign', x: 6, z: -16.8, y: 2.0, rot: 0, text: 'SIGNAL TEMPLE', sub: 'NO REFUNDS', color: '#ff3fa4', w: 6 },
    { type: 'neonSign', x: -8, z: 19, y: 0, rot: 0.1, text: 'MANGLR', sub: 'OPEN 24/7', color: '#39f5dc', w: 4.5 },
    { type: 'pipe', x: 13, z: 30, y: 0, s: 1.0, rot: 0.3 },
    { type: 'pipe', x: -12, z: 1, y: 0.8, s: 0.9, rot: -0.2 },
    { type: 'rootArch', x: 0, z: 17.5, y: 0, w: 12, h: 6.0, color: '#39f5dc' },
    { type: 'lantern', x: -5.5, z: 18.2, y: 0, color: '#ff3fa4' },
    { type: 'lantern', x: 5.5, z: 18.2, y: 0, color: '#39f5dc' },
    { type: 'lantern', x: -13, z: -15.5, y: 2.0, color: '#ffcf3e' },
    { type: 'lantern', x: 13, z: -36.2, y: 2.0, color: '#39f5dc' },
    { type: 'shrine', x: 0, z: -33.5, y: 2.0, s: 1.0 },
    { type: 'supply', x: 6.5, z: 36.5, y: 0, rot: 0.3, s: 0.9 },
    { type: 'supply', x: -8, z: 32.5, y: 0, rot: -0.2, s: 0.85 },
    { type: 'rocks', x: 30, z: 34, y: -1.5, s: 2.0 },
    { type: 'rocks', x: -31, z: 28, y: -1.5, s: 2.4 }
  ]
};

// ===========================================================================
// SECTOR 4 — CINDER CALDERA
// ===========================================================================
const caldera = {
  id: 'caldera', index: 3, sector: 'SECTOR 04', name: 'CINDER CALDERA', climate: 'Volcanic forge', mood: 'Lava & heavy metal',
  tagline: 'The last star is guarded by a machine with a corner office.',
  brief: 'The Board’s forge, built inside a living volcano. Fight across the gantries to the arena and take the final Star Core from THE QUARTERMASTER himself.',
  theme: THEMES.caldera, music: 'caldera',
  unlockAfter: null,
  spawn: { x: 0, y: 0.05, z: 39, yaw: Math.PI },
  platforms: [
    F(0, 32, 0, 28, 18, { h: 3.6 }),
    F(0, 17, 0.2, 8, 8, { h: 2.8, kind: 'metal' }),
    F(0, 7.5, 1.0, 7, 7, { h: 3.6, kind: 'metal' }),
    F(0, -2.5, 1.8, 7, 7, { h: 4.6, kind: 'metal' }),
    F(0, -9.5, 2.2, 5, 4, { h: 4.2, kind: 'metal' }),
    F(0, -24, 2.4, 30, 24, { h: 6.4 }),
    F(-22, 26, 0.8, 8, 8, { h: 4.0 }),
    F(-26, 17, 2.4, 6, 6, { h: 5.4 }),
    F(-22, 8, 4.0, 6, 6, { h: 6.8 }),
    F(-26, -1, 5.6, 6, 6, { h: 8.4 }),
    F(22, 26, 0.8, 8, 8, { h: 4.0 }),
    F(26, 17, 2.4, 6, 6, { h: 5.4 }),
    F(22, 8, 4.0, 6, 6, { h: 6.8 }),
    F(26, -1, 5.6, 6, 6, { h: 8.4 }),
    F(19, -27, 4.0, 7, 7, { h: 5.8, kind: 'metal' }),
    F(22, -32, 5.6, 6, 6, { h: 8.0, kind: 'metal' })
  ],
  stars: [
    { id: 'caldera_1', kind: 'direct', name: 'Into the Fire', x: 0, y: 1.3, z: 28, hint: 'The forge gate, straight ahead.' },
    { id: 'caldera_2', kind: 'direct', name: 'West Gantry', x: -26, y: 6.85, z: -1, hint: 'Climb the west gantry above the lava.' },
    { id: 'caldera_3', kind: 'direct', name: 'East Gantry', x: 26, y: 6.85, z: -1, hint: 'Climb the east gantry above the lava.' },
    { id: 'caldera_4', kind: 'direct', name: 'Foundry Roof', x: 22, y: 6.85, z: -32, hint: 'The foundry roof at the north-east corner of the arena.' },
    { id: 'caldera_5', kind: 'tags', name: 'Last Orders', x: -7, y: 1.65, z: 36, hint: 'Recover all 5 dog tags.' },
    { id: 'caldera_6', kind: 'combat', name: 'The Quartermaster', x: 10.5, y: 4.05, z: -16.5, hint: 'Defeat the Quartermaster and every hostile in the sector.' }
  ],
  tags: [
    { x: 11, y: 1.15, z: 38 }, { x: -11, y: 1.15, z: 30 }, { x: 0, y: 1.25, z: 17 }, { x: 0, y: 2.05, z: 7.5 }, { x: -22, y: 1.95, z: 26 }
  ],
  enemies: [
    { kind: 'soldier', x: 7, y: 0, z: 31, radius: 5 },
    { kind: 'soldier', x: -6, y: 0, z: 26, radius: 5 },
    { kind: 'hound', x: 0, y: 0.2, z: 17, radius: 2.5, pack: 0 },
    { kind: 'hound', x: 1, y: 0.2, z: 15, radius: 2.5, pack: 1 },
    { kind: 'octo', x: -22, y: 0.8, z: 26, radius: 3.5 },
    { kind: 'octo', x: 22, y: 0.8, z: 26, radius: 3.5 },
    { kind: 'soldier', x: 0, y: 1.8, z: -2.5, radius: 2.5 },
    { kind: 'ram', x: -8, y: 2.4, z: -27, radius: 6 },
    { kind: 'hound', x: 9, y: 2.4, z: -30, radius: 6, pack: 0 },
    { kind: 'hound', x: 11, y: 2.4, z: -27, radius: 6, pack: 1 },
    { kind: 'soldier', x: 20, y: 4.0, z: -27, radius: 2 },
    { kind: 'boss', x: 0, y: 2.4, z: -27, radius: 8, name: 'THE QUARTERMASTER' }
  ],
  landmarks: [
    { type: 'sign', x: 0, z: 41.2, y: 0, rot: Math.PI, text: 'CINDER CALDERA', sub: 'SECTOR 04 · THE FORGE', accent: '#ff6a24' },
    { type: 'volcano', x: 0, z: -74, y: -2.4, s: 1.0 },
    { type: 'crane', x: -27, z: 36, y: 0, s: 1.0, rot: 0.3 },
    { type: 'crane', x: 28, z: -42, y: -2.4, s: 0.8, rot: -0.5 },
    { type: 'furnace', x: -11, z: 36.5, y: 0, s: 1.0 },
    { type: 'furnace', x: 12.5, z: 24, y: 0, s: 0.9, rot: 0.1 },
    { type: 'girder', x: -15.5, z: -24, y: 2.4, s: 1.0, rot: 0.0 },
    { type: 'girder', x: 15.5, z: -24, y: 2.4, s: 1.0, rot: 0.0 },
    { type: 'lavaFall', x: -15.5, z: -36.5, y: 2.4, s: 1.0 },
    { type: 'lavaFall', x: 15.5, z: -36.5, y: 2.4, s: 1.0 },
    { type: 'chain', x: -9, z: -12.2, y: 12, s: 1.0 },
    { type: 'chain', x: 9, z: -12.2, y: 12, s: 1.0 },
    { type: 'flag', x: 10.2, z: 38.2, y: 0, color: '#ff6a24' },
    { type: 'flag', x: -10.2, z: 38.2, y: 0, color: '#ffcf3e' },
    { type: 'supply', x: 6, z: 37.2, y: 0, rot: 0.3, s: 0.9 },
    { type: 'supply', x: -9.5, z: 34.2, y: 0, rot: -0.2, s: 0.85 },
    { type: 'barrels', x: 10.5, z: 29.5, y: 0, n: 3 },
    { type: 'rocks', x: -32, z: 10, y: -2.4, s: 2.4 },
    { type: 'rocks', x: 32, z: 12, y: -2.4, s: 2.0 },
    { type: 'rocks', x: -30, z: -18, y: -2.4, s: 2.7 },
    { type: 'rocks', x: 31, z: -16, y: -2.4, s: 2.2 }
  ]
};

export const LEVELS = [cove, frost, swamp, caldera];
export const LEVEL_COUNT = LEVELS.length;

// Helpers used by the UI and tests
export function getLevel(id) { return LEVELS.find((l) => l.id === id) || LEVELS[0]; }
export function levelById(id) { return getLevel(id); }
export function platformTopAt(level, x, z) {
  let best = -Infinity;
  for (const p of level.platforms) {
    if (x >= p.x - p.w / 2 && x <= p.x + p.w / 2 && z >= p.z - p.d / 2 && z <= p.z + p.d / 2) best = Math.max(best, p.top);
  }
  return best;
}
