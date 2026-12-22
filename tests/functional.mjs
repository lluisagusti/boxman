const { chromium } = await import(process.env.PLAYWRIGHT_CORE || '/root/.dsh/bot/workspace/datosprivados/node_modules/playwright-core/index.mjs');
const CHROME = process.env.CHROME_BIN || '/root/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell';
const TEST_URL = process.env.BOXMAN_URL || 'http://127.0.0.1:8765/index.html?test=1';
import assert from 'node:assert/strict';
const exe = CHROME;
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
page.setDefaultTimeout(90000);
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push('[console] ' + m.text()); });
page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 5).join('\n')));
await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
await page.goto(TEST_URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.__boxman && window.__boxman.game && window.__boxman.game.mode === 'title', null, { timeout: 60000 });
const step = (s) => page.evaluate((s) => window.__boxmanStep(s), s);
const press = (code) => page.evaluate((code) => { window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); }, code);

// ---------- 1. Title ----------
let r = await page.evaluate(() => ({ mode: window.__boxman.game.mode, loading: document.getElementById('loading').className, titleShown: !document.getElementById('title-screen').classList.contains('hidden') }));
assert.equal(r.mode, 'title'); assert.ok(r.loading.includes('hidden')); assert.ok(r.titleShown);
await step(3.6);
r = await page.evaluate(() => ({ dancing: window.__boxman.game.titleDancing, card: document.getElementById('title-dance').classList.contains('show') }));
assert.ok(r.dancing, 'title BoxMan should dance without input'); assert.ok(r.card, 'title dance card should show');
console.log('✓ title + idle dance trigger');

// ---------- 2. DEPLOY -> cove ----------
await page.click('#btn-deploy');
await step(0.1);
r = await page.evaluate(() => { const g = window.__boxman.game; return { mode: g.mode, level: g.level.id, hud: !document.getElementById('hud').classList.contains('hidden'), titleHidden: document.getElementById('title-screen').classList.contains('hidden'), enemies: g.enemies.length, stars: g.world.stars.length, tags: g.world.tags.length }; });
assert.equal(r.mode, 'playing'); assert.equal(r.level, 'cove'); assert.ok(r.hud && r.titleHidden); assert.equal(r.stars, 6); assert.equal(r.tags, 5); assert.equal(r.enemies, 10);
console.log('✓ DEPLOY starts Cobalt Cove with HUD');

// movement
await step(0.6); // let player settle onto the sand
let before = await page.evaluate(() => { const g = window.__boxman.game; g.player.pos.set(0, 0.2, 34); g.player.vel.set(0, 0, 0); g.graceTime = 5; window.__boxmanStep(0.2); return { z: g.player.pos.z, on: g.player.onGround, hp: g.player.hp }; });
await page.evaluate(() => { window.__boxman.game.keys.add('KeyW'); window.__boxmanStep(0.6); window.__boxman.game.keys.delete('KeyW'); });
r = await page.evaluate(() => ({ z: window.__boxman.game.player.pos.z, x: window.__boxman.game.player.pos.x, hp: window.__boxman.game.player.hp }));
assert.ok(r.z < before.z - 2, `W should move forward (-Z), got z=${r.z} from ${before.z}`);
assert.ok(Math.abs(r.x) < 0.6); assert.equal(r.hp, before.hp, 'player should not be hit during combat grace');
console.log('✓ WASD camera-relative movement');

// jump + double jump
await page.evaluate(() => { const g = window.__boxman.game; g.player.pos.set(0, 0.2, 34); g.player.vel.set(0, 0, 0); g.graceTime = 5; window.__boxmanStep(0.2); });
const baseY = await page.evaluate(() => window.__boxman.game.player.pos.y);
await page.evaluate(() => { const g = window.__boxman.game; g.pressed.add('Space'); g.keys.add('Space'); window.__boxmanStep(0.24); });
const y1 = await page.evaluate(() => window.__boxman.game.player.pos.y);
await page.evaluate(() => { const g = window.__boxman.game; g.pressed.add('Space'); window.__boxmanStep(0.12); });
const y2 = await page.evaluate(() => window.__boxman.game.player.pos.y);
await page.evaluate(() => { const g = window.__boxman.game; g.keys.delete('Space'); window.__boxmanStep(1.6); });
r = await page.evaluate(() => ({ y: window.__boxman.game.player.pos.y, on: window.__boxman.game.player.onGround }));
assert.ok(y1 > baseY + 0.8, `first jump should rise (base ${baseY}, y1 ${y1})`);
assert.ok(y2 > y1 + 0.3, `double jump should rise higher (y1 ${y1}, y2 ${y2})`);
assert.ok(r.on, 'player should land after jumping'); assert.ok(Math.abs(r.y - 0) < 0.2, `land on sand, y=${r.y}`);
console.log('✓ jump + double jump + landing');

// shooting, weapons, reload, grenade
await page.evaluate(() => { const g = window.__boxman.game; g.player.pos.set(0, 0.2, 34); g.player.vel.set(0, 0, 0); g.player.yaw = Math.PI; g.yaw = 0; g.pitch = 0.19; g.fireCd = 0; g.graceTime = 5; window.__boxmanStep(0.2); });
const ammo0 = await page.evaluate(() => window.__boxman.game.weaponState.rifle.ammo);
await page.evaluate(() => { const g = window.__boxman.game; g.fireDown = true; g.fireQueued = true; window.__boxmanStep(0.3); g.fireDown = false; });
const ammo1 = await page.evaluate(() => window.__boxman.game.weaponState.rifle.ammo);
assert.ok(ammo1 < ammo0 && ammo1 >= ammo0 - 5, `rifle should fire, ammo ${ammo0} -> ${ammo1}`);
await press('Digit2');
r = await page.evaluate(() => ({ w: window.__boxman.game.currentWeapon, vis: window.__boxman.game.weapons.shotgun.group.visible }));
assert.equal(r.w, 'shotgun'); assert.ok(r.vis);
await press('Digit3');
assert.equal(await page.evaluate(() => window.__boxman.game.currentWeapon), 'grenade');
const gBefore = await page.evaluate(() => window.__boxman.game.weaponState.grenade.ammo);
await press('KeyG');
await step(0.15);
r = await page.evaluate(() => ({ ammo: window.__boxman.game.weaponState.grenade.ammo, projectiles: window.__boxman.game.projectiles.filter(p => p.type === 'playerGrenade').length }));
assert.equal(r.ammo, gBefore - 1, 'G should throw a grenade'); assert.ok(r.projectiles >= 1, 'a player grenade should exist');
await press('Digit1');
await page.evaluate(() => { const g = window.__boxman.game; g.weaponState.rifle.ammo = 4; g._reload(); window.__boxmanStep(0.2); });
r = await page.evaluate(() => ({ reloading: window.__boxman.game.reloading, ammo: window.__boxman.game.weaponState.rifle.ammo }));
assert.ok(r.reloading && r.ammo === 4);
await step(1.5);
r = await page.evaluate(() => ({ reloading: window.__boxman.game.reloading, ammo: window.__boxman.game.weaponState.rifle.ammo }));
assert.equal(r.reloading, false); assert.equal(r.ammo, 30);
console.log('✓ carbine, shotgun, quick grenade, reload');

// pause via Escape and resume via button
await press('Escape');
r = await page.evaluate(() => ({ paused: window.__boxman.game.paused, overlay: !document.getElementById('pause-screen').classList.contains('hidden') }));
assert.ok(r.paused && r.overlay, 'Escape should pause and show pause overlay');
const posBefore = await page.evaluate(() => { const g = window.__boxman.game; return [g.player.pos.x, g.player.pos.y, g.player.pos.z]; });
await page.evaluate(() => { const g = window.__boxman.game; g.keys.add('KeyW'); window.__boxmanStep(0.5); g.keys.delete('KeyW'); });
const posPaused = await page.evaluate(() => { const g = window.__boxman.game; return [g.player.pos.x, g.player.pos.y, g.player.pos.z]; });
assert.deepEqual(posPaused, posBefore, 'paused game must not simulate');
await page.click('#btn-resume');
r = await page.evaluate(() => ({ paused: window.__boxman.game.paused, overlay: document.getElementById('pause-screen').classList.contains('hidden') }));
assert.equal(r.paused, false); assert.ok(r.overlay);
console.log('✓ pause / resume');

// hitscan: camera aimed at a live octo, bullet from the gun should damage it
r = await page.evaluate(() => {
  const g = window.__boxman.game;
  g.player.hp = 100; g.invuln = 999; g.graceTime = 5;
  const e = g.enemies.find(e => e.alive && e.kind === 'octo');
  const ex = e.pos.x, ez = e.pos.z, top = e.home.top;
  g.player.pos.set(ex, top + 0.05, ez + 5); g.player.vel.set(0, 0, 0);
  g.rig.group.position.copy(g.player.pos);
  g.camera.position.set(ex, top + 2.0, ez + 10); g.camera.lookAt(e.center); g.camera.updateMatrixWorld(true);
  const aim = g._aimTarget();
  const before = e.hp;
  g._fireHitscan({ range: 90, pellets: 1, damage: 17, spread: 0 }, g._muzzleWorld());
  return { before, after: e.hp, aimKind: aim.enemy && aim.enemy.kind, aimHp: aim.enemy && aim.enemy.hp };
});
assert.ok(r.after < r.before || r.aimHp < r.before, `hitscan should damage the aimed enemy: ${JSON.stringify(r)}`);
console.log('✓ hitscan aiming + damage', r);

// ---------- 3. partial stars do not unlock the next sector ----------
r = await page.evaluate(() => {
  const g = window.__boxman.game;
  const direct = g.world.stars.filter(s => s.kind === 'direct' && !s.collected).slice(0, 2);
  for (const s of direct) { g.player.pos.set(s.data.x, s.data.y - 1.0, s.data.z); g.player.vel.set(0, 0, 0); window.__boxmanStep(0.06); }
  return { collected: g.collectedStars.size, saveStars: window.__boxmanUI.save.stars.cove.length, unlocked: window.__boxmanUI.save.unlocked, complete: g.mode };
});
assert.equal(r.collected, 2); assert.equal(r.saveStars, 2); assert.equal(r.unlocked, 1); assert.equal(r.complete, 'playing');
console.log('✓ direct star pickup + progression saved, 2/6 does not unlock');

// ---------- 4. collect everything in the current sector ----------
async function collectSector() {
  return await page.evaluate(() => {
    const g = window.__boxman.game;
    g.player.invuln = 999; g.player.hp = 100;
    // defeat every hostile
    for (const e of g.enemies.slice()) if (e.alive) e.takeDamage(1e9, e.center.clone());
    window.__boxmanStep(3.1); // boss death timer + drops settle
    // recover every dog tag
    for (const t of g.world.tags) {
      if (t.collected) continue;
      g.player.pos.set(t.data.x, t.data.y - 0.95, t.data.z); g.player.vel.set(0, 0, 0); window.__boxmanStep(0.07);
    }
    window.__boxmanStep(0.1);
    // grab every currently available star (direct + unlocked pedestals)
    let safety = 0;
    let remaining = g.world.stars.filter(s => !s.collected).length;
    while (remaining > 0 && safety++ < 20) {
      for (const s of g.world.stars) {
        if (s.collected) continue;
        if (!(s.kind === 'direct' || s.unlocked)) continue;
        g.player.pos.set(s.data.x, s.data.y - 1.0, s.data.z); g.player.vel.set(0, 0, 0); window.__boxmanStep(0.07);
      }
      remaining = g.world.stars.filter(s => !s.collected).length;
      if (remaining > 0) window.__boxmanStep(0.2);
    }
    window.__boxmanStep(1.6);
    return { level: g.level.id, collected: g.collectedStars.size, remaining, mode: g.mode, tags: g.tagsCollected, kills: g.kills, alive: g.enemies.filter(e => e.alive).length, combatReady: g.combatStarUnlocked, tagReady: g.tagStarUnlocked, saveStars: window.__boxmanUI.save.stars[g.level.id].length, unlocked: window.__boxmanUI.save.unlocked, completeShown: !document.getElementById('complete-screen').classList.contains('hidden'), title: document.getElementById('complete-title').textContent, nextText: document.getElementById('btn-next').textContent, nextHidden: document.getElementById('btn-next').classList.contains('hidden') };
  });
}
r = await collectSector();
console.log('cove done:', r);
assert.equal(r.collected, 6); assert.equal(r.remaining, 0); assert.equal(r.mode, 'complete'); assert.ok(r.completeShown); assert.equal(r.saveStars, 6); assert.equal(r.unlocked, 2);
assert.match(r.nextText, /FROSTBITE RIDGE/);
console.log('✓ all 6 stars -> sector complete, next sector unlocked & save updated');

// ---------- 5. Next sector button loads Frostbite Ridge ----------
await page.click('#btn-next');
await step(0.1);
r = await page.evaluate(() => { const g = window.__boxman.game; return { mode: g.mode, level: g.level.id, hud: !document.getElementById('hud').classList.contains('hidden'), completeHidden: document.getElementById('complete-screen').classList.contains('hidden'), enemies: g.enemies.length, boss: !!g.boss, stars: g.collectedStars.size }; });
assert.equal(r.mode, 'playing'); assert.equal(r.level, 'frost'); assert.ok(r.hud && r.completeHidden); assert.equal(r.boss, false); assert.equal(r.stars, 0);
console.log('✓ NEXT SECTOR loads Frostbite Ridge with a clean slate');

// ---------- 6. Complete the remaining three sectors ----------
for (const [id, nextId, expectedTitle] of [['frost', 'swamp', 'SECTOR CLEARED'], ['swamp', 'caldera', 'SECTOR CLEARED'], ['caldera', null, 'THE SKY IS BACK']]) {
  r = await collectSector();
  console.log(id, 'done:', { mode: r.mode, collected: r.collected, tags: r.tags, kills: r.kills, alive: r.alive, saveUnlocked: r.unlocked, title: r.title });
  assert.equal(r.level, id); assert.equal(r.collected, 6, `${id}: all stars collected`); assert.equal(r.mode, 'complete', `${id}: mode complete`); assert.ok(r.completeShown, `${id}: overlay visible`); assert.equal(r.title, expectedTitle);
  if (id === 'caldera') {
    assert.equal(r.nextHidden, true, 'final sector hides next button'); assert.equal(r.unlocked, 4); assert.equal(r.combatReady, true);
    const completed = await page.evaluate(() => window.__boxmanUI.save.completed);
    assert.equal(completed, true, 'save.completed after final sector');
  } else {
    assert.match(r.nextText, new RegExp(nextId === 'swamp' ? 'NEON MANGROVE' : 'CINDER CALDERA'));
    await page.click('#btn-next'); await step(0.1);
    const cur = await page.evaluate(() => ({ mode: window.__boxman.game.mode, level: window.__boxman.game.level.id }));
    assert.equal(cur.mode, 'playing'); assert.equal(cur.level, nextId);
  }
}
console.log('✓ full four-sector tour, every star, boss sector and final ending');

// persistence
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('boxman_save_v2')));
assert.equal(saved.unlocked, 4); assert.equal(saved.stars.caldera.length, 6); assert.equal(saved.stars.frost.length, 6);
console.log('✓ localStorage persistence');

assert.deepEqual(errors, [], 'no browser/console errors');
console.log('\nALL FUNCTIONAL TESTS PASSED');
await browser.close();
