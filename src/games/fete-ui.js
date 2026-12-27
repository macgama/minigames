/** Mode Fête : éléments d'écran partagés (avatars, lignes de classement, podium, titres, image souvenir). */
import '../styles/fete.css';
import { h } from '../core/dom.js';
import { sfx } from '../core/sfx.js';
import { confetti, toast } from '../core/fx.js';
import { t, isEn } from '../core/i18n.js';
import { PERSOS } from '../data/personnages.js';
import { partyCount } from './themes.js';

export const TEAMS = [{ name: 'Équipe Rouge', c: '#ff5c7a', e: '🔴' }, { name: 'Équipe Bleue', c: '#3a8bff', e: '🔵' }];
const MEDAL = ['🥇', '🥈', '🥉'];
export const medal = (place) => MEDAL[place - 1] || `${place}.`;

/** Photo du joueur, ou son animal s'il n'en a pas. */
export const avatar = (p, size = 44) => h('span.fete-av', { style: { '--s': size + 'px', '--pc': p.color }, translate: 'no' }, p.photo ? h('img', { src: p.photo, alt: '' }) : p.emoji);
const nm = (p) => h('span.nm', { translate: 'no', style: { color: p.color } }, p.name);
export const chip = (p, extra) => h('span.fete-chip.anim-pop', avatar(p, 34), h('span', { translate: 'no' }, p.name), extra ? h('small', extra) : '');
export const chips = (list) => h('div.fete-chips', list);
/** « Léa », « Léa & Tom », « Léa, Tom & Zoé ». */
export const names = (all) => (all.length > 7 ? [...all.slice(0, 6), { name: `+${all.length - 6}` }] : all).map((p) => p.name).reduce((s, n, i, a) => (i ? s + (i === a.length - 1 ? ' & ' : ', ') + n : n), '');
/** Phrase à trou avec des prénoms : say('{0} gagnent !', 'Léa, Tom & Zoé'). La phrase est traduite avant d'y mettre les prénoms. */
export const say = (tpl, who) => t(tpl).replace('{0}', () => who);
/** Phrase avec des éléments d'écran à la place de {0}, {1}… La phrase est traduite avant. Renvoie la liste des morceaux. */
export const mix = (tpl, ...parts) => t(tpl).split(/\{(\d+)\}/).map((x, i) => (i % 2 ? parts[x] : x));
/** Photo ou personnage, puis prénom : [avatar, prénom], pour mix(). */
export const faceOf = (p, size) => [avatar(p, size), h('span', p.name)];
/** Plusieurs joueurs côte à côte dans une phrase. */
export const faces = (list, size = 30, named = false) => h('span.fete-faces', list.map((p) => (named ? h('span.one', faceOf(p, size)) : avatar(p, size))));
/** Grille des personnages ; ceux des autres joueurs sont grisés. */
export const persoGrid = (p, taken, pick) => h('div.fete-persos', { translate: 'no' }, PERSOS.map((e) => h('button', { type: 'button', 'aria-label': e, 'aria-pressed': String(p.emoji === e), disabled: taken.includes(e), style: { '--pc': p.color }, onclick: () => pick(e) }, e)));
export const ptsTxt = (n) => `${n} pt${n > 1 ? 's' : ''}`;

/** Donne la même place aux scores égaux (1, 1, 3…). items : [{ v }] ; v null = pas classé, donc derniers. */
export function withPlaces(items) {
  const list = [...items].sort((a, b) => (a.v == null) - (b.v == null) || b.v - a.v);
  list.forEach((e, i) => { e.place = i && list[i - 1].v === e.v ? list[i - 1].place : i + 1; });
  return list;
}

/** Fin d'épreuve : vainqueurs en grand, puis tous les joueurs du dernier au premier avec détails et points gagnés. */
export function endScene({ G, entries, note, double }) {
  const won = entries.filter((e) => e.gain && e.place === 1).map((e) => e.p);
  const max = Math.max(1, ...entries.map((e) => e.gain));
  const crowd = entries.length > 8;
  const step = Math.min(350, 2000 / entries.length);
  const rows = entries.map((e, i) => {
    const at = 500 + (entries.length - 1 - i) * step;
    const fill = h('div.fill', { style: { width: '0%', background: e.p.color } });
    fill.animate([{ width: '0%' }, { width: `${(e.gain / max) * 100}%` }], { duration: 700, delay: at + 150, easing: 'ease-out', fill: 'forwards' });
    const row = h('div.fete-row', { class: won.includes(e.p) ? 'top' : '' }, fill, h('span.rk', e.v == null ? '–' : medal(e.place)), avatar(e.p, crowd ? 32 : 42), nm(e.p), h('span.dt', e.detail || ''), h('span.gain', e.gain ? `+${e.gain}` : ''));
    row.animate([{ opacity: 0, transform: 'translateX(60px)' }, { opacity: 1, transform: 'none' }], { duration: 350, delay: at, easing: 'ease-out', fill: 'backwards' });
    return row;
  });
  const title = !won.length ? 'Personne ne marque cette fois 😅' : won.length === 1 ? `${won[0].name} gagne l’épreuve !` : say('Ex æquo ! {0} gagnent l’épreuve !', names(won));
  const size = crowd ? (won.length > 4 ? 56 : 96) : won.length > 4 ? 72 : won.length > 1 ? 104 : 150;
  return h('div.fete-end', { class: crowd ? 'crowd' : 'two' },
    h('div.side', h('p.faint', `${G.icon} ${G.name}`),
      won.length ? h('div.fete-winners', { style: { paddingTop: '34px' } }, won.map((p, i) => h('div.fete-winner', { style: { animationDelay: `${i * 0.15}s` } }, avatar(p, size)))) : h('div', { style: { fontSize: '90px' } }, '🫥'),
      h('div.big-msg', { style: { fontSize: 'clamp(26px,4vw,46px)' } }, title),
      note ? h('p.muted', { style: { fontSize: '20px' } }, note) : ''),
    h('div.side', { style: { width: '100%' } }, h('div.fete-rows', rows), h('p.faint', crowd ? (double ? 'Manche finale : points doublés ! De +10 pour le 1er à +2 pour le 5e' : 'De +5 pour le 1er à +1 pour le 5e') : double ? 'Manche finale : points doublés ! 1er +6 · 2e +4 · 3e +2' : '1er +3 · 2e +2 · 3e +1')));
}

/** Révélation des bonus : une ligne par carte jouée, avec les points qu'elle change. */
export function bonusScene(lines) {
  const two = (tpl, a, b) => t(tpl).replace(/\{([01])\}/g, (_, i) => (i === '0' ? a.name : b?.name ?? ''));
  const step = Math.min(1100, 9000 / lines.length);
  return h('div.fete-reveal', { class: lines.length > 7 ? 'wide' : '' }, h('div.big-msg', '🎁 Les bonus !'), h('div.list', lines.map((l, i) => {
    const row = h('div.fete-row', h('span.ic', l.icon), avatar(l.by, 42), h('span.tx', { translate: 'no' }, two(l.text, l.by, l.to)),
      l.d.map(([p, v]) => h('span.dl', { class: v > 0 ? 'up' : 'down' }, avatar(p, 28), `${v > 0 ? '+' : '−'}${Math.abs(v)}`)));
    row.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1.06)', offset: 0.7 }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 350 + i * step, easing: 'ease-out', fill: 'backwards' });
    setTimeout(() => { if (row.isConnected) (l.d.some(([p, v]) => p === l.by && v < 0) ? sfx.bad : sfx.pop)(); }, 350 + i * step);
    return row;
  })));
}

export const teamBar = (teams) => h('div.fete-teams', teams.map((T) => h('div.fete-team', { style: { '--pc': T.color } }, h('span', T.label), h('b', T.v), h('div', { style: { display: 'flex', gap: '4px', flexWrap: 'wrap', justifyContent: 'center' } }, T.members.map((p) => avatar(p, 34))))));

/** Une phrase sur ce qui vient de changer au classement. */
export function newsOf(before, after) {
  const lead = after.filter((e) => e.place === 1), old = before.filter((e) => e.place === 1);
  if (after.every((e) => !e.v)) return '';
  if (lead.length > 1) return say('Égalité en tête entre {0} !', names(lead.map((e) => e.p)));
  const L = lead[0];
  if (before.some((e) => e.v) && !old.some((e) => e.p === L.p)) return `🔥 ${L.p.name} prend la tête !`;
  const climb = after.map((e) => ({ e, up: before.find((b) => b.p === e.p).place - e.place })).sort((a, b) => b.up - a.up)[0];
  if (before.some((e) => e.v) && climb.up >= 2) return `🚀 ${climb.e.p.name} remonte de ${climb.up} places !`;
  const second = after.find((e) => e.place > 1);
  if (second && L.v - second.v <= 1) return `😱 Un seul point d’écart entre ${L.p.name} et ${second.p.name} !`;
  return second ? `👀 ${L.p.name} mène avec ${ptsTxt(L.v - second.v)} d’avance` : '';
}

/** Titres drôles : chaque titre va au vrai meilleur de sa catégorie, un seul par joueur, puis un titre surprise pour les autres. */
export function awards(list, winners = []) {
  const best = (val, min) => { const r = list.map((p) => [p, val(p)]).filter(([, v]) => v != null && v >= min).sort((a, b) => b[1] - a[1]); return r.length && (!r[1] || r[1][1] < r[0][1]) ? r[0] : null; };
  const out = new Map();
  const give = (icon, title, hit, desc) => { if (hit && !out.has(hit[0])) out.set(hit[0], { icon, title, desc: desc(hit[1], hit[0]) }); };
  const sec = (ms) => (ms / 1000).toFixed(1).replace('.', ',');
  const streak = (p) => { let m = 0, c = 0; for (const g of p.st.places) { c = g === 1 ? c + 1 : 0; m = Math.max(m, c); } return m; };
  give('🚀', 'La remontada', best((p) => p.st.climb, 2), (v) => `${v} places gagnées pendant la soirée`);
  give('⚡', 'Le plus rapide', best((p) => (p.st.right >= 3 ? 1e6 - p.st.time / p.st.right : null), 0), (v) => `${sec(1e6 - v)} s par bonne réponse`);
  give('🔥', 'En feu', best(streak, 2), (v) => `${v} victoires d’affilée`);
  give('🧠', 'Le cerveau', best((p) => p.st.right, 3), (v) => `${v} bonnes réponses`);
  give('🥁', 'Doigts de feu', best((p) => p.st.taps, 40), (v) => `${v} taps au total`);
  give('💥', 'Tête brûlée', best((p) => p.st.outs, 2), (v) => `${v} explosions et éliminations`);
  give('😈', 'Le saboteur', best((p) => p.st.hits, 2), (v) => `${v} coups bas réussis`);
  give('🧱', 'Toujours là', best((p) => p.st.places.filter((x) => x && x <= 3).length, 3), (v) => `Des points dans ${v} épreuves`);
  const fun = [['🎉', 'L’âme de la fête', 'Sans toi, c’était triste'], ['🍿', 'Le meilleur public', 'Toujours là pour applaudir'], ['😎', 'Toujours cool', 'Même pas stressé'], ['🎭', 'La star incomprise', 'Trop de talent d’un coup'],
    ['🐢', 'Lentement mais sûrement', 'Rien ne sert de courir'], ['🕶️', 'L’agent secret', 'A caché son jeu jusqu’au bout'], ['🍕', 'Venu pour la pizza', 'Et ça se respecte'], ['🦄', 'La licorne', 'Un style de jeu unique au monde'],
    ['🧘', 'Zen absolu', 'Le score, quel score ?'], ['🎩', 'La classe', 'Même en perdant, quel panache'], ['📱', 'Pouce d’or', 'Le téléphone chauffe encore'], ['🐿️', 'Pile électrique', 'Impossible à arrêter'], ['🌈', 'Rayon de soleil', 'Le sourire de la soirée'],
    ['🎲', 'Tout au hasard', 'Et parfois, ça marche'], ['🥷', 'Le ninja', 'Personne ne l’a vu venir'], ['🛋️', 'Champion du canapé', 'La meilleure place, toujours'], ['🤔', 'Le philosophe', 'Réfléchit encore à la question 1']].sort(() => Math.random() - 0.5);
  const star = winners.find((p) => !out.has(p));
  if (star) out.set(star, { icon: '👑', title: 'Le boss final', desc: 'Personne n’a pu l’arrêter' });
  list.forEach((p) => { if (!out.has(p)) { const [icon, title, desc] = fun.pop(); out.set(p, { icon, title, desc }); } });
  return out;
}

/** Podium : groups = [{ place, label, members, v, color }] classés. Résout quand tout est dévoilé. */
export function podium(groups, wait) {
  const steps = [1, 2, 3].map((k) => groups.filter((g) => g.place === k)).map((gs, i) => (gs.length ? { k: i + 1, gs } : null)).filter(Boolean);
  const el = {};
  steps.forEach(({ k, gs }) => {
    const members = gs.flatMap((g) => g.members), size = members.length > 6 ? 42 : members.length > 4 ? 54 : members.length > 2 ? 66 : k === 1 ? 120 : 92;
    el[k] = h('div.fete-step.hide', { class: 'p' + k }, h('div.who', members.map((p) => h('div.one', avatar(p, size), h('span', { translate: 'no', style: { color: p.color } }, p.name)))),
      h('div.block', medal(k), h('small', ptsTxt(gs[0].v)), gs[0].label && gs.length === 1 ? h('small', gs[0].label) : ''));
    el[k].classList.toggle('many', members.length > 4);
  });
  const order = [2, 1, 3].filter((k) => el[k]);
  const box = h('div.fete-podium', { class: ['', 'uno', 'duo', ''][order.length] }, order.map((k) => el[k]));
  const reveal = async () => {
    for (const k of [3, 2, 1]) {
      if (!el[k]) continue;
      if (k === 1) { for (let i = 0; i < 6; i++) { sfx.count(); await wait(150); } }
      el[k].classList.remove('hide'); k === 1 ? sfx.win() : sfx.pop();
      if (k === 1) { confetti({ count: 220 }); setTimeout(() => box.isConnected && confetti(), 900); }
      await wait(k === 1 ? 1500 : 1300);
    }
  };
  return { box, reveal };
}

/** Place à afficher : médaille ou numéro ; pas de médaille à zéro point. */
export const placeTxt = (e) => (e.v ? medal(e.place) : `${e.place}.`);

/** Classement final : tous les joueurs, avec points et titre drôle, dévoilés du dernier au premier. ranked = [{ p, v, place }] classés ; height : hauteur de l'écran. */
export function finalRanking({ ranked, titles, teams, height }) {
  // à partir de 9 joueurs, les lignes se serrent pour tenir à l'écran à côté du podium
  const crowd = ranked.length > 8, rowH = innerWidth < 1000 ? 35 : Math.max(26, Math.min(35, Math.floor((height - 165) / ranked.length) - 4)), step = Math.min(500, 4500 / ranked.length);
  const rows = ranked.map((e, i) => {
    const a = titles.get(e.p), at = 500 + (ranked.length - 1 - i) * step;
    const row = h('div.fete-row', { class: e.v && e.place === 1 ? 'top' : '', style: crowd ? { height: `${rowH}px` } : {} }, h('span.rk', placeTxt(e)), avatar(e.p, crowd ? rowH - 6 : 42),
      h('span.nm', { translate: 'no', style: { color: e.p.color } }, teams ? `${TEAMS[e.p.team]?.e ?? ''} ` : '', e.p.name),
      h('span.ti', h('b', `${a.icon} `, h('span', a.title)), h('small', a.desc)), h('b.pts', ptsTxt(e.v)));
    row.animate([{ opacity: 0, transform: 'translateX(60px)' }, { opacity: 1, transform: 'none' }], { duration: 350, delay: at, easing: 'ease-out', fill: 'backwards' });
    setTimeout(() => row.isConnected && sfx.pop(), at);
    return row;
  });
  return { box: h('div.fete-ranking', { class: crowd ? 'crowd' : '' }, h('h2', 'Classement général'), rows), ms: 500 + ranked.length * step };
}

const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
/** Petite copie carrée d'une photo (2 à 3 ko), pour les téléphones des autres joueurs. */
export async function thumb(src) {
  const im = await loadImg(src); if (!im) return null;
  const c = document.createElement('canvas'); c.width = c.height = 80;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, 80, 80);
  return c.toDataURL('image/jpeg', 0.7);
}
/** Image souvenir (portrait 4:5) : podium, photos, classement complet avec les titres et adresse du site. Renvoie un canvas. */
export async function souvenir({ groups, ranked, titles, headline }) {
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), F = getComputedStyle(document.body).fontFamily;
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#3a1f8f'); bg.addColorStop(0.5, '#171a38'); bg.addColorStop(1, '#7a1e5c'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const cols = ['#7c5cff', '#ff4fa3', '#ffb547', '#4cc9f0', '#3ddc97'];
  for (let i = 0; i < 90; i++) { g.save(); g.translate(Math.random() * W, Math.random() * H * 0.62); g.rotate(Math.random() * 6); g.globalAlpha = 0.55; g.fillStyle = cols[i % 5]; g.fillRect(-9, -4, 18, 8); g.restore(); }
  const text = (s, x, y, size, { color = '#fff', weight = 800, align = 'center', max = W - 100, raw = false } = {}) => {
    g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color;
    let z = size; const str = raw ? s : t(s);
    do { g.font = `${weight} ${z}px ${F}`; } while (g.measureText(str).width > max && (z -= 2) >= 8);
    g.fillText(str, x, y);
  };
  const face = async (p, x, y, r) => {
    g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.closePath(); g.fillStyle = '#12152c'; g.fill(); g.clip();
    const im = p.photo && await loadImg(p.photo);
    if (im) g.drawImage(im, x - r, y - r, 2 * r, 2 * r);
    else { g.font = `${r * 1.15}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(p.emoji, x, y + r * 0.08); }
    g.restore(); g.lineWidth = Math.max(4, r / 11); g.strokeStyle = p.color; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
  };
  text('Notre soirée Minigames', W / 2, 74, 58);
  text(new Date().toLocaleDateString(isEn ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }), W / 2, 130, 30, { color: '#c9c4ee', weight: 600, raw: true });
  text(headline, W / 2, 198, 46, { color: '#ffd23f' });
  // podium
  const base = 830, colW = 310, spec = { 1: { x: W / 2, h: 230, c: ['#ffe27a', '#e0a800'] }, 2: { x: W / 2 - colW - 10, h: 160, c: ['#e8edf7', '#98a4bd'] }, 3: { x: W / 2 + colW + 10, h: 110, c: ['#f0b07a', '#b26a34'] } };
  // deux marches seulement : on recentre le podium
  const has = (k) => groups.some((x) => x.place === k), shift = has(2) === has(3) ? 0 : has(2) ? 160 : -160;
  for (const k of [1, 2, 3]) {
    spec[k].x += shift;
    const gs = groups.filter((x) => x.place === k); if (!gs.length) continue;
    const S = spec[k], members = gs.flatMap((x) => x.members), top = base - S.h;
    const gr = g.createLinearGradient(0, top, 0, base); gr.addColorStop(0, S.c[0]); gr.addColorStop(1, S.c[1]); g.fillStyle = gr;
    g.beginPath(); g.roundRect(S.x - colW / 2, top, colW, S.h, [26, 26, 0, 0]); g.fill();
    text(medal(k), S.x, top + 44, 56, { raw: true }); text(ptsTxt(gs[0].v), S.x, top + 88, 28, { color: '#14172e' });
    if (gs[0].label && gs.length === 1) text(gs[0].label, S.x, top + 124, 28, { color: '#14172e', max: colW - 30 });
    const n = members.length, per = n > 8 ? 5 : n > 4 ? 4 : n > 1 ? 2 : 1, rowsN = Math.ceil(n / per), r = n === 1 ? (k === 1 ? 95 : 80) : n <= 2 ? 66 : n <= 4 ? 52 : n <= 8 ? 34 : 24;
    const cell = 2 * r + (n > 8 ? 30 : 40);
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / per), inRow = Math.min(per, n - row * per);
      const x = S.x + ((i % per) - (inRow - 1) / 2) * (colW / per), y = top - 40 - r - (rowsN - 1 - row) * cell;
      await face(members[i], x, y, r); text(members[i].name, x, y + r + 20, n === 1 ? 32 : n > 8 ? 15 : 22, { raw: true, max: colW / per - 6 });
      if (k === 1 && n <= 2) text('👑', x, y - r - 16, 54, { raw: true });
    }
  }
  // classement complet, avec les titres
  const list = ranked, nc = list.length > 8 ? 3 : list.length > 4 ? 2 : 1, cw = [760, 500, 336][nc - 1], lh = nc === 3 ? 61 : 88, k = nc === 3 ? 0.72 : 1;
  for (let i = 0; i < list.length; i++) {
    const { p, v } = list[i], a = titles.get(p), x = (W - (nc * cw + (nc - 1) * 16)) / 2 + (i % nc) * (cw + 16), y = 856 + Math.floor(i / nc) * lh, max = cw - 160 * k;
    g.fillStyle = 'rgba(255,255,255,.1)'; g.beginPath(); g.roundRect(x, y, cw, lh - 12 * k, 22 * k); g.fill();
    await face(p, x + 44 * k, y + 38 * k, 28 * k);
    text(`${placeTxt(list[i])} ${p.name} · ${ptsTxt(v)}`, x + 86 * k, y + 25 * k, 24 * k, { align: 'left', color: p.color, raw: true, max }); text(a.title, x + 86 * k, y + 53 * k, 25 * k, { align: 'left', max });
    text(a.icon, x + cw - 40 * k, y + 38 * k, 36 * k, { raw: true });
  }
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, H - 118, W, 118);
  text('minigames.manigames.online', W / 2, H - 76, 40, { raw: true }); text(`${partyCount()} mini-jeux gratuits, vos téléphones comme manettes`, W / 2, H - 34, 25, { color: '#c9c4ee', weight: 600 });
  return c;
}
export function shrink(canvas, w, q = 0.78) {
  const c = document.createElement('canvas'); c.width = w; c.height = Math.round((canvas.height / canvas.width) * w);
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}
const toFile = (url) => { const bin = atob(url.split(',')[1]), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new File([a], 'soiree-minigames.jpg', { type: 'image/jpeg' }); };
/** Image souvenir avec ses boutons Partager et Enregistrer. */
export function souvenirCard(url) {
  const file = toFile(url);
  const can = !!navigator.canShare?.({ files: [file] });
  const save = () => { const a = h('a', { href: URL.createObjectURL(file), download: file.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); toast('Image enregistrée 📸'); };
  const shareIt = async () => { try { await navigator.share({ files: [file], text: 'Notre soirée Minigames 🎉 https://minigames.manigames.online' }); } catch (e) { if (e?.name !== 'AbortError') save(); } };
  return h('div', { style: { display: 'grid', gap: '12px', width: '100%' } }, h('img.fete-souvenir', { src: url, alt: 'Image souvenir de la soirée' }),
    h('div.btn-row', { style: { display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' } }, can ? h('button.btn.btn-primary', { onclick: shareIt }, '📤 Partager') : '', h('button.btn', { class: can ? '' : 'btn-primary', onclick: save }, '⬇️ Enregistrer')));
}

/** La case à remplir et son unité, en grand : « ? km · kilomètres ». */
export const unitPlate = (u) => h('div.fete-unit', h('span.ic', u.icon), h('span.slot', u.k ? '? 000' : '?'), u.sym ? h('b', u.sym) : '', u.word ? h('span.word', u.word) : '');
