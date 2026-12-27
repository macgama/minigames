// Génère les dictionnaires des jeux de mots (mots de 3 à 7 lettres, sans accents)
// et les tirages de 7 lettres riches en mots, dans chaque langue :
//   public/data/mots.txt + tirages.json        (an-array-of-french-words, MIT)
//   public/data/words-en.txt + tirages-en.json (an-array-of-english-words, MIT)
//   public/data/words-de.txt + tirages-de.json (all-the-german-words, MIT)
//   public/data/words-es.txt + tirages-es.json (an-array-of-spanish-words, MIT ; Ñ devient N)
//   public/data/words-it.txt + tirages-it.json (an-array-of-italian-words, MIT, nettoyée : voir italien())
// Usage : node scripts/build-words.mjs
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const norm = (s) => s.replace(/ß/g, 'ss').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const count = (w) => { const c = {}; for (const ch of w) c[ch] = (c[ch] || 0) + 1; return c; };
const fits = (w, pool) => { const c = count(w); for (const k in c) if ((pool[k] || 0) < c[k]) return false; return true; };

function build(all, dictFile, drawsFile) {
  const set = new Set();
  for (const w of all) { const n = norm(w); if (/^[a-z]{3,7}$/.test(n)) set.add(n); }
  const words = [...set].sort();
  writeFileSync(dictFile, words.join('\n'));
  // candidats : mots de 7 lettres (heuristique : présents sous forme brute sans accent ni tiret)
  const sevens = words.filter((w) => w.length === 7);
  const rng = (() => { let s = 42; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const sample = [];
  for (let i = 0; i < 2500; i++) sample.push(sevens[Math.floor(rng() * sevens.length)]);
  const scored = [];
  for (const base of new Set(sample)) {
    const pool = count(base);
    if (Object.keys(pool).length < 6) continue;
    const vowels = [...base].filter((c) => 'aeiouy'.includes(c)).length;
    if (vowels < 2 || vowels > 4) continue;
    let n = 0; for (const w of words) if (fits(w, pool)) n++;
    if (n >= 40) scored.push([base, n]);
  }
  scored.sort((a, b) => b[1] - a[1]);
  const picks = scored.slice(0, 365).map(([w]) => w);
  writeFileSync(drawsFile, JSON.stringify(picks));
  console.log(dictFile, words.length, 'mots ;', picks.length, 'tirages', scored.slice(0, 5));
}

const only = process.argv[2];
if (!only || only === 'fr') build(require('an-array-of-french-words'), 'public/data/mots.txt', 'public/data/tirages.json');
if (!only || only === 'en') build(require('an-array-of-english-words'), 'public/data/words-en.txt', 'public/data/tirages-en.json');
// Jamais proposés ni tirés : insultes et grossièretés.
const GROS = /^(hure|huren|neger|negers|fick|ficke|ficken|fickt|fotze|fotzen|nutte|nutten|wichser|arsch|scheiss|scheiße|puttan.|negr.|froci.?|troia|troie|cazz.|merd.|stronz.|puta|putas|puto|putos|mierda|mierdas|joder|jodido|jodida|polla|pollas|follar|marica|maricas|maricon|zorra|zorras|cabron|cabrona|pendejo|pendeja|chingar|verga|vergas|sudaca|sudacas|culero|ojete|ojetes|cagar|cagada|pija|pijas|fica|fighe|culo|culi|scopare|zoccol.)$/i;
// Allemand : la liste contient aussi des sigles et des mots composés avec espace, à écarter.
if (!only || only === 'de') build(require('all-the-german-words').filter((w) => /^[A-ZÄÖÜ]?[a-zäöüß]+$/.test(w) && !GROS.test(w)), 'public/data/words-de.txt', 'public/data/tirages-de.json');
if (!only || only === 'es') build(require('an-array-of-spanish-words').filter((w) => !GROS.test(norm(w))), 'public/data/words-es.txt', 'public/data/tirages-es.json');
// Italien : la liste est abîmée (« ncontro » pour incontro, accents perdus). On la croise avec une liste de fréquences,
// un mot par ligne suivi de son rang (« casa 312 », petit = courant), tirée de wordfreq (large_it) :
//   node scripts/build-words.mjs it frequences-it.txt
function italien(file) {
  const freq = new Map(), accents = [];
  for (const l of readFileSync(file, 'utf8').split('\n')) {
    const [w, r] = l.split(' '), n = norm(w || '');
    if (!freq.has(n)) freq.set(n, Number(r));
    if (/^[a-z]+[àèéìòù]$/.test(w) && r < 600) accents.push(w);
  }
  const all = new Set(require('an-array-of-italian-words').map(norm));
  const tronque = (w) => [...'abcdefghijklmnopqrstuvwxyz'].some((c) => all.has(c + w));
  return [...all].filter((w) => { const r = freq.get(w); return r && !GROS.test(w) && (r < 550 || /[aeiou]$/.test(w)) && (r < 650 || !tronque(w)); }).concat(accents);
}
if (only === 'it') build(italien(process.argv[3]), 'public/data/words-it.txt', 'public/data/tirages-it.json');
