/** Jeux de capteurs du Mode Fête : suites tirées de la graine envoyée par le grand écran, donc identiques sur tous les téléphones. */
import { makeRng } from '../core/rng.js';

/** 🎂 Bougies de chaque gâteau. */
export const GATEAUX = [5, 7, 9];
export const BOUGIES = GATEAUX.reduce((a, b) => a + b);

/** 🎱 La bille : plateau de 100 sur 130. Renvoie { holes: [{ x, y, at }], stars: [{ x, y }] } ; at : instant où le trou s'ouvre. */
export const BILLE = { w: 100, h: 130, r: 5, hole: 7 };
export function plateauBille(seed, slow) {
  const R = makeRng(seed), holes = [], stars = [], far = (a, list, d) => list.every((b) => Math.hypot(a.x - b.x, a.y - b.y) > d);
  const spot = (m) => ({ x: R.float(m, 100 - m), y: R.float(m, 130 - m) });
  for (let i = 0; i < 400 && holes.length < 7; i++) { const s = spot(12); if (Math.hypot(s.x - 50, s.y - 65) > 24 && far(s, holes, 25)) holes.push({ ...s, at: Math.max(0, holes.length - 1) * (slow ? 9000 : 5500) }); }
  while (stars.length < 80) { const s = spot(9); if (far(s, holes, 15) && far(s, stars.slice(-1), 30)) stars.push(s); }
  return { holes, stars };
}

/** 🥤 Niveau à atteindre dans chaque verre, en %. */
export const VERRES = 5;
export const niveaux = (seed) => { const R = makeRng(seed); return Array.from({ length: VERRES }, () => R.int(40, 88)); };
/** Points d'un verre : 100 pile sur le trait, 5 de moins par % d'écart, 0 s'il déborde. */
export const verrePts = (level, goal) => (level >= 100 ? 0 : Math.max(0, Math.round(100 - Math.abs(level - goal) * 5)));

/** 🪇 Maracas : [{ at, hit }] ; hit faux : temps de silence. */
export function temps(seed, slow) {
  const R = makeRng(seed), out = []; let t = 2600, rest = 0;
  for (let i = 0; i < 44; i++) { const hit = i < 6 || rest > 1 || !R.chance(0.36); rest = hit ? 0 : rest + 1; out.push({ at: t, hit }); t += Math.max(450, 660 - i * 6) * (slow ? 1.4 : 1); }
  return out;
}
export const tempsMs = (seq) => seq[seq.length - 1].at + 700;

/** 🤠 Dégaine : [{ from, lock, words: [{ t, at }], fire, end }] ; le dernier mot est le vrai signal. */
export const FEU = 'FEU !';
const LEURRES = ['FEUILLE !', 'FLEUR !', 'FEUTRE !', 'FÊTE !', 'PNEU !'];
export function duels(seed, slow, n = 5) {
  const R = makeRng(seed), out = []; let t = 0;
  for (let i = 0; i < n; i++) {
    const lock = t + (i ? 2400 : 3600) * (slow ? 1.3 : 1), words = []; let at = lock + R.int(900, 2600);
    for (const w of R.shuffle(LEURRES).slice(0, i ? R.int(0, 2) : 0)) { words.push({ t: w, at }); at += R.int(1100, 2100); }
    words.push({ t: FEU, at }); const end = at + (slow ? 3000 : 2000);
    out.push({ from: t, lock, words, fire: at, end }); t = end + 2400;
  }
  return out;
}

/** 🗿 Danse ou statue : [{ at, stop, end }], en ms ; on danse de at à stop, on se fige jusqu'à end. */
export function danses(seed, slow, n = 6) {
  const R = makeRng(seed), out = []; let t = 300;
  for (let i = 0; i < n; i++) { const stop = t + R.int(3800, 7600), end = stop + (slow ? 3400 : 3000); out.push({ at: t, stop, end }); t = end + 700; }
  return out;
}

/** 🎟️ Tickets à gratter : [{ good, list }] ; good : rang de la bonne réponse parmi quatre images qui se ressemblent. */
const SOSIES = [['🐶', '🐺', '🦊', '🐻'], ['🍎', '🍅', '🍒', '🍓'], ['🚗', '🚕', '🚙', '🚌'], ['⚽', '🏀', '🏐', '🎾'], ['🐭', '🐹', '🐰', '🐨'], ['🍩', '🍪', '🥯', '🍕'], ['🐟', '🐠', '🐡', '🦈'], ['🌞', '🌝', '⭐', '🌼'], ['🐸', '🐢', '🦎', '🐊'], ['🎂', '🍰', '🧁', '🍮'], ['🐮', '🐷', '🐴', '🐑'], ['🍋', '🍌', '🍍', '🧀'], ['🦁', '🐯', '🐱', '🐵'], ['🌵', '🌲', '🥦', '🌴']];
export const TICKETS = 5;
export const tickets = (seed) => { const R = makeRng(seed); return R.shuffle(SOSIES).slice(0, TICKETS).map((l) => ({ list: R.shuffle(l), good: R.int(0, 3) })); };
/** Points d'un ticket trouvé : 100 sans presque rien gratter, 20 au moins. */
export const ticketPts = (part) => Math.round(100 - 80 * Math.min(1, part / 0.6));

/** 🖐️ Doigts : niveaux successifs, chacun est la liste des ronds à tenir (0 à 11). On garde presque tous ses doigts d'un niveau à l'autre. */
export function doigtes(seed) {
  const R = makeRng(seed), out = []; let set = [];
  for (let i = 0; i < 60; i++) {
    const n = i < 1 ? 1 : i < 3 ? 2 : i < 9 ? 3 : 4, old = set.length >= n ? R.pick(set) : -1;
    set = set.filter((x) => x !== old);
    while (set.length < n) { const x = R.int(0, 11); if (x !== old && !set.includes(x)) set.push(x); }
    out.push([...set]);
  }
  return out;
}

/** 🤏 Taille pile : tailles à retenir puis à refaire, en % du cadre. */
export const tailles = (seed, n = 5) => { const R = makeRng(seed), out = []; while (out.length < n) { const s = R.int(20, 90); if (Math.abs(s - (out[out.length - 1] ?? 0)) > 14) out.push(s); } return out; };
/** Une manche : on regarde, on refait, on compare (ms). */
export const TAILLE_MS = (slow) => ({ show: slow ? 4500 : 3000, play: slow ? 9000 : 5500, end: 2800 });
/** Taille au départ sur le téléphone : loin de la bonne, sans dire de quel côté elle est. */
export const taille0 = (i) => (i % 2 ? 88 : 18);

/** 🫡 Ordres du téléphone : t avec les capteurs, f au doigt. */
export const ORDRES = {
  secoue: { e: '🫨', t: 'SECOUE !', f: 'FROTTE !' },
  gauche: { e: '⬅️', t: 'PENCHE À GAUCHE !', f: 'GLISSE À GAUCHE !' },
  droite: { e: '➡️', t: 'PENCHE À DROITE !', f: 'GLISSE À DROITE !' },
  cache: { e: '🙈', t: 'FACE CACHÉE !', f: 'GLISSE EN BAS !' },
  tete: { e: '🙃', t: 'TÊTE EN BAS !', f: 'GLISSE EN HAUT !' },
  tape: { e: '👆', t: 'TAPE L’ÉCRAN !', f: 'TAPE L’ÉCRAN !' },
  statue: { e: '🗿', t: 'NE BOUGE PLUS !', f: 'NE TOUCHE À RIEN !' },
};
/** [{ at, up, o }] : de plus en plus vite, jamais deux fois le même ordre de suite. */
export function ordres(seed, slow) {
  const R = makeRng(seed), out = []; let t = 1200, last = '';
  for (let i = 0; i < 22; i++) {
    const o = R.pick(Object.keys(ORDRES).filter((x) => x !== last && (i > 2 || x !== 'statue'))), up = Math.max(1350, 2700 - i * 75) * (slow ? 1.5 : 1);
    out.push({ at: t, up, o }); last = o; t += up + 450;
  }
  return out;
}
export const ordresMs = (seq) => { const x = seq[seq.length - 1]; return x.at + x.up + 400; };
