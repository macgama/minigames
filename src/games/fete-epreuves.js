/**
 * Mode Fête : épreuves d'action, au téléphone et duels (la suite de celles de mode-fete.js).
 * epreuves(k) reçoit les outils de la soirée (écran, joueurs, questions, classement) et renvoie { id: fonction }.
 *   k.tap(fn)            écoute les gros boutons, fn(joueur, age) ; now() - age : heure du toucher ; null pour arrêter
 *   k.live(fn)           écoute les mini-jeux des téléphones (fete-manette.js) : fn(joueur, message)
 *   k.note(p, txt, buzz) change le texte du téléphone d'un joueur, sans toucher à son bouton
 *   k.ask({ only })      question posée seulement à certains joueurs ; k.except(liste, texte) : ce que lisent les autres
 * Équité : tout le monde a la même corde, le même cube, les mêmes taupes ; le hasard ne favorise personne.
 */
import { cueOf } from './fete-regard.js';
import { LATE } from '../core/tap-clock.js';
import { h } from '../core/dom.js';
import { sfx, vibrate } from '../core/sfx.js';
import { AIRS } from '../data/airs.js';
import { pickFresh } from '../core/fresh.js';
import { ROUGE, BLEU, VERT, JAUNE, SUR_JAUNE } from '../data/encres.js';
import { tuneSound, playSound, stopSound } from '../core/synth.js';
import { TEAMS, avatar, chip, chips, faces, mix, names, say } from './fete-ui.js';
import { moles, TAUPE, TAUPE_MS } from './fete-taupes.js';
import { arrows, arrowsMs, ARROW } from './fete-fleches.js';
import { borne } from './fete-decors-quiz.js';
import { deforme, EFFETS } from './fete-deforme.js';
import { PERSOS } from '../data/personnages.js';
import { ballroom, CHAIR, lava, bottleScene, eggScene } from './fete-decors.js';

/** phone : se joue avec l'écran ou les capteurs du téléphone ; motion : demande l'accès au capteur de mouvement. */
export const EPREUVES_ACTION = [
  { id: 'soleil', icon: '☀️', name: '1, 2, 3 soleil', how: 'Tape pour avancer. Dès que la poupée se retourne, ne bouge plus, sinon retour au départ !' },
  { id: 'saute', icon: '🪢', name: 'Saute !', how: 'La corde tourne de plus en plus vite. Tape pour sauter juste avant qu’elle passe sous tes pieds. Le dernier debout gagne.' },
  { id: 'corde', icon: '💪', name: 'Tir à la corde', how: 'Deux équipes : tapez le plus vite possible pour tirer la corde de votre côté. 2 manches gagnantes.', min: 2 },
  { id: 'tour', icon: '🏗️', name: 'La tour', how: 'Tape pour lâcher ton bloc bien au-dessus de la tour : ce qui dépasse tombe. La tour la plus haute gagne.' },
  { id: 'chaises', icon: '🪑', name: 'Chaises musicales', how: 'Quand la musique s’arrête, tape vite pour t’asseoir ! Le plus lent est éliminé. Taper pendant la musique te fait perdre du temps.', min: 2 },
  { id: 'sol', icon: '🕳️', name: 'Le sol s’effondre', how: 'Choisis une des 4 cases : l’une d’elles va tomber, puis deux. Le dernier survivant gagne.', min: 2 },
  { id: 'bouteille', icon: '🍾', name: 'Secoue la bouteille', how: 'Secoue ton téléphone ! Le premier bouchon qui saute gagne. Tiens-le bien.', motion: true },
  { id: 'oeuf', icon: '🥚', name: 'L’œuf sur la cuillère', how: 'Garde ton téléphone bien à plat en suivant les consignes du grand écran. Trop penché ou secoué, l’œuf se casse !', phone: true, motion: true },
  { id: 'taupe', icon: '🔨', name: 'Tape-taupe', how: 'Sur ton téléphone, tape les 🐹 (+1) et les 👑 (+3), mais pas les 💣 (−2) !', phone: true },
  { id: 'chifoumi', icon: '✌️', name: 'Pierre-feuille-ciseaux géant', how: 'Tous contre le grand écran ! Si tu perds, tu sors. Égalité, tu restes. Le dernier en jeu gagne.', min: 2 },
  { id: 'gobelet', icon: '🥤', name: 'Suis le gobelet', how: 'La balle est cachée sous un des 4 gobelets, mélangés à toute vitesse. Où est-elle ? 4 manches.' },
  { id: 'duel', icon: '🤠', name: 'Le duel', how: 'Deux joueurs face à face : le premier qui tape au signal gagne 2 points, trop tôt il perd. Les autres parient sur le vainqueur pour 1 point.', min: 2 },
  { id: 'tarte', icon: '🥧', name: 'Lancer de tarte', how: 'Glisse le doigt pour lancer ta tarte vers le clown du grand écran, qui bouge ! En plein nez : 3 points, au bord : 1 point.', phone: true },
  { id: 'fleches', icon: '🔀', name: 'Flèches folles', how: 'Glisse le doigt dans le sens de la flèche, mais dans le sens inverse si elle est rouge. De plus en plus vite !', phone: true },
  { id: 'foule', icon: '👑', name: 'Où es-tu ?', how: 'Cherche-toi dans la foule : des clones te ressemblent, mais le vrai toi porte la couronne 👑. Touche vite son coin ! 3 manches.' },
  { id: 'deforme', icon: '🌀', name: 'Qui se cache là ?', how: 'Un joueur apparaît tout déformé, puis de plus en plus net. Reconnais-le le premier ! Une seule réponse par manche.', min: 3 },
  { id: 'peche', icon: '🎣', name: 'La pêche', how: 'Tape dès que le bouchon plonge complètement sous l’eau. S’il ne fait que trembler, c’est un piège : trop tôt, le poisson s’enfuit ! 5 manches.' },
];

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const now = () => performance.now();

const CASES = [{ t: 'Rouge', s: '▲', c: ROUGE }, { t: 'Bleu', s: '◆', c: BLEU }, { t: 'Jaune', s: '●', c: JAUNE, f: SUR_JAUNE }, { t: 'Vert', s: '■', c: VERT }];
const MAINS = [{ t: 'Pierre', s: '✊', c: ROUGE }, { t: 'Feuille', s: '✋', c: BLEU }, { t: 'Ciseaux', s: '✌️', c: VERT }];
const GOBELETS = CASES.map((c, i) => ({ ...c, t: `Gobelet ${i + 1}`, s: String(i + 1) }));
const COINS = CASES.map((c, i) => ({ ...c, t: ['Haut gauche', 'Haut droite', 'Bas gauche', 'Bas droite'][i] }));
const POISSONS = ['🐟', '🐠', '🐡', '🦑', '🦐', '🦀', '🐙', '🥾'];
const CONSIGNES = ['✋ Change de main !', '👋 Fais coucou avec l’autre main !', '🎶 Fredonne une chanson !', '👃 Touche ton nez !', '🙈 Ferme les yeux 3 secondes !', '🤝 Serre la main de quelqu’un !', '😛 Tire la langue à ton voisin !'];
const CONSIGNES_DEBOUT = ['🧍 Lève-toi !', '🔄 Fais un tour sur toi-même !', '🦩 Tiens-toi sur un pied !', '👣 Fais trois pas !', '🙆 Lève le téléphone au-dessus de ta tête !', '👇 Touche le sol avec l’autre main !', '🦵 Accroupis-toi, puis relève-toi !', '💃 Danse sur place !'];

/** Poupée de « 1, 2, 3 soleil » : de dos, puis de face. */
export const POUPEE = (front) => `<svg viewBox="0 0 120 190" aria-hidden="true"><path d="M38 96 L82 96 L104 170 L16 170Z" fill="#ff8a00"/><path d="M40 92h40l6 26H34z" fill="#ffe600"/><path d="M44 168v18M76 168v18" stroke="#ffd9b8" stroke-width="11" stroke-linecap="round"/><path d="M36 102 L18 134M84 102 L102 134" stroke="#ffe600" stroke-width="11" stroke-linecap="round"/><circle cx="18" cy="52" r="15" fill="#2a1a14"/><circle cx="102" cy="52" r="15" fill="#2a1a14"/><circle cx="60" cy="52" r="40" fill="${front ? '#ffd9b8' : '#2a1a14'}"/>${front
  ? '<path d="M20 50a40 40 0 0 1 80 0c-14-4-22-10-28-18-10 10-30 16-52 18z" fill="#2a1a14"/><circle cx="45" cy="60" r="8" fill="#fff"/><circle cx="75" cy="60" r="8" fill="#fff"/><circle cx="45" cy="60" r="4.5" fill="#e8112d"/><circle cx="75" cy="60" r="4.5" fill="#e8112d"/><path d="M52 78h16" stroke="#8a2d1c" stroke-width="4" stroke-linecap="round"/>'
  : '<path d="M60 14v76M42 20c-4 24-4 46 0 66M78 20c4 24 4 46 0 66" stroke="#4a3026" stroke-width="3" fill="none"/>'}</svg>`;
export const GOBELET = '<svg viewBox="0 0 100 110" aria-hidden="true"><defs><linearGradient id="gob" x1="0" x2="1"><stop offset="0" stop-color="#b9b2ff"/><stop offset=".45" stop-color="#7c5cff"/><stop offset="1" stop-color="#3d2aa0"/></linearGradient></defs><path d="M24 6h52l18 98H6z" fill="url(#gob)"/><path d="M4 98h92v9H4z" fill="#d9d4ff"/><path d="M22 18h56" stroke="#d9d4ff" stroke-width="4" opacity=".6"/></svg>';
export const BOUCHON = '<svg viewBox="0 0 60 130" aria-hidden="true"><path d="M30 0v44" stroke="#14172e" stroke-width="6" stroke-linecap="round"/><circle cx="30" cy="80" r="28" fill="#fff"/><path d="M2 80a28 28 0 0 1 56 0z" fill="#e8112d"/><circle cx="30" cy="80" r="28" fill="none" stroke="#14172e" stroke-width="4"/><path d="M30 108v20" stroke="#14172e" stroke-width="6" stroke-linecap="round"/></svg>';

export function epreuves(k) {
  const { ctx, scene, players, padState, pause, banner, localPads, fin, finScore, calm, paced, slow, timerBar, tilesGrid, byChoice, found, nailed, ask, rows, darker } = k;
  const here = () => { const l = [...players.values()].filter((p) => !p.gone); return l.length ? l : [...players.values()]; };
  const left = (list) => list.filter((p) => !p.gone);
  const info = (txt = '') => h('p.muted', { style: { minHeight: '1.5em', textAlign: 'center', margin: 0 } }, txt);
  /** Annonce d'élimination : photos et prénoms dans la phrase. */
  const outText = (list) => mix(list.length > 1 ? 'Éliminés : {0}' : 'Éliminé : {0}', faces(list, 34, true));
  /** Dessine à chaque image jusqu'à l'appel de la fonction renvoyée. */
  const loop = (fn) => { let raf = 0, on = true; const f = () => { if (!on) return; fn(now()); raf = requestAnimationFrame(f); }; f(); const stop = () => { on = false; cancelAnimationFrame(raf); }; ctx.onCleanup(stop); return stop; };
  /** Attend que cond() soit vrai, au plus ms. */
  const until = async (cond, ms) => { const t0 = now(); while (ctx.alive && !cond() && now() - t0 < ms) await ctx.wait(80); };
  const ready = async (label) => { padState({ phase: 'countdown' }); await ctx.countdown(); if (ctx.alive && label) padState({ phase: 'play', label }); };
  /** Élimine : statistique, message et vibration sur le téléphone. */
  const drop = (p, out, round, txt) => { out.set(p, round); p.st.outs++; k.note(p, txt, 200); };
  const field = (attrs, ...kids) => h('div.fete-field', attrs, ...kids);
  const face = (p, size) => h('span.fete-pawn', avatar(p, size));

  // ☀️ 1, 2, 3 soleil
  async function soleil() {
    const GOAL = 40, start = here(), pos = new Map(start.map((p) => [p, 0])), done = [];
    const n = start.length, H = Math.max(34, Math.min(74, 440 / n)), size = Math.round(H - 8);
    const pawns = new Map(start.map((p) => [p, face(p, size)]));
    const doll = h('div.fete-doll', h('div.back', { html: POUPEE(false) }), h('div.front', { html: POUPEE(true) }));
    const say3 = h('div.big-msg.fete-soleil', '☀️');
    const f = field({ class: 'soleil', style: { height: `${n * H + 16}px`, minHeight: '230px' } }, h('div.lanes', start.map((p) => h('div.lane', h('i.finish'), pawns.get(p)))), doll);
    const place = (p) => { pawns.get(p).style.left = `calc(${(pos.get(p) / GOAL) * 100}% - ${(pos.get(p) / GOAL) * size}px)`; };
    scene.replaceChildren(say3, f, localPads());
    await ready('☀️ Avance ! Stop dès qu’elle se retourne'); if (!ctx.alive) return [];
    let look = 0, first = 0;
    k.tap((p, age) => {
      if (!pos.has(p) || done.includes(p)) return;
      const t = now() - age;
      if (look && t >= look) {
        // un petit délai de grâce : le temps de voir la poupée
        if (t - look < (slow() ? 900 : 450) + (p.help ? 350 : 0) || !pos.get(p)) return;
        pos.set(p, 0); place(p); p.st.outs++; sfx.bad(); k.note(p, '👀 Vu ! Retour au départ', 150);
        pawns.get(p).animate([{ filter: 'none' }, { filter: 'brightness(3) saturate(0)' }, { filter: 'none' }], { duration: 500 });
        return;
      }
      pos.set(p, Math.min(GOAL, pos.get(p) + (p.help ? 1.4 : 1))); place(p);
      if (pos.get(p) >= GOAL) { done.push(p); first ||= now(); sfx.win(); k.note(p, '🏁 Arrivé !', 40); }
    });
    const t0 = now(), need = Math.min(3, n);
    const over = () => left(start).every((p) => done.includes(p)) || done.length >= need || (first && now() - first > calm(9000)) || now() - t0 > calm(60000);
    while (!over()) {
      const step = calm(rnd(380, 1150));
      for (const txt of ['1…', '2…', '3…']) { say3.textContent = txt; sfx.count(); await until(over, step); if (!ctx.alive) return []; }
      if (over()) break;
      look = now(); say3.textContent = 'SOLEIL !'; doll.classList.add('turn'); f.classList.add('look'); sfx.go();
      await ctx.wait(calm(rnd(1500, 2600), 1.3)); if (!ctx.alive) return [];
      look = 0; doll.classList.remove('turn'); f.classList.remove('look');
    }
    k.tap(null); pause('Regarde l’écran'); await ctx.wait(700); if (!ctx.alive) return [];
    return fin((p) => (done.includes(p) ? 1000 - done.indexOf(p) : pos.get(p) || null), (p) => (done.includes(p) ? '🏁 arrivé' : `${Math.floor(pos.get(p) || 0)} / ${GOAL}`));
  }

  // 🪢 Saute ! : un saut est bon s'il est en l'air quand la corde passe
  async function saute() {
    const start = here(), out = new Map(), jump = new Map(), size = start.length > 8 ? 46 : 70;
    let alive = [...start], n = 0;
    const TRY = 2, REST = 170, HAND = 110; // passages d'essai ; repos entre deux sauts ; retard toléré du téléphone
    const pawns = new Map(start.map((p) => [p, face(p, size)]));
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), rope = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '0 0 1000 400'); svg.setAttribute('preserveAspectRatio', 'none'); svg.append(rope);
    const msg = info('2 passages d’essai pour prendre le rythme'), count = h('div.big-msg', '🪢');
    scene.replaceChildren(count, field({ class: 'saute' }, h('span.pole', '🧍'), svg, h('div.row', start.map((p) => pawns.get(p))), h('span.pole.right', '🧍')), msg, localPads());
    await ready('🪢 Tape pour sauter !'); if (!ctx.alive) return [];
    const airOf = (p) => calm(Math.max(330, 500 - n * 7), 1.5) * (p.help ? 1.35 : 1);
    let from = now(), T = from + calm(1900);
    const stop = loop((t) => {
      const a = ((t - from) / (T - from)) * 2 * Math.PI, y = 205 + Math.cos(a) * 172;
      rope.setAttribute('d', `M30 190 C 130 ${y}, 870 ${y}, 970 190`); svg.style.zIndex = Math.sin(a) < 0 ? 3 : 1;
      pawns.forEach((el, p) => { const j = jump.get(p); const x = j && t < j.end ? (t - j.at) / (j.end - j.at) : 0; el.style.transform = out.has(p) ? 'translateY(12px) rotate(90deg)' : `translateY(${-Math.sin(Math.PI * x) * 78}px)`; });
    });
    k.tap((p, age) => { const t = now() - age, j = jump.get(p); if (!alive.includes(p) || (j && t < j.end + REST)) return; jump.set(p, { at: t, end: t + airOf(p) }); });
    while (alive.length > (start.length > 1 ? 1 : 0) && n < 45) {
      await ctx.wait(Math.max(0, T + LATE - now())); if (!ctx.alive) return [];
      n++; sfx.tick();
      const bad = alive.filter((p) => { const j = jump.get(p); return p.gone || !(j && j.at <= T + HAND && j.end >= T); });
      if (n <= TRY) { bad.forEach((p) => k.note(p, 'Raté… c’était un essai !', 60)); msg.textContent = n === TRY ? 'Attention, maintenant ça compte !' : 'Encore un essai…'; }
      else if (bad.length) { bad.forEach((p) => { drop(p, out, n, '💥 La corde t’a eu !'); pawns.get(p).classList.add('off'); }); alive = alive.filter((p) => !bad.includes(p)); sfx.bad(); msg.replaceChildren(...outText(bad)); }
      count.textContent = n < TRY ? 'Essai' : `${n - TRY}`;
      from = T; T += calm(Math.max(820, 1700 * 0.95 ** n), 1.35);
    }
    stop(); k.tap(null); pause('Regarde l’écran'); await ctx.wait(900); if (!ctx.alive) return [];
    const jumps = (p) => out.get(p) - TRY - 1;
    return fin((p) => (out.has(p) ? (start.length > 1 || jumps(p) ? out.get(p) : null) : start.includes(p) ? 1000 : null), (p) => (out.has(p) ? `${jumps(p)} saut${jumps(p) > 1 ? 's' : ''}` : '🛡️ encore debout'));
  }

  // 💪 Tir à la corde : la force d'une équipe est la moyenne de ses joueurs, à 3 contre 2 personne n'est avantagé
  async function corde() {
    let teams = k.teams() ? [0, 1].map((t) => here().filter((p) => p.team === t)) : [];
    if (!teams[0]?.length || !teams[1]?.length) { const l = shuffle(here()), m = Math.ceil(l.length / 2); teams = [l.slice(0, m), l.slice(m)]; }
    const side = new Map(teams.flatMap((l, t) => l.map((p) => [p, t]))), wins = [0, 0], size = side.size > 8 ? 38 : 58;
    const per = Object.fromEntries([...side].map(([p, t]) => [p.id, t ? '🔵 Équipe Bleue : TIRE !' : '🔴 Équipe Rouge : TIRE !']));
    for (let r = 1; r <= 3 && Math.max(...wins) < 2; r++) {
      let x = 0, won = null;
      const flag = h('span.flag', '🚩'), rope = h('div.pull', h('div.team', teams[0].map((p) => face(p, size))), flag, h('div.team', teams[1].map((p) => face(p, size))));
      const msg = info(`Manche ${r}`);
      scene.replaceChildren(h('div.fete-score', h('b', { style: { color: TEAMS[0].c } }, `🔴 ${wins[0]}`), h('span.big-msg', '💪'), h('b', { style: { color: TEAMS[1].c } }, `${wins[1]} 🔵`)), field({ class: 'corde' }, h('i.mid'), h('i.win'), h('i.win.right'), rope), msg, localPads());
      padState({ phase: 'countdown' }); await ctx.countdown(); if (!ctx.alive) return [];
      padState({ phase: 'play', label: '💪 TIRE !', per });
      k.tap((p) => {
        const t = side.get(p); if (t == null || won != null) return;
        x += ((t ? 1 : -1) * 0.1 * (p.help ? 1.5 : 1)) / Math.max(1, left(teams[t]).length); sfx.tick();
        if (Math.abs(x) >= 1) won = t;
        rope.style.transform = `translateX(${Math.max(-1, Math.min(1, x)) * 13}%)`;
      });
      await until(() => won != null, 15000); k.tap(null); if (!ctx.alive) return [];
      won ??= x ? (x > 0 ? 1 : 0) : null;
      if (won == null) msg.textContent = 'Égalité parfaite, personne ne prend la manche !';
      else { wins[won]++; msg.textContent = won ? '🔵 L’équipe Bleue gagne la manche !' : '🔴 L’équipe Rouge gagne la manche !'; sfx.win(); }
      pause('Regarde l’écran'); await ctx.wait(calm(2000)); if (!ctx.alive) return [];
    }
    const best = Math.max(...wins);
    return fin((p) => (side.has(p) && best && wins[side.get(p)] === best ? 1 : null), (p) => (side.has(p) ? (side.get(p) ? `🔵 ${wins[1]}` : `🔴 ${wins[0]}`) : ''), `🔴 ${wins[0]} – ${wins[1]} 🔵`);
  }

  // 🏗️ La tour : le bloc va et vient, ce qui dépasse tombe
  async function tour() {
    const start = here(), BASE = 60, BH = 20, ms = calm(30000);
    const st = new Map(start.map((p) => {
      const box = h('div.blocks'), mover = h('i.block.mover', { style: { background: p.color, width: `${BASE}%` } }), nb = h('b', '0');
      return [p, { box, mover, nb, tower: [{ x: 50, w: BASE }], t0: 0, lock: 0, el: h('div.col', h('div.sky', box), nb, face(p, start.length > 8 ? 32 : 46)) }];
    }));
    const add = (s, b, color) => { const i = s.tower.length - 1; s.box.append(h('i.block', { style: { left: `${b.x - b.w / 2}%`, width: `${b.w}%`, bottom: `${i * BH}px`, background: color } })); };
    st.forEach((s, p) => { add(s, s.tower[0], '#8b90ad'); s.box.append(s.mover); s.mover.style.bottom = `${2.2 * BH}px`; });
    scene.replaceChildren(banner('🏗️ La tour'), h('div.fete-towers', start.map((p) => st.get(p).el)), localPads());
    await ready('🏗️ Tape pour lâcher ton bloc !'); if (!ctx.alive) return [];
    scene.children[1].after(timerBar(ms)); // le premier enfant est la consigne « Regarde ton téléphone »
    const begin = now(); st.forEach((s) => { s.t0 = begin; });
    // même vitesse pour tous au même étage ; un côté sur deux
    const at = (s, t) => { const n = s.tower.length, period = Math.max(1300, 2700 - 90 * n) * (slow() ? 1.7 : 1); return 50 + (n % 2 ? -1 : 1) * 44 * Math.cos(((t - s.t0) / period) * 2 * Math.PI); };
    const stop = loop((t) => st.forEach((s) => { const top = s.tower[s.tower.length - 1]; s.mover.style.opacity = t < s.lock ? 0 : 1; s.mover.style.width = `${top.w}%`; s.mover.style.left = `${at(s, t) - top.w / 2}%`; }));
    k.tap((p, age) => {
      const s = st.get(p), t = now() - age; if (!s || t < s.lock) return;
      const top = s.tower[s.tower.length - 1], x = at(s, t), d = x - top.x, w = top.w - Math.abs(d), pile = Math.abs(d) <= (p.help ? 10 : 5);
      if (!pile && w <= 0) {
        s.lock = t + 1000; s.t0 = s.lock; sfx.bad(); k.note(p, '💨 À côté !', 100);
        const lost = h('i.block', { style: { left: `${x - top.w / 2}%`, width: `${top.w}%`, bottom: s.mover.style.bottom, background: p.color } }); s.box.append(lost);
        lost.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(220px) rotate(50deg)', opacity: 0 }], { duration: 700, easing: 'ease-in' }).onfinish = () => lost.remove();
        return;
      }
      const b = pile ? { x: top.x, w: Math.min(BASE, top.w + 3) } : { x: top.x + d / 2, w };
      s.tower.push(b); const n = s.tower.length - 1; add(s, b, `color-mix(in srgb, ${p.color} ${n % 2 ? 100 : 72}%, #fff)`);
      s.t0 = t; s.nb.textContent = String(n); s.mover.style.bottom = `${(n + 2.2) * BH}px`; s.box.style.transform = `translateY(${Math.max(0, n - 6) * BH}px)`;
      if (pile) { sfx.combo(Math.min(8, n)); k.note(p, '🎯 Pile dessus !'); } else { sfx.tick(); k.note(p, '🏗️ Tape pour lâcher ton bloc !'); }
    });
    await ctx.wait(ms); stop(); k.tap(null); if (!ctx.alive) return [];
    sfx.go(); pause('Regarde l’écran'); st.forEach((s) => { s.mover.remove(); s.box.style.transform = ''; const n = s.tower.length; s.box.style.setProperty('--z', Math.min(1, 9 / n)); s.box.classList.add('all'); });
    await ctx.wait(calm(2200)); if (!ctx.alive) return [];
    const floors = (p) => (st.has(p) ? st.get(p).tower.length - 1 : 0);
    return fin((p) => floors(p) || null, (p) => `${floors(p)} étage${floors(p) > 1 ? 's' : ''}`);
  }

  // 🪑 Chaises musicales : les plus lents à l'arrêt de la musique sortent
  async function chaises() {
    const start = here(), out = new Map(); let alive = [...start];
    const airs = pickFresh(null, { shuffle }, 'fete:chaises', AIRS, 16), song = (r) => tuneSound(airs[r % airs.length], 13).catch(() => null);
    ctx.onCleanup(stopSound); let next = song(0);
    for (let r = 1; alive.length > 1 && r <= 16; r++) {
      const n = alive.length, k0 = n > 10 ? 3 : n > 6 ? 2 : 1, seats = n - k0, size = n > 8 ? 46 : 64;
      const ring = (i, m, rx, ry) => { const a = (i / m) * 2 * Math.PI - Math.PI / 2; return { left: `${50 + Math.cos(a) * rx}%`, top: `${50 + Math.sin(a) * ry}%` }; };
      const chairs = Array.from({ length: seats }, (_, i) => h('span.chair', { html: CHAIR, style: ring(i, seats, seats > 1 ? 24 : 0, seats > 1 ? 24 : 0) }));
      const pawns = new Map(alive.map((p) => [p, face(p, size)]));
      const msg = info(k0 > 1 ? `${seats} chaises pour ${n} joueurs : les ${k0} plus lents sortent` : `${seats} chaise${seats > 1 ? 's' : ''} pour ${n} joueurs`), title = h('div.big-msg', '🎶 La musique tourne…');
      scene.replaceChildren(title, field({ class: 'chaises' }, ballroom(), chairs, [...pawns.values()]), msg, localPads());
      padState({ phase: 'play', label: '🎶 Attends que la musique s’arrête…', out: k.except(alive, 'Tu es éliminé, regarde le grand écran') });
      const order = [...alive], early = new Set(), times = new Map(); let halt = 0, spin = 0, last = now();
      const stop = loop((t) => { spin += (t - last) / calm(5200); last = t; order.forEach((p, i) => { if (!halt) Object.assign(pawns.get(p).style, ring(i + spin * n, n, 42, 40)); }); });
      const { dur = 0 } = (await next) || {}; if (!ctx.alive) return [];
      const snd = Promise.resolve(next); next = song(r); if (dur) playSound(snd);
      k.tap((p, age) => {
        if (!alive.includes(p) || times.has(p)) return;
        if (!halt || now() - age < halt) { if (!early.has(p)) { early.add(p); k.note(p, '🙈 Trop tôt ! Tu partiras en retard', 120); } return; }
        const t = (now() - age - halt) * (p.help ? 0.6 : 1) + (early.has(p) ? 900 : 0);
        times.set(p, t); sfx.pop(); k.note(p, '👍 Vu !', 20);
      });
      await ctx.wait(calm(rnd(3500, r > 3 ? 7000 : 9500), 1.2)); if (!ctx.alive) return [];
      stopSound(); halt = now(); title.textContent = '🛑 ASSIS !'; scene.classList.add('fete-stop'); sfx.go();
      padState({ phase: 'play', label: '🛑 ASSIS ! TAPE !', out: k.except(alive, 'Tu es éliminé, regarde le grand écran') });
      await until(() => left(alive).every((p) => times.has(p)), calm(3500, 1.5));
      // retardataires au coup de pouce ou partis trop tôt : c'est le temps corrigé qui compte
      await ctx.wait(LATE); stop(); k.tap(null); scene.classList.remove('fete-stop'); if (!ctx.alive) return [];
      const rank = [...alive].sort((a, b) => (times.get(a) ?? 1e9) - (times.get(b) ?? 1e9));
      const sat = rank.slice(0, seats).filter((p) => times.has(p)), bad = sat.length ? alive.filter((p) => !sat.includes(p)) : [];
      sat.forEach((p, i) => { Object.assign(pawns.get(p).style, { left: chairs[i].style.left, top: chairs[i].style.top }); });
      pawns.forEach((el, p) => { el.classList.add('sit'); if (bad.includes(p)) el.classList.add('off'); });
      pause('Regarde l’écran');
      bad.forEach((p) => drop(p, out, r, '🪑 Plus de chaise pour toi !')); alive = alive.filter((p) => !bad.includes(p));
      title.textContent = bad.length ? '🪑 Plus de chaise !' : 'Personne n’a tapé, on recommence !'; msg.replaceChildren(...(bad.length ? outText(bad) : [])); bad.length ? sfx.bad() : sfx.ok();
      await ctx.wait(calm(2200)); if (!ctx.alive) return [];
    }
    stopSound();
    return fin((p) => (out.has(p) ? out.get(p) : start.includes(p) ? 100 : null), (p) => (out.has(p) ? `❌ manche ${out.get(p)}` : '🪑 bien assis'));
  }

  /** Tours à élimination : turn(tour, encore en jeu) montre un tour et renvoie les perdants. Si tout le monde perd, on rejoue. */
  async function survive(turn, max = 14) {
    const start = here(), out = new Map(); let alive = [...start];
    for (let r = 1; r <= max && alive.length > 1; r++) {
      const lost = await turn(r, alive); if (!ctx.alive) return [];
      const bad = alive.filter((p) => p.gone || lost.includes(p)), all = bad.length === alive.length;
      if (!all) { bad.forEach((p) => drop(p, out, r, '❌ Tu es éliminé')); alive = alive.filter((p) => !bad.includes(p)); }
      bad.length ? sfx.bad() : sfx.ok();
      scene.append(h('p', { style: { fontSize: '22px', textAlign: 'center', margin: 0 } }, all ? 'Tout le monde y passe… on recommence !' : bad.length ? outText(bad) : 'Personne d’éliminé 👏'));
      await ctx.wait(calm(2200)); if (!ctx.alive) return [];
    }
    return fin((p) => (out.has(p) ? out.get(p) : start.includes(p) ? 100 : null), (p) => (out.has(p) ? `❌ tour ${out.get(p)}` : start.includes(p) ? '🛡️ survivant' : ''));
  }
  /** Ceux qui n'ont pas répondu à temps : le hasard choisit pour eux. */
  const fill = (got, list, n) => { const all = new Map(got); left(list).forEach((p) => { if (!all.has(p)) all.set(p, { k: rnd(0, n - 1) }); }); return all; };

  // 🕳️ Le sol s'effondre
  const sol = () => survive(async (r, alive) => {
    const falls = shuffle([0, 1, 2, 3]).slice(0, r > 3 ? 2 : 1);
    const got = await ask({ label: '🕳️ Choisis ta case !', choices: CASES, ms: 7000, only: alive, draw: (inf, bar, loc) => scene.replaceChildren(h('p.faint', `🕳️ Tour ${r} · il reste ${alive.length} joueurs`), banner(falls.length > 1 ? 'Deux cases vont tomber !' : 'Une case va tomber !'), lava(tilesGrid(CASES)), bar, inf, loc) });
    if (!ctx.alive) return [];
    const all = fill(got, alive, 4), grid = tilesGrid(CASES, null, byChoice(all, 4)), msg = banner('Ça tremble…');
    pause('Regarde l’écran'); scene.replaceChildren(h('p.faint', `🕳️ Tour ${r} · il reste ${alive.length} joueurs`), msg, lava(grid));
    for (let i = 0; i < 5; i++) { sfx.count(); [...grid.children].forEach((el) => el.animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 160, iterations: 2 })); await ctx.wait(calm(380, 1.3)); if (!ctx.alive) return []; }
    falls.forEach((i) => grid.children[i].animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(.9) rotate(4deg)', opacity: 1, offset: 0.25 }, { transform: 'scale(.2) translateY(260px) rotate(25deg)', opacity: 0 }], { duration: 900, easing: 'ease-in', fill: 'forwards' }));
    sfx.boom(); vibrate(120); msg.textContent = '💥 Patatras !'; await ctx.wait(950);
    return alive.filter((p) => falls.includes(all.get(p)?.k));
  });

  // ✌️ Pierre-feuille-ciseaux géant : 0 pierre, 1 feuille, 2 ciseaux ; x perd contre x + 1
  const chifoumi = () => survive(async (r, alive) => {
    const mine = rnd(0, 2);
    const got = await ask({ label: '✌️ Ton choix ?', choices: MAINS, cols: 1, ms: 7000, only: alive, draw: (inf, bar, loc) => scene.replaceChildren(h('p.faint', `✌️ Tour ${r} · il reste ${alive.length} joueurs`), banner('Pierre, feuille ou ciseaux ?'), h('div.fete-hand', '🤖'), tilesGrid(MAINS), bar, inf, loc) });
    if (!ctx.alive) return [];
    const all = fill(got, alive, 3), hand = h('div.fete-hand', '✊'), msg = banner('Pierre…');
    pause('Regarde l’écran'); scene.replaceChildren(h('p.faint', `✌️ Tour ${r} · il reste ${alive.length} joueurs`), msg, hand);
    for (const w of ['Pierre…', 'Feuille…', 'Ciseaux…']) { msg.textContent = w; sfx.count(); hand.animate([{ transform: 'translateY(-30px) rotate(-12deg)' }, { transform: 'none' }], { duration: 420, easing: 'ease-in' }); await ctx.wait(calm(520, 1.3)); if (!ctx.alive) return []; }
    hand.textContent = MAINS[mine].s; hand.classList.add('anim-pop'); sfx.go();
    msg.textContent = ['✊ L’écran joue Pierre !', '✋ L’écran joue Feuille !', '✌️ L’écran joue Ciseaux !'][mine];
    const fate = (i) => (i === mine ? '🤝 égalité' : (i + 1) % 3 === mine ? '❌ perdu' : '✅ gagné');
    const grid = tilesGrid(MAINS, null, byChoice(all, 3)); [...grid.children].forEach((el, i) => { el.append(h('small', fate(i))); if ((i + 1) % 3 === mine) el.classList.add('off'); }); scene.append(grid);
    return alive.filter((p) => (all.get(p)?.k + 1) % 3 === mine);
  });

  // 🥤 Suis le gobelet
  async function gobelet() {
    const score = new Map(), ROUNDS = 4, at = (slot) => `${12.5 + slot * 25}%`;
    for (let r = 0; r < ROUNDS; r++) {
      const cups = [0, 1, 2, 3].map((i) => h('div.cup', { html: GOBELET, style: { left: at(i) } })), slot = [0, 1, 2, 3], win = rnd(0, 3); // slot[i] : place du gobelet i
      const ball = h('div.ball', { style: { left: at(win) } }), table = field({ class: 'gobelets' }, ball, cups);
      const lift = async (i) => { ball.style.left = at(slot[i]); ball.hidden = false; cups[i].classList.add('up'); };
      pause('🥤 Suis la balle sur le grand écran !'); ball.hidden = true;
      scene.replaceChildren(h('p.faint', `🥤 Manche ${r + 1} sur ${ROUNDS}`), banner('Regarde bien la balle'), table);
      await ctx.wait(500); lift(win); sfx.pop(); await ctx.wait(calm(1300)); if (!ctx.alive) return [];
      cups[win].classList.remove('up'); await ctx.wait(450); ball.hidden = true;
      const swaps = 5 + r * 2, d = calm([560, 460, 370, 300][r], 1.7);
      let old = '';
      for (let i = 0; i < swaps; i++) {
        let a, b; do { [a, b] = shuffle([0, 1, 2, 3]); } while ([a, b].sort().join() === old); // jamais deux fois le même échange de suite
        old = [a, b].sort().join(); [slot[a], slot[b]] = [slot[b], slot[a]]; sfx.tick();
        [[a, 1], [b, -1]].forEach(([c, dir]) => { cups[c].style.transitionDuration = `${d}ms`; cups[c].style.zIndex = dir > 0 ? 3 : 1; cups[c].style.left = at(slot[c]); cups[c].animate([{ transform: 'translateX(-50%)' }, { transform: `translateX(-50%) translateY(${dir * 34}px) scale(${1 + dir * 0.1})` }, { transform: 'translateX(-50%)' }], { duration: d, easing: 'ease-in-out' }); });
        await ctx.wait(d + 50); if (!ctx.alive) return [];
      }
      const good = slot[win];
      const got = await ask({ label: '🥤 Où est la balle ?', choices: GOBELETS, good, ms: 8000, draw: (inf, bar, loc) => scene.replaceChildren(h('p.faint', `🥤 Manche ${r + 1} sur ${ROUNDS}`), banner('Où est la balle ?'), table, h('div.fete-tiles.four', GOBELETS.map((c) => h('div.fete-tile', { style: { background: c.c, color: c.f || '' } }, c.s))), bar, inf, loc) });
      if (!ctx.alive) return [];
      const right = [...got].filter(([, a]) => a.k === good).sort((x, y) => x[1].t - y[1].t), pts = (i) => (i === 0 && !slow() ? 3 : 2);
      right.forEach(([p, a], i) => { score.set(p, (score.get(p) || 0) + pts(i)); nailed(p, a.t); });
      pause('Regarde l’écran'); lift(win); right.length ? sfx.ok() : sfx.bad();
      scene.replaceChildren(banner(`Sous le gobelet ${good + 1} !`), table, found(right, (p, a, i) => `+${pts(i)}`));
      await ctx.wait(calm(2400)); if (!ctx.alive) return [];
    }
    return finScore(score);
  }

  // 🤠 Le duel : chacun dégaine autant de fois que les autres, sauf au-delà de 8 joueurs
  async function duel() {
    const start = here(), score = new Map(), add = (p, n) => score.set(p, (score.get(p) || 0) + n);
    const pairs = () => { const l = shuffle(start), out = []; while (l.length > 3) out.push(l.splice(0, 2)); if (l.length) out.push(l); return out; }; // nombre impair : le dernier duel se joue à trois
    const n = start.length;
    const duels = n === 2 ? [start, start, start] : n === 3 ? shuffle([[0, 1], [1, 2], [2, 0]]).map((x) => x.map((i) => start[i])) : n <= 5 ? [...pairs(), ...pairs()] : pairs();
    for (let r = 0; r < duels.length; r++) {
      const duo = left(duels[r]), rest = left(start).filter((p) => !duo.includes(p)); if (duo.length < 2) continue;
      const head = h('p.faint', `🤠 Duel ${r + 1} sur ${duels.length}`), choices = duo.map((p, i) => ({ t: p.name, s: p.emoji, c: [ROUGE, BLEU, VERT][i], p: p.id }));
      let bets = new Map();
      if (rest.length) {
        bets = await ask({ label: '🤠 Qui va gagner le duel ?', choices, cols: 1, ms: 8000, only: rest, out: k.except(rest, '🤠 C’est ton duel ! Prépare-toi…'), draw: (inf, bar, loc) => scene.replaceChildren(head, banner(say('{0} en duel !', names(duo))), h('p.muted', 'Les autres parient sur le vainqueur'), h('div.fete-chips', duo.map((p) => avatar(p, 120))), bar, inf, loc) });
        if (!ctx.alive) return [];
      }
      const sign = h('div.big-msg.fete-sign', 'Attendez le signal…'), cow = new Map(duo.map((p) => [p, h('div.cow', h('span.hat', '🤠'), avatar(p, 130), h('b', { translate: 'no', style: { color: p.color } }, p.name), h('small', bets.size ? [...bets].filter(([, a]) => duo[a.k] === p).map(([q]) => avatar(q, 28)) : ''))]));
      const f = field({ class: 'duel' }, [...cow.values()]);
      scene.replaceChildren(head, sign, f, localPads());
      const out = k.except(duo, '🤠 Regarde le duel !');
      padState({ phase: 'play', label: '🤠 Attends le signal…', out });
      const early = [], shots = new Map(); let go = 0, end = false;
      k.tap((p, age) => {
        if (!duo.includes(p) || early.includes(p) || shots.has(p) || end) return;
        const ms = now() - age - go, first = !shots.size;
        if (!go || ms < 0) { early.push(p); cow.get(p).classList.add('dead'); sfx.bad(); k.note(p, '🙈 Trop tôt !', 200); if (duo.length - early.length <= 1) end = true; return; }
        shots.set(p, { ms, v: ms * (p.help ? 0.6 : 1) }); sfx.boom();
        // un tir plus rapide peut être en route, et un adversaire avec coup de pouce peut encore passer devant : on leur laisse le temps
        const waiting = duo.filter((q) => !shots.has(q) && !early.includes(q) && !q.gone);
        if (!waiting.length) end = true; else if (first) ctx.timeout(() => { end = true; }, LATE + (waiting.some((q) => q.help) ? ms * 0.67 : 0));
      });
      await until(() => end, 2000 + Math.random() * 4500); if (!ctx.alive) return [];
      if (!end) { go = now(); sign.textContent = '🔥 TIRE !'; f.classList.add('go'); sfx.go(); padState({ phase: 'play', label: '🔥 TIRE !', out }); await until(() => end, 5000); }
      k.tap(null); if (!ctx.alive) return [];
      const standing = duo.filter((p) => !early.includes(p));
      const w = shots.size ? [...shots].sort((a, b) => a[1].v - b[1].v)[0][0] : early.length && standing.length === 1 ? standing[0] : null;
      pause('Regarde l’écran');
      if (w) {
        duo.forEach((p) => { if (p !== w) { cow.get(p).classList.add('dead'); p.st.outs++; } }); add(w, 2);
        const lucky = [...bets].filter(([, a]) => duo[a.k] === w).map(([p]) => p); lucky.forEach((p) => add(p, 1));
        sign.textContent = shots.has(w) ? `${w.name} gagne en ${(shots.get(w).ms / 1000).toFixed(2).replace('.', ',')} s !` : `Tiré trop tôt : ${w.name} gagne !`; sfx.win();
        scene.append(chips([chip(w, '+2'), ...lucky.map((p) => chip(p, '🔮 +1'))]));
      } else sign.textContent = 'Personne n’a tiré…';
      await ctx.wait(calm(2800)); if (!ctx.alive) return [];
    }
    return finScore(score);
  }

  // ——— Épreuves jouées sur le téléphone ———
  const nameless = () => Math.random().toString(36).slice(2, 8);
  /** Lance un mini-jeu des téléphones. Renvoie les joueurs concernés, ou null s'il n'y a aucun téléphone. */
  async function phones(m) {
    const list = here().filter((p) => !p.local);
    if (!list.length) { scene.replaceChildren(banner('📱'), h('p.muted', 'Cette épreuve se joue sur les téléphones : aucun téléphone n’est connecté, on passe.')); await ctx.wait(2500); return null; }
    padState({ phase: 'countdown', cue: cueOf({ phase: 'mini', game: m.game }) }); await ctx.countdown(); if (!ctx.alive) return null;
    padState({ phase: 'mini', r: nameless(), slow: slow(), at: Date.now(), ...m }); return list;
  }

  Object.assign(k, { here, left, info, loop, until, field, phones }); // repris par fete-capteurs.js

  // 🍾 Secoue la bouteille : le téléphone mesure les secousses (sans capteur, on tape)
  async function bouteille() {
    const start = here(), fill100 = new Map(start.map((p) => [p, 0])), done = [];
    const bar = bottleScene(start);
    scene.replaceChildren(banner('🍾 Secouez !'), bar.el, localPads());
    let first = 0;
    const set = (p, v) => {
      if (!fill100.has(p) || done.includes(p) || !(v > fill100.get(p))) return;
      v = Math.min(100, v); fill100.set(p, v); bar.set(p, v);
      if (v >= 100) { done.push(p); first ||= now(); bar.pop(p); sfx.boom(); if (done.length === 1) sfx.win(); }
    };
    const list = await phonesOrLocal(); if (!ctx.alive) return [];
    async function phonesOrLocal() { if (start.some((p) => !p.local)) return phones({ game: 'bouteille' }); await ctx.countdown(); return start; }
    if (!list) return [];
    k.live((p, m) => set(p, Number(m.v) || 0)); k.tap((p) => { if (p.local) set(p, (fill100.get(p) || 0) + 1.7 * (p.help ? 1.4 : 1)); });
    await until(() => left(start).every((p) => done.includes(p)) || (first && now() - first > 2500), calm(25000));
    k.live(null); k.tap(null); if (!ctx.alive) return [];
    pause('Regarde l’écran'); await ctx.wait(900); if (!ctx.alive) return [];
    return fin((p) => (done.includes(p) ? 1000 - done.indexOf(p) : Math.floor(fill100.get(p) || 0) || null), (p) => (done.includes(p) ? '🍾 POP !' : `${Math.floor(fill100.get(p) || 0)} %`));
  }

  // 🥚 L'œuf sur la cuillère
  async function oeuf() {
    const MAX = 45000;
    // deux consignes faciles, puis surtout celles qui font bouger ; en Tranquille, on reste assis (la dernière de la liste sort en premier)
    const draw = () => { const easy = shuffle(CONSIGNES); return slow() ? easy : [...shuffle([...CONSIGNES_DEBOUT, ...easy.slice(2, 4)]), ...easy.slice(0, 2)]; };
    scene.replaceChildren(banner('🥚 Téléphone à plat dans la main !'), h('p.muted', 'L’écran vers le plafond, comme une cuillère.'));
    padState({ phase: 'pause', text: '🥚 Pose ton téléphone à plat dans ta main' }); await ctx.wait(calm(2200)); if (!ctx.alive) return [];
    const list = await phones({ game: 'oeuf', max: MAX }); if (!ctx.alive || !list) return list ? [] : fin(() => null, () => '');
    const out = new Map(), t0 = now(), eggs = eggScene(list);
    const order = h('div.big-msg', '🥚 Ne bouge plus…'), clock = h('p.faint', '0 s');
    scene.replaceChildren(clock, order, eggs.el);
    const smash = (p) => { if (out.has(p) || !list.includes(p)) return; out.set(p, now() - t0); p.st.outs++; eggs.smash(p); sfx.bad(); };
    k.live((p, m) => { if (!list.includes(p) || out.has(p)) return; if (m.out) { smash(p); return; } eggs.roll(p, Number(m.x) || 0, Number(m.y) || 0); });
    const over = () => { list.forEach((p) => { if (p.gone) smash(p); }); return list.length - out.size <= (list.length > 1 ? 1 : 0); };
    let pool = draw();
    for (let i = 0; !over() && now() - t0 < MAX; i++) {
      if (i) { if (!pool.length) pool = draw(); order.textContent = pool.pop(); order.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.1)' }, { transform: 'none' }], { duration: 400 }); sfx.pop(); }
      const next = now() + (slow() ? (i ? 6000 : 4000) : i < 3 ? 4500 : 3800);
      while (ctx.alive && now() < next && !over() && now() - t0 < MAX) { clock.textContent = `${Math.floor((now() - t0) / 1000)} s`; await ctx.wait(200); }
      if (!ctx.alive) return [];
    }
    k.live(null); pause('Regarde l’écran'); await ctx.wait(900); if (!ctx.alive) return [];
    return fin((p) => (out.has(p) ? Math.round(out.get(p) / 100) : list.includes(p) ? 1e6 : null), (p) => (out.has(p) ? `🍳 ${(out.get(p) / 1000).toFixed(1).replace('.', ',')} s` : list.includes(p) ? '🥚 intact' : p.local ? 'sans téléphone' : ''));
  }

  // 🔨 Tape-taupe : la même suite de taupes sur tous les téléphones
  async function taupe() {
    const seed = rnd(1, 2 ** 30), score = new Map(), seq = moles(seed, slow());
    scene.replaceChildren(banner('🔨 À vos téléphones !'), h('p.muted', '🐹 +1   👑 +3   💣 −2'));
    const list = await phones({ game: 'taupe', seed }); if (!ctx.alive || !list) return list ? [] : fin(() => null, () => '');
    const box = h('div'), paint = () => box.replaceChildren(rows([...list].sort((a, b) => (score.get(b) || 0) - (score.get(a) || 0)), (p) => `${score.get(p) || 0} 🐹`));
    const holes = h('div.fete-holes.small', Array.from({ length: 9 }, () => h('div.hole', h('span'))));
    scene.replaceChildren(banner('🔨 Tape-taupe'), timerBar(TAUPE_MS), h('div.fete-duo', holes, box)); paint();
    const t0 = now(), stop = loop((t) => { const e = t - t0; [...holes.children].forEach((el, i) => { const m = seq.find((x) => x.hole === i && e >= x.at && e < x.at + x.up); el.classList.toggle('up', !!m); if (m) el.firstChild.textContent = TAUPE[m.kind][0]; }); });
    k.live((p, m) => { if (!list.includes(p) || !Number.isFinite(Number(m.v))) return; score.set(p, Math.max(-99, Math.min(99, Math.round(Number(m.v))))); paint(); });
    await ctx.wait(TAUPE_MS + 700); stop(); k.live(null); if (!ctx.alive) return [];
    pause('Regarde l’écran'); sfx.go();
    return finScore(score, (p, n) => (list.includes(p) ? `${n} 🐹` : 'sans téléphone'));
  }

  /** Points de chacun, en petit sous la scène. */
  const tally = (list, val) => list.map((p) => h('span.one', avatar(p, list.length > 8 ? 30 : 42), h('b', val(p))));

  // 🥧 Lancer de tarte : toutes les tartes partent du bas de l'écran, dans la direction du geste
  async function tarte() {
    const MS = calm(30000, 1.2), FLY = 600, score = new Map(), hits = new Map();
    scene.replaceChildren(banner('🥧 À vos tartes !'), h('p.muted', 'Glisse le doigt vers le clown, un peu en avance sur lui.'));
    const list = await phones({ game: 'tarte' }); if (!ctx.alive || !list) return list ? [] : fin(() => null, () => '');
    const clown = h('div.clown', h('span', '🤡')), f = field({ class: 'tarte' }, clown), board = h('div.fete-tally');
    const paint = () => board.replaceChildren(...tally(list, (p) => String(score.get(p) || 0)));
    scene.replaceChildren(banner('🥧 Visez le clown !'), timerBar(MS), f, board); paint();
    const t0 = now(), done = () => Math.min(1, (now() - t0) / MS), last = new Map();
    let a = 0, x = 50, t1 = t0;
    // de plus en plus rapide et petit, avec des demi-tours imprévus dans la seconde moitié
    const width = () => (18 - 5 * done()) * (slow() ? 1.3 : 1);
    const stop = loop((t) => { const d = done(), mad = Math.max(0, d - 0.45) * 1.8; a += (((t - t1) / 1000) * (0.95 + 0.75 * d)) / (slow() ? 1.6 : 1); t1 = t; x = 50 + (38 - 14 * mad) * Math.sin(a) + 14 * mad * Math.sin(a * 2.3); clown.style.left = `${x}%`; clown.style.width = `${width()}%`; });
    k.live(async (p, m) => {
      const s = Number(m.x), t = now(); if (!list.includes(p) || !Number.isFinite(s) || t - (last.get(p) || 0) < 500 || t - t0 > MS) return;
      last.set(p, t);
      const to = 50 + Math.max(-1.3, Math.min(1.3, s)) * 38, pie = h('div.pie', '🥧', avatar(p, 26)); f.append(pie);
      pie.animate([{ left: '50%', bottom: '-12%', transform: 'translateX(-50%) scale(1.7)' }, { left: `${to}%`, bottom: '46%', transform: 'translateX(-50%) scale(.8) rotate(340deg)' }], { duration: FLY, easing: 'ease-out', fill: 'forwards' });
      await ctx.wait(FLY); if (!ctx.alive) return; pie.remove();
      const miss = Math.abs(to - x) / (width() / 2) / (p.help ? 1.4 : 1), pts = miss < 0.42 ? 3 : miss < 1 ? 1 : 0;
      const splat = h('div.splat', { style: { left: pts ? `${50 + ((to - x) / width()) * 100}%` : `${to}%` } }, pts ? '💥' : '💨'); (pts ? clown : f).append(splat); ctx.timeout(() => splat.remove(), 700);
      if (!pts) { k.note(p, '💨 À côté !'); return; }
      score.set(p, (score.get(p) || 0) + pts); hits.set(p, (hits.get(p) || 0) + 1); paint(); sfx.pop(); k.note(p, pts > 1 ? '🎯 En plein nez ! +3' : '👍 Touché ! +1', 30);
      if (pts > 1) clown.firstChild.animate([{ transform: 'rotate(-18deg) scale(1.15)' }, { transform: 'rotate(14deg)' }, { transform: 'none' }], { duration: 350 });
    });
    await ctx.wait(MS + FLY + 100); stop(); k.live(null); if (!ctx.alive) return [];
    pause('Regarde l’écran'); sfx.go(); await ctx.wait(600); if (!ctx.alive) return [];
    return finScore(score, (p, n) => (list.includes(p) ? `${n} 🎯 · ${hits.get(p) || 0} 🥧` : 'sans téléphone'));
  }

  // 🔀 Flèches folles : la même suite partout, chaque téléphone juge ses propres gestes
  async function fleches() {
    const seed = rnd(1, 2 ** 30), score = new Map(), seq = arrows(seed, slow()), MS = arrowsMs(seq);
    scene.replaceChildren(banner('🔀 À vos téléphones !'), h('p.muted', 'Jaune : même sens. Rouge : sens inverse !'));
    const list = await phones({ game: 'fleches', seed }); if (!ctx.alive || !list) return list ? [] : fin(() => null, () => '');
    const arrow = h('div.fete-arrow', { html: ARROW }), num = h('p.faint', ' '), board = h('div.fete-tally'), paint = () => board.replaceChildren(...tally(list, (p) => String(score.get(p) || 0)));
    scene.replaceChildren(num, borne(arrow), h('p.muted', 'Jaune : même sens. Rouge : sens inverse !'), board); paint();
    const t0 = now(); let cur = -1;
    const stop = loop((t) => { const e = t - t0, i = seq.findIndex((x) => e >= x.at && e < x.at + x.up); if (i === cur) return; cur = i; arrow.classList.toggle('on', i >= 0); if (i < 0) return; const m = seq[i]; arrow.classList.toggle('red', m.red); arrow.style.setProperty('--r', `${m.dir * 90}deg`); num.textContent = `🔀 Flèche ${i + 1} sur ${seq.length}`; sfx.tick(); });
    k.live((p, m) => { const v = Math.round(Number(m.v)); if (!list.includes(p) || !(v >= 0 && v <= seq.length)) return; score.set(p, v); paint(); });
    await ctx.wait(MS + 700); stop(); k.live(null); if (!ctx.alive) return [];
    pause('Regarde l’écran'); sfx.go();
    return finScore(score, (p, n) => (list.includes(p) ? `${n} / ${seq.length}` : 'sans téléphone'));
  }

  // 👑 Où es-tu ? : chacun a un clone dans chaque coin, un seul porte la couronne. Photo ou personnage, la recherche est la même.
  async function foule() {
    const start = here(), score = new Map(), ROUNDS = 3, HATS = ['🎩', '🧢', '🎓', '👒'], pick = (l) => l[rnd(0, l.length - 1)];
    const extras = PERSOS.filter((e) => !start.some((p) => p.emoji === e)), tints = [ROUGE, BLEU, VERT, '#8b5cf6', '#ff8a00', '#6b7280'];
    for (let r = 0; r < ROUNDS; r++) {
      const cols = start.length > 10 ? 7 : 5 + r, size = `clamp(26px, min(${40 / cols}vw, 8.6vh), 74px)`, home = new Map(start.map((p) => [p, rnd(0, 3)])), real = [];
      const who = (p, hat) => h('span.who', { style: { '--x': `${rnd(-10, 10)}%`, '--y': `${rnd(-6, 10)}%`, '--d': `${-rnd(0, 2000)}ms` } }, h('i', hat), avatar(p, 44));
      const zones = COINS.map((c, z) => {
        const people = start.map((p) => { const me = home.get(p) === z, el = who(p, me ? '👑' : pick(HATS)); if (me) real.push(el); return el; });
        const extra = shuffle(extras); for (let i = 0; people.length < cols * 3; i++) people.push(who({ emoji: extra[i % extra.length], color: pick(tints) }, Math.random() < 0.3 ? '👑' : pick(HATS)));
        return h('div.zone', { style: { '--c': c.c, gridTemplateColumns: `repeat(${cols}, 1fr)` } }, shuffle(people), h('b.mark', { style: { background: c.c, color: c.f || '#fff' } }, c.s));
      });
      const f = field({ class: 'foule', style: { '--fs': size } }, zones), head = h('p.faint', `👑 Manche ${r + 1} sur ${ROUNDS}`);
      if (r === 2 && !slow()) f.classList.add('dance');
      pause('👑 Cherche-toi sur le grand écran !'); scene.replaceChildren(head, banner('Où es-tu ?'), h('p.muted', 'Le vrai toi porte la couronne 👑')); await ctx.wait(calm(1600)); if (!ctx.alive) return [];
      const got = await ask({ label: '👑 Dans quel coin es-tu ?', choices: COINS, ms: 14000, draw: (inf, bar, loc) => scene.replaceChildren(head, f, bar, inf, loc) });
      if (!ctx.alive) return [];
      const right = [...got].filter(([p, a]) => home.get(p) === a.k).sort((x, y) => x[1].t - y[1].t), pts = (i) => (i === 0 && !slow() ? 3 : 2);
      right.forEach(([p, a], i) => { score.set(p, (score.get(p) || 0) + pts(i)); nailed(p, a.t); });
      pause('Regarde l’écran'); right.length ? sfx.ok() : sfx.bad(); f.classList.add('show'); real.forEach((el) => el.classList.add('real'));
      scene.replaceChildren(head, f, found(right, (p, a, i) => `+${pts(i)}`));
      await ctx.wait(calm(3000)); if (!ctx.alive) return [];
    }
    return finScore(score);
  }

  // 🌀 Qui se cache là ?
  async function mystere() {
    const start = here(), score = new Map(), ROUNDS = 4, ms = 13000, choices = start.map((p) => ({ t: p.name, s: p.emoji, c: darker(p.color), p: p.id }));
    const order = []; while (order.length < ROUNDS) order.push(...shuffle(start)); // chacun passe avant qu'un joueur repasse
    const kinds = shuffle(EFFETS), tiles = () => tilesGrid(choices.map((c, i) => (start[i].photo ? { ...c, s: '' } : c)), null, start.map((p) => (p.photo ? [p] : [])));
    for (let r = 0; r < ROUNDS; r++) {
      const p = order[r], good = start.indexOf(p), head = h('p.faint', `🌀 Manche ${r + 1} sur ${ROUNDS}`), pic = await deforme(p, kinds[r % kinds.length]); if (!ctx.alive) return [];
      let stop = () => {};
      const got = await ask({ cue: start.length > 8 ? ['Regarde ici, puis choisis un prénom sur ton téléphone', false] : undefined, label: '🌀 Qui se cache là ?', choices, good, ms, draw: (inf, bar, loc) => { const t0 = now(), T = paced(ms) * 0.9; stop = loop((t) => pic.draw(Math.max(0, 1 - (t - t0) / T), t - t0)); scene.replaceChildren(head, pic.el, start.length > 8 ? '' : tiles(), bar, inf, loc); } }); // à plus de 8, les prénoms sont sur les téléphones
      stop(); if (!ctx.alive) return [];
      const right = [...got].filter(([, a]) => a.k === good).sort((x, y) => x[1].t - y[1].t), pts = (i) => (i === 0 && !slow() ? 3 : 2);
      right.forEach(([q, a], i) => { score.set(q, (score.get(q) || 0) + pts(i)); nailed(q, a.t); });
      pause('Regarde l’écran'); right.length ? sfx.ok() : sfx.bad();
      scene.replaceChildren(head, h('div.anim-pop', avatar(p, 190)), banner(say('C’était {0} !', p.name)), found(right, (q, a, i) => `+${pts(i)}`));
      await ctx.wait(calm(2600)); if (!ctx.alive) return [];
    }
    return finScore(score);
  }

  // 🎣 La pêche : un seul bouchon pour tous, le vrai plongeon est le même pour tout le monde
  async function peche() {
    const start = here(), score = new Map(), ROUNDS = 5, size = start.length > 8 ? 40 : 60;
    for (let r = 0; r < ROUNDS; r++) {
      const cork = h('div.cork', h('div', { html: BOUCHON })), f = field({ class: 'peche' }, h('span.sun', '🌤️'), cork, h('div.water')), bank = new Map(start.map((p) => [p, h('span.one', h('span.fish', '🎣'), avatar(p, size))]));
      const head = h('p.faint', `🎣 Manche ${r + 1} sur ${ROUNDS}`), msg = h('div.big-msg', 'Attendez que ça morde…');
      scene.replaceChildren(head, msg, f, h('div.fete-tally', [...bank.values()]), localPads());
      padState({ phase: 'play', label: '🎣 Tire quand il plonge !' });
      const early = new Set(), times = new Map(); let dive = 0;
      k.tap((p, age) => {
        if (!bank.has(p) || early.has(p) || times.has(p)) return;
        if (!dive || now() - age < dive) { early.add(p); p.st.outs++; bank.get(p).classList.add('off'); bank.get(p).firstChild.textContent = '💨'; sfx.bad(); k.note(p, '💨 Trop tôt ! Il s’est enfui', 150); return; }
        times.set(p, (now() - age - dive) * (p.help ? 0.6 : 1)); sfx.pop(); k.note(p, '🐟 Tu l’as !', 40);
      });
      const all = () => left(start).every((p) => early.has(p) || times.has(p)), rest = async (ms) => { await until(all, ms); return ctx.alive; };
      if (!await rest(calm(rnd(1400, 2600)))) return [];
      for (let i = rnd(r ? 1 : 0, Math.min(4, 1 + r)); i > 0 && !all(); i--) {
        // fausse touche : il s'enfonce à moitié, une ou deux fois
        for (let j = rnd(1, 2); j > 0; j--) { cork.style.transform = `translateY(${rnd(22, 38)}%)`; sfx.tick(); await ctx.wait(170); cork.style.transform = ''; await ctx.wait(190); if (!ctx.alive) return []; }
        if (!await rest(calm(rnd(700, 2300)))) return [];
      }
      if (!all()) {
        dive = now(); f.classList.add('dive'); cork.style.transform = 'translateY(190%)'; f.append(h('span.plouf', '💦')); sfx.go();
        await until(all, calm(1600, 1.8)); if (!ctx.alive) return [];
        await ctx.wait(LATE);
      }
      k.tap(null); if (!ctx.alive) return [];
      const got = [...times].sort((a, b) => a[1] - b[1]), pts = (i) => (slow() ? 2 : Math.max(1, 3 - i)), fish = shuffle(POISSONS);
      got.forEach(([p], i) => { score.set(p, (score.get(p) || 0) + pts(i)); bank.get(p).firstChild.textContent = i ? fish[i % fish.length] : '🐋'; bank.get(p).classList.add('got'); });
      start.forEach((p) => { if (!times.has(p) && !early.has(p)) { bank.get(p).classList.add('off'); bank.get(p).firstChild.textContent = '💤'; } });
      pause('Regarde l’écran'); got.length ? sfx.ok() : sfx.bad();
      msg.textContent = got.length ? say('{0} sort le plus gros poisson !', got[0][0].name) : 'Personne n’a rien attrapé !';
      scene.append(chips(got.slice(0, 8).map(([p], i) => chip(p, `+${pts(i)}`))));
      await ctx.wait(calm(2300)); if (!ctx.alive) return [];
    }
    return finScore(score);
  }

  return { soleil, saute, corde, tour, chaises, sol, bouteille, oeuf, taupe, chifoumi, gobelet, duel, tarte, fleches, foule, deforme: mystere, peche };
}
