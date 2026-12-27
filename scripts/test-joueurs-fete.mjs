// Présence des joueurs du Mode Fête : jamais deux places pour une personne, retrait d'un joueur en pleine partie.
// Usage : npx vite --port 5173 &  puis  node scripts/test-joueurs-fete.mjs [salon]
// Chaque téléphone est une page du même navigateur, avec son propre stockage simulé.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const pw = (() => { try { return require('playwright'); } catch { return require(execSync('npm root -g').toString().trim() + '/playwright'); } })();
const BASE = process.env.BASE || 'http://localhost:5173/', SHOTS = process.env.SHOTS;
const browser = await pw.chromium.launch(), js = [];
let bad = 0;
const check = (ok, txt) => { console.log(`${ok ? '✓' : '✗'} ${txt}`); if (!ok) bad++; };

async function party(names, picks = []) {
  const context = await browser.newContext({ locale: 'fr-FR' }), host = await context.newPage();
  await host.setViewportSize({ width: 1366, height: 768 }); host.on('pageerror', (e) => js.push(e.stack));
  await host.goto(BASE + '?relay=off&peer=off#/jeu/mode-fete');
  await host.locator('.intro-card button.btn-primary').first().click();
  for (const t of picks) await host.locator('.fete-pick', { hasText: t }).first().evaluate((b) => b.click()); // sa famille peut être repliée
  await host.getByText('Valider et inscrire les joueurs').click();
  const room = (await host.locator('.fete .mono').first().textContent()).trim();
  const phone = async (tag) => {
    const p = await context.newPage(); await p.setViewportSize({ width: 390, height: 844 }); p.on('pageerror', (e) => js.push(e.stack));
    await p.addInitScript((t) => { for (const f of ['getItem', 'setItem', 'removeItem']) { const o = Storage.prototype[f]; Storage.prototype[f] = function (k, ...a) { return o.call(this, this === window.localStorage && /fete-(tel|places|perso)/.test(k) ? `${t}/${k}` : k, ...a); }; } }, tag);
    await p.goto(`${BASE}?relay=off&peer=off#/manette?room=${room}`); return p;
  };
  const join = async (p, name) => { await p.locator('input.input').fill(name); await p.getByText('Rejoindre', { exact: true }).click(); };
  const pads = {};
  for (const n of names) { pads[n] = await phone(n); await join(pads[n], n); await pads[n].getByText('C’est bon !').waitFor(); }
  const list = async () => (await host.locator('.fete .players-list').first().locator('.player-row > b').allTextContents());
  return { context, host, phone, join, pads, list, shot: (p, n) => SHOTS && p.screenshot({ path: `${SHOTS}/${n}.png` }) };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const has = (p, t, ms = 4000) => p.getByText(t).first().waitFor({ timeout: ms }).then(() => true, () => false);

// ——— Au salon ———
const lobbyTest = async () => {
  const { context, host, phone, join, pads, list, shot } = await party(['Léa', 'Tom']);
  const lea = pads['Léa'];
  await lea.evaluate(() => window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true }))); await wait(800);
  check(await lea.locator('input.input').count() === 0, 'la proposition d’installation d’Android ne ramène pas au prénom');
  await lea.reload();
  check(await has(lea, 'C’est bon !') && await lea.locator('input.input').count() === 0, 'page rechargée : retour direct à sa place');
  const tab = await phone('Léa'); await tab.locator('input.input').or(tab.getByText('C’est bon !')).first().waitFor();
  if (await tab.locator('input.input').count()) await join(tab, 'lea ');
  check(await has(tab, 'C’est bon !'), 'même téléphone, même prénom : place reprise');
  check((await list()).join() === 'Léa,Tom', 'toujours 2 joueurs : ' + await list());
  const alt = await phone('autre'); await join(alt, 'TOM');
  check(await has(alt, 'C’est toi ?'), 'autre navigateur, même prénom : on demande'); await shot(alt, 'cest-toi');
  await wait(5000); check(await alt.getByText('C’est toi ?').count() === 1, 'la question reste affichée');
  await alt.locator('.fete-targets button').first().click();
  check(await has(alt, 'C’est bon !') && await has(pads.Tom, 'Ta place est libre pour un autre téléphone'), 'oui : la place passe sur ce téléphone');
  const two = await phone('tom2'); await join(two, 'Tom'); await two.getByText('Non, je suis').click(); await has(two, 'C’est bon !');
  check((await list()).join() === 'Léa,Tom,Tom 2', 'non : 2 Tom distincts : ' + await list());
  const row = host.locator('.fete .player-row', { hasText: 'Tom 2' });
  await row.locator('.fete-remove').click(); await shot(host, 'salon'); await row.locator('.fete-remove').click();
  check(await has(two, 'Tu as été retiré de la partie') && (await list()).length === 2, 'retrait au salon');
  await wait(5000); check((await list()).length === 2, 'le joueur retiré ne revient pas tout seul');
  await two.reload(); await wait(1500); check(await two.locator('input.input').count() === 1 && (await list()).length === 2, 'ni en rechargeant la page');
  await context.close();
};
// ——— En pleine partie : depuis le grand écran pendant une question, puis depuis le téléphone du joueur 1 ———
const playTest = async () => {
  const { context, host, pads, shot } = await party(['Ana', 'Bob', 'Cleo', 'Dan'], ['Quiz express', 'Calcul mental']);
  await host.getByText(/Lancer 2 /).click();
  await pads.Ana.getByText('▶ Lancer l’épreuve').click({ timeout: 8000 });
  await pads.Dan.locator('.fete-pad-tiles').waitFor({ timeout: 15000 });
  for (const n of ['Ana', 'Bob', 'Cleo']) await pads[n].locator('.fete-pad-tiles button').first().click();
  await host.getByText('👥 Joueurs').click(); const row = host.locator('.fete-door .player-row', { hasText: 'Dan' });
  await row.locator('.fete-remove').click(); await shot(host, 'partie-joueurs'); await row.locator('.fete-remove').click();
  const t0 = Date.now(); check(await has(pads.Ana, 'Regarde l’écran', 3000), `la question n’attend plus Dan (${Date.now() - t0} ms)`);
  check(await has(pads.Dan, 'Tu as été retiré de la partie'), 'Dan est prévenu');
  check(await host.locator('.fete-absent:visible').count() === 0, 'pas de carte « absent » pour Dan');
  await host.locator('.fete-door').getByText('Fermer').click();
  await pads.Ana.getByText('Suite ▶').waitFor({ timeout: 120000 });
  check(!(await host.locator('.fete').innerText()).includes('Dan'), 'Dan n’est plus dans le classement');
  await pads.Ana.getByText('✖ Retirer un joueur parti').click(); const r2 = pads.Ana.locator('.fete-people .player-row', { hasText: 'Cleo' });
  await r2.locator('button').click(); await shot(pads.Ana, 'joueur1'); await r2.locator('button').click();
  check(await has(pads.Cleo, 'Tu as été retiré de la partie'), 'le joueur 1 retire Cleo depuis son téléphone');
  await pads.Ana.locator('.fete-leave').getByText('Fermer').click();
  await pads.Dan.getByText('Revenir dans la partie').click();
  check(await has(pads.Dan, /Une épreuve est en cours|Regarde|lance l’épreuve/, 6000), 'Dan peut revenir');
  await pads.Ana.getByText('▶ Lancer l’épreuve').waitFor({ timeout: 40000 });
  check(!(await host.locator('.fete').innerText()).includes('Cleo'), 'l’épreuve suivante démarre sans Cleo'); check(await has(pads.Dan, 'lance l’épreuve', 3000), 'et avec Dan');
  await pads.Ana.getByText('▶ Lancer l’épreuve').click();
  await host.getByText('Image souvenir et suite').waitFor({ timeout: 200000 });
  const end = await host.locator('.fete').innerText(); check(['Ana', 'Bob', 'Dan'].every((n) => end.includes(n)) && !end.includes('Cleo'), 'podium avec les bons joueurs');
  await context.close();
};
// ——— Retrait au milieu d'épreuves à élimination, à 3 puis à 2 joueurs ———
const only = process.argv[2]; // « salon » : seulement les contrôles du salon
await Promise.all(only === 'salon' ? [lobbyTest()] : [lobbyTest(), playTest(), ...[['Patate chaude', 2], ['Qui est le plus', 3], ['La mine', 1], ['Course de fusées', 1], ['Plus ou moins', 1], ['Chaises', 2], ['Couleur Piège', 1]].map(async ([t, min]) => {
  const { context, host, pads } = await party(['Ana', 'Bob', 'Cleo'], [t]);
  await host.getByText(/Lancer 1 /).click(); await pads.Ana.getByText('▶ Lancer l’épreuve').click({ timeout: 8000 }); await wait(5500);
  await host.getByText('👥 Joueurs').click(); const b = host.locator('.fete-door .player-row', { hasText: 'Bob' }).locator('.fete-remove'); await b.click(); await b.click();
  await host.locator('.fete-door').getByText('Fermer').click();
  // Ana et Cleo tapent sans arrêt : certaines épreuves attendent un gagnant
  for (const p of [pads.Ana, pads.Cleo]) await p.evaluate(() => { setInterval(() => document.querySelector('.fete-tap')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })), 250); });
  const ok = await host.getByText('Image souvenir et suite').waitFor({ timeout: 150000 }).then(() => true, () => false), txt = await host.locator('.fete').innerText();
  check(ok && !txt.includes('Bob'), `${t} : la soirée va au bout sans Bob (min ${min})`);
  await context.close();
})]);
await browser.close();
js.forEach((e) => console.log('✗ JavaScript : ' + e)); bad += js.length;
console.log(bad ? `${bad} erreur(s)` : 'Tout est bon'); process.exit(bad ? 1 : 0);
