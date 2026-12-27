// Succès du Mode Fête, des parties en ligne et des classements mondiaux.
// Usage : npx vite --port 5173 &  puis  node scripts/test-succes.mjs
// Une vraie soirée est jouée (grand écran + une vraie manette + 3 robots), puis les règles sont vérifiées une à une.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const pw = (() => { try { return require('playwright'); } catch { return require(execSync('npm root -g').toString().trim() + '/playwright'); } })();
const BASE = process.env.BASE || 'http://localhost:5173/', SHOT = process.env.SHOT;
let bad = 0;
const ok = (c, t, x = '') => { if (!c) bad++; console.log(`${c ? '✓' : '✗'} ${t}${c ? '' : ' → ' + JSON.stringify(x)}`); };
function fastClock(k) {
  const st = window.setTimeout.bind(window), si = window.setInterval.bind(window), pn = performance.now.bind(performance), dn = Date.now, d0 = dn();
  window.setTimeout = (f, ms = 0, ...a) => st(f, ms / k, ...a); window.setInterval = (f, ms = 0, ...a) => si(f, ms / k, ...a);
  performance.now = () => pn() * k; Date.now = () => d0 + (dn() - d0) * k;
}
const browser = await pw.chromium.launch();

async function party() {
  const cx = await browser.newContext({ viewport: { width: 1366, height: 768 }, locale: 'fr-FR' }), errs = [];
  await cx.addInitScript(fastClock, 4);
  const host = await cx.newPage(); host.on('pageerror', (e) => errs.push(e.message));
  await host.goto(BASE + '?relay=off&peer=off#/jeu/mode-fete');
  await host.locator('.intro-card button.btn-primary').first().click(); await host.waitForSelector('.fete-valid');
  await host.evaluate(async () => {
    const { EPREUVES } = await import('/src/games/mode-fete.js');
    const press = (re) => [...document.querySelectorAll('.fete button')].find((x) => re.test(x.textContent.trim())).click();
    press(/^Sans$/);
    for (const id of ['race', 'calc']) { const n = EPREUVES.find((x) => x.id === id).name; [...document.querySelectorAll('.fete-pick')].find((x) => x.querySelector('span').textContent.endsWith(' ' + n)).click(); }
    press(/Tout, dans l’ordre/); press(/Valider et inscrire/);
  });
  await host.waitForSelector('.fete .mono');
  const room = (await host.locator('.fete .mono').first().textContent()).trim();
  const pad = await cx.newPage(); pad.on('pageerror', (e) => errs.push(e.message)); await pad.setViewportSize({ width: 390, height: 844 });
  await pad.goto(`${BASE}?relay=off&peer=off#/manette?room=${room}`);
  await pad.locator('input').first().fill('Gaël'); await pad.keyboard.press('Enter');
  await host.waitForFunction(() => document.querySelector('.fete').innerText.includes('Gaël'));
  await pad.evaluate((room) => { // 3 robots muets
    const bc = new BroadcastChannel('mg-party-' + room), send = (m) => bc.postMessage({ ...m, mid: Math.random().toString(36).slice(2) });
    ['Ana', 'Bob', 'Cleo'].forEach((name, i) => { const id = 'c-robot' + i; send({ type: 'join', id, name, dev: id }); setInterval(() => send({ type: 'alive', id, dev: id }), 4000); });
  }, room);
  await host.waitForFunction(() => document.querySelector('.fete').innerText.includes('Cleo'));
  await host.getByText(/Lancer 2 /).click();
  // la manette lance, tape et répond : seule à jouer, elle gagne
  const t0 = Date.now();
  while (Date.now() - t0 < 100_000 && !(await pad.locator('.xp-block').count())) {
    await pad.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /Lancer l’épreuve|Suite ▶/.test(x.textContent) && !x.disabled);
      if (b) return b.click();
      for (const x of document.querySelectorAll('button')) if (!/quitter|retirer|photo|pouce|QR|Arrêter|bonus|Passer/i.test(x.textContent + (x.getAttribute('aria-label') || '')) && ['play', 'choose'].includes(document.querySelector('[data-phase]')?.dataset.phase) && !x.closest('.fete-emos')) { x.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); break; } });
    await new Promise((r) => setTimeout(r, 60));
  }
  const read = () => pad.evaluate(() => ({ ach: Object.keys(JSON.parse(localStorage.getItem('mg:ach') || '{}')), fete: JSON.parse(localStorage.getItem('mg:fete') || 'null'), xp: JSON.parse(localStorage.getItem('mg:profile') || '{}').xp, games: JSON.parse(localStorage.getItem('mg:totals') || '{}').games }));
  const a = await read(); console.log('  ', JSON.stringify(a), (await pad.locator('.xp-block').innerText().catch(() => 'rien')).replace(/\n/g, ' | '));
  ok(a.ach.includes('fete1'), 'première soirée', a); ok(a.fete?.n === 1 && a.fete.games.length === 2, 'une soirée, 2 jeux comptés', a.fete);
  ok(a.ach.includes('fetewin') && a.ach.includes('fetepod'), 'victoire et podium', a.ach); ok(!a.ach.includes('fetefar'), 'pas de succès à distance');
  if (SHOT) await pad.screenshot({ path: SHOT, fullPage: true });
  await host.getByRole('button', { name: /Image souvenir et suite/ }).click(); await host.waitForSelector('.results');
  const b = await read(); ok(b.xp === a.xp && b.games === a.games, 'le grand écran du même appareil ne compte pas la soirée deux fois', [a, b]);
  ok(!errs.length, 'aucune erreur JavaScript', errs); await cx.close();
}

async function rules() {
  const cx = await browser.newContext({ locale: 'fr-FR' }), page = await cx.newPage();
  // classement mondial simulé : 1er sur 12
  await cx.route('**/api/minigames/**', (r) => r.fulfill({ json: { ok: true, total: 12, me: { rank: 1, value: 9 }, top: [{ rank: 1, name: 'Moi', value: 9, me: true }] }, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } }));
  await page.goto(BASE);
  const r = await page.evaluate(async () => {
    const P = await import('/src/core/progress.js'), { GAMES, byId } = await import('/src/games/index.js'), { EPREUVES } = await import('/src/games/mode-fete.js'), { mergeSaves } = await import('/src/core/compte.js');
    const { duelEnd } = await import('/src/core/duel-net.js'), { worldBlock } = await import('/src/core/worldboard.js');
    const meta = byId('mode-fete'), ids = EPREUVES.map((e) => e.id), names = (o) => o.achievements.map((a) => a.id);
    const fete = (uid, x = {}) => names(P.recordGame(meta, { multi: true, fete: { uid, players: 3, place: 2, won: false, far: false, games: [], ...x } }, GAMES)).filter((i) => i.startsWith('fete'));
    const out = {};
    out.alone = fete('a', { players: 1, place: 1, won: true }); out.dup = fete('a', { won: true }); out.three = fete('b');
    out.pod = fete('c', { players: 4, place: 3 }); out.far = fete('d', { far: true });
    out.g24 = fete('e', { games: ids.slice(0, 24) }); out.g25 = fete('f', { games: ids.slice(20, 25) }); out.g75 = fete('g', { games: ids.slice(0, 75) }); out.g135 = fete('h', { games: ids.slice(0, 135) });
    out.i = fete('i'); out.ten = fete('j'); out.n = ids.length;
    const net = { opp: 'Max' }, duel = (win, draw) => { let res; duelEnd({ end: (x) => { res = x; } }, net, { win, draw }); return names(P.recordGame(byId('awale'), { multi: true, online: res.online }, GAMES)).filter((i) => i.startsWith('net')); };
    out.d = [duel(false), duel(true), duel(true), duel(false), duel(true), duel(false, true), duel(true), duel(true)]; for (let i = 0; i < 4; i++) duel(true); out.d10 = duel(true);
    const W = (b, r2, t) => P.noteWorldRank(b, r2, t).map((a) => a.id);
    out.w = [W('top.x', 1, 1), W('top.x', 3, 3), W('top.x', 10, 10), W('jour.x.2026-01-01', 1, 2), W('top.x', null, 50)];
    const box = worldBlock('top.awale', { send: 9 }); document.body.append(box);
    for (let i = 0; i < 40 && !box.querySelector('.ach'); i++) await new Promise((s) => setTimeout(s, 50));
    out.shown = [...box.querySelectorAll('.ach b')].map((x) => x.textContent);
    const m = mergeSaves({ fete: { n: 2, ids: ['a', 'b'], games: ['x'] }, online: { wins: 1, run: 1 } }, { fete: { n: 1, ids: ['c'], games: ['y'] }, online: { wins: 4, run: 0 } }); out.merge = m;
    return out;
  });
  const eq = (a, b, t) => ok(JSON.stringify(a) === JSON.stringify(b), t, a);
  eq(r.alone, ['fete1'], 'seul : pas de victoire ni de podium'); eq(r.dup, [], 'même soirée comptée une seule fois'); eq(r.three, [], 'à 3 : pas de podium'); eq(r.pod, ['fetepod'], '3e sur 4 : podium');
  eq(r.far, ['fetefar'], 'soirée à distance'); eq(r.g24, [], '24 jeux'); eq(r.g25, ['fete25'], '25 jeux différents'); eq(r.g75, ['fete75'], '75 jeux'); eq(r.g135, ['fete135'], `135 jeux (liste : ${r.n})`);
  eq(r.i, [], '9e soirée'); eq(r.ten, ['fete10'], '10e soirée');
  eq(r.d, [[], ['net1'], [], [], [], [], [], ['net3']], 'duels : 1re victoire, série de 3 (une égalité ne la coupe pas, une défaite oui)'); eq(r.d10, ['net10'], '10 victoires');
  eq(r.w, [[], [], [], [], []], 'classement trop petit ou du jour : rien'); eq(r.shown, ['Top 10 mondial', 'Podium mondial', 'Record du monde'], '1er sur 12 : trois succès affichés');
  eq(r.merge, { fete: { n: 2, ids: ['a', 'b', 'c'], games: ['x', 'y'] }, online: { wins: 4, run: 1 } }, 'fusion avec le compte');
  await cx.close();
}
await Promise.all([party(), rules()]);
await browser.close(); console.log(bad ? `${bad} erreur(s)` : 'Tout est bon'); process.exit(bad ? 1 : 0);
