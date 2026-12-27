/**
 * Liaison Mode Fête entre le grand écran et les téléphones manettes. Trois voies en même temps :
 *
 * - Relais Manigames (serveur Pixel Sports, salle Colyseus « fete ») : marche sur tous les réseaux,
 *   même quand la box Wi-Fi ou un pare-feu bloque la liaison directe.
 * - WebRTC direct (PeerJS) : le serveur public PeerJS ne sert qu'à se présenter, puis les messages
 *   vont directement du téléphone à l'écran.
 * - BroadcastChannel : onglets du même navigateur.
 *
 * Un message peut arriver par plusieurs voies : chacun porte un identifiant pour n'être traité qu'une fois.
 *
 * Tests en local : ?peer=127.0.0.1:9000 (serveur PeerJS) et ?relay=ws://127.0.0.1:2567 (serveur Pixel Sports)
 * avant le # de l'adresse ; ?relay=off ou ?peer=off coupe une voie.
 */
import { Peer } from 'peerjs';
import { Client } from '@colyseus/sdk';
import { foreign } from './dom.js';

const PREFIX = 'manigames-minigames-fete-';
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }];
const RELAY = 'wss://pixelsports.manigames.online';
const NET_ERRORS = ['network', 'server-error', 'socket-error', 'socket-closed', 'browser-incompatible', 'ssl-unavailable'];

const param = (k) => new URLSearchParams(location.search).get(k);
function peerOptions() {
  const opts = { debug: 0, config: { iceServers: ICE } };
  const local = param('peer');
  if (local && local !== 'off') { const [host, port] = local.split(':'); Object.assign(opts, { host, port: +port || 9000, path: '/', secure: false }); }
  return opts;
}
const useP2P = () => param('peer') !== 'off';
const relayUrl = () => { const r = param('relay'); return r === 'off' ? null : r || RELAY; };

/** Base commune : abonnés, BroadcastChannel et anti-doublons. */
function base(room) {
  const subs = new Set();
  const seen = new Set(); const order = [];
  const deliver = (m) => {
    if (!m || typeof m !== 'object' || !m.type) return;
    if (m.mid) { if (seen.has(m.mid)) return; seen.add(m.mid); order.push(m.mid); if (order.length > 3000) seen.delete(order.shift()); }
    foreign(m);
    subs.forEach((f) => f(m));
  };
  const bc = 'BroadcastChannel' in window ? new BroadcastChannel('mg-party-' + room) : null;
  if (bc) bc.onmessage = (e) => deliver(e.data);
  const stamp = (m) => ({ ...m, mid: Math.random().toString(36).slice(2, 10) });
  return { subs, deliver, bc, stamp, on: (f) => { subs.add(f); return () => subs.delete(f); } };
}

/**
 * Voie « relais » : salle Colyseus du serveur Pixel Sports. L'écran la crée avec le code, les manettes la rejoignent.
 * onState(up, err) à chaque changement. Se reconnecte toute seule.
 */
function relay(code, role, deliver, onState, onView = null) {
  const url = relayUrl();
  let room = null, up = false, dead = false, timer = null, turn = 0;
  if (!url) return { up: () => false, send() {}, sendView() {}, renew() {}, close() {} };
  const client = new Client(url);
  const set = (v, err) => { up = v; onState(v, err); };
  async function open() {
    if (dead) return;
    const mine = ++turn; // une ouverture plus récente annule celle-ci
    clearTimeout(timer);
    try {
      const r = role === 'host' ? await client.create('fete', { code, role }) : await client.join('fete', { code, role });
      if (dead || mine !== turn) { r.leave(); return; }
      // le serveur ne garde pas la place d'une connexion coupée : on rouvre tout de suite au lieu de laisser le client insister
      r.reconnection.enabled = false;
      room = r;
      r.onMessage('m', deliver);
      r.onMessage('v', (m) => onView?.(m));
      r.onLeave(() => { if (room !== r) return; room = null; set(false); if (!dead) timer = setTimeout(open, 700); });
      set(true);
    } catch (err) {
      if (mine !== turn) return;
      set(false, err);
      if (!dead) timer = setTimeout(open, 3000);
    }
  }
  open();
  return {
    up: () => up,
    send(m) { if (up && room) try { room.send('m', m); } catch { /* coupé, la reconnexion suit */ } },
    sendView(m) { if (up && room) try { room.send('v', m); } catch { /* coupé : l'écran distant redemandera la scène */ } },
    /** Connexion peut-être morte sans le savoir (téléphone endormi, réseau changé) : on en ouvre une neuve. */
    renew() { if (dead) return; const old = room; room = null; if (up) set(false); try { old?.leave(); } catch { /* déjà coupée */ } open(); },
    close() { dead = true; clearTimeout(timer); room?.leave(); room = null; },
  };
}

/**
 * Grand écran. onStatus('connecting' | 'online' | 'offline' | 'taken').
 * 'taken' : ce code de salon est déjà utilisé ailleurs, il faut en tirer un autre.
 * keep : on rouvre notre propre salon après un rechargement ; l'ancien peut rester pris quelques secondes, on insiste.
 */
export function hostNet(code, onStatus = () => {}, keep = false) {
  const b = base(code);
  const conns = new Set();
  let dead = false, wasUp = keep, retry = null, peerUp = false, peerDown = false, relayUp = false, relayDown = false;
  let last = '';
  const report = () => { const st = peerUp || relayUp ? 'online' : peerDown && relayDown ? 'offline' : 'connecting'; if (!dead && st !== last) onStatus((last = st)); };
  const rel = relay(code, 'host', b.deliver, (v, err) => {
    // code déjà pris : par un autre écran au départ ; ensuite c'est notre ancienne connexion pas encore fermée, et changer de code exclurait tous les joueurs
    if (err && !wasUp && /déjà pris/.test(String(err.message))) { onStatus('taken'); return; }
    if (v) wasUp = true;
    relayUp = v; relayDown = !v; report();
  });
  if (!relayUrl()) relayDown = true;

  const views = 'BroadcastChannel' in window ? new BroadcastChannel('mg-view-' + code) : null;

  let peer = null;
  function openPeer() {
    peer = new Peer(PREFIX + code, peerOptions());
    peer.on('open', () => { peerUp = wasUp = true; peerDown = false; report(); });
    peer.on('connection', (c) => {
      c.on('open', () => conns.add(c));
      c.on('data', (m) => b.deliver(m));
      c.on('close', () => conns.delete(c));
      c.on('error', () => conns.delete(c));
    });
    // Coupure avec le serveur de présentation : les manettes déjà là restent connectées, on se réinscrit.
    peer.on('disconnected', () => { if (dead) return; peerUp = false; report(); clearTimeout(retry); retry = setTimeout(() => { if (!dead && peer.disconnected && !peer.destroyed) peer.reconnect(); }, 2000); });
    peer.on('error', (err) => {
      if (dead) return;
      if (err.type === 'unavailable-id' && wasUp) { peer.destroy(); clearTimeout(retry); retry = setTimeout(() => { if (!dead) openPeer(); }, 4000); }
      else if (err.type === 'unavailable-id' && !relayUp) onStatus('taken');
      else if (NET_ERRORS.includes(err.type)) { peerUp = false; peerDown = true; report(); }
    });
  }
  if (useP2P()) openPeer(); else peerDown = true;

  return {
    on: b.on,
    send(m) {
      const s = b.stamp(m);
      b.bc?.postMessage(s);
      rel.send(s);
      conns.forEach((c) => { if (c.open) try { c.send(s); } catch { /* manette partie */ } });
    },
    /** Morceau de la copie du grand écran, pour les autres foyers (core/mirror.js). */
    sendView(m) { views?.postMessage(m); rel.sendView(m); },
    close() { dead = true; clearTimeout(retry); views?.close(); b.bc?.close(); b.subs.clear(); rel.close(); peer?.destroy(); },
  };
}

/**
 * Téléphone manette. onStatus('signal' | 'connecting' | 'blocked' | 'online' | 'lost' | 'noroom' | 'offline').
 * Les messages envoyés avant la connexion attendent et partent dès qu'une voie est prête.
 */
export function padNet(code, onStatus = () => {}) {
  const b = base(code);
  const queue = [];
  let conn = null, dead = false, timer = null, tries = 0, p2p = 'signal', wasOnline = false;
  let relayUp = false, relayErr = null, last = '';
  const p2pOpen = () => !!conn?.open;
  const flush = () => queue.splice(0).forEach((m) => { if (p2pOpen()) conn.send(m); rel.send(m); });
  const report = () => {
    if (dead) return;
    const online = relayUp || p2pOpen();
    let st = online ? 'online' : p2p;
    // le relais dit clairement qu'aucun écran n'a ouvert ce salon
    if (!online && relayErr && p2p !== 'blocked') st = 'noroom';
    if (online && !wasOnline) flush();
    if (!online && wasOnline) st = 'lost';
    wasOnline = online;
    if (st !== last) onStatus((last = st));
  };
  const setP2P = (st) => { p2p = st; report(); };

  // 521 = aucune salle avec ce code sur le relais (aucun écran n'a ouvert ce salon)
  const rel = relay(code, 'pad', b.deliver, (v, err) => { relayUp = v; if (v) relayErr = null; else if (err) relayErr = err.code === 521 || /no rooms found/i.test(String(err.message)) ? err : null; report(); });

  let peer = null;
  const again = (ms) => { clearTimeout(timer); timer = setTimeout(connect, ms); };
  function connect() {
    if (dead || !peer || peer.destroyed || p2pOpen()) return;
    if (peer.disconnected) { peer.reconnect(); return; }
    if (!tries) setP2P('connecting');
    const c = peer.connect(PREFIX + code, { reliable: true });
    conn = c;
    // L'écran est trouvé mais la liaison directe ne s'ouvre pas (routeur, pare-feu) : on le dit et on réessaie.
    const stall = setTimeout(() => { if (conn !== c || c.open || dead) return; conn = null; c.close(); tries++; setP2P('blocked'); again(3000); }, 10000);
    c.on('open', () => { clearTimeout(stall); if (conn !== c) return; tries = 0; setP2P('online'); });
    c.on('data', (m) => b.deliver(m));
    c.on('close', () => { if (conn !== c || dead) return; conn = null; setP2P('lost'); again(1500); });
    c.on('error', () => { if (conn !== c || dead) return; conn = null; again(2000); });
  }
  if (useP2P()) {
    peer = new Peer(peerOptions());
    peer.on('open', () => { if (!p2pOpen()) connect(); });
    peer.on('disconnected', () => { if (!dead) again(2000); });
    peer.on('error', (err) => {
      if (dead) return;
      if (err.type === 'peer-unavailable') { conn = null; tries++; setP2P('noroom'); again(Math.min(8000, 2000 + tries * 1000)); }
      else if (NET_ERRORS.includes(err.type)) { setP2P('offline'); again(4000); }
    });
  } else p2p = 'connecting';

  return {
    on: b.on,
    send(m) {
      const s = b.stamp(m);
      b.bc?.postMessage(s);
      const any = relayUp || p2pOpen();
      if (p2pOpen()) conn.send(s);
      rel.send(s);
      if (!any && m.type !== 'tap' && m.type !== 'emo') { queue.push(s); if (queue.length > 50) queue.shift(); }
    },
    retry() { tries = 0; connect(); },
    /** Plus de nouvelles de l'écran : on refait toutes les liaisons. */
    renew() { rel.renew(); const c = conn; conn = null; c?.close(); tries = 0; if (peer) again(300); report(); },
    close() { dead = true; clearTimeout(timer); b.bc?.close(); b.subs.clear(); rel.close(); peer?.destroy(); },
  };
}

/**
 * Écran d'un autre foyer (partie à distance) : reçoit la copie du grand écran, onChunk(morceau), et n'envoie que ses demandes.
 * Passe toujours par le relais ; BroadcastChannel sert quand les deux écrans sont dans le même navigateur.
 */
export function viewNet(code, onChunk, onStatus = () => {}) {
  const b = base(code), local = 'BroadcastChannel' in window ? new BroadcastChannel('mg-view-' + code) : null;
  if (local) local.onmessage = (e) => onChunk(e.data);
  const rel = relay(code, 'view', () => {}, (v, err) => onStatus(v ? 'online' : err && (err.code === 521 || /no rooms found/i.test(String(err.message))) ? 'noroom' : 'lost'), onChunk);
  return {
    send(m) { const s = b.stamp(m); b.bc?.postMessage(s); rel.send(s); },
    renew() { rel.renew(); },
    close() { local?.close(); b.bc?.close(); b.subs.clear(); rel.close(); },
  };
}

export const newRoomCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');
