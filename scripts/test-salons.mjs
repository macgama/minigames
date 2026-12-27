// Vérifie les salons privés en ligne sur les 9 jeux à plusieurs : création, lien, code, départ, revanche, retardataire, coupure.
// Usage : serveur mmosports (PORT=2567 npx tsx src/index.ts), npx vite --port 5173, puis node scripts/test-salons.mjs [all|rejouer|jeu,jeu] [dossier des captures]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium, devices } = (() => { try { return require('playwright'); } catch { return require(execSync('npm root -g').toString().trim() + '/playwright'); } })();
const BASE = (process.env.BASE || 'http://localhost:5173/') + '?relay=ws://127.0.0.1:2567&api=http://127.0.0.1:2567/api';
const ALL = ['ligne-rouge', 'glouton', 'dernier-debout', 'bluff-pixel', 'vrai-ou-fake', 'calcul-rush', 'tap-royale', 'course-mots', 'pixel-war'];
const games = process.argv[2] === 'rejouer' ? [] : process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : ALL, shots = process.argv[3];
const browser = await chromium.launch();
let bad = 0;
const ok = (name, v) => { if (!v) bad++; console.log(v ? '✓' : '✗', name); };
const device = async (opts, game) => {
  const c = await browser.newContext({ locale: 'fr-CH', ...opts }); const p = await c.newPage();
  p.on('pageerror', (e) => ok(`${game} : erreur ${e.message}`, false)); return p;
};
const phone = devices['Pixel 7'], small = { ...devices['iPhone SE'], defaultBrowserType: undefined }, pc = { viewport: { width: 1366, height: 768 } };
const has = (p, text, ms = 8000) => p.getByText(text).first().waitFor({ timeout: ms }).then(() => true, () => false);
const online = async (p) => { await p.locator('.seg button', { hasText: /en ligne/i }).click(); await p.locator('.intro-card .btn-primary').first().click(); };

async function run(game) {
  const [a, b, c] = await Promise.all([device(phone, game), device(pc, game), device(small, game)]);
  await a.goto(`${BASE}#/jeu/${game}`); await online(a);
  await a.getByText('Créer un salon pour mes amis').click();
  const code = await a.locator('.salon-code').textContent();
  ok(`${game} : salon ${code}, départ bloqué tant qu'on est seul`, await has(a, 'En attente de tes amis') && await a.locator('.salon-box .btn-lg').isDisabled());
  // B arrive par le lien, C tape le code
  await b.goto(`${BASE}#/jeu/${game}?salon=${code}`);
  ok(`${game} : l'invitation est annoncée`, await has(b, 'Un ami t’invite à jouer'));
  await b.locator('.intro-card .btn-primary').first().click();
  await c.goto(`${BASE}#/jeu/${game}`); await online(c);
  await c.locator('.salon-input').fill(code.toLowerCase()); await c.getByText('Rejoindre').click();
  ok(`${game} : trois joueurs dans le salon`, await has(a, 'Lancer la partie à 3'));
  await b.locator('.salon-input.name').fill('Zoé'); await b.locator('.salon-input.name').press('Enter');
  ok(`${game} : prénom vu par les autres`, await has(a, 'Zoé') && await has(c, 'Zoé'));
  ok(`${game} : seul le premier arrivé peut lancer`, await has(b, 'lance la partie quand tout le monde est là') && await b.locator('.salon-box .btn-lg').isHidden());
  if (shots) await Promise.all([[a, 'tel'], [b, 'pc'], [c, 'petit']].map(([p, n]) => p.screenshot({ path: `${shots}/${game}-${n}.png` })));
  await a.locator('.salon-box .btn-lg').click();
  const gone = await Promise.all([a, b, c].map((p) => p.locator('.salon-box').waitFor({ state: 'detached', timeout: 5000 }).then(() => true, () => false)));
  ok(`${game} : la partie part chez les trois`, gone.every(Boolean));
  // retardataire pendant la partie
  const d = await device(pc, game);
  await d.goto(`${BASE}#/jeu/${game}?salon=${code}`); await d.locator('.intro-card .btn-primary').first().click();
  ok(`${game} : retardataire prévenu`, await has(d, 'en pleine partie'));
  await d.getByText('Quitter le salon').click(); ok(`${game} : quitter le salon mène au choix`, await has(d, 'Joueurs au hasard'));
  await a.waitForTimeout(6000);
  if (shots) await Promise.all([[a, 'tel'], [b, 'pc'], [c, 'petit']].map(([p, n]) => p.screenshot({ path: `${shots}/${game}-jeu-${n}.png` })));
  ok(`${game} : pas de message « serveur injoignable »`, !(await a.getByText('Serveur injoignable').count()));
  await Promise.all([a, b, c, d].map((p) => p.context().close()));
}
/** Partie finie : « Rejouer » ramène au même salon. Connexion coupée dans le salon (appli de messages ouverte) : retour tout seul. */
async function again(game = 'calcul-rush') {
  const [a, b] = await Promise.all([device(phone, game), device(pc, game)]);
  await a.addInitScript(() => { const W = WebSocket; window.socks = []; window.WebSocket = class extends W { constructor(...x) { super(...x); window.socks.push(this); } }; });
  await a.goto(`${BASE}#/jeu/${game}?salon=QRST`); await a.locator('.intro-card .btn-primary').first().click();
  await has(a, 'En attente de tes amis');
  await a.evaluate(() => window.socks.filter((s) => s.url.includes(':2567')).forEach((s) => s.close()));
  ok(`${game} : connexion coupée puis retrouvée`, await has(a, 'Connexion perdue', 2000) && await has(a, 'En attente de tes amis'));
  await b.goto(`${BASE}#/jeu/${game}?salon=QRST`); await b.locator('.intro-card .btn-primary').first().click();
  await has(a, 'Lancer la partie à 2'); await a.locator('.salon-box .btn-lg').click();
  const rep = (p) => p.locator('.results .btn', { hasText: 'Rejouer' }).first();
  await Promise.all([a, b].map((p) => rep(p).waitFor({ timeout: 100_000 })));
  if (shots) await a.screenshot({ path: `${shots}/fin.png` });
  await rep(a).click(); await rep(b).click();
  ok(`${game} : « Rejouer » ramène tout le monde au salon`, await has(a, 'Lancer la partie à 2') && await a.locator('.salon-code').textContent() === 'QRST');
  await Promise.all([a, b].map((p) => p.context().close()));
}

const only = process.argv[2] === 'rejouer', replay = process.argv[2] && process.argv[2] !== 'all' && !only ? null : again().catch((e) => ok(`rejouer : ${e.message.split('\n')[0]}`, false));
// par trois : le poste n'a que quelques cœurs
for (let i = 0; i < games.length; i += 3) await Promise.all(games.slice(i, i + 3).map((g) => run(g).catch((e) => ok(`${g} : ${e.message.split('\n')[0]}`, false))));
await replay;
await browser.close();
console.log(bad ? `${bad} problème(s)` : 'Tout est bon'); process.exit(bad ? 1 : 0);
