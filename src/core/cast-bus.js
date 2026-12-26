/**
 * Partie à distance : ce que le grand écran fait en plus d'afficher (bruitages, musique, voix, confettis, messages).
 * Chaque module concerné signale ici ce qu'il joue ; mirror.js le transmet aux autres foyers. Sans écran distant, rien ne se passe.
 */
let out = null;
export const castTo = (f) => { out = f; };
export const cast = (name, ...args) => { out?.(name, args); };
