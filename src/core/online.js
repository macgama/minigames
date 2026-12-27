/**
 * Parties en ligne (Tap Royale, Course de Mots, Pixel War Mini) sur le serveur Pixel Sports (Colyseus).
 * Salles « mg-royale », « mg-mots », « mg-pixelwar » : voir server/src/rooms/MinigamesRooms.ts dans macgama/mmosports.
 *
 * joinOnline() propose une partie publique (« 12 joueurs, départ dans 8 s ») ou un salon privé entre amis, et rend la salle une fois la partie lancée,
 * ou null si le serveur est injoignable : le jeu repart alors contre des robots.
 * Tests en local : ?relay=ws://127.0.0.1:2567 avant le # de l'adresse.
 */
import { Client } from '@colyseus/sdk';
import { h, foreign } from './dom.js';
import { onlineName } from './who.js';
import { account } from './compte.js';
import { newRoomCode } from './party-net.js';
import { invite, inviteUrl, codeEntry, hashCode } from './salon.js';

const SERVER = 'wss://pixelsports.manigames.online';
const serverUrl = () => { const r = new URLSearchParams(location.search).get('relay'); return r && r !== 'off' ? r : SERVER; };

export { onlineName };

const LAST = 'mg:salon'; // dernier salon privé : « jeu:CODE »
let stay = null; // salon à retrouver tout de suite avec « Rejouer » : { game, code, until }
let quit = ''; // salon du lien d'invitation, quitté exprès

/**
 * Parties à plusieurs en ligne : au choix, une partie publique (joueurs au hasard, départ automatique) ou un salon privé
 * (« <salle>-salon » sur le serveur) avec lien, code et QR code, lancé par le premier arrivé quand tout le monde est là.
 * Le lien #/jeu/<id>?salon=ABCD entre directement dans le salon.
 *
 * Résout { room, start, name, humans, code } (start = message « start » du serveur) ou null si le serveur est injoignable.
 * Les messages reçus avant que le jeu ne s'abonne sont gardés : room.take(type) les rend.
 */
export function joinOnline(ctx, roomName, { msgs = [], title = 'Recherche de joueurs…', timeoutMs = 8000, join = {}, note = 'Les places libres sont prises par des robots : la partie démarre même si tu es seul.', salonNote = 'Les places libres sont prises par des robots.' } = {}) {
  const game = ctx.meta.id;
  let name = onlineName();
  if (!navigator.onLine) return Promise.resolve(null);
  ctx.net = true;
  const box = h('div.center-stage.salon-box');
  ctx.stage.append(box);

  return new Promise((resolve) => {
    let room = null, settled = false, humans = 1; // humans : vrais joueurs dans la salle au départ
    let turn = 0; // change à chaque écran : une réponse en retard du serveur est ignorée
    const done = (v) => { if (settled) return; settled = true; ctx.net = !!v; box.remove(); resolve(v); };
    const leave = () => { turn++; const r = room; room = null; try { r?.leave(); } catch { /* déjà partie */ } };
    ctx.onCleanup(() => { if (!settled) { leave(); done(null); } else { try { room?.leave(); } catch { /* déjà partie */ } } });

    /** Garde les messages arrivés entre « start » et l'abonnement du jeu, et rend la salle au départ. */
    const wire = (r, code, onLobby) => {
      room = r;
      const early = [], taken = new Set();
      for (const t of msgs) r.onMessage(t, (m) => { if (!taken.has(t)) early.push([t, m]); });
      r.take = (type) => { taken.add(type); return early.filter((e) => e[0] === type).map((e) => e[1]); };
      r.onMessage('lobby', (m) => { humans = m.players; if (room === r && !settled) onLobby(m); });
      r.onMessage('start', (m) => {
        if (room !== r) return;
        if (code) stay = { game, code, until: Date.now() + 15 * 60_000 };
        done({ room: r, start: m, name, humans, code });
      });
    };
    const people = (names, mine) => names.map((n, i) => h('span.chip', { class: mine(n, i) ? 'me' : '', translate: 'no' }, n));

    function publicGame() {
      const mine = ++turn;
      const status = h('p.muted', 'Connexion au serveur…'), list = h('div.salon-players');
      const big = h('div.big-msg', { style: { fontSize: 'clamp(26px,7vw,40px)' } }, '🛰️');
      box.replaceChildren(h('h2', title), big, status, list, h('p.faint', { style: { fontSize: '13px', maxWidth: '40ch' } }, note));
      const giveUp = setTimeout(() => { if (!room && mine === turn) done(null); }, timeoutMs);
      new Client(serverUrl()).joinOrCreate(roomName, { ...join, name }).then((r) => {
        clearTimeout(giveUp);
        if (settled || mine !== turn) { r.leave(); return; }
        wire(r, '', (m) => {
          big.textContent = m.left > 0 ? `${m.left} s` : 'C’est parti !';
          status.textContent = `${m.players} joueur${m.players > 1 ? 's' : ''} connecté${m.players > 1 ? 's' : ''} (max ${m.max})`;
          list.replaceChildren(...people(m.names, (n) => n === name));
        });
        r.onLeave(() => { if (!settled) done(null); });
      }).catch(() => { clearTimeout(giveUp); if (mine === turn) done(null); });
    }

    /** Salon privé. typed : code tapé à la main (il peut être faux, on le dit tant qu'on est seul). */
    function salon(code, typed = false) {
      leave();
      const mine = turn;
      sessionStorage.setItem(LAST, `${game}:${code}`);
      const status = h('p.muted', { role: 'status' }, 'Connexion au serveur…'), list = h('div.salon-players');
      const go = h('button.btn.btn-primary.btn-lg.btn-block', { hidden: true, onclick: () => { try { room?.send('go'); } catch { /* coupé */ } } });
      const retry = h('button.btn.btn-primary.btn-block', { hidden: true, onclick: () => salon(code, typed) }, 'Réessayer');
      const back = h('button.btn.btn-block', { onclick: () => { stay = null; quit = code; leave(); menu(); } }, 'Quitter le salon');
      const input = h('input.salon-input.name', { maxlength: 16, value: name, autocomplete: 'off', 'aria-label': 'Ton prénom', onchange: () => {
        const n = input.value.trim(); if (!n) { input.value = name; return; }
        name = n; sessionStorage.setItem('mg:guestName', n);
        try { room?.send('name', { name: n }); } catch { /* coupé */ }
      } });
      input.addEventListener('keydown', (e) => e.key === 'Enter' && input.blur());
      box.replaceChildren(h('h2', 'Salon entre amis'),
        invite(ctx, { url: inviteUrl(game, 'salon', code), code, text: `Viens jouer à ${ctx.meta.title} avec moi ! Code ${code}`, label: '📤 Envoyer le lien à tes amis' }),
        account()?.name ? '' : h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', justifyContent: 'center' } }, h('span.muted', 'Ton prénom :'), input),
        list, status, go, retry, back,
        salonNote ? h('p.faint', { style: { fontSize: '13px', maxWidth: '40ch' } }, salonNote) : '');

      let fails = 0, timer = 0;
      const alive = () => !settled && mine === turn;
      const lobby = (m) => {
        fails = 0; retry.hidden = true;
        const lead = m.lead === room.sessionId, alone = m.players < 2;
        list.replaceChildren(...people(m.names, (n, i) => m.ids[i] === room.sessionId));
        go.hidden = !lead; go.disabled = alone;
        const label = alone ? 'En attente de tes amis…' : `▶ Lancer la partie à ${m.players}`;
        if (go.textContent !== label) go.textContent = label;
        status.textContent = m.full ? `Le salon est complet (${m.max} joueurs)`
          : m.busy ? 'Tes amis sont en pleine partie. Attends-les ici pour la prochaine.'
            : alone ? (typed ? 'Tu es seul ici pour l’instant. Vérifie le code et le jeu avec ton ami.' : `Jusqu’à ${m.max} joueurs. La partie part quand tu la lances.`)
              : lead ? 'Tout le monde est là ? Lance la partie.' : `${m.leadName} lance la partie quand tout le monde est là.`;
      };
      const connect = () => {
        if (!alive() || room) return;
        const slow = setTimeout(() => { if (alive() && !room) { status.textContent = 'Le serveur ne répond pas.'; retry.hidden = false; } }, timeoutMs);
        new Client(serverUrl()).joinOrCreate(`${roomName}-salon`, { ...join, game, code, name }).then((r) => {
          clearTimeout(slow);
          if (!alive() || room) { r.leave(); return; }
          r.reconnection.enabled = false; // la place n'est pas gardée : on rentre à nouveau avec le code
          wire(r, code, lobby);
          r.onLeave(() => { if (room === r && alive()) { room = null; lost(); } });
        }).catch(() => { clearTimeout(slow); if (alive()) lost(); });
      };
      // le téléphone coupe la connexion quand on part envoyer le lien dans une autre appli : on revient tout seul
      const lost = () => {
        go.hidden = true; list.replaceChildren(); clearTimeout(timer);
        if (++fails > 4) { status.textContent = 'Le serveur ne répond pas.'; retry.hidden = false; return; }
        status.textContent = 'Connexion perdue, on réessaie…';
        if (!document.hidden) timer = setTimeout(connect, fails * 800);
      };
      ctx.on(document, 'visibilitychange', () => { if (!document.hidden && alive() && !room) { fails = 0; clearTimeout(timer); connect(); } });
      connect();
    }

    function menu() {
      const last = (sessionStorage.getItem(LAST) || '').split(':');
      box.replaceChildren(
        h('h2', `${ctx.meta.title} en ligne`), h('p.muted', `Tu joues sous le nom « ${name} ».`),
        h('button.btn.btn-primary.btn-lg.btn-block', { onclick: publicGame }, '🎲 Joueurs au hasard'),
        h('button.btn.btn-lg.btn-block', { onclick: () => salon(newRoomCode()) }, '👥 Créer un salon pour mes amis'),
        last[0] === game && last[1] ? h('button.btn.btn-block', { onclick: () => salon(last[1]) }, `🔁 Revenir dans le salon ${last[1]}`) : '',
        codeEntry((c) => salon(c, true)));
    }

    const link = hashCode('salon');
    if (stay?.game === game && stay.until > Date.now()) salon(stay.code);
    else if (link && link !== quit) salon(link);
    else menu();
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
    note: 'Tout le monde joue la même partie. Seul, tu affrontes les fantômes 👻 des dernières parties.', salonNote: 'Tout le monde joue la même partie, chacun sur son appareil.' });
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
      online: fin.some((p) => p.id !== me && !p.ghost) ? { win: rank === 1 } : undefined, // les fantômes ne sont pas de vrais adversaires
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
  const early = room.take('m').map(foreign);
  room.onMessage('m', (m) => { foreign(m); subs.forEach((f) => f(m)); });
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
