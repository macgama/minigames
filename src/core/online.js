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
export function joinOnline(ctx, roomName, { msgs = [], title = 'Recherche de joueurs…', timeoutMs = 8000 } = {}) {
  const name = onlineName();
  if (!navigator.onLine) return Promise.resolve(null);
  const status = h('p.muted', 'Connexion au serveur…');
  const list = h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'center', maxWidth: '420px' } });
  const big = h('div.big-msg', { style: { fontSize: 'clamp(26px,7vw,40px)' } }, '🛰️');
  const box = h('div.center-stage', { style: { gap: '14px', textAlign: 'center', padding: '16px' } }, h('h2', title), big, status, list,
    h('p.faint', { style: { fontSize: '13px', maxWidth: '40ch' } }, 'Les places libres sont prises par des robots : la partie démarre même si tu es seul.'));
  ctx.stage.append(box);

  return new Promise((resolve) => {
    let room = null, settled = false;
    const done = (v) => { if (settled) return; settled = true; box.remove(); resolve(v); };
    ctx.onCleanup(() => { try { room?.leave(); } catch { /* déjà partie */ } done(null); });
    const giveUp = setTimeout(() => { if (!room) done(null); }, timeoutMs);
    new Client(serverUrl()).joinOrCreate(roomName, { name }).then((r) => {
      clearTimeout(giveUp);
      if (settled) { r.leave(); return; }
      room = r;
      const early = [];
      // messages arrivés entre « start » et l'abonnement du jeu
      const keep = (type) => (m) => early.push([type, m]);
      for (const t of msgs) r.onMessage(t, keep(t));
      r.take = (type) => early.filter((e) => e[0] === type).map((e) => e[1]);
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
