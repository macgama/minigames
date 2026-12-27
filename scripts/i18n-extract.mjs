// Extrait les textes affichables (chaînes et gabarits) du code source.
import { parse } from 'acorn';
import { simple } from 'acorn-walk';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
function files(dir) {
// core/decor.js ne contient que des dessins, aucun texte à traduire.
  return readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : p.endsWith('.js') && !p.endsWith('core/decor.js') ? [p] : []; });
}
const looksText = (s) => {
  if (!/\p{L}/u.test(s)) return false;
  if (/^<(svg|path|g|circle|text|rect|ellipse)\b|^M\d+ \d+ C|^M[^\p{L}]*H[^\p{L}]*A[^\p{L}]*H/u.test(s)) return false; // dessins
  if (/^[A-Ga-gz\d_^=,'/|]+$/.test(s) && s.includes('|') || /^[A-G]b$/.test(s)) return false; // mélodies et armures (src/data/airs.js)
  if (/^[\w$-]+$/.test(s) && !/[A-ZÀ-ÿ]/.test(s[0]) && !/[à-ÿ]/i.test(s)) return 'word';
  if (/^(#|\.|https?:|data:|mg:|rgba?\(|hsla?\(|var\(|linear-|radial-|conic-|\d+(px|%|vw|vh|em|deg|ms|s)\b)/.test(s)) return false;
  if (/^[a-z-]+(:|\s*\()/.test(s) && /[;:]/.test(s) && !/\s[a-zà-ÿ]{3,}\s/.test(s)) return false;
  if (/^(div|span|button|p|b|i|h\d|canvas|section|svg|path|a|img)([.#][\w-]+)*$/.test(s)) return false;
  if (/^[\w.#-]+$/.test(s) && /[.#]/.test(s)) return false;
  if (/^(brightness|grayscale|color-mix|min|max|calc|repeat|clamp|translate\w*|scale|rotate|cubic-bezier|steps|blur|drop-shadow|minmax|url|env)\(/.test(s)) return false;
  if (/^[a-z-]+ [\d.]+m?s\b/.test(s)) return false;
  if (/^[a-z]+[A-Z]\w*$/.test(s) || /^(Key|Digit|Arrow|Shift|Control|Alt|Numpad)\w*$/.test(s)) return false;
  if (/^[A-ZÀ-Ý]+$/.test(s)) return 'word';
  if (/^\d+(\.\d+)?(px|%|em|rem)?( \d+(\.\d+)?(px|%|em|rem)?)+$/.test(s)) return false;
  if (/^(bold|italic|\d{3}) /.test(s) && /px/.test(s)) return false;
  return true;
};
export function extract() {
  const out = new Map(); // text -> {kind, files}
  for (const f of files(join(ROOT, 'src'))) {
    if (/[\\/](i18n|data[\\/]en)[\\/]/.test(f) || /i18n\.js$/.test(f)) continue;
    const src = readFileSync(f, 'utf8');
    let ast;
    try { ast = parse(src, { ecmaVersion: 'latest', sourceType: 'module' }); } catch (e) { console.error('parse', f, e.message); continue; }
    const add = (text, kind) => {
      // listes « a|b|c » sur plusieurs lignes : chaque champ est traduit à part,
      // sauf les cartes de Mots Interdits (versions anglaises dans src/data/en/)
      if (text.length > 250 && text.includes('\n') && text.includes('|')) {
        if (/mots-interdits/.test(f) || text.startsWith('Raclette|')) return;
        for (const line of text.split('\n')) for (const part of line.split('|')) add(part.trim(), 'str');
        return;
      }
      const t = text; const lt = looksText(kind === 'tpl' ? t.replace(/\{\d+\}/g, '') : t); if (!lt) return;
      const k = out.get(t) || { kind: lt === 'word' ? 'word' : kind, files: new Set() }; k.files.add(relative(ROOT, f)); out.set(t, k);
    };
    simple(ast, {
      Literal(n) { if (typeof n.value === 'string') add(n.value, 'str'); },
      TemplateLiteral(n) {
        if (n.expressions.length === 0) return add(n.quasis[0].value.cooked, 'str');
        let s = ''; n.quasis.forEach((q, i) => { s += q.value.cooked; if (i < n.expressions.length) s += `{${i}}`; });
        add(s, 'tpl');
      },
    });
  }
  return out;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const m = extract();
  const kinds = {}; let chars = 0;
  for (const [t, v] of m) { kinds[v.kind] = (kinds[v.kind] || 0) + 1; if (v.kind !== 'word') chars += t.length; }
  console.log(m.size, kinds, chars);
}
