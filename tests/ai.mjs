const { chromium } = await import(process.env.PLAYWRIGHT_CORE || '/root/.dsh/bot/workspace/datosprivados/node_modules/playwright-core/index.mjs');
const CHROME = process.env.CHROME_BIN || '/root/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell';
const TEST_URL = process.env.BOXMAN_URL || 'http://127.0.0.1:8765/index.html?test=1';
import assert from 'node:assert/strict';
const exe = CHROME;
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(120000);
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push('[console] ' + m.text()); });
page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 6).join('\n')));
await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
await page.goto(TEST_URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.__boxman && window.__boxman.game && window.__boxman.game.mode === 'title', null, { timeout: 60000 });

// ---------------- Boss three-phase soak ----------------
let r = await page.evaluate(() => {
  const g = window.__boxman.game;
  g.startLevel('caldera', 'veteran', { stars: [] });
  window.__boxmanStep(0.1);
  g.player.invuln = 9999; g.player.hp = 100;
  g.player.pos.set(0, 2.5, -18); g.player.vel.set(0, 0, 0);
  window.__boxmanStep(3.2);
  const boss = g.boss;
  const startEnemies = g.enemies.length;
  const log = [];
  const phase = () => ({ phase: boss.phase, action: boss.action, hp: Math.round(boss.hp), alive: g.enemies.filter(e => e.alive).length, strikes: g.strikes.length, projectiles: g.projectiles.length, summoned: g.enemies.length - startEnemies, alerted: boss.alerted });
  log.push(['start', phase()]);
  // stay at range, let it act
  for (let i = 0; i < 8; i++) { window.__boxmanStep(0.6); g.player.invuln = 9999; log.push(['p1-' + i, phase()]); }
  // force phase 2
  boss.hp = boss.maxHp * 0.64;
  for (let i = 0; i < 8; i++) { window.__boxmanStep(0.6); g.player.invuln = 9999; log.push(['p2-' + i, phase()]); }
  const afterP2 = phase();
  // force phase 3
  boss.hp = boss.maxHp * 0.3;
  for (let i = 0; i < 8; i++) { window.__boxmanStep(0.6); g.player.invuln = 9999; log.push(['p3-' + i, phase()]); }
  const afterP3 = phase();
  // kill everything and let the death cinematic resolve
  for (const e of g.enemies.slice()) if (e.alive) e.takeDamage(1e9, e.center.clone());
  window.__boxmanStep(3.4);
  return { startEnemies, bossAlerted: boss.alerted, afterP2, afterP3, log, bossAlive: boss.alive, bossDefeated: g.bossDefeated, combatReady: g.combatStarUnlocked, alive: g.enemies.filter(e => e.alive).length, strikes: g.strikes.length, mode: g.mode, kills: g.kills };
});
console.log('BOSS phase2:', r.afterP2, 'phase3:', r.afterP3, 'final:', { bossAlive: r.bossAlive, bossDefeated: r.bossDefeated, combatReady: r.combatReady, alive: r.alive });
assert.ok(r.bossAlerted, 'boss should alert when the player enters the arena');
assert.equal(r.afterP2.phase, 2); assert.ok(r.afterP2.summoned >= 2, 'phase 2 should summon backup hounds');
assert.equal(r.afterP3.phase, 3);
assert.ok(r.afterP3.strikes > 0 || r.log.some(l => l[1].strikes > 0), 'boss should create telegraphed strikes');
assert.ok(r.log.some(l => ['missiles', 'geysers', 'slam', 'shoot'].includes(l[1].action)), 'boss should run an attack action');
assert.equal(r.bossAlive, false); assert.equal(r.bossDefeated, true); assert.ok(r.combatReady, 'combat star unlocks after boss + adds + hostiles are dead');
assert.equal(r.alive, 0);
console.log('✓ boss: alert, phase 2 summon, phase 3, telegraphed attacks, defeat');

// ---------------- Enemy AI soak in the three non-boss sectors ----------------
for (const id of ['cove', 'frost', 'swamp']) {
  r = await page.evaluate((id) => {
    const g = window.__boxman.game;
    g.startLevel(id, 'veteran', { stars: [] });
    window.__boxmanStep(0.1);
    g.player.invuln = 9999; g.player.hp = 100;
    let attacks = 0, types = new Set();
    const steps = [];
    const startCount = g.enemies.length;
    for (const e of g.enemies.slice()) {
      if (!e.alive) continue;
      // stand 3m in front of this enemy on its home platform and wake it up
      g.player.pos.set(e.anchor.x, e.home.top + 0.1, e.anchor.y + 3.2); g.player.vel.set(0, 0, 0);
      g.graceTime = 0; g.player.invuln = 9999;
      e.provoke(g.player.pos, false);
      for (let k = 0; k < 4; k++) {
        window.__boxmanStep(0.6);
        g.player.invuln = 9999;
        for (const p of g.projectiles) { types.add(p.type); attacks++; }
        for (const s of g.strikes) types.add('strike:' + s.kind);
        steps.push({ kind: e.kind, state: e.state, alerted: e.alerted, alive: e.alive, hp: Math.round(e.hp) });
      }
      g.player.hp = 100;
    }
    window.__boxmanStep(4);
    return { id, startCount, attacks, types: [...types], projectiles: g.projectiles.length, enemiesAlive: g.enemies.filter(e => e.alive).length, states: [...new Set(steps.map(s => s.kind + ':' + s.state))], mode: g.mode };
  }, id);
  console.log(id, 'AI soak:', { attacks: r.attacks, types: r.types, enemiesAlive: r.enemiesAlive, states: r.states.slice(0, 12) });
  assert.ok(r.attacks > 0, `${id}: enemies should fire some kind of projectile`);
  assert.equal(r.enemiesAlive, r.startCount, `${id}: no enemy should accidentally die or despawn during the AI soak`);
  console.log(`✓ ${id}: all hostiles ran their AI and attacked`);
}

// ---------------- Difficulty scaling ----------------
r = await page.evaluate(() => {
  const g = window.__boxman.game;
  const out = {};
  for (const diff of ['recruit', 'veteran', 'legend']) {
    g.startLevel('cove', diff, { stars: [] });
    window.__boxmanStep(0.05);
    const sol = g.enemies.find(e => e.kind === 'soldier'); const octo = g.enemies.find(e => e.kind === 'octo');
    out[diff] = { soldierHp: sol.maxHp.toFixed(1), octoHp: octo.maxHp.toFixed(1), enemyDamage: g.difficulty.enemyDamage, playerDamage: g.difficulty.playerDamage, fireRate: g.difficulty.enemyFireRate };
  }
  return out;
});
console.log('difficulty:', r);
assert.ok(Number(r.recruit.soldierHp) < Number(r.veteran.soldierHp)); assert.ok(Number(r.veteran.soldierHp) < Number(r.legend.soldierHp));
assert.ok(r.recruit.playerDamage < r.veteran.playerDamage && r.veteran.playerDamage < r.legend.playerDamage);
assert.ok(r.recruit.enemyDamage < r.veteran.enemyDamage && r.veteran.enemyDamage < r.legend.enemyDamage);
console.log('✓ three distinct difficulty profiles');

// ---------------- In-game idle dance ----------------
r = await page.evaluate(() => {
  const g = window.__boxman.game;
  g.startLevel('cove', 'veteran', { stars: [] });
  window.__boxmanStep(0.2);
  // clear hostiles so the sector is calm
  for (const e of g.enemies.slice()) if (e.alive) e.takeDamage(1e9, e.center.clone());
  g.player.pos.set(0, 0.2, 34); g.player.vel.set(0, 0, 0); g.graceTime = 0;
  g.lastInput = performance.now() / 1000 + 100; // pretend the player just stopped touching the controls
  window.__boxmanStep(1.0);
  const y1 = g.player.pos.y;
  const before = g.dancing;
  g.lastInput = performance.now() / 1000 - 10;
  window.__boxmanStep(3.6);
  const during = g.dancing;
  const chip = !document.getElementById('dance-chip').classList.contains('hidden');
  const blend = g.danceBlend;
  g.keys.add('KeyW'); g.lastInput = performance.now() / 1000;
  window.__boxmanStep(0.3); g.keys.delete('KeyW');
  const after = g.dancing;
  return { before, during, chip, blend, after, y: g.player.pos.y };
});
console.log('dance:', r);
assert.equal(r.before, false); assert.equal(r.during, true, 'BoxMan should dance after 3s of no input when safe'); assert.ok(r.chip, 'HUD dance chip should show'); assert.ok(r.blend > 0.5); assert.equal(r.after, false, 'input should stop the dance');
console.log('✓ in-game Supply Shuffle starts on idle and cancels on input');

assert.deepEqual(errors, [], 'no browser/console errors during AI simulation');
console.log('\nALL AI / DIFFICULTY / DANCE TESTS PASSED');
await browser.close();
