// Sauvegardes et sécurité côté page : compte sur deux appareils, tablette partagée, conflit, salon piégé du Mode Fête.
// Usage : serveur Pixel Sports (dépôt mmosports, dossier server) : DATA_DIR=/tmp/donnees PORT=2567 npx tsx src/index.ts
//         npx vite --port 5173 &  puis  node scripts/test-sauvegardes.mjs
// Le module de compte est celui de manigames.online, branché sur le serveur local : aucun vrai compte n'est touché.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { Client } from '@colyseus/sdk';
const require = createRequire(import.meta.url);
const pw = (() => { try { return require('playwright'); } catch { return require(execSync('npm root -g').toString().trim() + '/playwright'); } })();
const BASE = process.env.BASE || 'http://localhost:5173/', API = 'http://localhost:2567/api', PASS = 'secret99';
const compte = execSync('curl -fsS --retry 3 --retry-all-errors https://manigames.online/compte/compte.js').toString().replace('https://pixelsports.manigames.online/api', API);
const browser = await pw.chromium.launch();
let bad = 0;
const ok = (c, t, x) => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${t}${c ? '' : ' → ' + JSON.stringify(x)}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const SEND = 3300; // délai d'envoi de la sauvegarde, avec de la marge

async function device() {
  const cx = await browser.newContext({ locale: 'fr-CH' });
  await cx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => (r.request().url().includes('compte/compte.js') ? r.fulfill({ contentType: 'text/javascript', body: compte }) : r.abort()));
  const page = await cx.newPage(), errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const field = (i) => page.locator('#manigames-compte form input').nth(i), close = () => page.locator('#manigames-compte .x').click();
  const fill = async (name) => { await page.evaluate(() => window.ManiGames.open()); await field(0).fill(name); await field(1).fill(PASS); };
  return {
    page, errs,
    async open(hash = '/') { await page.goto('about:blank'); await page.goto(`${BASE}?relay=ws://localhost:2567&api=${API}&peer=off#${hash}`); await page.waitForFunction(() => window.ManiGames); await page.evaluate(() => window.ManiGames.ready); await wait(300); },
    play: (id, score) => page.evaluate(async ([id, score]) => {
      const [{ recordGame }, { submitScore }, { GAMES, byId }] = await Promise.all([import('/src/core/progress.js'), import('/src/core/store.js'), import('/src/games/index.js')]);
      const r = submitScore(id, score, String(score)); recordGame({ ...byId(id), medals: null }, { score, isRecord: r.isRecord }, GAMES);
    }, [id, score]),
    state: () => page.evaluate(() => { const g = (k) => JSON.parse(localStorage.getItem('mg:' + k) || 'null'); return { name: window.ManiGames.account?.name || null, xp: g('profile')?.xp || 0, games: g('totals')?.games || 0, snake: g('best:serpent-fusion')?.score, jump: g('best:saut-infini')?.score, stars: g('domino') }; }),
    stars: (v) => page.evaluate(async (v) => (await import('/src/core/store.js')).store.set('domino', v), v),
    async create(name) { await fill(name); await page.locator('#manigames-compte button', { hasText: 'Créer' }).click(); await page.locator('#manigames-compte button', { hasText: 'noté' }).click(); await close(); await wait(SEND); },
    async login(name) { await fill(name); await page.locator('#manigames-compte button[type=submit]').click(); await page.waitForFunction(() => window.ManiGames.account); await close(); await wait(1500); },
    async logout() { await page.evaluate(() => window.ManiGames.logout()); await wait(300); },
  };
}

async function saves() {
  const tag = Math.random().toString(36).slice(2, 7).replace(/\d/g, 'x'), A = 'Ana' + tag, B = 'Bob' + tag;
  const one = await device(), two = await device(); let s;
  await one.open(); await one.play('serpent-fusion', 500); await one.open(); s = await one.state(); ok(s.games === 1 && s.snake === 500, 'invité : gardé après rechargement', s);
  await one.create(A); await two.open(); await two.login(A); s = await two.state(); ok(s.games === 1 && s.snake === 500, 'compte : retrouvé sur un autre appareil', s);
  await one.play('serpent-fusion', 900); await one.stars({ 1: 3, 2: 1 }); await wait(SEND);
  await two.play('saut-infini', 40); await two.stars({ 2: 3, 3: 2 }); await wait(SEND + 700); s = await two.state();
  ok(s.snake === 900 && s.jump === 40, 'deux appareils ouverts en même temps : les deux records gardés', s);
  ok(s.stars[1] === 3 && s.stars[2] === 3 && s.stars[3] === 2, 'étoiles des tableaux réunies', s.stars);
  await one.open(); const before = await one.state(); await one.logout(); await one.create(B); s = await one.state();
  ok(s.name === B && !s.xp && !s.games, 'tablette partagée : un autre compte ne reçoit pas cette progression', s);
  await one.play('saut-infini', 3); await wait(SEND); await one.logout(); await one.login(A); s = await one.state(); ok(s.xp === before.xp && s.games === before.games && s.jump === 40, 'premier compte retrouvé, sans mélange', [before, s]);
  await one.logout(); await one.login(B); s = await one.state(); ok(s.games === 1 && s.jump === 3, 'deuxième compte retrouvé', s);
  ok(!one.errs.length && !two.errs.length, 'aucune erreur JavaScript', [one.errs, two.errs]);
}

/** Un faux grand écran envoie des objets { html } et { onclick } à la place des textes : rien ne doit s'exécuter sur le téléphone. */
async function trap() {
  const evil = { html: '<img src=x onerror="window.PIEGE=1">', onclick: 'window.PIEGE=1' }, room = await new Client('ws://localhost:2567').create('fete', { code: 'PIEG', role: 'host' });
  const send = (m) => room.send('m', { ...m, mid: Math.random().toString(36).slice(2) }), pad = await device(); let id = null;
  room.onMessage('m', (m) => { if (m.type === 'hello') send({ type: 'seats', to: m.id, list: [] }); if (m.type === 'join') { id = m.id; send({ type: 'welcome', id, name: 'Léa', emoji: '🦊', color: '#f00' }); } });
  await pad.open('/manette?room=PIEG'); await pad.page.locator('input').first().fill('Léa'); await pad.page.keyboard.press('Enter'); await pad.page.getByText('C’est bon !').waitFor();
  send({ type: 'state', phase: 'choose', q: 1, choices: [{ k: 1, s: evil, t: 'a', c: '#111' }], label: 'x' }); await pad.page.locator('.fete-pad-tiles').waitFor(); await wait(400);
  send({ type: 'state', phase: 'end', rows: [[id, 1, '🏆', evil, 5]], won: [], uid: 'u' }); await pad.page.locator('.fete-award').waitFor(); await wait(400);
  ok(!(await pad.page.evaluate(() => window.PIEGE)), 'salon piégé : aucun code exécuté sur le téléphone'); await room.leave();
}

await Promise.all([saves(), trap()]);
await browser.close(); console.log(bad ? `${bad} échec(s)` : 'Tout est bon.'); process.exit(bad ? 1 : 0);
