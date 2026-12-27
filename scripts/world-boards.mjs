// Écrit la liste des classements mondiaux acceptés par le serveur Pixel Sports (dépôt mmosports).
// À relancer après l'ajout d'un jeu ou d'un mode à médailles, puis fusionner le fichier dans mmosports.
// Usage : node scripts/world-boards.mjs ../mmosports/server/src/minigamesCatalog.ts
import { writeFileSync } from 'node:fs';
import { GAMES } from '../src/games/index.js';
import { worldOf } from '../src/core/world-catalog.js';

const X301 = { lower: true, lo: 6, hi: 100000 };
const medal = (g, board) => (Array.isArray(g.medals) ? g.medals : g.medals[board || 'default'] || g.medals.default || g.medals)[3];
/** Durée annoncée du jeu, en secondes. */
const secs = (g) => { const [, n, u] = /(\d+) (s|min)/.exec(g.duration); return u === 'min' ? n * 60 : +n; };
/** Bornes larges, contre les scores absurdes : [min, max, plus petit = meilleur]. */
function limits(g, board) {
  if (g.id === 'flechettes' && board === 'x301') return X301;
  const top = medal(g, board); const text = String(g.fmt?.(top, board) ?? '');
  if (g.lowerIsBetter) return { lower: true, lo: g.id === 'dix-secondes' ? 0 : Math.floor(top / 2), hi: 100000 };
  if (g.id === 'pfc-plus' && !board) return { lo: 11, hi: 14 }; // 10 = égalité
  if (/%|^top/.test(text) || g.id === 'bataille-navale') return { lo: 1, hi: 100 };
  if (/\/\d+/.test(text)) return { lo: 1, hi: Number(/\/(\d+)/.exec(text)[1]) };
  if (/⭐/.test(text)) return { lo: 1, hi: top * 2 };
  return { lo: 0.1, hi: top * 25 };
}
const row = (id, g, board) => { const l = limits(g, board); return `  ${JSON.stringify(id)}: [${l.lo}, ${l.hi}, ${!!l.lower}, ${secs(g)}, ${medal(g, board)}],`; };
const top = [], day = [];
for (const g of GAMES) {
  const w = worldOf(g); if (!w) continue;
  for (const b of w.boards) top.push(row(g.id + (b ? '.' + b : ''), g, b));
  if (w.daily) day.push(row(g.id, g, 'jour'));
}
const out = `/**
 * Classements mondiaux des jeux de Minigames : [min, max, plus petit = meilleur, durée annoncée (s), médaille de platine].
 * Fichier généré par scripts/world-boards.mjs (dépôt minigames) : ne pas modifier à la main.
 */
export type Limits = readonly [number, number, boolean, number, number];

/** Records absolus : top.<jeu>[.<mode>] */
export const TOP: Record<string, Limits> = {
${top.join('\n')}
};

/** Classements du jour : jour.<jeu>.<AAAA-MM-JJ> */
export const DAILY: Record<string, Limits> = {
${day.join('\n')}
};
`;
if (process.argv[2]) writeFileSync(process.argv[2], out); else process.stdout.write(out);
console.error(`${top.length} records absolus, ${day.length} classements du jour`);
