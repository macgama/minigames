/**
 * Classements mondiaux et fantômes des défis du jour, sur le serveur Pixel Sports
 * (routes /api/minigames/board, /score, /ghosts, /ghost : server/src/minigamesBoards.ts dans macgama/mmosports).
 *
 * Tout est facultatif : hors ligne ou serveur injoignable, les jeux marchent comme avant, sans classement mondial.
 */
import { isEn } from './i18n.js';
import { h } from './dom.js';
import { onlineName } from './who.js';

const DEFAULT_API = 'https://pixelsports.manigames.online/api';
const api = () => {
  const r = new URLSearchParams(location.search).get('api');
  return (r || window.ManiGames?.api || DEFAULT_API) + '/minigames';
};
function headers() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem('manigames.compte') || 'null'); } catch { /* rien */ }
  return { 'Content-Type': 'application/json', ...(s?.token ? { Authorization: 'Bearer ' + s.token } : {}) };
}

/** Identifiant anonyme de l'appareil (les invités ; un compte connecté est reconnu par son jeton). */
export function playerId() {
  let id = localStorage.getItem('mg:pid');
  if (!id) { id = 'mg-' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36).slice(-4); localStorage.setItem('mg:pid', id); }
  return id;
}

async function call(path, body, ms = 6000) {
  if (!navigator.onLine) return null;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(api() + path, body ? { method: 'POST', headers: headers(), body: JSON.stringify(body), signal: ctl.signal } : { headers: headers(), cache: 'no-store', signal: ctl.signal });
    return r.ok ? await r.json() : null;
  } catch { return null; } finally { clearTimeout(t); }
}

export const submitScore = (board, value) => call('/score', { board, value, playerId: playerId(), name: onlineName() });
export const fetchBoard = (board) => call(`/board/${board}?me=${encodeURIComponent(playerId())}`);
export const fetchGhosts = (board) => call(`/ghosts/${board}?me=${encodeURIComponent(playerId())}`, null, 4000);
export const submitGhost = (board, value, path) => call('/ghost', { board, value, path, playerId: playerId(), name: onlineName() });

const ord = (n) => (isEn ? n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th') : n === 1 ? '1er' : `${n}e`);

/**
 * Bloc « 🌍 Classement mondial » pour l'écran de fin : envoie le résultat (send, ou attend la promesse sent),
 * puis affiche le rang et le top 5.
 * fmt(value) met en forme un résultat (« 3 essais », « 12,34 s »…).
 */
export function worldBlock(board, { send = null, sent = null, fmt = String, title = '🌍 Classement mondial du jour' } = {}) {
  const status = h('div.muted', { style: { fontSize: '14px' } }, navigator.onLine ? 'Envoi au classement mondial…' : 'Hors ligne : classement mondial indisponible.');
  const list = h('div', { style: { display: 'grid', gap: '4px', width: '100%' } });
  const box = h('div', { style: { display: 'grid', gap: '8px', width: '100%', padding: '12px 14px', borderRadius: '16px', background: 'rgba(255,255,255,.05)', border: '1px solid var(--border)', textAlign: 'left' } },
    h('b', title), status, list);
  if (!navigator.onLine) return box;
  (async () => {
    if (sent) await sent; else if (send != null) await submitScore(board, send);
    const v = await fetchBoard(board);
    if (!v) { status.textContent = 'Classement mondial injoignable pour le moment.'; return; }
    status.textContent = v.me ? `Tu es ${ord(v.me.rank)} sur ${v.total} joueur${v.total > 1 ? 's' : ''}.` : `${v.total} joueur${v.total > 1 ? 's' : ''} classé${v.total > 1 ? 's' : ''}.`;
    const rows = v.top.slice(0, 5);
    if (v.me && !rows.some((r) => r.me)) rows.push({ rank: v.me.rank, name: onlineName(), value: v.me.value, me: true, gap: v.me.rank > 6 });
    list.replaceChildren(...rows.map((r) => h('div', { style: { display: 'grid', gridTemplateColumns: '42px 1fr auto', gap: '8px', padding: '4px 8px', borderRadius: '10px', marginTop: r.gap ? '6px' : 0, background: r.me ? 'var(--brand-1)' : 'transparent', color: r.me ? '#fff' : 'inherit' } },
      h('b', r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : ord(r.rank)), h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, r.name), h('span', fmt(r.value)))));
  })();
  return box;
}
