/**
 * Classements mondiaux et fantômes des défis du jour, sur le serveur Pixel Sports
 * (routes /api/minigames/board, /score, /ghosts, /ghost : server/src/minigamesBoards.ts dans macgama/mmosports).
 *
 * Tous les jeux solo : record absolu et classement du jour (worldRecord, worldLine), la liste est dans world-catalog.js.
 *
 * Contre la triche : seuls les comptes gratuits sont classés, et chaque envoi porte le ticket demandé au début de la
 * partie (startTicket). Le serveur peut demander d'attendre (partie trop courte) ou de faire vérifier un score.
 *
 * Tout est facultatif : hors ligne ou serveur injoignable, les jeux marchent comme avant, sans classement mondial.
 */
import { isEn } from './i18n.js';
import { h } from './dom.js';
import { onlineName } from './who.js';
import { boardsOf, gameOfBoard, hasWorld, worldBoardId } from './world-catalog.js';
import { account, accountReady, onAccountChange, openAccount } from './compte.js';
import { todayKey } from './rng.js';
import { noteWorldRank } from './progress.js';
import { achList } from './ach-list.js';
import { limitedScores } from './premium.js';

const DEFAULT_API = 'https://pixelsports.manigames.online/api';
export const api = () => {
  const r = new URLSearchParams(location.search).get('api');
  return (r || window.ManiGames?.api || DEFAULT_API) + '/minigames';
};
export function headers() {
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
    return r.ok || r.status === 425 || r.status === 428 ? await r.json() : null; // 425 : trop tôt, 428 : ticket à redemander
  } catch { return null; } finally { clearTimeout(t); }
}

const tickets = new Map(); // jeu → promesse du ticket de la partie en cours
const askTicket = (game) => call('/start', { game }).then((r) => r?.ticket || null);
/** Début d'une partie : demande son ticket (joueur connecté seulement). */
export function startTicket(meta) { if (account() && hasWorld(meta)) tickets.set(meta.id, askTicket(meta.id)); }

/** Envoie un résultat avec le ticket de la partie ; sans ticket valable (partie jouée hors ligne…), en demande un et patiente. */
async function send(path, body) {
  const game = gameOfBoard(body.board); let ticket = account() ? await tickets.get(game) : null; tickets.delete(game);
  for (let i = 0; i < 4; i++) {
    const r = await call(path, { ...body, ticket, playerId: playerId(), name: onlineName() });
    if (r?.wait) await new Promise((ok) => setTimeout(ok, Math.min(r.wait, 90) * 1000 + 200));
    else if (r?.error === 'ticket') { ticket = await askTicket(game); if (!ticket) return null; } else return r?.error ? null : r;
  }
  return null;
}
export const submitScore = (board, value) => send('/score', { board, value });
/** me : le serveur range un joueur connecté sous l'identifiant de son compte, un invité sous celui de l'appareil. */
export const fetchBoard = (board, me = account()?.id || playerId()) => call(`/board/${board}?me=${encodeURIComponent(me)}`);
export const fetchGhosts = (board) => call(`/ghosts/${board}?me=${encodeURIComponent(playerId())}`, null, 4000);
export const submitGhost = (board, value, path) => send('/ghost', { board, value, path });

const ord = (n) => (isEn ? n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th') : n === 1 ? '1er' : `${n}e`);

/** Lignes d'un classement : les n premiers, et le joueur s'il est plus loin. */
function boardRows(v, fmt, n = 5) {
  const rows = v.top.slice(0, n);
  if (v.me && !rows.some((r) => r.me)) rows.push({ rank: v.me.rank, name: onlineName(), value: v.me.value, me: true, gap: v.me.rank > n + 1 });
  return rows.map((r) => h('div', { style: { display: 'grid', gridTemplateColumns: '42px 1fr auto', gap: '8px', padding: '4px 8px', borderRadius: '10px', marginTop: r.gap ? '6px' : 0, background: r.me ? 'var(--brand-1)' : 'transparent', color: r.me ? '#fff' : 'inherit' } },
    h('b', r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : ord(r.rank)), h('span', { translate: 'no', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, r.name), h('span', fmt(r.value))));
}

/**
 * Bloc « 🌍 Classement mondial » pour l'écran de fin : envoie le résultat (send, un nombre ou une fonction),
 * puis affiche le rang et le top 5. Un invité voit le rang qu'il aurait ; s'il se connecte ici, le résultat part.
 * fmt(value) met en forme un résultat (« 3 essais », « 12,34 s »…).
 */
export function worldBlock(board, { send = null, fmt = String, title = '🌍 Classement mondial du jour', onRecord = null, onKept = null, choose = null } = {}) {
  const status = h('div.muted', { style: { fontSize: '14px' } }, navigator.onLine ? 'Envoi au classement mondial…' : 'Hors ligne : classement mondial indisponible.');
  const list = h('div', { style: { display: 'grid', gap: '4px', width: '100%' } });
  const box = h('div', { style: { display: 'grid', gap: '8px', width: '100%', padding: '12px 14px', borderRadius: '16px', background: 'rgba(255,255,255,.05)', border: '1px solid var(--border)', textAlign: 'left' } },
    h('b', title), status, list);
  if (!navigator.onLine) return box;
  const join = h('button.btn', { style: { fontSize: '14px' }, onclick: openAccount }, 'Créer un compte gratuit');
  const buy = () => h('a.btn.btn-primary', { href: '#/premium', style: { fontSize: '14px' } }, 'Acheter le jeu pour améliorer mon classement');
  /**
   * Sans le jeu complet : un seul score par classement de records, choisi par le joueur (choose = score de cette partie).
   * Déjà un score inscrit : on montre son rang, et l'achat du jeu pour l'améliorer.
   */
  const pick = async () => {
    const v = await fetchBoard(board);
    if (!v) { status.textContent = 'Classement mondial injoignable pour le moment.'; return; }
    list.replaceChildren(...boardRows(v, fmt));
    if (v.me || v.pending) {
      status.textContent = v.me ? `Ton score inscrit : ${ord(v.me.rank)} sur ${v.total}. Sans le jeu complet, un seul score compte par classement.` : 'Ton score inscrit attend une vérification. Sans le jeu complet, un seul score compte par classement.';
      box.append(buy());
      return;
    }
    status.textContent = `Tu peux inscrire un seul score dans ce classement. Celui-ci : ${fmt(choose)} ?`;
    const go = h('button.btn.btn-primary', { style: { fontSize: '14px' }, onclick: () => { go.remove(); later.remove(); status.textContent = 'Envoi au classement mondial…'; run(); } }, `Inscrire ce score (${fmt(choose)})`);
    const later = h('span.faint', { style: { fontSize: '13px' } }, 'Ou rejoue pour tenter mieux : tu choisiras à la fin de chaque partie.');
    box.append(go, later);
  };
  const run = async () => {
    const r = send == null ? null : typeof send === 'function' ? await send() : await submitScore(board, send);
    if (r?.record) onRecord?.(); if (r?.kept && !r.pending) onKept?.();
    const v = await fetchBoard(board);
    if (!v) { status.textContent = 'Classement mondial injoignable pour le moment.'; return; }
    if (r?.guest) {
      status.textContent = `Tu serais ${ord(r.rank)} sur ${r.total}. Il faut un compte gratuit pour entrer au classement.`;
      if (accountReady()) {
        box.append(join);
        const off = onAccountChange(() => { if (!box.isConnected) return off(); if (!account()) return; off(); join.remove(); status.textContent = 'Envoi au classement mondial…'; run(); });
      }
    } else if (r?.locked) {
      status.textContent = 'Tu as déjà inscrit un score ici. Sans le jeu complet, un seul score compte par classement.';
      box.append(buy());
    } else if (r?.pending || v.pending) status.textContent = 'Score exceptionnel ! Il entrera au classement après une vérification.';
    else status.textContent = v.me ? `Tu es ${ord(v.me.rank)} sur ${v.total} joueur${v.total > 1 ? 's' : ''}.` : `${v.total} joueur${v.total > 1 ? 's' : ''} classé${v.total > 1 ? 's' : ''}.`;
    list.replaceChildren(...boardRows(v, fmt));
    const got = v.me && achList(noteWorldRank(board, v.me.rank, v.total)); if (got) box.append(got);
  };
  if (choose != null && send != null && headers().Authorization && limitedScores()) pick(); else run();
  return box;
}

/**
 * Fin de partie d'un jeu solo : envoie le résultat et montre le classement mondial du mode joué
 * (record absolu, ou classement du jour pour le mode « du jour »). null si ce mode n'en a pas.
 * best : record personnel ({ score, replay }) ; il part à la place du score, pour rattraper les parties jouées hors ligne.
 * replay : partie d'un défi, déjà vue par quelqu'un : on montre le classement sans envoyer le score.
 */
export function worldRecord(meta, board, { score, best, lower, fmt, day = todayKey(), replay = false }) {
  const id = worldBoardId(meta, board, day); if (!id) return null;
  const daily = board === 'jour';
  // sans le jeu complet, le joueur choisit le score de quelle partie inscrire : c'est celui de cette partie
  const limited = !daily && !replay && limitedScores();
  const value = limited ? score : !daily && best && !best.replay ? best.score : replay ? null : score;
  const news = h('p.new-record', { style: { display: 'none' } });
  const fits = (x) => x != null && (lower || x > 0);
  const block = worldBlock(id, {
    // record personnel supprimé du classement par l'admin : c'est le score de cette partie qui compte
    send: fits(value) ? async () => { const r = await submitScore(id, value); return r?.refused && !replay && score !== value && fits(score) ? submitScore(id, score) : r; } : null, fmt,
    title: daily ? '🌍 Classement mondial du jour' : '🌍 Records du monde', choose: limited && fits(value) ? value : null,
    onRecord: () => { news.textContent = daily ? '🌍 En tête du monde aujourd’hui !' : '🌍 Record du monde !'; news.style.display = ''; seen.clear(); },
    onKept: () => { note.textContent = 'Ta première partie du jour compte pour le classement.'; note.style.display = ''; },
  });
  const note = h('p.faint', { style: { fontSize: '13px', margin: 0, display: 'none' } });
  if (replay && value == null) { note.textContent = 'Partie d’un défi : ce score ne compte pas pour le monde.'; note.style.display = ''; }
  block.prepend(news); block.append(note);
  return block;
}

const seen = new Map(); // meilleurs du monde déjà demandés, gardés une minute
async function boardSeen(id) {
  let e = seen.get(id);
  if (!e || Date.now() - e.at > 60_000) { e = { at: Date.now(), v: fetchBoard(id) }; seen.set(id, e); }
  const v = await e.v; if (!v) seen.delete(id);
  return v;
}

/** Écran d'accueil d'un jeu : « 🌍 Record du monde : 1 200 pts, par Léa » dans el (vide si inconnu ou hors ligne). */
export async function worldLine(el, meta, board, fmt) {
  const id = board === undefined ? null : worldBoardId(meta, board, todayKey());
  el.textContent = ''; el.dataset.board = id || '';
  if (!id || !navigator.onLine) return;
  const v = await boardSeen(id); if (!v) return;
  if (el.dataset.board !== id) return; // le mode a changé entre-temps
  const top = v.top[0];
  el.replaceChildren(h('span', board === 'jour' ? '🌍 Meilleur du jour :' : '🌍 Record du monde :'), ' ',
    top ? h('b', { translate: 'no' }, `${fmt(top.value)} · ${top.name}`) : h('b', 'à toi de l’établir !'));
}

/** Fiche d'un jeu : les classements du mode choisi (record du monde, classement du jour), dans el. fmt(v, mode). */
export function worldPanels(el, meta, mode, fmt) {
  const day = todayKey(), list = boardsOf(meta, mode, day), modeLabel = (b) => (b && meta.modes?.find((m) => m.id === b)?.label) || '';
  el.dataset.key = `${mode}`;
  if (!list.length) { el.replaceChildren(); return; }
  if (!navigator.onLine) { el.replaceChildren(h('p.faint', 'Hors ligne : classement mondial indisponible.')); return; }
  el.replaceChildren(h('h3', 'Classements'), ...list.map((b) => {
    const f = b.fmt || ((v) => fmt(v, b.board)); const label = b.kind === 'top' ? modeLabel(b.board) : '';
    const body = h('div.board-rows', h('p.faint', 'Chargement…')), count = h('small.faint');
    (async () => {
      if (b.levels) {
        const all = await Promise.all(Array.from({ length: b.levels }, (_, i) => boardSeen(b.id + (i + 1))));
        if (!all.some(Boolean)) { body.replaceChildren(h('p.faint', 'Classement mondial injoignable pour le moment.')); return; }
        body.replaceChildren(...all.map((v, i) => h('div.board-level', h('b', `Niveau ${i + 1}`), h('span', { translate: 'no' }, v?.top[0]?.name || '–'), h('span', v?.top[0] ? f(v.top[0].value) : ''))));
        return;
      }
      const v = await boardSeen(b.id);
      if (!v) { body.replaceChildren(h('p.faint', 'Classement mondial injoignable pour le moment.')); return; }
      if (v.total) count.textContent = `${v.total} joueur${v.total > 1 ? 's' : ''}`;
      body.replaceChildren(...(v.total ? boardRows(v, f) : [h('p.faint', 'Aucun score pour l’instant : ouvre le classement !')]));
    })();
    return h('div.world-board', h('div.board-head', h('b', b.kind === 'top' ? '🌍 Records du monde' : '📅 Aujourd’hui'), label && h('small.faint', label), count), body);
  }));
}
