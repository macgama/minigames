// Jeux de capteurs du Mode Fête : de vraies pages de téléphone, dont les capteurs, le micro et les doigts sont simulés.
// Usage : npx vite --port 5173 &  puis  node scripts/test-capteurs-fete.mjs [jeu,jeu…]   (LAG=200 : Zoé a un réseau lent ; SHOTS=dossier : captures ; FULL=12 : joueurs figurants en plus)
// Quatre joueurs : Ana (Android, habile), Ivo (iPhone : signes inversés, moins habile), Zoé (sans capteur ni micro : au doigt), Max (ne fait rien).
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { robot, breath } from './robot-telephone.mjs';
const require = createRequire(import.meta.url);
const pw = (() => { try { return require('playwright'); } catch { return require(execSync('npm root -g').toString().trim() + '/playwright'); } })();
const BASE = process.env.BASE || 'http://localhost:5173/', SHOTS = process.env.SHOTS, FULL = Number(process.env.FULL || 0), LANG = process.env.LANG_TEST || 'fr';
const ALL = ['bougies', 'bille', 'crepe', 'verre', 'maracas', 'degaine', 'statue', 'tournevis', 'grattage', 'doigts', 'pincer', 'fantome', 'ordres', 'bebe', 'escargot'];
const wanted = process.argv[2] ? process.argv[2].split(',') : ALL;

// VOL=0.03 : micro très faible ; VOL=0 : micro muet ; PROMPT=1 : micro pas encore autorisé
const wav = breath(Number(process.env.VOL || 1));
const browser = await pw.chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`, '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
let bad = 0;
async function run(id) {
  const context = await browser.newContext({ deviceScaleFactor: Number(process.env.SCALE || 1), locale: LANG === 'en' ? 'en-GB' : 'fr-FR', permissions: ['microphone'] }), js = []; await context.route(/\/minigames\/shop\//, (q) => q.abort()); /* boutique fermée : tous les jeux au choix */ const host = await context.newPage(); await host.setViewportSize({ width: 1366, height: 768 }); host.on('pageerror', (e) => js.push(e.stack));
  const q = `?relay=off&peer=off&lang=${LANG}`;
  await host.goto(`${BASE}${q}#/jeu/mode-fete`); await host.locator('.intro-card button.btn-primary').first().click(); await host.waitForSelector('.fete-valid');
  await host.evaluate(async (g) => { const { EPREUVES } = await import('/src/games/mode-fete.js'), { icon, name } = EPREUVES.find((e) => e.id === g), l = [...document.querySelectorAll('.fete-pick')].filter((x) => x.textContent.includes(icon)); (l.find((x) => x.textContent.endsWith(name)) || l[0]).click(); document.querySelector('.fete-valid button').click(); }, id);
  const room = (await host.locator('.fete .mono').first().textContent()).trim();
  const pads = [];
  for (const [name, kind, skill] of [['Ana', 'android', 0.95], ['Ivo', 'ios', 0.6], ['Zoé', 'touch', 0.9], ['Max', 'none', 0]]) {
    const p = await context.newPage(); await p.setViewportSize({ width: 390, height: 780 }); p.on('pageerror', (e) => js.push(name + ' ' + e.stack));
    await p.addInitScript((t) => { for (const f of ['getItem', 'setItem', 'removeItem']) { const o = Storage.prototype[f]; Storage.prototype[f] = function (k, ...a) { return o.call(this, this === window.localStorage && /fete-(tel|places|perso)/.test(k) ? `${t}:${k}` : k, ...a); }; } }, name);
    if (process.env.LAG && name === 'Zoé') await p.addInitScript((lag) => { const B = window.BroadcastChannel; window.BroadcastChannel = class extends B {
      postMessage(m) { setTimeout(() => super.postMessage(m), lag); }
      set onmessage(f) { super.onmessage = (e) => setTimeout(() => f(e), lag); }
      addEventListener(t, f, o) { super.addEventListener(t, (e) => setTimeout(() => f(e), lag), o); }
    }; }, Number(process.env.LAG));
    if (process.env.LAG) await p.addInitScript(() => { window.__feu = []; let was; setInterval(() => { const is = document.querySelector('.fete-pad .big-msg')?.textContent === 'FEU !'; if (is && !was) window.__feu.push(Date.now()); was = is; }, 4); });
    await p.addInitScript(robot, { kind: kind === 'none' ? 'android' : kind, skill }); if (process.env.PROMPT && kind !== 'touch') await p.addInitScript(() => { navigator.permissions.query = () => Promise.resolve({ state: 'prompt' }); }); if (kind === 'none') await p.addInitScript(() => { navigator.permissions.query = () => Promise.resolve({ state: 'denied' }); });
    await p.goto(`${BASE}${q}#/manette?room=${room}`); await p.locator('input.input').fill(name); await p.locator('.fete-pad button.btn-primary, .fete-pad button').filter({ hasText: /^(Rejoindre|Join)/ }).first().click(); if (kind !== 'none') await p.evaluate((g) => window.__play(g), id); pads.push(p);
  }
  if (FULL) await host.evaluate(([room, n]) => { const bc = new BroadcastChannel('mg-party-' + room), N = ['Léonie', 'Tom', 'Maximilien', 'Lou', 'Noé', 'Jade', 'Hugo', 'Emma', 'Liam', 'Mia', 'Eva', 'Sam'].slice(0, n), say = (m) => bc.postMessage({ ...m, mid: Math.random().toString(36).slice(2) }); N.forEach((name, i) => { say({ type: 'join', id: 'c-f' + i, name, dev: 'c-f' + i }); setInterval(() => say({ type: 'alive', id: 'c-f' + i, dev: 'c-f' + i }), 4000); }); }, [room, FULL]);
  if (process.env.LAG) await host.evaluate(() => { window.__feu = []; let was; setInterval(() => { const is = document.querySelector('.fc-word')?.textContent === 'FEU !'; if (is && !was) window.__feu.push(Date.now()); was = is; }, 4); });
  const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${id}-${n}.png` }); };
  await host.getByRole('button', { name: /Lancer 1|Start 1/ }).click(); const go = pads[0].getByText(/▶ (Lancer l’épreuve|Start)/); await go.waitFor({ timeout: 9000 }); await host.waitForTimeout(1400); await shot(host, '0regles'); await shot(pads[2], '0regles-tel'); await go.click();
  await pads[0].waitForFunction(() => document.querySelector('.fete-pad')?.dataset.phase === 'mini', null, { timeout: 25000 });
  if (id === 'pincer') { const t = setInterval(async () => { try { const g = await host.evaluate(() => parseFloat(document.querySelector('.fc-frame.look .fc-ball')?.style.getPropertyValue('--s'))); await Promise.all(pads.map((p) => p.evaluate((v) => { window.__goal = v; }, g))); } catch { clearInterval(t); } }, 400); setTimeout(() => clearInterval(t), 60000); }
  if (id === 'fantome') { const t = setInterval(async () => { try { const g = await host.evaluate(() => [...document.querySelectorAll('.manoir .ghost')].map((e) => [parseFloat(e.style.left) / 50 - 1, parseFloat(e.style.top) / 50 - 1])); if (g.length) await Promise.all(pads.map((p, i) => p.evaluate((v) => { window.__ghost = v; }, g[i % g.length]))); } catch { clearInterval(t); } }, 120); setTimeout(() => clearInterval(t), 70000); }
  const told = []; if (id === 'escargot' && LANG === 'fr') { // Ivo va trop vite puis s'arrête : son téléphone doit le lui dire à temps
    await shot(pads[0], 'depart-tel');
    for (const [n, txt] of [['vite', 'Trop vite, ralentis'], ['mou', 'Avance un peu'], ['dodo', 'Endormi : ton doigt']]) told.push(pads[1].waitForFunction((s) => document.querySelector('.fete-pad .big-msg')?.textContent.includes(s), txt, { timeout: 45000, polling: 30 }).then(() => shot(pads[1], n + '-tel'), () => txt));
  }
  for (const [n, ms] of [['1', 7500], ['2', 9000]]) { await host.waitForTimeout(ms); await shot(host, n); for (const i of [0, 2, 3]) await shot(pads[i], `${n}-tel${i}`); }
  let seen = null; if (id === 'statue') { // qui danse trop peu doit être prévenu pendant la musique, sur son téléphone et sur le grand écran
    const spy = () => { window.__seen = {}; setInterval(() => { const m = document.querySelector('.fete-pad .big-msg')?.textContent; if (/PLUS FORT|HARDER/.test(m)) window.__seen.warn = true; document.querySelectorAll('.disco:not(.stop) .lazy .who-name').forEach((e) => { window.__seen[e.textContent] = true; }); }, 30); };
    for (const p of [host, ...pads]) await p.evaluate(spy);
    const lazy = pads[3].waitForFunction(() => /PLUS FORT|HARDER/.test(document.querySelector('.fete-pad .big-msg')?.textContent), null, { timeout: 15000 }).then(() => Promise.all([shot(host, 'mou'), shot(pads[3], 'mou-tel')]), () => {}); await lazy;
    await pads[3].waitForFunction(() => /Pas assez|Not enough/.test(document.querySelector('.fete-pad .big-msg')?.textContent), null, { timeout: 15000 }).then(() => shot(pads[3], 'zero-tel'), () => {}); await shot(host, 'zero');
    await pads[0].waitForFunction(() => /Score/.test(document.querySelector('.fete-pad .big-msg')?.textContent), null, { timeout: 90000 }).catch(() => {});
    seen = [await host.evaluate(() => window.__seen), ...await Promise.all(pads.map((p) => p.evaluate(() => window.__seen)))];
  }
  const ok = await host.locator('.fete-end').waitFor({ timeout: 110000 }).then(() => true, () => false); await host.waitForTimeout(2500); await shot(host, '3fin');
  const rows = ok ? await host.locator('.fete-end .fete-row').evaluateAll((l) => l.map((r) => [r.querySelector('.nm').textContent, r.querySelector('.dt').textContent, r.querySelector('.gain').textContent])) : [], of = (n) => rows.find((r) => r[0] === n), errs = [...js.map((e) => 'JavaScript : ' + e)];
  if (!ok) errs.push('bloqué : ' + (await host.locator('.fete').innerText()).slice(0, 160)); else { for (const n of ['Ana', 'Ivo', 'Zoé']) if (!of(n)?.[2] && !(FULL || (n === 'Ivo' && id === 'escargot'))) errs.push(`${n} ne marque rien`); if (of('Max')?.[2] ) errs.push('Max marque sans jouer'); }
  for (const x of (await Promise.all(told)).filter(Boolean)) errs.push(`Ivo : jamais vu « ${x} »`);
  if (seen) { const [tv, ...tel] = seen; ['Ana', 'Ivo', 'Zoé', 'Max'].forEach((n, i) => { const want = n === 'Ivo' || n === 'Max'; if (!!tel[i].warn !== want) errs.push(`${n} : ${want ? 'pas averti' : 'averti à tort'} sur son téléphone`); if (!!tv[n] !== want) errs.push(`${n} : ${want ? 'pas averti' : 'averti à tort'} sur le grand écran`); }); }
  if (process.env.LAG && id === 'degaine') { const tv = await host.evaluate(() => window.__feu); for (const i of [0, 2]) { const l = await pads[i].evaluate(() => window.__feu), d = l.map((x) => Math.min(...tv.map((y) => Math.abs(x - y)))); console.log(`   FEU au téléphone ${i}, écart avec l’écran (ms) : ${d.join(' ')}`); if (!d.length || Math.max(...d) > 90) errs.push('téléphone décalé de l’écran'); } }
  bad += errs.length; console.log(`${errs.length ? '✗' : '✓'} ${id} : ${rows.map((r) => r.join(' ')).filter((r) => !FULL || /Ana|Ivo|Zoé|Max/.test(r)).join(' | ')}`); errs.forEach((e) => console.log('   ✗ ' + e)); await context.close();
}
const todo = [...wanted]; await Promise.all(Array.from({ length: Number(process.env.JOBS || 3) }, async () => { for (let id; (id = todo.shift());) await run(id).catch((e) => { bad++; console.log(`✗ ${id} : ${e.message.slice(0, 400)}`); }); }));
await browser.close(); console.log(bad ? `${bad} erreur(s)` : 'Tout est bon'); process.exit(bad ? 1 : 0);
