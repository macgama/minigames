/**
 * Partie du Mode Fête gardée sur l'appareil du grand écran : recharger ou rouvrir la page permet de la reprendre.
 * Une entrée par salon. Contenu : réglages, prénoms, points, bonus et épreuves jouées, jamais les photos.
 *
 * live : page qui anime la partie en ce moment (at est rafraîchi régulièrement), pour qu'un autre onglet ne la prenne pas.
 */
const PREFIX = 'manigames:fete-partie:';
const MAX_AGE = 3 * 3600_000, LOBBY_AGE = 30 * 60_000, LIVE_MS = 12_000;
const PAGE = Math.random().toString(36).slice(2, 10);

function all() {
  const out = [];
  try {
    for (const k of Object.keys(localStorage).filter((x) => x.startsWith(PREFIX))) {
      let s = null; try { s = JSON.parse(localStorage.getItem(k)); } catch { /* illisible : effacée */ }
      if (!s?.room || !Array.isArray(s.players) || Date.now() - s.at > (s.stage === 'lobby' ? LOBBY_AGE : MAX_AGE)) localStorage.removeItem(k); else out.push(s);
    }
  } catch { /* stockage bloqué : pas de reprise possible */ }
  return out;
}

/** Dernière partie à reprendre, ou null. stage : 'lobby' (salon ouvert), 'play' (en cours) ou 'over' (podium). */
export const savedParty = () => all().filter((s) => !s.live || s.live === PAGE || Date.now() - s.at > LIVE_MS).sort((a, b) => b.at - a.at)[0] || null;
export function saveParty(s, live = true) {
  s.at = Date.now(); s.live = live ? PAGE : null;
  try { localStorage.setItem(PREFIX + s.room, JSON.stringify(s)); } catch { /* stockage plein ou bloqué */ }
}
export const dropParty = (room) => { try { localStorage.removeItem(PREFIX + room); } catch { /* stockage bloqué */ } };
/** Arrête une partie pour de bon ; le salon et ses joueurs restent disponibles pour en lancer une autre. */
export const stopParty = (s) => saveParty({ ...s, stage: 'lobby', game: null, players: s.players.map((p) => ({ ...p, pts: 0, st: null, hand: null })) });
