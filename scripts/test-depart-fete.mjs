// Mode Fête : l'organisateur ou un joueur s'en va. Chaque appareil doit le dire, proposer l'accueil, et reprendre si la soirée revient.
// Usage : npx vite --port 5173 &  puis  node scripts/test-depart-fete.mjs [dossier des captures]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium, devices } = (() => { try { return require('playwright'); } catch { return require(execSync('npm root -g').toString().trim() + '/playwright'); } })();
const BASE = (process.env.BASE || 'http://localhost:5173/') + (process.env.QUERY || '?relay=off&peer=off'), shots = process.argv[2];
const browser = await chromium.launch(); let bad = 0;
const ok = (name, v) => { if (!v) bad++; console.log(v ? '✓' : '✗', name); };
const seen = (l, ms = 8000) => l.first().waitFor({ state: 'visible', timeout: ms }).then(() => true, () => false);
const LEFT = 'L’organisateur a quitté la partie';
const phone = devices['iPhone 13'];

async function evening() {
  const context = await browser.newContext({ locale: 'fr-CH', viewport: { width: 1366, height: 768 } });
  await context.route((u) => !/localhost|127\.0\.0\.1/.test(u.host), (r) => r.abort());
  const page = async (hash, size) => { const p = await context.newPage(); if (size) await p.setViewportSize(size); p.setDefaultTimeout(9000); p.on('pageerror', (e) => ok('erreur : ' + e.message, false)); await p.goto(BASE + hash); return p; };
  const shot = async (p, n) => { if (shots) await p.screenshot({ path: `${shots}/${n}.png` }); };
  const enter = async (f, name) => { await f.getByPlaceholder('Ton prénom').fill(name); await f.getByRole('button', { name: 'Rejoindre' }).click(); const other = f.getByText('Non, je suis quelqu’un d’autre'); await other.or(f.getByText('C’est bon !')).first().waitFor(); if (await other.count()) await other.click(); await f.getByText('C’est bon !').waitFor(); };
  const host = await page('#/jeu/mode-fete');
  await host.getByRole('button', { name: 'Jouer', exact: true }).click();
  await host.locator('.fete-pick', { hasText: 'Quiz express' }).first().evaluate((b) => b.click());
  await host.getByRole('button', { name: 'À distance' }).click();
  await host.getByText('Valider et inscrire les joueurs').click();
  const room = (await host.locator('.fete .mono').first().textContent()).trim();
  const pad = await page('#/manette?room=' + room, phone.viewport); await enter(pad, 'Tom');
  const solo = await page('#/distance?room=' + room, phone.viewport); await solo.getByText('Je joue seul').click();
  const soloPad = solo.frameLocator('.fd-pad-frame'); await enter(soloPad, 'Léa');
  const big = await page('#/distance?room=' + room); await big.getByText('Cet appareil sert de grand écran').click(); await seen(big.getByText('La soirée va commencer'));
  return { context, page, shot, enter, host, room, pad, solo, soloPad, big };
}
const hash = (p) => p.evaluate(() => location.hash);
const quitHost = async (p) => { await p.locator('.game-header a').first().click(); await p.locator('.leave-ask .btn:not(.btn-primary)').click(); };

{
  console.log('— Salon, grand écran ordinaire');
  const s = await evening(); await s.shot(s.pad, 'manette-salon');
  await quitHost(s.host); ok('organisateur à l’accueil', await hash(s.host) === '#/');
  ok('manette prévenue', await seen(s.pad.getByText(LEFT))); ok('invité seul prévenu', await seen(s.soloPad.getByText(LEFT))); ok('écran distant prévenu', await seen(s.big.getByText(LEFT)));
  ok('plus de « Connecté »', !(await s.pad.getByText('Connecté à l’écran').count()));
  await s.shot(s.pad, 'manette-depart'); await s.shot(s.solo, 'seul-depart'); await s.shot(s.big, 'ecran-depart');
  await s.host.evaluate(() => { location.hash = '#/jeu/mode-fete'; }); await s.host.getByRole('button', { name: 'Jouer', exact: true }).click();
  ok('il revient : manette rétablie', await s.pad.locator('.fete-away').waitFor({ state: 'detached', timeout: 8000 }).then(() => true, () => false) && await seen(s.pad.getByText('C’est bon !')));
  ok('il revient : écran distant rétabli', await seen(s.big.getByText('La soirée va commencer')));
  await s.host.getByRole('button', { name: /Lancer|C’est parti|Commencer/ }).first().click();
  ok('partie lancée', await seen(s.pad.getByText('Lancer l’épreuve'), 15000) || await seen(s.soloPad.getByText('Lancer l’épreuve'), 1000));
  await s.shot(s.pad, 'manette-regles'); await s.shot(s.solo, 'seul-regles');
  await quitHost(s.host);
  ok('en pleine partie : manette prévenue', await seen(s.pad.getByText(LEFT))); ok('en pleine partie : écran distant prévenu', await seen(s.big.locator('.fd-info').getByText(LEFT)));
  await s.pad.locator('.fete-away .btn').click(); await s.pad.waitForTimeout(400); ok('manette : Accueil', await hash(s.pad) === '#/');
  await s.soloPad.locator('.fete-away .btn').click(); await s.solo.waitForTimeout(800); ok('invité seul : Accueil, page entière', await hash(s.solo) === '#/' && !(await s.solo.locator('iframe').count()));
  await s.big.locator('.fd-info .btn').click(); await s.big.waitForTimeout(400); ok('écran distant : Accueil', await hash(s.big) === '#/');
  await s.context.close();
}
{
  console.log('— Chacun peut partir');
  const s = await evening();
  await s.pad.locator('.fete-quit').click(); await s.pad.getByRole('button', { name: 'Quitter', exact: true }).click(); ok('manette : partie quittée', await seen(s.pad.getByText('Tu as quitté la partie')));
  await s.pad.getByRole('button', { name: 'Revenir dans la partie' }).click(); ok('manette : revenue', await seen(s.pad.getByText('C’est bon !')));
  await s.soloPad.locator('.fete-quit').click(); ok('invité seul : question', await seen(s.solo.locator('.leave-ask'))); await s.shot(s.solo, 'seul-question');
  await s.solo.locator('.leave-ask .btn:not(.btn-primary)').click(); await s.solo.waitForTimeout(500); ok('invité seul : accueil', await hash(s.solo) === '#/');
  await s.big.getByRole('button', { name: 'Quitter la partie' }).click(); await s.big.locator('.leave-ask .btn:not(.btn-primary)').click(); await s.big.waitForTimeout(500); ok('écran distant : accueil', await hash(s.big) === '#/');
  await s.context.close();
}
for (const way of ['écran', 'manette']) {
  console.log(`— Organisateur sur un seul appareil, sortie par « ${way} »`);
  const s = await evening();
  await s.host.getByText('Je n’ai que cet appareil').click();
  const hp = s.host.frameLocator('.fd-pad-frame'), hh = s.host.frameLocator('.fd-host-frame'); await s.enter(hp, 'Gaël'); await s.host.waitForTimeout(1500);
  ok('autres joueurs toujours là', !(await s.pad.locator('.fete-away').count()));
  if (way === 'écran') {
    await s.host.getByRole('button', { name: 'La soirée' }).click(); await hh.locator('.game-header a').first().click(); await hh.locator('.leave-ask .btn:not(.btn-primary)').click();
  } else {
    await s.host.getByRole('button', { name: 'Ma manette' }).click(); await s.shot(s.host, 'hote-manette'); await hp.locator('.fete-quit').click(); await s.host.locator('.leave-ask .btn:not(.btn-primary)').click();
  }
  await s.host.waitForTimeout(1000);
  ok('page entière quittée', await hash(s.host) === '#/' && !(await s.host.locator('iframe').count())); await s.shot(s.host, 'hote-accueil-' + way.slice(0, 3));
  ok('manette prévenue', await seen(s.pad.getByText(LEFT))); ok('invité seul prévenu', await seen(s.soloPad.getByText(LEFT))); ok('écran distant prévenu', await seen(s.big.getByText(LEFT)));
  await s.context.close();
}
await browser.close(); console.log(bad ? `${bad} problème(s)` : 'Tout est bon'); process.exit(bad ? 1 : 0);
