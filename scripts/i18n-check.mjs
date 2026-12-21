#!/usr/bin/env node
/**
 * Liste les textes français affichés qui n'ont pas encore de traduction dans src/i18n/en.js.
 * Après relecture, un texte identique en anglais peut être ajouté à scripts/i18n-same.json.
 * Usage : npm run i18n [-- --all]  (--all : affiche aussi les mots isolés, souvent des identifiants)
 */
import { extract } from './i18n-extract.mjs';
import { readFileSync } from 'node:fs';
import en from '../src/i18n/en.js';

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
