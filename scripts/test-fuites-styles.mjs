// Les styles du Mode Fête restent chargés quand on le quitte : ils ne doivent toucher aucun autre écran.
// Ouvre le Mode Fête, puis enchaîne sans recharger toutes les pages et tous les jeux (chaque mode : fiche,
// quelques secondes de jeu), et signale chaque règle des feuilles fete*.css qui touche un élément.
// Usage : npx vite --port 5173 &  puis  node scripts/test-fuites-styles.mjs [id1,id2|all|all:1/4] [phone|tablet|desktop] [secondes]
//   SHOTS=/dossier : garde une capture de chaque fiche et de chaque partie
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const pw = (() => { try { return require('playwright'); } catch { return require(execSync('npm root -g').toString().trim() + '/playwright'); } })();

const BASE = process.env.BASE || 'http://localhost:5173/';
const ids = process.argv[2] && !/^all/.test(process.argv[2]) ? process.argv[2].split(',') : null;
const [part, parts] = (process.argv[2]?.match(/^all:(\d+)\/(\d+)$/) || [0, 1, 1]).slice(1).map(Number); // all:2/4 : le deuxième quart des jeux
const device = process.argv[3] || 'desktop', secs = Number(process.argv[4] || 1.5);
const opts = { phone: pw.devices['iPhone 13'], tablet: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true }, desktop: { viewport: { width: 1366, height: 768 } } }[device];

const browser = await pw.chromium.launch();
const page = await (await browser.newContext({ locale: 'fr-CH', ...opts })).newPage();
page.setDefaultTimeout(3000);
page.on('dialog', (d) => d.accept('pomme').catch(() => {}));
await page.goto(BASE, { timeout: 30000 });
await page.waitForTimeout(800);
// toutes les feuilles du Mode Fête, comme après une partie
const games = await page.evaluate(async () => { await import('/src/games/mode-fete.js'); await import('/src/games/fete-manette.js'); return (await import('/src/games/index.js')).GAMES.map((g) => ({ id: g.id, modes: (g.modes || [{ label: null }]).map((m) => m.label) })); });

const leaks = new Map(), wide = new Set();
const check = async (where) => {
  const r = await page.evaluate(() => {
    const out = [];
    const walk = (rules) => { for (const r of rules) {
      if (r.selectorText) { for (const s of r.selectorText.split(/,(?![^(]*\))/)) {
        const el = [...document.querySelectorAll(s.replace(/::[\w-]+/g, '').trim() || '*')].find((e) => !/(^|\s)(fete|fd|fc|fa|fp|dr)(-|\s|$)/.test(e.className?.baseVal ?? e.className) && !e.closest('.fete, .fete-pad, .fete-field'));
        if (el) out.push(`${s.trim()}  →  <${el.tagName.toLowerCase()} class="${el.className?.baseVal ?? el.className}">`);
      } } else if (r.cssRules && !(r instanceof CSSKeyframesRule)) walk(r.cssRules);
    } };
    for (const st of document.querySelectorAll('style[data-vite-dev-id*="/fete"]')) walk(st.sheet.cssRules);
    return { out, over: document.documentElement.scrollWidth - innerWidth };
  });
  r.out.forEach((l) => leaks.set(l, (leaks.get(l) || new Set()).add(where)));
  if (r.over > 1) wide.add(`${where} (+${r.over}px)`);
};
const shot = (name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${device}-${name}.jpg`, type: 'jpeg', quality: 60, scale: 'css' }).catch(() => {});
const go = async (hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(350); };

if (!ids) for (const p of ['#/', '#/solo', '#/profil', '#/classements', '#/defi']) { await go(p); await check(p); }
let opened = 0;
for (const g of games.filter((g) => (ids ? ids.includes(g.id) : g.id !== 'mode-fete')).filter((_, i) => i % parts === part - 1)) {
  for (const label of g.modes) {
    await go('#/');
    const ask = page.locator('.leave-ask .btn', { hasText: /^Quitter$/ });
    if (await ask.count()) { await ask.click(); await page.waitForTimeout(300); }
    await go('#/jeu/' + g.id);
    const card = page.locator('.intro-card');
    if (!await card.count()) { console.log('FICHE NON OUVERTE', g.id, label || ''); continue; }
    if (label) await card.locator('.seg button', { hasText: label }).first().evaluate((b) => b.click()).catch(() => console.log('MODE INTROUVABLE', g.id, label));
    await page.waitForTimeout(100);
    await check(`${g.id} fiche`); opened++;
    const name = `${g.id}-${g.modes.indexOf(label)}`; if (label === g.modes[0]) await shot(`${name}-fiche`);
    await card.locator('button.btn-primary').first().evaluate((b) => b.click()).catch(() => console.log('JOUER INTROUVABLE', g.id));
    await page.waitForTimeout(secs * 1000);
    await check(`${g.id} en jeu`); await shot(`${name}-jeu`);
  }
}
console.log(`${games.length} jeux, ${opened} fiches ouvertes (${device})`);
for (const [l, w] of leaks) console.log(`FUITE ${l}   [${w.size} écrans : ${[...w].slice(0, 6).join(', ')}]`);
if (wide.size) console.log('DÉBORDE EN LARGEUR', [...wide].join(', '));
if (!leaks.size) console.log('Aucune fuite');
await browser.close();
process.exit(leaks.size ? 1 : 0);
