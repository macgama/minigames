// Filme un court exemple réel de chaque jeu du Mode Fête : le grand écran et le téléphone de Léa côte à côte.
// Usage : npx vite --port 5173 &  puis  node scripts/film/film.mjs [jeu,jeu…|all|manque] [langue]
//   JOBS=2 : jeux filmés en même temps ; KEEP=dossier : planche d'images de chaque film ; TRY=1 : n'écrit que dans KEEP.
// Les films vont dans src/exemples/<langue>/<jeu>.mp4 ; les règles les affichent tout seuls (src/games/fete-exemples.js).
// Léa est une vraie page de téléphone pilotée par lea.js ; Tom, Mamie et Max répondent depuis tablee.js.
import { createRequire } from 'node:module';
import { execSync, execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, cpSync, writeFileSync, existsSync, statSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { robot, breath } from '../robot-telephone.mjs';
import { tablee } from './tablee.mjs';
import { lea } from './lea.mjs';
import { jeux } from './jeux.mjs';
import { COUPES, RETOUCHES } from './coupes.mjs';
const require = createRequire(import.meta.url);
const pw = (() => { try { return require('playwright'); } catch { return require(execSync('npm root -g').toString().trim() + '/playwright'); } })();
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '../..');
const BASE = process.env.BASE || 'http://localhost:5173/', LANG = process.argv[3] || 'fr', KEEP = process.env.KEEP, TRY = !!process.env.TRY;
const OUT = join(ROOT, 'src/exemples', LANG), TMP = `/tmp/film-${process.pid}`, READY = `${TMP}-prets`, FPS = 15;
const W = 1120, H = 600, TV = [1120, 630], TEL = [360, 640];
const NOMS = { fr: ['Léa', 'Tom', 'Mamie', 'Max', 'Zoé', 'Hugo'], en: ['Lily', 'Tom', 'Gran', 'Max', 'Zoe', 'Jack'], de: ['Lea', 'Tom', 'Oma', 'Max', 'Mia', 'Jonas'], it: ['Lia', 'Tom', 'Nonna', 'Max', 'Mia', 'Luca'], es: ['Lía', 'Tom', 'Abuela', 'Max', 'Mía', 'Hugo'] }[LANG];
if (KEEP) mkdirSync(KEEP, { recursive: true });
const args = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${breath()}`, '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const estJeu = (id) => existsSync(join(ROOT, `src/games/${id}.js`));

/** Images de la page, horodatées. */
async function shoot(page, dir) {
  // un point invisible qui clignote : sans rien qui bouge, Chrome peut garder pour lui la dernière image et le film reste figé
  await page.evaluate(() => { const i = document.createElement('i'); i.style.cssText = 'position:fixed;right:0;bottom:0;width:2px;height:2px;z-index:99999;pointer-events:none;background:#000'; document.body.append(i); let on = 0; setInterval(() => { i.style.background = (on ^= 1) ? '#010101' : '#000'; }, 400); });
  mkdirSync(dir, { recursive: true }); const c = await page.context().newCDPSession(page), list = []; let i = 0;
  c.on('Page.screencastFrame', (e) => { const f = join(dir, `${String(i++).padStart(5, '0')}.jpg`); writeFileSync(f, Buffer.from(e.data, 'base64')); list.push([e.metadata.timestamp * 1000, f]); c.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}); });
  await c.send('Page.startScreencast', { format: 'jpeg', quality: 90, everyNthFrame: 1 });
  return { list, stop: () => c.send('Page.stopScreencast').catch(() => {}) };
}

async function play(browser, id) {
  const context = await browser.newContext({ locale: LANG, permissions: ['microphone'], serviceWorkers: 'block', reducedMotion: 'no-preference' }), js = [];
  const cut = COUPES[id] || {}, n = cut.joueurs || 4;
  try {
    await context.route((u) => !/localhost|127\.0\.0\.1/.test(u.host), (r) => r.abort()); // sans la boutique : tous les jeux au choix
    // quelques variables internes des jeux sont montrées au robot, pour qu'il joue bien
    for (const [file, list] of Object.entries(RETOUCHES)) if (!estJeu(file) || file === 'mode-fete' || file.startsWith('fete-')) await context.route((u) => u.pathname === `/src/games/${file}.js`, async (r) => { const res = await r.fetch({ maxRetries: 3 }); let b = await res.text(); for (const [a, z] of list) { if (!b.includes(a)) throw new Error(`retouche introuvable dans ${file} : ${a}`); b = b.replace(a, () => z); } await r.fulfill({ response: res, body: b }); });
    // et chaque jeu joué sur téléphone laisse lire ses variables : window.__e('code')
    if (estJeu(id)) await context.route((u) => u.pathname === `/src/games/${id}.js`, async (r) => { const res = await r.fetch({ maxRetries: 3 }); let b = await res.text(); for (const [a, z] of RETOUCHES[id] || []) { if (!b.includes(a)) throw new Error(`retouche introuvable dans ${id} : ${a}`); b = b.replace(a, () => z); } b = b.replace(/((?:async )?start\(ctx\) \{)/, '$1 window.__e = (c) => eval(c); '); await r.fulfill({ response: res, body: b }); });
    const host = await context.newPage(); await host.setViewportSize({ width: TV[0], height: TV[1] }); host.on('pageerror', (e) => js.push('écran ' + e.message));
    const q = `?relay=off&peer=off&lang=${LANG}`;
    await host.goto(`${BASE}${q}#/jeu/mode-fete`); await host.locator('.intro-card button.btn-primary').first().click(); await host.waitForSelector('.fete-valid');
    await host.evaluate(async (g) => {
      const { EPREUVES } = await import('/src/games/mode-fete.js'), { t } = await import('/src/core/i18n.js'), B = [...document.querySelectorAll('.fete button')];
      B.find((x) => [t('Sans'), 'Sans'].includes(x.textContent.trim()))?.click();
      document.querySelector(`.fete-pick[data-id="${g}"]`).click(); document.querySelector('.fete-valid button').click();
    }, id);
    await host.addStyleTag({ content: '.game-header{visibility:hidden!important}' });
    const room = (await host.locator('.fete .mono').first().textContent()).trim();
    const tel = await context.newPage(); await tel.setViewportSize({ width: TEL[0], height: TEL[1] }); if (estJeu(id)) await (await context.newCDPSession(tel)).send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); // comme un vrai téléphone : pas d'aide clavier
    tel.on('pageerror', (e) => js.push('téléphone ' + e.message));
    await tel.addInitScript(robot, { kind: 'android', skill: 1 }); await tel.addInitScript(lea, { id, room }); await tel.addInitScript(jeux);
    await tel.goto(`${BASE}${q}#/manette?room=${room}`); await tel.evaluate(async (l) => { window.__t = (await import('/src/core/i18n.js')).t; if (l === 'fr') return; const m = new Map(Object.entries((await import(`/src/i18n/${l}.js`)).default).map(([a, b]) => [b, a])); window.__fr = (s) => m.get(s) || m.get(s.trim()); }, LANG); await tel.addStyleTag({ content: 'body>p.faint,p.faint[style*="bottom: 12px"],.fete-emo-bar,.fete-emo-bar~*,.fete-net{visibility:hidden!important}' }); await tel.locator('input.input').fill(NOMS[0]); await tel.locator('.fete-pad .btn-primary').first().click(); await wait(500);
    await host.evaluate(tablee, { id, room, noms: NOMS.slice(1, n) }); await wait(900);
    await host.locator('.fete button', { hasText: /^🎉/ }).first().click();
    const dir = `${TMP}/${id}`, A = await shoot(host, dir + '/tv'), B = await shoot(tel, dir + '/tel');
    await tel.waitForFunction(() => document.querySelector('.fete-pad')?.dataset.phase === 'ready', null, { timeout: 12000 }); await wait(1400);
    await tel.evaluate((g) => { window.__play(g); window.__go(); }, id);
    // attend que tous les morceaux à garder soient filmés
    const t0 = Date.now(); let parts = null;
    while (Date.now() - t0 < (cut.max || 40) * 1000) {
      await wait(300); const ev = await host.evaluate(() => window.__ev);
      parts = plan(cut, ev, await tel.evaluate(() => window.__debut)); if (parts && Date.now() > Math.max(...parts.map((p) => p[1])) + 500) break; parts = null;
    }
    await A.stop(); await B.stop();
    const pose = await tel.evaluate(() => window.__poses);
    if (!parts) throw new Error('moment à filmer jamais vu : ' + JSON.stringify((await host.evaluate(() => window.__ev)).map((e) => e[1])));
    return { id, parts, tv: A.list, tel: B.list, pose, speed: cut.vite || 1, js };
  } finally { await context.close(); }
}
/** Morceaux à garder [début, fin] en ms, ou null s'ils ne sont pas encore passés. */
function plan(cut, ev, debut) {
  const ACTIVE = ['play', 'choose', 'number', 'mini', 'jeu'], kind = (e) => e[1].split(' ')[0], first = ev.findIndex((e) => ACTIVE.includes(kind(e))); if (first < 0) return null;
  const at = ([name, n = 1]) => ev.filter((e) => e[1] === name || e[1].startsWith(name + ' '))[n - 1]?.[0];
  if (cut.morceaux) { const l = cut.morceaux.map(([name, n, from, dur]) => { const t = at([name, n]); return t == null ? null : [t + from * 1000, t + (from + dur) * 1000]; }); return l.includes(null) ? null : l; }
  const t = ev[first][0], ph = kind(ev[first]);
  if (ph === 'choose' || ph === 'number') { const end = ev.find((e, i) => i > first && !['choose', 'number'].includes(kind(e))); return end && end[0] - t < 12000 ? [[t - 100, end[0] + (cut.fin || 2.3) * 1000]] : null; }
  if (ph === 'jeu') { if (!debut) return null; const a = Math.max(t + 500, debut - 900) + (cut.de || 0) * 1000; return [[a, a + (cut.dure || 7.5) * 1000]]; } // du premier geste de Léa
  return [[t + (cut.de ?? 0), t + (cut.de ?? 0) + (cut.dure || 7) * 1000]];
}

const STAGE = `<!doctype html><style>*{box-sizing:border-box;margin:0}body{width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(circle at 40% 30%,#343b7d,#191c40 75%);perspective:1100px}
.tv{position:absolute;left:14px;top:80px;width:746px;height:426px;padding:7px;border-radius:14px;background:#07091a;box-shadow:0 0 0 2px #7f8ac4,0 14px 30px #0008}.tv img{width:100%;height:100%;border-radius:8px;display:block}
.pied{position:absolute;left:277px;top:508px;width:220px;height:12px;border-radius:0 0 10px 10px;background:#7f8ac4}
.tel{position:absolute;left:774px;top:12px;width:332px;height:576px;padding:8px;border-radius:30px;background:#07091a;box-shadow:0 0 0 2px #aab3dd,0 14px 34px #000a;transform-origin:50% 60%}.tel img{width:100%;height:100%;border-radius:23px;display:block}</style>
<div class=pied></div><div class=tv><img id=a></div><div class=tel id=t><img id=b></div>`;
/** Monte le film : une image sur deux de l'écran et du téléphone, le téléphone bougé comme dans la main. */
async function mount(page, { id, parts, tv, tel, pose, speed }) {
  const dir = `${TMP}/${id}/out`; mkdirSync(dir, { recursive: true }); let k = 0;
  const at = (l, t) => { let r = l[0]; for (const x of l) { if (x[0] > t) break; r = x; } return r; }, data = (f) => 'data:image/jpeg;base64,' + readFileSync(f).toString('base64');
  parts = parts.map(([a, b], i) => [i ? a : a + 270, b]); // les toutes premières images montrent encore l'écran d'avant
  let was = ''; await page.setContent(STAGE);
  for (const [from, to] of parts) for (let t = from; t < to; t += (1000 / FPS) * speed, k++) {
    const a = at(tv, t)[1], b = at(tel, t)[1], p = at(pose, t) || [0, 0, 0, 0], key = a + b + p.slice(1).join(), f = `${dir}/${String(k).padStart(4, '0')}.jpg`;
    if (key === was) { writeFileSync(f, readFileSync(`${dir}/${String(k - 1).padStart(4, '0')}.jpg`)); continue; }
    was = key;
    await page.evaluate(async ([a, b, x, tf]) => { const A = document.getElementById('a'), B = document.getElementById('b'); A.src = a; B.src = b; document.getElementById('t').style.transform = tf; await Promise.all([A.decode(), B.decode()]); void x; }, [data(a), data(b), 0, `translate(${(p[3] || 0) - Math.abs(p[1] || 0) * 1.7}px,${p[4] || 0}px) rotateX(${p[2] || 0}deg) rotateZ(${p[1] || 0}deg) scale(${p[1] ? 1 - Math.abs(p[1]) / 260 : 1})`]);
    await page.screenshot({ path: f, type: 'jpeg', quality: 92 });
  }
  const target = join(TRY ? KEEP : READY, id + '.mp4'); mkdirSync(dirname(target), { recursive: true });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', dir + '/%04d.jpg', '-an', '-c:v', 'libx264', '-preset', 'slower', '-tune', 'animation', '-crf', '29', '-pix_fmt', 'yuv420p', '-g', '150', '-movflags', '+faststart', target]);
  if (KEEP) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', target, '-vf', `select='not(mod(n,${Math.max(1, Math.floor(k / 6))}))',scale=560:-1,tile=2x3`, '-frames:v', '1', '-vsync', '0', '-q:v', '4', join(KEEP, id + '.jpg')]);
  return [k / FPS, Math.round(statSync(target).size / 1024)];
}

const browser = await pw.chromium.launch({ args }); let bad = 0;
const all = await (async () => { const p = await browser.newPage(); await p.goto(BASE); const l = await p.evaluate(async () => (await import('/src/games/mode-fete.js')).EPREUVES.map((e) => e.id)); await p.close(); return l; })();
const ask = process.argv[2] || 'manque', todo = ask === 'all' ? all : ask === 'manque' ? all.filter((id) => !existsSync(join(OUT, id + '.mp4'))) : ask.split(',');
await Promise.all(Array.from({ length: Number(process.env.JOBS || 2) }, async () => {
  const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
  for (let id; (id = todo.shift());) {
    for (let go = 0; go < 2; go++) {
      try { const film = await play(browser, id), [s, ko] = await mount(page, film); console.log(`${film.js.length ? '✗' : '✓'} ${id} : ${s.toFixed(1)} s, ${ko} ko${film.js.length ? ' · ' + film.js.join(' | ').slice(0, 300) : ''}`); if (film.js.length) bad++; break; }
      catch (e) { if (go) { bad++; console.log(`✗ ${id} : ${e.message.slice(0, 300)}`); } }
      finally { rmSync(`${TMP}/${id}`, { recursive: true, force: true }); }
    }
  }
}));
await browser.close();
// rangés à la fin : un nouveau fichier dans src/ recharge les pages en cours de tournage
if (existsSync(READY)) { mkdirSync(OUT, { recursive: true }); cpSync(READY, OUT, { recursive: true }); rmSync(READY, { recursive: true }); }
rmSync(TMP, { recursive: true, force: true }); process.exit(bad ? 1 : 0);
