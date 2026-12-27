/**
 * Défi du jour : un jeu différent chaque jour, le même pour tout le monde, et une récompense pour les 3 premiers.
 *
 * Le jeu du jour se joue dans son mode « du jour » (même tirage pour tous). Le classement est celui de ce mode
 * (jour.<jeu>.<AAAA-MM-JJ>, voir world-catalog.js) : seule la première partie du jour compte.
 * Le jour est celui de l'appareil ; le classement devient définitif quand la journée est finie partout (11 h UTC).
 */
import { byId } from '../games/index.js';
import { store } from './store.js';
import { todayKey, dayNumber } from './rng.js';
import { profile, saveProfile } from './progress.js';
import { account } from './compte.js';
import { fetchBoard, submitScore, playerId } from './worldboard.js';
import { worldBoardId } from './world-catalog.js';

/** Ordre de passage : adresse, tête, mots, sport… se suivent. 51 jeux, donc 51 jours sans revoir le même.
 *  Chaque jeu doit avoir un mode « jour » (scripts/test-defi-jour.mjs le vérifie). */
export const ROTATION = [
  'mini-golf', 'suite-logique', 'cible-mouvante', 'vrai-ou-fake', 'saut-infini', 'mots-meles', 'atelier-couleurs', 'basket-flick',
  'sudoku-flash', 'peche-express', 'calcul-rush', 'tunnel-turbo', 'frise-chrono', 'serpent-fusion', 'laser-miroir', 'tape-taupe',
  'carte-mentale', 'fusee-carburant', 'pixel-logique', 'bowling-express', 'course-mots', 'ascenseur-fou', 'chrono-inverse', 'glisse-glace',
  'casse-neon', 'ombre-chinoise', 'archer-zen', 'tuyaux', 'jacques-a-dit', 'prix-juste', 'slalom', 'mot-cache',
  'cuisine-chrono', 'balance', 'envol-libellule', 'chasse-intrus', 'feu-artifice', 'puzzle-glissant', 'parapente', 'compte-juste',
  'bouclier-orbital', 'cache-cache', 'trait-unique', 'couleur-piege', 'blocs-express', 'note-juste', 'labyrinthe-noir', 'interrupteurs',
  'radar-fantome', 'tri-express', 'coffre-fort',
];

const DAY = 864e5;
/** Ce que gagnent les 3 premiers (index 0 = premier). */
export const REWARDS = [
  { icon: '🥇', name: 'Trophée d’or', xp: 150 },
  { icon: '🥈', name: 'Trophée d’argent', xp: 100 },
  { icon: '🥉', name: 'Trophée de bronze', xp: 60 },
];
export const REWARD_TEXT = 'Les 3 premiers gagnent un trophée, une couronne et des personnages exclusifs.';
/** Avatars qu'on ne gagne que par le défi : podiums = finir dans les 3 premiers, wins = finir premier. */
export const DEFI_AVATARS = [
  { e: '🦚', podiums: 1, how: '1 podium' }, { e: '🦅', wins: 1, how: '1 victoire' },
  { e: '🦈', podiums: 5, how: '5 podiums' }, { e: '🦸', wins: 3, how: '3 victoires' },
];

export function defiGame(d = new Date()) {
  const n = ROTATION.length;
  return byId(ROTATION[((dayNumber(d) % n) + n) % n]);
}
const state = () => { const s = store.get('defi', null) || {}; return { played: s.played || {}, won: s.won || {} }; };

/** Le défi d'aujourd'hui, pour la carte de l'accueil et la page #/defi. */
export function defiDuJour(d = new Date()) {
  const day = todayKey(d), game = defiGame(d), p = state().played[day];
  return { game, day, num: dayNumber(d), played: p && p.id === game.id ? p : null, reward: REWARD_TEXT, href: '#/defi' };
}
export const defiBoard = (game, day) => worldBoardId(game, 'jour', day);

/** Moment où le classement d'un jour ne bouge plus. */
export function officialAt(day) { const [y, m, d] = day.split('-').map(Number); return Date.UTC(y, m - 1, d + 1, 11); }

/** Fin de partie : retient la première partie du défi du jour. true si c'était bien le défi. */
export function noteDefi(game, board, day, res) {
  if (board !== 'jour' || res.score == null) return false;
  const [y, m, d] = day.split('-').map(Number);
  if (defiGame(new Date(y, m - 1, d)).id !== game.id) return false;
  const s = state();
  const prev = s.played[day];
  // un zéro n'entre pas au classement : la partie suivante peut encore compter
  if (!prev || (!game.lowerIsBetter && prev.score <= 0 && !prev.done)) {
    s.played[day] = { id: game.id, score: res.score, display: res.display ?? String(res.score), pid: account()?.id || playerId() };
    for (const k of Object.keys(s.played)) if (Date.now() - officialAt(k) > 9 * DAY) delete s.played[k];
    store.set('defi', s);
  }
  return true;
}

/** Classement d'un jour ; renvoie d'abord le résultat du joueur s'il n'est pas arrivé (partie jouée hors ligne). */
export async function defiStandings(game, day, later) {
  const id = defiBoard(game, day), p = state().played[day];
  const v = await fetchBoard(id, p?.pid);
  if (!v || v.me || v.pending || !account() || !p || p.id !== game.id || p.done || day !== todayKey() || !(game.lowerIsBetter || p.score > 0)) return v;
  // l'envoi peut patienter (ticket) : le classement s'affiche déjà, later(v) le remplace
  submitScore(id, p.score).then((r) => r && fetchBoard(id)).then((w) => w && later?.(w)).catch(() => {});
  return v;
}

/** Donne les récompenses des jours terminés. Rend la liste des nouveaux trophées : [{ day, game, rank }]. */
let claiming = null;
export function claimDefi(now = Date.now()) { claiming ||= claim(now).finally(() => { claiming = null; }); return claiming; }
async function claim(now) {
  const got = [];
  for (const [day, p] of Object.entries(state().played)) {
    if (p.done || now < officialAt(day) || !byId(p.id)) continue;
    const v = await fetchBoard(defiBoard(byId(p.id), day), p.pid);
    if (!v || v.pending) continue; // hors ligne, ou score en cours de vérification : on réessaiera
    const s = state(), rank = v.me?.rank;
    if (s.played[day]) s.played[day].done = true;
    if (rank >= 1 && rank <= 3 && !s.won[day]) {
      s.won[day] = { id: p.id, rank, at: now };
      saveProfile({ xp: profile().xp + REWARDS[rank - 1].xp });
      got.push({ day, game: byId(p.id), rank });
    }
    store.set('defi', s);
  }
  return got;
}

/** Trophées gagnés : { list (récents d'abord), counts [or, argent, bronze], podiums, wins }. */
export function trophies() {
  const list = Object.entries(state().won).map(([day, w]) => ({ day, ...w })).sort((a, b) => (a.day < b.day ? 1 : -1));
  const counts = [1, 2, 3].map((r) => list.filter((w) => w.rank === r).length);
  return { list, counts, podiums: list.length, wins: counts[0] };
}
/** Couronne portée 24 h après la récompense : le rang (1 à 3), ou 0. */
export const crown = () => Math.min(...trophies().list.filter((w) => Date.now() - w.at < DAY).map((w) => w.rank), 4) % 4;
export const defiAvatarOpen = (a, t = trophies()) => t.podiums >= (a.podiums || 0) && t.wins >= (a.wins || 0);
