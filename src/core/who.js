import { account } from './compte.js';

/** Pseudo affiché aux autres : celui du compte ManiGames, sinon « Joueur 123 » (gardé pour la session). */
export function onlineName() {
  const a = account();
  if (a?.name) return a.name;
  let n = sessionStorage.getItem('mg:guestName');
  if (!n) { n = `Joueur ${100 + Math.floor(Math.random() * 900)}`; sessionStorage.setItem('mg:guestName', n); }
  return n;
}
