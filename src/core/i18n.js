/**
 * Langue de l'interface (fr | en | de | it | es).
 *
 * Le code des jeux est écrit en français. Dans une autre langue, une couche de traduction
 * remplace les textes au moment où ils s'affichent : nœuds texte et attributs du DOM
 * (MutationObserver), textes dessinés sur canvas, partages et boîtes de dialogue.
 * Seul le dictionnaire de la langue active (src/i18n/<langue>.js) est chargé, avec ses contenus
 * propres (src/data/<langue>/) : mots, expressions et questions qui ne se traduisent pas.
 *
 * Dictionnaire : { 'texte français': 'English text' }. Les gabarits utilisent {0}, {1}…
 * pour les parties variables : 'Arrête à {0} s': 'Stop at {0} s'. Les parties variables
 * sont elles-mêmes traduites si elles sont dans le dictionnaire.
 * Pluriels hors anglais : '{0} {0:Runde|Runden}' choisit selon le nombre {0} ; '{0} Punkt{1:|e}', quand {1} est
 * la terminaison française, choisit selon le nombre qui précède.
 * `npm run i18n` liste les textes du code qui n'ont pas encore de traduction.
 *
 * Pour qu'un élément ne soit jamais traduit (lettres d'une grille, mot saisi…) :
 * attribut translate="no" sur lui ou un parent.
 */
const KEY = 'manigames:lang';
export const LANGS = ['fr', 'en', 'de', 'it', 'es'];
/** Nom de chaque langue, dans sa langue. */
export const LANG_NAMES = { fr: 'Français', en: 'English', de: 'Deutsch', it: 'Italiano', es: 'Español' };
const LOCALES = { fr: 'fr-CH', en: 'en-GB', de: 'de-DE', it: 'it-IT', es: 'es-ES' };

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
    if (LANGS.includes(l)) return l;
  }
  // aucune langue connue : l'anglais est le plus souvent compris
  return navigator.language ? 'en' : 'fr';
}

/** Langue active. */
export const lang = detect();
export const isEn = lang === 'en';
/** Pour les dates et les heures. */
export const LOCALE = LOCALES[lang];

/** Change de langue (recharge la page). */
export function setLang(l) {
  try { localStorage.setItem(KEY, l); } catch { /* ignore */ }
  const u = new URL(location.href); u.searchParams.delete('lang');
  // Avec un « #/… » dans l'adresse, location.replace() vers la même page ne recharge rien :
  // on nettoie l'adresse, puis on recharge vraiment.
  history.replaceState(history.state, '', u);
  location.reload();
}

/** Choisit la valeur de la langue active : L({ fr: [...], en: [...] }). */
export const L = (o) => (o[lang] !== undefined ? o[lang] : o.fr);
/** Nombre ordinal court : 1er, 2nd, 3., 4º. */
export const nth = (n) => n + (isEn ? ordinal(n) : lang === 'de' ? '.' : lang === 'it' ? 'º' : lang === 'es' ? '.º' : n === 1 ? 'er' : 'e');

// Contenus propres à une langue, chargés avant les jeux (src/data/de/index.js…)
let content = {};
let themes = new Set(); // thèmes de Mots Mêlés et Mot Caché, écrits directement dans la langue
/** Contenu propre à la langue active (Mots Mêlés, rébus…), ou `other` si elle n'en a pas. */
export const local = (key, other) => content[key] ?? other;
/** Remplace, dans une liste de questions, celles qui ne parlent qu'aux francophones (même rang, même nombre). */
export const adapt = (key, list) => (content[key] ? list.map((x) => content[key][x[0]] || x) : list);

let exact = new Map();
let english = isEn; // règles anglaises (s du pluriel, nombres à l'anglaise)
let patterns = []; // { re, en, head }
const byHead = new Map();
let loose = [];
const cache = new Map();
const MAX_CACHE = 20000;

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const EMO = /^\p{Extended_Pictographic}[\p{Extended_Pictographic}\ufe0f\u200d]*\s+(?=\p{L})/u;
export function compile(dict, to = 'en') {
  exact = new Map(); patterns = []; loose = []; byHead.clear(); cache.clear();
  english = to === 'en';
  const all = Object.entries(dict);
  // « · série {0} » : morceau ajouté au bout d'une phrase, à reconnaître aussi une fois la phrase découpée
  for (const [fr, en] of Object.entries(dict)) {
    const f = fr.replace(/^\s+·\s+/, ''), e = en.replace(/^\s+·\s+/, '');
    if (f !== fr && e !== en && !(f in dict)) all.push([f, e]);
    // « 🥪 Un sandwich… » est parfois affiché sans son emoji
    if (fr.length < 200 && !/\{\d/.test(fr)) {
      const g = fr.replace(EMO, ''), k = en.replace(EMO, '');
      if (g !== fr && k !== en && !(g in dict)) all.push([g, k]);
    }
  }
  for (const [fr, en] of all) {
    if (!/\{\d+\}/.test(fr)) { exact.set(fr, en); continue; }
    if (en === fr) continue;
    const parts = fr.split(/\{(\d+)\}/);
    // un gabarit sans lettres fixes (« {0} : {1} ») attraperait n'importe quoi
    if (!/\p{L}{2}/u.test(parts.filter((_, i) => i % 2 === 0).join(''))) continue;
    let src = '^'; const order = [];
    const glued = [];
    parts.forEach((p, i) => {
      // « avalée{4}{5} » : {4} n'est que la terminaison, le reste va à {5}
      if (i % 2) { src += !parts[i + 1] && i < parts.length - 2 && /\p{L}$/u.test(parts[i - 1]) ? '(\\p{Ll}{0,3})' : '([\\s\\S]*?)'; order.push(+p); glued.push([/\p{L}$/u.test(parts[i - 1]), /^\p{L}/u.test(parts[i + 1])]); } else src += esc(p);
    });
    src += '$';
    const head = parts[0];
    const literal = parts.filter((_, i) => i % 2 === 0).join('').length;
    // « point{1} » côté anglais : {1} est une marque de pluriel (s, x, nt… en français)
    const plural = new Set(!english ? [] : [...en.matchAll(/(\p{L})\{(\d+)\}/gu)].filter((x) => !/s/i.test(x[1])).map((x) => +x[2]).filter((n) => /\p{L}$/u.test(parts[parts.findIndex((p, i) => i % 2 && +p === n) - 1] ?? '')));
    const pat = { re: new RegExp(src, 'u'), en, order, literal, glued, plural };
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

// « 🧩 Mini-golf » : s'écrit pareil en anglais, mais fait partie du dictionnaire
const known = (s) => exact.has(s.replace(/^[^\p{L}\d]+/u, '')) || themes.has(s.toUpperCase());

/** Le gabarit au texte fixe le plus long gagne : « {0} est le plus rapide ! » passe avant « Joueur {0} ». */
function tryAll(s) {
  const list = byHead.get(s.slice(0, 2)), at = list ? list.findIndex((p) => p.re.test(s)) : -1;
  return (at < 0 ? null : tryPatterns(loose, s, list[at].literal)) ?? tryPatterns(list, s) ?? tryPatterns(loose, s);
}

/** « {1:|e} » : pluriel si le nombre {1}, ou le premier nombre à sa gauche, n'est pas 1. Sans nombre : si le français met une marque. */
function isMany(vals, n) {
  for (let i = n; i >= 0; i--) { const m = /^\D{0,3}(\d[\d\s,.]*)/.exec(vals[i] ?? ''); if (m) return m[1].trim() !== '1'; }
  return !!vals[n];
}

function tryPatterns(list, s, over = -1) {
  if (!list) return null;
  for (const p of list) {
    if (p.literal <= over) return null;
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
      if (tv === v && !known(v) && (words.length >= 3 || (words.length >= 2 && words.some((w) => w.length >= 3 && w === w.toLowerCase())) || (p.literal < 10 && /[\s(]\p{Ll}{4}/u.test(v)))) ok = false; // « Joueur {0} » n'attrape pas « Joueur 1 : 25 (écart 95 »
      // nombres à la française : 1,5 → 1.5 · 12 619 → 12,619
      vals[n] = !english || /\p{L}/u.test(tv) ? tv : tv.replace(/(\d)[\u00a0\u202f ](?=\d{3}\b)/g, '$1,').replace(/(\d),(\d{1,2})\b(?!\d)/g, '$1.$2');
    });
    if (!ok) continue;
    // « {0}th » : ordinal anglais correct (1st, 2nd, 3rd, 11th…)
    const num = vals.find((v) => /^\d+$/.test(v ?? ''));
    const text = p.en.replace(/\{(\d+):([^{}|]*)\|([^{}]*)\}/g, (_, n, one, many) => isMany(vals, +n) ? many : one);
    return text.replace(/\{(\d+)\}(th)?/g, (_, n, th) => {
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
const SPLIT_ALL = /(\s+·\s+|\s+\+\s+|\s+—\s+|\s+–\s+|\n+|\s+\|\s+|\s+→\s+|,\s+(?![^()]*\)))/;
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
  const r = tryAll(s);
  if (r != null) return r;
  if (SPLIT.test(s)) {
    const parts = s.split(SPLIT);
    if (parts.length > 1) {
      const out = parts.map((p, i) => (i % 2 ? p : core(p))).join('');
      if (out !== s) return out;
    }
  }
  // « Argent : 10 notes », « Triangle : 82 % » : l'étiquette est connue, la valeur est traduite si possible
  const lab = /^([^:]{2,40}?)[\s\u00a0\u202f]:[\s\u00a0\u202f]([\s\S]+)$/.exec(s);
  if (lab && (known(lab[1]) || core(lab[1]) !== lab[1])) return `${core(lab[1])}: ${core(lab[2])}`;
  // « 0 Joueur 2 », « L’ordi 3 », « Rouges 12 » : un score à côté d'un nom connu
  const num = /^(\d+\s)?([\s\S]*?)(\s\d+(?:\/\d+)?)?$/.exec(s);
  if (num && (num[1] || num[3])) {
    for (const [a, mid, b] of [[num[1] || '', num[2], num[3] || ''], [num[1] || '', num[2] + (num[3] || ''), '']]) {
      const hit = mid !== s && exact.get(mid);
      if (hit) return a + hit + b;
    }
  }
  // précision entre parenthèses au bout : « Léa (toi) », « Prénom 3 (toi) »
  const par = /^([\s\S]*\S)(\s\([^()]*\))$/.exec(s), tail = par && (exact.get(par[2]) ?? (exact.has(par[2].slice(2, -1)) ? ` (${exact.get(par[2].slice(2, -1))})` : undefined));
  if (tail !== undefined && tail !== null) return core(par[1]) + tail;
  // ponctuation finale ou emoji en tête : « Bravo ! » / « 🏆 Record »
  const pm = /^((?:[^\p{L}\d«"“(]|\d+\.\s)*)([\s\S]*?)([\s!?.:…,;»”)→←↑↓·]*)$/u.exec(s);
  if (pm && (pm[1] || pm[3]) && pm[2] && pm[2] !== s) {
    // « 🥕 Légume → » : on essaie le cœur seul, puis avec son emoji ou sa ponctuation
    for (const [a, mid, b] of [[pm[1], pm[2], pm[3]], ['', pm[1] + pm[2], pm[3]], [pm[1], pm[2] + pm[3], '']]) {
      if (mid === s) continue;
      const hit = exact.get(mid) ?? (mid === pm[2] ? core(mid) : undefined);
      if (hit !== undefined && hit !== mid) return a + hit + b.replace(/^[\s\u00a0\u202f]+(?=[!?:;])/, ''); // pas d'espace avant ! et ? en anglais
    }
  }
  return s;
}

/** Nombres à la française → anglais : « 1,5 s » → « 1.5 s », « 12 619 » → « 12,619 ». */
const numbers = (s) => (english && /\d[,\u00a0\u202f ]\d/.test(s)
  ? s.replace(/(\d)[\u00a0\u202f](?=\d{3}(?!\d))/g, '$1,').replace(/(^|[^\d,])(\d+),(\d{1,2})(?![\d,])/g, '$1$2.$3')
  : s);

/** Traduction d'un texte, quelle que soit la langue active (dictionnaire déjà chargé par compile). */
export const translate = (s) => numbers(core(s));

/** Une traduction plus longue que le français peut sortir du canvas : largeur où la faire tenir, ou 0 si elle tient déjà. */
function roomFor(g, measure, s, x) {
  const m = g.getTransform(); if (m.b || m.c || m.a <= 0) return 0;
  const W = g.canvas.width, X = m.a * x + m.e, al = g.textAlign;
  const room = ((al === 'center' ? 2 * Math.min(X, W - X) : al === 'right' || al === 'end' ? X : W - X) / m.a) * 0.96, w = measure.call(g, s).width;
  return w > room && room > w * 0.6 ? room : 0; // moins de 60 % : une étiquette qui sort de l'écran avec son objet, on n'y touche pas
}

/** Traduit un texte dans la langue active (inchangé en français ou s'il est inconnu). */
export function t(s) {
  if (lang === 'fr' || typeof s !== 'string' || !s) return s;
  let r = cache.get(s);
  if (r !== undefined) return r;
  r = translate(s);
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
    const measure = C.prototype.measureText;
    for (const fn of ['fillText', 'strokeText', 'measureText']) {
      const orig = C.prototype[fn];
      if (orig) C.prototype[fn] = function (text, ...rest) {
        const s = typeof text === 'string' ? t(text) : text;
        if (s !== text && fn !== 'measureText' && rest.length === 2 && s.length > 14) { const w = roomFor(this, measure, s, rest[0]); if (w) rest.push(w); }
        return orig.call(this, s, ...rest);
      };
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

const LOAD = {
  en: () => Promise.all([import('../i18n/en.js')]),
  de: () => Promise.all([import('../i18n/de.js'), import('../data/de/index.js')]),
  it: () => Promise.all([import('../i18n/it.js'), import('../data/it/index.js')]),
  es: () => Promise.all([import('../i18n/es.js'), import('../data/es/index.js')]),
};
/** À appeler avant le premier affichage. */
export async function initI18n() {
  document.documentElement.lang = lang;
  if (lang === 'fr') return;
  const [{ default: dict }, own] = await LOAD[lang]();
  content = own?.default || {};
  themes = new Set(Object.keys({ ...content.meles, ...content.cache }).map((x) => x.toUpperCase()));
  compile(dict, lang);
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
