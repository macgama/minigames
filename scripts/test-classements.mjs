// Classements mondiaux contre la triche : ticket de partie, invité, compte, score à vérifier, espace admin.
// Usage : serveur Pixel Sports (dépôt mmosports, dossier server), dans un dossier de données vide :
//           ADMIN_KEY=cle-admin-de-test-locale DATA_DIR=/tmp/donnees PORT=2567 npx tsx src/index.ts
//         npx vite --port 5173 &  puis  node scripts/test-classements.mjs
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const pw = (() => { try { return require('playwright'); } catch { return require(execSync('npm root -g').toString().trim() + '/playwright'); } })();
const BASE = process.env.BASE || 'http://localhost:5173/', API = 'http://localhost:2567/api', KEY = 'cle-admin-de-test-locale', PASS = 'secret99', SHOTS = process.env.SHOTS;
const compte = execSync('curl -fsS --retry 3 --retry-all-errors https://manigames.online/compte/compte.js').toString().replace('https://pixelsports.manigames.online/api', API);
const browser = await pw.chromium.launch();
let bad = 0;
const ok = (c, t, x) => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${t}${c ? '' : ' → ' + JSON.stringify(x)}`); };
const tag = Math.random().toString(36).slice(2, 7).replace(/\d/g, 'x');

async function device({ admin = false } = {}) {
  const cx = await browser.newContext({ locale: 'fr-CH', viewport: { width: 390, height: 844 } });
  await cx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => (r.request().url().includes('compte/compte.js') ? r.fulfill({ contentType: 'text/javascript', body: compte }) : r.abort()));
  // en vrai, l'admin est reconnu par son compte Google ; ici, par la clé du serveur local
  if (admin) await cx.route(/\/api\/admin\//, (r) => (r.request().url().endsWith('/hub/me') ? r.fulfill({ json: { admin: true } }) : r.continue({ headers: { ...r.request().headers(), authorization: 'Admin ' + KEY } })));
  const page = await cx.newPage(), errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('dialog', (d) => d.accept());
  const create = async (name) => {
    const box = page.locator('#manigames-compte'); await box.locator('form input').nth(0).fill(name); await box.locator('form input').nth(1).fill(PASS);
    await box.locator('button', { hasText: 'Créer' }).click(); await box.locator('button', { hasText: 'noté' }).click(); await box.locator('.x').click();
  };
  return {
    page, errs, create,
    async open(hash) { await page.goto('about:blank'); await page.goto(`${BASE}?api=${API}&peer=off#${hash}`); await page.waitForFunction(() => window.ManiGames); await page.evaluate(() => window.ManiGames.ready); await page.waitForTimeout(300); },
    async signup(name) { await page.evaluate(() => window.ManiGames.open()); await create(name); },
    /** une vraie partie de 10 Secondes Pile */
    async tenSeconds(ms) { await this.open('/jeu/dix-secondes'); await page.getByRole('button', { name: 'Jouer', exact: true }).click(); const dial = page.getByLabel('Lancer ou arrêter le chrono'); await dial.dispatchEvent('pointerdown'); await page.waitForTimeout(ms); await dial.dispatchEvent('pointerdown'); await page.locator('.results').waitFor(); },
    send: (board, value) => page.evaluate(async ([b, v]) => (await import('/src/core/worldboard.js')).submitScore(b, v), [board, value]),
    shot: (n) => SHOTS && page.screenshot({ path: `${SHOTS}/${n}.png` }),
  };
}
const says = (d, text) => d.page.getByText(text).first().waitFor({ timeout: 40000 }).then(() => true, () => false);

async function guest() {
  const d = await device(); await d.tenSeconds(9000);
  ok(await says(d, /Tu serais .* sur .*compte gratuit/), 'invité : rang possible affiché, compte proposé'); await d.shot('invite');
  await d.page.locator('.results button', { hasText: 'Créer un compte gratuit' }).click(); await d.create('Ina' + tag);
  ok(await says(d, /Tu es .* sur \d+ joueur/), 'compte créé sur l’écran de fin : le résultat entre au classement'); await d.shot('classe');
  await d.open('/defi'); ok(!(await d.page.getByText('Créer un compte gratuit').count()), 'défi du jour : plus de proposition une fois connecté'); ok(!d.errs.length, 'invité : aucune erreur JavaScript', d.errs);
}
async function member() {
  const d = await device(); await d.open('/'); await d.signup('Max' + tag); const asked = []; d.page.on('request', (r) => { if (/minigames\/(start|score)$/.test(r.url()) && r.method() === 'POST') asked.push(r.url().split('/').pop()); });
  await d.tenSeconds(9500); ok(await says(d, /Tu es .* sur \d+ joueur/), 'compte : résultat classé'); ok(asked.join() === 'start,score', 'un ticket au départ, un seul envoi', asked);
  // sans partie : ticket demandé puis attente imposée par le serveur
  const t = Date.now(), r = await d.send('top.saut-infini', 350); ok(r?.rank && Date.now() - t > 6000, 'résultat sans ticket : attente imposée, puis accepté', [r, Date.now() - t]);
  return d;
}
async function review() {
  const cheat = await device(), boss = await device({ admin: true }), name = 'Zed' + tag;
  await cheat.open('/'); await cheat.signup(name);
  const raw = await cheat.page.evaluate(async (api) => (await fetch(api + '/minigames/score', { method: 'POST', body: JSON.stringify({ board: 'top.tir-corde', value: 100, playerId: 'mg-tricheur1', name: 'Zed' }), headers: { Authorization: 'Bearer ' + JSON.parse(localStorage.getItem('manigames.compte')).token } })).status, API);
  ok(raw === 428, 'envoi direct sans ticket : refusé', raw);
  const r = await cheat.send('top.tir-corde', 900); ok(r?.pending, 'score énorme : mis en attente', r);
  await cheat.open('/profil'); await cheat.page.waitForTimeout(800); ok(!(await cheat.page.getByText('Espace admin').isVisible()), 'profil : pas de bouton admin pour les autres comptes'); await cheat.open('/moderation'); ok(await says(cheat, 'réservée au compte admin'), 'page de vérification fermée aux autres comptes');
  await boss.open('/'); await boss.signup('Adm' + tag); await boss.open('/profil'); await boss.shot('profil'); await boss.page.getByText('Espace admin').click(); const row = () => boss.page.locator('section', { hasText: 'Scores à vérifier' }); await row().getByText(name).waitFor(); await boss.shot('verification');
  await row().locator('div', { hasText: name }).getByRole('button', { name: 'Valider' }).last().click(); ok(await says(boss, 'Score validé'), 'score validé par l’admin');
  await boss.page.getByLabel('Jeu').selectOption('tir-corde'); const table = boss.page.locator('section', { hasText: 'Scores classés' }); await table.getByText(name).waitFor();
  await table.getByRole('button', { name: 'Supprimer' }).first().click(); ok(await says(boss, 'Score supprimé'), 'score classé supprimé en un clic');
  ok((await cheat.send('top.tir-corde', 900))?.refused, 'le même score ne revient pas');
  ok(!cheat.errs.length && !boss.errs.length, 'vérification : aucune erreur JavaScript', [cheat.errs, boss.errs]);
}
await Promise.all([guest(), member(), review()].map((p) => p.catch((e) => ok(false, 'arrêt', e.message))));
await browser.close(); console.log(bad ? `${bad} échec(s)` : 'Tout est bon.'); process.exit(bad ? 1 : 0);
