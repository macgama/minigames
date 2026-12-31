/**
 * Mode Fête : pendant les règles, un court film du vrai jeu (le grand écran et le téléphone d'une joueuse côte à côte).
 * Les films sont faits par scripts/film/film.mjs, un par jeu et par langue, dans src/exemples/<langue>/<jeu>.mp4.
 */
import { h } from '../core/dom.js';
import { lang } from '../core/i18n.js';

const FILMS = import.meta.glob('../exemples/*/*.mp4', { query: '?url', import: 'default', eager: true });
/** Adresse du film dans la langue de la page, sinon en français ; null s'il n'y en a pas. */
export const filmOf = (id) => FILMS[`../exemples/${lang}/${id}.mp4`] || FILMS[`../exemples/fr/${id}.mp4`] || null;

/** Règles avec leur exemple. Sans film (pas encore tourné, hors connexion), les règles en images prennent toute la place. */
export function withExample(id, rules) {
  const url = filmOf(id); if (!url) return rules;
  // adresse complète : la copie du grand écran, chez les joueurs à distance, vit dans un cadre sans adresse
  const film = h('video', { src: new URL(url, location.href).href, autoplay: true, loop: true, muted: true, playsinline: '', preload: 'auto', 'aria-label': 'Exemple de partie' });
  film.muted = true; film.setAttribute('muted', '');
  const box = h('div.fete-exemple', h('figure', film, h('figcaption', '🎬 Exemple')), rules);
  film.addEventListener('error', () => { film.closest('figure').remove(); box.classList.add('sans'); }, { once: true });
  // le film ne pousse jamais le bouton « Lancer » hors de l'écran : il rétrécit de ce qui dépasse
  const fit = () => {
    const room = box.closest('.fete'); if (!room) { removeEventListener('resize', fit); return; }
    box.style.maxWidth = ''; if (innerWidth <= 900) return;
    for (let i = 0; i < 4; i++) {
      const over = room.scrollHeight - room.clientHeight, w = box.offsetWidth, was = box.style.maxWidth; if (over < 2 || w <= 640) return;
      box.style.maxWidth = `${Math.max(640, w - over * 3.1)}px`;
      if (room.scrollHeight - room.clientHeight >= over) { box.style.maxWidth = was; return; } // c'est le texte qui dépasse, pas le film
    }
  };
  requestAnimationFrame(fit); setTimeout(fit, 600); addEventListener('resize', fit); document.fonts?.ready.then(fit);
  film.play?.().catch(() => {});
  return box;
}
