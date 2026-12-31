// Code Secret : chaque joueur retrouve ses essais sur sa fiche, toujours à la même place et dans l'ordre, sans rien qui dépasse.
// Usage : npx vite --port 5173 &  puis  node scripts/test-code-secret.mjs [dossier des captures]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const pw = (() => { try { return require('playwright'); } catch { return require(execSync('npm root -g').toString().trim() + '/playwright'); } })();
const BASE = process.env.BASE || 'http://localhost:5173/', shots = process.argv[2], NAMES = ['Ana', 'Ivo', 'Maximilien', 'Zoé', 'Léonie', 'Tom', 'Lou', 'Noé', 'Jade', 'Hugo', 'Emma', 'Liam', 'Mia', 'Eva', 'Sam', 'Marie-Christine'];
const browser = await pw.chromium.launch(); let bad = 0;
const local = (c) => c.route((u) => !/localhost|127\.0\.0\.1/.test(u.host), (r) => r.abort());
const shot = (p, n) => shots && p.screenshot({ path: `${shots}/${n}.png` });
const verdict = (n, errs) => { bad += errs.length; console.log(errs.length ? '✗' : '✓', n, errs.join(' ; ')); };
/** Rien ne doit dépasser de sa fiche, ni les fiches du cadre. */
const overflow = () => { const out = []; document.querySelectorAll('.essais-fiche').forEach((f) => { const F = f.getBoundingClientRect(); f.querySelectorAll('.essai *, .code *').forEach((e) => { const r = e.getBoundingClientRect(); if (r.width && (r.right > F.right - 4 || r.left < F.left - 1)) out.push(`${e.tagName} dépasse de la fiche de ${f.querySelector('.nom')?.textContent}`); }); f.querySelectorAll('.essai:not(.empty)').forEach((e) => { const p = e.querySelector('.pions').getBoundingClientRect(), b = e.querySelector('.note b').getBoundingClientRect(); if (b.left < p.right - 1) out.push('la note recouvre les couleurs'); }); if (F.right > innerWidth + 1 || F.left < -1) out.push('fiche hors écran'); }); return [...new Set(out)]; };

async function fete(n, [width, height]) {
  const context = await browser.newContext({ locale: 'fr-FR' }), errs = [], host = await context.newPage(); await local(context); context.setDefaultTimeout(20000);
  host.on('pageerror', (e) => errs.push(e.message)); await host.setViewportSize({ width, height });
  await host.goto(BASE + '?relay=off&peer=off#/jeu/mode-fete'); await host.locator('.intro-card button.btn-primary').first().click();
  await host.locator('.fete-pick', { hasText: 'Code Secret' }).first().evaluate((b) => b.click()); await host.getByText('Valider et inscrire les joueurs').click();
  const room = (await host.locator('.fete .mono').first().textContent()).trim(), pad = await context.newPage();
  pad.on('pageerror', (e) => errs.push(e.message)); await pad.setViewportSize({ width: 390, height: 700 });
  await pad.goto(`${BASE}?relay=off&peer=off#/manette?room=${room}`); await pad.locator('input.input').fill(NAMES[0]); await pad.getByText('Rejoindre', { exact: true }).click(); await pad.getByText('C’est bon !').waitFor();
  // les autres joueurs : des figurants qui répondent au hasard, dans le désordre ; le 2e saute l'essai 2
  await host.evaluate(([room, names]) => {
    const bc = new BroadcastChannel('mg-party-' + room), say = (m) => bc.postMessage({ ...m, mid: Math.random().toString(36).slice(2) }), sent = window.__sent = {}; let q = null, turn = 0;
    names.forEach((name, i) => { say({ type: 'join', id: 'f' + i, name, dev: 'f' + i }); setInterval(() => say({ type: 'alive', id: 'f' + i, dev: 'f' + i }), 4000); });
    bc.addEventListener('message', ({ data: m }) => { if (m.phase !== 'choose' || m.count !== 4 || m.q === q) return; q = m.q; turn++;
      names.forEach((name, i) => { if (i === 0 && turn === 2) return; const g = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - 0.5).slice(0, 4); if (g[0] === g[1]) return; ((sent[name] ||= [])[turn - 1] = g.map((k) => m.choices[k].c)); setTimeout(() => g.forEach((k, j) => say({ type: 'pick', id: 'f' + i, q, k, i: j })), 200 + Math.random() * 900); }); });
  }, [room, NAMES.slice(1, n)]);
  await host.waitForTimeout(1500); await host.getByText(/Lancer/).first().evaluate((b) => b.closest('button').click()); await pad.getByText('▶ Lancer l’épreuve').click();
  const order = () => host.locator('.essais .nom').allTextContents().then((l) => l.join()); let first = null;
  for (let r = 1; r <= 3; r++) {
    await pad.locator('.fete-pad-tiles button').first().waitFor();
    if (await pad.locator('.essais-tel .essai').count() !== r - 1) errs.push(`essai ${r} : le téléphone ne montre pas les ${r - 1} essais déjà faits`);
    first ??= await order(); if (await order() !== first) errs.push('les fiches ont changé de place');
    if (r === 3) { await host.waitForTimeout(1500); await shot(host, `fete-${n}-${width}-question`); }
    for (const [j, k] of [r - 1, r, r + 1, r === 1 ? 5 : 0].entries()) { await pad.locator('.fete-pad-tiles button').nth(k).dispatchEvent('pointerdown'); if (j === 1 && r === 3) { await pad.waitForTimeout(300); await shot(pad, `fete-${n}-telephone`); } }
    await host.locator('.essai.new').first().waitFor({ timeout: 45000 }); await host.waitForTimeout(700); if (r === 3) await shot(host, `fete-${n}-${width}-resultat`);
    if (await order() !== first) errs.push('les fiches ont changé de place');
    const wrong = await host.evaluate(() => { const hex = (c) => { const e = document.createElement('i'); e.style.background = c; return e.style.background; }, out = [];
      document.querySelectorAll('.essais-fiche').forEach((f) => { const name = f.querySelector('.nom').textContent, want = window.__sent[name]; if (want) f.querySelectorAll('.essai').forEach((e, i) => { const got = e.classList.contains('empty') ? '' : [...e.querySelectorAll('.pions i')].map((x) => x.style.background).join(); if (got !== (want[i] ? want[i].map(hex).join() : '')) out.push(`${name} : essai ${i + 1} faux`); }); }); return out; });
    errs.push(...wrong, ...await host.evaluate(overflow));
    if (await host.locator('.vault.open').count()) break; // code trouvé par hasard
    await host.locator('.essai.new').first().waitFor({ state: 'detached' });
  }
  verdict(`Mode Fête, ${n} joueurs, ${width}x${height}`, [...new Set(errs)]); await context.close();
}

async function duel(mode, [width, height]) {
  const context = await browser.newContext({ locale: 'fr-FR', viewport: { width, height } }), page = await context.newPage(), errs = []; await local(context); context.setDefaultTimeout(15000);
  page.on('pageerror', (e) => errs.push(e.message)); await page.goto(BASE + '#/jeu/code-secret'); await page.getByText(mode, { exact: true }).first().click(); await page.locator('.intro-card button.btn-primary').first().click();
  const len = mode.startsWith('Expert') ? 5 : 4, pal = page.locator('.center-stage button[style*="border-radius: 50%"]');
  const type = async (g) => { await pal.first().waitFor(); for (const k of g) await pal.nth(k).click(); await page.getByText('Valider', { exact: true }).click(); };
  await type([0, 1, 2, 3, 4].slice(0, len));
  for (let i = 0; i < 5; i++) { await type([i, i, 5, 5, i].slice(0, len)); await page.waitForTimeout(1900); if (!await pal.count()) break; }
  errs.push(...await page.evaluate(overflow)); await shot(page, `duel-${len}-${width}`);
  if (await page.locator('.essais-fiche').count() !== 2) errs.push('il faut deux fiches'); verdict(`Duel ${mode}, ${width}x${height}`, errs); await context.close();
}
const run = async (f, ...a) => f(...a).catch((e) => verdict(a.join(' '), [e.message.split('\n')[0]]));
await Promise.all([run(fete, 4, [1366, 768]), run(fete, 16, [1366, 768]), run(fete, 7, [1920, 1080]), run(fete, 3, [390, 844]), run(fete, 16, [3440, 1440]), run(duel, 'Contre l’ordi', [390, 844]), run(duel, 'Expert contre l’ordi', [360, 640]), run(duel, 'Contre l’ordi', [1366, 768])]);
await browser.close(); console.log(bad ? `${bad} problème(s)` : 'Tout est bon'); process.exit(bad ? 1 : 0);
