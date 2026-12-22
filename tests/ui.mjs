const { chromium } = await import(process.env.PLAYWRIGHT_CORE || '/root/.dsh/bot/workspace/datosprivados/node_modules/playwright-core/index.mjs');
const CHROME = process.env.CHROME_BIN || '/root/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell';
const TEST_URL = process.env.BOXMAN_URL || 'http://127.0.0.1:8765/index.html?test=1';
import assert from 'node:assert/strict';
const exe = CHROME;
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(90000);
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push('[console] ' + m.text()); });
page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 5).join('\n')));
await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
await page.goto(TEST_URL, { waitUntil: 'load' });
await page.waitForFunction(() => window.__boxman && window.__boxman.game && window.__boxman.game.mode === 'title', null, { timeout: 60000 });

// loading screen has the Flux key art
let r = await page.evaluate(() => ({ keys: Object.keys(window.__BOXMAN_ART__), keyart: window.__BOXMAN_ART__.keyart.length, thumbs: Object.keys(window.__BOXMAN_THUMBS__), loadingBg: getComputedStyle(document.getElementById('loading')).backgroundImage }));
assert.deepEqual(r.thumbs.sort(), ['caldera', 'cove', 'frost', 'swamp']);
assert.ok(r.keys.includes('keyart') && r.keyart > 100000);
assert.ok(r.loadingBg.includes('data:image/jpeg'), 'loading screen should use the Flux key art');
console.log('✓ Flux key art, four sector cards and dossier portraits are embedded');

// title dance card
await page.evaluate(() => window.__boxmanStep(3.6));
r = await page.evaluate(() => ({ dancing: window.__boxman.game.titleDancing, card: document.getElementById('title-dance').classList.contains('show') }));
assert.ok(r.dancing && r.card);
console.log('✓ title Supply Shuffle card appears when idle');

// sector map
await page.click('#btn-sectors');
r = await page.evaluate(() => ({
  overlay: !document.getElementById('level-select').classList.contains('hidden'),
  cards: document.querySelectorAll('.level-card').length,
  locked: document.querySelectorAll('.level-card.locked').length,
  thumbs: document.querySelectorAll('.card-art.has-thumb').length,
  bg: getComputedStyle(document.querySelector('.card-art.has-thumb')).backgroundImage,
  frostDisabled: document.querySelector('.card-btn[data-level="frost"]').disabled,
  diffBtns: document.querySelectorAll('.diff-btn').length,
  activeDiff: document.querySelector('.diff-btn.active').dataset.diff,
  mode: window.__boxman.game.mode
}));
assert.ok(r.overlay); assert.equal(r.cards, 4); assert.equal(r.locked, 3); assert.equal(r.thumbs, 4); assert.ok(r.bg.includes('data:image/jpeg')); assert.ok(r.frostDisabled); assert.equal(r.diffBtns, 3); assert.equal(r.activeDiff, 'veteran'); assert.equal(r.mode, 'title');
console.log('✓ sector map: 4 Flux cards, only Cobalt Cove unlocked, 3 difficulties');

// difficulty selector
await page.click('.diff-btn[data-diff="legend"]');
r = await page.evaluate(() => ({ active: document.querySelector('.diff-btn.active').dataset.diff, save: window.__boxmanUI.save.difficulty, desc: document.getElementById('diff-desc').textContent }));
assert.equal(r.active, 'legend'); assert.equal(r.save, 'legend'); assert.ok(r.desc.length > 20);
console.log('✓ difficulty selector persists LEGEND');

// 5 stars must not unlock Frostbite Ridge; 6 stars must
await page.evaluate(() => { const ui = window.__boxmanUI; const l = window.__boxman.LEVELS[0]; ui.addStars('cove', l.stars.slice(0, 5).map(s => s.id)); ui.openLevelSelect(); });
r = await page.evaluate(() => ({ locked: document.querySelectorAll('.level-card.locked').length, frostDisabled: document.querySelector('.card-btn[data-level="frost"]').disabled, count: document.querySelector('.level-card .card-count').textContent }));
assert.equal(r.locked, 3); assert.ok(r.frostDisabled); assert.equal(r.count, '5/6');
await page.evaluate(() => { const ui = window.__boxmanUI; const l = window.__boxman.LEVELS[0]; ui.addStars('cove', [l.stars[5].id]); ui.openLevelSelect(); });
r = await page.evaluate(() => ({ locked: document.querySelectorAll('.level-card.locked').length, frostDisabled: document.querySelector('.card-btn[data-level="frost"]').disabled, cleared: document.querySelectorAll('.cleared-ribbon').length, unlocked: window.__boxmanUI.save.unlocked, count: document.querySelector('.level-card .card-count').textContent }));
assert.equal(r.locked, 2); assert.equal(r.frostDisabled, false); assert.equal(r.cleared, 1); assert.equal(r.unlocked, 2); assert.equal(r.count, '6/6');
console.log('✓ all 6 stars required before the next sector unlocks');

// launch Frostbite Ridge on LEGEND via the sector card
await page.click('.card-btn[data-level="frost"]');
await page.evaluate(() => window.__boxmanStep(0.2));
r = await page.evaluate(() => { const g = window.__boxman.game; return { mode: g.mode, level: g.level.id, diff: g.difficulty.id, hudDiff: document.getElementById('hud-diff').textContent, hudLevel: document.getElementById('hud-level').textContent, titleHidden: document.getElementById('title-screen').classList.contains('hidden'), enemyHp: g.enemies[0].maxHp, ok: !document.getElementById('hud').classList.contains('hidden') }; });
assert.equal(r.mode, 'playing'); assert.equal(r.level, 'frost'); assert.equal(r.diff, 'legend'); assert.equal(r.hudDiff, 'LEGEND'); assert.equal(r.hudLevel, 'FROSTBITE RIDGE'); assert.ok(r.titleHidden && r.ok);
console.log('✓ sector card launches Frostbite Ridge on LEGEND difficulty');

// pause menu, manual from pause, and resume
await page.evaluate(() => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true })); });
r = await page.evaluate(() => ({ paused: window.__boxman.game.paused, overlay: !document.getElementById('pause-screen').classList.contains('hidden') }));
assert.ok(r.paused && r.overlay);
await page.click('#btn-pause-manual');
r = await page.evaluate(() => ({ manual: !document.getElementById('manual-screen').classList.contains('hidden'), pauseStill: !document.getElementById('pause-screen').classList.contains('hidden') }));
assert.ok(r.manual && r.pauseStill);
await page.click('#btn-manual-close');
r = await page.evaluate(() => ({ manualHidden: document.getElementById('manual-screen').classList.contains('hidden'), pauseStill: !document.getElementById('pause-screen').classList.contains('hidden') }));
assert.ok(r.manualHidden && r.pauseStill);
await page.click('#btn-resume');
await page.evaluate(() => window.__boxmanStep(0.1));
r = await page.evaluate(() => ({ paused: window.__boxman.game.paused, pauseHidden: document.getElementById('pause-screen').classList.contains('hidden'), hud: !document.getElementById('hud').classList.contains('hidden') }));
assert.equal(r.paused, false); assert.ok(r.pauseHidden && r.hud);
console.log('✓ pause → field manual → close → resume');

// abort to title, open manual from title
await page.evaluate(() => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true })); });
await page.click('#btn-pause-title');
await page.evaluate(() => window.__boxmanStep(0.1));
r = await page.evaluate(() => ({ mode: window.__boxman.game.mode, title: !document.getElementById('title-screen').classList.contains('hidden'), deployLabel: document.getElementById('btn-deploy').textContent.replace(/\s+/g, ' ').trim() }));
assert.equal(r.mode, 'title'); assert.ok(r.title); assert.match(r.deployLabel, /CONTINUE TOUR/);
await page.click('#btn-manual');
await page.waitForFunction(() => Array.from(document.querySelectorAll('.enemy-art img')).every(img => img.complete && img.naturalWidth > 0), null, { timeout: 30000 });
r = await page.evaluate(() => ({
  manual: !document.getElementById('manual-screen').classList.contains('hidden'),
  headerBg: getComputedStyle(document.querySelector('.manual-head')).backgroundImage,
  portraits: document.querySelectorAll('.enemy-art img').length,
  portraitSizes: Array.from(document.querySelectorAll('.enemy-art img')).map(i => i.naturalWidth + 'x' + i.naturalHeight),
  scrollable: document.getElementById('manual-screen').scrollHeight > window.innerHeight + 200,
  hasLore: document.querySelector('.dossier.lead').textContent.includes('Sgt. BoxMan was never supposed to be a hero')
}));
assert.ok(r.manual); assert.ok(r.headerBg.includes('data:image/jpeg')); assert.equal(r.portraits, 5); assert.ok(r.portraitSizes.every(s => !s.startsWith('0x'))); assert.ok(r.scrollable); assert.ok(r.hasLore);
console.log('✓ field manual: Flux cover art, five enemy portraits and full lore', r.portraitSizes.join(', '));
await page.click('#btn-manual-close');
r = await page.evaluate(() => ({ hidden: document.getElementById('manual-screen').classList.contains('hidden'), title: !document.getElementById('title-screen').classList.contains('hidden') }));
assert.ok(r.hidden && r.title);

// audio context smoke test (first interaction unlocks WebAudio; music scheduler must not throw)
await page.evaluate(() => { window.__boxman.audio.init(); window.__boxman.audio.startMusic('caldera'); });
await page.waitForTimeout(1200);
r = await page.evaluate(() => ({ ctx: !!window.__boxman.audio.ctx, track: window.__boxman.audio.trackId, ready: window.__boxman.audio.ready }));
assert.ok(r.ctx && r.ready); assert.equal(r.track, 'caldera');
console.log('✓ WebAudio initializes and schedules a track (~1.2s smoke test)');

assert.deepEqual(errors, [], 'no browser/console errors');
console.log('\nALL UI / STORAGE / AUDIO TESTS PASSED');
await browser.close();
