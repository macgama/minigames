/**
 * Quels classements mondiaux existe-t-il pour chaque jeu ? (fonctions pures, lues aussi par scripts/world-boards.mjs)
 * top.<jeu>[.<mode>]        record absolu, un par mode qui a son propre record
 * jour.<jeu>.<AAAA-MM-JJ>   classement du jour, pour les jeux qui ont un mode « du jour »
 */

/** Se jouent forcément à plusieurs. */
export const GROUP_ONLY = new Set(['mode-fete', 'menteur-express', 'bombe-patate', 'qui-a-dessine', 'majorite', 'loup-garou', 'mime-express', 'mots-interdits', 'qui-suis-je']);
/** Ont leurs propres classements mondiaux (voir worldboard.js). */
const OWN = new Set(['daily-defi', 'gravite-folle']);
const OWN_DAILY = new Set(['tap-royale']);
/** Modes avec leur propre record, mais sans médailles à eux. */
const MORE = { 'emoji-rebus': ['films', 'expressions'], 'oreille-dor': ['airs', 'bruits'] };
const MULTI = /joueurs|duel|\bduo|tour de table|soirée|équipes|archers|\(2 j/i;

/** { boards: [null | mode…], daily } ou null si le jeu n'a pas de classement mondial ici. */
export function worldOf(meta) {
  if (!meta?.medals || GROUP_ONLY.has(meta.id) || OWN.has(meta.id)) return null;
  const keys = Array.isArray(meta.medals) ? [] : Object.keys(meta.medals);
  return {
    boards: [null, ...keys.filter((k) => k !== 'default' && k !== 'jour' && k !== 'duo'), ...(MORE[meta.id] || [])],
    daily: keys.includes('jour') && !OWN_DAILY.has(meta.id),
  };
}

/** Classement mondial d'un record du jeu (board : null, un mode, ou « jour »), ou null. */
export function worldBoardId(meta, board, day) {
  const w = worldOf(meta); if (!w) return null;
  if (board === 'jour') return w.daily ? `jour.${meta.id}.${day}` : null;
  return w.boards.includes(board || null) ? `top.${meta.id}${board ? '.' + board : ''}` : null;
}

/** Record concerné par un mode de l'écran d'accueil du jeu : null, un mode, ou undefined si c'est un mode à plusieurs. */
export function boardOfMode(meta, mode) {
  const w = worldOf(meta); if (!w) return undefined;
  if (mode === 'jour') return w.daily ? 'jour' : undefined;
  if (mode && w.boards.includes(mode)) return mode;
  const m = meta.modes?.find((x) => x.id === mode);
  return m && mode !== 'online' && MULTI.test(m.label) ? undefined : null;
}
