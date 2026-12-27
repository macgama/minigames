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

/** Le jeu a au moins un classement mondial. */
export const hasWorld = (meta) => !!worldOf(meta) || OWN.has(meta?.id);
/** Jeu d'un classement (même règle que gameOf sur le serveur). */
export function gameOfBoard(id) {
  if (/^defix?-/.test(id)) return 'daily-defi';
  if (id.startsWith('royale-')) return 'tap-royale';
  return id.startsWith('gravite-') ? 'gravite-folle' : id.split('.')[1];
}

/** Classement mondial d'un record du jeu (board : null, un mode, ou « jour »), ou null. */
export function worldBoardId(meta, board, day) {
  const w = worldOf(meta); if (!w) return null;
  if (board === 'jour') return w.daily ? `jour.${meta.id}.${day}` : null;
  return w.boards.includes(board || null) ? `top.${meta.id}${board ? '.' + board : ''}` : null;
}

/**
 * Classements montrés sur la fiche d'un jeu, pour le mode choisi : [{ id, kind: 'top' | 'jour', levels?, fmt? }].
 * levels : une ligne par classement (les niveaux de Gravité Folle) au lieu d'un top 5.
 */
export function boardsOf(meta, mode, day) {
  const board = boardOfMode(meta, mode);
  const tries = (v) => (v >= 99 ? 'raté' : `${v} essai${v > 1 ? 's' : ''}`);
  if (meta.id === 'daily-defi') return [{ id: `${mode === 'expert' ? 'defix' : 'defi'}-${day}`, kind: 'jour', fmt: tries }];
  if (meta.id === 'gravite-folle') {
    const time = (v) => `${(v / 100).toFixed(2).replace('.', ',')} s`;
    const list = [{ id: 'gravite-n', levels: 10, kind: 'top', fmt: time }, { id: `gravite-${day}`, kind: 'jour', fmt: time }];
    return mode === 'jour' ? list.reverse() : list;
  }
  if (!worldOf(meta)) return [];
  const own = OWN_DAILY.has(meta.id);
  const top = { id: worldBoardId(meta, board === 'jour' ? null : board, day), kind: 'top', board: board === 'jour' ? null : board };
  const daily = own ? { id: `royale-${day}`, kind: 'jour', fmt: (v) => `#${v}` } : worldOf(meta).daily && { id: `jour.${meta.id}.${day}`, kind: 'jour', board: 'jour' };
  const list = [board !== undefined && top.id && top, daily].filter(Boolean);
  return mode === 'jour' ? list.reverse() : list;
}

/** Record concerné par un mode de l'écran d'accueil du jeu : null, un mode, ou undefined si c'est un mode à plusieurs. */
export function boardOfMode(meta, mode) {
  const w = worldOf(meta); if (!w) return undefined;
  if (mode === 'jour') return w.daily ? 'jour' : undefined;
  if (mode && w.boards.includes(mode)) return mode;
  const m = meta.modes?.find((x) => x.id === mode);
  return m && mode !== 'online' && MULTI.test(m.label) ? undefined : null;
}

/** Record personnel (et médailles) d'un mode : null, un mode, ou undefined si c'est un mode à plusieurs. */
export function recordOfMode(meta, mode) {
  if (meta.id === 'daily-defi') return mode === 'jour' ? null : mode;
  if (meta.id === 'gravite-folle' || meta.id === 'tap-royale') return mode === 'jour' ? 'jour' : null;
  if (GROUP_ONLY.has(meta.id)) return meta.medals?.[mode] ? mode : null;
  return boardOfMode(meta, mode);
}
