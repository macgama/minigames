/**
 * Langue de l'interface (fr | en).
 *
 * Le code des jeux est écrit en français. En anglais, une couche de traduction
 * remplace les textes au moment où ils s'affichent : nœuds texte et attributs du DOM
 * (MutationObserver), textes dessinés sur canvas, partages et boîtes de dialogue.
 * Le dictionnaire (src/i18n/en.js) n'est chargé qu'en anglais.
 *
 * Dictionnaire : { 'texte français': 'English text' }. Les gabarits utilisent {0}, {1}…
 * pour les parties variables : 'Arrête à {0} s': 'Stop at {0} s'. Les parties variables
 * sont elles-mêmes traduites si elles sont dans le dictionnaire.
 * `npm run i18n` liste les textes du code qui n'ont pas encore de traduction.
 *
 * Pour qu'un élément ne soit jamais traduit (lettres d'une grille, mot saisi…) :
 * attribut translate="no" sur lui ou un parent.
 */
const KEY = 'manigames:lang';
export const LANGS = ['fr', 'en'];

function detect() {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (LANGS.includes(q)) { localStorage.setItem(KEY, q); return q; }
    const saved = localStorage.getItem(KEY);
    if (LANGS.includes(saved)) return saved;
  } catch { /* stockage indisponible */ }
  const prefs = navigator.languages?.length ? navigator.languages : [navigator.language || 'fr'];
  for (const p of prefs) {
    const l = String(p).slice(0, 2).toLowerCase();
    if (l === 'fr') return 'fr';
    if (l === 'en') return 'en';
  }
  // ni français ni anglais (allemand, italien, espagnol…) : l'anglais est le plus souvent compris
  return navigator.language ? 'en' : 'fr';
}

/** Langue active. */
export const lang = detect();
export const isEn = lang === 'en';

/** Change de langue (recharge la page). */
export function setLang(l) {
  try { localStorage.setItem(KEY, l); } catch { /* ignore */ }
  const u = new URL(location.href); u.searchParams.delete('lang');
  location.replace(u.toString());
}

/** Choisit la valeur de la langue active : L({ fr: [...], en: [...] }). */
export const L = (o) => (o[lang] !== undefined ? o[lang] : o.fr);

let exact = new Map();
let patterns = []; // { re, en, head }
const byHead = new Map();
let loose = [];
const cache = new Map();
const MAX_CACHE = 20000;

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function compile(dict) {
  exact = new Map();
  for (const [fr, en] of Object.entries(dict)) {
    if (!/\{\d+\}/.test(fr)) { exact.set(fr, en); continue; }
    if (en === fr) continue;
    const parts = fr.split(/\{(\d+)\}/);
    // un gabarit sans lettres fixes (« {0} : {1} ») attraperait n'importe quoi
    if (!/\p{L}{2}/u.test(parts.filter((_, i) => i % 2 === 0).join(''))) continue;
    let src = '^'; const order = [];
    const glued = [];
    parts.forEach((p, i) => {
      if (i % 2) { src += '([\\s\\S]*?)'; order.push(+p); glued.push([/\p{L}$/u.test(parts[i - 1]), /^\p{L}/u.test(parts[i + 1])]); } else src += esc(p);
    });
    src += '$';
    const head = parts[0];
    const literal = parts.filter((_, i) => i % 2 === 0).join('').length;
    // « point{1} » côté anglais : {1} est une marque de pluriel (s, x, nt… en français)
    const plural = new Set([...en.matchAll(/(\p{L})\{(\d+)\}/gu)].filter((x) => !/s/i.test(x[1])).map((x) => +x[2]));
    const pat = { re: new RegExp(src), en, order, literal, glued, plural };
    if (head.length >= 2) {
      const k = head.slice(0, 2);
      if (!byHead.has(k)) byHead.set(k, []);
      byHead.get(k).push(pat);
    } else loose.push(pat);
    patterns.push(pat);
  }
  const sort = (a) => a.sort((x, y) => y.literal - x.literal);
  sort(loose); byHead.forEach(sort);
}

const ordinal = (n) => (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

function tryPatterns(list, s) {
  if (!list) return null;
  for (const p of list) {
    const m = p.re.exec(s);
    if (!m) continue;
    const vals = [];
    let ok = true;
    p.order.forEach((n, i) => {
      const v = m[i + 1];
      // « joueur{1} » : une partie variable collée à une lettre fixe n'est qu'une terminaison
      const [gl, gr] = p.glued[i];
      if (v.length > 3 && ((gl && /^\p{L}/u.test(v)) || (gr && /\p{L}$/u.test(v)))) { ok = false; return; }
      const tv = core(v);
      // une partie variable de 3 mots ou plus restée en français : le gabarit a attrapé
      // une phrase qui n'est pas la sienne (« {0} en {1} »), on cherche mieux
      const words = v.match(/\p{L}{2,}/gu) || [];
      if (tv === v && (words.length >= 3 || (words.length >= 2 && words.some((w) => w.length >= 3 && w === w.toLowerCase())))) ok = false;
      // nombres à la française : 1,5 → 1.5 · 12 619 → 12,619
      vals[n] = /\p{L}/u.test(tv) ? tv : tv.replace(/(\d)[\u00a0\u202f ](?=\d{3}\b)/g, '$1,').replace(/(\d),(\d{1,2})\b(?!\d)/g, '$1.$2');
    });
    if (!ok) continue;
    // « {0}th » : ordinal anglais correct (1st, 2nd, 3rd, 11th…)
    const num = vals.find((v) => /^\d+$/.test(v ?? ''));
    return p.en.replace(/\{(\d+)\}(th)?/g, (_, n, th) => {
      let v = vals[+n] ?? '';
      // pluriel anglais : 0 et 2+ prennent un s (le français met 0 au singulier, « niveaux » en x)
      if (p.plural.has(+n) && /^(s|x|es|nt|ent)?$/.test(v)) v = num !== undefined ? (num === '1' ? '' : 's') : v && 's';
      return th && /^\d+$/.test(v) ? v + ordinal(+v) : v + (th || '');
    });
  }
  return null;
}

// séparateurs courants entre morceaux de texte
const SPLIT = /(\s+·\s+|\s+\+\s+|\s+—\s+|\s+–\s+|\n+|\s+\|\s+|\s+→\s+)/;

/** « Succès · Nom du jeu » : traduit morceau par morceau si chaque morceau est connu. */
const SPLIT_ALL = /(\s+·\s+|\s+\+\s+|\s+—\s+|\s+–\s+|\n+|\s+\|\s+|\s+→\s+|,\s+)/;
function splitAll(s) {
  if (!SPLIT_ALL.test(s)) return null;
  const parts = s.split(SPLIT_ALL);
  let changed = false;
  for (let i = 0; i < parts.length; i += 2) {
    const p = parts[i];
    if (!/\p{L}{2}/u.test(p)) continue;
    const tp = core(p);
    // un morceau inconnu n'est accepté que s'il ressemble à un nom propre (« Pixel War Mini »)
    if (tp === p) { if (/(^|\s)\p{Ll}/u.test(p) || !/\p{Ll}/u.test(p)) return null; continue; }
    parts[i] = tp; changed = true;
  }
  return changed ? parts.join('') : null;
}

function core(s) {
  if (!s) return s;
  const hit = exact.get(s);
  if (hit !== undefined) return hit;
  // espaces autour conservés
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
  if (m[1] || m[3]) {
    if (!m[2]) return s;
    // gabarits qui commencent par une espace (« · 🔋 {0} % restant »)
    const r0 = m[1] && /\p{L}/u.test(s) ? tryPatterns(byHead.get(s.slice(0, 2)), s) : null;
    if (r0 != null) return r0;
    const inner = core(m[2]);
    return inner === m[2] ? s : m[1] + inner + m[3];
  }
  if (!/\p{L}/u.test(s)) return s;
  const split = splitAll(s);
  if (split) return split;
  let r = tryPatterns(byHead.get(s.slice(0, 2)), s) ?? tryPatterns(loose, s);
  if (r != null) return r;
  if (SPLIT.test(s)) {
    const parts = s.split(SPLIT);
    if (parts.length > 1) {
      const out = parts.map((p, i) => (i % 2 ? p : core(p))).join('');
      if (out !== s) return out;
    }
  }
  // ponctuation finale ou emoji en tête : « Bravo ! » / « 🏆 Record »
  const pm = /^((?:[^\p{L}\d«"“(]|\d+\.\s)*)([\s\S]*?)([\s!?.:…,;»”)→←↑↓]*)$/u.exec(s);
  if (pm && (pm[1] || pm[3]) && pm[2] && pm[2] !== s) {
    // « 🥕 Légume → » : on essaie le cœur seul, puis avec son emoji ou sa ponctuation
    for (const [a, mid, b] of [[pm[1], pm[2], pm[3]], ['', pm[1] + pm[2], pm[3]], [pm[1], pm[2] + pm[3], '']]) {
      if (mid === s) continue;
      const hit = exact.get(mid) ?? (mid === pm[2] ? core(mid) : undefined);
      if (hit !== undefined && hit !== mid) return a + hit + b;
    }
  }
  return s;
}

/** Nombres à la française → anglais : « 1,5 s » → « 1.5 s », « 12 619 » → « 12,619 ». */
const numbers = (s) => (/\d[,\u00a0\u202f ]\d/.test(s)
  ? s.replace(/(\d)[\u00a0\u202f](?=\d{3}(?!\d))/g, '$1,').replace(/(^|[^\d,])(\d+),(\d{1,2})(?![\d,])/g, '$1$2.$3')
  : s);

/** Traduit un texte dans la langue active (inchangé en français ou s'il est inconnu). */
export function t(s) {
  if (!isEn || typeof s !== 'string' || !s) return s;
  let r = cache.get(s);
  if (r !== undefined) return r;
  r = numbers(core(s));
  if (cache.size > MAX_CACHE) cache.clear();
  cache.set(s, r);
  return r;
}

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'NOSCRIPT']);
const ATTRS = ['placeholder', 'aria-label', 'title', 'alt', 'data-label'];
const done = new WeakMap();

function blocked(el) {
  for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
    if (SKIP_TAGS.has(e.tagName) || e.getAttribute('translate') === 'no' || e.isContentEditable) return true;
  }
  return false;
}
function textNode(n) {
  const v = n.nodeValue;
  if (!v || done.get(n) === v) return;
  if (blocked(n.parentElement)) return;
  const r = t(v);
  done.set(n, r);
  if (r !== v) n.nodeValue = r;
}
function attrs(el) {
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v) { const r = t(v); if (r !== v) el.setAttribute(a, r); }
  }
  if (el.tagName === 'INPUT' && (el.type === 'button' || el.type === 'submit') && el.value) {
    const r = t(el.value); if (r !== el.value) el.value = r;
  }
}
function walk(root) {
  if (root.nodeType === 3) return textNode(root);
  if (root.nodeType !== 1 || blocked(root)) return;
  attrs(root);
  const it = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeType === 1 && (SKIP_TAGS.has(n.tagName) || n.getAttribute('translate') === 'no') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = it.nextNode(); n; n = it.nextNode()) n.nodeType === 3 ? textNode(n) : attrs(n);
}

function patchGlobals() {
  for (const C of [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D]) {
    if (!C) continue;
    for (const fn of ['fillText', 'strokeText', 'measureText']) {
      const orig = C.prototype[fn];
      if (orig) C.prototype[fn] = function (text, ...rest) { return orig.call(this, typeof text === 'string' ? t(text) : text, ...rest); };
    }
  }
  for (const fn of ['alert', 'confirm', 'prompt']) {
    const orig = window[fn];
    if (orig) window[fn] = (msg, ...rest) => orig.call(window, t(msg), ...rest);
  }
  if (navigator.share) {
    const orig = navigator.share.bind(navigator);
    navigator.share = (d = {}) => orig({ ...d, ...(d.title ? { title: t(d.title) } : {}), ...(d.text ? { text: t(d.text) } : {}) });
  }
  if (navigator.clipboard?.writeText) {
    const orig = navigator.clipboard.writeText.bind(navigator.clipboard);
    navigator.clipboard.writeText = (s) => orig(t(s));
  }
}

/** À appeler avant le premier affichage. */
export async function initI18n() {
  document.documentElement.lang = lang;
  if (!isEn) return;
  const { default: dict } = await import('../i18n/en.js');
  compile(dict);
  patchGlobals();
  walk(document.documentElement);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') textNode(m.target);
      else if (m.type === 'attributes') { if (!blocked(m.target)) attrs(m.target); }
      else m.addedNodes.forEach(walk);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
