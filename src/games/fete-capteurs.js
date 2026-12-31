/**
 * Mode Fête : 15 jeux fondés sur ce qu'un téléphone sait faire (inclinaison, secousses, rotation, micro, plusieurs doigts).
 * Ici, le grand écran : décor, avancement de chacun en direct, classement. Les gestes sont mesurés par fete-capteurs-manette.js,
 * les suites communes (mêmes ordres, mêmes verres…) viennent de fete-capteurs-suites.js.
 * capteurs(k) : mêmes outils que epreuves(k), plus here, left, loop, until, field et phones ajoutés par fete-epreuves.js.
 */
import { REGARDE } from './fete-regard.js';
import '../styles/fete-capteurs.css';
import { h } from '../core/dom.js';
import { sfx } from '../core/sfx.js';
import { AIRS } from '../data/airs.js';
import { pickFresh } from '../core/fresh.js';
import { tuneSound, playSound, stopSound } from '../core/synth.js';
import { avatar, chip, chips, faces, mix, say } from './fete-ui.js';
import { deco, move, sizeFor } from './fete-decors.js';
import { DESSINS, balle } from './fete-capteurs-dessins.js';
import { BOUGIES, GATEAUX, BILLE, plateauBille, VERRES, niveaux, temps, tempsMs, FEU, duels, danses, TICKETS, tailles, TAILLE_MS, ORDRES, ordres, ordresMs } from './fete-capteurs-suites.js';

/** phone : il faut un téléphone ; motion, mic : accès au capteur de mouvement ou au micro demandé pendant les règles. */
export const EPREUVES_CAPTEURS = [
  { id: 'bougies', icon: '🎂', name: 'Souffle les bougies', how: 'Souffle vraiment sur ton téléphone pour éteindre les bougies de 3 gâteaux. Si tu t’arrêtes trop longtemps, elles se rallument ! Si ton téléphone n’entend pas ton souffle, frotte le gâteau avec ton doigt.', phone: true, mic: true },
  { id: 'bille', icon: '🎱', name: 'La bille', how: 'Incline ton téléphone pour faire rouler ta bille jusqu’aux étoiles. Attention aux trous, il y en a de plus en plus !', phone: true, motion: true },
  { id: 'crepe', icon: '🥞', name: 'La crêpe', how: 'Fais sauter ta crêpe d’un petit coup vers le haut, puis garde le téléphone bien à plat pour la rattraper. Dès la 3e d’affilée, elle vaut 2 points.', phone: true, motion: true },
  { id: 'verre', icon: '🥤', name: 'Au ras du verre', how: 'Penche ton téléphone sur le côté pour verser, redresse-le pile sur le trait. 5 verres, et zéro point si ça déborde !', phone: true, motion: true },
  { id: 'maracas', icon: '🪇', name: 'Les maracas', how: 'Secoue ton téléphone pile sur chaque temps, mais surtout pas sur les silences 🤫. De plus en plus vite !', phone: true, motion: true },
  { id: 'degaine', icon: '🔫', name: 'Dégaine !', how: 'Garde le haut du téléphone vers le sol. Relève-le dès que tu lis « FEU ! », mais méfie-toi des mots qui lui ressemblent. 5 manches.', phone: true, motion: true },
  { id: 'statue', icon: '🗿', name: 'Danse ou statue', how: 'Danse avec ton téléphone en main pour remplir la barre avant la fin de la musique, sinon 0 point. Quand la musique s’arrête, plus un geste ! 6 manches.', phone: true, motion: true },
  { id: 'tournevis', icon: '🪛', name: 'Le tournevis', how: 'Tourne le poignet à gauche et à droite pour visser, puis arrête-toi dans le vert. Trop serrée, la vis casse !', phone: true, motion: true },
  { id: 'grattage', icon: '🎟️', name: 'Le ticket à gratter', how: 'Gratte le ticket avec ton doigt et devine l’image. Moins tu grattes, plus tu gagnes. 5 tickets.', phone: true },
  { id: 'doigts', icon: '🖐️', name: 'Doigts emmêlés', how: 'Pose un doigt sur chaque rond allumé et garde-les tous en même temps. Les ronds changent, tes doigts s’emmêlent !', phone: true },
  { id: 'pincer', icon: '🤏', name: 'Taille pile', how: 'Regarde bien la taille de la balle sur le grand écran, puis refais-la de mémoire en écartant deux doigts. 5 manches.', phone: true },
  { id: 'fantome', icon: '👻', name: 'Chasse aux fantômes', how: 'Penche ton téléphone à gauche ou à droite, relève ou baisse le haut : ta lumière va du même côté sur le grand écran. Les fantômes sont invisibles : cherche partout, puis garde-les dans ta lumière pour les attraper.', phone: true, motion: true },
  { id: 'ordres', icon: '🫡', name: 'Les ordres du téléphone', how: 'Secoue, penche, retourne, tape : obéis à chaque ordre avant la fin du temps. Et quand il dit de ne plus bouger, ne bouge plus !', phone: true, motion: true },
  { id: 'bebe', icon: '👶', name: 'Endors le bébé', how: 'Berce ton téléphone de gauche à droite, lentement et régulièrement. Trop vite ou trop fort, le bébé se réveille. Le premier endormi gagne.', phone: true, motion: true },
  { id: 'escargot', icon: '🐌', name: 'La course d’escargots', how: 'Le plus lent gagne ! Garde le doigt sur l’escargot et glisse-le vers le haut sans jamais t’arrêter. Si ton doigt s’arrête ou se lève, l’escargot s’endort et tu es éliminé.', phone: true },
];

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const now = () => performance.now();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const svg = (name, cls = '') => h('span.fc-art', { class: cls, html: DESSINS[name] });
const secs = (ms) => `${(ms / 1000).toFixed(2).replace('.', ',')} s`;

export function capteurs(k) {
  const { ctx, scene, pause, banner, fin, finScore, calm, slow, timerBar, left, loop, until, phones } = k;
  const seed = () => rnd(1, 2 ** 30), none = () => fin(() => null, () => '');
  /** Nombre entier envoyé par un téléphone, gardé dans des limites possibles. */
  const int = (v, max, min = 0) => (Number.isFinite(Number(v)) ? clamp(Math.round(Number(v)), min, max) : null);
  /** Affiche de départ, puis lance le jeu sur les téléphones. Renvoie la liste des joueurs, ou null. */
  const start = async (title, sub, m) => { scene.replaceChildren(banner(title), h('p.muted', { style: { fontSize: '22px' } }, sub)); return phones(m); };
  /** Une colonne par joueur : son objet (make), sa photo, son prénom, son score. */
  function columns(list, cls, make, val = '0') {
    const all = new Map(list.map((p) => { const it = make(p), b = h('b.val', { translate: 'no' }, val), el = h('div.fc-col', { style: { '--pc': p.color } }, it.el, h('div.who', avatar(p, sizeFor(list.length, [54, 44, 32])), b), h('b.who-name', { translate: 'no' }, p.name)); return [p, { ...it, col: el, b }]; }));
    return { el: deco('capt', { class: `${cls} ${list.length > 8 ? 'many' : ''}` }, [...all.values()].map((c) => c.col)), of: (p) => all.get(p), all };
  }
  const setVal = (c, v) => { if (c.b.textContent === String(v)) return; c.b.textContent = String(v); move(c.b, [{ transform: 'scale(1.5)' }, { transform: 'none' }], { duration: 220 }); };
  /** Attend la fin du jeu : durée ms, ou plus tôt si tout le monde a fini. */
  const play = async (list, ms, done = () => false) => { await until(() => left(list).every(done), ms + 900); k.live(null); if (ctx.alive) pause('Regarde l’écran'); return ctx.alive; };
  const absent = (p, list, txt) => (list.includes(p) ? txt : 'sans téléphone');

  // 🎂 Souffle les bougies
  async function bougies() {
    const MS = calm(35000, 1.4), list = await start('🎂 Prenez votre souffle !', 'Souffle sur le bas de ton téléphone, là où tu parles.', { game: 'bougies', ms: MS }); if (!ctx.alive || !list) return list ? [] : none();
    const got = new Map(), done = [], C = columns(list, 'anniv', () => { const cs = h('div.candles'); return { el: h('div.fc-cake', cs, svg('gateau')), cs, n: -1 }; }, `0/${BOUGIES}`);
    const paint = (p, v) => { const c = C.of(p); let n = 0, r = v; while (n < 2 && r >= GATEAUX[n]) r -= GATEAUX[n++]; if (n !== c.n) { c.n = n; c.cs.replaceChildren(...Array.from({ length: GATEAUX[n] }, () => h('i.candle', h('b')))); } [...c.cs.children].forEach((e, i) => e.classList.toggle('out', i >= GATEAUX[n] - r)); setVal(c, `${v}/${BOUGIES}`); };
    list.forEach((p) => paint(p, 0)); scene.replaceChildren(banner('🎂 Soufflez !'), h('p.fc-tip', '👆 Les bougies ne s’éteignent pas ? Frottez le gâteau sur votre téléphone !'), timerBar(MS), C.el);
    let first = 0;
    k.live((p, m) => { const v = int(m.v, BOUGIES); if (v == null || !list.includes(p) || done.includes(p)) return; got.set(p, v); paint(p, v); if (v < BOUGIES) return; done.push(p); first ||= now(); C.of(p).col.classList.add('won'); done.length === 1 ? sfx.win() : sfx.ok(); });
    if (!await play(list, MS, (p) => done.includes(p) || (first && now() - first > 9000))) return [];
    await ctx.wait(900); if (!ctx.alive) return [];
    return fin((p) => (done.includes(p) ? 1000 - done.indexOf(p) : got.get(p) || null), (p) => absent(p, list, done.includes(p) ? '🎂 toutes éteintes' : `${got.get(p) || 0} / ${BOUGIES}`));
  }

  // 🎱 La bille : toutes les billes roulent sur le même plateau, sans se toucher
  async function bille() {
    const MS = calm(42000, 1.2), sd = seed(), list = await start('🎱 À vos billes !', 'Incline ton téléphone. Chacun attrape ses propres étoiles.', { game: 'bille', seed: sd, ms: MS }); if (!ctx.alive || !list) return list ? [] : none();
    const { holes } = plateauBille(sd, slow()), score = new Map(), size = sizeFor(list.length, [44, 38, 30]);
    // le plateau est couché sur le grand écran : la largeur du téléphone devient la hauteur
    const at = (el, x, y) => { el.style.left = `${(y / BILLE.h) * 100}%`; el.style.top = `${100 - x}%`; return el; };
    const pits = holes.map((o) => at(h('i.pit'), o.x, o.y)), pawns = new Map(list.map((p) => [p, at(h('span.marble', avatar(p, size)), 50, 65)])), board = h('div.fc-table', pits, [...pawns.values()]), tally = h('div.fete-tally');
    const paint = () => tally.replaceChildren(...[...list].sort((a, b) => (score.get(b) || 0) - (score.get(a) || 0)).map((p) => h('span.one', avatar(p, list.length > 8 ? 30 : 40), h('b', { translate: 'no' }, `${score.get(p) || 0} ⭐`)))); paint();
    scene.replaceChildren(banner('🎱 La bille'), timerBar(MS), deco('billard', board), tally);
    const t0 = now(), stop = loop((t) => holes.forEach((o, i) => pits[i].classList.toggle('open', t - t0 >= o.at)));
    k.live((p, m) => {
      if (!pawns.has(p)) return; const el = pawns.get(p), v = int(m.v, 80); if (Number.isFinite(m.x) && Number.isFinite(m.y)) at(el, clamp(m.x, 0, 100), clamp(m.y, 0, 130)); el.classList.toggle('gone', !!m.o);
      if (v == null || v === (score.get(p) || 0)) return; score.set(p, v); paint(); const s = h('span.plus', '⭐'); el.append(s); ctx.timeout(() => s.remove(), 700); sfx.pop();
    });
    const ok = await play(list, MS); stop(); if (!ok) return []; await ctx.wait(700); if (!ctx.alive) return [];
    return finScore(score, (p, n) => absent(p, list, `${n} ⭐`));
  }

  // 🥞 La crêpe
  async function crepe() {
    const MS = calm(35000, 1.3), list = await start('🥞 À vos poêles !', 'Un petit coup vers le haut, puis bien à plat.', { game: 'crepe', ms: MS }); if (!ctx.alive || !list) return list ? [] : none();
    const score = new Map(), C = columns(list, 'cuisine', () => { const cake = svg('crepe', 'cake'); return { el: h('div.fc-pan2', svg('poele'), cake), cake }; });
    scene.replaceChildren(banner('🥞 Faites sauter !'), timerBar(MS), C.el);
    k.live((p, m) => {
      const c = C.of(p), v = int(m.v, 160); if (!c || v == null) return; score.set(p, v); setVal(c, v);
      if (m.u) move(c.cake, [{ transform: 'none' }, { transform: 'translateY(-260%) rotate(180deg)', easing: 'ease-in' }, { transform: 'rotate(360deg)' }], { duration: 950, easing: 'ease-out' });
      if (m.k === 1) sfx.pop(); if (m.k === 2) move(c.cake, [{ transform: 'none', opacity: 1 }, { transform: 'translate(-60%, 260%) rotate(-90deg)', opacity: 0 }, { opacity: 0 }], { duration: 1100 });
    });
    if (!await play(list, MS)) return []; await ctx.wait(700); if (!ctx.alive) return [];
    return finScore(score, (p, n) => absent(p, list, `${n} 🥞`));
  }

  // 🥤 Au ras du verre
  async function verre() {
    const MS = calm(50000, 1.3), sd = seed(), goals = niveaux(sd), list = await start('🥤 À la vôtre !', 'Penche le téléphone sur le côté pour verser, redresse-le pour arrêter.', { game: 'verre', seed: sd, ms: MS }); if (!ctx.alive || !list) return list ? [] : none();
    const score = new Map(), n = new Map(), C = columns(list, 'bar', () => { const water = h('i.water'), line = h('i.line', { style: { bottom: `${goals[0]}%` } }), no = h('small.no', { translate: 'no' }, `1/${VERRES}`); return { el: h('div.fc-glass', water, line, no), water, line, no }; });
    scene.replaceChildren(banner('🥤 Pile sur le trait !'), timerBar(MS), C.el);
    k.live((p, m) => {
      const c = C.of(p), v = int(m.v, VERRES * 100), i = int(m.n, VERRES), l = int(m.l, 100); if (!c || v == null || i == null) return; score.set(p, v); setVal(c, v);
      if (i !== (n.get(p) || 0)) { n.set(p, i); v ? sfx.pop() : sfx.bad(); c.water.style.height = `${l}%`; c.until = now() + 900; return; }
      if (now() < (c.until || 0)) return; const g = Math.min(i, VERRES - 1); c.line.style.bottom = `${goals[g]}%`; c.no.textContent = `${g + 1}/${VERRES}`; if (l != null) c.water.style.height = `${l}%`;
    });
    if (!await play(list, MS, (p) => n.get(p) >= VERRES)) return []; await ctx.wait(1200); if (!ctx.alive) return [];
    return finScore(score, (p, v) => absent(p, list, `${v} / ${VERRES * 100}`));
  }

  // 🪇 Les maracas
  async function maracas() {
    const sd = seed(), seq = temps(sd, slow()), MS = tempsMs(seq), list = await start('🪇 À vos maracas !', 'Une secousse sur chaque 🪇, rien sur 🤫.', { game: 'maracas', seed: sd }); if (!ctx.alive || !list) return list ? [] : none();
    const score = new Map(), C = columns(list, 'plage', () => { const a = svg('maraca', 'shake'); return { el: h('div.fc-mar', a), a }; });
    scene.replaceChildren(banner('🪇 En rythme !'), timerBar(MS), C.el);
    k.live((p, m) => { const c = C.of(p), v = int(m.v, seq.length * 2, -seq.length * 2); if (!c || v == null) return; const old = score.get(p) || 0; score.set(p, v); setVal(c, v); if (v !== old) move(c.a, v > old ? [{ transform: 'rotate(-24deg)' }, { transform: 'rotate(24deg)' }, { transform: 'none' }] : [{ filter: 'grayscale(1)' }, { filter: 'none' }], { duration: v > old ? 200 : 700 }); });
    if (!await play(list, MS)) return []; await ctx.wait(700); if (!ctx.alive) return [];
    return finScore(score, (p, n) => absent(p, list, `${n} 🪇`));
  }

  // 🔫 Dégaine ! : chaque téléphone mesure son temps à partir du même signal
  async function degaine() {
    const sd = seed(), seq = duels(sd, slow()), list = await start('🤠 À vos ceinturons !', 'Le haut du téléphone vers le sol, comme dans un étui.', { game: 'degaine', seed: sd }); if (!ctx.alive || !list) return list ? [] : none();
    const score = new Map(), best = new Map(), t0 = now(), C = columns(list, 'saloon', (p) => ({ el: h('div.fc-cow', svg('cowboy'), avatar(p, sizeFor(list.length, [60, 60, 32])), svg('chapeau', 'hat')) }));
    const title = h('div.big-msg.fc-word', '🤠'), head = h('p.faint', ''), msg = h('p.fc-msg', '');
    scene.replaceChildren(head, title, C.el, msg);
    let r = 0, res = new Map();
    k.live((p, m) => {
      if (!list.includes(p) || m.n !== r || res.has(p)) return; const t = Number(m.t), c = C.of(p);
      if (m.o) { res.set(p, null); if (m.o === 1) { p.st.outs++; sfx.bad(); } c.col.classList.add('off'); c.b.textContent = m.o === 1 ? '💨' : '💤'; return; }
      if (!Number.isFinite(t) || t < 40 || t > 9000) return; res.set(p, t); c.col.classList.add('fire'); c.b.textContent = secs(t); sfx.boom();
    });
    for (r = 0; r < seq.length; r++) {
      const R = seq[r]; res = new Map(); head.textContent = `🤠 Manche ${r + 1} sur ${seq.length}`; title.textContent = '⬇️ Téléphones vers le sol'; title.classList.remove('hot', 'fire'); msg.replaceChildren();
      C.all.forEach((c, p) => { c.col.classList.remove('off', 'fire', 'won'); c.b.textContent = String(score.get(p) || 0); });
      await ctx.wait(Math.max(0, t0 + R.lock - now())); if (!ctx.alive) return []; title.textContent = '🤫 …'; title.classList.add('hot');
      for (const w of R.words) { await ctx.wait(Math.max(0, t0 + w.at - now())); if (!ctx.alive) return []; title.textContent = w.t; title.classList.toggle('fire', w.t === FEU); move(title, [{ transform: 'scale(1.5)' }, { transform: 'none' }], { duration: 160 }); sfx.go(); } // même son pour tous les mots : il faut lire
      await ctx.wait(Math.max(0, t0 + R.end + 350 - now())); if (!ctx.alive) return [];
      const got = [...res].filter(([, t]) => t != null).sort((a, b) => a[1] - b[1]), top = got[0]?.[1], pts = (t) => { const i = got.filter((x) => x[1] < t).length; return slow() ? 2 : Math.max(1, 3 - i); };
      got.forEach(([p, t]) => { score.set(p, (score.get(p) || 0) + pts(t)); best.set(p, Math.min(best.get(p) ?? 1e9, t)); if (t === top) C.of(p).col.classList.add('won'); });
      title.classList.remove('hot', 'fire'); title.textContent = got.length ? say('{0} dégaine en premier !', got.filter(([, t]) => t === top).map(([p]) => p.name).join(' & ')) : 'Personne n’a tiré !'; got.length ? sfx.ok() : sfx.bad();
      msg.replaceChildren(chips(got.slice(0, 6).map(([p, t]) => chip(p, `+${pts(t)}`)))); await ctx.wait(Math.max(0, t0 + R.end + 2300 - now())); if (!ctx.alive) return [];
    }
    k.live(null); pause('Regarde l’écran');
    return finScore(score, (p, n) => absent(p, list, best.has(p) ? `${n} pts · ⚡ ${secs(best.get(p))}` : `${n} pt`));
  }

  // 🗿 Danse ou statue
  async function statue() {
    const airs = pickFresh(null, { shuffle: (a) => [...a].sort(() => Math.random() - 0.5) }, 'fete:chaises', AIRS, 6), song = (i) => tuneSound(airs[i % airs.length], 13).catch(() => null);
    ctx.onCleanup(stopSound); let next = song(0); await next; if (!ctx.alive) return [];
    const sd = seed(), seq = danses(sd, slow()), list = await start('💃 Tout le monde debout !', 'Téléphone bien en main : danse avec la musique, fige-toi au silence.', { game: 'statue', seed: sd }); if (!ctx.alive || !list) return list ? [] : none();
    const score = new Map(), t0 = now(), C = columns(list, 'disco', () => { const s = h('span.star', '💃'); return { el: h('div.fc-star', s, h('b.warn', 'Plus fort !')), s, l: 0 }; });
    const title = h('div.big-msg', '💃 Prêts ?'), head = h('p.faint', ''); scene.replaceChildren(head, title, C.el); let freeze = false, dancer = '💃';
    const lazy = (c, on) => { c.weak = on; c.col.classList.toggle('lazy', on); c.s.textContent = on ? '😴' : freeze ? (c.bad ? '😱' : '🗿') : dancer; };
    const stop = loop((t) => C.all.forEach((c) => { const a = freeze ? 0 : Math.min(1, c.l / 5); c.s.style.transform = `translateY(${-Math.abs(Math.sin(t / 130)) * a * 34}%) rotate(${Math.sin(t / 170) * a * 22}deg)`; }));
    k.live((p, m) => { const c = C.of(p), v = int(m.v, seq.length * 3); if (!c || v == null) return; score.set(p, v); setVal(c, v); c.l = int(m.l, 9) || 0; if (!!m.w !== !!c.weak) lazy(c, !!m.w); if (freeze && m.b && !c.bad) { c.bad = true; c.s.textContent = '😱'; c.col.classList.add('off'); sfx.bad(); } });
    for (let i = 0; i < seq.length; i++) {
      const s = seq[i]; await ctx.wait(Math.max(0, t0 + s.at - now())); if (!ctx.alive) return [];
      freeze = false; dancer = i % 2 ? '🕺' : '💃'; C.all.forEach((c) => { c.bad = false; c.col.classList.remove('off'); lazy(c, false); }); C.el.classList.remove('stop'); head.textContent = `🗿 Manche ${i + 1} sur ${seq.length}`; title.textContent = '🎶 DANSEZ !'; playSound(next); next = song(i + 1);
      await ctx.wait(Math.max(0, t0 + s.stop - now())); if (!ctx.alive) return [];
      stopSound(); freeze = true; C.all.forEach((c) => lazy(c, !!c.weak)); C.el.classList.add('stop'); title.textContent = '🗿 STATUES !'; sfx.go();
      await ctx.wait(Math.max(0, t0 + s.end - now())); if (!ctx.alive) return [];
    }
    await ctx.wait(800); stop(); k.live(null); if (!ctx.alive) return []; pause('Regarde l’écran');
    return finScore(score, (p, n) => absent(p, list, `${n} / ${seq.length * 3}`));
  }

  // 🪛 Le tournevis
  async function tournevis() {
    const MS = calm(35000, 1.3), list = await start('🪛 À vos tournevis !', 'Un coup de poignet à gauche, à droite… et stop dans le vert.', { game: 'tournevis', ms: MS }); if (!ctx.alive || !list) return list ? [] : none();
    const score = new Map(), C = columns(list, 'atelier', () => { const s = svg('visCote', 'screw'); return { el: h('div.fc-wood', s, h('i.plank')), s }; });
    scene.replaceChildren(banner('🪛 Vissez !'), timerBar(MS), C.el);
    k.live((p, m) => { const c = C.of(p), v = int(m.v, 40), f = int(m.f, 125); if (!c || v == null) return; score.set(p, v); setVal(c, v); if (f != null) c.s.style.transform = `translateY(${Math.min(1, f / 100) * 62}%)`; if (m.k === 2) { move(c.s, [{ transform: 'rotate(40deg)', opacity: 1 }, { transform: 'translate(80%, -60%) rotate(160deg)', opacity: 0 }], { duration: 600 }); sfx.bad(); } if (m.k === 1) sfx.pop(); });
    if (!await play(list, MS)) return []; await ctx.wait(700); if (!ctx.alive) return [];
    return finScore(score, (p, n) => absent(p, list, `${n} 🔩`));
  }

  // 🎟️ Le ticket à gratter
  async function grattage() {
    const MS = calm(50000, 1.4), list = await start('🎟️ À vos tickets !', 'Gratte le moins possible, puis touche la bonne image.', { game: 'grattage', seed: seed(), ms: MS }); if (!ctx.alive || !list) return list ? [] : none();
    const score = new Map(), n = new Map(), C = columns(list, 'kiosque', () => { const g = h('i.part'), no = h('small.no', { translate: 'no' }, `1/${TICKETS}`); return { el: h('div.fc-tick', h('span.q', '?'), g, no), g, no }; });
    scene.replaceChildren(banner('🎟️ Grattez !'), timerBar(MS), C.el);
    k.live((p, m) => { const c = C.of(p), v = int(m.v, TICKETS * 100), i = int(m.n, TICKETS), g = int(m.g, 100); if (!c || v == null || i == null) return; if (i !== (n.get(p) || 0)) { n.set(p, i); v > (score.get(p) || 0) ? sfx.pop() : sfx.bad(); } score.set(p, v); setVal(c, v); c.g.style.height = `${g || 0}%`; c.no.textContent = i >= TICKETS ? '✓' : `${i + 1}/${TICKETS}`; });
    if (!await play(list, MS, (p) => n.get(p) >= TICKETS)) return []; await ctx.wait(900); if (!ctx.alive) return [];
    return finScore(score, (p, v) => absent(p, list, `${v} / ${TICKETS * 100}`));
  }

  // 🖐️ Doigts emmêlés
  async function doigts() {
    const MS = calm(40000, 1.3), list = await start('🖐️ Échauffez vos doigts !', 'Tous les ronds allumés, touchés en même temps.', { game: 'doigts', seed: seed(), ms: MS }); if (!ctx.alive || !list) return list ? [] : none();
    const score = new Map(), C = columns(list, 'tapis', () => { const hand = svg('main', 'hand'), f = h('span.tips', [0, 1, 2, 3].map(() => h('i'))); return { el: h('div.fc-hand', hand, f), hand, f }; });
    scene.replaceChildren(banner('🖐️ Doigts emmêlés'), timerBar(MS), C.el);
    k.live((p, m) => { const c = C.of(p), v = int(m.v, 59), f = int(m.f, 4); if (!c || v == null) return; const up = v > (score.get(p) || 0); score.set(p, v); setVal(c, v); [...c.f.children].forEach((e, i) => e.classList.toggle('on', i < (f || 0))); if (up) { sfx.pop(); move(c.hand, [{ transform: 'rotate(-14deg) scale(1.1)' }, { transform: 'rotate(10deg)' }, { transform: 'none' }], { duration: 300 }); } });
    if (!await play(list, MS)) return []; await ctx.wait(700); if (!ctx.alive) return [];
    return finScore(score, (p, n) => absent(p, list, `${n} 🖐️`));
  }

  // 🤏 Taille pile
  async function pincer() {
    const sd = seed(), seq = tailles(sd), T = TAILLE_MS(slow()), L = T.show + T.play + T.end, list = await start('🤏 Ouvrez l’œil !', 'Retiens la taille de la balle dans son cadre, puis refais-la sur ton téléphone.', { game: 'pincer', seed: sd }); if (!ctx.alive || !list) return list ? [] : none();
    const score = new Map(), t0 = now(); let r = 0, val = new Map();
    k.live((p, m) => { const s = Number(m.s); if (list.includes(p) && m.n === r && Number.isFinite(s)) val.set(p, clamp(s, 5, 100)); });
    for (r = 0; r < seq.length; r++) {
      val = new Map(); const goal = seq[r], ball = h('div.fc-ball', { html: balle(r), style: { '--s': goal } }), frame = h('div.fc-frame.look', ball), title = h('div.big-msg', '👀 Retenez cette taille !'), head = h('p.faint', `🤏 Manche ${r + 1} sur ${seq.length}`), field = deco('mesure', frame);
      scene.replaceChildren(head, title, field); sfx.pop();
      await ctx.wait(Math.max(0, t0 + r * L + T.show - now())); if (!ctx.alive) return [];
      frame.classList.add('hide'); title.textContent = '🤏 À vous, de mémoire !'; k.cue(REGARDE); field.after(timerBar(T.play)); sfx.go();
      await ctx.wait(Math.max(0, t0 + r * L + T.show + T.play + 250 - now())); if (!ctx.alive) return [];
      const gap = (p) => Math.abs(val.get(p) - goal), pts = (p) => Math.max(0, Math.round(100 - gap(p) * (p.help ? 3 : 4))), order = [...val.keys()].sort((a, b) => gap(a) - gap(b));
      order.forEach((p) => score.set(p, (score.get(p) || 0) + Math.min(100, pts(p))));
      k.cue(null); frame.classList.remove('hide'); title.textContent = !order.length ? 'Personne n’a répondu !' : say('{0} a le meilleur coup d’œil !', order[0].name); order.length ? sfx.ok() : sfx.bad();
      scene.lastChild.remove(); field.replaceChildren(frame, h('div.fc-sizes', order.slice(0, 8).map((p) => h('span.one', h('div.fc-frame', h('div.fc-ball', { html: balle(r), style: { '--s': val.get(p) } }), h('i.want', { style: { '--s': goal } })), avatar(p, list.length > 6 ? 32 : 42), h('b', { translate: 'no' }, `+${Math.min(100, pts(p))}`)))));
      await ctx.wait(Math.max(0, t0 + (r + 1) * L - now())); if (!ctx.alive) return [];
    }
    k.live(null); pause('Regarde l’écran');
    return finScore(score, (p, v) => absent(p, list, `${v} / ${seq.length * 100}`));
  }

  // 👻 Chasse aux fantômes : tout se passe sur le grand écran, les téléphones n'envoient que la direction de leur lampe
  async function fantome() {
    const MS = calm(45000, 1.2), list = await start('🔦 Éteignez la lumière !', 'Penche ton téléphone : ta lumière va du même côté sur le grand écran.', { game: 'fantome', ms: MS }); if (!ctx.alive || !list) return list ? [] : none();
    const W = 1000, H = 440, R = slow() ? 105 : 84, HOLD = 900, score = new Map(), tally = h('div.fete-tally'), size = sizeFor(list.length, [40, 34, 28]);
    const paint = () => tally.replaceChildren(...[...list].sort((a, b) => (score.get(b) || 0) - (score.get(a) || 0)).map((p) => h('span.one', avatar(p, list.length > 8 ? 30 : 40), h('b', { translate: 'no' }, `${score.get(p) || 0} 👻`)))); paint();
    const put = (el, x, y) => { el.style.left = `${(x / W) * 100}%`; el.style.top = `${(y / H) * 100}%`; };
    const beams = new Map(list.map((p, i) => { const el = h('div.torche', { style: { '--pc': p.color, width: `${(R * 2 * (p.help ? 1.3 : 1) / W) * 100}%` } }, avatar(p, size)); return [p, { el, x: W / 2, y: H / 2, tx: ((i + 0.5) / list.length) * W, ty: H / 2, r: R * (p.help ? 1.3 : 1), px: 0, py: 0, awake: 0 }]; }));
    const ghosts = Array.from({ length: Math.min(6, 2 + Math.floor(list.length / 3)) }, () => ({ el: h('div.ghost', { html: DESSINS.fantome }) }));
    const spawn = (g, t) => { g.x = rnd(70, W - 70); g.y = rnd(70, H - 70); g.a = Math.random() * 6.28; g.gold = Math.random() < 0.16; g.hit = new Map(); g.from = t + rnd(300, 1200); g.v = (g.gold ? 130 : 78) / (slow() ? 1.6 : 1); g.el.classList.toggle('gold', g.gold); };
    const room = deco('manoir', ghosts.map((g) => g.el), [...beams.values()].map((b) => b.el)); scene.replaceChildren(banner('👻 Penchez le téléphone pour les trouver !'), timerBar(MS), room, tally);
    const t0 = now(); let old = t0, over = false; ghosts.forEach((g) => spawn(g, t0));
    const stop = loop((t) => {
      const dt = Math.min(0.1, (t - old) / 1000); old = t; beams.forEach((b) => { const q = Math.min(1, dt * 9); b.x += (b.tx - b.x) * q; b.y += (b.ty - b.y) * q; put(b.el, b.x, b.y);
        // une lampe posée quelque part s'endort : il faut chercher les fantômes, pas les attendre
        if (Math.hypot(b.x - b.px, b.y - b.py) > 26) { b.px = b.x; b.py = b.y; b.awake = t + 1700; } b.el.classList.toggle('asleep', t > b.awake); });
      for (const g of ghosts) {
        g.a += (Math.random() - 0.5) * dt * 5; g.x += Math.cos(g.a) * g.v * dt; g.y += Math.sin(g.a) * g.v * dt; if (g.x < 50 || g.x > W - 50 || g.y < 55 || g.y > H - 55) { g.x = clamp(g.x, 50, W - 50); g.y = clamp(g.y, 55, H - 55); g.a = Math.random() * 6.28; }
        put(g.el, g.x, g.y); let light = 0, who = null; if (t < g.from || over) { g.el.style.opacity = 0; continue; }
        beams.forEach((b, p) => { if (t > b.awake) { g.hit.delete(p); return; } const d = Math.hypot(b.x - g.x, b.y - g.y) / b.r; light = Math.max(light, 1.35 - d); const n = d < 0.92 ? (g.hit.get(p) || 0) + dt * 1000 : Math.max(0, (g.hit.get(p) || 0) - dt * 700); g.hit.set(p, n); if (n >= HOLD && (!who || n > g.hit.get(who))) who = p; });
        g.el.style.opacity = clamp(light, 0, 1).toFixed(2); g.el.style.setProperty('--k', Math.min(1, Math.max(0, ...g.hit.values()) / HOLD).toFixed(2));
        if (who) { const n = g.gold ? 3 : 1, pop = h('span.caught', avatar(who, 44), h('b', { translate: 'no' }, `+${n}`)); put(pop, g.x, g.y); room.append(pop); ctx.timeout(() => pop.remove(), 900); score.set(who, (score.get(who) || 0) + n); paint(); sfx.pop(); k.note(who, n > 1 ? '👑 Fantôme en or ! +3' : '👻 Attrapé ! +1', 40); spawn(g, t); }
      }
    });
    k.live((p, m) => { const b = beams.get(p), x = Number(m.x), y = Number(m.y); if (!b || !Number.isFinite(x) || !Number.isFinite(y)) return; b.tx = (0.5 + clamp(x, -1, 1) * 0.5) * W; b.ty = (0.5 + clamp(y, -1, 1) * 0.5) * H; });
    await ctx.wait(MS); over = true; k.live(null); if (!ctx.alive) return []; room.classList.add('day'); pause('Regarde l’écran'); sfx.go(); await ctx.wait(1200); stop(); if (!ctx.alive) return [];
    return finScore(score, (p, n) => absent(p, list, `${n} 👻`));
  }

  // 🫡 Les ordres du téléphone : l'ordre en grand, pour ceux qui ont l'écran à l'envers
  async function lesOrdres() {
    const sd = seed(), seq = ordres(sd, slow()), MS = ordresMs(seq), list = await start('🫡 Garde à vous !', 'Tiens bien ton téléphone et obéis avant la fin du temps.', { game: 'ordres', seed: sd }); if (!ctx.alive || !list) return list ? [] : none();
    const score = new Map(), pic = h('span.pic', '🫡'), txt = h('div.big-msg', 'Prêts ?'), bar = h('i'), head = h('p.faint', { translate: 'no' }, ''), size = sizeFor(list.length, [60, 50, 38]);
    const crew = new Map(list.map((p) => { const b = h('b.val', { translate: 'no' }, '0'); return [p, { b, el: h('span.one', avatar(p, size), b) }]; }));
    scene.replaceChildren(head, deco('caserne', h('div.order', pic, txt, h('div.fc-meter', bar)), h('div.crew', [...crew.values()].map((c) => c.el))));
    const t0 = now(); let cur = -1;
    const stop = loop((t) => {
      const e = t - t0, i = seq.findIndex((x) => e >= x.at && e < x.at + x.up); bar.style.width = i < 0 ? '0' : `${(1 - (e - seq[i].at) / seq[i].up) * 100}%`; if (i === cur) return; cur = i; if (i < 0) return;
      const O = ORDRES[seq[i].o]; pic.textContent = O.e; txt.textContent = O.t; head.textContent = `${i + 1} / ${seq.length}`; sfx.count(); move(pic, [{ transform: 'scale(.5)' }, { transform: 'scale(1.15)' }, { transform: 'none' }], { duration: 220 }); crew.forEach((c) => c.el.classList.remove('ok', 'ko'));
    });
    k.live((p, m) => { const c = crew.get(p), v = int(m.v, seq.length); if (!c || v == null) return; score.set(p, v); setVal(c, v); if (m.k) { c.el.classList.toggle('ok', m.k === 1); c.el.classList.toggle('ko', m.k === 2); } });
    const ok = await play(list, MS); stop(); if (!ok) return []; await ctx.wait(600); if (!ctx.alive) return [];
    return finScore(score, (p, n) => absent(p, list, `${n} / ${seq.length}`));
  }

  // 👶 Endors le bébé
  async function bebe() {
    const MS = calm(40000, 1.3), list = await start('👶 Chut… doucement', 'Balance le téléphone de gauche à droite, lentement.', { game: 'bebe', ms: MS }); if (!ctx.alive || !list) return list ? [] : none();
    const got = new Map(), done = [], C = columns(list, 'chambre', () => { const c = svg('berceau', 'crib'), f = h('i'); return { el: h('div.fc-bed', c, h('div.fc-meter', f)), c, f }; }, '0 %'); let first = 0;
    scene.replaceChildren(banner('👶 Bercez les bébés !'), timerBar(MS), C.el);
    k.live((p, m) => {
      const c = C.of(p), v = int(m.v, 100); if (!c || v == null || done.includes(p)) return; got.set(p, v); c.b.textContent = `${v} %`; c.f.style.width = `${v}%`;
      if (m.c) { c.col.classList.add('cry'); sfx.bad(); clearTimeout(c.t); c.t = ctx.timeout(() => c.col.classList.remove('cry'), 1300); }
      if (v >= 100) { done.push(p); first ||= now(); c.col.classList.remove('cry'); c.col.classList.add('won'); c.b.textContent = '😴'; done.length === 1 ? sfx.win() : sfx.ok(); }
    });
    if (!await play(list, MS, (p) => done.includes(p) || (first && now() - first > 8000))) return []; await ctx.wait(900); if (!ctx.alive) return [];
    return fin((p) => (done.includes(p) ? 1000 - done.indexOf(p) : got.get(p) || null), (p) => absent(p, list, done.includes(p) ? '😴 endormi' : `${got.get(p) || 0} %`));
  }

  // 🐌 La course d'escargots : à l'arrivée du temps, le moins avancé de ceux qui rampent encore gagne
  async function escargot() {
    const MS = calm(33000, 1), list = await start('🐌 À vos marques… lentement !', 'Regarde ton téléphone et pose le doigt sur l’escargot.', { game: 'escargot', ms: MS }); if (!ctx.alive || !list) return list ? [] : none();
    const pos = new Map(list.map((p) => [p, 0])), out = new Map(), t0 = now(), n = list.length, LH = clamp(Math.round(420 / (n > 8 ? Math.ceil(n / 2) : n)), 48, 82);
    const row = new Map(list.map((p) => { const s = h('span.snail', svg('escargot'), avatar(p, Math.round(LH * 0.5)), h('i.crown', '👑')); return [p, { s, el: h('div.path', s) }]; })), msg = h('p.fc-msg', '👑 Le moins avancé est en tête. Doigt arrêté ou levé : éliminé !');
    scene.replaceChildren(banner('🐌 Le plus lent gagne, mais sans jamais s’arrêter !'), timerBar(MS), deco('jardin', h('div.paths', { class: n > 8 ? 'two' : '', style: { '--lh': `${LH}px` } }, [...row.values()].map((r) => r.el))), msg);
    // couronne : le moins avancé de ceux qui rampent encore, pour que le but se voie
    const lead = () => { const on = list.filter((p) => !out.has(p) && pos.get(p) > 0), min = Math.min(...on.map((p) => pos.get(p))); row.forEach((r, p) => r.s.classList.toggle('lead', on.includes(p) && pos.get(p) === min)); };
    k.live((p, m) => {
      const r = row.get(p), x = Number(m.x); if (!r || out.has(p) || !Number.isFinite(x)) return; pos.set(p, clamp(x, pos.get(p), 100)); r.s.style.setProperty('--x', (pos.get(p) / 100).toFixed(3)); r.s.classList.toggle('worry', !!m.w);
      if (m.o) { out.set(p, now() - t0); p.st.outs++; r.el.classList.add('off'); r.s.append(h('i.zz', '💤')); msg.replaceChildren(...mix('Sorti de la course : {0}', faces([p], 34, true))); sfx.bad(); }
      lead();
    });
    if (!await play(list, MS, (p) => out.has(p))) return []; await ctx.wait(1000); if (!ctx.alive) return [];
    const moved = (p) => pos.get(p) > 0;
    return fin((p) => (!list.includes(p) ? null : out.has(p) ? (moved(p) ? Math.round(out.get(p) / 100) : null) : moved(p) ? 10000 - Math.round(pos.get(p) * 10) : null), (p) => absent(p, list, `${out.has(p) ? '💤' : '🐌'} ${pos.has(p) ? pos.get(p).toFixed(1).replace('.', ',') : 0} %`));
  }

  return { bougies, bille, crepe, verre, maracas, degaine, statue, tournevis, grattage, doigts, pincer, fantome, ordres: lesOrdres, bebe, escargot };
}
