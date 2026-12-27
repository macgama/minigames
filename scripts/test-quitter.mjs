// Vérifie « Êtes-vous sûr de vouloir quitter ? » : en-tête, règles, retour arrière, pause, accueil, manigames.online.
// Usage : npx vite --port 5173 &  puis  node scripts/test-quitter.mjs [phone|desktop] [dossier des captures]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium, devices } = (() => { try { return require('playwright'); } catch { return require(execSync('npm root -g').toString().trim() + '/playwright'); } })();
const BASE = process.env.BASE || 'http://localhost:5173/', shots = process.argv[3];
const browser = await chromium.launch();
const context = await browser.newContext({ ...(process.argv[2] === 'phone' ? devices['Pixel 7'] : { viewport: { width: 1366, height: 768 } }), locale: 'fr-CH' });
await context.route('https://manigames.online/', (r) => r.fulfill({ contentType: 'text/html', body: `<title>studio</title><a id=go href="${BASE}">jouer</a>` }));
let bad = 0, page;
const ok = (name, v) => { if (!v) bad++; console.log(v ? '✓' : '✗', name); };
const wait = (ms) => page.waitForTimeout(ms);
const ask = page => page.locator('.leave-ask');
const open = async () => (await ask(page).count()) === 1;
const back = async () => { await page.evaluate(() => history.back()).catch(() => {}); await wait(500); };
const stay = async () => { await ask(page).locator('.btn-primary').click(); await wait(200); };
const leave = async () => { await ask(page).locator('.btn:not(.btn-primary)').click(); await wait(1200); };
const hash = () => page.evaluate(() => location.hash);
const fresh = async (path) => {
  await page?.close(); page = await context.newPage(); page.on('pageerror', (e) => ok('erreur : ' + e.message, false));
  await page.goto('https://manigames.online/');
  if (path != null) { await page.evaluate((u) => { location.href = u; }, BASE + path); await wait(1500); }
};
const play = async () => { await page.locator('.intro-card .btn-primary').first().click(); await wait(700); };

await fresh('#/solo');
await page.evaluate(() => { location.hash = '#/jeu/calcul-rush'; }); await wait(600);
await back(); ok('règles affichées, pas de partie : retour sans question', await hash() === '#/solo');
await page.evaluate(() => { location.hash = '#/jeu/calcul-rush'; }); await wait(600);
await play();
await page.locator('.game-header a').click(); ok('flèche de l’en-tête : question', await open());
if (shots) await page.screenshot({ path: `${shots}/partie.png` });
await stay(); ok('« Continuer » : toujours dans la partie', !(await open()) && await hash() === '#/jeu/calcul-rush' && !(await page.locator('.intro-card').count()));
await page.locator('.game-header button[aria-label="Règles"]').click(); ok('bouton des règles : question', await open()); await stay();
await back(); ok('retour arrière : question', await open()); await stay();
await back(); ok('deuxième retour arrière : question', await open());
await back(); ok('retour arrière sur la question : toujours là', await open() && await hash() === '#/jeu/calcul-rush');
const hud = () => page.locator('.hud').textContent();
const a = await hud(), t0 = await page.evaluate(() => performance.now()); await wait(3000);
ok(`partie en pause (${a})`, a === await hud() && t0 === await page.evaluate(() => performance.now()));
await stay(); await wait(4500); ok(`la partie repart (${await hud()})`, a !== await hud());
await page.locator('.game-header a').click(); await page.keyboard.press('Escape'); ok('Échap : on reste', !(await open()));
await back(); await leave(); ok('retour puis « Quitter » : page d’avant', await hash() === '#/solo');

await fresh('#/jeu/calcul-rush'); await play(); await back(); await leave(); ok('jeu ouvert par un lien : « Quitter » mène à l’accueil', await hash() === '#/');

await fresh(''); await page.mouse.click(5, 300); await wait(200);
await back(); ok('accueil, retour arrière : question', await open() && /Minigames/.test(await ask(page).textContent()));
if (shots) await page.screenshot({ path: `${shots}/accueil.png` });
await stay(); ok('« Rester » : toujours sur l’accueil', await page.title() !== 'studio');
await back(); await leave(); ok('« Quitter » : manigames.online', await page.title() === 'studio');

await fresh(''); await page.locator('.back-manigames').click(); ok('bouton ManiGames : question', await open()); await leave(); ok('puis manigames.online', page.url() === 'https://manigames.online/');

await fresh(''); await page.evaluate(() => { location.hash = '#/jeu/calcul-rush'; }); await wait(500); await play();
await page.locator('.game-header a').click(); await leave(); ok('en-tête puis « Quitter » : accueil', await hash() === '#/');
await page.mouse.click(5, 300); await back(); ok('retour depuis l’accueil après une partie : question', await open()); await leave(); ok('« Quitter » sort de Minigames en une fois', await page.title() === 'studio');

await fresh('#/jeu/mode-fete'); await play(); await wait(1500); await page.locator('.game-header a').click(); ok('Mode Fête : question', await open() && /gardée/.test(await ask(page).textContent()));
const t1 = await page.evaluate(() => performance.now()); await wait(300); ok('Mode Fête : pas de pause (téléphones connectés)', t1 !== await page.evaluate(() => performance.now()));
await browser.close();
console.log(bad ? `${bad} échec(s)` : 'Tout est bon.'); process.exit(bad ? 1 : 0);
