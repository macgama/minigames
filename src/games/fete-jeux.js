/**
 * Mode Fête : versions grand écran de jeux du catalogue qui se jouaient à un, à deux ou en se passant un téléphone.
 * Même identifiant et même nom que le jeu d'origine. jeux(k) reçoit les mêmes outils que fete-epreuves.js.
 * Règle commune : tout le monde joue à chaque manche, et l'écran montre toujours où on en est.
 * Un secret (mot, rôle, dés) ne s'affiche que sur le téléphone concerné : ask({ out }), ask({ labels }) ou pause(texte, per).
 */
import { cueOf } from './fete-regard.js';
import { h } from '../core/dom.js';
import { sfx, vibrate } from '../core/sfx.js';
import { ROUGE, BLEU, VERT, JAUNE, SUR_JAUNE, INKS } from '../data/encres.js';
import { avatar, chip, chips, faces, faceOf, mix, names, say, ptsTxt } from './fete-ui.js';
import { sumoBody, bike, stageScene, lineup, liarScene, museum, villageScene, campScene, auctionScene, tavern, dieArt, islandScene, vault, seaScene, fleetLine } from './fete-decors-jeux.js';
import { essaiBoard, essaiCard } from './essais.js';
import { WORDS as MIMES } from './mime-express.js';
import { WORDS as QUI } from './qui-suis-je.js';
import { WORDS as DESSINS } from './qui-a-dessine.js';
import { CARDS } from './mots-interdits.js';
import { THEMES } from './bombe-patate.js';
import { PAIRS } from './menteur-express.js';
import { LOTS } from './encheres-folles.js';

/** phone : il faut au moins un téléphone. min : joueurs nécessaires. */
export const EPREUVES_JEUX = [
  { id: 'dernier-debout', icon: '🤼', name: 'Le Dernier Debout', how: 'Ton sumo tourne sur lui-même : tape pour foncer là où il regarde. Pousse les autres hors du cercle, qui rétrécit !', min: 2 },
  { id: 'ligne-rouge', icon: '🏍️', name: 'Ligne Rouge', how: 'Ta moto laisse un mur derrière elle. Tourne à gauche ou à droite avec ton téléphone et ne touche aucun mur. Le dernier en vie gagne. 2 manches.', phone: true },
  { id: 'mime-express', icon: '🎭', name: 'Mime Express', how: 'Ceux qui miment lisent le mot sur leur téléphone et le miment sans parler. Les autres choisissent la bonne réponse. Chacun mime à son tour.', min: 2, phone: true },
  { id: 'mots-interdits', icon: '🤐', name: 'Mots Interdits', how: 'Fais deviner le mot écrit sur ton téléphone, à voix haute, sans dire les mots interdits. Les autres choisissent la bonne réponse. Chacun son tour.', min: 2, phone: true },
  { id: 'qui-suis-je', icon: '🤔', name: 'Qui suis-je ?', how: 'Tout le monde sait qui tu es, sauf toi ! Pose des questions, les autres répondent par oui ou non. Puis choisis la bonne réponse. Chacun son tour.', min: 2, phone: true },
  { id: 'menteur-express', icon: '🤥', name: 'Menteur Express', how: 'Tout le monde répond à la même question par un nombre, sauf un intrus qui a reçu une autre question. Regardez les réponses, débattez, puis votez. 3 manches.', min: 3, phone: true },
  { id: 'qui-a-dessine', icon: '🎨', name: 'Qui a dessiné ça ?', how: 'Tout le monde dessine le même sujet sur son téléphone, et les dessins apparaissent en direct sans nom. Votez pour le meilleur, puis trouvez qui l’a dessiné !', min: 3, phone: true },
  { id: 'loup-garou', icon: '🐺', name: 'Loup-Garou Express', how: 'Ton rôle secret est sur ton téléphone. La nuit, les loups choisissent une victime. Le jour, on débat et on vote. Le village gagne s’il élimine tous les loups.', min: 5, phone: true },
  { id: 'bombe-patate', icon: '🧨', name: 'Bombe Patate', how: 'Si tu as la bombe, dis à voix haute un mot du thème affiché, puis tape pour la passer. Ne l’aie pas en main quand elle explose ! 4 explosions.', min: 2 },
  { id: 'encheres-folles', icon: '🔨', name: 'Enchères Folles', how: 'Tu as 1000 pièces. À chaque caisse mystère, mise en secret : la plus haute mise l’emporte et paie. Trésor ou arnaque ? Le plus riche après 4 caisses gagne.', min: 2 },
  { id: 'de-menteur', icon: '🎲', name: 'Dé Menteur', how: 'Tes dés sont cachés sur ton téléphone. L’annonce monte : « au moins 4 dés de ⚃ sur toute la table ». Dis « Menteur ! » dès qu’elle devient fausse, mais pas avant. Bluffer est permis ! 3 manches.', min: 2, phone: true },
  { id: 'nombre-mystere', icon: '🔢', name: 'Nombre Mystère', how: 'Un nombre est caché. Tout le monde propose le sien en même temps, puis l’écran resserre les limites. Le plus proche marque 1 point, celui qui le trouve 5.' },
  { id: 'code-secret', icon: '🔐', name: 'Code Secret', how: 'Trouvez le code de 4 couleurs différentes. Chaque joueur a son tableau à l’écran : ✅ bien placée, 🟡 mal placée. Servez-vous aussi des essais des autres !' },
  { id: 'bataille-navale', icon: '🚢', name: 'Bataille Navale', how: 'Une flotte est cachée. Tout le monde tire en même temps sur une case : touché +2, et +2 de plus si le bateau coule. 7 salves.' },
];

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pickN = (arr, n) => shuffle(arr).slice(0, n);
const now = () => performance.now();
const DE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
const FOUR = [{ c: ROUGE, s: '▲' }, { c: BLEU, s: '◆' }, { c: JAUNE, f: SUR_JAUNE, s: '●' }, { c: VERT, s: '■' }];
/** Couleurs d'une liste de réponses de longueur quelconque. */
const tint = (list) => list.map((t, i) => ({ t, c: FOUR[i % 4].c, f: FOUR[i % 4].f }));
/** Questions à réponse chiffrée du jeu, et quelques autres : [question de tous, question de l'intrus]. */
const CHIFFRES = [
  ...PAIRS.filter((p) => p.every((q) => /^(Combien|À quel âge)/.test(q) && !/^Combien de temps/.test(q))),
  ['Combien de fois as-tu déménagé ?', 'Combien de fois as-tu pris l’avion ?'],
  ['Combien de parts de pizza peux-tu manger ?', 'Combien de crêpes peux-tu manger ?'],
  ['Combien de personnes y a-t-il dans ta famille proche ?', 'Combien de vrais amis as-tu ?'],
  ['Combien de films regardes-tu par mois ?', 'Combien de fois par mois manges-tu au restaurant ?'],
  ['À quel âge as-tu appris à nager ?', 'À quel âge as-tu appris à faire du vélo ?'],
  ['Combien de minutes dure ta douche ?', 'Combien de minutes te faut-il pour te lever le matin ?'],
  ['Combien de tee-shirts as-tu ?', 'Combien de livres as-tu chez toi ?'],
  ['Quelle note sur 10 donnes-tu à ta cuisine ?', 'Quelle note sur 10 donnes-tu à ta façon de chanter ?'],
  ['Quelle note sur 10 donnes-tu à ton courage ?', 'Quelle note sur 10 donnes-tu à ta patience ?'],
  ['Combien de messages envoies-tu par jour ?', 'Combien de fois par jour ouvres-tu le frigo ?'],
  ['Combien de kilomètres peux-tu courir ?', 'Combien de pompes peux-tu faire ?'],
  ['Combien de chansons connais-tu par cœur ?', 'Combien de numéros de téléphone connais-tu par cœur ?'],
];

export function jeux(k) {
  const { ctx, scene, players, padState, pause, banner, localPads, fin, finScore, calm, slow, timerBar, tilesGrid, byChoice, ask, askNumber, except, qText, pickNew } = k;
  const here = () => { const l = [...players.values()].filter((p) => !p.gone); return l.length ? l : [...players.values()]; };
  const remote = () => here().filter((p) => !p.local);
  const left = (list) => list.filter((p) => !p.gone);
  const head = (txt) => h('p.faint', txt);
  const muted = (txt) => h('p.muted', { style: { textAlign: 'center', maxWidth: '760px', margin: 0 } }, txt);
  const board = () => { const s = new Map(); return { s, add: (p, n) => s.set(p, (s.get(p) || 0) + n) }; };
  const loop = (fn) => { let raf = 0, on = true, t0 = now(); const f = () => { if (!on) return; const t = now(); fn(t, Math.min(0.05, (t - t0) / 1000)); t0 = t; raf = requestAnimationFrame(f); }; f(); const stop = () => { on = false; cancelAnimationFrame(raf); }; ctx.onCleanup(stop); return stop; };
  const until = async (cond, ms) => { const t0 = now(); while (ctx.alive && !cond() && now() - t0 < ms) await ctx.wait(80); };
  const face = (p, size) => h('span.fete-pawn', avatar(p, size));
  const noPhone = async () => { scene.replaceChildren(banner('📱'), muted('Cette épreuve se joue sur les téléphones : aucun téléphone n’est connecté, on passe.')); await ctx.wait(2500); return fin(() => null, () => ''); };
  const playerTiles = (list) => list.map((p) => ({ t: p.name, s: p.emoji, c: k.darker(p.color), p: p.id }));
  /** Réponse la plus votée ; à égalité, au hasard (tie : null). */
  const topVote = (got, tie = false) => {
    const n = new Map(); got.forEach((a) => n.set(a.k, (n.get(a.k) || 0) + 1));
    const max = Math.max(0, ...n.values()), best = [...n].filter(([, v]) => v === max).map(([x]) => x);
    return !best.length || (tie && best.length > 1) ? null : best[rnd(0, best.length - 1)];
  };

  // 🤼 Le dernier debout : sumos dans un cercle qui rétrécit
  async function sumo() {
    const start = here(), n = start.length, R = n > 8 || slow() ? 2 : 3, { s: score, add } = board();
    for (let r = 0; r < R; r++) {
      const list = left(start), out = []; if (list.length < 2) break;
      const SIZE = list.length > 10 ? 44 : list.length > 5 ? 56 : 72, ring = h('div.fa-ring'), arena = h('div.fa-arena.sumo', h('i.mat'), h('i.lampion.l'), h('i.lampion.r'), ring), msg = h('div.big-msg', '🤼');
      const S = new Map(list.map((p, i) => {
        const a = (i / list.length) * 2 * Math.PI, el = face(p, Math.round(SIZE * 0.84)), dir = h('i.dir', '➤'), body = sumoBody(p), box = h('div.sumo-p', { style: { '--z': `${SIZE}px` } }, body, el, dir); arena.append(box);
        return [p, { x: Math.cos(a) * 0.62, y: Math.sin(a) * 0.62, vx: 0, vy: 0, a: a + Math.PI, spin: (i % 2 ? 1 : -1) * 2.5, box, dir, body, rest: 0, dash: 0 }];
      }));
      scene.replaceChildren(head(`🤼 Manche ${r + 1} sur ${R}`), msg, arena, localPads());
      const half = () => arena.clientHeight / 2 || 250;
      let rad = 0.96, on = false; const T = calm(38);
      const draw = () => {
        const H = half(), W = arena.clientWidth / 2; ring.style.width = ring.style.height = `${rad * 2 * H}px`;
        S.forEach((o) => { o.box.style.transform = `translate(${W + o.x * H - SIZE / 2}px, ${H + o.y * H - SIZE / 2}px)`; o.dir.style.transform = `rotate(${o.a}rad) translateX(${SIZE * 0.84}px)`; o.body.style.transform = `rotate(${o.a}rad)`; });
      };
      let t0 = 0;
      const stop = loop((t, dt) => {
        if (on) {
          const age = (t - t0) / 1000, m = SIZE / half(); rad = Math.max(0.02, 0.96 - 0.94 * (age / T));
          const live = [...S].filter(([p]) => !out.includes(p));
          for (const [, o] of live) { if (o.dash > 0) o.dash -= dt; else o.a += o.spin * dt / (slow() ? 1.6 : 1); o.x += o.vx * dt; o.y += o.vy * dt; const f = Math.exp(-2.6 * dt); o.vx *= f; o.vy *= f; }
          for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
            const a = live[i][1], b = live[j][1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01; if (d >= m) continue;
            const nx = dx / d, ny = dy / d, push = (m - d) / 2; a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
            const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (rel <= 0) continue;
            const im = rel * 1.12; a.vx -= im * nx * 0.75; a.vy -= im * ny * 0.75; b.vx += im * nx; b.vy += im * ny; if (rel > 0.5) sfx.tap?.();
          }
          const fallen = live.filter(([, o]) => Math.hypot(o.x, o.y) > rad + m * 0.2);
          // le dernier ne tombe pas : s'ils sortent ensemble, le plus près du bord passe devant
          fallen.sort((a, b) => Math.hypot(b[1].x, b[1].y) - Math.hypot(a[1].x, a[1].y)).forEach(([p, o]) => {
            if (list.length - out.length <= 1) return;
            out.push(p); p.st.outs++; sfx.bad(); k.note(p, '💦 Dehors !', 200); o.box.classList.add('off'); msg.replaceChildren(...mix('💦 {0} {1}, dehors !', ...faceOf(p, 44)));
          });
        }
        draw();
      });
      padState({ phase: 'countdown' }); await ctx.countdown(); if (!ctx.alive) return [];
      padState({ phase: 'play', label: '🤼 Tape pour foncer !' }); on = true; t0 = now();
      k.tap((p, age) => { const o = S.get(p), t = now(); if (!o || out.includes(p) || t < o.rest) return; o.rest = t + (p.help ? 320 : 480); o.dash = 0.28; const v = p.help ? 2.1 : 1.75, a = o.a - (o.spin * age) / 1000 / (slow() ? 1.6 : 1); /* direction visée au moment du toucher */ o.vx += Math.cos(a) * v; o.vy += Math.sin(a) * v; sfx.tick(); });
      await until(() => list.length - out.length <= 1, (T + 4) * 1000);
      k.tap(null); on = false; stop(); if (!ctx.alive) return [];
      const last = list.filter((p) => !out.includes(p));
      out.forEach((p, i) => add(p, i)); last.forEach((p) => add(p, list.length + 1)); // le vainqueur prend 2 points d'avance sur le deuxième
      pause('Regarde l’écran'); sfx.win(); msg.textContent = say('{0} reste debout !', names(last));
      await ctx.wait(calm(2400)); if (!ctx.alive) return [];
    }
    return finScore(score);
  }

  // 🏍️ Ligne rouge : toutes les motos sur le même terrain, deux boutons pour tourner
  async function motos() {
    const start = remote(); if (!start.length) return noPhone();
    const W = 80, H = 44, R = 2, { s: score, add } = board(), DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    for (let r = 0; r < R; r++) {
      const list = left(start); if (!list.length) break;
      const cv = h('canvas', { width: W * 12, height: H * 12 }), g = cv.getContext('2d'), arena = h('div.fa-arena.motos', cv), msg = h('div.big-msg', '🏍️');
      const grid = new Uint8Array(W * H), out = [], size = list.length > 8 ? 30 : 38;
      const B = new Map(list.map((p, i) => {
        const a = ((i + r * 0.5) / list.length) * 2 * Math.PI, x = Math.round(W / 2 + Math.cos(a) * W * 0.36), y = Math.round(H / 2 + Math.sin(a) * H * 0.34);
        // chacun part vers la droite de son rayon : personne ne fonce sur un autre au départ
        const tx = -Math.sin(a), ty = Math.cos(a), d = Math.abs(tx) > Math.abs(ty) ? (tx > 0 ? 0 : 2) : ty > 0 ? 1 : 3, moto = bike(p), el = h('div.rider', { style: { '--z': `${size}px` } }, moto, face(p, size)); arena.append(el);
        return [p, { x, y, d, turn: [], el, moto, rot: d * 90 }];
      }));
      const cell = (x, y, c) => { g.fillStyle = c; g.fillRect(x * 12, y * 12, 12, 12); g.fillStyle = 'rgba(255,255,255,.42)'; g.fillRect(x * 12 + 4, y * 12 + 4, 4, 4); };
      const brick = (x, y) => { g.fillStyle = (x + y) % 2 ? '#e8112d' : '#ffe600'; g.fillRect(x * 12, y * 12, 12, 12); };
      const place = () => B.forEach((b) => { b.moto.style.transform = `translate(-50%, -50%) rotate(${b.rot}deg)`; b.el.style.transform = `translate(${((b.x + 0.5) / W) * arena.clientWidth - size / 2}px, ${((b.y + 0.5) / H) * arena.clientHeight - size / 2}px)`; });
      scene.replaceChildren(head(`🏍️ Manche ${r + 1} sur ${R}`), msg, arena); place();
      padState({ phase: 'mini', game: 'guidon', r: Math.random().toString(36).slice(2, 8), wait: 1 });
      await ctx.countdown(); if (!ctx.alive) return [];
      k.live((p, m) => { const b = B.get(p); if (b && (m.d === 1 || m.d === -1) && b.turn.length < 2) b.turn.push(m.d); });
      const alive = () => list.filter((p) => !out.includes(p)), t0 = now(); let wall = 0;
      const crash = (p) => { out.push(p); p.st.outs++; const b = B.get(p); b.el.classList.add('off'); k.note(p, '💥 Accident !', 250); sfx.boom(); msg.replaceChildren(...mix('💥 {0} {1} a percuté un mur !', ...faceOf(p, 44))); };
      while (alive().length > (list.length > 1 ? 1 : 0)) {
        const age = (now() - t0) / 1000; if (age > 90) break;
        const heads = new Map(), hit = [];
        for (const p of alive()) {
          const b = B.get(p); grid[b.y * W + b.x] = 1; cell(b.x, b.y, p.color);
          const turn = b.turn.shift() || 0; b.d = (b.d + turn + 4) % 4; b.rot += turn * 90; const nx = b.x + DIR[b.d][0], ny = b.y + DIR[b.d][1];
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || grid[ny * W + nx]) { hit.push(p); continue; }
          b.x = nx; b.y = ny; const key = ny * W + nx; if (heads.has(key)) hit.push(p, heads.get(key)); else heads.set(key, p);
        }
        // les bords se referment après 25 s : la manche ne s'éternise pas
        if (age > 25 && age - 25 > wall * 1.6 && wall < H / 2) { for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (x === wall || y === wall || x === W - 1 - wall || y === H - 1 - wall) { grid[y * W + x] = 1; brick(x, y); } wall++; }
        [...new Set(hit)].filter((p) => !out.includes(p)).forEach(crash); place();
        await ctx.wait(calm(Math.max(62, 105 - age), 1.7)); if (!ctx.alive) return [];
      }
      k.live(null); const last = alive();
      out.forEach((p, i) => add(p, i + 1)); last.forEach((p) => add(p, list.length + 2));
      pause('Regarde l’écran'); if (last.length) { sfx.win(); msg.textContent = say('{0} reste en piste !', names(last)); }
      await ctx.wait(calm(2400)); if (!ctx.alive) return [];
    }
    return finScore(score, (p, n) => (p.local ? '📱 il faut un téléphone' : ptsTxt(n)));
  }

  /**
   * Faire deviner : à chaque manche, un groupe a un rôle et l'autre a l'autre, et chacun passe par le premier.
   * deck() : [mot, texte secret] ; solo : le groupe est celui qui cherche (Qui suis-je ?), les autres savent.
   */
  async function deviner({ icon, look, key, words, secret, title, tip, hide = false }) {
    const start = remote(); if (!start.length) return noPhone();
    const order = shuffle(start), G = Math.min(4, order.length), groups = Array.from({ length: G }, (_, i) => order.filter((_, j) => j % G === i)), { s: score, add } = board();
    const list = pickNew(key, words, G);
    for (let r = 0; r < G; r++) {
      const group = left(groups[r]), others = left(here()).filter((p) => !groups[r].includes(p)); if (!group.length || !others.length) continue;
      const w = list[r], name = (x) => x.w || x, knows = hide ? others : group, seek = hide ? group : others;
      const opts = shuffle([w, ...pickN(words.filter((x) => name(x) !== name(w)), 5)]), good = opts.indexOf(w), choices = tint(opts.map(name));
      const cue = say(hide ? 'Regardez tous votre téléphone : {0} pour répondre, les autres pour le secret' : 'Regardez tous votre téléphone : {0} pour le mot secret, les autres pour répondre', names(group));
      const got = await ask({ cue, label: hide ? `${icon} Qui es-tu ?` : `${icon} Quel est le mot ?`, choices, ms: 45000, fixed: true, only: seek, out: Object.fromEntries(knows.map((p) => [p.id, secret(w)])),
        draw: (info, bar, loc) => scene.replaceChildren(head(`${icon} Manche ${r + 1} sur ${G}`), banner(say(title, names(group))), stageScene(look, group), muted(tip), tilesGrid(choices), bar, info, loc) });
      if (!ctx.alive) return [];
      const right = [...got].filter(([, a]) => a.k === good).sort((a, b) => a[1].t - b[1].t);
      right.forEach(([p, a], i) => { add(p, slow() || i < 3 ? 3 : 2); p.st.right++; p.st.time += a.t; });
      const gain = !right.length ? 0 : right.length * 2 >= seek.length ? 3 : 1;
      if (gain) knows.forEach((p) => add(p, hide ? 1 : gain));
      pause('Regarde l’écran'); right.length ? sfx.ok() : sfx.bad();
      scene.replaceChildren(banner('C’était :'), stageScene(look, group, name(w)), tilesGrid(choices, good, byChoice(got, choices.length)), right.length ? chips([...right.map(([p], i) => chip(p, slow() || i < 3 ? '+3' : '+2')), ...(hide ? [] : knows.map((p) => chip(p, `${icon} +${gain}`)))]) : h('p', 'Personne n’a trouvé 😅'));
      await ctx.wait(calm(3600)); if (!ctx.alive) return [];
    }
    return finScore(score);
  }
  const mimes = () => deviner({ icon: '🎭', look: 'theatre', key: 'fete:mime', words: k.friends() ? [...MIMES.classic, ...MIMES.films] : [...MIMES.enfants, ...MIMES.classic], secret: (w) => `🎭 Mime : ${w}`, title: 'À {0} de mimer !', tip: '🤫 Interdit de parler ! Les autres répondent sur leur téléphone.' });
  const interdits = () => deviner({ icon: '🤐', look: 'plateau', key: 'fete:interdits', words: CARDS, secret: (c) => `🗣️ ${c.w} · 🚫 ${c.f.join(', ')}`, title: 'À {0} de faire deviner !', tip: '🚫 Sans dire les mots interdits, ni un mot de la même famille.' });
  const quiSuisJe = () => deviner({ icon: '🤔', look: 'cabaret', key: 'fete:qui', hide: true, words: k.friends() ? QUI.celebres : [...QUI.celebres.slice(0, 40), ...QUI.animaux], secret: (w) => `🤫 La réponse : ${w}`, title: 'Qui est {0} ?', tip: 'Pose des questions à voix haute : les autres répondent seulement par oui ou non.' });

  // 🤥 Menteur express
  async function menteur() {
    const { s: score, add } = board(), start = remote(); if (start.length < 3) return noPhone();
    const R = 3, liars = shuffle(start), qs = pickNew('fete:menteur', CHIFFRES, R);
    for (let r = 0; r < R; r++) {
      const list = left(start), liar = left(liars.slice(r % liars.length))[0] || list[0]; if (list.length < 3) break;
      const [truth, lie] = qs[r];
      const got = await askNumber({ cue: 'Regarde ton téléphone : ta question est dessus !', label: truth, labels: { [liar.id]: lie }, only: list, ms: 22000, draw: (info, bar) => scene.replaceChildren(head(`🤥 Manche ${r + 1} sur ${R}`), banner('Répondez en secret sur votre téléphone'), lineup(list, () => '?'), muted('Un intrus parmi vous a reçu une autre question… sans le savoir !'), bar, info) });
      if (!ctx.alive) return [];
      const seen = () => lineup(list, (p) => (got.has(p) ? String(got.get(p)) : '–'));
      const tiles = playerTiles(list), cut = Object.fromEntries(list.map((p, i) => [p.id, [i]]));
      const votes = await ask({ label: '🤥 Qui est l’intrus ?', choices: tiles, cut, ms: 40000, fixed: true, draw: (info, bar, loc) => scene.replaceChildren(head('La question de tout le monde était :'), qText(truth, 34), seen(), muted('🗣️ Débattez, défendez-vous, puis votez !'), bar, info, loc) });
      if (!ctx.alive) return [];
      const k0 = list.indexOf(liar), right = [...votes].filter(([p, a]) => a.k === k0 && p !== liar).map(([p]) => p), caught = topVote(votes, true) === k0;
      right.forEach((p) => add(p, 2)); if (!caught) { add(liar, 3); liar.st.hits++; } else liar.st.outs++;
      pause('Regarde l’écran'); caught ? sfx.ok() : sfx.bad();
      scene.replaceChildren(banner(say('L’intrus était {0} !', liar.name)), liarScene(liar), muted('Sa question était :'), qText(lie, 28), chips([...right.map((p) => chip(p, '🕵️ +2')), ...(caught ? [] : [chip(liar, '🤥 +3')])]));
      await ctx.wait(calm(5000)); if (!ctx.alive) return [];
    }
    return finScore(score);
  }

  // 🎨 Qui a dessiné ça ? : dessins en direct, sans nom
  async function dessin() {
    const start = shuffle(remote()), INKD = ['#14172e', ROUGE, BLEU, VERT, JAUNE]; if (start.length < 3) return noPhone();
    const { s: score, add } = board(), subject = pickNew('fete:dessin', DESSINS, 1)[0], n = start.length, cols = n <= 4 ? n : n <= 8 ? 4 : n <= 10 ? 5 : 6, ms = calm(40000, 1.4), lines = Math.ceil(n / cols);
    const pics = new Map(start.map((p) => { const c = h('canvas', { width: 320, height: 320 }), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 320, 320); g.lineCap = g.lineJoin = 'round'; g.lineWidth = 9; return [p, { c, g }]; }));
    const gallery = (extra = () => '', frame = () => '#ffc928') => h('div.fd-gallery', { style: { '--n': cols, '--h': `${lines > 2 ? 12 : lines > 1 ? 21 : 38}vh` } }, start.map((p, i) => h('div.one', { style: { '--pc': frame(p) } }, pics.get(p).c, h('span', { translate: 'no' }, extra(p, i) || String(i + 1)))));
    const wall = (...a) => museum(gallery(...a));
    scene.replaceChildren(banner('🎨 Dessinez :'), h('div.big-msg', subject), muted('Sur votre téléphone. Les dessins apparaissent ici, sans nom !'));
    padState({ phase: 'pause', text: `🎨 Dessine : ${subject}`, cue: cueOf({ phase: 'mini', game: 'dessin' }) }); await ctx.wait(calm(2600)); if (!ctx.alive) return [];
    padState({ phase: 'mini', game: 'dessin', r: Math.random().toString(36).slice(2, 8), t: subject, ms });
    k.live((p, m) => {
      const d = pics.get(p); if (!d) return; const { g } = d;
      if (m.x) { g.fillStyle = '#fff'; g.fillRect(0, 0, 320, 320); return; }
      if (!Array.isArray(m.s)) return; const pts = m.s.map(Number); if (pts.some((x) => !Number.isFinite(x))) return;
      g.strokeStyle = INKD[pts[0]] || INKD[0]; g.beginPath(); g.moveTo(pts[1], pts[2]); for (let i = 1; i + 1 < pts.length; i += 2) g.lineTo(pts[i] + (pts.length === 3 ? 0.1 : 0), pts[i + 1]); g.stroke();
    });
    scene.replaceChildren(h('div.big-msg', subject), timerBar(ms), wall());
    await ctx.wait(ms + 500); k.live(null); if (!ctx.alive) return [];
    const nums = tint(start.map((_, i) => `Dessin ${i + 1}`));
    const votes = await ask({ label: '🎨 Le meilleur dessin ?', choices: nums, cut: Object.fromEntries(start.map((p, i) => [p.id, [i]])), ms: 16000, draw: (info, bar, loc) => scene.replaceChildren(banner('Votez pour le meilleur !'), wall(), bar, info, loc) });
    if (!ctx.alive) return [];
    const by = byChoice(votes, n); by.forEach((l, i) => l.length && add(start[i], l.length));
    const best = topVote(votes), k0 = best ?? rnd(0, n - 1), artist = start[k0], sus = shuffle([artist, ...pickN(start.filter((p) => p !== artist), 3)]), rest = here().filter((p) => p !== artist);
    const got = await ask({ label: '🕵️ Qui a dessiné ça ?', choices: playerTiles(sus), ms: 12000, only: rest, out: { [artist.id]: '🤫 C’est ton dessin ! Ne dis rien…' }, draw: (info, bar, loc) => scene.replaceChildren(banner(`🕵️ Qui a fait le dessin ${k0 + 1} ?`), museum(h('div.fd-gallery', { style: { '--n': 1, '--h': '40vh', '--pc': '#ffc928' } }, h('div.one', pics.get(artist).c))), bar, info, loc) });
    if (!ctx.alive) return [];
    const right = [...got].filter(([, a]) => sus[a.k] === artist).map(([p]) => p); right.forEach((p) => add(p, 1));
    pause('Regarde l’écran'); sfx.win();
    scene.replaceChildren(banner(say('C’est {0} !', artist.name)), wall((p, i) => [avatar(p, 34), ' ', p.name, by[i].length ? ` · ${'❤️'.repeat(Math.min(6, by[i].length))}` : ''], (p) => p.color), right.length ? chips(right.map((p) => chip(p, '🕵️ +1'))) : '');
    await ctx.wait(calm(6000)); if (!ctx.alive) return [];
    return finScore(score, (p, v) => ptsTxt(v));
  }

  // 🐺 Loup-garou : tous les téléphones agissent la nuit, pour ne trahir personne
  async function loups() {
    const start = remote(); if (start.length < 5) return noPhone();
    const deal = shuffle(start), nW = start.length < 8 ? 1 : start.length < 12 ? 2 : 3, wolves = deal.slice(0, nW), seer = deal[nW], dead = [];
    const role = (p) => (wolves.includes(p) ? '🐺 loup-garou' : p === seer ? '🔮 voyante' : '🧑‍🌾 villageois');
    const alive = () => start.filter((p) => !dead.includes(p) && !p.gone), pack = () => alive().filter((p) => wolves.includes(p));
    const village = (night) => villageScene(start, { night, off: (p) => dead.includes(p) || p.gone, role: (p) => (dead.includes(p) ? role(p) : '') });
    pause('🧑‍🌾 Tu es villageois : démasque les loups !', { [seer.id]: '🔮 Tu es la voyante : chaque nuit, tu découvres un joueur', ...Object.fromEntries(wolves.map((w) => [w.id, nW > 1 ? `🐺 Tu es un loup, avec ${wolves.filter((x) => x !== w).map((x) => x.name).join(', ')}` : '🐺 Tu es le loup ! Ne te fais pas démasquer'])) }, 'Regarde ton téléphone : ton rôle secret est dessus !');
    scene.replaceChildren(banner('Regarde ton rôle en secret'), village(true), muted(`🐺 Loups cachés dans le village : ${nW}`));
    await ctx.wait(calm(7000)); if (!ctx.alive) return [];
    const kill = (p) => { dead.push(p); p.st.outs++; sfx.bad(); vibrate(200); };
    const over = () => !pack().length || pack().length * 2 >= alive().length;
    for (let day = 1; day <= 7 && !over(); day++) {
      const list = alive(), choices = playerTiles(list), W = pack();
      const night = await ask({ cue: 'Regarde ton téléphone : ta question de la nuit est dessus !', label: '😴 Qui soupçonnes-tu ?', labels: { ...Object.fromEntries(W.map((w) => [w.id, '🐺 Qui veux-tu dévorer ?'])), [seer.id]: '🔮 Qui veux-tu démasquer ?' }, cut: Object.fromEntries(W.map((w) => [w.id, W.map((x) => list.indexOf(x))])), choices, ms: 20000, fixed: true, only: list, out: except(list, '👻 Tu es un fantôme. Chut…'),
        draw: (info, bar) => scene.replaceChildren(head(`🌙 Nuit ${day}`), banner('Le village s’endort…'), village(true), muted('Tout le monde répond sur son téléphone, en silence.'), bar, info) });
      if (!ctx.alive) return [];
      const eaten = topVote(new Map([...night].filter(([p]) => W.includes(p)))), look = night.get(seer), fears = topVote(new Map([...night].filter(([p]) => !W.includes(p) && p !== seer)));
      const target = list[eaten ?? list.findIndex((p) => !W.includes(p))], known = look && list[look.k];
      pause('☀️ Le jour se lève', known ? { [seer.id]: `🔮 ${known.name} : ${wolves.includes(known) ? '🐺 C’est un loup !' : '😇 Pas un loup'}` } : undefined,
        dead.includes(seer) ? null : 'Regardez tous votre téléphone : la voyante y découvre un rôle'); // même si elle n'a rien demandé, pour ne pas la trahir
      kill(target);
      scene.replaceChildren(head(`☀️ Jour ${day}`), banner(say('Cette nuit, les loups ont dévoré {0}…', target.name)), village(false), fears == null ? '' : muted(say('🤔 Le village soupçonne surtout {0}.', list[fears].name)));
      await ctx.wait(calm(5000)); if (!ctx.alive) return [];
      if (over()) break;
      const now2 = alive();
      const votes = await ask({ label: '🗳️ Qui éliminer ?', choices: playerTiles(now2), ms: 60000, fixed: true, only: now2, out: except(now2, '👻 Regarde le débat'),
        draw: (info, bar) => scene.replaceChildren(head(`☀️ Jour ${day}`), banner('🗣️ Débattez, puis votez !'), village(false), muted('À égalité, personne n’est éliminé.'), bar, info) });
      if (!ctx.alive) return [];
      const v = topVote(votes, true); pause('Regarde l’écran');
      const by = byChoice(votes, now2.length), who = v == null ? null : now2[v];
      if (who) kill(who); else sfx.tick();
      scene.replaceChildren(banner(who ? say('Le village élimine {0} !', who.name) : 'Égalité : personne n’est éliminé'), who ? h('div.big-msg', role(who)) : '', chips(now2.map((p, i) => by[i].length && chip(p, ['🗳️ ', faces(by[i], 26)])).filter(Boolean)), village(false));
      await ctx.wait(calm(4600)); if (!ctx.alive) return [];
    }
    const wolfWin = pack().length > 0; if (wolfWin) sfx.bad(); else sfx.win();
    pause('Regarde l’écran');
    scene.replaceChildren(banner(wolfWin ? '🐺 Les loups gagnent !' : '🧑‍🌾 Le village gagne !'), villageScene(start, { night: wolfWin, off: (p) => dead.includes(p) || p.gone, role }), chips(start.filter((p) => wolves.includes(p) || p === seer).map((p) => chip(p, role(p)))));
    await ctx.wait(calm(4500)); if (!ctx.alive) return [];
    return fin((p) => (start.includes(p) && wolves.includes(p) === wolfWin ? (dead.includes(p) || p.gone ? 1 : 2) : null), (p) => (start.includes(p) ? `${role(p)}${dead.includes(p) ? ' 👻' : ''}` : '📱 il faut un téléphone'), wolfWin ? 'Les loups gagnent' : 'Le village gagne');
  }

  // 🧨 Bombe patate : dire un mot du thème, puis passer la bombe
  async function patate() {
    const start = shuffle(here()), boom = new Map(), R = 4, themes = pickNew('fete:patate', k.friends() ? THEMES.classic : THEMES.enfants, R);
    let i = rnd(0, start.length - 1);
    for (let r = 0; r < R; r++) {
      if (left(start).length < 2) break;
      const camp = campScene(start), bomb = camp.inner, who = h('div.big-msg');
      const next = (d) => { do i = (i + d) % start.length; while (start[i].gone); };
      if (start[i].gone) next(1);
      scene.replaceChildren(head(`🧨 Explosion ${r + 1} sur ${R}`), qText(themes[r], 52), camp.el, who, localPads());
      padState({ phase: 'countdown' }); await ctx.countdown(); if (!ctx.alive) return [];
      const end = now() + calm(rnd(13000, 30000)), t0 = now(); let got = 0;
      const give = () => { got = now(); const p = start[i]; who.replaceChildren(...mix('{0} {1}, vite, un mot !', ...faceOf(p, 60))); camp.give(i); padState({ phase: 'play', label: 'Prépare ton mot…', per: { [p.id]: '🧨 Dis un mot, puis TAPE !' }, out: Object.fromEntries(start.filter((q) => q !== p).map((q) => [q.id, '🧨 Prépare ton mot…'])) }); };
      give();
      k.tap((p) => { if (p !== start[i] || now() - got < 700) return; sfx.pop(); next(1); give(); });
      while (ctx.alive && now() < end) { const f = (now() - t0) / (end - t0); bomb.style.transform = `scale(${1 + f * 0.25 + Math.random() * 0.12})`; sfx.tick(); if (start[i].gone) { next(1); give(); } await ctx.wait(Math.max(130, 620 - f * 480)); }
      k.tap(null); if (!ctx.alive) return [];
      const p = start[i]; boom.set(p, (boom.get(p) || 0) + 1); p.st.outs++; camp.boom(i); sfx.boom(); vibrate(200);
      pause('Regarde l’écran', { [p.id]: '💥 Elle a explosé sur toi !' }); who.replaceChildren(...mix('💥 {0} {1} a explosé !', ...faceOf(p, 60)));
      next(1); await ctx.wait(calm(2600)); if (!ctx.alive) return [];
    }
    return fin((p) => (start.includes(p) ? 10 - (boom.get(p) || 0) : null), (p) => (boom.get(p) ? '💥'.repeat(boom.get(p)) : '🛡️ jamais explosé'));
  }

  // 🔨 Enchères folles
  async function encheres() {
    const start = here(), cash = new Map(start.map((p) => [p, 1000])), won = new Map(start.map((p) => [p, 0])), R = 4, lots = pickNew('fete:encheres', LOTS, R);
    const purse = (p) => `${cash.get(p)}${won.get(p) ? ` + 📦 ${won.get(p)}` : ''}`;
    for (let r = 0; r < R; r++) {
      const [hint, what, value] = lots[r], mid = Math.random() < 0.25 ? rnd(250, 700) : Math.max(60, value * (0.75 + Math.random() * 0.5)), lo = Math.round((mid * 0.6) / 10) * 10, hi = Math.round((mid * 1.4) / 10) * 10;
      const got = await askNumber({ label: '🔨 Ta mise ?', labels: Object.fromEntries(start.map((p) => [p.id, `🔨 Ta mise ? Il te reste ${cash.get(p)} 🪙`])), ms: 22000, draw: (info, bar, loc) => scene.replaceChildren(head(`🔨 Caisse ${r + 1} sur ${R}`), qText(hint, 40), muted(`🧐 L’expert l’estime entre ${lo} et ${hi} 🪙… mais il se trompe parfois.`), auctionScene(start, { hint, tag: purse }), bar, info, loc) });
      if (!ctx.alive) return [];
      const bids = [...got].map(([p, v]) => [p, Math.min(cash.get(p) ?? 0, Math.max(0, Math.round(v)))]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]); // à égalité, la première mise envoyée
      pause('Regarde l’écran'); const best = bids[0];
      const bid = new Map(bids);
      scene.replaceChildren(qText(hint, 34), best ? h('div.big-msg', mix('{0} {1} l’emporte !', ...faceOf(best[0], 64))) : banner('Personne n’a misé !'), auctionScene(start, { hint, tag: (p) => (bid.has(p) ? String(bid.get(p)) : '–'), win: best?.[0] }));
      sfx.go(); await ctx.wait(calm(2600)); if (!ctx.alive) return [];
      if (best) { cash.set(best[0], cash.get(best[0]) - best[1]); won.set(best[0], won.get(best[0]) + value); }
      const deal = best ? value - best[1] : 0; if (deal > 0) sfx.win(); else sfx.bad();
      scene.replaceChildren(muted('Dans la caisse, il y avait…'), qText(what, 44), auctionScene(start, { hint, open: what, price: `${value} 🪙`, tag: purse, win: best?.[0] }), best ? chips([chip(best[0], `${deal >= 0 ? '+' : '−'}${Math.abs(deal)} 🪙`)]) : '');
      await ctx.wait(calm(3800)); if (!ctx.alive) return [];
    }
    return fin((p) => (cash.has(p) ? cash.get(p) + won.get(p) : null), (p) => `${(cash.get(p) || 0) + (won.get(p) || 0)} 🪙`);
  }

  // 🎲 Dé menteur : l'annonce monte pour tout le monde, il faut l'arrêter au bon moment
  async function des() {
    const start = remote(); if (!start.length) return noPhone();
    const { s: score, add } = board(), R = 3;
    for (let r = 0; r < R; r++) {
      const list = left(start); if (!list.length) break;
      const D = list.length <= 4 ? 5 : list.length <= 8 ? 4 : 3, dice = new Map(list.map((p) => [p, Array.from({ length: D }, () => rnd(1, 6)).sort()])), f = rnd(1, 6);
      const total = [...dice.values()].flat().filter((x) => x === f).length, all = D * list.length, stop = new Map(), hand = (p) => dice.get(p).map((x) => DE[x]).join(' ');
      pause('🎲', Object.fromEntries(list.map((p) => [p.id, `🎲 Tes dés : ${hand(p)}`])), 'Regarde ton téléphone : tes dés sont dessus !');
      scene.replaceChildren(head(`🎲 Manche ${r + 1} sur ${R}`), banner(`${all} dés sont cachés`), tavern(list), muted('Regarde tes dés sur ton téléphone. Tu peux dire ce que tu as… ou mentir !'));
      await ctx.wait(calm(4500)); if (!ctx.alive) return [];
      let c = Math.max(1, Math.floor(all / 6) - 1);
      for (; c <= total + 3 && stop.size < list.length; c++) {
        const inn = list.filter((p) => !stop.has(p) && !p.gone); if (!inn.length) break;
        const got = await ask({ cue: 'Regarde ton téléphone : tes dés et ta réponse y sont !', label: '🎲', labels: Object.fromEntries(inn.map((p) => [p.id, `${hand(p)} · Au moins ${c} × ${DE[f]} ?`])), choices: [{ t: 'J’y crois', s: '👍', c: VERT }, { t: 'Menteur !', s: '🤥', c: ROUGE }], cols: 1, ms: 9000, only: inn, out: except(inn, '🤥 Tu as dit « Menteur ! »'),
          draw: (info, bar) => scene.replaceChildren(head(`🎲 Manche ${r + 1} sur ${R} · ${all} dés cachés`), banner('Au moins autant sur toute la table ?'), tavern(list, { claim: [c, f], tag: (p) => (stop.has(p) ? `🤥 ${stop.get(p)}` : '') }), bar, info) });
        if (!ctx.alive) return [];
        got.forEach((a, p) => { if (a.k === 1) stop.set(p, c); });
        pause('Regarde l’écran'); sfx.count(); await ctx.wait(500); if (!ctx.alive) return [];
      }
      const pts = (p) => { const v = stop.get(p); return !v || v <= total ? 0 : Math.max(1, 4 - (v - total)); };
      list.forEach((p) => pts(p) && add(p, pts(p)));
      pause('Regarde l’écran'); sfx.win();
      scene.replaceChildren(banner([`Il y en avait ${total}`, dieArt(f)]), tavern(list, { dice: (p) => dice.get(p), face: f, best: (p) => pts(p) === 3, tag: (p) => `${stop.has(p) ? `🤥 ${stop.get(p)}` : '👍'}${pts(p) ? ` +${pts(p)}` : ''}` }), muted(`Il fallait dire « Menteur ! » à ${total + 1}.`));
      await ctx.wait(calm(5200)); if (!ctx.alive) return [];
    }
    return finScore(score);
  }

  // 🔢 Nombre mystère
  async function mystere() {
    const { s: score, add } = board(), MAX = [100, 500];
    for (let r = 0; r < MAX.length; r++) {
      const n = rnd(2, MAX[r] - 1); let lo = 1, hi = MAX[r], hit = [];
      const isle = islandScene(MAX[r]);
      for (let e = 1; e <= 7 && !hit.length; e++) {
        const got = await askNumber({ label: `🔢 De ${lo} à ${hi}`, ms: 14000, draw: (info, bar, loc) => scene.replaceChildren(head(`🔢 Nombre ${r + 1} sur ${MAX.length} · essai ${e}`), banner(`Entre ${lo} et ${hi}`), isle.el, bar, info, loc) });
        if (!ctx.alive) return [];
        const ok = [...got].filter(([, v]) => v >= lo && v <= hi), d = Math.min(...ok.map(([, v]) => Math.abs(v - n)));
        hit = ok.filter(([, v]) => v === n).map(([p]) => p); const near = ok.filter(([, v]) => Math.abs(v - n) === d).map(([p]) => p);
        near.forEach((p) => add(p, hit.length ? 5 : 1));
        ok.forEach(([, v]) => { if (v < n) lo = Math.max(lo, v + 1); if (v > n) hi = Math.min(hi, v - 1); });
        pause('Regarde l’écran'); hit.length ? sfx.win() : sfx.ok();
        scene.replaceChildren(banner(hit.length ? say(hit.length > 1 ? '{0} ont trouvé !' : '{0} a trouvé !', names(hit)) : `Entre ${lo} et ${hi}`), isle.el, chips([...ok].sort((a, b) => a[1] - b[1]).map(([p, v]) => chip(p, `${v}${near.includes(p) ? (hit.length ? ' 🎯 +5' : ' +1') : ''}`))));
        isle.flags(ok); if (hit.length) isle.treasure(n); else isle.set(lo, hi);
        await ctx.wait(calm(hit.length ? 3200 : 2800)); if (!ctx.alive) return [];
        isle.flags([]);
      }
      if (!hit.length) { isle.treasure(n); scene.replaceChildren(banner(`C’était ${n} !`), isle.el); await ctx.wait(calm(2400)); if (!ctx.alive) return []; }
    }
    return finScore(score);
  }

  // 🔐 Code secret : une fiche par joueur, toujours à la même place, avec ses essais dans l'ordre
  async function code() {
    const start = here(), secret = pickN([0, 1, 2, 3, 4, 5], 4), R = 6, best = new Map(), tries = new Map(); let win = [];
    const check = (g) => { const ok = g.filter((c, i) => c === secret[i]).length, all = [0, 1, 2, 3, 4, 5].reduce((n, c) => n + Math.min(g.filter((x) => x === c).length, secret.includes(c) ? 1 : 0), 0); return [ok, all - ok]; };
    const tones = secret.map((c) => INKS[c][1]);
    const of = (p) => tries.get(p) || [], crowd = () => shown().length > 3, shown = () => [...players.values()].filter((p) => !p.gone || tries.has(p));
    // un essai manqué laisse une ligne vide : la ligne 3 est l'essai 3 pour tout le monde
    const sheets = (fresh = 0) => h('div', essaiBoard(shown().map((p) => essaiCard({ who: [avatar(p, crowd() ? 26 : 34), h('span.nom', { translate: 'no' }, p.name)], color: p.color, essais: of(p), rows: R, fresh: of(p)[fresh - 1] ? fresh : 0 }))), h('p.legende', '✅ bonne couleur bien placée · 🟡 bonne couleur mal placée'));
    const choices = INKS.map(([t, c, f]) => ({ t, c, f }));
    let r = 0;
    for (; r < R && !win.length; r++) {
      const got = await ask({ label: '🔐 4 couleurs, dans l’ordre', choices, count: 4, cols: 3, ms: 28000, tries: Object.fromEntries([...tries].map(([p, l]) => [p.id, l])), draw: (info, bar, loc) => scene.replaceChildren(head(`🔐 Essai ${r + 1} sur ${R}`), banner('Quel est le code ?'), vault(sheets(), { wide: crowd() }), bar, info, loc) });
      if (!ctx.alive) return [];
      const seen = [...got].map(([p, a]) => { const [ok, near] = check(a.k); return { p, g: a.k, ok, near, v: ok * 10 + near * 4 }; }).sort((a, b) => b.v - a.v);
      seen.forEach((x) => best.set(x.p, Math.max(best.get(x.p) || 0, x.v)));
      seen.forEach((x) => { if (!tries.has(x.p)) tries.set(x.p, []); tries.get(x.p)[r] = { g: x.g.map((c) => INKS[c][1]), ok: x.ok, near: x.near }; });
      win = seen.filter((x) => x.ok === 4).map((x) => x.p); win.forEach((p) => { p.st.right++; });
      pause('Regarde l’écran'); win.length ? sfx.win() : sfx.ok();
      scene.replaceChildren(banner(win.length ? say(win.length > 1 ? '{0} ont trouvé !' : '{0} a trouvé !', names(win)) : 'Pas encore…'), vault(sheets(r + 1), { wide: crowd(), ...(win.length ? { code: tones, open: true } : {}) }));
      await ctx.wait(calm(win.length ? 3400 : 4800)); if (!ctx.alive) return [];
    }
    if (!win.length) { scene.replaceChildren(banner('Le code était :'), vault(sheets(), { wide: crowd(), code: tones })); sfx.bad(); await ctx.wait(calm(3200)); if (!ctx.alive) return []; }
    return fin((p) => (!start.includes(p) ? null : win.includes(p) ? 1000 : best.get(p) || null), (p) => (win.includes(p) ? '🔓 trouvé !' : best.has(p) ? `✅ ${Math.floor(best.get(p) / 10)} au mieux` : '–'));
  }

  // 🚢 Bataille navale : une seule flotte, tout le monde tire
  async function navale() {
    const N = 6, R = 7, { s: score, add } = board(), ships = [], sea = new Array(N * N).fill(-1), shot = new Map();
    for (const len of [4, 3, 3, 2]) for (;;) {
      const v = rnd(0, 1), x = rnd(0, v ? N - 1 : N - len), y = rnd(0, v ? N - len : N - 1), at = Array.from({ length: len }, (_, i) => (y + (v ? i : 0)) * N + x + (v ? 0 : i));
      if (at.some((c) => sea[c] >= 0)) continue; at.forEach((c) => { sea[c] = ships.length; }); ships.push(at); break;
    }
    const name = (c) => `${'ABCDEF'[c % N]}${Math.floor(c / N) + 1}`, sunk = (s) => s.every((c) => shot.has(c));
    const map = (who = new Map(), all = false) => seaScene(N, { name, who, state: (c) => (shot.has(c) ? (sea[c] >= 0 ? (sunk(ships[sea[c]]) ? 'sunk' : 'hit') : 'miss') : ''), ships: ships.filter((s) => all || sunk(s)).map((at) => ({ at, sunk: sunk(at) })) });
    const fleet = () => fleetLine(ships.map((s) => [s.length, sunk(s)]));
    for (let r = 0; r < R && !ships.every(sunk); r++) {
      const got = await ask({ label: '🚢 Où tires-tu ?', choices: sea.map((_, c) => ({ t: name(c), c: BLEU })), cols: N, cut: { '*': [...shot.keys()] }, ms: 13000, draw: (info, bar) => scene.replaceChildren(head(`🚢 Salve ${r + 1} sur ${R}`), fleet(), map(), bar, info) });
      if (!ctx.alive) return [];
      const who = new Map(), was = ships.map(sunk); got.forEach((a, p) => { if (!who.has(a.k)) who.set(a.k, []); who.get(a.k).push(p); }); who.forEach((_, c) => shot.set(c, 1));
      const gain = new Map(); got.forEach((a, p) => { const s = sea[a.k]; if (s < 0) return; gain.set(p, sunk(ships[s]) && !was[s] ? 4 : 2); add(p, gain.get(p)); });
      pause('Regarde l’écran'); gain.size ? sfx.boom() : sfx.bad();
      scene.replaceChildren(banner(ships.some((s, i) => sunk(s) && !was[i]) ? '💥 Touché, coulé !' : gain.size ? '🔥 Touché !' : '💧 À l’eau…'), fleet(), map(who), gain.size ? chips([...gain].map(([p, v]) => chip(p, `+${v}`))) : '');
      await ctx.wait(calm(2600)); if (!ctx.alive) return [];
    }
    scene.replaceChildren(banner(ships.every(sunk) ? '⚓ Toute la flotte est coulée !' : 'La flotte était là :'), map(new Map(), true)); sfx.go();
    await ctx.wait(calm(2600)); if (!ctx.alive) return [];
    return finScore(score);
  }

  return { 'dernier-debout': sumo, 'ligne-rouge': motos, 'mime-express': mimes, 'mots-interdits': interdits, 'qui-suis-je': quiSuisJe, 'menteur-express': menteur, 'qui-a-dessine': dessin, 'loup-garou': loups, 'bombe-patate': patate, 'encheres-folles': encheres, 'de-menteur': des, 'nombre-mystere': mystere, 'code-secret': code, 'bataille-navale': navale };
}
