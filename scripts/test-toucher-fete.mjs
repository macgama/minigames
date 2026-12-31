// Jeux de précision du Mode Fête : un téléphone au réseau lent ne doit pas être désavantagé.
// Usage : npx vite --port 5173 &  puis  node scripts/test-toucher-fete.mjs [jeu…]
// Léa a 200 ms de retard, Tom 5 ms, et leurs horloges sont fausses.
// Vitesse (reflex, duel, peche, chaises) : Léa tape 120 ms avant Tom, elle doit gagner.
// Précision (chrono, nerves, rhythm, tour) : ils tapent ensemble, ils doivent avoir le même résultat.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const pw = (() => { try { return require('playwright'); } catch { return require(execSync('npm root -g').toString().trim() + '/playwright'); } })();
const BASE = process.env.BASE || 'http://localhost:5173/';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const SPEED = { reflex: ['Réflexe', '.fete-field.lights.go, .lights.go'], duel: ['Le duel', '.fete-field.duel.go'], peche: ['La pêche', '.fete-field.peche.dive'], chaises: ['Chaises musicales', '.fete-stop'] };
const EXACT = { chrono: ['10 secondes pile', [9500]], nerves: ['Nerfs d’acier', [2500]], rhythm: ['Dans le rythme', Array.from({ length: 16 }, (_, i) => i * 650 + 40)], tour: ['La tour', [675, 1500, 2300, 3200, 4100]] };
const ids = process.argv.slice(2).length ? process.argv.slice(2) : [...Object.keys(SPEED), ...Object.keys(EXACT)];
const browser = await pw.chromium.launch();

function slowNet({ lag, skew }) {
  const now = Date.now.bind(Date), post = BroadcastChannel.prototype.postMessage;
  window.realNow = () => performance.timeOrigin + performance.now(); Date.now = () => now() + skew;
  BroadcastChannel.prototype.postMessage = function (m) { setTimeout(() => post.call(this, m), lag); };
  // à l'aller comme au retour
  const set = Object.getOwnPropertyDescriptor(BroadcastChannel.prototype, 'onmessage').set;
  Object.defineProperty(BroadcastChannel.prototype, 'onmessage', { set(f) { set.call(this, (e) => setTimeout(() => f(e), lag)); } });
  window.tapAt = (t) => setTimeout(() => document.querySelector('.fete-tap')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })), t - window.realNow());
  for (const f of ['getItem', 'setItem', 'removeItem']) { const o = Storage.prototype[f]; Storage.prototype[f] = function (k, ...a) { return o.call(this, /fete-(tel|places|perso)/.test(k) ? `${lag}/${k}` : k, ...a); }; }
}

async function run(id) {
  const context = await browser.newContext({ locale: 'fr-FR' }); context.setDefaultTimeout(12000); const js = [], host = await context.newPage();
  await context.route((u) => !/localhost|127\.0\.0\.1/.test(u.host), (r) => r.abort()); // sans la boutique : tous les jeux au choix
  host.on('pageerror', (e) => js.push(e.message)); await host.setViewportSize({ width: 1366, height: 768 }); await host.addInitScript(slowNet, { lag: 0, skew: 0 });
  await host.goto(BASE + '?relay=off&peer=off#/jeu/mode-fete'); await host.locator('.intro-card button.btn-primary').first().click();
  const [label, how] = SPEED[id] || EXACT[id];
  await host.locator('.fete-pick', { hasText: label }).first().evaluate((b) => b.click());
  await host.getByText('Valider et inscrire les joueurs').click();
  const room = (await host.locator('.fete .mono').first().textContent()).trim(), pads = [];
  for (const [name, lag, skew] of [['Léa', 200, 7000], ['Tom', 5, -4000]]) {
    const p = await context.newPage(); p.on('pageerror', (e) => js.push(e.message)); await p.addInitScript(slowNet, { lag, skew });
    await p.goto(`${BASE}?relay=off&peer=off#/manette?room=${room}`); await p.locator('input.input').fill(name); await p.getByText('Rejoindre', { exact: true }).click(); await p.getByText('C’est bon !').waitFor(); pads.push(p);
  }
  await wait(1800);
  await host.getByText(/Lancer/).first().evaluate((b) => b.closest('button').click());
  await pads[0].getByText('▶ Lancer l’épreuve').click({ timeout: 8000 });
  const at = (sel) => host.waitForFunction((s) => (document.querySelector(s) ? window.realNow() : 0), sel, { timeout: 25000, polling: 'raf' }).then((h) => h.jsonValue());
  let ok, info;
  if (SPEED[id]) {
    const t = await at(how); await Promise.all(pads.map((p, i) => p.evaluate((x) => window.tapAt(x), t + 500 + i * 120)));
    if (id === 'chaises') { await host.locator('.fete-pawn.off').waitFor(); info = await host.locator('.fete-pawn.off').innerHTML(); ok = !info.includes('🦊'); info = ok ? 'Léa assise' : 'Léa éliminée'; }
    if (id === 'reflex') { info = await (await host.waitForFunction(() => /(Léa|Tom) !/.exec(document.querySelector('.lights.won .word')?.textContent || '')?.[0])).jsonValue(); ok = info.startsWith('Léa'); }
    if (id === 'duel') { info = await (await host.waitForFunction(() => /.* gagne en .*/.exec(document.querySelector('.fete-sign')?.textContent || '')?.[0])).jsonValue(); ok = info.startsWith('Léa'); }
    if (id === 'peche') { info = await (await host.waitForFunction(() => /.* sort le plus gros.*/.exec(document.querySelector('.fete .big-msg')?.textContent || '')?.[0])).jsonValue(); ok = info.startsWith('Léa'); }
  } else {
    // départ commun : la manette de Tom, presque sans retard, passe au gros bouton
    await pads[1].locator('.fete-tap').waitFor({ timeout: 25000 }); const t = await host.evaluate(() => window.realNow()) + (id === 'rhythm' ? 2980 : 0);
    await Promise.all(pads.map((p) => p.evaluate(({ t, how }) => how.forEach((x) => window.tapAt(t + x)), { t, how })));
    if (id === 'tour') {
      await wait(5500); const w = await host.evaluate(() => [...document.querySelectorAll('.fete-towers .blocks')].map((b) => [...b.querySelectorAll('.block:not(.mover)')].filter((x) => !x.getAnimations().length).map((x) => parseFloat(x.style.width))));
      const gap = Math.max(...w[0].map((x, i) => Math.abs(x - (w[1][i] ?? 0)))); ok = w[0].length === w[1].length && gap < 6; info = w.map((l) => l.map((x) => x.toFixed(0)).join('/')).join(' et ');
    } else {
      const re = { chrono: '(\\d+,\\d\\d) s(?! :)', nerves: '(\\d+,\\d\\d) s avant', rhythm: 'écart moyen (\\d+) ms' }[id];
      const v = await (await host.waitForFunction((re) => { const l = [...document.querySelector('.fete').innerText.matchAll(new RegExp(re, 'g'))].map((m) => +m[1].replace(',', '.')).filter((x) => x !== 10); return l.length >= 2 && l.slice(0, 2); }, re, { timeout: 30000 })).jsonValue();
      ok = Math.abs(v[0] - v[1]) <= (id === 'rhythm' ? 30 : 0.04); info = v.join(' et ');
    }
  }
  if (js.length) ok = false;
  console.log(`${ok ? '✓' : '✗'} ${id} : ${info}`, ...js); if (!ok) process.exitCode = 1;
  await context.close();
}
await Promise.all([0, 1, 2].map(async () => { for (let id; (id = ids.shift());) await run(id).catch((e) => { console.log(`✗ ${id} : ${e.message.split('\n')[0]}`); process.exitCode = 1; }); }));
await browser.close();
