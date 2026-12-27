#!/usr/bin/env node
/**
 * Liste les textes français affichés qui n'ont pas encore de traduction dans src/i18n/en.js.
 * Après relecture, un texte identique en anglais peut être ajouté à scripts/i18n-same.json.
 * Usage : npm run i18n [-- --all]  (--all : affiche aussi les mots isolés, souvent des identifiants)
 */
import { extract, assembled } from './i18n-extract.mjs';
import { readFileSync } from 'node:fs';
import en from '../src/i18n/en.js';
import { compile, translate } from '../src/core/i18n.js';

// Textes relus qui s'écrivent pareil en anglais (noms propres, codes, CSS…) : ignorés.
const SAME = new Set(JSON.parse(readFileSync(new URL('./i18n-same.json', import.meta.url), 'utf8')));

const all = process.argv.includes('--all');
const missing = new Map();
for (const [text, v] of extract()) {
  if (text in en || SAME.has(text)) continue;
  if (v.kind === 'word' && !all) continue;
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

// Phrases assemblées à partir de morceaux : elles passent par la vraie traduction, et rien de français ne doit rester.
const FR = /[éèêàùçôîûœ]|(^|[^\p{L}])(le|la|les|une|des|du|et|est|pour|avec|dans|tu|ton|ta|tes|vous|joue|jeux?|joueurs?|parties?|qui|que|pas|aux?|cette|chaque|sans|tous|toute?s?|encore|gagnes?|perdu|manches?|toi|ordi|sont|ont|réponses?|coups?|niveaux?|mots?|tours?|essais?)(?=$|[^\p{L}])/iu;
compile(en);
const left = [];
for (const [s, f] of assembled()) {
  if (SAME.has(s) || /[<>]|\dpx|var\(|#\/|https?:|^[\w:-]+$/.test(s) || !/\p{L}{2}/u.test(s)) continue;
  const r = translate(s);
  if (FR.test(r)) left.push([f, s, r]);
}
if (left.length) console.log('\nPhrases assemblées où il reste du français (3 remplace les valeurs) :');
for (const [f, s, r] of left) console.log(`  ${f}  ${JSON.stringify(s)}${r === s ? '' : ' → ' + JSON.stringify(r)}`);
console.log(`${left.length} phrase(s) assemblée(s) à revoir.`);
