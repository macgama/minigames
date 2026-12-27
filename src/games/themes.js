/**
 * Thèmes du catalogue (filtres de l'accueil) et jeux jouables seul.
 * Les thèmes sont les familles du Mode Fête : un jeu ajouté là-bas est rangé ici aussi, une seule liste à tenir à jour.
 */
import { FAMILIES, MEMES } from '../data/fete-catalogue.js';
import { GROUP_ONLY } from '../core/world-catalog.js';

/** Jouable seul : tout sauf les jeux qui demandent plusieurs personnes. */
export const playableAlone = (g) => !GROUP_ONLY.has(g.id);

/** Thème d'un jeu du catalogue (« 🏃 Action »…), ou null. */
export const themeOf = (g) => FAMILIES.find(([, ids]) => ids.includes(g.id) || ids.includes(MEMES[g.id]))?.[0] || null;

/** Thèmes présents dans une liste de jeux, dans l'ordre d'affichage. */
export const themesIn = (games) => { const has = new Set(games.map(themeOf)); return FAMILIES.map(([name]) => name).filter((n) => has.has(n)); };

/** Nombre de jeux du Mode Fête. Il reprend tous ceux du catalogue : c'est aussi le total du site. */
export const partyCount = () => new Set(FAMILIES.flatMap(([, ids]) => ids)).size;
