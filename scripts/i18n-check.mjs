#!/usr/bin/env node
/**
 * Liste les textes français affichés qui n'ont pas encore de traduction dans src/i18n/en.js,
 * puis ceux qui ont une traduction anglaise mais pas encore allemande, italienne ou espagnole.
 * Après relecture, un texte identique en anglais peut être ajouté à scripts/i18n-same.json.
 * Usage : npm run i18n [-- --all]  (--all : affiche aussi les mots isolés, souvent des identifiants)
 */
import { extract, assembled } from './i18n-extract.mjs';
import { readFileSync } from 'node:fs';
import en from '../src/i18n/en.js';
import { QS_FRANCOPHONIE, FACTS_FRANCOPHONIE } from '../src/data/francophonie.js';
import { EXPRESSIONS } from '../src/games/emoji-rebus.js';
import { compile, translate } from '../src/core/i18n.js';

// Textes relus qui s'écrivent pareil en anglais (noms propres, codes, CSS…) : ignorés.
const SAME = new Set(JSON.parse(readFileSync(new URL('./i18n-same.json', import.meta.url), 'utf8')));

const all = process.argv.includes('--all');
const missing = new Map();
for (const [text, v] of extract()) {
  if (text in en || SAME.has(text)) continue;
  // Un mot isolé est souvent un identifiant ; tout en majuscules dans un jeu, il est sans doute affiché (« CLASSEMENT »).
  const crie = /^[A-ZÀ-Ý]{4,}$/.test(text) && [...v.files].some((f) => /games[\\/](?!mots-meles|mot-cache)/.test(f));
  if (v.kind === 'word' && !all && !crie) continue;
  const f = [...v.files].sort()[0];
  if (!missing.has(f)) missing.set(f, []);
  missing.get(f).push(text);
}
let n = 0;
for (const [f, list] of [...missing].sort()) {
  console.log(`\n# ${f}`);
  for (const t of list) { console.log('  ' + JSON.stringify(t)); n++; }
}
console.log(`\n${n} texte(s) sans traduction (${Object.keys(en).length} traduits).`);

// Autres langues : elles doivent avoir les mêmes textes que l'anglais, sauf ceux remplacés par src/data/<langue>/.
const AUTRES = ['de', 'it', 'es'];
const dicts = { en };
for (const lang of AUTRES) {
  const dict = dicts[lang] = (await import(`../src/i18n/${lang}.js`)).default;
  const own = (await import(`../src/data/${lang}/index.js`)).default;
  const remplaces = new Set([...QS_FRANCOPHONIE.flat(), ...FACTS_FRANCOPHONIE.flat(), ...EXPRESSIONS.map((x) => x[1])]);
  const manque = Object.keys(en).filter((k) => !(k in dict) && !remplaces.has(k) && !(k in own.quiz));
  console.log(`\n${lang} : ${manque.length} texte(s) sans traduction (${Object.keys(dict).length} traduits).`);
  for (const k of manque) console.log('  ' + JSON.stringify(k));
  // Les contenus propres à la langue suivent, ligne à ligne, ceux de francophonie.js.
  for (const [nom, fr, rows] of [['quiz', QS_FRANCOPHONIE, own.quiz], ['faits', FACTS_FRANCOPHONIE, own.faits]])
    for (const [q] of fr) if (!rows[q]) console.log(`  ${nom} : il manque l'équivalent de ${JSON.stringify(q)}`);
}

// Phrases assemblées à partir de morceaux : elles passent par la vraie traduction, et rien de français ne doit rester.
const mots = (l) => `(^|[^\\p{L}])(${l})(?=$|[^\\p{L}])`;
const COMMUNS = 'les|une|est|pour|avec|dans|vous|joue|jeux?|joueurs?|parties|que|pas|aux?|cette|chaque|sans|tous|toute?s?|encore|gagnes?|perdu|toi|ordi|sont|ont|réponses?|coups?|niveaux?|mots?|essais?';
const FR = {
  en: new RegExp(`[éèêàùçôîûœ]|${mots(`le|la|des|du|et|tu|ton|ta|tes|qui|partie|manches?|${COMMUNS}`)}`, 'iu'),
  de: new RegExp(`[èêàùçôîûœ]|${mots(`le|la|et|tu|ta|qui|manches?|${COMMUNS}`)}`, 'iu'),
  it: new RegExp(`[êçôîûœ]|${mots(`des|du|et|ton|tes|partie|${COMMUNS}`)}`, 'iu'),
  es: new RegExp(`[êèàùçôîûœ]|${mots('des|du|et|ton|ta|qui|partie|manches?|est|pour|avec|dans|vous|joue|jeux?|joueurs?|parties|pas|aux?|cette|chaque|sans|tous|toute?s?|encore|gagnes?|perdu|toi|ordi|sont|ont|réponses?|coups?|niveaux?|mots?|essais?')}`, 'iu'),
};
for (const lang of ['en', ...AUTRES]) {
  compile(dicts[lang], lang);
  const left = [];
  for (const [s, f] of assembled()) {
    if (SAME.has(s) || /[<>]|\dpx|var\(|#\/|https?:|^[\w:-]+$/.test(s) || !/\p{L}{2}/u.test(s)) continue;
    const r = translate(s);
    if (FR[lang].test(r)) left.push([f, s, r]);
  }
  if (left.length) console.log(`\n${lang} : phrases assemblées où il reste du français (3 remplace les valeurs) :`);
  for (const [f, s, r] of left) console.log(`  ${f}  ${JSON.stringify(s)}${r === s ? '' : ' → ' + JSON.stringify(r)}`);
  console.log(`${lang} : ${left.length} phrase(s) assemblée(s) à revoir.`);
}
