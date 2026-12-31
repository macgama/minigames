// Mode Fête : l'écran des règles de chaque jeu montre son film d'exemple, qui tourne, sans pousser le bouton « Lancer » hors de l'écran.
// Usage : npx vite --port 5173 &  puis  node scripts/test-exemples-fete.mjs [id1,id2|all|all:1/4] [largeur] [hauteur] [langue]   (SHOTS=/dossier : captures)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require('playwright'); } catch { return require(execSync('npm root -g').toString().trim() + '/playwright'); } })();
const BASE = process.env.BASE || 'http://localhost:5173/', [, , what = 'all', w = 1280, h = 720, lang = 'fr'] = process.argv;
const browser = await chromium.launch(); let bad = 0;
const open = async () => {
  const c = await browser.newContext({ viewport: { width: +w, height: +h } }); await c.route((u) => !/localhost|127\.0\.0\.1/.test(u.host), (r) => r.abort());
  const p = await c.newPage(); await p.goto(`${BASE}?relay=off&peer=off&lang=${lang}#/jeu/mode-fete`); return [c, p];
};
const [c0, p0] = await open(), all = await p0.evaluate(async () => (await import('/src/games/mode-fete.js')).EPREUVES.map((e) => e.id)); await c0.close();
const m = what.match(/^all:(\d+)\/(\d+)$/), ids = what === 'all' ? all : m ? all.filter((_, i) => i % m[2] === m[1] - 1) : what.split(',');
async function check(id) {
  const [c, p] = await open(), err = []; p.on('pageerror', (e) => err.push(e.message));
  try {
    await p.locator('.intro-card button.btn-primary').first().click(); await p.waitForSelector('.fete-valid');
    await p.evaluate(async (g) => {
      const { EPREUVES } = await import('/src/games/mode-fete.js'), { t } = await import('/src/core/i18n.js'), E = EPREUVES.find((e) => e.id === g);
      const l = [...document.querySelectorAll('.fete-pick')].filter((x) => x.textContent.includes(E.icon)); (l.find((x) => [E.name, t(E.name)].some((y) => x.textContent.endsWith(y))) || l[0]).click(); document.querySelector('.fete-valid button').click();
    }, id);
    const room = (await p.locator('.fete .mono').first().textContent()).trim();
    await p.evaluate((r) => { const bc = new BroadcastChannel('mg-party-' + r); ['Léa', 'Tom', 'Mamie', 'Max', 'Zoé', 'Hugo'].forEach((name, i) => bc.postMessage({ type: 'join', id: 'c-' + i, name, dev: 'c-' + i, mid: 'x' + i })); }, room); await p.waitForTimeout(500);
    await p.locator('.fete button', { hasText: /^🎉/ }).first().click(); await p.waitForFunction(() => document.querySelector('.fete-exemple video')?.currentTime > 0.4, null, { timeout: 15000 }); await p.waitForTimeout(700);
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${id}.png` });
    const r = await p.evaluate(() => { const s = document.querySelector('.fete'), v = document.querySelector('.fete-exemple video'); return { src: v.currentSrc, over: s.scrollHeight - s.clientHeight, wide: v.getBoundingClientRect().width }; });
    if (!r.src.includes(`/${id}.mp4`) && !r.src.includes(`/${id}-`)) err.push('mauvais film : ' + r.src); if (r.over > 2) err.push(`dépasse de ${r.over} px`); if (r.wide < 300) err.push(`film trop petit : ${Math.round(r.wide)} px`);
  } catch (e) { err.push(e.message.split('\n')[0]); }
  await c.close(); if (err.length) { bad++; console.log(`✗ ${id} : ${err.join(' ; ')}`); }
}
const todo = [...ids]; await Promise.all(Array.from({ length: 4 }, async () => { while (todo.length) await check(todo.shift()); }));
await browser.close(); console.log(bad ? `${bad} jeu(x) à revoir sur ${ids.length}` : `✓ ${ids.length} jeux ont leur exemple`); process.exit(bad ? 1 : 0);
