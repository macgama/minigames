/**
 * Mode Fête : un écran hôte + des téléphones manettes.
 * Liaison : WebRTC entre appareils (PeerJS) + relais + BroadcastChannel entre onglets, voir core/party-net.js.
 *
 * Messages écran → manettes :
 *   state {phase:'play', label, per?}            gros bouton TAPE (per : texte propre à certains joueurs)
 *   state {phase:'choose', label, choices, count?} boutons de réponse (count : nombre de touches avant verrouillage)
 *   state {phase:'number', label}                 pavé numérique
 *   state {phase:'pause'|'countdown', text}
 * Messages manettes → écran : join, leave, hello, tap {id}, pick {id,k}, num {id,v}.
 */
import qrcode from 'qrcode-generator';
import { h, clear } from '../core/dom.js';
import { sfx, vibrate } from '../core/sfx.js';
import { PCOLORS, PEMOJI } from '../core/players.js';
import { confetti } from '../core/fx.js';
import { icon } from '../icons.js';
import { ONE, kbd } from '../core/keys.js';
import { hostNet, padNet, newRoomCode } from '../core/party-net.js';
import { pickFresh, nextDeal } from '../core/fresh.js';
import { QS } from './quiz-duel.js';
import { FACTS } from './vrai-ou-fake.js';
import { Q as POLLS } from './majorite.js';
import { GAMES, byId } from './index.js';
import { FILMS, EXPRESSIONS } from './emoji-rebus.js';
import { ITEMS } from './prix-juste.js';
import { EVENTS } from './frise-chrono.js';
import { CAPITALS, COMPARE, ODD_PAIRS, ZOOM, WHO } from './fete-data.js';

const GOAL = 60;
const SOIREE_LEN = 5;
// Couleurs + formes des réponses (lisibles même pour les daltoniens)
const TILES = [{ c: '#ff3d5a', s: '▲' }, { c: '#3a8bff', s: '◆' }, { c: '#e0a800', s: '●' }, { c: '#2fb36a', s: '■' }];
const INKS = [['ROUGE', '#ff3d5a'], ['BLEU', '#3a8bff'], ['VERT', '#2fd27a'], ['JAUNE', '#ffd23f'], ['VIOLET', '#a45cff'], ['ORANGE', '#ff8a1f']];
const MEMO = [{ k: 0, t: '🔴', c: '#ff3d5a' }, { k: 1, t: '🔵', c: '#3a8bff' }, { k: 2, t: '🟢', c: '#2fb36a' }, { k: 3, t: '🟡', c: '#e0a800' }];
const COUNT_EMOJI = ['🍓', '⭐', '🐟', '🎈', '🍩', '🐞', '⚽', '🌵'];

const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pickN = (arr, n) => shuffle(arr).slice(0, n);
// Tirage sans redite d'une soirée à l'autre (même mémoire que les jeux solo pour les clés partagées)
const pickNew = (key, arr, n) => pickFresh(null, { shuffle }, key, arr, n);
// Jeux solo joués en même temps sur chaque téléphone : on prend leur premier mode à un seul joueur.
const MULTI = /joueur|duo|duel|soirée|archers|coopération|même écran/i;
const soloMode = (g) => (g.modes || []).find((m) => m.id !== 'online' && !MULTI.test(m.label))?.id ?? g.modes?.[0]?.id;
const durMs = (g) => { const m = /(\d+)\s*(s|min)/.exec(g.duration || ''); return m ? +m[1] * (m[2] === 'min' ? 60000 : 1000) : 120000; };
export const soloGames = () => GAMES.filter((g) => g.cat.includes('solo') && g.id !== 'mode-fete');
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

// Le salon survit aux revanches : les manettes restent connectées.
let session = null;
const STATUS = {
  connecting: ['⏳', 'Ouverture du salon en ligne…'],
  online: ['🟢', 'Salon en ligne : les téléphones peuvent scanner le QR code (Wi-Fi ou 4G/5G).'],
  offline: ['🔴', 'Salon en ligne injoignable (pas d’Internet ?). Seules les manettes de ce navigateur et les joueurs sur cet écran fonctionnent.'],
};

/** Liste des épreuves (aussi utilisée par la page du jeu). */
export const EPREUVES = [
  { id: 'race', icon: '🚀', name: 'Course de fusées', how: `Tapez comme des fous. Premier à ${GOAL} !` },
  { id: 'reflex', icon: '⚡', name: 'Réflexe', how: 'Tapez dès que l’écran devient VERT. Trop tôt = grillé ! 3 manches.' },
  { id: 'count', icon: '🐑', name: 'Compte les moutons', how: 'Tapez une fois pour chaque 🐑 qui passe. Pas pour les 🐐 !' },
  { id: 'quiz', icon: '🧠', name: 'Quiz express', how: '5 questions. Répondez sur votre téléphone : juste ET rapide = plus de points.' },
  { id: 'fake', icon: '🕵️', name: 'Vrai ou Fake', how: '6 affirmations étonnantes. Vrai ou faux ? Plus vous êtes rapide, plus ça rapporte.' },
  { id: 'stroop', icon: '🎨', name: 'Couleur piège', how: 'Touchez la COULEUR de l’encre, pas le mot écrit. 8 manches éclair.' },
  { id: 'calc', icon: '➕', name: 'Calcul mental', how: '6 calculs. Le premier qui trouve la bonne réponse rafle le plus de points.' },
  { id: 'poll', icon: '🗳️', name: 'Majorité', how: 'Pas de bonne réponse : votez comme la majorité pour marquer ! 4 questions.' },
  { id: 'guess', icon: '🔢', name: 'Combien ?', how: 'Des objets s’affichent 4 secondes. Tapez votre estimation, le plus proche gagne. 3 manches.' },
  { id: 'memo', icon: '🧩', name: 'Mémoire flash', how: 'Mémorisez la suite de couleurs puis refaites-la sur votre téléphone. 3 manches, de plus en plus longues.' },
  { id: 'bomb', icon: '💣', name: 'Patate chaude', how: 'Si tu as la bombe, TAPE pour la passer à quelqu’un d’autre ! Le dernier survivant gagne.', min: 2 },
  { id: 'chrono', icon: '⏱️', name: '10 secondes pile', how: 'Le chrono démarre puis disparaît. Tapez une seule fois quand vous pensez être à 10,00 s.' },
  { id: 'balloon', icon: '🎈', name: 'Ballon gourmand', how: 'Chaque tap gonfle ton ballon. Le plus gros gagne… mais s’il éclate, tu as perdu. À toi de t’arrêter !' },
  { id: 'gauge', icon: '🎯', name: 'Stop la jauge', how: 'Un curseur va et vient : tapez quand il est dans la zone verte, de plus en plus petite. 5 manches.' },
  { id: 'simon', icon: '🙅', name: 'Ne tape PAS !', how: 'TAPE ! = tapez vite. NE TAPE PAS ! = surtout pas. Une erreur et vous êtes éliminé.' },
  { id: 'rhythm', icon: '🥁', name: 'Dans le rythme', how: 'Tapez sur chaque temps du métronome… puis continuez quand il se tait. Le plus régulier gagne.' },
  { id: 'blind', icon: '🔢', name: 'Compteur aveugle', how: 'Tapez exactement le nombre de fois demandé en 10 secondes, sans compteur.' },
  { id: 'nerves', icon: '😬', name: 'Nerfs d’acier', how: 'La bombe explose à un moment secret. Tapez le plus tard possible… mais avant l’explosion !' },
  { id: 'higher', icon: '🃏', name: 'Plus ou moins', how: 'La carte suivante sera-t-elle plus haute ou plus basse ? Une erreur et vous êtes éliminé.' },
  { id: 'capital', icon: '🏙️', name: 'Capitales', how: '6 pays : trouvez leur capitale. Juste et rapide = plus de points.' },
  { id: 'film', icon: '🎬', name: 'Film en emojis', how: 'Devinez le film ou l’expression cachés derrière les emojis.' },
  { id: 'compare', icon: '⚖️', name: 'Lequel est le plus… ?', how: 'Le plus lourd, le plus haut, le plus peuplé… entre deux choses. 6 duels.' },
  { id: 'odd', icon: '🔍', name: 'L’intrus', how: 'Un emoji n’est pas comme les autres. Dans quel coin de l’écran se cache-t-il ?' },
  { id: 'zoom', icon: '🔎', name: 'Zoom mystère', how: 'Un objet très zoomé se dévoile petit à petit. Répondez le plus tôt possible.' },
  { id: 'missing', icon: '👀', name: 'Qu’est-ce qui a disparu ?', how: 'Mémorisez les objets : l’un d’eux va disparaître. Lequel ?' },
  { id: 'price', icon: '💰', name: 'Le juste prix', how: 'Le prix d’un objet en francs suisses. Le plus proche gagne. 3 manches.' },
  { id: 'year', icon: '📅', name: 'En quelle année ?', how: 'Un événement historique : tapez l’année. Le plus proche gagne. 3 manches.' },
  { id: 'unique', icon: '🤫', name: 'Le nombre unique', how: 'Choisissez un nombre de 1 à 10. Le plus petit nombre choisi par une seule personne gagne !' },
  { id: 'who', icon: '🫵', name: 'Qui est le plus susceptible… ?', how: 'Votez pour un joueur. Ceux qui votent comme la majorité marquent.', min: 3 },
  { id: 'mine', icon: '⛏️', name: 'La mine d’or', how: 'Creuser encore ou rentrer avec son butin ? Un éboulement fait tout perdre à ceux restés dedans. 3 expéditions.' },
];

/** Une épreuve du programme : maison ('quiz') ou jeu solo du catalogue ('solo:<id>'). */
function epreuve(id) {
  if (id.startsWith('solo:')) {
    const g = byId(id.slice(5));
    return g && { id, icon: g.emoji, name: g.title, solo: g, how: `📱 Chacun joue sur son téléphone, même partie pour tout le monde. ${g.tagline}` };
  }
  return EPREUVES.find((x) => x.id === id);
}

export default {
  start(ctx) {
    session ||= { room: newRoomCode(), players: new Map(), net: null, status: 'connecting', picked: [] };
    const openRoom = () => {
      session.net = hostNet(session.room, (st) => {
        if (st === 'taken') { session.net.close(); session.room = newRoomCode(); openRoom(); listen(); lobby(); return; }
        session.status = st; session.onStatus?.();
      });
    };
    const net = { send: (m) => session.net?.send(m) };
    // Dernier écran envoyé aux manettes : renvoyé à un téléphone qui se reconnecte en pleine partie.
    let lastPad = null;
    const padState = (m) => { lastPad = { type: 'state', ...m }; net.send(lastPad); };
    const roomUrl = () => `${location.href.split('#')[0]}#/manette?room=${session.room}`;
    let unsub = null;
    const listen = () => { unsub?.(); unsub = session.net.on(onMessage); };
    const players = session.players; // id -> {name,color,emoji,pos,local}
    let phase = 'lobby';
    const scene = h('div.center-stage', { style: { gap: '18px', overflowY: 'auto', justifyContent: 'flex-start', paddingTop: '20px' } }); ctx.stage.append(scene);

    const addPlayer = (id, name, local = false) => {
      if (players.has(id)) { const p = players.get(id); net.send({ type: 'welcome', id, color: p.color, emoji: p.emoji, room: session.room }); if (phase !== 'lobby') net.send(lastPad || { type: 'state', phase: 'pause', text: 'Partie en cours, regarde l’écran' }); return; }
      if (players.size >= 8) return;
      const i = players.size;
      players.set(id, { id, name: (name || `Joueur ${i + 1}`).slice(0, 14), color: PCOLORS[i], emoji: PEMOJI[i], pos: 0, local });
      net.send({ type: 'welcome', id, color: PCOLORS[i], emoji: PEMOJI[i], room: session.room });
      sfx.pop(); lobby();
    };
    // Gestionnaires de l'épreuve en cours
    let onTap = null, onPick = null, onNum = null, onScore = null;
    const tap = (id) => { const p = players.get(id); if (p && onTap) onTap(p); };
    const pick = (id, k) => { const p = players.get(id); if (p && onPick) onPick(p, k); };
    const num = (id, v) => { const p = players.get(id); const n = Math.round(Number(v)); if (p && onNum && Number.isFinite(n)) onNum(p, Math.max(0, Math.min(99999, n))); };
    function onMessage(m) {
      if (m.type === 'join' && typeof m.id === 'string') addPlayer(m.id, String(m.name || ''));
      if (m.type === 'leave' && phase === 'lobby' && players.has(m.id)) { players.delete(m.id); lobby(); }
      if (m.type === 'tap') tap(m.id);
      if (m.type === 'pick') pick(m.id, m.k);
      if (m.type === 'num') num(m.id, m.v);
      if (m.type === 'score' && onScore && players.has(m.id)) onScore(players.get(m.id), m);
      if (m.type === 'hello' && phase !== 'lobby' && !players.has(m.id)) net.send({ type: 'state', phase: 'pause', text: 'Partie en cours, regarde l’écran' });
    }
    if (!session.net) openRoom();
    listen();
    session.onStatus = () => lobby();
    ctx.onCleanup(() => { unsub?.(); session.onStatus = null; });
    const locals = () => [...players.values()].filter((p) => p.local);
    // Joueurs sur cet écran : les 4 premiers ont aussi une touche du clavier (S, L, V, P)
    const keyOf = (p) => ONE[locals().indexOf(p)];
    const localPads = () => h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' } }, locals().map((p) => h('button.btn', { style: { minHeight: '60px', minWidth: '120px', borderColor: p.color, color: p.color }, onpointerdown: (e) => { e.preventDefault(); tap(p.id); } }, `${p.emoji} ${p.name}`, keyOf(p) ? h('span', ' ', kbd(keyOf(p)[0])) : '')));
    // Réponses des joueurs sur cet écran (souris / doigt)
    const localChoices = (choices) => h('div', { style: { display: 'grid', gap: '6px', width: '100%', maxWidth: '760px' } }, locals().map((p) => h('div', { style: { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' } },
      h('b', { style: { color: p.color, minWidth: '90px' } }, `${p.emoji} ${p.name}`),
      choices.map((c) => h('button.btn.btn-sm', { style: { background: c.c, color: '#fff', borderColor: c.c, minWidth: '54px' }, onclick: () => pick(p.id, c.k) }, c.s || c.t)))));
    const localNumbers = () => h('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' } }, locals().map((p) => {
      const inp = h('input.input', { type: 'number', inputMode: 'numeric', min: 0, placeholder: '?', style: { width: '90px', textAlign: 'center' } });
      const send = () => { if (inp.value !== '') { num(p.id, inp.value); inp.disabled = true; } };
      inp.onkeydown = (e) => { if (e.key === 'Enter') send(); };
      return h('div', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, h('b', { style: { color: p.color } }, p.emoji), inp, h('button.btn.btn-sm', { onclick: send }, 'OK'));
    }));
    ctx.on(window, 'keydown', (e) => { if (e.repeat || phase === 'lobby') return; const ls = locals(); const i = ONE.findIndex((ks) => ks.includes(e.code)); if (i >= 0 && ls[i]) { e.preventDefault(); tap(ls[i].id); } });

    function lobby() {
      if (phase !== 'lobby') return;
      const room = session.room, url = roomUrl();
      const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
      const [dot, stText] = STATUS[session.status] || STATUS.connecting;
      const list = [...players.values()];
      const picked = session.picked;
      const chips = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: '8px' } }, EPREUVES.map((E) => {
        const n = picked.indexOf(E.id) + 1;
        return h('button.btn.btn-sm', { title: E.how, style: { justifyContent: 'flex-start', textAlign: 'left', ...(n ? { borderColor: '#7c5cff', background: 'rgba(124,92,255,.22)' } : {}) },
          onclick: () => toggle(E.id) },
        n ? h('b', { style: { color: '#b9a8ff' } }, `${n}. `) : '', `${E.icon} ${E.name}`);
      }));
      const solos = soloGames();
      const soloChips = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(170px,1fr))', gap: '8px' } }, solos.map((g) => {
        const sid = 'solo:' + g.id, n = picked.indexOf(sid) + 1;
        return h('button.btn.btn-sm', { title: g.tagline, style: { justifyContent: 'flex-start', textAlign: 'left', gap: '6px', ...(n ? { borderColor: '#7c5cff', background: 'rgba(124,92,255,.22)' } : {}) }, onclick: () => toggle(sid) },
          n ? h('b', { style: { color: '#b9a8ff' } }, `${n}.`) : '', `${g.emoji} ${g.title}`, h('span.faint', { style: { marginLeft: 'auto', fontSize: '11px', whiteSpace: 'nowrap' } }, g.duration));
      }));
      const launchTxt = picked.length ? `🎉 Lancer ${picked.length} épreuve${picked.length > 1 ? 's' : ''}` : `🎉 Lancer la soirée (${SOIREE_LEN} épreuves au hasard)`;
      scene.replaceChildren(
        h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,280px),1fr))', gap: '18px', width: '100%', maxWidth: '900px', alignItems: 'start' } },
          h('div.panel', { style: { padding: '22px', display: 'grid', gap: '14px', justifyItems: 'center', textAlign: 'center' } },
            h('div.faint', { style: { fontWeight: 700, letterSpacing: '.12em', fontSize: '12px' } }, 'SCANNE POUR REJOINDRE'),
            h('div', { style: { background: '#fff', padding: '12px', borderRadius: '18px', width: 'min(64vw,240px)' }, html: qr.createSvgTag({ scalable: true, margin: 0 }) }),
            h('div', 'Code du salon'), h('div.mono', { style: { fontSize: '42px', fontWeight: 800, letterSpacing: '.2em' } }, room),
            h('button.btn.btn-sm', { onclick: () => window.open(url, '_blank'), html: icon('share', 16) + ' Ouvrir une manette (nouvel onglet)' })),
          h('div.panel', { style: { padding: '22px', display: 'grid', gap: '14px' } },
            h('h2', { style: { fontSize: '24px' } }, `Joueurs (${list.length}/8)`),
            list.length ? h('div.players-list', list.map((p) => h('div.player-row.anim-pop', h('span', { style: { fontSize: '26px' } }, p.emoji), h('b', { style: { color: p.color, flex: 1 } }, p.name), h('span.chip', p.local ? 'sur cet écran' : '📱 manette', p.local && keyOf(p) ? kbd(keyOf(p)[0]) : ''))))
              : h('p.muted', 'En attente des manettes… Scanne le QR code avec un téléphone, ou ajoute des joueurs sur cet écran pour tester.'),
            h('button.btn', { onclick: () => addPlayer('local-' + players.size, null, true), disabled: players.size >= 8 }, '+ Joueur sur cet écran'),
            h('button.btn.btn-primary.btn-lg', { disabled: players.size < 1, onclick: () => soiree(picked.length ? [...picked] : randomSoiree()) }, launchTxt),
            h('p.note', { 'data-net': session.status }, `${dot} ${stText}`))),
        h('div.panel', { style: { padding: '18px 22px', display: 'grid', gap: '12px', width: '100%', maxWidth: '900px' } },
          h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '10px', flexWrap: 'wrap' } },
            h('h2', { style: { fontSize: '20px' } }, `${EPREUVES.length} épreuves`),
            picked.length ? h('button.btn.btn-sm', { onclick: () => { picked.length = 0; lobby(); } }, 'Tout désélectionner') : h('span.faint', 'Touche des épreuves pour composer ta soirée')),
          chips),
        h('details.panel', { open: !!session.soloOpen, ontoggle: (e) => { session.soloOpen = e.currentTarget.open; }, style: { padding: '18px 22px', width: '100%', maxWidth: '900px' } },
          h('summary', { style: { cursor: 'pointer', fontWeight: 800, fontSize: '20px' } }, `📱 + ${solos.length} jeux solo, chacun sur son téléphone`),
          h('p.muted', { style: { margin: '10px 0' } }, 'Tout le monde joue la même partie en même temps sur son téléphone, puis le grand écran affiche le classement. Ajoute-les à ta soirée comme les épreuves.'),
          soloChips));
    }
    function toggle(id) { const picked = session.picked; const i = picked.indexOf(id); if (i >= 0) picked.splice(i, 1); else picked.push(id); sfx.tick(); lobby(); }
    // Soirée au hasard : des épreuves maison + un jeu solo court au milieu (s'il y a des téléphones)
    const randomSoiree = () => {
      const remote = [...players.values()].some((p) => !p.local);
      const list = pickN(EPREUVES.filter((E) => !E.min || players.size >= E.min).map((E) => E.id), remote ? SOIREE_LEN - 1 : SOIREE_LEN);
      if (remote) list.splice(2, 0, 'solo:' + pickN(soloGames().filter((g) => durMs(g) <= 60000), 1)[0].id);
      return list;
    };

    const RUN = { race: raceGame, reflex: reflexGame, count: countGame, quiz: quizGame, fake: fakeGame, stroop: stroopGame, calc: calcGame, poll: pollGame, guess: guessGame, memo: memoGame, bomb: bombGame, chrono: chronoGame, balloon: balloonGame,
      gauge: gaugeGame, simon: simonGame, rhythm: rhythmGame, blind: blindCountGame, nerves: nervesGame, higher: higherGame, capital: capitalGame, film: emojiFilmGame, compare: compareGame, odd: oddGame, zoom: zoomGame, missing: missingGame, price: priceGame, year: yearGame, unique: uniqueGame, who: whoGame, mine: mineGame };
    const banner = (txt) => h('div.big-msg', { style: { textAlign: 'center' } }, txt);

    async function soiree(order) {
      phase = 'play';
      players.forEach((p) => (p.pts = 0));
      order = order.filter((id) => { const E = epreuve(id); return E && (!E.min || players.size >= E.min); });
      if (!order.length) order = ['race'];
      for (let gi = 0; gi < order.length; gi++) {
        const G = epreuve(order[gi]);
        padState({ phase: 'pause', text: `${G.icon} ${G.name}` });
        scene.replaceChildren(h('p.faint', order.length > 1 ? `Épreuve ${gi + 1} sur ${order.length}` : ''), h('div.anim-pop', { style: { fontSize: '90px' } }, G.icon), banner(G.name), h('p.muted', { style: { textAlign: 'center', maxWidth: '520px' } }, G.how));
        sfx.go(); await ctx.wait(3200); if (!ctx.alive) return;
        const order_ = await (G.solo ? soloGame(G.solo) : RUN[G.id]()); if (!ctx.alive) return;
        onTap = onPick = onNum = onScore = null;
        order_.forEach((p, k) => (p.pts += Math.max(0, 3 - k)));
        net.send({ type: 'result', winner: order_[0].id, name: order_[0].name });
        if (order.length > 1) {
          scene.replaceChildren(banner(`${order_[0].emoji} ${order_[0].name} gagne l’épreuve !`), scoreTable(), h('p.faint', '1er +3 · 2e +2 · 3e +1'));
          sfx.win(); await ctx.wait(3400); if (!ctx.alive) return;
        }
      }
      phase = 'over'; onTap = onPick = onNum = onScore = null;
      const final = [...players.values()].sort((a, b) => b.pts - a.pts);
      const w = final[0];
      const one = order.length === 1 ? epreuve(order[0]) : null;
      net.send({ type: 'result', winner: w.id, name: w.name });
      confetti();
      ctx.end({ emoji: w.emoji, title: one ? `${w.name} gagne : ${one.icon} ${one.name} !` : `${w.name} est le roi de la soirée !`, display: '🏆', label: `${players.size} joueur${players.size > 1 ? 's' : ''} · aucune appli installée`, win: true, multi: true, extra: one ? null : scoreTable() });
    }
    function scoreTable() {
      return h('div', { style: { display: 'grid', gap: '6px', width: '100%', maxWidth: '520px' } }, [...players.values()].sort((a, b) => b.pts - a.pts).map((p, i) => h('div', { style: { display: 'flex', justifyContent: 'space-between', padding: '10px 14px', borderRadius: '14px', background: i === 0 ? 'rgba(255,210,63,.14)' : 'rgba(255,255,255,.05)' } }, h('span', `${['🥇', '🥈', '🥉'][i] || i + 1 + '.'} ${p.emoji} ${p.name}`), h('b', `${p.pts} pts`))));
    }
    /** Classe les joueurs par score décroissant. */
    const byScore = (score) => [...players.values()].sort((a, b) => (score.get(b) || 0) - (score.get(a) || 0));
    const rows = (list, val) => h('div', { style: { display: 'grid', gap: '6px', width: '100%', maxWidth: '520px' } }, list.map((p) => h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '10px', padding: '8px 12px', borderRadius: '12px', background: 'rgba(255,255,255,.05)' } }, h('span', `${p.emoji} ${p.name}`), h('b', val(p)))));
    const timerBar = (ms) => { const bar = h('div', { style: { height: '100%', width: '100%', background: 'linear-gradient(90deg,#7c5cff,#00d1b2)', borderRadius: '8px' } }); bar.animate([{ width: '100%' }, { width: '0%' }], { duration: ms, easing: 'linear', fill: 'forwards' }); return h('div', { style: { width: 'min(90vw,640px)', height: '10px', borderRadius: '8px', background: 'rgba(255,255,255,.08)', overflow: 'hidden' } }, bar); };
    const answered = (got) => h('p.faint', { style: { textAlign: 'center' } }, `Réponses : ${got.size}/${players.size}`);

    /**
     * Pose une question à choix. Résout avec Map joueur -> {k, t} (k : réponse, ou tableau si count > 1 ; t : ms).
     * draw(info) affiche la scène ; info est mis à jour à chaque réponse.
     */
    function ask({ label, choices, ms, count = 1, draw }) {
      return new Promise((res) => {
        const got = new Map(), seqs = new Map(), t0 = performance.now();
        const info = answered(got);
        draw(info, timerBar(ms), localChoices(choices.map((c, i) => ({ ...c, s: c.s || c.t, k: c.k ?? i }))));
        padState({ phase: 'choose', label, count, choices: choices.map((c, i) => ({ k: c.k ?? i, t: c.t, c: c.c, s: c.s })) });
        let over = false;
        const finish = () => { if (over) return; over = true; onPick = null; res(got); };
        onPick = (p, k) => {
          if (got.has(p)) return;
          if (count > 1) { const s = seqs.get(p) || []; s.push(k); seqs.set(p, s); if (s.length < count) return; k = s; }
          got.set(p, { k, t: performance.now() - t0 }); sfx.tick();
          info.textContent = `Réponses : ${got.size}/${players.size}`;
          if (got.size >= players.size) ctx.timeout(finish, 400);
        };
        ctx.timeout(finish, ms);
      });
    }
    function askNumber({ label, ms, draw }) {
      return new Promise((res) => {
        const got = new Map();
        const info = answered(got);
        draw(info, timerBar(ms), localNumbers());
        padState({ phase: 'number', label });
        let over = false;
        const finish = () => { if (over) return; over = true; onNum = null; res(got); };
        onNum = (p, v) => { if (got.has(p)) return; got.set(p, v); sfx.tick(); info.textContent = `Réponses : ${got.size}/${players.size}`; if (got.size >= players.size) ctx.timeout(finish, 400); };
        ctx.timeout(finish, ms);
      });
    }
    const pause = (text) => padState({ phase: 'pause', text });
    /** Points pour une bonne réponse : 500 + bonus de vitesse jusqu'à 500. */
    const speedPts = (t, ms) => 500 + Math.round(500 * Math.max(0, 1 - t / ms));
    const qText = (txt, size = 34) => h('div', { style: { fontSize: `clamp(22px,4.5vw,${size}px)`, fontWeight: 800, textAlign: 'center', maxWidth: '900px', lineHeight: 1.2 } }, txt);
    const tilesGrid = (choices, good = null) => h('div', { style: { display: 'grid', gridTemplateColumns: choices.length > 2 ? 'repeat(auto-fit,minmax(min(100%,260px),1fr))' : '1fr 1fr', gap: '10px', width: '100%', maxWidth: '900px' } },
      choices.map((c, i) => h('div', { style: { background: c.c, color: '#fff', padding: '16px 18px', borderRadius: '18px', fontSize: '22px', fontWeight: 800, display: 'flex', gap: '12px', alignItems: 'center', opacity: good == null || good === i ? 1 : 0.25, outline: good === i ? '4px solid #fff' : 'none' } }, h('span', { style: { fontSize: '26px' } }, c.s || ''), c.t)));
    /** Épreuve générique de questions à choix (quiz, vrai/fake, calcul). */
    async function quizRounds({ title, items, ms, reveal = 2600 }) {
      const score = new Map();
      for (let r = 0; r < items.length; r++) {
        const it = items[r];
        const got = await ask({ label: `${title} ${r + 1}/${items.length}`, choices: it.choices, ms, draw: (info, bar, loc) => scene.replaceChildren(h('p.faint', `${title} · ${r + 1} sur ${items.length}`), qText(it.q, it.big || 34), tilesGrid(it.choices), bar, info, loc) });
        if (!ctx.alive) return [];
        const right = [...got].filter(([, a]) => a.k === it.good);
        right.forEach(([p, a]) => score.set(p, (score.get(p) || 0) + speedPts(a.t, ms)));
        pause('Regarde l’écran');
        right.length ? sfx.ok() : sfx.bad();
        scene.replaceChildren(qText(it.q, 26), tilesGrid(it.choices, it.good), it.why ? h('p.muted', { style: { textAlign: 'center', maxWidth: '640px' } }, it.why) : '',
          h('p', { style: { textAlign: 'center' } }, right.length ? `✅ ${right.map(([p]) => p.emoji + ' ' + p.name).join(', ')}` : 'Personne n’a trouvé 😅'));
        await ctx.wait(it.why ? reveal + 1200 : reveal); if (!ctx.alive) return [];
      }
      const rank = byScore(score);
      scene.replaceChildren(banner(title), rows(rank, (p) => `${score.get(p) || 0} pts`)); await ctx.wait(2600);
      return rank;
    }

    // 🧠 Quiz express
    async function quizGame() {
      const items = pickNew('quiz', QS, 5).map(([q, ...ans]) => { const order = shuffle([0, 1, 2, 3]); return { q, good: order.indexOf(0), choices: order.map((j, i) => ({ t: ans[j], ...TILES[i] })) }; });
      return quizRounds({ title: '🧠 Quiz', items, ms: 14000 });
    }
    // 🕵️ Vrai ou Fake
    async function fakeGame() {
      const items = pickNew('vrai-ou-fake', FACTS, 6).map(([q, truth, why]) => ({ q, why, good: truth ? 0 : 1, choices: [{ t: 'Vrai', s: '✅', c: '#2fb36a' }, { t: 'Fake', s: '❌', c: '#ff3d5a' }] }));
      return quizRounds({ title: '🕵️ Vrai ou Fake', items, ms: 10000, reveal: 2400 });
    }
    // ➕ Calcul mental
    async function calcGame() {
      const items = Array.from({ length: 6 }, (_, r) => {
        let q, a;
        const kind = r < 2 ? rnd(0, 1) : rnd(0, 3);
        if (kind === 0) { const x = rnd(12, 79), y = rnd(11, 59); q = `${x} + ${y}`; a = x + y; }
        else if (kind === 1) { const x = rnd(40, 99), y = rnd(11, 39); q = `${x} − ${y}`; a = x - y; }
        else if (kind === 2) { const x = rnd(3, 12), y = rnd(3, 12); q = `${x} × ${y}`; a = x * y; }
        else { const y = rnd(3, 9), a0 = rnd(3, 12); q = `${a0 * y} ÷ ${y}`; a = a0; }
        const opts = new Set([a]);
        while (opts.size < 4) { const d = a + (rnd(0, 1) ? 1 : -1) * rnd(1, kind === 2 ? 12 : 10); if (d >= 0) opts.add(d); }
        const vals = shuffle([...opts]);
        return { q: `${q} = ?`, big: 64, good: vals.indexOf(a), choices: vals.map((v, i) => ({ t: String(v), ...TILES[i] })) };
      });
      return quizRounds({ title: '➕ Calcul', items, ms: 9000, reveal: 1800 });
    }
    // 🎨 Couleur piège (effet Stroop)
    async function stroopGame() {
      const score = new Map(), ROUNDS = 8, ms = 5000;
      for (let r = 0; r < ROUNDS; r++) {
        const four = pickN(INKS, 4);
        const ink = four[rnd(0, 3)];
        const word = pickN(INKS.filter((c) => c !== ink), 1)[0];
        const choices = four.map(([t, c]) => ({ t, c, s: '' }));
        const good = four.indexOf(ink);
        const got = await ask({ label: '🎨 Couleur de l’ENCRE ?', choices, ms, draw: (info, bar, loc) => scene.replaceChildren(h('p.faint', `🎨 Manche ${r + 1} sur ${ROUNDS} · touchez la couleur de l’ENCRE`), h('div.anim-pop', { style: { fontSize: 'clamp(54px,12vw,120px)', fontWeight: 900, color: ink[1], letterSpacing: '.04em' } }, word[0]), tilesGrid(choices.map((c) => ({ ...c, t: c.t }))), bar, info, loc) });
        if (!ctx.alive) return [];
        const right = [...got].filter(([, a]) => a.k === good).sort((x, y) => x[1].t - y[1].t);
        right.forEach(([p], i) => score.set(p, (score.get(p) || 0) + (i === 0 ? 3 : 2)));
        [...got].filter(([, a]) => a.k !== good).forEach(([p]) => score.set(p, (score.get(p) || 0) - 1));
        pause('Regarde l’écran');
        scene.replaceChildren(h('div', { style: { fontSize: '64px', fontWeight: 900, color: ink[1] } }, word[0]), h('p', { style: { textAlign: 'center' } }, `C’était ${ink[0]} ! ${right.length ? `⚡ ${right[0][0].emoji} ${right[0][0].name} le plus rapide` : 'Personne 😅'}`));
        right.length ? sfx.ok() : sfx.bad();
        await ctx.wait(1500); if (!ctx.alive) return [];
      }
      const rank = byScore(score);
      scene.replaceChildren(banner('🎨 Couleur piège'), rows(rank, (p) => `${score.get(p) || 0} pts`)); await ctx.wait(2600);
      return rank;
    }
    // 🗳️ Majorité : on marque en votant comme le plus grand nombre
    async function pollGame() {
      const score = new Map(), ms = 12000;
      const qs = pickNew('majorite', POLLS, 4);
      for (let r = 0; r < qs.length; r++) {
        const [q, opts] = qs[r];
        const choices = opts.map((t, i) => ({ t, ...TILES[i] }));
        const got = await ask({ label: `🗳️ ${q}`, choices, ms, draw: (info, bar, loc) => scene.replaceChildren(h('p.faint', `🗳️ Question ${r + 1} sur ${qs.length} · votez comme la majorité !`), qText(q, 40), tilesGrid(choices), bar, info, loc) });
        if (!ctx.alive) return [];
        const votes = choices.map((_, i) => [...got.values()].filter((a) => a.k === i).length);
        const top = Math.max(...votes);
        const winners = top > 0 ? votes.map((v, i) => (v === top ? i : -1)).filter((i) => i >= 0) : [];
        got.forEach((a, p) => { if (winners.includes(a.k)) score.set(p, (score.get(p) || 0) + 1); });
        pause('Regarde l’écran'); sfx.ok();
        scene.replaceChildren(qText(q, 30), h('div', { style: { display: 'grid', gap: '8px', width: '100%', maxWidth: '640px' } }, choices.map((c, i) => h('div', { style: { display: 'grid', gridTemplateColumns: '1fr auto', gap: '10px', alignItems: 'center', padding: '10px 14px', borderRadius: '14px', background: winners.includes(i) ? c.c : 'rgba(255,255,255,.06)', color: '#fff', fontWeight: 700 } },
          h('span', c.t), h('span', [...got].filter(([, a]) => a.k === i).map(([p]) => p.emoji).join(' ') || '—')))),
        h('p.muted', winners.length ? 'La majorité marque 1 point.' : 'Personne n’a voté !'));
        await ctx.wait(3200); if (!ctx.alive) return [];
      }
      const rank = byScore(score);
      scene.replaceChildren(banner('🗳️ Majorité'), rows(rank, (p) => `${score.get(p) || 0} / ${qs.length}`)); await ctx.wait(2600);
      return rank;
    }
    // 🔢 Combien ? : estimation d'un nombre d'objets vus 4 secondes
    async function guessGame() {
      const score = new Map(), ROUNDS = 3;
      for (let r = 0; r < ROUNDS; r++) {
        const n = rnd(12 + r * 10, 30 + r * 18), em = pickN(COUNT_EMOJI, 1)[0];
        const decoys = r > 0 ? rnd(4, 10) : 0, decoy = pickN(COUNT_EMOJI.filter((e) => e !== em), 1)[0];
        const field = h('div', { style: { position: 'relative', width: 'min(92vw,820px)', height: 'min(52vh,420px)', borderRadius: '28px', background: 'rgba(255,255,255,.06)', overflow: 'hidden' } });
        const items = shuffle([...Array(n).fill(em), ...Array(decoys).fill(decoy)]);
        items.forEach((e) => field.append(h('span', { style: { position: 'absolute', left: rnd(2, 92) + '%', top: rnd(2, 86) + '%', fontSize: '30px', transform: `rotate(${rnd(-30, 30)}deg)` } }, e)));
        pause(`👀 Compte les ${em} !`);
        scene.replaceChildren(h('p.faint', `🔢 Manche ${r + 1} sur ${ROUNDS}`), banner(`Combien de ${em} ?${decoys ? ` (pas les ${decoy})` : ''}`), field);
        await ctx.wait(4000); if (!ctx.alive) return [];
        field.replaceChildren(h('div', { style: { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: '90px' } }, '🙈'));
        const got = await askNumber({ label: `Combien de ${em} ?`, ms: 15000, draw: (info, bar, loc) => scene.replaceChildren(banner(`Combien de ${em} ?`), field, bar, info, loc) });
        if (!ctx.alive) return [];
        const ranked = [...got].sort((a, b) => Math.abs(a[1] - n) - Math.abs(b[1] - n));
        ranked.forEach(([p, v], i) => score.set(p, (score.get(p) || 0) + Math.max(0, 3 - i) + (v === n ? 2 : 0)));
        pause('Regarde l’écran'); sfx.ok();
        field.replaceChildren(); items.forEach((e) => field.append(h('span', { style: { position: 'absolute', left: rnd(2, 92) + '%', top: rnd(2, 86) + '%', fontSize: '30px', opacity: e === em ? 1 : 0.2 } }, e)));
        scene.replaceChildren(banner(`Il y en avait ${n} ${em}`), rows(ranked.map(([p]) => p), (p) => `${got.get(p)} ${got.get(p) === n ? '🎯' : `(${got.get(p) > n ? '+' : ''}${got.get(p) - n})`}`), h('p.faint', 'Le plus proche +3, puis +2, +1 · pile juste +2 bonus'));
        await ctx.wait(3800); if (!ctx.alive) return [];
      }
      const rank = byScore(score);
      scene.replaceChildren(banner('🔢 Combien ?'), rows(rank, (p) => `${score.get(p) || 0} pts`)); await ctx.wait(2600);
      return rank;
    }
    // 🧩 Mémoire flash : refaire une suite de couleurs
    async function memoGame() {
      const score = new Map();
      for (let r = 0; r < 3; r++) {
        const len = 4 + r, seq = Array.from({ length: len }, () => rnd(0, 3));
        const big = h('div', { style: { width: 'min(60vw,300px)', aspectRatio: '1', borderRadius: '40px', background: 'rgba(255,255,255,.06)', display: 'grid', placeItems: 'center', fontSize: 'min(30vw,150px)' } });
        pause('👀 Mémorise la suite sur l’écran !');
        scene.replaceChildren(h('p.faint', `🧩 Manche ${r + 1} sur 3 · ${len} couleurs`), banner('Mémorisez !'), big);
        await ctx.wait(1200);
        for (const k of seq) {
          big.textContent = MEMO[k].t; big.style.background = MEMO[k].c + '55'; sfx.tick();
          await ctx.wait(700); if (!ctx.alive) return [];
          big.textContent = ''; big.style.background = 'rgba(255,255,255,.06)'; await ctx.wait(220);
        }
        const ms = 6000 + len * 1500;
        const got = await ask({ label: `🧩 Refais la suite (${len})`, choices: MEMO.map((m) => ({ t: m.t, c: m.c, s: m.t })), ms, count: len, draw: (info, bar, loc) => scene.replaceChildren(banner(`À vous ! Refaites les ${len} couleurs`), h('div', { style: { fontSize: '80px' } }, '🤔'), bar, info, loc) });
        if (!ctx.alive) return [];
        const ok = [...got].filter(([, a]) => a.k.every((k, i) => k === seq[i])).sort((x, y) => x[1].t - y[1].t);
        ok.forEach(([p], i) => score.set(p, (score.get(p) || 0) + len + (i === 0 ? 2 : 0)));
        pause('Regarde l’écran'); ok.length ? sfx.ok() : sfx.bad();
        scene.replaceChildren(banner('La bonne suite'), h('div', { style: { fontSize: '54px', letterSpacing: '.1em' } }, seq.map((k) => MEMO[k].t).join('')),
          h('p', { style: { textAlign: 'center' } }, ok.length ? `✅ ${ok.map(([p]) => p.emoji + ' ' + p.name).join(', ')}` : 'Personne n’a réussi 😅'));
        await ctx.wait(3000); if (!ctx.alive) return [];
      }
      const rank = byScore(score);
      scene.replaceChildren(banner('🧩 Mémoire flash'), rows(rank, (p) => `${score.get(p) || 0} pts`)); await ctx.wait(2600);
      return rank;
    }
    // 💣 Patate chaude : la bombe explose dans les mains de quelqu'un, il est éliminé
    async function bombGame() {
      const out = [];
      let alive = [...players.values()];
      while (alive.length > 1) {
        let holder = alive[rnd(0, alive.length - 1)];
        const face = h('div', { style: { fontSize: 'min(40vw,200px)', transition: 'transform .1s' } }, '💣');
        const who = h('div.big-msg', { style: { textAlign: 'center' } });
        const sendPad = () => padState({ phase: 'play', label: '😅 Ouf, pas toi… pour l’instant', per: { [holder.id]: '💣 TU AS LA BOMBE ! TAPE !' } });
        const paint = () => { who.textContent = `${holder.emoji} ${holder.name} a la bombe !`; who.style.color = holder.color; face.animate([{ transform: 'scale(1.2) rotate(-10deg)' }, { transform: 'scale(1)' }], { duration: 200 }); };
        scene.replaceChildren(h('p.faint', `💣 Encore ${alive.length} en jeu${out.length ? ' · éliminés : ' + out.map((p) => p.emoji).join(' ') : ''}`), face, who, localPads());
        paint(); sendPad();
        const fuse = 6000 + Math.random() * 7000;
        await new Promise((res) => {
          onTap = (p) => {
            if (p !== holder) return;
            const others = alive.filter((q) => q !== holder);
            holder = others[rnd(0, others.length - 1)]; sfx.pop(); paint(); sendPad();
          };
          ctx.timeout(res, fuse);
        });
        onTap = null; if (!ctx.alive) return [];
        out.push(holder); alive = alive.filter((q) => q !== holder);
        sfx.bad(); vibrate(200); pause(`💥 ${holder.name} a explosé !`);
        face.textContent = '💥'; who.textContent = `${holder.emoji} ${holder.name} a explosé !`;
        await ctx.wait(2400); if (!ctx.alive) return [];
      }
      return [...alive, ...out.reverse()];
    }
    // ⏱️ 10 secondes pile
    async function chronoGame() {
      const TARGET = 10000;
      const stops = new Map();
      const clock = h('div.mono', { style: { fontSize: 'clamp(70px,16vw,150px)', fontWeight: 900 } }, '0,00');
      const info = h('p.faint', '');
      scene.replaceChildren(banner('⏱️ Tapez à 10,00 s'), clock, info, localPads());
      padState({ phase: 'countdown' });
      await ctx.countdown(); if (!ctx.alive) return [];
      const t0 = performance.now();
      padState({ phase: 'play', label: '⏱️ Tape à 10 secondes !' });
      let raf = 0;
      const tick = () => { const t = performance.now() - t0; clock.textContent = t < 3000 ? (t / 1000).toFixed(2).replace('.', ',') : '?,??'; raf = requestAnimationFrame(tick); };
      tick(); ctx.onCleanup(() => cancelAnimationFrame(raf));
      await new Promise((res) => {
        onTap = (p) => { if (stops.has(p)) return; stops.set(p, performance.now() - t0); sfx.tick(); info.textContent = `${stops.size}/${players.size} ont tapé`; if (stops.size >= players.size) ctx.timeout(res, 500); };
        ctx.timeout(res, 18000);
      });
      cancelAnimationFrame(raf); onTap = null; if (!ctx.alive) return [];
      const err = (p) => (stops.has(p) ? Math.abs(stops.get(p) - TARGET) : Infinity);
      const rank = [...players.values()].sort((a, b) => err(a) - err(b));
      pause('Regarde l’écran'); sfx.win();
      clock.textContent = '10,00';
      scene.replaceChildren(banner('⏱️ Résultats'), rows(rank, (p) => (stops.has(p) ? `${(stops.get(p) / 1000).toFixed(2).replace('.', ',')} s ${err(p) < 100 ? '🎯' : ''}` : 'pas tapé'))); await ctx.wait(3800);
      return rank;
    }
    // 📱 Jeu solo du catalogue : chaque téléphone joue la même partie (même graine), le meilleur score gagne
    async function soloGame(g) {
      const round = Math.random().toString(36).slice(2, 8), seed = (Math.random() * 2 ** 31) | 0, mode = soloMode(g);
      const res = new Map();
      const remote = [...players.values()].filter((p) => !p.local);
      const limit = Math.min(8 * 60000, durMs(g) * 2 + 60000);
      const list = h('div', { style: { display: 'grid', gap: '6px', width: '100%', maxWidth: '520px' } });
      const status = (p) => { const r = res.get(p); return r ? (r.quit || r.score == null ? '🏳️ abandon' : `✅ ${r.display}`) : p.local ? 'sur cet écran : ne joue pas' : '🎮 en jeu…'; };
      const paint = () => list.replaceChildren(...[...players.values()].map((p) => h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '10px', padding: '8px 12px', borderRadius: '12px', background: 'rgba(255,255,255,.05)' } }, h('span', `${p.emoji} ${p.name}`), h('b', status(p)))));
      let finish = () => {};
      paint();
      scene.replaceChildren(h('div.anim-pop', { style: { fontSize: '70px' } }, g.emoji), banner(g.title),
        h('p.muted', { style: { textAlign: 'center', maxWidth: '560px' } }, remote.length ? '📱 À vos téléphones ! Chacun joue la même partie. Le classement s’affiche quand tout le monde a fini.' : 'Ce jeu se joue sur les téléphones : aucun téléphone n’est connecté, on passe.'),
        timerBar(limit), list, h('button.btn', { onclick: () => finish() }, 'Voir les résultats maintenant'));
      padState({ phase: 'solo', game: g.id, seed, deal: nextDeal(g.id), mode, round, label: `${g.emoji} ${g.title}` });
      await new Promise((resolve) => {
        let over = false;
        finish = () => { if (over) return; over = true; onScore = null; resolve(); };
        onScore = (p, m) => {
          if (m.round !== round || res.has(p)) return;
          const score = m.quit || m.score == null || !Number.isFinite(Number(m.score)) ? null : Number(m.score);
          res.set(p, { score, display: String(m.display ?? score), lower: !!m.lower, quit: !!m.quit }); sfx.pop(); paint();
          if (remote.every((q) => res.has(q))) ctx.timeout(finish, 1200);
        };
        ctx.timeout(finish, remote.length ? limit : 2500);
      });
      if (!ctx.alive) return [];
      const lower = [...res.values()].some((r) => r.lower) || !!g.lowerIsBetter;
      const done = [...players.values()].filter((p) => res.get(p)?.score != null).sort((a, b) => (lower ? 1 : -1) * (res.get(a).score - res.get(b).score));
      const rank = [...done, ...[...players.values()].filter((p) => !done.includes(p))];
      pause('Regarde l’écran'); sfx.win();
      scene.replaceChildren(banner(`${g.emoji} ${g.title}`), rows(rank, status)); await ctx.wait(4200);
      return rank;
    }
    // 🎈 Ballon gourmand : gonfler sans dépasser son point d'éclatement secret
    async function balloonGame() {
      const st = new Map([...players.values()].map((p) => [p, { n: 0, limit: rnd(14, 44), pop: false, at: 0 }]));
      const ms = 15000;
      const lanes = h('div', { style: { display: 'flex', gap: '14px', justifyContent: 'center', alignItems: 'flex-end', flexWrap: 'wrap', minHeight: '260px', width: '100%', maxWidth: '1000px' } });
      const paint = () => lanes.replaceChildren(...[...st].map(([p, s]) => h('div', { style: { display: 'grid', justifyItems: 'center', gap: '4px', width: '96px' } },
        h('div', { style: { fontSize: s.pop ? '60px' : `${36 + s.n * 3.4}px`, lineHeight: 1, filter: s.pop ? 'grayscale(1)' : 'none', transition: 'font-size .08s' } }, s.pop ? '💥' : '🎈'),
        h('b', { style: { color: p.color, fontSize: '14px' } }, `${p.emoji} ${p.name}`), h('span.faint', s.pop ? 'éclaté' : String(s.n)))));
      scene.replaceChildren(banner('🎈 Gonflez… mais pas trop !'), lanes, timerBar(ms + 3000), localPads());
      paint(); padState({ phase: 'countdown' });
      await ctx.countdown(); if (!ctx.alive) return [];
      padState({ phase: 'play', label: '🎈 Tape pour gonfler… arrête-toi à temps !' });
      const t0 = performance.now();
      onTap = (p) => { const s = st.get(p); if (s.pop) return; s.n++; s.at = performance.now() - t0; if (s.n > s.limit) { s.pop = true; sfx.bad(); } else sfx.tick(); paint(); };
      await ctx.wait(ms); onTap = null; if (!ctx.alive) return [];
      const rank = [...st].sort((a, b) => (a[1].pop - b[1].pop) || (b[1].n - a[1].n) || (a[1].at - b[1].at)).map(([p]) => p);
      pause('Regarde l’écran'); sfx.win();
      scene.replaceChildren(banner('🎈 Résultats'), rows(rank, (p) => { const s = st.get(p); return s.pop ? `💥 éclaté à ${s.n} (limite ${s.limit})` : `${s.n} (limite ${s.limit})`; })); await ctx.wait(4200);
      return rank;
    }

    // 🚀 Course : premier à GOAL taps
    let raceEl;
    async function raceGame() {
      players.forEach((p) => (p.pos = 0));
      const finished = [];
      raceEl = h('div', { style: { width: '100%', maxWidth: '1000px', display: 'grid', gap: '10px' } });
      scene.replaceChildren(banner(`Tapez ! Premier à ${GOAL}`), raceEl, localPads());
      paintRace(); net.send({ type: 'state', phase: 'countdown' });
      await ctx.countdown(); if (!ctx.alive) return [];
      net.send({ type: 'state', phase: 'play', label: '🚀 TAPE !' });
      return new Promise((res) => {
        onTap = (p) => { if (finished.includes(p)) return; p.pos = Math.min(GOAL, p.pos + 1); sfx.tick(); paintRace(); if (p.pos >= GOAL) { finished.push(p); if (finished.length === 1) { sfx.win(); ctx.timeout(done, 1500); } } };
        const done = () => { onTap = null; const rest = [...players.values()].filter((p) => !finished.includes(p)).sort((a, b) => b.pos - a.pos); res([...finished, ...rest]); };
      });
    }
    function paintRace() {
      if (!raceEl) return;
      raceEl.replaceChildren(...[...players.values()].map((p) => h('div', { style: { display: 'grid', gridTemplateColumns: '110px 1fr', gap: '10px', alignItems: 'center' } },
        h('b', { style: { color: p.color, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, `${p.emoji} ${p.name}`),
        h('div', { style: { position: 'relative', height: '54px', borderRadius: '16px', background: 'rgba(255,255,255,.06)', overflow: 'hidden' } },
          h('div', { style: { position: 'absolute', inset: '0 auto 0 0', width: `${(p.pos / GOAL) * 100}%`, background: `linear-gradient(90deg,transparent,${p.color}66)`, transition: 'width .08s' } }),
          h('span', { style: { position: 'absolute', top: '50%', left: `calc(${(p.pos / GOAL) * 100}% - ${(p.pos / GOAL) * 40}px)`, transform: 'translateY(-50%) rotate(45deg)', fontSize: '34px', transition: 'left .08s' } }, '🚀'),
          h('span', { style: { position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', fontSize: '24px' } }, '🏁')))));
    }

    // ⚡ Réflexe : 3 manches, le premier à taper après le vert gagne la manche
    async function reflexGame() {
      const wins = new Map([...players.values()].map((p) => [p, 0]));
      for (let r = 0; r < 3; r++) {
        const burnt = new Set(); let green = false, winner = null;
        const pad = h('div', { style: { width: 'min(90vw,640px)', height: 'min(46vh,360px)', borderRadius: '28px', background: '#ff3d5a', display: 'grid', placeItems: 'center', fontSize: '40px', fontWeight: 900, transition: 'background .05s' } }, 'Attendez…');
        const info = h('p.muted', `Manche ${r + 1} sur 3`);
        scene.replaceChildren(banner('⚡ Réflexe'), pad, info, localPads());
        net.send({ type: 'state', phase: 'play', label: '⚡ Attends le VERT…' });
        await new Promise((res) => {
          onTap = (p) => {
            if (winner || burnt.has(p)) return;
            if (!green) { burnt.add(p); info.textContent = `${p.emoji} ${p.name} est grillé·e !`; sfx.bad(); if (burnt.size >= players.size) { winner = { none: true }; ctx.timeout(res, 1200); } return; }
            winner = p; wins.set(p, wins.get(p) + 1); pad.textContent = `${p.emoji} ${p.name} !`; pad.style.background = p.color; sfx.ok(); ctx.timeout(res, 1500);
          };
          ctx.timeout(() => { if (winner) return; green = true; pad.style.background = '#2ecc71'; pad.textContent = 'MAINTENANT !'; sfx.go(); net.send({ type: 'state', phase: 'play', label: '⚡ TAPE !' }); }, 1800 + Math.random() * 3200);
        });
        onTap = null; if (!ctx.alive) return [];
      }
      return [...players.values()].sort((a, b) => wins.get(b) - wins.get(a));
    }

    // 🐑 Compte les moutons : un tap par mouton, les chèvres sont des pièges
    async function countGame() {
      const taps = new Map([...players.values()].map((p) => [p, 0]));
      const field = h('div', { style: { position: 'relative', width: 'min(92vw,800px)', height: 'min(50vh,400px)', borderRadius: '28px', background: 'linear-gradient(#5ec576,#2f8f4e)', overflow: 'hidden' } });
      scene.replaceChildren(banner('🐑 Comptez les moutons !'), field, localPads());
      net.send({ type: 'state', phase: 'countdown' });
      await ctx.countdown(); if (!ctx.alive) return [];
      net.send({ type: 'state', phase: 'play', label: '🐑 Tape pour chaque mouton' });
      onTap = (p) => { taps.set(p, taps.get(p) + 1); sfx.tick(); };
      let sheep = 0; const total = 14 + Math.floor(Math.random() * 8);
      for (let i = 0; i < total; i++) {
        const goat = i > 2 && Math.random() < 0.3; if (!goat) sheep++;
        const y = 10 + Math.random() * 70, dur = 1300 + Math.random() * 900;
        const el = h('span', { style: { position: 'absolute', top: y + '%', left: '-12%', fontSize: '52px' } }, goat ? '🐐' : '🐑');
        field.append(el); el.animate([{ left: '-12%' }, { left: '108%' }], { duration: dur, easing: 'linear' }).onfinish = () => el.remove();
        await ctx.wait(300 + Math.random() * 650); if (!ctx.alive) return [];
      }
      await ctx.wait(2200); onTap = null; if (!ctx.alive) return [];
      const order_ = [...players.values()].sort((a, b) => Math.abs(taps.get(a) - sheep) - Math.abs(taps.get(b) - sheep));
      scene.replaceChildren(banner(`Il y avait ${sheep} moutons 🐑`), h('div', { style: { display: 'grid', gap: '6px', width: '100%', maxWidth: '460px' } }, order_.map((p) => h('div', { style: { display: 'flex', justifyContent: 'space-between', padding: '8px 12px', borderRadius: '12px', background: 'rgba(255,255,255,.05)' } }, h('span', `${p.emoji} ${p.name}`), h('b', `${taps.get(p)} ${taps.get(p) === sheep ? '🎯' : ''}`)))));
      await ctx.wait(3200);
      return order_;
    }
    // ——— Épreuves 14 à 30 ———
    /** Course de survie au gros bouton : renvoie le classement (derniers éliminés en premier). */
    // 🎯 Stop la jauge
    async function gaugeGame() {
      const score = new Map(), ROUNDS = 5;
      for (let r = 0; r < ROUNDS; r++) {
        const zone = 0.22 - r * 0.035, speed = 1.3 + r * 0.25, hits = new Map();
        const cursor = h('div', { style: { position: 'absolute', top: '-8px', bottom: '-8px', width: '8px', marginLeft: '-4px', borderRadius: '6px', background: '#fff', boxShadow: '0 0 18px #fff' } });
        const marks = h('div', { style: { position: 'absolute', inset: 0 } });
        const bar = h('div', { style: { position: 'relative', width: 'min(92vw,820px)', height: '70px', borderRadius: '20px', background: 'linear-gradient(90deg,#ff3d5a,#ffb547 35%,#ffb547 65%,#ff3d5a)' } },
          h('div', { style: { position: 'absolute', top: 0, bottom: 0, left: `${(0.5 - zone / 2) * 100}%`, width: `${zone * 100}%`, background: '#2fd27a', borderRadius: '10px' } }), marks, cursor);
        scene.replaceChildren(h('p.faint', `🎯 Manche ${r + 1} sur ${ROUNDS} · zone verte de plus en plus petite`), banner('Tapez quand le curseur est dans le VERT'), bar, h('div', { style: { height: '20px' } }), localPads());
        padState({ phase: 'play', label: '🎯 Tape dans le vert !' });
        const t0 = performance.now(); let raf = 0, x = 0;
        const tick = () => { x = 0.5 - 0.5 * Math.cos(((performance.now() - t0) / 1000) * speed * Math.PI); cursor.style.left = `${x * 100}%`; raf = requestAnimationFrame(tick); };
        tick(); ctx.onCleanup(() => cancelAnimationFrame(raf));
        await new Promise((res) => {
          onTap = (p) => { if (hits.has(p)) return; hits.set(p, x); sfx.tick(); marks.append(h('span', { style: { position: 'absolute', left: `${x * 100}%`, top: '-34px', transform: 'translateX(-50%)', fontSize: '24px' } }, p.emoji)); if (hits.size >= players.size) ctx.timeout(res, 500); };
          ctx.timeout(res, 6000);
        });
        cancelAnimationFrame(raf); onTap = null; if (!ctx.alive) return [];
        hits.forEach((v, p) => { const d = Math.abs(v - 0.5); score.set(p, (score.get(p) || 0) + (d <= zone / 2 ? 3 + (d < zone / 6 ? 2 : 0) : 0)); });
        pause('Regarde l’écran'); sfx.ok();
        await ctx.wait(1400); if (!ctx.alive) return [];
      }
      const rank = byScore(score);
      scene.replaceChildren(banner('🎯 Stop la jauge'), rows(rank, (p) => `${score.get(p) || 0} pts`)); await ctx.wait(2600);
      return rank;
    }
    // 🙅 Ne tape PAS !
    async function simonGame() {
      let alive = [...players.values()]; const out = [];
      const sign = h('div', { style: { width: 'min(90vw,640px)', height: 'min(40vh,300px)', borderRadius: '28px', display: 'grid', placeItems: 'center', fontSize: 'clamp(36px,8vw,70px)', fontWeight: 900, background: 'rgba(255,255,255,.06)' } }, 'Prêts ?');
      const info = h('p.muted', '');
      scene.replaceChildren(banner('🙅 Ne tape PAS !'), sign, info, localPads());
      padState({ phase: 'play', label: '🙅 Écoute bien l’écran…' });
      await ctx.wait(1500);
      for (let r = 0; r < 14 && alive.length > 1; r++) {
        const go = r < 2 ? true : Math.random() < 0.55;
        const win = Math.max(650, 1300 - r * 45), tapped = new Set();
        sign.textContent = go ? 'TAPE !' : (Math.random() < 0.5 ? 'NE TAPE PAS !' : 'TAPE PAS !');
        sign.style.background = go ? '#2fb36a' : '#ff3d5a'; sfx.go();
        onTap = (p) => { if (!alive.includes(p) || tapped.has(p)) return; tapped.add(p); };
        await ctx.wait(win); onTap = null; if (!ctx.alive) return [];
        const bad = alive.filter((p) => (go ? !tapped.has(p) : tapped.has(p)));
        if (bad.length && bad.length < alive.length) { alive = alive.filter((p) => !bad.includes(p)); out.unshift(...bad); sfx.bad(); info.textContent = `Éliminé${bad.length > 1 ? 's' : ''} : ${bad.map((p) => p.emoji + ' ' + p.name).join(', ')}`; }
        else if (bad.length) info.textContent = 'Tout le monde s’est trompé… on continue !';
        sign.textContent = ''; sign.style.background = 'rgba(255,255,255,.06)';
        await ctx.wait(500 + Math.random() * 900); if (!ctx.alive) return [];
      }
      pause('Regarde l’écran');
      const rank = [...alive, ...out];
      scene.replaceChildren(banner(alive.length === 1 ? `${alive[0].emoji} ${alive[0].name} ne s’est jamais trompé !` : '🙅 Plusieurs survivants !'), rows(rank, (p) => (alive.includes(p) ? '✅ survivant' : '❌ éliminé'))); await ctx.wait(3200);
      return rank;
    }
    // 🥁 Dans le rythme : 8 temps montrés, 8 temps à l'aveugle
    async function rhythmGame() {
      const BEAT = 650, taps = new Map([...players.values()].map((p) => [p, []]));
      const dot = h('div', { style: { width: 'min(40vw,200px)', aspectRatio: '1', borderRadius: '50%', background: 'rgba(255,255,255,.08)', display: 'grid', placeItems: 'center', fontSize: '60px' } }, '🥁');
      const info = h('p.muted', 'Écoutez le tempo…');
      scene.replaceChildren(banner('🥁 Dans le rythme'), dot, info, localPads());
      padState({ phase: 'play', label: '🥁 Tape en rythme !' });
      await ctx.wait(800); if (!ctx.alive) return [];
      const t0 = performance.now();
      onTap = (p) => { taps.get(p).push(performance.now() - t0); };
      for (let b = 0; b < 16; b++) {
        if (b < 8) { sfx.count(); dot.animate([{ background: '#7c5cff', transform: 'scale(1.12)' }, { background: 'rgba(255,255,255,.08)', transform: 'scale(1)' }], { duration: 300 }); }
        if (b === 8) info.textContent = '🤫 Continuez sans le son ni la lumière !';
        await ctx.wait(Math.max(0, t0 + (b + 1) * BEAT - performance.now())); if (!ctx.alive) return [];
      }
      await ctx.wait(300); onTap = null;
      const err = (p) => { const ts = taps.get(p); let s = 0; for (let b = 8; b < 16; b++) { const at = b * BEAT; s += Math.min(300, ...ts.map((t) => Math.abs(t - at)), 300); } return Math.round(s / 8); };
      const rank = [...players.values()].sort((a, b) => err(a) - err(b));
      pause('Regarde l’écran'); sfx.win();
      scene.replaceChildren(banner('🥁 Les plus réguliers'), rows(rank, (p) => `écart moyen ${err(p)} ms`)); await ctx.wait(3400);
      return rank;
    }
    // 🔢 Compteur aveugle
    async function blindCountGame() {
      const target = rnd(20, 40), n = new Map([...players.values()].map((p) => [p, 0]));
      scene.replaceChildren(banner(`Tapez exactement ${target} fois`), h('div', { style: { fontSize: '100px', fontWeight: 900 } }, target), h('p.muted', 'En 10 secondes. Aucun compteur… comptez dans votre tête !'), timerBar(13000), localPads());
      padState({ phase: 'countdown' });
      await ctx.countdown(); if (!ctx.alive) return [];
      padState({ phase: 'play', label: `🔢 Tape ${target} fois !` });
      onTap = (p) => { n.set(p, n.get(p) + 1); };
      await ctx.wait(10000); onTap = null; if (!ctx.alive) return [];
      const rank = [...players.values()].sort((a, b) => Math.abs(n.get(a) - target) - Math.abs(n.get(b) - target));
      pause('Regarde l’écran'); sfx.win();
      scene.replaceChildren(banner(`Il fallait ${target} taps`), rows(rank, (p) => `${n.get(p)} ${n.get(p) === target ? '🎯' : ''}`)); await ctx.wait(3400);
      return rank;
    }
    // 😬 Nerfs d'acier : taper le plus tard possible avant l'explosion secrète
    async function nervesGame() {
      const end = 6000 + Math.random() * 9000, at = new Map();
      const face = h('div', { style: { fontSize: 'min(36vw,180px)' } }, '💣');
      const info = h('p.muted', '');
      scene.replaceChildren(banner('😬 Tapez le plus tard possible…'), face, info, localPads());
      padState({ phase: 'countdown' });
      await ctx.countdown(); if (!ctx.alive) return [];
      padState({ phase: 'play', label: '😬 Tape juste avant l’explosion !' });
      const t0 = performance.now();
      const shake = ctx.interval(() => face.animate([{ transform: 'rotate(-6deg)' }, { transform: 'rotate(6deg)' }, { transform: 'rotate(0)' }], { duration: 200 }), 900);
      onTap = (p) => { if (at.has(p)) return; at.set(p, performance.now() - t0); sfx.tick(); info.textContent = `${[...at.keys()].map((q) => q.emoji).join(' ')} se sont mis à l’abri`; };
      await ctx.wait(end); clearInterval(shake); onTap = null; if (!ctx.alive) return [];
      face.textContent = '💥'; sfx.boom?.(); vibrate(200);
      const safe = [...players.values()].filter((p) => at.has(p)).sort((a, b) => at.get(b) - at.get(a));
      const rank = [...safe, ...[...players.values()].filter((p) => !at.has(p))];
      pause('💥 BOUM ! Regarde l’écran');
      await ctx.wait(1200);
      scene.replaceChildren(banner(`💥 Explosion à ${(end / 1000).toFixed(1).replace('.', ',')} s`), rows(rank, (p) => (at.has(p) ? `abri à ${(at.get(p) / 1000).toFixed(2).replace('.', ',')} s (${((end - at.get(p)) / 1000).toFixed(2).replace('.', ',')} s avant)` : '💥 explosé'))); await ctx.wait(3600);
      return rank;
    }
    // 🃏 Plus ou moins
    async function higherGame() {
      const NAMES = ['', 'As', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Valet', 'Dame', 'Roi'];
      const card = (v) => h('div', { style: { width: '150px', height: '210px', borderRadius: '18px', background: '#fff', color: '#d0263e', display: 'grid', placeItems: 'center', fontSize: '46px', fontWeight: 900, boxShadow: '0 12px 40px rgba(0,0,0,.4)' } }, NAMES[v], h('div', { style: { fontSize: '30px' } }, '♥'));
      let alive = [...players.values()]; const out = [];
      let cur = rnd(4, 10);
      for (let r = 0; r < 10 && alive.length > 0 && !(alive.length === 1 && players.size > 1); r++) {
        const choices = [{ t: 'Plus haut', s: '⬆️', c: '#2fb36a' }, { t: 'Plus bas', s: '⬇️', c: '#ff3d5a' }];
        const got = await ask({ label: `🃏 Après ${NAMES[cur]} ?`, choices, ms: 8000, draw: (info, bar, loc) => scene.replaceChildren(h('p.faint', `🃏 Carte ${r + 1} · encore en jeu : ${alive.map((p) => p.emoji).join(' ')}`), card(cur), banner('La suivante sera plus haute ou plus basse ?'), bar, info, loc) });
        if (!ctx.alive) return [];
        let nxt = rnd(1, 13); while (nxt === cur) nxt = rnd(1, 13);
        const good = nxt > cur ? 0 : 1;
        const bad = alive.filter((p) => got.get(p)?.k !== good);
        pause('Regarde l’écran');
        scene.replaceChildren(h('div', { style: { display: 'flex', gap: '20px', alignItems: 'center' } }, card(cur), h('span', { style: { fontSize: '40px' } }, '→'), card(nxt)), banner(good === 0 ? '⬆️ Plus haut !' : '⬇️ Plus bas !'), h('p', bad.length ? `Éliminé${bad.length > 1 ? 's' : ''} : ${bad.map((p) => p.emoji + ' ' + p.name).join(', ')}` : 'Personne d’éliminé 👏'));
        bad.length ? sfx.bad() : sfx.ok();
        if (bad.length === alive.length) { await ctx.wait(2200); break; }
        alive = alive.filter((p) => !bad.includes(p)); out.unshift(...bad); cur = nxt;
        await ctx.wait(2200); if (!ctx.alive) return [];
      }
      return [...alive, ...out];
    }
    // 🏙️ Capitales
    async function capitalGame() {
      const items = pickNew('fete:capitales', CAPITALS, 6).map(([country, cap]) => { const wrong = pickN(CAPITALS.filter((c) => c[1] !== cap), 3).map((c) => c[1]); const opts = shuffle([cap, ...wrong]); return { q: `Quelle est la capitale : ${country} ?`, good: opts.indexOf(cap), choices: opts.map((t, i) => ({ t, ...TILES[i] })) }; });
      return quizRounds({ title: '🏙️ Capitales', items, ms: 10000, reveal: 1800 });
    }
    // 🎬 Film en emojis
    async function emojiFilmGame() {
      const pool = [...FILMS, ...EXPRESSIONS];
      const items = pickNew('fete:rebus', pool, 6).map(([em, ans]) => { const same = FILMS.some((f) => f[1] === ans) ? FILMS : EXPRESSIONS; const opts = shuffle([ans, ...pickN(same.filter((f) => f[1] !== ans), 3).map((f) => f[1])]); return { q: em, big: 90, good: opts.indexOf(ans), choices: opts.map((t, i) => ({ t, ...TILES[i] })) }; });
      return quizRounds({ title: '🎬 Emojis', items, ms: 12000, reveal: 2000 });
    }
    // ⚖️ Lequel est le plus… ?
    async function compareGame() {
      const items = pickNew('fete:compare', COMPARE, 6).map(([q, a, b, good, why]) => ({ q, why, good, choices: [{ t: a, s: '◀', c: '#3a8bff' }, { t: b, s: '▶', c: '#ff8a1f' }] }));
      return quizRounds({ title: '⚖️ Lequel ?', items, ms: 10000, reveal: 2000 });
    }
    // 🔍 L'intrus : dans quel coin ?
    async function oddGame() {
      const score = new Map(), ROUNDS = 5, COLS = 10, ROWS = 6;
      const QUAD = [{ t: 'En haut à gauche', s: '↖️', c: '#ff3d5a' }, { t: 'En haut à droite', s: '↗️', c: '#3a8bff' }, { t: 'En bas à gauche', s: '↙️', c: '#e0a800' }, { t: 'En bas à droite', s: '↘️', c: '#2fb36a' }];
      for (let r = 0; r < ROUNDS; r++) {
        const [a, b] = pickN(ODD_PAIRS, 1)[0];
        const x = rnd(0, COLS - 1), y = rnd(0, ROWS - 1), good = (y >= ROWS / 2 ? 2 : 0) + (x >= COLS / 2 ? 1 : 0);
        const grid = h('div', { style: { display: 'grid', gridTemplateColumns: `repeat(${COLS},1fr)`, gap: '2px', fontSize: 'clamp(22px,4.4vw,42px)', padding: '10px', borderRadius: '20px', background: 'rgba(255,255,255,.05)', position: 'relative' } },
          Array.from({ length: COLS * ROWS }, (_, i) => h('span', { style: { textAlign: 'center' } }, i === y * COLS + x ? b : a)),
          h('div', { style: { position: 'absolute', left: '50%', top: 0, bottom: 0, width: '2px', background: 'rgba(255,255,255,.25)' } }), h('div', { style: { position: 'absolute', top: '50%', left: 0, right: 0, height: '2px', background: 'rgba(255,255,255,.25)' } }));
        const got = await ask({ label: '🔍 Où est l’intrus ?', choices: QUAD, ms: 15000, draw: (info, bar, loc) => scene.replaceChildren(h('p.faint', `🔍 Manche ${r + 1} sur ${ROUNDS} · un emoji n’est pas comme les autres`), grid, bar, info, loc) });
        if (!ctx.alive) return [];
        const right = [...got].filter(([, v]) => v.k === good).sort((m, n) => m[1].t - n[1].t);
        right.forEach(([p], i) => score.set(p, (score.get(p) || 0) + (i === 0 ? 3 : 2)));
        pause('Regarde l’écran');
        grid.children[y * COLS + x].style.cssText += ';background:#ffd23f;border-radius:10px;transform:scale(1.3)';
        right.length ? sfx.ok() : sfx.bad();
        scene.replaceChildren(grid, h('p', { style: { textAlign: 'center' } }, `${QUAD[good].s} C’était ${b} ! ${right.length ? `⚡ ${right[0][0].emoji} ${right[0][0].name} le plus rapide` : ''}`));
        await ctx.wait(2200); if (!ctx.alive) return [];
      }
      const rank = byScore(score);
      scene.replaceChildren(banner('🔍 L’intrus'), rows(rank, (p) => `${score.get(p) || 0} pts`)); await ctx.wait(2600);
      return rank;
    }
    // 🔎 Zoom mystère
    async function zoomGame() {
      const score = new Map(), ROUNDS = 5, ms = 12000;
      for (let r = 0; r < ROUNDS; r++) {
        const [em, name] = pickNew('fete:zoom', ZOOM, 1)[0];
        const opts = shuffle([name, ...pickN(ZOOM.filter((z) => z[1] !== name), 3).map((z) => z[1])]);
        const good = opts.indexOf(name), choices = opts.map((t, i) => ({ t, ...TILES[i] }));
        const inner = h('div', { style: { fontSize: '120px', lineHeight: 1, transformOrigin: `${rnd(35, 65)}% ${rnd(35, 65)}%` } }, em);
        const box = h('div', { style: { width: 'min(60vw,300px)', height: 'min(60vw,300px)', borderRadius: '30px', overflow: 'hidden', background: 'rgba(255,255,255,.9)', display: 'grid', placeItems: 'center' } }, inner);
        inner.animate([{ transform: 'scale(14)' }, { transform: 'scale(1)' }], { duration: ms, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' });
        const got = await ask({ label: '🔎 Qu’est-ce que c’est ?', choices, ms, draw: (info, bar, loc) => scene.replaceChildren(h('p.faint', `🔎 Manche ${r + 1} sur ${ROUNDS} · plus tu réponds tôt, plus ça rapporte`), box, tilesGrid(choices), bar, info, loc) });
        if (!ctx.alive) return [];
        const right = [...got].filter(([, v]) => v.k === good);
        right.forEach(([p, v]) => score.set(p, (score.get(p) || 0) + speedPts(v.t, ms)));
        pause('Regarde l’écran'); right.length ? sfx.ok() : sfx.bad();
        scene.replaceChildren(h('div', { style: { fontSize: '120px' } }, em), banner(name), h('p', right.length ? `✅ ${right.map(([p]) => p.emoji + ' ' + p.name).join(', ')}` : 'Personne n’a trouvé 😅'));
        await ctx.wait(2000); if (!ctx.alive) return [];
      }
      const rank = byScore(score);
      scene.replaceChildren(banner('🔎 Zoom mystère'), rows(rank, (p) => `${score.get(p) || 0} pts`)); await ctx.wait(2600);
      return rank;
    }
    // 👀 Qu'est-ce qui a disparu ?
    async function missingGame() {
      const score = new Map(), ROUNDS = 4;
      for (let r = 0; r < ROUNDS; r++) {
        const n = 6 + r, set = pickN(ZOOM, n), gone = set[rnd(0, n - 1)];
        const show = (list) => h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '18px', justifyContent: 'center', maxWidth: '760px', fontSize: 'clamp(44px,8vw,80px)' } }, list.map(([e]) => h('span', e)));
        pause('👀 Mémorise les objets !');
        scene.replaceChildren(h('p.faint', `👀 Manche ${r + 1} sur ${ROUNDS} · ${n} objets`), banner('Mémorisez !'), show(set), timerBar(4500));
        await ctx.wait(4500); if (!ctx.alive) return [];
        scene.replaceChildren(banner('🙈'), h('div', { style: { fontSize: '90px' } }, '🌫️')); await ctx.wait(900);
        const opts = shuffle([gone, ...pickN(set.filter((s) => s !== gone), 3)]);
        const good = opts.indexOf(gone), choices = opts.map(([e, t], i) => ({ t, s: e, c: TILES[i].c }));
        const got = await ask({ label: '👀 Lequel a disparu ?', choices, ms: 10000, draw: (info, bar, loc) => scene.replaceChildren(banner('Lequel a disparu ?'), show(shuffle(set.filter((s) => s !== gone))), bar, info, loc) });
        if (!ctx.alive) return [];
        const right = [...got].filter(([, v]) => v.k === good);
        right.forEach(([p, v]) => score.set(p, (score.get(p) || 0) + speedPts(v.t, 10000)));
        pause('Regarde l’écran'); right.length ? sfx.ok() : sfx.bad();
        scene.replaceChildren(h('div', { style: { fontSize: '110px' } }, gone[0]), banner(`${gone[1]} avait disparu`), h('p', right.length ? `✅ ${right.map(([p]) => p.emoji + ' ' + p.name).join(', ')}` : 'Personne n’a trouvé 😅'));
        await ctx.wait(2200); if (!ctx.alive) return [];
      }
      const rank = byScore(score);
      scene.replaceChildren(banner('👀 Disparu'), rows(rank, (p) => `${score.get(p) || 0} pts`)); await ctx.wait(2600);
      return rank;
    }
    /** Estimations au pavé numérique : le plus proche +3, puis +2, +1, pile juste +2. */
    async function estimateRounds({ title, items, unit = '', fmtV = String }) {
      const score = new Map();
      for (let r = 0; r < items.length; r++) {
        const it = items[r];
        const got = await askNumber({ label: it.label, ms: 20000, draw: (info, bar, loc) => scene.replaceChildren(h('p.faint', `${title} · ${r + 1} sur ${items.length}`), h('div', { style: { fontSize: '90px' } }, it.emoji), qText(it.q, 38), bar, info, loc) });
        if (!ctx.alive) return [];
        const ranked = [...got].sort((a, b) => Math.abs(a[1] - it.answer) - Math.abs(b[1] - it.answer));
        ranked.forEach(([p, v], i) => score.set(p, (score.get(p) || 0) + Math.max(0, 3 - i) + (v === it.answer ? 2 : 0)));
        pause('Regarde l’écran'); sfx.ok();
        scene.replaceChildren(h('div', { style: { fontSize: '70px' } }, it.emoji), qText(it.q, 26), banner(`Réponse : ${fmtV(it.answer)}${unit}`), ranked.length ? '' : h('p.muted', 'Personne n’a répondu 😅'), rows(ranked.map(([p]) => p), (p) => `${fmtV(got.get(p))}${unit} ${got.get(p) === it.answer ? '🎯' : ''}`));
        await ctx.wait(3800); if (!ctx.alive) return [];
      }
      const rank = byScore(score);
      scene.replaceChildren(banner(title), rows(rank, (p) => `${score.get(p) || 0} pts`)); await ctx.wait(2600);
      return rank;
    }
    // 💰 Le juste prix (arrondi au franc)
    async function priceGame() {
      const items = pickNew('fete:prix', ITEMS.filter((i) => i[2] >= 3 && i[2] <= 9999), 3).map(([emoji, name, price]) => ({ emoji, q: `${name} : combien de francs ?`, label: '💰 Prix en CHF ?', answer: Math.round(price) }));
      return estimateRounds({ title: '💰 Le juste prix', items, unit: ' CHF' });
    }
    // 📅 En quelle année ?
    async function yearGame() {
      const items = pickNew('fete:annee', EVENTS.filter((e) => e.y >= 1000), 3).map((e) => ({ emoji: e.e, q: e.t, label: '📅 En quelle année ?', answer: e.y }));
      return estimateRounds({ title: '📅 En quelle année ?', items });
    }
    // 🤫 Le nombre unique : le plus petit nombre choisi par une seule personne gagne
    async function uniqueGame() {
      const score = new Map(), ROUNDS = 4;
      for (let r = 0; r < ROUNDS; r++) {
        const got = await askNumber({ label: '🤫 Un nombre de 1 à 10', ms: 15000, draw: (info, bar, loc) => scene.replaceChildren(h('p.faint', `🤫 Manche ${r + 1} sur ${ROUNDS}`), banner('Choisissez un nombre de 1 à 10'), h('p.muted', { style: { textAlign: 'center', maxWidth: '560px' } }, 'Le plus PETIT nombre que personne d’autre n’a choisi gagne 3 points. Trop petit, tout le monde y pense…'), bar, info, loc) });
        if (!ctx.alive) return [];
        const v = new Map([...got].map(([p, n]) => [p, Math.min(10, Math.max(1, n))]));
        const counts = new Map(); v.forEach((n) => counts.set(n, (counts.get(n) || 0) + 1));
        const uniq = [...counts].filter(([, c]) => c === 1).map(([n]) => n).sort((a, b) => a - b);
        const winner = uniq.length ? [...v].find(([, n]) => n === uniq[0])[0] : null;
        if (winner) score.set(winner, (score.get(winner) || 0) + 3);
        pause('Regarde l’écran'); winner ? sfx.win() : sfx.bad();
        scene.replaceChildren(banner(winner ? `${winner.emoji} ${winner.name} gagne avec le ${uniq[0]} !` : 'Aucun nombre unique 😅'),
          h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center', maxWidth: '760px' } }, Array.from({ length: 10 }, (_, i) => i + 1).map((n) => h('div', { style: { minWidth: '62px', padding: '8px', borderRadius: '14px', textAlign: 'center', background: n === uniq[0] ? '#2fb36a' : (counts.get(n) || 0) > 1 ? 'rgba(255,61,90,.35)' : 'rgba(255,255,255,.06)' } }, h('b', { style: { fontSize: '24px' } }, n), h('div', { style: { fontSize: '18px', minHeight: '22px' } }, [...v].filter(([, m]) => m === n).map(([p]) => p.emoji).join(''))))));
        await ctx.wait(3600); if (!ctx.alive) return [];
      }
      const rank = byScore(score);
      scene.replaceChildren(banner('🤫 Le nombre unique'), rows(rank, (p) => `${score.get(p) || 0} pts`)); await ctx.wait(2600);
      return rank;
    }
    // 🗳️ Qui est le plus susceptible de… ? (on vote pour un joueur, voter comme la majorité rapporte)
    async function whoGame() {
      const score = new Map(), qs = pickNew('fete:qui', WHO, 4), list = [...players.values()];
      for (let r = 0; r < qs.length; r++) {
        const choices = list.map((p, i) => ({ k: i, t: p.name, s: p.emoji, c: p.color }));
        const got = await ask({ label: `Qui est le plus susceptible ${qs[r]} ?`, choices, ms: 15000, draw: (info, bar, loc) => scene.replaceChildren(h('p.faint', `🫵 Question ${r + 1} sur ${qs.length} · votez comme la majorité !`), qText(`Qui est le plus susceptible ${qs[r]} ?`, 40), h('div', { style: { display: 'flex', gap: '14px', flexWrap: 'wrap', justifyContent: 'center', fontSize: '40px' } }, list.map((p) => h('span', { title: p.name }, p.emoji))), bar, info, loc) });
        if (!ctx.alive) return [];
        const votes = list.map((_, i) => [...got.values()].filter((a) => a.k === i).length), top = Math.max(0, ...votes);
        const chosen = top ? votes.map((v, i) => (v === top ? i : -1)).filter((i) => i >= 0) : [];
        got.forEach((a, p) => { if (chosen.includes(a.k)) score.set(p, (score.get(p) || 0) + 1); });
        pause('Regarde l’écran'); sfx.win();
        scene.replaceChildren(qText(`Qui est le plus susceptible ${qs[r]} ?`, 28), banner(chosen.length ? `${chosen.map((i) => list[i].emoji + ' ' + list[i].name).join(' et ')} !` : 'Personne n’a voté'),
          rows(list.filter((_, i) => votes[i]).sort((a, b) => votes[list.indexOf(b)] - votes[list.indexOf(a)]), (p) => `${votes[list.indexOf(p)]} vote${votes[list.indexOf(p)] > 1 ? 's' : ''}`), h('p.faint', 'Ceux qui ont voté comme la majorité marquent 1 point.'));
        await ctx.wait(3800); if (!ctx.alive) return [];
      }
      const rank = byScore(score);
      scene.replaceChildren(banner('🫵 Qui est le plus…'), rows(rank, (p) => `${score.get(p) || 0} pts`)); await ctx.wait(2600);
      return rank;
    }
    // ⛏️ La mine d'or : continuer à creuser ou encaisser, gare à l'éboulement
    async function mineGame() {
      const bank = new Map([...players.values()].map((p) => [p, 0]));
      for (let ex = 0; ex < 3; ex++) {
        const bag = new Map([...players.values()].map((p) => [p, 0]));
        let inside = [...players.values()], round = 0;
        while (inside.length) {
          round++;
          const risk = Math.min(0.6, 0.08 + round * 0.07);
          if (round > 1) {
            const choices = [{ t: 'Creuser encore', s: '⛏️', c: '#e0a800' }, { t: 'Encaisser', s: '💰', c: '#2fb36a' }];
            const got = await ask({ label: `⛏️ Ton sac : continuer ?`, choices, ms: 9000, draw: (info, bar, loc) => scene.replaceChildren(h('p.faint', `⛏️ Expédition ${ex + 1} sur 3 · galerie ${round} · risque d’éboulement ${Math.round(risk * 100)} %`), banner('Creuser encore ou encaisser ?'), rows(inside, (p) => `${bag.get(p)} 🪙 dans le sac`), bar, info, loc) });
            if (!ctx.alive) return [];
            const leave = inside.filter((p) => got.get(p)?.k === 1);
            leave.forEach((p) => { bank.set(p, bank.get(p) + bag.get(p)); bag.set(p, 0); });
            inside = inside.filter((p) => !leave.includes(p));
            if (leave.length) { sfx.ok(); scene.replaceChildren(banner(`💰 ${leave.map((p) => p.emoji).join(' ')} rentre${leave.length > 1 ? 'nt' : ''} avec le butin`)); await ctx.wait(1400); }
            if (!inside.length) break;
          }
          pause('⛏️ On creuse… regarde l’écran');
          scene.replaceChildren(h('p.faint', `⛏️ Expédition ${ex + 1} sur 3 · galerie ${round}`), h('div.anim-pop', { style: { fontSize: '110px' } }, '⛏️'), banner('On creuse…'));
          await ctx.wait(1300); if (!ctx.alive) return [];
          if (round > 1 && Math.random() < risk) {
            sfx.boom?.(); vibrate(200);
            scene.replaceChildren(h('div', { style: { fontSize: '110px' } }, '🪨'), banner('ÉBOULEMENT !'), h('p', `${inside.map((p) => p.emoji + ' ' + p.name).join(', ')} perd${inside.length > 1 ? 'ent' : ''} tout son butin`));
            inside.forEach((p) => bag.set(p, 0)); inside = [];
            await ctx.wait(2600); break;
          }
          const gold = rnd(2, 9);
          inside.forEach((p) => bag.set(p, bag.get(p) + gold)); sfx.win();
          scene.replaceChildren(h('div', { style: { fontSize: '90px' } }, '🪙'.repeat(Math.min(5, Math.ceil(gold / 2)))), banner(`+${gold} pépites pour chacun !`), rows(inside, (p) => `${bag.get(p)} 🪙`));
          await ctx.wait(1800); if (!ctx.alive) return [];
          if (round >= 8) { inside.forEach((p) => { bank.set(p, bank.get(p) + bag.get(p)); }); inside = []; }
        }
      }
      const rank = byScore(bank);
      scene.replaceChildren(banner('⛏️ Fortune finale'), rows(rank, (p) => `${bank.get(p)} 🪙`)); await ctx.wait(3000);
      return rank;
    }
    lobby();
  },
};

/** Écran manette (ouvert via le QR code). */
export function controller(root, params) {
  const room = (params.get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  const id = 'c-' + Math.random().toString(36).slice(2, 8);
  let me = null, name = '', joined = false, waitTimer = null, status = 'signal';
  const net = padNet(room, (st) => { status = st; showStatus(); if (st === 'online' && joined && me) net.send({ type: 'join', id, name }); });
  document.title = 'Manette · Minigames';
  const wrap = h('div', { style: { position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '20px', padding: '20px', textAlign: 'center' } });
  const statusEl = h('p.faint', { style: { position: 'fixed', left: 0, right: 0, bottom: '12px', margin: 0, fontSize: '13px', textAlign: 'center', pointerEvents: 'none' } });
  const gameRoot = h('div', { style: { position: 'fixed', inset: 0, zIndex: 10, display: 'none' } });
  clear(root).append(wrap, statusEl, gameRoot);
  const STATUS_TXT = { signal: '⏳ Recherche du salon en ligne…', connecting: '⏳ Liaison directe avec l’écran…', blocked: '🟠 Le réseau bloque la liaison directe, nouvel essai…', online: '🟢 Connecté à l’écran', lost: '🟠 Connexion perdue, reconnexion…', noroom: `🔴 Aucun écran trouvé pour le salon ${room || '????'}`, offline: '🔴 Pas d’Internet, nouvel essai…' };
  function showStatus() { statusEl.textContent = STATUS_TXT[status] || ''; }
  showStatus();

  const join = () => {
    const input = h('input.input', { placeholder: 'Ton prénom', maxLength: 14, value: name, style: { textAlign: 'center', fontSize: '20px', width: 'min(100%,340px)' } });
    const go = () => {
      name = input.value.trim(); joined = true;
      net.send({ type: 'join', id, name });
      waiting();
    };
    input.onkeydown = (e) => { if (e.key === 'Enter') go(); };
    wrap.replaceChildren(h('div.logo', h('span.logo-mark', { html: icon('logo') }), 'Minigames'), h('h2', `Salon ${room || '????'}`), input,
      h('button.btn.btn-primary.btn-lg.btn-block', { style: { maxWidth: '340px' }, onclick: go }, 'Rejoindre'));
  };
  const waiting = () => {
    wrap.replaceChildren(h('div.spinner', { style: { fontSize: '48px' } }, '📡'), h('p.muted', 'Connexion à l’écran…'));
    clearTimeout(waitTimer);
    waitTimer = setTimeout(() => { if (!me) stuck(); }, 15000);
  };
  const stuck = () => {
    wrap.replaceChildren(h('div', { style: { fontSize: '60px' } }, '😕'), h('div.big-msg', 'L’écran ne répond pas'),
      h('p.muted', { style: { maxWidth: '360px' } }, status === 'noroom'
        ? `Aucun écran n’a ouvert le salon ${room}. Vérifie que le Mode Fête est bien ouvert sur le grand écran, puis rescanne son QR code (le code change si la page a été rechargée).`
        : status === 'blocked' || status === 'connecting'
          ? 'Le salon est trouvé, mais le réseau (box Wi-Fi ou pare-feu) empêche ce téléphone de se relier directement à l’écran. Essaie avec ce téléphone en 4G/5G (Wi-Fi coupé), puis réessaie.'
          : 'Vérifie que ce téléphone et le grand écran ont Internet, puis réessaie.'),
      h('button.btn.btn-primary.btn-lg', { onclick: () => { net.retry(); net.send({ type: 'join', id, name }); waiting(); } }, 'Réessayer'));
  };
  const pad = (msg) => {
    const b = h('button', { style: { width: 'min(80vw,60vh)', aspectRatio: '1', borderRadius: '50%', border: 0, background: `radial-gradient(circle at 35% 30%, #fff8, ${me.color})`, boxShadow: `0 20px 60px ${me.color}88`, fontSize: '90px', touchAction: 'manipulation' },
      onpointerdown: (e) => { e.preventDefault(); net.send({ type: 'tap', id }); vibrate(8); b.animate([{ transform: 'scale(.94)' }, { transform: 'scale(1)' }], { duration: 120 }); } }, me.emoji);
    wrap.replaceChildren(h('div.big-msg', msg), b, h('p.muted', 'Regarde le grand écran et tape ici.'));
  };
  // Boutons de réponse (quiz, vote, couleurs…). count > 1 : une suite de touches (mémoire).
  const choose = (m) => {
    const need = Math.max(1, m.count || 1); let n = 0;
    const prog = h('p.muted', need > 1 ? `0 / ${need}` : 'Réponds vite !');
    const two = (m.choices || []).length <= 2;
    const grid = h('div', { style: { display: 'grid', gridTemplateColumns: two ? '1fr' : '1fr 1fr', gap: '12px', width: 'min(94vw,520px)', flex: '0 1 auto' } }, (m.choices || []).map((c) => h('button', {
      style: { minHeight: two ? '22vh' : (m.choices.length > 4 ? '10vh' : '18vh'), borderRadius: '24px', border: 0, background: c.c || '#555', color: '#fff', fontSize: String(c.t).length > 14 ? '18px' : '24px', fontWeight: 800, padding: '10px', touchAction: 'manipulation', boxShadow: '0 8px 24px rgba(0,0,0,.3)' },
      onpointerdown: (e) => {
        e.preventDefault(); if (n >= need) return;
        n++; net.send({ type: 'pick', id, k: c.k }); vibrate(10);
        e.currentTarget.animate([{ transform: 'scale(.92)' }, { transform: 'scale(1)' }], { duration: 140 });
        if (need > 1) prog.textContent = `${n} / ${need}  ${'●'.repeat(n)}`;
        if (n >= need) wrap.replaceChildren(h('div', { style: { fontSize: '70px' } }, need > 1 ? '🧩' : (c.s && c.s.length <= 2 ? c.s : '✔️')), h('div.big-msg', 'Réponse envoyée !'), need > 1 ? '' : h('p', { style: { fontWeight: 700 } }, c.t), h('p.muted', 'Regarde le grand écran.'));
      },
    }, c.s && c.s !== c.t ? h('div', { style: { fontSize: '28px' } }, c.s) : '', c.t)));
    wrap.replaceChildren(h('div.big-msg', { style: { fontSize: '22px' } }, m.label || 'Choisis !'), grid, prog);
  };
  // Pavé numérique (estimations)
  const numberPad = (m) => {
    let v = '';
    const shown = h('div.mono', { style: { fontSize: '54px', fontWeight: 900, minHeight: '64px' } }, '?');
    const key = (t, f, extra = {}) => h('button.btn', { style: { minHeight: '64px', fontSize: '26px', fontWeight: 800, ...extra }, onpointerdown: (e) => { e.preventDefault(); f(); vibrate(6); shown.textContent = v || '?'; } }, t);
    const send = () => { if (!v) return; net.send({ type: 'num', id, v: Number(v) }); wrap.replaceChildren(h('div', { style: { fontSize: '70px' } }, '🔢'), h('div.big-msg', `Envoyé : ${v}`), h('p.muted', 'Regarde le grand écran.')); };
    wrap.replaceChildren(h('div.big-msg', { style: { fontSize: '22px' } }, m.label || 'Ton nombre ?'), shown,
      h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '8px', width: 'min(90vw,340px)' } },
        [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => key(String(d), () => { if (v.length < 4) v = (v === '0' ? '' : v) + d; })),
        key('⌫', () => { v = v.slice(0, -1); }), key('0', () => { if (v && v.length < 4) v += '0'; }), key('OK', send, { background: 'linear-gradient(135deg,#7c5cff,#00d1b2)', color: '#fff' })));
  };
  // Jeu solo du catalogue, lancé sur ce téléphone (même graine pour tous)
  let game = null;
  const stopGame = () => { if (!game) return; game.unmount?.(); game = null; clear(gameRoot); gameRoot.style.display = 'none'; document.title = 'Manette · Minigames'; };
  const playSolo = async (m) => {
    if (game?.round === m.round) { if (game.sent) net.send(game.sent); return; }
    stopGame();
    const g = game = { round: m.round, sent: null };
    const [{ mountGame }, { byId }] = await Promise.all([import('../shell.js'), import('./index.js')]);
    if (game !== g) return;
    const meta = byId(m.game);
    if (!meta) { wrap.replaceChildren(h('div.big-msg', 'Ce jeu n’existe pas sur ce téléphone'), h('p.muted', 'Recharge la page puis rescanne le QR code.')); return; }
    gameRoot.style.display = '';
    const sendScore = (msg) => { if (g.sent) return; g.sent = { type: 'score', id, round: m.round, ...msg }; net.send(g.sent); };
    g.unmount = mountGame(gameRoot, meta, {
      seed: m.seed, deal: m.deal, mode: m.mode,
      onEnd: (res, lower) => sendScore({ score: res.score ?? null, display: String(res.display ?? res.score ?? '—'), lower }),
      onQuit: () => { sendScore({ quit: true }); stopGame(); wrap.replaceChildren(h('div', { style: { fontSize: '70px' } }, '🏳️'), h('div.big-msg', 'Tu as abandonné'), h('p.muted', 'Regarde le grand écran, la suite arrive.')); },
    });
  };
  net.on((m) => {
    if (m.type === 'welcome' && m.id === id) {
      const first = !me; me = m; clearTimeout(waitTimer);
      if (first) { wrap.replaceChildren(h('div', { style: { fontSize: '90px' } }, m.emoji), h('div.big-msg', 'C’est bon !'), h('p.muted', 'Regarde le grand écran, la partie va commencer.')); vibrate(30); }
    }
    if (!me) return;
    if (m.type === 'state' && m.phase === 'solo') { playSolo(m); return; }
    if (m.type === 'state') stopGame();
    if (m.type === 'state' && m.phase === 'play') pad((m.per && m.per[id]) || m.label || 'GO !');
    if (m.type === 'state' && m.phase === 'choose') choose(m);
    if (m.type === 'state' && m.phase === 'number') numberPad(m);
    if (m.type === 'state' && m.phase === 'countdown') wrap.replaceChildren(h('div.countdown', '3…'));
    if (m.type === 'state' && m.phase === 'pause') wrap.replaceChildren(h('div', { style: { fontSize: '70px' } }, me.emoji), h('div.big-msg', m.text || 'Regarde l’écran'), h('p.muted', 'Garde ce téléphone en main.'));
    if (m.type === 'result') wrap.replaceChildren(h('div', { style: { fontSize: '90px' } }, m.winner === id ? '🏆' : '😅'), h('div.big-msg', m.winner === id ? 'Tu as gagné !' : `${m.name} a gagné`), h('p.muted', 'La suite se passe sur le grand écran.'));
  });
  net.send({ type: 'hello', id });
  join();
  return () => { clearTimeout(waitTimer); stopGame(); if (me) net.send({ type: 'leave', id }); net.close(); };
}
