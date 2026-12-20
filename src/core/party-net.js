/**
 * Liaison Mode Fête entre le grand écran et les téléphones manettes.
 *
 * - Entre appareils différents : WebRTC (PeerJS). Le serveur PeerJS ne sert qu'à se présenter ;
 *   ensuite les messages passent directement de téléphone à écran (aucun serveur à nous).
 * - Dans le même navigateur (onglets) : BroadcastChannel, comme avant.
 * Chaque message porte un identifiant pour ne pas le traiter deux fois quand les deux voies l'apportent.
 *
 * Pour tester avec un serveur PeerJS local : ajouter ?peer=localhost:9000 avant le # de l'adresse.
 */
import { Peer } from 'peerjs';

const PREFIX = 'manigames-minigames-fete-';
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }];

function peerOptions() {
  const opts = { debug: 0, config: { iceServers: ICE } };
  const local = new URLSearchParams(location.search).get('peer');
  if (local) { const [host, port] = local.split(':'); Object.assign(opts, { host, port: +port || 9000, path: '/', secure: false }); }
  return opts;
}

/** Base commune : abonnés, BroadcastChannel et anti-doublons. */
function base(room) {
  const subs = new Set();
  const seen = new Set(); const order = [];
  const deliver = (m) => {
    if (!m || typeof m !== 'object' || !m.type) return;
    if (m.mid) { if (seen.has(m.mid)) return; seen.add(m.mid); order.push(m.mid); if (order.length > 400) seen.delete(order.shift()); }
    subs.forEach((f) => f(m));
  };
  const bc = 'BroadcastChannel' in window ? new BroadcastChannel('mg-party-' + room) : null;
  if (bc) bc.onmessage = (e) => deliver(e.data);
  const stamp = (m) => ({ ...m, mid: Math.random().toString(36).slice(2, 10) });
  return { subs, deliver, bc, stamp, on: (f) => { subs.add(f); return () => subs.delete(f); } };
}

/**
 * Grand écran. onStatus('connecting' | 'online' | 'offline' | 'taken').
 * 'taken' : ce code de salon est déjà utilisé ailleurs, il faut en tirer un autre.
 */
export function hostNet(room, onStatus = () => {}) {
  const b = base(room);
  const conns = new Set();
  let dead = false, retry = null;
  const peer = new Peer(PREFIX + room, peerOptions());
  onStatus('connecting');
  peer.on('open', () => onStatus('online'));
  peer.on('connection', (c) => {
    c.on('open', () => conns.add(c));
    c.on('data', (m) => b.deliver(m));
    c.on('close', () => conns.delete(c));
    c.on('error', () => conns.delete(c));
  });
  // Coupure avec le serveur de présentation : les manettes déjà là restent connectées, on se réinscrit.
  peer.on('disconnected', () => { if (dead) return; onStatus('connecting'); clearTimeout(retry); retry = setTimeout(() => { if (!dead && peer.disconnected && !peer.destroyed) peer.reconnect(); }, 2000); });
  peer.on('error', (err) => {
    if (dead) return;
    if (err.type === 'unavailable-id') onStatus('taken');
    else if (['network', 'server-error', 'socket-error', 'socket-closed', 'browser-incompatible', 'ssl-unavailable'].includes(err.type)) onStatus('offline');
  });
  return {
    on: b.on,
    send(m) { const s = b.stamp(m); b.bc?.postMessage(s); conns.forEach((c) => { if (c.open) try { c.send(s); } catch { /* manette partie */ } }); },
    close() { dead = true; clearTimeout(retry); b.bc?.close(); b.subs.clear(); peer.destroy(); },
  };
}

/**
 * Téléphone manette. onStatus('signal' | 'connecting' | 'blocked' | 'online' | 'lost' | 'noroom' | 'offline').
 * Les messages envoyés avant la connexion attendent et partent dès qu'elle est prête.
 */
export function padNet(room, onStatus = () => {}) {
  const b = base(room);
  const queue = [];
  let conn = null, dead = false, timer = null, tries = 0;
  const peer = new Peer(peerOptions());
  const again = (ms) => { clearTimeout(timer); timer = setTimeout(connect, ms); };
  function connect() {
    if (dead || peer.destroyed || conn?.open) return;
    if (peer.disconnected) { peer.reconnect(); return; }
    if (!tries) onStatus('connecting');
    const c = peer.connect(PREFIX + room, { reliable: true });
    conn = c;
    // L'écran est trouvé mais la liaison directe ne s'ouvre pas (routeur, pare-feu) : on le dit et on réessaie.
    const stall = setTimeout(() => { if (conn !== c || c.open || dead) return; conn = null; c.close(); tries++; onStatus('blocked'); again(1500); }, 10000);
    c.on('open', () => { clearTimeout(stall); if (conn !== c) return; tries = 0; onStatus('online'); queue.splice(0).forEach((m) => c.send(m)); });
    c.on('data', (m) => b.deliver(m));
    c.on('close', () => { if (conn !== c || dead) return; conn = null; onStatus('lost'); again(1500); });
    c.on('error', () => { if (conn !== c || dead) return; conn = null; again(2000); });
  }
  peer.on('open', () => { if (!conn?.open) connect(); });
  peer.on('disconnected', () => { if (!dead) again(2000); });
  peer.on('error', (err) => {
    if (dead) return;
    if (err.type === 'peer-unavailable') { conn = null; tries++; onStatus('noroom'); again(Math.min(8000, 2000 + tries * 1000)); }
    else if (['network', 'server-error', 'socket-error', 'socket-closed', 'browser-incompatible', 'ssl-unavailable'].includes(err.type)) { onStatus('offline'); again(4000); }
  });
  return {
    on: b.on,
    send(m) { const s = b.stamp(m); b.bc?.postMessage(s); if (conn?.open) conn.send(s); else if (m.type !== 'tap') { queue.push(s); if (queue.length > 50) queue.shift(); } },
    retry() { tries = 0; connect(); },
    close() { dead = true; clearTimeout(timer); b.bc?.close(); b.subs.clear(); peer.destroy(); },
  };
}

export const newRoomCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');
