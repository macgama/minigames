// Mode Fête : sur toutes les largeurs d'écran (jusqu'au très large), les panneaux de question gardent leur largeur,
// aucun mot n'est coupé en deux et rien ne dépasse du décor (tampon « Vrai »/« Fake » compris).
// Usage : npx vite --port 5173 &  puis  node scripts/test-largeur-decors.mjs [dossier des captures]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require('playwright'); } catch { return require(execSync('npm root -g').toString().trim() + '/playwright'); } })();
const BASE = (process.env.BASE || 'http://localhost:5173/') + '?relay=off&peer=off#/jeu/mode-fete', shots = process.argv[2];
const SIZES = [[3440, 1440], [2580, 1080], [2560, 1440], [1920, 1080], [1366, 768], [1024, 768], [768, 1024], [390, 844], [360, 640]];
const browser = await chromium.launch(); let bad = 0;
async function check([width, height]) {
  const page = await browser.newPage({ locale: 'fr-CH', viewport: { width, height } });
  await page.route((u) => !/localhost|127\.0\.0\.1/.test(u.host), (r) => r.abort());
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Jouer', exact: true }).click();
  await page.waitForSelector('.fete');
  const problems = await page.evaluate(async () => {
    const d = await import('/src/games/fete-decors-quiz.js'), fete = document.querySelector('.fete'), out = [];
    const long = 'Quelle montagne suisse a la forme d’une pyramide célèbre au-dessus de Zermatt ?', fact = 'Uluru est un énorme rocher rouge en Australie.';
    const scenes = {
      quiz: d.pupitre('quiz', long), capitale: d.pupitre('capital', 'Quelle est la capitale de la République démocratique du Congo ?'), calcul: d.pupitre('calc', '128 + 59'),
      sondage: d.pupitre('poll', long), qui: d.pupitre('who', 'Qui est le plus susceptible d’oublier son propre anniversaire ?'),
      vrai: d.gazette(fact, true), fake: d.gazette(long, false), balance: d.balance(long), chevalet: d.chevalet('ORANGE', '#f80', 'Rouge'), revelation: d.revelation('zoom', '🦁', 'Hippopotame', 'un sous-titre'),
    };
    for (const [name, field] of Object.entries(scenes)) {
      fete.replaceChildren(field);
      field.getAnimations({ subtree: true }).forEach((a) => { try { a.finish(); } catch { /* animation sans fin */ } });
      const F = field.getBoundingClientRect(), panel = field.querySelector('.pupitre, .easel, .nom'), P = panel.getBoundingClientRect();
      if (panel.matches('.pupitre') && P.width < F.width * 0.6) out.push(`${name} : panneau trop étroit (${Math.round(P.width)} sur ${Math.round(F.width)})`);
      for (const el of [panel, ...panel.querySelectorAll('*:not(.leg)')]) { const r = el.getBoundingClientRect(); if (r.top < F.top - 1 || r.bottom > F.bottom + 1 || r.left < F.left - 1 || r.right > F.right + 1) out.push(`${name} : ${el.className || el.tagName} dépasse du décor (bas ${Math.round(r.bottom - F.bottom)})`); }
      const walk = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) for (const m of walk.currentNode.data.matchAll(/[\p{L}\d]+/gu)) {
        const g = document.createRange(); g.setStart(walk.currentNode, m.index); g.setEnd(walk.currentNode, m.index + m[0].length);
        if (g.getClientRects().length > 1) out.push(`${name} : « ${m[0]} » coupé en deux`);
      }
    }
    const board = document.createElement('div'); board.style.cssText = 'display:grid;gap:12px;justify-items:center'; board.append(scenes.quiz, scenes.vrai, scenes.fake, scenes.qui, scenes.capitale, scenes.sondage);
    fete.replaceChildren(board);
    return out;
  });
  if (shots) { await page.waitForTimeout(1500); await page.screenshot({ path: `${shots}/decors-${width}x${height}.png` }); }
  await page.close();
  bad += problems.length;
  console.log(problems.length ? '✗' : '✓', `${width}x${height}`, problems.join(' ; '));
}
for (let i = 0; i < SIZES.length; i += 3) await Promise.all(SIZES.slice(i, i + 3).map(check));
await browser.close();
console.log(bad ? `${bad} problème(s)` : 'Tout est bon'); process.exit(bad ? 1 : 0);
