// Mode Fête sans le jeu complet : quand le départ est refusé (pas de compte, partie du jour déjà jouée, pas d'internet),
// la raison doit se voir tout de suite, sans défiler, sur toutes les tailles d'écran.
// Usage : npx vite --port 5173 &  puis  node scripts/test-lancer-fete.mjs [dossier des captures]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require('playwright'); } catch { return require(execSync('npm root -g').toString().trim() + '/playwright'); } })();
const BASE = (process.env.BASE || 'http://localhost:5173/') + '?relay=off&peer=off', shots = process.argv[2];
const SIZES = { 'petit ordinateur': [1280, 600], ordinateur: [1366, 768], tablette: [768, 1024], téléphone: [390, 844], 'petit téléphone': [360, 640], couché: [740, 360] };
const CASES = {
  'sans compte': { text: 'Connecte-toi à ton compte', button: 'Me connecter' },
  'déjà jouée': { token: true, status: 429, body: () => ({ error: 'déjà', next: Date.now() + 36e5 }), text: 'Ta partie gratuite du jour est utilisée', button: 'Acheter le jeu' },
  'sans internet': { token: true, text: 'Pas de connexion internet' },
};
/** Module du compte simulé : ouvrir la fenêtre connecte tout de suite. */
const COMPTE = `{ const fns = []; window.ManiGames = { account: null, rev: 0, ready: Promise.resolve(), save() {}, stats() {}, load: () => ({}), onchange: (f) => fns.push(f), open() { this.account = { id: 'a', name: 'Essai' }; fns.forEach((f) => f()); } }; }`;
const browser = await chromium.launch(); let bad = 0;
const ok = (name, v) => { if (!v) bad++; console.log(v ? '✓' : '✗', name); };
/** Vraiment sous les yeux : entier dans l'écran, et rien par-dessus. */
const inView = (l) => l.evaluate((el) => { const r = el.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.top >= 0 && r.bottom <= innerHeight && r.height > 0 && !!top && (el.contains(top) || top.contains(el)); }).catch(() => false);

for (const [caseName, c] of Object.entries(CASES)) for (const [size, [width, height]] of Object.entries(SIZES)) {
  const context = await browser.newContext({ locale: 'fr-CH', viewport: { width, height } });
  await context.route((u) => !/localhost|127\.0\.0\.1/.test(u.host), (r) => {
    if (c.status && r.request().url().includes('/minigames/shop/party') && r.request().method() === 'POST') return r.fulfill({ status: c.status, json: c.body(), headers: { 'Access-Control-Allow-Origin': '*' } });
    if (c.status && r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*, Authorization, Content-Type', 'Access-Control-Allow-Methods': '*' } });
    if (r.request().url().includes('/compte/compte.js')) return r.fulfill({ contentType: 'text/javascript', body: COMPTE });
    return r.abort();
  });
  const page = await context.newPage(); page.setDefaultTimeout(9000); page.on('pageerror', (e) => ok('erreur : ' + e.message, false));
  await page.goto(BASE);
  // boutique ouverte, sans le jeu complet
  await page.evaluate(async (token) => { const { store } = await import('/src/core/store.js'); store.set('shop', { mode: 'stripe', test: false, me: token ? {} : null }); if (token) localStorage.setItem('manigames.compte', JSON.stringify({ token: 'essai', user: {} })); }, !!c.token);
  await page.goto(BASE + '#/jeu/mode-fete'); await page.reload();
  await page.getByRole('button', { name: 'Jouer', exact: true }).click();
  await page.getByText('Valider et inscrire les joueurs').click();
  await page.getByText('+ Joueur sur cet écran').click(); await page.getByText('+ Joueur sur cet écran').click();
  await page.getByRole('button', { name: /Lancer \d+ jeu/ }).click();
  const msg = page.getByText(c.text).first();
  await msg.waitFor({ state: 'attached' }).catch(() => {});
  await page.waitForTimeout(500);
  const label = `${caseName}, ${size}`;
  ok(`${label} : raison visible`, await inView(msg));
  if (c.button) ok(`${label} : bouton « ${c.button} » visible`, await inView(page.locator('.fete').getByText(c.button).first()));
  ok(`${label} : bouton de départ visible`, await inView(page.getByRole('button', { name: /Lancer \d+ jeu/ })));
  if (shots) await page.screenshot({ path: `${shots}/${label.replace(/[ ,]+/g, '-')}.png` });
  if (!c.token) {
    await page.locator('.fete-refus').getByText('Me connecter').click();
    ok(`${label} : la demande disparaît une fois connecté`, await page.locator('.fete-refus').waitFor({ state: 'detached', timeout: 3000 }).then(() => true, () => false) && await page.getByRole('button', { name: /Lancer \d+ jeu/ }).count() === 1);
  }
  await context.close();
}
await browser.close();
console.log(bad ? `${bad} problème(s)` : 'Tout est bon'); process.exit(bad ? 1 : 0);
