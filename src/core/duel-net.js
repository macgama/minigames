/**
 * Duels en ligne au tour par tour (salle « mg-duel » du serveur Pixel Sports, voir MinigamesRooms.ts dans macgama/mmosports).
 *
 * joinDuel(ctx) affiche le choix : adversaire au hasard, salon avec un ami (code de 4 lettres + lien à partager),
 * ou rejoindre le code d'un ami. Le lien #/jeu/<id>?duel=ABCD rejoint directement.
 * Rend { side, seed, me, opp, names, send(move), onMove(fn), onLeft(fn), code } ou null (le joueur a choisi l'ordi,
 * ou le serveur ne répond pas) : le jeu repart alors contre l'ordi.
 * side 0 joue en premier (tiré au sort par le serveur).
 */
import { Client } from '@colyseus/sdk';
import { h, foreign } from './dom.js';
import { onlineName } from './online.js';
import { newRoomCode } from './party-net.js';

const SERVER = 'wss://pixelsports.manigames.online';
const serverUrl = () => { const r = new URLSearchParams(location.search).get('relay'); return r && r !== 'off' ? r : SERVER; };
const LAST = 'mg:duelCode';

export function joinDuel(ctx) {
  const game = ctx.meta.id, name = onlineName();
  const box = h('div.center-stage', { style: { gap: '12px', textAlign: 'center', padding: '16px', maxWidth: '440px', margin: '0 auto' } });
  ctx.stage.append(box);
  const hashCode = (new URLSearchParams(location.hash.split('?')[1] || '').get('duel') || '').toUpperCase();

  return new Promise((resolve) => {
    ctx.net = true;
    let room = null, settled = false, ready = null;
    const moveSubs = [], leftSubs = [], early = [];
    const done = (v) => { if (settled) return; settled = true; ctx.net = !!v; box.remove(); resolve(v); };
    ctx.onCleanup(() => { try { room?.leave(); } catch { /* déjà parti */ } done(null); });
    if (!navigator.onLine) return done(null);

    const vsBot = h('button.btn.btn-block', { onclick: () => { try { room?.leave(); } catch { /* rien */ } room = null; done(null); } }, '🤖 Jouer contre l’ordi à la place');

    const connect = (code) => {
      const status = h('p.muted', 'Connexion au serveur…');
      const shareRow = code ? (() => {
        const url = `${location.origin}${location.pathname}#/jeu/${game}?duel=${code}`;
        const share = async () => { try { if (navigator.share) await navigator.share({ title: ctx.meta.title, text: `Viens jouer à ${ctx.meta.title} contre moi ! Code ${code}`, url }); else { await navigator.clipboard.writeText(url); copyBtn.textContent = '✅ Lien copié'; } } catch { /* annulé */ } };
        const copyBtn = h('button.btn.btn-primary.btn-block', { onclick: share }, '📤 Envoyer le lien à un ami');
        return h('div', { style: { display: 'grid', gap: '8px', width: '100%' } }, h('p.faint', 'Code du salon'), h('div.big-msg', { style: { fontSize: '44px', letterSpacing: '.2em' } }, code), copyBtn);
      })() : null;
      box.replaceChildren(h('h2', code ? 'Salon entre amis' : 'Recherche d’un adversaire…'), h('div', { style: { fontSize: '48px' } }, code ? '👥' : '🎲'), shareRow || '', status, vsBot);
      if (code) sessionStorage.setItem(LAST, code);
      const giveUp = setTimeout(() => { if (!room) { status.textContent = 'Le serveur ne répond pas.'; } }, 8000);
      new Client(serverUrl()).joinOrCreate('mg-duel', { game, code: code || '', name }).then((r) => {
        clearTimeout(giveUp);
        if (settled) { r.leave(); return; }
        room = r;
        status.textContent = code ? 'En attente de ton ami… Il doit choisir « J’ai un code » et taper ce code.' : 'En attente d’un adversaire…';
        r.onMessage('mv', (m) => (foreign(m), moveSubs.length ? moveSubs.forEach((f) => f(m)) : early.push(m)));
        // l'adversaire qui gagne quitte la salle tout de suite : on lui laisse le temps de finir d'afficher son dernier coup ici
        const later = (m) => setTimeout(() => leftSubs.forEach((f) => f(m)), 2500);
        r.onMessage('left', (m) => { if (ready) later(m); });
        r.onMessage('start', (m) => {
          ready = {
            side: m.side, seed: m.seed, names: m.names, me: m.names[m.side], opp: m.names[1 - m.side], code,
            send: (mv) => { try { r.send('mv', mv); } catch { /* coupé */ } },
            onMove: (f) => { moveSubs.push(f); early.splice(0).forEach(f); },
            onLeft: (f) => leftSubs.push(f),
          };
          // next() : prochain coup reçu, dans l'ordre (pour les jeux écrits en boucle « await »)
          const q = [], waiters = [];
          let hooked = false;
          ready.next = () => {
            if (!hooked) { hooked = true; ready.onMove((m) => (waiters.length ? waiters.shift()(m) : q.push(m))); }
            return q.length ? Promise.resolve(q.shift()) : new Promise((res) => waiters.push(res));
          };
          r.onLeave(() => later({ name: ready.opp, lost: true }));
          done(ready);
        });
        r.onLeave(() => { if (!settled) status.textContent = 'Connexion perdue.'; });
      }).catch(() => { clearTimeout(giveUp); status.textContent = 'Le serveur ne répond pas. Réessaie plus tard ou joue contre l’ordi.'; });
    };

    if (/^[A-Z]{4}$/.test(hashCode)) return connect(hashCode);

    const input = h('input', { maxlength: 4, placeholder: 'CODE', autocapitalize: 'characters', style: { width: '120px', textAlign: 'center', fontSize: '22px', letterSpacing: '.2em', textTransform: 'uppercase', padding: '10px', borderRadius: '12px', border: '1px solid var(--border)', background: 'rgba(255,255,255,.06)', color: 'var(--text)' } });
    const join = () => { const c = input.value.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length === 4) connect(c); else input.animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 200 }); };
    input.addEventListener('keydown', (e) => e.key === 'Enter' && join());
    const last = sessionStorage.getItem(LAST);
    box.replaceChildren(
      h('h2', `${ctx.meta.title} en ligne`), h('p.muted', `Tu joues sous le nom « ${name} ».`),
      h('button.btn.btn-primary.btn-lg.btn-block', { onclick: () => connect('') }, '🎲 Adversaire au hasard'),
      h('button.btn.btn-lg.btn-block', { onclick: () => connect(newRoomCode()) }, '👥 Créer un salon pour un ami'),
      last ? h('button.btn.btn-block', { onclick: () => connect(last) }, `🔁 Revanche (salon ${last})`) : '',
      h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', justifyContent: 'center' } }, h('span.muted', 'J’ai un code :'), input, h('button.btn', { onclick: join }, 'Rejoindre')),
      vsBot);
  });
}

/** Message « ton adversaire est parti » puis victoire par forfait. */
export function opponentLeft(ctx, name, endFn) {
  ctx.overlay(h('div', { style: { fontSize: '48px' } }, '🏳️'), h('h2', `${name || 'Ton adversaire'} a quitté la partie`), h('p.muted', 'Victoire par forfait.'),
    h('button.btn.btn-primary.btn-block', { onclick: endFn }, 'Continuer'));
}

/** Noms affichés en duel en ligne : ['🔴 Léa (toi)', '🟡 Max'] dans l'ordre des côtés. */
export const duelNames = (net, icons) => net.names.map((n, i) => `${icons[i]} ${n}${i === net.side ? ' (toi)' : ''}`);

/** Fin d'un duel en ligne (pas de record : le score dépend de l'adversaire). */
export function duelEnd(ctx, net, { win, draw = false, emoji = '🏆', label = '', display }) {
  ctx.end({ multi: true, record: false, online: { win: draw ? null : !!win }, win: !!win && !draw, emoji: draw ? '🤝' : win ? emoji : '😤', display: display ?? (draw ? 'Égalité' : win ? 'Gagné' : 'Perdu'),
    title: draw ? 'Égalité !' : win ? `Tu bats ${net.opp} !` : `${net.opp} gagne`, label: `En ligne contre ${net.opp}${label ? ' · ' + label : ''}` });
}
