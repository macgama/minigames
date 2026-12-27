/**
 * Vérification des scores (#/moderation) : réservée au compte admin de ManiGames.
 * En français seulement (translate="no", non lue par scripts/i18n-extract.mjs).
 * Les scores très au-dessus des autres attendent ici ; un score classé peut aussi être supprimé, un tricheur exclu.
 */
import { h, clear } from './core/dom.js';
import { icon } from './icons.js';
import { topbar } from './pages.js';
import { toast } from './core/fx.js';
import { byId, GAMES } from './games/index.js';
import { todayKey } from './core/rng.js';
import { account, accountReady, openAccount } from './core/compte.js';
import { api, headers } from './core/worldboard.js';
import { boardsOf, gameOfBoard, hasWorld, worldOf } from './core/world-catalog.js';

async function call(path, body) {
  const r = await fetch(api().replace(/minigames$/, 'admin/minigames') + path, { method: body ? 'POST' : 'GET', headers: headers(), body: body && JSON.stringify(body), cache: 'no-store' });
  const v = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(v.error || 'Serveur injoignable.'), { status: r.status }); // le serveur refuse les autres comptes
  return v;
}
const reviewScores = () => call('/scores'), reviewAct = (body) => call('/scores', body), reviewBoard = (id) => call('/board/' + encodeURIComponent(id));

const PANEL = { style: { padding: '18px', display: 'grid', gap: '10px', margin: 0 } };
const sec = (v) => `${(v / 100).toFixed(2).replace('.', ',')} s`;
/** Nom et mise en forme d'un classement. */
function describe(id) {
  const g = byId(gameOfBoard(id)), day = /\d{4}-\d{2}-\d{2}$/.exec(id)?.[0];
  const mode = id.startsWith('top.') ? id.split('.')[2] : null;
  const level = /^gravite-n(\d+)$/.exec(id)?.[1];
  const what = level ? `Niveau ${level}` : day ? `Défi du ${day.split('-').reverse().join('.')}` : (mode && g?.modes?.find((m) => m.id === mode)?.label) || 'Record du monde';
  const fmt = id.startsWith('gravite-') ? sec : /^defix?-/.test(id) ? (v) => `${v} essais` : id.startsWith('royale-') ? (v) => `#${v}` : (v) => (g?.fmt ? g.fmt(v, day ? 'jour' : mode) : String(v));
  return { title: `${g?.emoji || ''} ${g?.title || id}`, what, fmt };
}
/** Tous les classements ouverts d'un jeu : [id, nom]. */
function boardIds(g) {
  const day = todayKey(), w = worldOf(g);
  const ids = g.id === 'gravite-folle' ? [...Array.from({ length: 10 }, (_, i) => `gravite-n${i + 1}`), `gravite-${day}`]
    : g.id === 'daily-defi' ? [`defi-${day}`, `defix-${day}`]
      : [...w.boards.map((b) => `top.${g.id}${b ? '.' + b : ''}`), ...boardsOf(g, 'jour', day).filter((b) => b.kind === 'jour').map((b) => b.id)];
  return [...new Set(ids)].map((id) => [id, describe(id).what]);
}

const K_ADMIN = 'manigames.moderation.minigames'; // appareil de l'admin : prévenu à l'ouverture du site (voir main.js)
/** À l'ouverture du site sur l'appareil de l'admin : combien de scores attendent. */
export async function remindReview() {
  if (!account()) return;
  const n = (await reviewScores().catch(() => null))?.pending.length;
  if (n) toast(h('a', { href: '#/moderation', translate: 'no', style: { color: 'inherit' } }, `🛡️ ${n} score${n > 1 ? 's' : ''} à vérifier`), 8000);
}

export function moderationPage(root) {
  document.title = 'Vérification des scores · Minigames';
  const body = h('div', { style: { display: 'grid', gap: '16px' } }, h('p.muted', 'Chargement…'));
  clear(root).append(topbar(), h('div.container.page', { translate: 'no' },
    h('a.back-link', { href: '#/', html: icon('back', 18) + ' Tous les jeux' }), h('h1', 'Vérification des scores'), body));
  const act = async (b, done, ask) => { if (ask && !confirm(ask)) return; try { await reviewAct(b); toast(done); load(); } catch (e) { toast(e.message); } };
  const line = (r, fmt, ...btns) => h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', padding: '8px 0', borderTop: '1px solid var(--border)' } },
    h('b', { translate: 'no' }, r.name), h('span', fmt(r.value)), h('small.faint', { style: { flex: 1 } }, new Date(r.at).toLocaleString('fr-CH', { dateStyle: 'short', timeStyle: 'short' })), ...btns);
  const exclude = (r) => h('button.btn', { onclick: () => act({ action: 'exclude', ref: r.ref }, 'Joueur exclu des classements', `Exclure ${r.name} de tous les classements de Minigames ?`) }, 'Exclure le joueur');

  const table = h('div'), modes = h('select.input', { 'aria-label': 'Classement', onchange: () => showBoard() });
  const games = h('select.input', { 'aria-label': 'Jeu', onchange: () => pick() }, GAMES.filter(hasWorld).map((g) => h('option', { value: g.id }, g.title)));
  const pick = () => { modes.replaceChildren(...boardIds(byId(games.value)).map(([id, n]) => h('option', { value: id }, n))); showBoard(); };
  async function showBoard() {
    const id = modes.value, { fmt } = describe(id);
    try {
      const { rows } = await reviewBoard(id); if (modes.value !== id) return;
      table.replaceChildren(...(rows.length ? rows.map((r) => line(r, fmt,
        h('button.btn', { onclick: () => act({ action: 'remove', board: id, ref: r.ref }, 'Score supprimé', `Supprimer le score de ${r.name} ?`) }, 'Supprimer'), exclude(r))) : [h('p.muted', 'Aucun score.')]));
    } catch (e) { table.replaceChildren(h('p.muted', e.message)); }
  }

  async function load() {
    let v;
    try { v = await reviewScores(); localStorage.setItem(K_ADMIN, '1'); } catch (e) {
      const no = e.status >= 400 && e.status < 500;
      body.replaceChildren(h('section.panel', PANEL, h('p', no ? 'Cette page est réservée au compte admin de ManiGames.' : e.message),
        no && accountReady() && !account() && h('button.btn.btn-primary', { onclick: openAccount }, 'Se connecter'))); return;
    }
    body.replaceChildren(
      h('section.panel', PANEL, h('h2', 'Scores à vérifier'), h('p.muted', 'Ces scores sont très au-dessus des autres. Ils restent cachés tant que tu ne les as pas validés.'),
        v.pending.length ? v.pending.map((r) => {
          const d = describe(r.board);
          return h('div', { style: { padding: '10px 0' } }, h('b', d.title), ' ', h('span.muted', d.what), h('div.muted', r.best ? `Meilleur score des autres : ${d.fmt(r.best.value)} (${r.best.name})` : 'Aucun autre score.', r.medal != null ? ` Médaille de platine : ${d.fmt(r.medal)}` : ''),
            line(r, d.fmt, h('button.btn.btn-primary', { onclick: () => act({ action: 'approve', id: r.id }, 'Score validé') }, 'Valider'),
              h('button.btn', { onclick: () => act({ action: 'reject', id: r.id }, 'Score supprimé') }, 'Supprimer'), exclude(r)));
        }) : h('p.muted', 'Rien à vérifier. 🎉')),
      h('section.panel', PANEL, h('h2', 'Scores classés'), h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px' } }, games, modes), table),
      v.excluded.length ? h('section.panel', PANEL, h('h2', 'Joueurs exclus'), v.excluded.map((r) => h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', padding: '6px 0' } }, h('b', { translate: 'no', style: { flex: 1 } }, r.name), h('button.btn', { onclick: () => act({ action: 'include', ref: r.ref }, 'Joueur réintégré') }, 'Réintégrer')))) : '');
    if (modes.value) showBoard(); else pick();
  }
  if (accountReady() || !navigator.onLine) load(); else (function wait(n) { if (accountReady() || !n) load(); else setTimeout(() => body.isConnected && wait(n - 1), 200); })(25);
}
