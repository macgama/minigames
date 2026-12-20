// Robot de test : lance chaque jeu dans chaque mode et joue au hasard (doigt, souris, clavier).
// Signale les erreurs JavaScript, et dit si la partie est allée jusqu'à l'écran de résultats.
// Usage : npx vite --port 5173 &  puis  node scripts/playtest.mjs [id1,id2] [secondes] [appareil]
//   appareil : phone | tablet | desktop | small (portable 1024×600) (défaut desktop)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const pw = (() => { try { return require('playwright'); } catch { return require(execSync('npm root -g').toString().trim() + '/playwright'); } })();
const { chromium, devices } = pw;

const BASE = process.env.BASE || 'http://localhost:5173/';
const ids = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : null;
const secs = Number(process.argv[3] || 25);
const device = process.argv[4] || 'desktop';
const ctxOpts = device === 'phone' ? devices['iPhone 13'] : device === 'tablet' ? { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true } : device === 'small' ? { viewport: { width: 1024, height: 600 } } : { viewport: { width: 1366, height: 768 } };

const browser = await chromium.launch();
const context = await browser.newContext(ctxOpts);
const page = await context.newPage();
let errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::|favicon|peerjs|colyseus|WebSocket/i.test(m.text())) errors.push('console: ' + m.text()); });
page.on('dialog', (d) => d.accept('pomme').catch(() => {}));
await page.goto(BASE);
await page.waitForTimeout(800);
const games = await page.evaluate(async () => (await import('/src/games/index.js')).GAMES.map((g) => ({ id: g.id, num: g.num, modes: (g.modes || [{ id: null, label: null }]).map((m) => m.label) })));
const list = games.filter((g) => (ids ? ids.includes(g.id) || ids.includes(String(g.num)) : g.num > 60));
const KEYS = ['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyS', 'KeyL', 'KeyA', 'KeyD', 'KeyW', 'Enter', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyE', 'KeyR', 'KeyV', 'KeyP', 'KeyQ', 'KeyJ', 'KeyK'];
const rnd = (a, b) => a + Math.random() * (b - a);
const out = [];
for (const g of list) {
  for (const label of g.modes) {
    errors = [];
    await page.goto(BASE + '#/');
    await page.goto(BASE + '#/jeu/' + g.id);
    await page.waitForTimeout(400);
    if (label) await page.locator('.seg button', { hasText: label }).first().click().catch(() => {});
    await page.locator('.intro-card button.btn-primary').first().click().catch(() => errors.push('no Jouer'));
    const t0 = Date.now(); let ended = false;
    while (Date.now() - t0 < secs * 1000) {
      if (await page.locator('.results').count()) { ended = true; break; }
      const box = await page.locator('.stage').boundingBox().catch(() => null);
      if (!box) break;
      const r = Math.random();
      try {
        if (r < 0.3) {
          const btns = page.locator('.stage button:visible, .stage .btn:visible');
          const n = await btns.count();
          if (n) await btns.nth(Math.floor(Math.random() * n)).click({ timeout: 500, force: true });
        } else if (r < 0.55) {
          await page.mouse.click(box.x + rnd(0.05, 0.95) * box.width, box.y + rnd(0.05, 0.95) * box.height);
        } else if (r < 0.7) {
          const x = box.x + rnd(0.1, 0.9) * box.width, y = box.y + rnd(0.3, 0.95) * box.height;
          await page.mouse.move(x, y); await page.mouse.down();
          await page.mouse.move(x + rnd(-150, 150), y - rnd(0, 300), { steps: 6 });
          await page.waitForTimeout(rnd(20, 400)); await page.mouse.up();
        } else {
          const k = KEYS[Math.floor(Math.random() * KEYS.length)];
          await page.keyboard.down(k); await page.waitForTimeout(rnd(10, 300)); await page.keyboard.up(k);
        }
      } catch { /* élément disparu entre-temps */ }
      await page.waitForTimeout(rnd(20, 120));
    }
    const ov = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    out.push({ game: `${g.num} ${g.id}`, mode: label, ended, overflow: ov, errors: [...new Set(errors)].slice(0, 3) });
    console.log(`${errors.length ? '❌' : '✅'} ${g.num} ${g.id} [${label}] ${ended ? 'fin atteinte' : '…'}${ov ? ' DÉBORDE' : ''} ${[...new Set(errors)].slice(0, 2).join(' | ')}`);
  }
}
await browser.close();
const bad = out.filter((o) => o.errors.length || o.overflow);
console.log(`\n${out.length} parties, ${bad.length} avec problème, ${out.filter((o) => o.ended).length} terminées.`);
