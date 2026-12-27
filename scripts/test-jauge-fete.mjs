// « Stop la jauge » : le personnage doit se poser là où était le curseur au moment du toucher, même si le réseau traîne.
// Usage : npx vite --port 5173 &  puis  node scripts/test-jauge-fete.mjs [retard en ms…]
// Le retard est ajouté à chaque message, dans les deux sens, et l'horloge du téléphone est décalée de 7 s.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const pw = (() => { try { return require('playwright'); } catch { return require(execSync('npm root -g').toString().trim() + '/playwright'); } })();
const BASE = process.env.BASE || 'http://localhost:5173/', SHOTS = process.env.SHOTS;
const LAGS = process.argv.slice(2).map(Number), MAX_GAP = 0.05; // écart admis, en part de la jauge
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await pw.chromium.launch();
let bad = 0;

/** Dans la page : vraie heure gardée dans realNow, horloge décalée, messages retardés (± 15 %). */
function slowNet({ lag, skew }) {
  const now = Date.now.bind(Date), post = BroadcastChannel.prototype.postMessage;
  window.realNow = () => performance.timeOrigin + performance.now(); Date.now = () => now() + skew;
  BroadcastChannel.prototype.postMessage = function (m) { setTimeout(() => post.call(this, m), lag * (0.85 + Math.random() * 0.3)); };
}

for (const lag of LAGS.length ? LAGS : [0, 60, 150]) {
  const context = await browser.newContext({ locale: 'fr-FR' }), host = await context.newPage(), js = [];
  host.on('pageerror', (e) => js.push(e.message));
  await host.setViewportSize({ width: 1366, height: 768 }); await host.addInitScript(slowNet, { lag, skew: 0 });
  await host.goto(BASE + '?relay=off&peer=off#/jeu/mode-fete');
  await host.locator('.intro-card button.btn-primary').first().click();
  await host.locator('.fete-pick', { hasText: 'Stop la jauge' }).first().evaluate((b) => b.click());
  await host.getByText('Valider et inscrire les joueurs').click();
  const room = (await host.locator('.fete .mono').first().textContent()).trim();
  const pad = await context.newPage(); pad.on('pageerror', (e) => js.push(e.message));
  await pad.setViewportSize({ width: 390, height: 844 }); await pad.addInitScript(slowNet, { lag, skew: 7000 });
  await pad.goto(`${BASE}?relay=off&peer=off#/manette?room=${room}`);
  await pad.locator('input.input').fill('Léa'); await pad.getByText('Rejoindre', { exact: true }).click(); await pad.getByText('C’est bon !').waitFor();
  // trajet du curseur, relevé à chaque déplacement
  await host.evaluate(() => { window.path = []; new MutationObserver((l) => l.forEach((m) => { if (m.target.matches?.('.meter .cursor')) window.path.push([window.realNow(), parseFloat(m.target.style.left) / 100]); })).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['style'] }); });
  await host.getByText(/Lancer/).first().evaluate((b) => b.closest('button').click());
  await pad.getByText('▶ Lancer l’épreuve').click({ timeout: 8000 }); // bouton actif après 1,2 s
  const gaps = [];
  for (let r = 1; r <= 5; r++) {
    await host.getByText(`Manche ${r} sur 5`).waitFor({ timeout: 12000 });
    await pad.locator('.fete-tap').waitFor(); await wait(400 + Math.random() * 900);
    const t = await pad.evaluate(() => { const t = window.realNow(); document.querySelector('.fete-tap').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); return t; });
    const pin = host.locator('.meter .marks > span').first(); await pin.waitFor({ state: 'attached' });
    const x = await pin.evaluate((s) => parseFloat(s.style.left) / 100);
    await wait(60); const box = await host.evaluate(() => { const b = document.querySelector('.meter .bar').getBoundingClientRect(), s = document.querySelector('.meter .marks > span').getBoundingClientRect(); return (s.x + s.width / 2 - b.x) / b.width; });
    const seen = await host.evaluate((t) => { const i = window.path.findIndex((p) => p[0] >= t), [a, b] = [window.path[i - 1], window.path[i]]; return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]); }, t);
    gaps.push(x - seen); if (Math.abs(box - x) > 0.005) { bad++; console.log(`✗ personnage dessiné à ${box.toFixed(3)} au lieu de ${x.toFixed(3)}`); }
    if (SHOTS && r === 1) await host.screenshot({ path: `${SHOTS}/jauge-${lag}.png` });
    await host.getByText(`Manche ${r} sur 5`).waitFor({ state: 'detached' });
  }
  const worst = Math.max(...gaps.map(Math.abs)), ok = worst <= MAX_GAP && !js.length; if (!ok) bad++;
  console.log(`${ok ? '✓' : '✗'} retard ${lag} ms : écarts ${gaps.map((g) => (g * 100).toFixed(1) + ' %').join(', ')}`, ...js);
  await context.close();
}
await browser.close();
process.exit(bad ? 1 : 0);
