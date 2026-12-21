/**
 * Parties en ligne (Tap Royale, Course de Mots, Pixel War Mini) sur le serveur Pixel Sports (Colyseus).
 * Salles « mg-royale », « mg-mots », « mg-pixelwar » : voir server/src/rooms/MinigamesRooms.ts dans macgama/mmosports.
 *
 * joinOnline() affiche la salle d'attente (« 12 joueurs, départ dans 8 s ») et rend la salle une fois la partie lancée,
 * ou null si le serveur est injoignable : le jeu repart alors contre des robots.
 * Tests en local : ?relay=ws://127.0.0.1:2567 avant le # de l'adresse.
 */
import { Client } from '@colyseus/sdk';
import { h } from './dom.js';
import { account } from './compte.js';

const SERVER = 'wss://pixelsports.manigames.online';
const serverUrl = () => { const r = new URLSearchParams(location.search).get('relay'); return r && r !== 'off' ? r : SERVER; };

/** Pseudo affiché aux autres : celui du compte ManiGames, sinon « Joueur 123 » (gardé pour la session). */
export function onlineName() {
  const a = account();
  if (a?.name) return a.name;
  let n = sessionStorage.getItem('mg:guestName');
  if (!n) { n = `Joueur ${100 + Math.floor(Math.random() * 900)}`; sessionStorage.setItem('mg:guestName', n); }
  return n;
}

/**
 * Rejoint une partie publique. Résout { room, start, name } (start = message « start » du serveur) ou null.
 * Les messages reçus avant que le jeu ne s'abonne sont gardés : room.take(type) les rend.
 */
export function joinOnline(ctx, roomName, { msgs = [], title = 'Recherche de joueurs…', timeoutMs = 8000, join = {}, note = 'Les places libres sont prises par des robots : la partie démarre même si tu es seul.' } = {}) {
  const name = onlineName();
  if (!navigator.onLine) return Promise.resolve(null);
  const status = h('p.muted', 'Connexion au serveur…');
  const list = h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'center', maxWidth: '420px' } });
  const big = h('div.big-msg', { style: { fontSize: 'clamp(26px,7vw,40px)' } }, '🛰️');
  const box = h('div.center-stage', { style: { gap: '14px', textAlign: 'center', padding: '16px' } }, h('h2', title), big, status, list,
    h('p.faint', { style: { fontSize: '13px', maxWidth: '40ch' } }, note));
  ctx.stage.append(box);

  return new Promise((resolve) => {
    let room = null, settled = false;
    const done = (v) => { if (settled) return; settled = true; box.remove(); resolve(v); };
    ctx.onCleanup(() => { try { room?.leave(); } catch { /* déjà partie */ } done(null); });
    const giveUp = setTimeout(() => { if (!room) done(null); }, timeoutMs);
    new Client(serverUrl()).joinOrCreate(roomName, { ...join, name }).then((r) => {
      clearTimeout(giveUp);
      if (settled) { r.leave(); return; }
      room = r;
      const early = [];
      // messages arrivés entre « start » et l'abonnement du jeu
      const taken = new Set();
      const keep = (type) => (m) => { if (!taken.has(type)) early.push([type, m]); };
      for (const t of msgs) r.onMessage(t, keep(t));
      r.take = (type) => { taken.add(type); return early.filter((e) => e[0] === type).map((e) => e[1]); };
      r.onMessage('lobby', (m) => {
        big.textContent = m.left > 0 ? `${m.left} s` : 'C’est parti !';
        status.textContent = `${m.players} joueur${m.players > 1 ? 's' : ''} connecté${m.players > 1 ? 's' : ''} (max ${m.max})`;
        list.replaceChildren(...m.names.map((n) => h('span.chip', n === name ? { style: { background: 'var(--brand-1)', color: '#fff', borderColor: 'transparent' } } : {}, n)));
      });
      r.onMessage('start', (m) => done({ room: r, start: m, name }));
      r.onLeave(() => { if (!settled) done(null); });
    }).catch(() => { clearTimeout(giveUp); done(null); });
  });
}

/** Petit bandeau quand le serveur ne répond pas. */
export function offlineNotice(ctx) {
  const n = h('div.chip', { style: { position: 'absolute', top: '8px', left: '50%', transform: 'translateX(-50%)', zIndex: 20, background: 'rgba(0,0,0,.6)' } }, '📡 Serveur injoignable : partie contre des robots');
  ctx.stage.append(n); setTimeout(() => n.remove(), 4000);
}

/**
 * Course au score en ligne (salle « mg-course ») : tout le monde joue la même partie que les autres (même graine),
 * avec le classement en direct en haut de l'écran. Rend { seed, score(n) } ou null (pas de serveur : partie solo).
 * Le jeu appelle race.score(n) quand son score change ; ctx.end est enrobé : il envoie le score final,
 * attend les autres, puis affiche le classement avec les résultats.
 */
export async function joinRace(ctx, { title } = {}) {
  const net = await joinOnline(ctx, 'mg-course', { msgs: ['board', 'final'], join: { game: ctx.meta.id }, title: title || `${ctx.meta.title} en ligne`,
    note: 'Tout le monde joue la même partie. Seul, tu affrontes les fantômes 👻 des dernières parties.' });
  if (!ctx.alive) return null;
  if (!net) { offlineNotice(ctx); return null; }
  const { room } = net, me = room.sessionId;
  let board = net.start.board, final = null, myScore = 0, sent = -1, ending = false;
  room.onMessage('board', (b) => { board = b; paint(); });
  room.onMessage('final', (b) => { final = b; });
  room.take('board'); final = room.take('final').pop() || null;
  const chip = (p, i) => h('span.chip', { style: { fontSize: '12px', padding: '2px 8px', ...(p.id === me ? { background: 'var(--brand-1)', color: '#fff', borderColor: 'transparent' } : {}) } },
    `${i + 1}. ${p.id === me ? 'Toi' : p.name}${p.ghost ? ' 👻' : ''} ${p.id === me ? myScore : p.score}${p.done && p.id !== me ? ' ✓' : ''}`);
  const bar = h('div', { style: { position: 'absolute', top: '4px', left: '50%', transform: 'translateX(-50%)', zIndex: 12, display: 'flex', gap: '4px', flexWrap: 'wrap', justifyContent: 'center', maxWidth: '96%', pointerEvents: 'none' } });
  const sorted = () => board.map((p) => (p.id === me ? { ...p, score: myScore } : p)).sort((a, b) => b.score - a.score);
  const paint = () => { if (!ending) bar.replaceChildren(...sorted().map(chip)); };
  ctx.stage.append(bar); paint();
  const origEnd = ctx.end;
  ctx.end = async (res) => {
    if (ending) return; ending = true; bar.remove();
    if (res.score != null) myScore = res.score;
    try { room.send('s', { score: myScore, done: true }); } catch { /* coupé */ }
    const live = h('div', { style: { display: 'grid', gap: '6px', minWidth: 'min(80vw,320px)' } });
    const wait = h('div.overlay', h('div.card', { style: { textAlign: 'center' } }, h('h2', 'Partie terminée !'), h('p.muted', 'Les autres joueurs finissent…'), live));
    ctx.stage.append(wait);
    for (let i = 0; i < 2400 && !final && ctx.alive; i++) {
      live.replaceChildren(...sorted().map((p, k) => h('div.chip', { style: { display: 'flex', justifyContent: 'space-between', ...(p.id === me ? { background: 'var(--brand-1)', color: '#fff', borderColor: 'transparent' } : {}) } }, h('span', `${k + 1}. ${p.id === me ? 'Toi' : p.name}${p.ghost ? ' 👻' : ''}`), h('span', `${p.id === me ? myScore : p.score}${p.done || p.id === me ? '' : ' ⏳'}`))));
      await new Promise((r) => setTimeout(r, 250));
      if (room.connection && room.connection.isOpen === false) break;
    }
    wait.remove();
    const fin = (final || sorted()).map((p) => (p.id === me ? { ...p, score: myScore } : p)).sort((a, b) => b.score - a.score);
    const rank = fin.findIndex((p) => p.id === me) + 1;
    origEnd({
      ...res,
      win: rank === 1 && fin.length > 1 ? true : res.win,
      title: fin.length > 1 ? (rank === 1 ? `🏆 1er sur ${fin.length} en ligne !` : `${rank}e sur ${fin.length} en ligne`) : res.title,
      extra: h('div', h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'center', marginBottom: '10px' } }, fin.map(chip)), res.extra || null),
    });
  };
  return {
    seed: net.start.seed,
    score(n) { myScore = n; paint(); if (n !== sent) { sent = n; try { room.send('s', { score: n }); } catch { /* coupé */ } } },
  };
}

/**
 * Arène temps réel (salle « mg-arene ») : le premier joueur (l'hôte) fait tourner la partie et envoie l'état,
 * les autres envoient leurs commandes. Rend null sans serveur (le jeu repart contre les robots).
 * { seed, seat, seats (pseudos par place), host, send(m), on(fn), onHostLeft(fn) }
 * Chez l'hôte, on(fn) reçoit { s: place, m } (ou { s, gone: true }) ; chez les autres, l'état tel quel.
 */
export async function joinArena(ctx, { max = 4, title } = {}) {
  const net = await joinOnline(ctx, 'mg-arene', { msgs: ['m', 'hostleft'], join: { game: ctx.meta.id, max }, title: title || `${ctx.meta.title} en ligne`,
    note: 'Jusqu’à ' + max + ' joueurs. Les places libres sont prises par des robots : la partie démarre même si tu es seul.' });
  if (!ctx.alive) return null;
  if (!net) { offlineNotice(ctx); return null; }
  const { room, start } = net;
  const subs = [], hl = [];
  const early = [...room.take('m')];
  room.onMessage('m', (m) => subs.forEach((f) => f(m)));
  room.onMessage('hostleft', (m) => hl.forEach((f) => f(m)));
  return {
    seed: start.seed, seat: start.seat, seats: start.seats, host: start.host,
    send: (m) => { try { room.send('m', m); } catch { /* coupé */ } },
    on: (f) => { subs.push(f); early.splice(0).forEach(f); },
    onHostLeft: (f) => hl.push(f),
  };
}

/** L'hôte est parti : fin de partie pour les autres. */
export function hostLeft(ctx, name, endFn) {
  ctx.overlay(h('div', { style: { fontSize: '48px' } }, '📡'), h('h2', `${name || 'L’hôte'} a quitté la partie`), h('p.muted', 'La partie s’arrête là.'), h('button.btn.btn-primary.btn-block', { onclick: endFn }, 'Continuer'));
}
