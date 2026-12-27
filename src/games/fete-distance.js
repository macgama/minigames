/**
 * Mode Fête à distance : page ouverte par le lien d'invitation (#/distance?room=ABCD).
 *  - à plusieurs devant un ordinateur ou une télé : le grand écran de l'organisateur, en direct, et un QR code pour les téléphones de ce foyer ;
 *  - seul avec un appareil : le même écran, et la manette habituelle en dessous (dans un cadre).
 * #/distance?host=ABCD : l'organisateur n'a qu'un appareil. Son grand écran et sa manette tournent dans deux cadres de cette page.
 */
import qrcode from 'qrcode-generator';
import './mode-fete.js'; // styles des épreuves, à recopier dans la scène
import '../styles/fete-distance.css';
import { h, clear, foreign } from '../core/dom.js';
import { setGame, leaveGame } from '../core/leave.js';
import { sfx } from '../core/sfx.js';
import { viewNet } from '../core/party-net.js';
import { assembler, mirrorView } from '../core/mirror-view.js';
import { chip, chips } from './fete-ui.js';
import { icon } from '../icons.js';

const NARROW = 760;
/** La manette occupe tout l'appareil quand on y joue ou qu'on y écrit ; sinon l'écran est au-dessus. */
const PAD_ALONE = ['home', 'lobby', 'jeu', 'gone', null, 'taupe', 'fleches', 'dessin', 'bougies', 'crepe', 'verre', 'maracas', 'tournevis', 'grattage', 'doigts', 'ordres', 'bebe', 'escargot', 'bille', 'statue'];
const base = () => location.href.split('#')[0];
const FRAME_ALLOW = 'accelerometer; gyroscope; magnetometer; camera; microphone; autoplay; screen-wake-lock; clipboard-write; web-share';

export function distance(root, params) {
  const clean = (v) => (v || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  const hosting = clean(params.get('host')), room = hosting || clean(params.get('room'));
  document.title = 'Mode Fête à distance · Minigames';
  const box = h('div.fd'); clear(root).append(box);
  const offs = []; let lock = null;
  const stayAwake = async () => { try { if (!lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch { lock = null; /* refusé : sans conséquence sur la partie */ } };
  const on = (t, k, f) => { t.addEventListener(k, f); offs.push(() => t.removeEventListener(k, f)); };
  on(document, 'visibilitychange', () => { if (lock === null && document.visibilityState === 'visible') stayAwake(); });

  const protect = (text = 'La soirée continue sans vous. Vous pourrez revenir avec le même lien.') => setGame({ net: () => true, text });

  /** Sortie de la page entière, depuis n'importe lequel de ses cadres. */
  const leave = (to = '#/') => { setGame(null); location.hash = to; };
  let hostFrame = null; // l'organisateur : on passe par son grand écran, qui prévient les autres joueurs avant de fermer
  const quit = () => { sfx.click(); leaveGame(() => { if (hostFrame) hostFrame.contentWindow.location.hash = '#/'; else leave(); }); };
  on(window, 'message', (e) => {
    if (e.origin !== location.origin || !e.data?.fete || ![...box.querySelectorAll('iframe')].some((f) => f.contentWindow === e.source)) return;
    if (e.data.phase === 'ask-quit') quit();
    // le grand écran de ce cadre prévient d'abord les autres joueurs qu'il s'en va
    if (e.data.phase === 'quit') setTimeout(() => { if (box.isConnected) leave(/^#\/(?!distance)/.test(e.data.to || '') ? e.data.to : '#/'); }, 250);
  });
  const quitBtn = () => h('button.btn.btn-icon', { 'aria-label': 'Quitter la partie', title: 'Quitter la partie', onclick: quit }, '✕');
  const homeBtn = (big = false) => h(big ? 'button.btn.btn-primary.btn-lg' : 'button.btn', { onclick: () => leave() }, 'Accueil');

  /** Manette habituelle, dans un cadre. onPhase(phase, message) suit ce qu'elle affiche. */
  function padBox(onPhase) {
    const frame = h('iframe.fd-pad-frame', { title: 'Manette', allow: FRAME_ALLOW, src: `${base()}#/manette?room=${room}` });
    on(window, 'message', (e) => { if (e.origin === location.origin && e.source === frame.contentWindow && e.data?.fete && e.data.part === 'pad') onPhase(e.data.phase === 'mini' && PAD_ALONE.includes(e.data.game) ? e.data.game : e.data.phase, e.data); });
    return h('div.fd-pad-box', frame);
  }

  // ——— Écran de l'organisateur, recopié ———
  /** Reste branché sur le salon. solo : la manette est sur cette page, pas besoin du QR code. */
  function watch(screen, solo) {
    const me = 'v-' + Math.random().toString(36).slice(2, 10);
    const area = h('div.fd-view'), info = h('div.fd-info'), net = h('div.fd-net', { role: 'status' }); net.hidden = true;
    screen.append(area, info); box.append(net);
    const view = mirrorView(area); let live = false, over = false, heard = 0, status = 'connecting', hall = null, qrOpen = false, away = null, awayTimer = null, lastAt = 0;
    const setAway = (v) => { clearTimeout(awayTimer); awayTimer = null; away = v; };
    const say = (extra = {}) => link.send({ type: 'view', v: me, ...extra });
    const asm = assembler((m) => {
      // une nouvelle partie passe aussi par « away » : on n'en parle que si rien ne suit
      if (m.t === 'away') { clearTimeout(awayTimer); awayTimer = setTimeout(() => { setAway(m); qrOpen = false; paint(); }, 1200); return; }
      if (m.t === 'lobby' || m.t === 'full') setAway(null);
      if (m.t === 'pic' || m.t === 'full' || m.t === 'ops') view.push(m);
      if (m.t === 'lobby') { live = false; over = false; hall = foreign(m); view.quiet(); }
      if (m.t === 'full') { live = true; over = false; }
      if (m.t === 'end') { over = true; view.quiet(); }
      if (m.t !== 'ops' && m.t !== 'pic') paint();
    }, () => say({ ask: 1 }));
    const link = viewNet(room, (c) => { heard = lastAt = Date.now(); asm.chunk(c); }, (st) => { status = st; if (st === 'online') { asm.restart(); say({ ask: 1 }); } paint(); });
    const qr = () => { const q = qrcode(0, 'M'); q.addData(`${base()}#/manette?room=${room}`); q.make(); return h('div.fd-qr', { html: q.createSvgTag({ scalable: true, margin: 0 }) }); };
    function paint() {
      const lost = away || (lastAt && status === 'noroom' && Date.now() - lastAt > 12000 ? { over } : null); // page de l'organisateur fermée
      net.hidden = !(lost ? live : live && status !== 'online' && Date.now() - heard > 4000);
      net.textContent = lost ? '👋 L’organisateur a quitté la partie' : status === 'noroom' ? '🟠 L’organisateur est déconnecté…' : '🟠 Connexion perdue, reconnexion…';
      if (lost && !(lost.over && live)) {
        info.hidden = false; net.hidden = true; view.quiet();
        info.replaceChildren(h('div', { style: { fontSize: '56px' } }, '👋'), h('div.big-msg', 'L’organisateur a quitté la partie'), h('p.muted', { style: { maxWidth: '440px' } }, 'Si la soirée reprend, elle s’affichera ici toute seule : laisse cette page ouverte.'), homeBtn(true));
        return;
      }
      info.hidden = live && !qrOpen;
      if (info.hidden) return;
      const join = () => h('div.fd-room', qr(), h('div', h('div.muted', 'Scannez avec vos téléphones'), h('div.fd-code.mono', { translate: 'no' }, room)));
      if (qrOpen && live) { info.replaceChildren(h('div.big-msg', 'Rejoindre la partie'), join(), h('button.btn.btn-primary', { onclick: () => { qrOpen = false; paint(); } }, 'Fermer')); return; }
      if (!hall) {
        info.replaceChildren(h('div', { style: { fontSize: '56px' } }, status === 'noroom' ? '🔎' : '📡'), h('div.big-msg', status === 'noroom' ? 'Salon introuvable' : 'Connexion au grand écran…'),
          h('p.muted', { style: { maxWidth: '440px' } }, status === 'noroom' ? `Le salon ${room} n’est pas ouvert. L’organisateur doit avoir le Mode Fête affiché sur son écran. On réessaie tout seul.` : 'L’image de l’organisateur arrive dans un instant.'), homeBtn());
        return;
      }
      const list = hall.players || [];
      info.replaceChildren(h('div.big-msg', '🎉 La soirée va commencer'), solo ? '' : join(),
        list.length ? chips(list.map((p) => chip({ ...p, name: String(p.name), photo: p.photo ? view.pic(p.photo) : null }, ''))) : h('p.muted', 'Aucun joueur pour l’instant.'),
        h('p.muted', 'L’organisateur choisit les jeux et lance la partie. Elle s’affichera ici.'));
    }
    paint(); say({ ask: 1 });
    const pulse = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      say(heard ? {} : { ask: 1 }); paint();
      if (heard && Date.now() - heard > 12000) { heard = Date.now(); link.renew(); }
    }, 4000);
    on(document, 'visibilitychange', () => { if (document.visibilityState === 'visible') say({ ask: 1 }); });
    on(window, 'online', () => link.renew());
    on(window, 'pagehide', () => say({ bye: 1 }));
    offs.push(() => { clearInterval(pulse); clearTimeout(awayTimer); say({ bye: 1 }); asm.close(); view.close(); link.close(); });
    return { toggleQr() { qrOpen = !qrOpen; paint(); }, get over() { return over; } };
  }
  const muteBtn = () => { const b = h('button.btn.btn-icon', { onclick: () => { sfx.setMuted(!sfx.muted); draw(); } }); const draw = () => { b.innerHTML = icon(sfx.muted ? 'mute' : 'sound'); b.setAttribute('aria-label', sfx.muted ? 'Activer le son' : 'Couper le son'); }; draw(); return b; };

  /** Un foyer à plusieurs : tout l'appareil sert de grand écran. */
  function big() {
    const screen = h('div.fd-screen'); box.replaceChildren(screen); const w = watch(screen, false);
    const full = document.documentElement.requestFullscreen ? h('button.btn', { 'aria-label': 'Plein écran', onclick: () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); } }, '⛶') : '';
    box.append(h('div.fd-tools', h('button.btn', { onclick: () => w.toggleQr() }, '📱 QR code'), muteBtn(), full, quitBtn()));
    stayAwake();
  }
  /** Une personne, un appareil : l'écran et la manette ensemble. */
  function solo() {
    const screen = h('div.fd-screen'), zoom = h('button.btn', { 'aria-label': 'Agrandir l’écran', onclick: () => { box.classList.toggle('big'); } }, '⤢');
    box.classList.add('solo');
    const tools = h('div.fd-tools', muteBtn(), zoom, quitBtn()); screen.append(tools);
    box.replaceChildren(screen, padBox((phase, m) => { box.classList.remove('big'); box.classList.toggle('split', !!m.joined && !PAD_ALONE.includes(phase)); }));
    watch(screen, true); stayAwake();
  }
  /** L'organisateur n'a qu'un appareil. */
  function host() {
    box.classList.add('solo');
    const frame = h('iframe.fd-host-frame', { title: 'Grand écran', allow: FRAME_ALLOW, src: `${base()}#/jeu/mode-fete?auto=1` }); hostFrame = frame;
    const screen = h('div.fd-screen', frame, h('div.fd-tools', h('button.btn', { 'aria-label': 'Agrandir l’écran', onclick: () => { wide = !wide; lay(); } }, '⤢'), quitBtn()));
    let phase = 'lobby', pad = null, tab = 'pad', wide = false, grow = 1, seen = null;
    const tabs = h('div.fd-tabs'), playing = () => phase === 'play' || phase === 'over';
    const go = (t) => () => { tab = t; sfx.click(); lay(); };
    function lay() {
      const alone = PAD_ALONE.includes(pad);
      box.classList.toggle('split', playing() && !alone); box.classList.toggle('big', playing() && wide);
      box.classList.toggle('tabbed', !playing()); tabs.hidden = playing();
      box.classList.toggle('host-full', !playing() && tab === 'host');
      tabs.replaceChildren(h('button.btn', { 'aria-pressed': String(tab === 'pad'), onclick: go('pad') }, '🎮 Ma manette'), h('button.btn', { 'aria-pressed': String(tab === 'host'), onclick: go('host') }, '🎉 La soirée'));
      size();
    }
    /** Pendant une partie, l'écran est dessiné plus large puis réduit, pour montrer autant de choses qu'un vrai grand écran. */
    function size() {
      const W = screen.clientWidth, H = screen.clientHeight, k = playing() && !wide ? Math.max(1, NARROW / W) * grow : 1;
      Object.assign(frame.style, k > 1 ? { width: `${W * k}px`, height: `${H * k}px`, transform: `scale(${1 / k})` } : { width: '', height: '', transform: '' });
    }
    const fit = setInterval(() => {
      const s = playing() && frame.contentDocument?.querySelector('.fete'); if (!s) return;
      if (s.firstChild !== seen) { seen = s.firstChild; if (grow !== 1) { grow = 1; size(); } }
      while (grow < 2 && (s.scrollHeight > s.clientHeight + 6 || s.scrollWidth > s.clientWidth + 6)) { grow *= 1.1; size(); }
    }, 200);
    const padEl = padBox((ph, m) => { const was = pad; pad = m.joined ? ph : null; if (pad === 'home' && was === null && !playing()) { tab = 'host'; } lay(); });
    on(window, 'message', (e) => { if (e.origin === location.origin && e.source === frame.contentWindow && e.data?.fete && e.data.part === 'host') { if (phase !== e.data.phase) { phase = e.data.phase; wide = false; if (phase === 'after') tab = 'host'; lay(); } } });
    on(window, 'resize', size);
    offs.push(() => clearInterval(fit));
    box.replaceChildren(screen, padEl, tabs); lay(); stayAwake();
  }

  function choose() {
    const phone = Math.min(innerWidth, innerHeight) < 600;
    const go = (f) => () => { sfx.unlock(); sfx.ok(); protect(); f(); };
    const ways = [
      h('button.fd-way', { class: phone ? 'best' : '', onclick: go(solo) }, h('span.ic', '📱'), h('b', 'Je joue seul sur cet appareil'), h('small', 'Le grand écran en haut, ta manette en bas. Rien d’autre à ouvrir.')),
      h('button.fd-way', { class: phone ? '' : 'best', onclick: go(big) }, h('span.ic', '📺'), h('b', 'Cet appareil sert de grand écran'), h('small', 'Pour un ordinateur ou une télé. Chacun joue avec son téléphone, seul ou à plusieurs.')),
    ];
    box.replaceChildren(h('div.fd-info', h('div.logo', h('span.logo-mark', { html: icon('logo') }), 'Minigames'), h('div.big-msg', '🌍 La soirée à distance'), h('p.muted', { style: { maxWidth: '520px' } }, 'Tu vas voir le même grand écran que l’organisateur, en direct. Comment joues-tu ?'),
      h('div.fd-ways', phone ? ways : ways.reverse()), h('p.faint', { translate: 'no' }, `Salon ${room}`), homeBtn()));
  }
  if (room.length !== 4) box.append(h('div.fd-info', h('div', { style: { fontSize: '56px' } }, '🔗'), h('div.big-msg', 'Lien incomplet'), h('p.muted', 'Demande à l’organisateur de renvoyer l’invitation.'), h('a.btn', { href: '#/' }, 'Accueil')));
  else if (hosting) { protect('La partie est gardée sur cet appareil : vous pourrez la reprendre.'); host(); } else choose();
  return () => { offs.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); lock?.release(); clear(root); };
}
