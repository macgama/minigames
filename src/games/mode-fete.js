/**
 * Mode Fête : un écran hôte + des téléphones manettes.
 * Liaison : WebRTC entre appareils (PeerJS) + relais + BroadcastChannel entre onglets, voir core/party-net.js.
 *
 * Messages écran → manettes :
 *   state {phase:'play', label, per?, out?}      gros bouton TAPE (per : texte propre à certains joueurs ; out : comme pour choose)
 *   state {phase:'choose', q, label, choices, count?, out?} boutons de réponse (count : nombre de touches avant verrouillage ; out : texte des joueurs qui ne répondent pas)
 *   state {phase:'number', q, label, unit?}       pavé numérique (unit : unité affichée en grand, voir UNITES)
 *   state {phase:'jeu', game, r, seed, deal, mode, ms} jeu du catalogue joué sur le téléphone ; r : manche ; ms : temps qui reste
 *   state {phase:'mini', game, r, …}              mini-jeu sur le téléphone (fete-manette.js) ; r : manche
 *   state {phase:'pause'|'countdown', text, per?} (per : texte propre à certains joueurs)
 *   state {phase:'ready', boss, name, icon, how}   règles ; le joueur 1 (boss) lance l'épreuve
 *   state {phase:'result', rows, tie, boss}        place et points de chacun ; {phase:'end', …} fin de soirée
 *   state {phase:'lobby'}                          retour au salon
 *   (cue, dans padState : consigne du grand écran seulement, jamais envoyée ; voir fete-regard.js)
 *   part {to:'pads', key…}                         image souvenir par morceaux (core/blobs.js)
 * q : numéro de la question, renvoyé avec la réponse ; une réponse arrivée trop tard ne compte pas pour la question suivante.
 * to : état destiné à un seul téléphone (celui qui vient de se reconnecter) ; les autres l'ignorent.
 *   note {to, text, buzz}                         change le texte d'un seul téléphone, sans toucher à ses boutons
 * Messages manettes → écran : live {id, r, v…} (avancement d'un mini-jeu ou score en cours d'un jeu : v, t), score {id, round, score, display} (jeu terminé), join, leave, hello, tap {id}, pick {id,q,k,i} (i : rang dans la suite), num {id,q,v}, go {id}, help {id,on}, part (photo), need, perso {id, e}.
 *
 * Rythme « Tranquille » (session.pace) : plus de temps partout, et la vitesse ne rapporte plus de points.
 * Coup de pouce (p.help) : avantage choisi par un joueur dans les épreuves de vitesse, visible de tous dans le salon.
 *
 * Présence : chaque manette envoie alive {id}, l'écran envoie beat {ids} (places occupées). Une manette absente garde sa place (p.gone) ;
 * elle la reprend avec join {id, dev, auto}. hello {id, known} demande les places à reprendre, seats {to, list} y répond.
 * dev désigne le téléphone : une place n'en a qu'un, le dernier qui la demande ; l'ancien reçoit freed {id, dev}.
 * Doublons : join porte aussi tel (ce navigateur). Même prénom ou même téléphone qu'un joueur déjà là : twin {to, sure, list} ; la manette
 * reprend cette place (sure) ou demande « C'est toi ? » ; join {other} : c'est bien quelqu'un d'autre.
 * Retrait : kicked {id} au joueur retiré ; people {id} / remove {id, who} : le joueur 1 voit la liste et retire quelqu'un depuis son téléphone.
 * beat {away: 1} : l'organisateur a quitté le Mode Fête (son salon reste ouvert) ; les manettes le disent, puis reprennent s'il revient.
 * roll : l'écran reprend une partie et demande à chaque manette de se présenter.
 * qr {id} : le joueur 1 affiche ou cache le QR code sur le grand écran.
 *
 * Bonus (fete-bonus.js) : écran → manette hand {to, hand, …} et fx {fx} (farces) ; manette → écran bonus {id, b, to}.
 *
 * Personnages (data/personnages.js) : perso {id, e} demande un changement, l'écran répond welcome ; join {face} propose le préféré du téléphone.
 * faces {used: [[id, emoji]], pics: [id]} : personnages pris et joueurs avec photo ; part mini-… : vignettes des photos pour les téléphones.
 * Emojis pour rigoler (fete-reactions.js) : manette → écran emo {id, e}.
 *
 * Avant la partie : d'abord l'écran des réglages (settingsPage), puis, une fois validés (session.ready), celui du QR code et des joueurs (joinPage).
 * Partie à distance (session.far) : core/mirror.js recopie l'écran chez les autres foyers, fete-distance.js l'affiche. Un écran distant envoie view {v, ask?, bye?}.
 *
 * Photos des joueurs : gardées en mémoire seulement. L'écran les oublie à la fin de la partie ; à la revanche, chaque téléphone renvoie la sienne.
 * Chaque épreuve renvoie fin(valeur, détail, note) : valeurs égales = même place, valeur null = aucun point.
 */
import qrcode from 'qrcode-generator';
import { pushStep } from '../core/leave.js';
import { h, clear } from '../core/dom.js';
import { sfx, vibrate } from '../core/sfx.js';
import { PCOLORS } from '../core/players.js';
import { PERSOS } from '../data/personnages.js';
import { confetti, toast } from '../core/fx.js';
import { icon } from '../icons.js';
import { ONE, kbd } from '../core/keys.js';
import { hostNet, padNet, newRoomCode } from '../core/party-net.js';
import { screenCaster } from '../core/mirror.js';
import { TROP_JUSTE, EN_APPEL, TAILLE_FIXE } from '../data/fete-distance.js';
import { share } from '../core/share.js';
import { framed, tellFrame } from '../core/frame.js';
import '../styles/fete-distance.css';
import { pickFresh, nextDeal, rotated, rotate } from '../core/fresh.js';
import { QS } from './quiz-duel.js';
import { FACTS } from './vrai-ou-fake.js';
import { Q as POLLS } from './majorite.js';
import { GAMES, byId } from './index.js';
import { recordGame } from '../core/progress.js';
import { FILMS, EXPRESSIONS } from './emoji-rebus.js';
import { ITEMS } from './prix-juste.js';
import { EVENTS } from './frise-chrono.js';
import { CAPITALS, COMPARE, ODD_PAIRS, ZOOM, WHO } from './fete-data.js';
import { NOT_FAMILY, FRIENDS_BOOST, QUIZ_LIKE, WHO_FRIENDS, POLLS_FRIENDS } from '../data/fete-ambiance.js';
import { FAMILIES, MEMES, TROP_VITE, ECART, DUREE } from '../data/fete-catalogue.js';
import { bonusOf, START_HAND, MAX_HAND, usable, drawBonus, defend, applyBonus } from './fete-bonus.js';
import { INKS, ROUGE, BLEU, VERT, JAUNE, SUR_JAUNE } from '../data/encres.js';
import { AIRS, FAMILLES, INSTRUMENTS } from '../data/airs.js';
import { BRUITS, pickDecoys, mixNoises } from '../data/bruits.js';
import { MESURES, UNITES, withUnit } from '../data/mesures.js';
import { tuneSound, noiseSound, playSound, stopSound } from '../core/synth.js';
import { savedParty, saveParty, stopParty } from '../core/party-save.js';
import { tabSeat, knownSeats, saveSeat, dropSeat, phoneId } from '../core/seat.js';
import { blobSender, blobReceiver, isImageData } from '../core/blobs.js';
import { t as tr } from '../core/i18n.js';
import { canParty, claimFreeParty, freePartyNext, FREE_PARTY_GAMES, OFFERS } from '../core/premium.js';
import { openAccount, onAccountChange, account } from '../core/compte.js';
import { TEAMS, unitPlate, avatar, mix, faceOf, faces, persoGrid, thumb, chip, chips, names, withPlaces, endScene, newsOf, awards, podium, placeTxt, finalRanking, souvenir, shrink, souvenirCard, ptsTxt, say, bonusScene } from './fete-ui.js';
import { EPREUVES_ACTION, epreuves } from './fete-epreuves.js';
import { EPREUVES_JEUX, jeux } from './fete-jeux.js';
import { EPREUVES_PLATEAU, plateau } from './fete-plateau.js';
import { directScene, limitOf } from './fete-direct.js';
import { moodOf } from './fete-decors-jeux.js';
import { miniPad, motionBox, micBox } from './fete-manette.js';
import { askMic, closeMic } from '../core/mic.js';
import { EPREUVES_CAPTEURS, capteurs } from './fete-capteurs.js';
import { reactionLayer, reactionBar } from './fete-reactions.js';
import { mineScene, beamMeter, BEAMS } from './fete-mine.js';
import { drawnRules } from './fete-regles.js';
import { withExample } from './fete-exemples.js';
import { essaiCard } from './essais.js';
import { cueOf, REPONDS } from './fete-regard.js';
import '../styles/fete-regard.css';
import { music, drumRoll, say as speak, hush, hasVoice, onVoices, openSound, sound } from './fete-son.js';
import { standingsScene, finalScene } from './fete-parcours.js';
import { padClock, tapAge, LATE } from '../core/tap-clock.js';
import { pupitre, gazette, balance, chevalet, planche, depouillement, elus, revelation, etiquette } from './fete-decors-quiz.js';
import { raceScene, balloonScene, bombScene, nervesScene, watchScene, boardScene, drumScene, gaugeScene, lightsScene, robotScene, meadow, cardTable, guessField, shelf, lotto, showcase, player } from './fete-decors.js';

const GOAL = 60;
/** Joueurs au maximum. Le relais (FeteRoom, dépôt mmosports) doit accepter au moins autant de manettes, plus l'écran. */
export const MAX_PLAYERS = 16;
/** À partir de là, les listes passent sur deux colonnes et les 5 premiers marquent au lieu de 3. */
const CROWD = 9;
const COLORS = [...PCOLORS, '#999999', '#3377dd', '#a67c52', '#c9b3ff', '#e0368c', '#99993a', '#b8f5ea', '#ffc9a3'];
/** Couleur assombrie : un texte blanc reste lisible dessus. */
const darker = (hex) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.66).toString(16).padStart(2, '0')).join('');
const DURATIONS = [10, 20, 40]; // minutes
const ALL = 999; // bouton « Tous »
const DRAWS = [25, 30, 40, 50, 75, 100]; // nombre de jeux tirés au hasard, en un clic
const LAST_MS = 3 * 60_000; // il reste moins que ça : l'épreuve suivante est la manche finale
// Couleurs + formes des réponses (lisibles même pour les daltoniens)
const TILES = [{ c: ROUGE, s: '▲' }, { c: BLEU, s: '◆' }, { c: JAUNE, f: SUR_JAUNE, s: '●' }, { c: VERT, s: '■' }];
// Mémoire flash : chaque couleur a aussi sa forme
const MEMO = TILES.map((x, k) => ({ ...x, k, t: x.s, f: x.f || '#fff' }));
const COUNT_EMOJI = ['🍓', '⭐', '🐟', '🎈', '🍩', '🐞', '⚽', '🌵', '🍋', '🍪', '🐸', '🦋', '🌻', '🍄', '🎁', '🚀', '🐧', '🍒', '👑', '🐝', '🍕', '🦆', '🍇', '🧦', '🔑', '🎲', '🐢', '🥕', '🍀', '🚗', '🐙', '🧁', '🦀', '⛄', '🍉', '💎', '🐌', '🥨', '🎃', '🦊'];

const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pickN = (arr, n) => shuffle(arr).slice(0, n);
/** Les n premiers instruments de familles différentes. */
const distinctFam = (list, n) => list.filter((x, i) => list.findIndex((y) => y[2] === x[2]) === i).slice(0, n);
const COMPOSITEURS = [...new Set(AIRS.filter((a) => a[2] === 'classique' && !/^Chant/.test(a[1])).map((a) => a[1]))];
// Tirage sans redite d'une soirée à l'autre (même mémoire que les jeux solo pour les clés partagées)
const pickNew = (key, arr, n) => pickFresh(null, { shuffle }, key, arr, n);
// Jeux joués en même temps sur chaque téléphone : on prend leur premier mode à un seul joueur.
const MULTI = /joueur|duo|duel|soirée|archers|coopération|même écran/i;
const soloMode = (g) => (g.modes || []).find((m) => m.id !== 'online' && !MULTI.test(m.label))?.id ?? g.modes?.[0]?.id;
const durMs = (g) => { const m = /(\d+)\s*(s|min)/.exec(g.duration || ''); return m ? +m[1] * (m[2] === 'min' ? 60000 : 1000) : 120000; };
/** Prénom comparé sans accents, majuscules ni espaces. */
const nameKey = (s) => String(s || '').normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

// Le salon survit aux revanches : les manettes restent connectées.
let session = null;
/** Ferme le salon sur cette page sans l'arrêter : la page « tout sur ce téléphone » le rouvre dans son cadre. */
export function releaseHost() { const s = session; if (!s) return; session = null; clearInterval(s.beat); s.caster?.close(); s.net?.close(); }
const STATUS = {
  connecting: ['⏳', 'Ouverture du salon en ligne…'],
  online: ['🟢', 'Salon en ligne : les téléphones peuvent scanner le QR code (Wi-Fi ou 4G/5G).'],
  offline: ['🔴', 'Salon en ligne injoignable (pas d’Internet ?). Seules les manettes de ce navigateur et les joueurs sur cet écran fonctionnent.'],
};

/** Liste des épreuves (aussi utilisée par la page du jeu). */
export const EPREUVES = [
  { id: 'race', icon: '🚀', name: 'Course de fusées', how: `Tapez comme des fous. Premier à ${GOAL} !` },
  { id: 'reflex', icon: '⚡', name: 'Réflexe', how: 'Tapez dès que l’écran devient VERT. Trop tôt = grillé ! Le premier à gagner 3 manches l’emporte.' },
  { id: 'count', icon: '🐑', name: 'Compte les moutons', how: '3 manches : tapez une fois pour chaque 🐑, jamais pour les autres animaux. Troupeaux, demi-tours et brouillard compliquent tout !' },
  { id: 'quiz', icon: '🧠', name: 'Quiz express', how: '5 questions. Répondez sur votre téléphone : juste ET rapide = plus de points.' },
  { id: 'fake', icon: '🕵️', name: 'Vrai ou Fake', how: '6 affirmations étonnantes. Vrai ou faux ? Plus vous êtes rapide, plus ça rapporte.' },
  { id: 'stroop', icon: '🎨', name: 'Couleur piège', how: 'Touchez la COULEUR de l’encre, pas le mot écrit. 8 manches éclair.' },
  { id: 'calc', icon: '➕', name: 'Calcul mental', how: '6 calculs. Le premier qui trouve la bonne réponse rafle le plus de points.' },
  { id: 'poll', icon: '🗳️', name: 'Majorité', how: 'Pas de bonne réponse : votez comme la majorité pour marquer ! 4 questions.' },
  { id: 'guess', icon: '🔢', name: 'Combien ?', how: 'Des objets s’affichent quelques secondes. Tapez votre estimation, le plus proche gagne. 3 manches.' },
  { id: 'memo', icon: '🧩', name: 'Mémoire flash', how: 'Mémorisez la suite de couleurs puis refaites-la sur votre téléphone. 3 manches, de plus en plus longues.' },
  { id: 'bomb', icon: '💣', name: 'Patate chaude', how: 'Si tu as la bombe, TAPE pour la passer à quelqu’un d’autre ! Le dernier survivant gagne.', min: 2 },
  { id: 'chrono', icon: '⏱️', name: '10 secondes pile', how: 'Le chrono démarre puis disparaît. Tapez une seule fois quand vous pensez être à 10,00 s.' },
  { id: 'balloon', icon: '🎈', name: 'Ballon gourmand', how: 'Chaque tap gonfle ton ballon, plus il est gros plus il rapporte. S’il éclate : 0 point ! La limite secrète est la même pour tous et le ballon tremble quand elle approche. Si tu arrêtes de taper un instant, il est noué. 3 manches.' },
  { id: 'gauge', icon: '🎯', name: 'Stop la jauge', how: 'Un curseur va et vient : tapez quand il est dans la zone verte, de plus en plus petite. 5 manches.' },
  { id: 'simon', icon: '🙅', name: 'Ne tape PAS !', how: 'TAPE ! = tapez vite. NE TAPE PAS ! = surtout pas. Une erreur et vous êtes éliminé.' },
  { id: 'rhythm', icon: '🥁', name: 'Dans le rythme', how: 'Tapez sur votre téléphone à chaque coup de tambour, dès le premier. Le son se coupe ? Continuez au même rythme ! Le plus régulier gagne.' },
  { id: 'blind', icon: '🔢', name: 'Compteur aveugle', how: '3 manches : tapez exactement le nombre de fois demandé avant la fin du temps, sans compteur. Le plus petit écart total gagne.' },
  { id: 'nerves', icon: '😬', name: 'Nerfs d’acier', how: 'La bombe explose à un moment secret. Tapez le plus tard possible… mais avant l’explosion !' },
  { id: 'higher', icon: '🃏', name: 'Plus ou moins', how: 'La carte suivante sera-t-elle plus haute ou plus basse ? Une erreur et vous êtes éliminé.' },
  { id: 'capital', icon: '🏙️', name: 'Capitales', how: '6 pays : trouvez leur capitale. Juste et rapide = plus de points.' },
  { id: 'film', icon: '🎬', name: 'Film en emojis', how: 'Devinez le film ou l’expression cachés derrière les emojis.' },
  { id: 'compare', icon: '⚖️', name: 'Lequel est le plus… ?', how: 'Le plus lourd, le plus haut, le plus peuplé… entre deux choses. 6 duels.' },
  { id: 'odd', icon: '🔍', name: 'L’intrus', how: 'Un emoji n’est pas comme les autres. Dans quel coin de l’écran se cache-t-il ?' },
  { id: 'zoom', icon: '🔎', name: 'Zoom mystère', how: 'Une image cachée se dévoile petit à petit : zoom, flou, ombre, tuiles… Répondez le plus tôt possible.' },
  { id: 'airs', icon: '🎵', name: 'Blind test', how: 'Montez le son ! Un air connu se joue sur le grand écran : trouvez son titre le plus vite possible. 5 airs.', sound: true },
  { id: 'bruit', icon: '👂', name: 'Quel est ce bruit ?', how: 'Montez le son ! Animal, machine, objet… Écoutez bien et trouvez d’où vient le bruit. 6 bruits.', sound: true },
  { id: 'missing', icon: '👀', name: 'Qu’est-ce qui a disparu ?', how: 'Mémorisez les objets : l’un d’eux va disparaître. Lequel ?' },
  { id: 'price', icon: '💰', name: 'Le juste prix', how: 'Un prix en euros à deviner, avec celui d’un autre objet comme repère. À 15 % près, c’est gagné. 3 manches.' },
  { id: 'measure', icon: '📏', name: 'À vue de nez', how: 'Devinez une mesure : la taille d’une girafe, le poids d’un piano… L’unité (mètres, kilos, jours…) s’affiche en grand, tapez juste le nombre. Le plus proche gagne. 3 manches.' },
  { id: 'year', icon: '📅', name: 'En quelle année ?', how: 'Un événement historique : tapez l’année. Le plus proche gagne. 3 manches.' },
  { id: 'unique', icon: '🤫', name: 'Le nombre unique', how: 'Choisissez un nombre de 1 à 10. Le plus petit nombre choisi par une seule personne gagne !' },
  { id: 'who', icon: '🫵', name: 'Qui est le plus susceptible… ?', how: 'Votez pour un joueur. Ceux qui votent comme la majorité marquent.', min: 3 },
  { id: 'mine', icon: '⛏️', name: 'La mine d’or', how: 'Creusez pour remplir votre sac d’or. 3 poutres tiennent le plafond : quand la dernière casse, ceux qui sont encore dedans perdent leur sac. Rentrez à temps ! 3 manches.' },
  ...EPREUVES_ACTION, ...EPREUVES_CAPTEURS, ...EPREUVES_JEUX, ...EPREUVES_PLATEAU,
];
// Le reste du catalogue : chacun joue la même partie sur son téléphone, la course des scores est en direct sur le grand écran (fete-direct.js).
EPREUVES.push(...GAMES.filter((g) => g.id !== 'mode-fete' && !MEMES[g.id] && !EPREUVES.some((E) => E.id === g.id)).map((g) => ({ id: g.id, icon: g.emoji, name: g.title, how: g.tagline, jeu: g, phone: true })));
const PAR_ID = new Map(EPREUVES.map((E) => [E.id, E]));
/** Épreuve par son identifiant ; les parties gardées avant la liste unique peuvent contenir « solo:<jeu> ». */
const epreuve = (id) => { const x = id.replace(/^solo:/, ''); return PAR_ID.get(MEMES[x] || x); };
/** Identifiants connus, sans doublon : le contenu d'une partie gardée peut dater d'une version précédente. */
const knownIds = (ids) => [...new Set((ids || []).map((id) => epreuve(id)?.id).filter(Boolean))];

export default {
  start(ctx) {
    // Partie ou salon retrouvés après un rechargement de la page (party-save.js)
    const saved = ctx.resume || (session ? null : savedParty());
    if (saved && session?.room !== saved.room) { session?.net?.close(); session = null; }
    const keep = !session && !!saved;
    session ||= { room: saved?.room || newRoomCode(), players: new Map(), net: null, status: 'connecting', picked: [], flow: null, mins: 20, mood: 'family', pace: 'normal', bonus: true, vote: true, teams: false, far: false, call: true, ready: false };
    if (!saved && !session.players.size) session.ready = false; // salon vide : on repart des réglages
    if (saved) {
      Object.assign(session, saved.set); session.players.clear();
      session.picked = knownIds(session.picked);
      if (saved.game) { const G = saved.game; G.order = knownIds(G.order); G.done = (G.done || []).map((id) => epreuve(id)?.id || id); G.pool = G.pool && knownIds(G.pool); G.next = G.next ? epreuve(G.next)?.id || null : null; }
      // dev vide : la première manette qui se manifeste reprend la place ; la photo est redemandée au téléphone
      saved.players.forEach(({ pic, ...p }) => session.players.set(p.id, { ...p, photo: null, wantPhoto: pic, dev: null, gone: false, freed: false, seen: p.local ? 0 : Date.now() }));
    }
    const openRoom = () => {
      session.net = hostNet(session.room, (st) => {
        if (st === 'taken') { session.net.close(); session.room = newRoomCode(); openRoom(); listen(); lobby(); return; }
        session.status = st; session.onStatus?.();
      }, keep && session.room === saved.room);
      session.caster ||= screenCaster((c) => session?.net?.sendView(c), () => session?.onViewers?.());
      const net0 = session.net; net0.on((m) => { if (m.type === 'view') session?.caster?.onMessage(m); });
      // l'image souvenir peut être redemandée même après la fin de la partie
      clearInterval(session.beat);
      session.pulse = () => { if (session?.net) session.net.send({ type: 'beat', away: session.away ? 1 : 0, ids: [...[...session.players.values()].filter((p) => !p.gone).map((p) => p.id), ...(session.late?.keys() || [])] }); };
      session.beat = setInterval(session.pulse, 4000);
      session.net.on((m) => { if (m.type === 'need' && m.to === 'host') session.sender?.onNeed(m); });
    };
    const net = { send: (m) => session.net?.send(m) };
    session.sender ||= blobSender((m) => session.net?.send(m), { to: 'pads' });
    const photos = blobReceiver((m, data) => {
      const p = players.get(m.from);
      if (p && !p.local && data.length < 60000 && isImageData(data)) { p.photo = data; p.wantPhoto = false; sfx.pop(); lobby(); shareFace(p); }
    }, (need, m) => net.send({ type: 'need', to: m.from, ...need }));
    // Dernier écran envoyé aux manettes : renvoyé à un téléphone qui se reconnecte en pleine partie.
    let lastPad = null, qNow = 0, settled = null; // qNow : question en cours ; settled(p) : ce joueur y a déjà répondu
    const padState = ({ cue, ...m }) => { lastPad = { type: 'state', ...m }; net.send(lastPad); showCue(cue === undefined ? cueOf(m) : cue); };
    const roomUrl = () => `${location.href.split('#')[0]}#/manette?room=${session.room}`;
    let unsub = null;
    const listen = () => { unsub?.(); unsub = session.net.on(onMessage); };
    const players = session.players; // id -> {name,color,emoji,pos,local}
    let phase = 'lobby';
    const scene = h('div.center-stage.fete'); ctx.stage.append(scene);
    // Consigne « Regarde ton téléphone » (fete-regard.js) : toujours en haut de la scène, quoi que l'épreuve y affiche
    const cueBox = h('div.fete-regard', { role: 'status', hidden: true }), fill = scene.replaceChildren.bind(scene);
    scene.replaceChildren = (...kids) => { fill(cueBox, ...kids); requestAnimationFrame(fitCue); };
    // scène déjà pleine : elle se resserre pour que la consigne ne pousse rien hors de l'écran
    const fitCue = () => { scene.classList.remove('serre'); if (!cueBox.hidden && scene.scrollHeight > scene.clientHeight + 2) scene.classList.add('serre'); };
    let cueNow = '';
    function showCue(c) {
      const [txt, strong = true, who = null] = [c || ''].flat(), on = !!txt && [...players.values()].some((p) => !p.local && !p.gone), key = on ? txt + strong : '';
      cueBox.hidden = !on; cueBox.classList.toggle('strong', strong);
      if (on) cueBox.replaceChildren(h('span.tel', '📱'), h('b', txt), who ? faces(who, 32) : '');
      if (on && key !== cueNow) cueBox.animate([{ transform: 'scale(.7)' }, { transform: 'scale(1.08)' }, { transform: 'none' }], { duration: 380 });
      cueNow = key;
      fitCue(); requestAnimationFrame(fitCue);
    }

    const newStats = () => ({ right: 0, time: 0, taps: 0, outs: 0, hits: 0, places: [], ranks: [], climb: 0, did: [] });
    const welcome = (p) => net.send({ type: 'welcome', id: p.id, name: p.name, color: p.color, emoji: p.emoji, help: !!p.help, photo: p.wantPhoto ? 1 : 0, room: session.room });
    // ——— Personnages : un par joueur, au choix ; les photos sont aussi montrées en petit sur les téléphones ———
    const tellFaces = () => net.send({ type: 'faces', used: [...players.values()].map((p) => [p.id, p.emoji]), pics: [...players.values()].filter((p) => p.photo).map((p) => p.id) });
    const greeted = new Set(); // téléphones pas encore entrés, qui ont déjà reçu les photos des places à reprendre
    const sendMini = (p) => { if (p.mini) session.sender.send(p.mini.key, p.mini.data); };
    async function shareFace(p) {
      const src = p.photo, data = await thumb(src);
      if (!data || p.photo !== src || !ctx.alive) return;
      p.mini = { key: `mini-${p.id}-${Date.now()}`, data }; tellFaces(); sendMini(p);
    }
    const freeFace = (e, me = null) => PERSOS.includes(e) && ![...players.values()].some((q) => q !== me && q.emoji === e);
    const setFace = (p, e) => { if (freeFace(e, p)) p.emoji = e; welcome(p); tellFaces(); lobby(); };
    /** Joueur sur cet écran : son personnage se choisit ici. */
    function chooseFace(p) {
      const box = h('div.fete-leave', { onclick: (e) => { if (e.target === box) box.remove(); } }, h('div.panel.fete-persos-panel', h('h2', 'Choisis ton personnage'),
        persoGrid(p, [...players.values()].filter((q) => q !== p).map((q) => q.emoji), (e) => { sfx.pop(); box.remove(); setFace(p, e); }), h('button.btn', { onclick: () => box.remove() }, 'Annuler')));
      sfx.click(); ctx.stage.append(box);
    }
    const late = session.late = new Map(); // arrivés en pleine épreuve : ils entrent à la suivante
    const removed = session.removed ||= new Map(); // joueurs retirés par l'organisateur, points gardés s'ils reviennent
    /** Joueur déjà inscrit (ou en attente) avec ce prénom ou ce téléphone : [id, prénom, emoji, couleur, même téléphone, même prénom]. */
    const twins = (name, tel) => [...[...players.values()].filter((p) => !p.local && !p.out).map((p) => [p.id, p.name, p.emoji, p.color, p.tel]), ...[...late].map(([k, [n, , , tl]]) => [k, n, '⏳', '#999999', tl])]
      .map(([k, n, e, c, tl]) => [k, n, e, c, !!tel && tl === tel, !!nameKey(name) && nameKey(n) === nameKey(name)]).filter((x) => x[4] || x[5]);
    /** « Léa » est déjà prise par quelqu'un d'autre : « Léa 2 ». */
    const freeName = (name) => {
      const taken = [...players.values()].map((p) => nameKey(p.name)); if (!nameKey(name) || !taken.includes(nameKey(name))) return name;
      let n = 2; while (taken.includes(nameKey(name + n))) n++;
      return `${name.slice(0, 11).trim()} ${n}`;
    };
    /** Manette qui se présente. Une personne qui redonne son prénom retrouve sa place au lieu d'être inscrite deux fois. */
    function joinPad(m) {
      const { id, dev } = m, name = String(m.name || '').slice(0, 14), tel = typeof m.tel === 'string' ? m.tel : null;
      if (removed.has(id) && (m.auto || m.tab)) { net.send({ type: 'kicked', id }); return; }
      if (players.get(id)?.out) { players.get(id).out = false; removed.delete(id); } // revenu avant la fin de l'épreuve
      if (!players.has(id) && !late.has(id) && !removed.has(id) && !m.other) {
        const same = twins(name, tel), sure = same.find((x) => x[4] && x[5]);
        if (same.length) { net.send({ type: 'twin', to: id, sure: sure ? 1 : 0, list: (sure ? [sure] : same).map((x) => x.slice(0, 4)) }); return; }
      }
      const wait = late.get(id); if (wait && wait[1] && dev && wait[1] !== dev) net.send({ type: 'freed', id, dev: wait[1] });
      addPlayer(id, name, false, dev, !!m.auto, m.face, tel);
    }
    const addPlayer = (id, name, local = false, dev = null, auto = false, fav = null, tel = null) => {
      if (players.has(id)) {
        const q = players.get(id), other = q.dev && dev && q.dev !== dev;
        // reconnexion automatique d'un téléphone remplacé, ou dont l'organisateur a libéré la place : refusée
        if (auto && ((other && !q.gone) || (q.freed && !other))) { net.send({ type: 'freed', id, dev }); return; }
        if (other) net.send({ type: 'freed', id, dev: q.dev });
        q.freed = false; q.dev = dev || q.dev; q.tel = tel || q.tel;
        // il reprend sa place : même nom, points, bonus et équipe, et l'écran en cours sur son téléphone
        const p = players.get(id), was = p.gone; p.gone = false; p.seen = Date.now(); welcome(p); tellFaces(); players.forEach(sendMini); if (lastPad) net.send({ ...(settled?.(p) ? { type: 'state', phase: 'pause', text: 'Réponse envoyée !' } : lastPad), to: id }); sendHand(p);
        if (was || other) { if (p.photo) session.sender.send('face-' + id + '-' + Date.now(), p.photo); if (!away().length) door = false; presence(); if (phase !== 'lobby') { sfx.ok(); toast(`👋 ${p.name} est de retour !`); } }
        return;
      }
      // salon plein : au salon, une place abandonnée est donnée au nouveau
      if (phase === 'lobby' && players.size >= MAX_PLAYERS) { const free = [...players.values()].find((p) => p.gone); if (free) players.delete(free.id); }
      if (players.size + late.size >= MAX_PLAYERS) { net.send({ type: 'late', id, full: true }); return; }
      if (phase === 'play') { late.set(id, [name, dev, fav, tel]); net.send({ type: 'late', id }); return; }
      const used = [...players.values()].map((p) => p.color);
      const i = Math.max(0, COLORS.findIndex((c) => !used.includes(c)));
      const teamSize = (k) => [...players.values()].filter((p) => p.team === k).length;
      const old = removed.get(id); removed.delete(id);
      const p = { id, name: freeName((name || `Joueur ${i + 1}`).slice(0, 14)), color: COLORS[i], emoji: [old?.emoji, fav, PERSOS[i], ...PERSOS].find((e) => freeFace(e)), pos: 0, local, dev, tel, seen: local ? 0 : Date.now(), pts: 0, st: newStats(), team: teamSize(1) < teamSize(0) ? 1 : 0 };
      if (old) Object.assign(p, { pts: old.pts, st: old.st, hand: old.hand, help: old.help }); // retiré par erreur : il retrouve ses points
      players.set(id, p); welcome(p); tellFaces(); if (!local) players.forEach(sendMini);
      sfx.pop(); lobby();
    };
    // ——— Bonus : une carte par épreuve et par joueur, jouée sur le téléphone pendant les règles ———
    let plays = [], bonusFor = null, onBonus = null; // cartes jouées, épreuve dont les règles sont affichées, mise à jour de l'écran
    const bonusOn = () => session.bonus && players.size > 1;
    const deal = (p, n = 1) => { for (let i = 0; i < n && p.hand.length < MAX_HAND; i++) p.hand.push(p.fresh = drawBonus(p.hand, players.size)); };
    const foe = (p, q) => q !== p && !(session.teams && players.size >= 4 && q.team === p.team);
    /** Envoie sa main à un joueur, avec les cibles possibles tant que les règles sont affichées. */
    const sendHand = (p) => {
      if (p.local || !p.hand) return;
      const mine = plays.find((x) => x.p === p);
      net.send({ type: 'hand', to: p.id, hand: p.hand, fresh: p.fresh, open: !!bonusFor, played: mine ? [mine.id, mine.to?.name] : null, no: bonusFor ? p.hand.filter((b) => !usable(b, bonusFor)) : [],
        who: bonusFor ? [...players.values()].filter((q) => q !== p && !q.gone).map((q) => [q.id, q.name, q.emoji, q.color, foe(p, q) ? 1 : 0, q.help ? 1 : 0]) : [] });
    };
    /** Un joueur joue une carte, en change, ou la reprend (b vide). */
    const playBonus = (p, b, to) => {
      if (!bonusFor || !p.hand) return;
      const old = plays.find((x) => x.p === p), B = b && bonusOf(b), q = players.get(to);
      if (b && (!(p.hand.includes(b) || old?.id === b) || !usable(b, bonusFor) || (B.target && (!q || q === p || q.gone || (B.target === 'foe' && !foe(p, q)) || (B.prank && q.help))))) return;
      if (old) { p.hand.push(old.id); plays = plays.filter((x) => x !== old); }
      if (b) { p.hand.splice(p.hand.indexOf(b), 1); plays.push({ p, id: b, to: B.target ? q : null }); sfx.pop(); }
      sendHand(p); onBonus?.();
    };
    /** Coup de pouce : demandé sur le téléphone du joueur, ou réglé pour lui dans le salon. */
    const setHelp = (p, on) => { p.help = on; welcome(p); lobby(); };
    // ——— Absents : leur place est gardée, et le QR code réapparaît dans un coin pour qu'ils reviennent ———
    let hidden = '', onGone = null, recheck = null, door = false; // recheck : la question en cours n'attend plus un joueur parti
    const card = h('div.fete-absent'); card.hidden = true;
    const panel = h('div.fete-leave.fete-door', { onclick: (e) => { if (e.target === panel) toggleDoor(); } }); panel.hidden = true;
    const doorBtn = h('button.btn.btn-sm.fete-door-btn', { onclick: () => toggleDoor() }, '👥 Joueurs'); doorBtn.hidden = true;
    const away = () => [...players.values()].filter((p) => p.gone && !p.out);
    const qrBox = () => { const qr = qrcode(0, 'M'); qr.addData(roomUrl()); qr.make(); return h('div.qr', { html: qr.createSvgTag({ scalable: true, margin: 0 }) }); };
    function presence() {
      doorBtn.hidden = phase === 'lobby'; stopBtn.hidden = phase === 'lobby' || phase === 'over';
      if (phase === 'lobby') { door = false; card.hidden = panel.hidden = true; lobby(); return; }
      const list = away(), key = list.map((p) => p.id).join();
      if (!list.length) hidden = '';
      panel.hidden = !door; card.hidden = door || phase === 'over' || !list.length || hidden === key; // soirée finie : rien ne doit couvrir le podium, le bouton « QR code » reste
      if (door) panel.replaceChildren(h('div.panel', qrBox(), h('div.side', h('h2', 'Joueurs de la partie'), h('p', 'Sorti par erreur ? Scanne le code, puis touche ton prénom : tu retrouves ta place et tes points.'),
        h('div.fete-code', h('span.faint', 'Code du salon'), h('b.mono', { translate: 'no' }, session.room)),
        h('div.players-list', [...players.values()].filter((p) => !p.out).sort((a, b) => !!b.gone - !!a.gone).map((p) => h('div.player-row', { class: p.gone ? 'gone' : '' }, avatar(p, 30), h('b', { translate: 'no', style: { color: p.color, flex: 1, textAlign: 'left' } }, p.name),
          p.gone ? h('span.chip', '📵 Absent') : p.local ? '' : h('button.btn.btn-sm', { title: 'Pour reprendre cette place sur un autre téléphone', onclick: () => freeSeat(p) }, 'Changer de téléphone'), removeBtn(p, presence)))),
        h('button.btn.btn-primary', { onclick: () => toggleDoor() }, 'Fermer'))));
      if (!card.hidden) card.replaceChildren(qrBox(),
        h('div', h('b', '📵 Parti par erreur ?'), h('div', { translate: 'no' }, names(list)), h('small', 'Rescanne le code pour retrouver ta place et tes points.'), h('button.btn.btn-sm', { style: { marginTop: '8px' }, onclick: () => toggleDoor() }, '✖ Retirer de la partie')),
        h('button.x', { 'aria-label': 'Fermer', onclick: () => { hidden = key; card.hidden = true; } }, '✕'));
    }
    // ——— Retirer un joueur qui a dû partir : au salon ou en pleine partie, depuis le grand écran ou le téléphone du joueur 1 ———
    let sure = null; // joueur dont le retrait attend une confirmation
    const playing = () => [...players.values()].filter((p) => !p.out);
    const canRemove = () => phase === 'lobby' || (phase !== 'over' && playing().length > 1);
    /** Bouton en deux temps : ✖, puis « Retirer ? ». */
    const removeBtn = (p, paint) => (!canRemove() ? '' : h('button.btn.btn-sm.fete-remove', { type: 'button', class: sure === p.id ? 'btn-danger' : '', 'aria-label': say('Retirer {0} de la partie', p.name), title: 'Retirer de la partie',
      onclick: (e) => { e.stopPropagation(); if (sure === p.id) { removePlayer(p); return; } sure = p.id; sfx.click(); paint(); ctx.timeout(() => { if (sure === p.id) { sure = null; paint(); } }, 4000); } }, sure === p.id ? 'Retirer ?' : '✖'));
    /** En pleine épreuve il est d'abord compté comme absent, pour ne bloquer personne ; sweep() l'enlève à la fin de l'étape. */
    function removePlayer(p) {
      if (p.out || !canRemove()) return;
      sure = null; removed.set(p.id, p); net.send({ type: 'kicked', id: p.id });
      if (phase === 'lobby') { players.delete(p.id); tellFaces(); if (!players.size) keepGame('lobby'); lobby(); return; }
      p.out = p.gone = true; sfx.click(); toast(say('{0} ne joue plus', p.name)); presence(); onGone?.(); recheck?.();
    }
    /** Enlève pour de bon les joueurs retirés, entre deux étapes. */
    function sweep() { let n = 0; players.forEach((p) => { if (p.out) { players.delete(p.id); p.out = false; n++; } }); if (n) tellFaces(); return n; }
    const toggleDoor = () => { door = !door; sfx.click(); presence(); };
    /** L'organisateur libère la place : elle se reprend en scannant le QR code avec n'importe quel téléphone. */
    const freeSeat = (p) => { p.freed = true; net.send({ type: 'freed', id: p.id, dev: p.dev }); setGone(p); };
    const setGone = (p) => { if (p.gone) return; p.gone = true; presence(); onGone?.(); recheck?.(); };
    ctx.interval(() => { players.forEach((p) => { if (p.seen && Date.now() - p.seen > 15000) setGone(p); }); }, 2000);
    // ——— Partie gardée sur cet appareil : reprise après un rechargement, arrêt volontaire ———
    let snap = null, clock = null; // dernière sauvegarde ; clock() : temps de jeu écoulé
    /** Garde l'état actuel. Les cartes bonus jouées mais pas encore comptées sont rendues ; gain : points sur le point d'être ajoutés. */
    const keepGame = (stage, game = null, gain = null) => {
      const { picked, flow, draw, mins, mood, pace, bonus, vote, teams, far, call, ready } = session;
      snap = { room: session.room, stage, game, set: { picked, flow, draw, mins, mood, pace, bonus, vote, teams, far, call, ready },
        players: [...players.values()].filter((p) => !p.out).map((p) => ({ id: p.id, tel: p.tel, name: p.name, color: p.color, emoji: p.emoji, local: p.local, team: p.team, help: !!p.help, pos: 0, pic: !!p.photo || !!p.wantPhoto,
          pts: Math.max(0, p.pts + (gain?.get(p) || 0)), st: p.st, hand: p.hand && [...p.hand, ...(gain ? [] : plays.filter((x) => x.p === p).map((x) => x.id))], fresh: p.fresh || null })) };
      snap = JSON.parse(JSON.stringify(snap)); // copie : la suite de l'épreuve ne doit pas la modifier
      saveParty(snap);
    };
    const refresh = (live) => { if (!snap) return; if (snap.game && clock) snap.game.spent = clock(); saveParty(snap, live); };
    ctx.interval(() => refresh(true), 4000);
    ctx.on(window, 'pagehide', () => refresh(false));
    const stopBox = h('div.fete-leave', { onclick: (e) => { if (e.target === stopBox) stopBox.hidden = true; } }); stopBox.hidden = true;
    const stopBtn = h('button.btn.btn-sm.fete-door-btn', { 'aria-label': 'Arrêter la partie', onclick: () => askStop() }, '⏹', h('span', 'Arrêter')); stopBtn.hidden = true;
    function askStop() {
      sfx.click(); stopBox.hidden = false;
      stopBox.replaceChildren(h('div.panel', h('div', { style: { fontSize: '48px' } }, '⚠️'), h('div.big-msg', { style: { fontSize: '26px' } }, 'Arrêter la partie ?'),
        h('p.muted', snap?.game?.done.length ? 'Tu peux finir tout de suite avec le podium, ou tout arrêter : les points et les bonus seront alors perdus.' : 'Les points et les bonus de cette partie seront perdus. Les joueurs restent dans le salon.'),
        h('button.btn.btn-primary.btn-lg.btn-block', { onclick: () => { stopBox.hidden = true; } }, 'Continuer à jouer'),
        snap?.game?.done.length ? h('button.btn.btn-block', { onclick: () => { snap.stage = 'over'; const s = snap; refresh(true); ctx.restart(s); } }, '🏆 Finir avec le podium') : '',
        h('button.btn.btn-danger.btn-block', { onclick: () => { stopParty(snap); ctx.restart(savedParty()); } }, 'Oui, arrêter la partie')));
    }
    // ——— Musique et voix : deux boutons en haut de l'écran, et les mêmes dans les réglages du salon ———
    const soundBtn = (cls, key, txt) => h(cls, { 'aria-label': txt.slice(txt.indexOf(' ') + 1), title: txt.slice(txt.indexOf(' ') + 1), onclick: () => { key === 'music' ? sound.setMusic(!sound.music) : sound.setVoice(!sound.voice); sfx.click(); paintSound(); lobby(); } }, txt);
    const MUSIC = '🎵 Musique', VOICE = '🗣️ Voix', musicBtn = soundBtn('button.btn.btn-sm.fete-sound', 'music', MUSIC), voiceBtn = soundBtn('button.btn.btn-sm.fete-sound', 'voice', VOICE);
    function paintSound() { musicBtn.setAttribute('aria-pressed', String(sound.music)); voiceBtn.setAttribute('aria-pressed', String(sound.voice)); voiceBtn.hidden = !hasVoice(); }
    const letIn = () => { const list = [...late]; late.clear(); const keep = phase; phase = 'between'; list.forEach(([id, [name, dev, fav, tel]]) => addPlayer(id, name, false, dev, false, fav, tel)); phase = keep; if (list.length) presence(); };
    /** Joueurs encore là (une manette fermée en pleine partie ne bloque plus les autres). */
    /** Tous les joueurs encore là sont dans cette liste (les réponses d'un joueur parti ne comptent pas à la place des autres). */
    const allIn = (got) => [...players.values()].every((p) => p.gone || got.has(p));
    /** Joueurs qui prennent part à une épreuve à élimination : un absent ne peut pas gagner sans jouer. */
    const here = () => { const l = [...players.values()].filter((p) => !p.gone); return l.length ? l : [...players.values()]; };
    const present = () => [...players.values()].filter((p) => !p.gone).length || 1;
    /** Joueur 1 : le premier téléphone encore là, sinon le premier joueur sur cet écran. */
    const boss = () => { const ps = [...players.values()].filter((p) => !p.gone); return ps.find((p) => !p.local) || ps[0]; };
    // Gestionnaires de l'épreuve en cours
    let onLive = null, onTap = null, onPick = null, onNum = null, onScore = null, onGo = null;
    /** age : millisecondes écoulées depuis le toucher réel sur le téléphone (0 si inconnu). */
    const tap = (id, age = 0) => { const p = players.get(id); if (p && onTap) { p.st.taps++; onTap(p, age); } };
    const pick = (id, k, i) => { const p = players.get(id); if (p && onPick) onPick(p, k, i); };
    const num = (id, v) => { const p = players.get(id); const n = Math.round(Number(v)); if (p && onNum && Number.isFinite(n)) onNum(p, Math.max(0, Math.min(99999, n))); };
    const react = reactionLayer(ctx.stage);
    function onMessage(m) {
      if (m.type === 'join' && typeof m.id === 'string') joinPad(m);
      if (m.type === 'perso' && players.has(m.id)) setFace(players.get(m.id), m.e);
      if (m.type === 'emo' && players.has(m.id)) react(players.get(m.id), m.e);
      if (m.type === 'leave') {
        late.delete(m.id);
        const p = players.get(m.id); if (p && (!m.dev || !p.dev || m.dev === p.dev)) setGone(p);
      }
      if (m.type === 'people' || m.type === 'remove') {
        const me = players.get(m.id); if (!me || me !== boss() || phase === 'lobby') return;
        const p = m.type === 'remove' && players.get(m.who); if (p && p !== me) removePlayer(p);
        net.send({ type: 'people', to: m.id, list: canRemove() ? playing().filter((q) => q !== me).map((q) => [q.id, q.name, q.emoji, q.color, q.gone ? 1 : 0]) : [] });
      }
      if (m.type === 'alive' && players.has(m.id) && !players.get(m.id).out) { const p = players.get(m.id); if (p.freed || (p.dev && m.dev && m.dev !== p.dev)) net.send({ type: 'freed', id: m.id, dev: m.dev }); else { p.seen = Date.now(); if (p.gone || !p.dev) addPlayer(m.id, '', false, m.dev, true); } }
      if (m.type === 'qr' && phase !== 'lobby' && players.has(m.id) && players.get(m.id) === boss()) toggleDoor();
      if (m.type === 'go' && onGo && players.has(m.id)) onGo(players.get(m.id));
      if (m.type === 'bonus' && players.has(m.id)) playBonus(players.get(m.id), m.b, m.to);
      if (m.type === 'help' && players.has(m.id)) setHelp(players.get(m.id), !!m.on);
      if (m.type === 'part' && players.has(m.from)) photos.part(m);
      if (m.type === 'nophoto' && players.has(m.id)) { const p = players.get(m.id); p.photo = p.mini = null; tellFaces(); lobby(); }
      if (m.type === 'clock' && players.has(m.id)) net.send({ type: 'clock', to: m.id, sent: m.sent, host: Date.now() });
      if (m.type === 'tap') tap(m.id, tapAge(m.at));
      const stale = m.q != null && m.q !== qNow; // réponse à une question déjà close
      if (m.type === 'pick' && !stale) pick(m.id, m.k, m.i);
      if (m.type === 'num' && !stale) num(m.id, m.v);
      if (m.type === 'live' && onLive && m.r === lastPad?.r && players.has(m.id)) onLive(players.get(m.id), m);
      if (m.type === 'score' && onScore && players.has(m.id)) onScore(players.get(m.id), m);
      if (m.type === 'hello') { const known = Array.isArray(m.known) ? m.known : []; net.send({ type: 'seats', to: m.id, list: [...players.values()].filter((p) => !p.local && !p.out && (p.gone || known.includes(p.id))).map((p) => [p.id, p.name, p.emoji, p.color, p.gone ? 1 : 0]) }); if (!greeted.has(m.id)) { greeted.add(m.id); players.forEach((p) => { if (p.gone) sendMini(p); }); } }
    }
    ctx.stage.append(card, panel, stopBox); ctx.stage.parentElement.querySelector('.game-header').lastElementChild.before(musicBtn, voiceBtn, doorBtn, stopBtn);
    ctx.onCleanup(openSound()); ctx.onCleanup(onVoices(() => { paintSound(); lobby(); })); paintSound();
    ctx.onCleanup(() => { [musicBtn, voiceBtn, doorBtn, stopBtn].forEach((b) => b.remove()); });
    const wasAway = session.away; session.away = false;
    if (!session.net) openRoom(); else if (wasAway) session.pulse();
    listen();
    // Nouvelle partie dans le même salon : on oublie les absents et les manettes reviennent à l'accueil
    const back = saved && saved.stage !== 'lobby' ? saved : null;
    if (!back) players.forEach((p) => { if (p.gone) players.delete(p.id); });
    if (!back && players.size) padState({ phase: 'lobby' });
    session.onStatus = () => lobby();
    // ——— Partie à distance : copie de cet écran chez les autres foyers ———
    session.onViewers = () => { if (session.caster.count && !session.far && phase === 'lobby') setFar(true); lobby(); };
    ctx.onCleanup(() => { if (session) { session.caster?.end(); session.caster?.leave(phase === 'over'); session.onViewers = null; session.away = true; session.pulse?.(); } tellFrame({ part: 'host', phase: 'after' }); });
    const setFar = (on) => { session.far = on; if (on) session.picked = session.picked.filter((id) => !unfit(id)); lobby(); };
    /** Jeu à ne pas proposer à distance : injuste avec le retard de l'image, ou injouable sans se parler. */
    const unfit = (id) => session.far && (TROP_JUSTE.includes(id) || (!session.call && EN_APPEL.includes(id)));
    const farUrl = () => `${location.href.split('#')[0]}#/distance?room=${session.room}`;
    /** Tout sur ce téléphone : cet écran en haut, sa manette en bas (fete-distance.js). */
    const alone = () => { keepGame('lobby'); refresh(false); snap = null; const room = session.room; releaseHost(); location.hash = `#/distance?host=${room}`; };
    const farChoice = () => h('div.fete-far', h('div.fete-set', h('b', 'Où sont les joueurs ?'), h('div.seg', { role: 'group', 'aria-label': 'Où sont les joueurs ?' }, [[false, '🏠 Tous ici'], [true, '🌍 À distance']].map(([v, txt]) => h('button', { 'aria-pressed': String(session.far === v), onclick: () => { sfx.click(); setFar(v); } }, txt)))),
      session.far ? [
        h('div.fete-set', h('b', 'En appel ?'), h('div.seg', { role: 'group', 'aria-label': 'En appel ?' }, [[true, '📞 Oui'], [false, 'Non']].map(([v, txt]) => h('button', { 'aria-pressed': String(session.call === v), onclick: () => { session.call = v; sfx.click(); setFar(true); } }, txt)))),
        h('span.faint.fete-tip', session.call ? 'Un appel WhatsApp, Meet ou Discord à côté permet de se voir et de rigoler. Mets le son du jeu moins fort que l’appel.' : 'Sans appel, les jeux où il faut parler ou mimer ne sortent pas.'),
        h('span.faint.fete-tip', `Les ${TROP_JUSTE.length} jeux de réflexe sur le grand écran ne sortent pas : l’image arrive un peu plus tard à distance. Tu peux les choisir à la main.`),
      ] : '');
    const farInvite = () => (session.far ? h('div.fete-far',
      h('p.muted', { style: { margin: 0 } }, 'Envoie ce lien. Chez eux, le grand écran s’affiche en direct : sur un ordinateur ou une télé à plusieurs, ou sur un seul téléphone avec la manette.'),
      h('button.btn.btn-primary', { onclick: () => { sfx.click(); share(`🎉 Rejoins ma soirée jeux à distance !\n${farUrl()}`); } }, '📨 Envoyer l’invitation'),
      h('b.fete-far-n', session.caster?.count ? `🟢 ${session.caster.count} écran${session.caster.count > 1 ? 's' : ''} à distance` : '⏳ Aucun écran à distance pour l’instant')) : '');
    /** À chaque changement de moment : ce que voient les autres foyers, et la page qui contient cet écran s'il est dans un cadre. */
    const caster = () => {
      if (phase === 'lobby') session.caster?.lobby({ room: session.room, players: [...players.values()].filter((p) => !p.gone).map((p) => ({ name: p.name, emoji: p.emoji, color: p.color, photo: p.photo || null })) });
      else session.caster?.show(ctx.stage);
      tellFrame({ part: 'host', phase, room: session.room });
    };
    ctx.onCleanup(() => { unsub?.(); photos.clear(); if (session) session.onStatus = null; players.forEach((p) => { p.photo = p.mini = null; }); });
    const locals = () => [...players.values()].filter((p) => p.local);
    // Joueurs sur cet écran : les 4 premiers ont aussi une touche du clavier (S, L, V, P)
    const keyOf = (p) => ONE[locals().indexOf(p)];
    const localPads = () => h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' } }, locals().map((p) => h('button.btn', { style: { minHeight: '60px', minWidth: '120px', borderColor: p.color, color: p.color }, onpointerdown: (e) => { e.preventDefault(); tap(p.id); } }, `${p.emoji} ${p.name}`, keyOf(p) ? h('span', ' ', kbd(keyOf(p)[0])) : '')));
    // Réponses des joueurs sur cet écran (souris / doigt)
    const localChoices = (choices, only = null) => h('div', { style: { display: 'grid', gap: '6px', width: '100%', maxWidth: '760px' } }, locals().filter((p) => !only || only.includes(p)).map((p) => h('div', { style: { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' } },
      h('b', { style: { color: p.color, minWidth: '90px' } }, `${p.emoji} ${p.name}`),
      choices.map((c) => h('button.btn.btn-sm', { style: { background: c.c, color: c.f || '#fff', borderColor: c.c, minWidth: '54px' }, onclick: () => pick(p.id, c.k) }, c.p && players.get(c.p)?.photo ? avatar(players.get(c.p), 28) : c.s || c.t)))));
    const localNumbers = () => h('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' } }, locals().map((p) => {
      const inp = h('input.input', { type: 'number', inputMode: 'numeric', min: 0, placeholder: '?', style: { width: '90px', textAlign: 'center' } });
      const send = () => { if (inp.value !== '') { num(p.id, inp.value); inp.disabled = true; } };
      inp.onkeydown = (e) => { if (e.key === 'Enter') send(); };
      return h('div', { style: { display: 'flex', gap: '6px', alignItems: 'center' } }, h('b', { style: { color: p.color } }, p.emoji), inp, h('button.btn.btn-sm', { onclick: send }, 'OK'));
    }));
    ctx.on(window, 'keydown', (e) => { if (e.repeat || phase === 'lobby') return; if (onGo && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); onGo(null); return; } const ls = locals(); const i = ONE.findIndex((ks) => ks.includes(e.code)); if (i >= 0 && ls[i]) { e.preventDefault(); tap(ls[i].id); } });

    function lobby() {
      if (phase !== 'lobby') return;
      music('lobby'); caster();
      if (players.size || session.ready) keepGame('lobby');
      // sans le jeu complet : partie courte, jeux tirés au hasard
      if (free() && session.draw !== FREE_PARTY_GAMES) { session.draw = FREE_PARTY_GAMES; session.drawn = null; }
      else if (!free() && session.draw === FREE_PARTY_GAMES) { session.draw = null; session.picked = []; session.freeMsg = null; } // jeu acheté : retour au choix libre
      redraw();
      if (session.ready) joinPage(); else settingsPage();
    }
    /** Sans le jeu complet (vente ouverte) : une partie courte par 24 h, 10 jeux au hasard. */
    const free = () => !canParty();
    const whenTxt = (t) => new Date(t).toLocaleString('fr-CH', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
    const buyBtn = () => h('a.btn.btn-primary', { href: '#/premium' }, `Acheter le jeu · ${OFFERS.premium.price}`);
    const usedTxt = (next) => `Ta partie gratuite du jour est utilisée. La prochaine : ${whenTxt(next)}.`;
    const accountBtn = () => h('button.btn', { onclick: openAccount }, 'Me connecter');
    /** Départ refusé : la raison et quoi faire, dans la barre collée en bas, juste au-dessus du bouton qu'on vient de toucher (toujours à l'écran). */
    const refusal = (msg) => h('div.panel.fete-refus', { role: 'alert' }, h('p', msg.next ? usedTxt(msg.next) : '⚠️ ' + msg.error), h('div', msg.login ? accountBtn() : '', buyBtn()));
    // connecté entre-temps : la demande de connexion n'a plus lieu d'être
    ctx.onCleanup(onAccountChange(() => { if (session?.freeMsg?.login && account()) { session.freeMsg = null; lobby(); } }));
    /** Encadré de la partie gratuite : ce qu'elle contient, quand la suivante est possible, et le jeu complet. */
    function freeBox(msg = null) {
      const next = msg?.next || freePartyNext();
      return h('div.panel.fete-box.fete-wide.fete-free',
        h('div.fete-choose', h('h2', '🎁 Partie gratuite'), h('span.faint', `${FREE_PARTY_GAMES} jeux tirés au hasard`)),
        msg?.error && !msg.next ? h('p.note', { style: { margin: 0 } }, '⚠️ ' + msg.error) : '',
        next ? h('p', { style: { margin: 0 } }, usedTxt(next)) : h('p.muted', { style: { margin: 0 } }, 'Sans le jeu, tu peux créer une partie courte toutes les 24 heures. Tes invités, eux, n’ont jamais rien à payer.'),
        h('p.muted', { style: { margin: 0 } }, `Avec le jeu complet (${OFFERS.premium.price}, une fois) : autant de parties que tu veux, aussi longues que tu veux, avec les ${EPREUVES.length} jeux au choix.`),
        h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, msg?.login ? accountBtn() : '', buyBtn()));
    }
    /** Départ : sans le jeu, le serveur compte la partie gratuite (une par 24 h) avant de la lancer. */
    async function launch(btn, order, mixed) {
      if (free()) {
        btn.disabled = true; btn.textContent = 'Vérification…';
        const r = await claimFreeParty();
        if (!ctx.alive || phase !== 'lobby') return;
        session.freeMsg = r.error ? r : null;
        if (r.error) { sfx.click(); lobby(); return; }
      }
      soiree(order, mixed);
    }
    /** Passe des réglages aux joueurs, ou revient en arrière : les joueurs déjà inscrits restent. */
    const goTo = (ready) => { session.ready = ready; sfx.ok(); lobby(); scene.scrollTop = 0; window.scrollTo(0, 0); };
    /** Écran 1 : tous les choix de la soirée. Le nombre de joueurs n'est pas encore connu, rien ne doit en dépendre. */
    function settingsPage() {
      const picked = session.picked, draw = session.draw, mix = picked.length > 0 && isMix(), everything = fullSet(picked), n = players.size;
      /** Bouton d'une épreuve ou d'un jeu : numéro d'ordre, ou coche quand la soirée pioche au hasard. */
      const pickBtn = (id, title, txt, extra = '') => {
        const n = picked.indexOf(id) + 1;
        return h('button.btn.btn-sm.fete-pick', { 'data-id': id, title, class: unfit(id) ? 'unfit' : '', 'aria-pressed': String(n > 0), onclick: () => toggle(id) }, n ? h('b', mix || everything || draw ? '✓' : `${n}.`) : '', h('span', txt), extra);
      };
      // Une famille : son titre, combien sont choisies, et un bouton pour tout prendre ou tout enlever ; elle s'ouvre d'un clic
      const epIds = EPREUVES.map((E) => E.id), packs = session.packs ||= new Set();
      const epFams = FAMILIES.map(([name, ids]) => {
        const n = ids.filter((id) => picked.includes(id)).length, all = n === ids.length;
        return h('details.fete-fam', { open: packs.has(name), ontoggle: (e) => { if (e.currentTarget.open) packs.add(name); else packs.delete(name); } },
          h('summary.head', h('h3', name), h('span.faint', `${n}/${ids.length}`), h('button.btn.btn-sm', { onclick: (e) => { e.preventDefault(); pickAll(all ? ids : ids.filter((id) => !unfit(id)), !all); } }, all ? 'Tout enlever' : 'Tout choisir')),
          h('div.grid', ids.map(epreuve).map((E) => pickBtn(E.id, E.how, `${E.icon} ${E.name}`))));
      });
      const has = (ids) => ids.every((id) => picked.includes(id));
      const hint = (txt) => h('span.faint.fete-tip', txt);
      const seg = (label, key, opts) => h('div.fete-set', h('b', label), h('div.seg', { role: 'group', 'aria-label': label }, opts.map(([v, txt]) => h('button', { 'aria-pressed': String(session[key] === v), onclick: () => { session[key] = v; sfx.click(); lobby(); } }, txt))));
      scene.replaceChildren(
        h('div.fete-choose.fete-wide', h('h2.fete-page-h', 'Réglages de la partie'), h('span.faint', n ? (n > 1 ? `${n} joueurs déjà inscrits` : '1 joueur déjà inscrit') : 'Le QR code s’affiche juste après')),
        h('div.fete-cols',
          h('div.panel.fete-box',
            seg('Ambiance', 'mood', [['family', '👨‍👩‍👧 En famille'], ['friends', '🥳 Entre amis']]),
            seg('Rythme', 'pace', [['normal', '⚡ Normal'], ['slow', '🐢 Tranquille']]),
            session.pace === 'slow' ? hint('Beaucoup plus de temps pour lire, répondre et réagir. Aux questions, répondre juste suffit : pas besoin d’être le plus rapide.') : '',
            seg('Bonus', 'bonus', [[true, '🎁 Avec'], [false, 'Sans']]),
            seg('Équipes', 'teams', [[false, 'Chacun pour soi'], [true, '🔴 🔵 2 équipes']]),
            session.teams ? hint('Les équipes se forment à partir de 4 joueurs.') : '',
            h('div.fete-set', h('b', 'Son'), h('div.seg.fete-toggles', { role: 'group', 'aria-label': 'Son' }, [['music', MUSIC, sound.music], hasVoice() && ['voice', VOICE, sound.voice]].filter(Boolean).map(([key, txt, on]) => { const b = soundBtn('button', key, txt); b.setAttribute('aria-pressed', String(on)); return b; })))),
          h('div.panel.fete-box',
            farChoice(),
            free() ? '' : h('div.fete-set.fete-draw', h('b', 'Jeux au hasard'), h('div.seg', { role: 'group', 'aria-label': 'Jeux au hasard' }, [...DRAWS, ALL].map((k) => h('button', { 'aria-pressed': String(draw === k), onclick: () => { session.draw = k; session.drawn = null; sfx.pop(); lobby(); } }, k === ALL ? 'Tous' : String(k))))),
            draw && !free() ? hint(`${picked.length} jeux tirés au hasard, joués une fois chacun. Touche encore le bouton pour un autre tirage.`) : '',
            picked.length > 1 && !draw ? h('div.fete-set', h('b', 'Déroulé'), h('div.seg', { role: 'group', 'aria-label': 'Déroulé' }, [[true, '🎲 Au hasard'], [false, everything ? '🔀 Tout jouer, ordre mélangé' : '➡️ Tout, dans l’ordre']].map(([v, txt]) => h('button', { 'aria-pressed': String(mix === v), onclick: () => { session.flow = v; sfx.click(); lobby(); } }, txt)))) : '',
            mix ? hint(`La soirée pioche parmi tes ${picked.length} jeux choisis, jusqu’à la fin du temps.`) : '',
            picked.length && !mix ? '' : seg('Durée', 'mins', DURATIONS.map((d) => [d, `${d} min`])),
            picked.length && !mix ? '' : seg('Épreuve suivante', 'vote', [[true, '🗳️ Vote'], [false, '🎲 Hasard']]))),
        free() ? freeBox(session.freeMsg) : h('div.panel.fete-box.fete-wide',
          h('div.fete-choose', h('h2', 'Choisis tes jeux'), h('span.faint', picked.length ? `${picked.length} choisi${picked.length > 1 ? 's' : ''}` : 'Sans choix, la soirée pioche parmi tous les jeux')),
          h('div.fete-all',
            h('button.btn', { 'aria-pressed': String(has(epIds)), onclick: () => pickAll(epIds.filter((id) => !unfit(id)), !has(epIds)) }, `✅ Tous les jeux (${epIds.length})`),
            h('button.btn.btn-ghost', { disabled: !picked.length, onclick: () => pickAll([...picked], false) }, '✖ Tout enlever')),
          epFams),
        h('div.fete-valid', h('button.btn.btn-primary.btn-lg', { onclick: () => goTo(true) }, '✅ Valider et inscrire les joueurs')));
    }
    /** Écran 2 : le QR code, les joueurs qui arrivent, le rappel des réglages et le départ. */
    function joinPage() {
      const url = roomUrl(), [dot, stText] = STATUS[session.status] || STATUS.connecting;
      const list = [...players.values()], here = list.filter((p) => !p.gone).length;
      const picked = session.picked, mix = picked.length > 0 && isMix(), timed = !picked.length || mix;
      // wanted : nombre de jeux demandé dans les réglages ; ready : ceux qui peuvent se jouer avec les joueurs inscrits pour l'instant
      const wish = session.draw ? EPREUVES.filter((E) => !unfit(E.id)) : picked.map(epreuve), wanted = Math.min(session.draw || ALL, wish.length);
      const ready = here ? picked.filter((id) => enough(epreuve(id))).length : wanted;
      const why = !list.some((p) => !p.local && !p.gone) ? 'Les autres se jouent avec un téléphone ou à plusieurs : scanne le QR code pour les débloquer.' : wish.some((E) => !enough(E)) ? 'Les autres demandent plus de joueurs.' : 'Les autres ont besoin du son.';
      const stuck = picked.length > 0 && !ready;
      const teamOk = here >= 4, teamed = teamOk && session.teams;
      const launchTxt = timed || stuck ? '🎉 Lancer la soirée' : ready > 1 ? `🎉 Lancer ${ready} jeux` : '🎉 Lancer 1 jeu';
      const recap = [
        !picked.length ? '🎲 Tous les jeux' : wanted > 1 ? `🎲 ${wanted} jeux` : '🎲 1 jeu',
        timed && `⏱️ ${session.mins} min`, timed && (session.vote ? '🗳️ Vote' : '🎲 Hasard'),
        session.mood === 'friends' ? '🥳 Entre amis' : '👨‍👩‍👧 En famille', session.pace === 'slow' ? '🐢 Tranquille' : '⚡ Normal',
        session.bonus ? '🎁 Avec bonus' : 'Sans bonus', session.teams && '🔴 🔵 2 équipes', session.far && '🌍 À distance'].filter(Boolean);
      scene.replaceChildren(
        h('div.fete-cols',
          h('div.panel.fete-box.fete-join',
            h('div.faint', { style: { fontWeight: 700, letterSpacing: '.12em', fontSize: '12px' } }, 'SCANNE POUR REJOINDRE'),
            qrBox(),
            h('div', 'Code du salon'), h('div.mono', { style: { fontSize: '42px', fontWeight: 800, letterSpacing: '.2em' } }, session.room),
            h('button.btn.btn-sm', { onclick: () => window.open(url, '_blank'), html: icon('share', 16) + ' Ouvrir une manette (nouvel onglet)' }),
            framed ? '' : h('button.btn.btn-sm.btn-ghost', { onclick: () => { sfx.click(); alone(); } }, '📱 Je n’ai que cet appareil : jouer ici aussi'),
            h('p.note', { 'data-net': session.status }, `${dot} ${stText}`)),
          h('div.panel.fete-box',
            h('h2.fete-page-h', `Joueurs (${list.length}/${MAX_PLAYERS})`),
            list.length ? h('div.players-list', { class: `${list.length > 4 ? 'fete-two' : ''} ${list.length >= CROWD ? 'fete-dense' : ''}` }, list.map((p) => h('div.player-row', { class: p.gone ? 'gone' : '', style: teamed ? { cursor: 'pointer' } : {}, onclick: () => { if (teamed) { p.team = 1 - p.team; sfx.tick(); lobby(); } } }, p.local ? h('button.fete-av-btn', { type: 'button', 'aria-label': 'Changer de personnage', title: 'Changer de personnage', onclick: (e) => { e.stopPropagation(); chooseFace(p); } }, avatar(p, list.length >= CROWD ? 30 : 44)) : avatar(p, list.length >= CROWD ? 30 : 44), h('b', { style: { color: p.color, flex: 1, textAlign: 'left' } }, p.name), teamed ? h('span', { style: { fontSize: '20px' } }, TEAMS[p.team].e) : '', h('button.fete-help', { type: 'button', 'aria-pressed': String(!!p.help), 'aria-label': 'Coup de pouce', title: 'Coup de pouce : un avantage dans les épreuves de vitesse', onclick: (e) => { e.stopPropagation(); sfx.tick(); setHelp(p, !p.help); } }, '⏳'), h('span.chip', p.gone ? '📵 Absent' : list.length > 4 ? (p.local ? '🖥️' : '📱') : p.local ? 'sur cet écran' : '📱 manette', p.local && keyOf(p) ? kbd(keyOf(p)[0]) : ''), removeBtn(p, lobby))))
              : h('p.muted', 'En attente des manettes… Scanne le QR code avec un téléphone, ou ajoute des joueurs sur cet écran pour tester.'),
            list.length ? h('span.faint.fete-tip', '⏳ Coup de pouce : touche le sablier d’un joueur pour l’avantager dans les épreuves de vitesse.') : '',
            teamed ? h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' } }, h('button.btn.btn-sm', { onclick: () => { shuffle(list).forEach((p, i) => { p.team = i % 2; }); sfx.pop(); lobby(); } }, '🔀 Mélanger les équipes'), h('span.faint.fete-tip', 'Touche un joueur pour le changer d’équipe.')) : session.teams ? h('span.faint.fete-tip', 'Les équipes se forment à partir de 4 joueurs.') : '',
            h('button.btn', { onclick: () => addPlayer('local-' + Math.random().toString(36).slice(2, 8), null, true), disabled: players.size >= MAX_PLAYERS }, '+ Joueur sur cet écran'),
            farInvite(),
            h('div.fete-recap', recap.map((t) => h('span.chip', t)), h('button.btn.btn-sm', { onclick: () => goTo(false) }, '⚙️ Modifier les réglages')),
            free() ? h('span.faint.fete-tip', `🎁 Partie gratuite : ${FREE_PARTY_GAMES} jeux au hasard.`) : '',
            stuck ? h('p.note', { style: { margin: 0 } }, '⚠️ Pas encore assez de joueurs ou de téléphones pour les jeux choisis.') : ready < wanted ? h('p.note.fete-count', { style: { margin: 0 } }, h('b', `Jouables pour l’instant : ${ready} jeux sur ${wanted}.`), ' ', h('span', why)) : '')),
        h('div.fete-valid', free() && session.freeMsg ? refusal(session.freeMsg) : '', h('button.btn.btn-primary.btn-lg', { disabled: !here || stuck, onclick: (e) => launch(e.currentTarget, [...picked], mix) }, launchTxt)));
    }
    /** Déroulé : au hasard dans la sélection (par défaut dès qu'elle est longue), ou toute la sélection dans l'ordre. */
    /** Toutes les épreuves sont choisies (celles qui demandent plus de joueurs peuvent manquer) : l'ordre de la liste n'est pas un choix. */
    function fullSet(ids) { return EPREUVES.every((E) => ids.includes(E.id) || (E.min && players.size < E.min)); }
    function isMix() { return !session.draw && session.picked.length > 1 && (session.flow ?? session.picked.length > 8); }
    /** Sélection retouchée à la main : un tirage modifié se joue quand même en entier, une fois chaque jeu. */
    function handPicked() { session.flow = session.draw && session.picked.length ? false : null; session.draw = null; }
    function pickAll(ids, on) { session.picked = on ? [...session.picked, ...ids.filter((id) => !session.picked.includes(id))] : session.picked.filter((id) => !ids.includes(id)); handPicked(); sfx.pop(); lobby(); }
    function toggle(id) { const picked = session.picked; const i = picked.indexOf(id); if (i >= 0) picked.splice(i, 1); else picked.push(id); if (session.draw) handPicked(); sfx.tick(); lobby(); }
    let pool = null; // jeux parmi lesquels la soirée pioche, ou null pour toutes les épreuves
    /** Mémoire des jeux passés, gardée d'une soirée à l'autre. */
    const TOUR = 'fete:tour';
    const inTurn = (ids, n) => (ids.length ? rotated({ shuffle }, TOUR, ids, n) : []);
    /** Assez de joueurs présents, et au moins un téléphone si le jeu s'y joue. */
    const enough = (E) => (!E.min || present() >= E.min) && (!E.phone || [...players.values()].some((p) => !p.local && !p.gone));
    /** Jouable avec les joueurs présents et le son actuel. */
    const playable = (E) => (!E.sound || !sfx.muted) && enough(E);
    /** Convient à un tirage au hasard : pas de jeu injuste à distance, pas de culture trop difficile en famille, et en rythme tranquille pas de jeu dont la vitesse ne se règle pas. */
    const suits = (E) => !unfit(E.id) && (session.mood === 'friends' || !NOT_FAMILY.includes(E.id)) && (!slow() || !TROP_VITE.includes(E.id));
    /** Alterne les jeux : ceux où chacun regarde son téléphone sont répartis entre les autres. */
    function spreadOut(ids) {
      const games = ids.filter((id) => epreuve(id).jeu), house = ids.filter((id) => !epreuve(id).jeu), step = ids.length / games.length;
      const at = new Set(games.map((_, i) => Math.floor((i + 0.5) * step)));
      return ids.map((_, i) => (at.has(i) ? games : house).shift());
    }
    /** Tirage des boutons 25, 30, 40… : refait quand on touche un bouton, après une soirée, ou quand les jeux possibles changent (joueurs, son, ambiance, rythme). */
    function redraw() {
      const n = session.draw;
      if (!n || phase !== 'lobby') return;
      const can = EPREUVES.filter((E) => !unfit(E.id) && (!session.ready || !players.size || playable(E))), key = `${n}:${can.filter(suits).map((E) => E.id)}:${can.length}`;
      if (session.drawn === key) return;
      session.drawn = key;
      const count = Math.min(n, can.length), pickIn = (ok, k) => inTurn(can.filter(ok).map((E) => E.id), Math.max(k, 1)).slice(0, Math.max(k, 0));
      // un jeu sur trois au plus les yeux sur son téléphone, tant qu'il reste assez d'autres jeux
      const house = pickIn((E) => suits(E) && !E.jeu, count), games = pickIn((E) => suits(E) && E.jeu, count);
      const g = Math.min(games.length, Math.max(Math.floor(count / 3), count - house.length));
      const ids = [...house.slice(0, count - g), ...games.slice(0, g)];
      if (ids.length < count) ids.push(...pickIn((E) => !ids.includes(E.id), count - ids.length)); // pas assez de jeux adaptés : on complète
      session.picked = spreadOut(shuffle(ids));
    }
    /** Épreuves possibles pour la suite, tirées selon l'ambiance, sans reprendre celles déjà jouées, et d'abord celles des soirées les plus anciennes. */
    function proposals(n, done) {
      const friends = session.mood === 'friends';
      const fresh = (list) => list.filter((id) => !done.includes(id));
      let ids = EPREUVES.filter((E) => playable(E) && (pool ? pool.includes(E.id) : suits(E))).map((E) => E.id);
      if (pool) {
        // sélection épuisée : on repart pour un tour, sans rejouer tout de suite la dernière
        if (!ids.length) { pool = null; return proposals(n, done); }
        const left = fresh(ids);
        ids = left.length ? left : ids.length > 1 ? ids.filter((id) => id !== done[done.length - 1]) : ids;
      } else { const left = fresh(ids); if (left.length >= n) ids = left; }
      const isJeu = (id) => !!epreuve(id).jeu;
      const house = ids.filter((id) => !isJeu(id)), games = ids.filter(isJeu);
      const out = [], add = (id) => { if (id && out.length < n && !out.includes(id)) out.push(id); };
      const many = (id) => n > 1 && QUIZ_LIKE.includes(id) && out.filter((x) => QUIZ_LIKE.includes(x)).length >= 2;
      // alterner : jamais deux jeux de suite les yeux sur son téléphone, un tiers des tirages (ou une proposition sur quatre) sinon
      const last = done.length ? epreuve(done[done.length - 1]) : null;
      if (games.length && (!house.length || (!last?.jeu && Math.random() < (n > 1 ? 0.8 : 0.33)))) add(inTurn(games, 1)[0]);
      for (const id of inTurn(friends ? [...house, ...house.filter((x) => FRIENDS_BOOST.includes(x))] : house, n + 4)) if (!many(id)) add(id);
      [...inTurn(house, n), ...inTurn(games, n)].forEach(add);
      return shuffle(out);
    }
    /** Vote sur les téléphones entre 4 épreuves ; à égalité, tirage au sort entre les premières. */
    async function voteNext(done, final) {
      const opts = proposals(4, done).map(epreuve);
      if (opts.length < 2) return opts[0].id;
      music('rules');
      const choices = opts.map((E, i) => ({ t: E.name, s: E.icon, c: TILES[i].c, f: TILES[i].f }));
      const got = await ask({ label: '🗳️ On joue à quoi ?', choices, ms: 15000, fixed: true, draw: (info, bar, loc) => scene.replaceChildren(final ? h('div.fete-final', '🔥 MANCHE FINALE · points doublés') : h('p.faint', '🗳️ Votez sur votre téléphone'), banner('On joue à quoi ?'), tilesGrid(choices), bar, info, loc) });
      if (!ctx.alive) return null;
      const votes = choices.map((_, i) => [...got].filter(([, a]) => a.k === i).map(([p]) => p));
      const top = Math.max(...votes.map((v) => v.length));
      const k = pickN(votes.map((v, i) => i).filter((i) => votes[i].length === top), 1)[0];
      pause('Regarde l’écran'); sfx.ok();
      scene.replaceChildren(banner(`${opts[k].icon} ${opts[k].name} !`), tilesGrid(choices, k, votes), votes.filter((v) => v.length === top).length > 1 ? h('p.muted', 'Égalité : le hasard a choisi 🎲') : '');
      opts.forEach((E, i) => { if (i !== k) rotate(TOUR, E.id, false); });
      await ctx.wait(2200);
      return ctx.alive ? opts[k].id : null;
    }

    const RUN = { race: raceGame, reflex: reflexGame, count: countGame, quiz: quizGame, fake: fakeGame, stroop: stroopGame, calc: calcGame, poll: pollGame, guess: guessGame, memo: memoGame, bomb: bombGame, chrono: chronoGame, balloon: balloonGame,
      gauge: gaugeGame, simon: simonGame, rhythm: rhythmGame, blind: blindCountGame, nerves: nervesGame, higher: higherGame, capital: capitalGame, film: emojiFilmGame, compare: compareGame, odd: oddGame, zoom: zoomGame, airs: airsGame, bruit: bruitGame, missing: missingGame, price: priceGame, measure: measureGame, year: yearGame, unique: uniqueGame, who: whoGame, mine: mineGame };
    const banner = (txt) => h('div.big-msg', { style: { textAlign: 'center' } }, txt);

    /** Attend ms, ou que le joueur 1 (ou le bouton de l'écran) passe à la suite. */
    const waitGo = (ms) => new Promise((res) => {
      const go = onGo = (p) => { if (!p || p === boss()) { onGo = null; res(); } };
      ctx.timeout(() => { if (onGo === go) go(null); }, ms);
    });
    /** Règles : elles restent affichées jusqu'à ce que le joueur 1 lance l'épreuve. */
    async function readRules(G, head, final) {
      let b = boss();
      const drawn = drawnRules(G.id, { players: [...players.values()], slow: slow(), jeu: G.jeu });
      const phones = [...players.values()].filter((p) => !p.local && !p.gone), played = h('div.fete-bonus-line');
      plays = []; bonusFor = bonusOn() && phones.length ? G : null;
      if (bonusFor) phones.forEach((p) => { p.fresh = null; });
      onBonus = () => played.replaceChildren(...(plays.length ? [h('span', plays.length > 1 ? `🤫 ${plays.length} bonus joués en secret` : '🤫 1 bonus joué en secret'), ...plays.map((x) => avatar(x.p, 34))] : [h('span', '🎁 Un bonus à jouer ? Choisis-le sur ton téléphone avant le départ.')]));
      if (bonusFor) onBonus();
      const pad = (who) => padState({ phase: 'ready', boss: who, bossName: b?.name, icon: G.icon, name: G.name, how: G.how, final, motion: G.motion, mic: G.mic });
      const hint = h('div.fete-boss');
      const launch = h('button.btn.btn-primary.btn-lg', { onclick: () => onGo?.(null) }, '▶ Lancer l’épreuve');
      const showBoss = () => hint.replaceChildren(...(b && !b.local ? [avatar(b, 56), h('span', `📱 ${b.name}, lance l’épreuve quand tout le monde a lu !`)] : [h('span', 'Tout le monde a lu ? C’est parti !')]));
      showBoss();
      // le joueur 1 a perdu son téléphone : le suivant prend le relais
      onGone = () => { if (b?.gone) { b = boss(); showBoss(); pad(b?.id); } };
      scene.replaceChildren(h('p.faint', head), final ? h('div.fete-final', '🔥 MANCHE FINALE · points doublés') : '', h('div.fete-title.anim-pop', h('span.ic', G.icon), banner(G.name), drawn?.tag ? h('span.chip', drawn.tag) : ''),
        withExample(G.id, drawn ? drawn.el : h('div.panel.fete-rules', h('div', G.how))),
        G.jeu ? h('p.muted.fete-same', '📱 Même partie pour tous, chacun sur son téléphone. La course est en direct ici !') : '', bonusFor ? played : '', hint, launch);
      sfx.go(); pad(b?.id); if (bonusFor) phones.forEach(sendHand);
      music('rules'); speak([G.name, ...(drawn ? drawn.lines : [G.how])]);
      let open = false, go;
      // le joueur 1 est parti chercher à boire : après 40 s, n'importe quel téléphone peut lancer
      ctx.timeout(() => { if (onGo !== go) return; open = true; hint.replaceChildren(h('span', '📱 Tout le monde peut lancer l’épreuve !')); pad('*'); }, 40000);
      await new Promise((res) => { go = onGo = (p) => { if (p && p !== b && !open) return; onGo = null; res(); }; });
      bonusFor = onBonus = onGone = null; music(null, 0.3); hush();
      // cible retirée pendant les règles : la carte est rendue
      plays.forEach((x) => { if (x.to?.out && !x.p.out) x.p.hand.push(x.id); });
      plays = plays.filter((x) => !x.p.out && !x.to?.out);
      const { hits, refund } = defend(plays);
      refund.forEach((x) => { x.p.hand.push(x.id); });
      plays = plays.filter((x) => !refund.includes(x));
      // farces : seulement pendant cette épreuve, sur le téléphone visé
      const fx = Object.fromEntries(hits.filter((x) => bonusOf(x.id).prank && x.how !== 'shield').map((x) => [x.to.id, [x.id, x.by.name]]));
      if (Object.keys(fx).length) net.send({ type: 'fx', fx });
      if (ctx.alive) sfx.ok();
      return hits;
    }
    const ranking = () => withPlaces([...players.values()].map((p) => ({ p, v: p.pts })));
    /** Score des équipes : total des membres, ramené à la même taille si une équipe a un joueur de moins. */
    const teamRanking = () => {
      const g = TEAMS.map((T, k) => ({ label: T.name, color: T.c, members: [...players.values()].filter((p) => p.team === k) })).filter((T) => T.members.length);
      const big = Math.max(...g.map((T) => T.members.length));
      return withPlaces(g.map((T) => ({ ...T, v: Math.round((T.members.reduce((n, p) => n + p.pts, 0) * big) / T.members.length) })));
    };
    const byTeam = (list) => TEAMS.map((T) => list.find((g) => g.label === T.name)).filter(Boolean);

    /** order : épreuves choisies à la main, ou vide pour une soirée minutée (vote ou hasard). mix : piocher dans order au lieu de tout jouer à la suite. */
    /** Après un rechargement : on laisse aux téléphones le temps de se reconnecter. */
    async function regroup() {
      const phones = [...players.values()].filter((p) => !p.local);
      if (!phones.length) return;
      padState({ phase: 'pause', text: '▶ La partie reprend !' }); net.send({ type: 'roll' });
      const list = h('div.players-list'), t0 = Date.now(); let go = false;
      scene.replaceChildren(banner('▶ La partie reprend !'), h('p.muted', 'Les téléphones se reconnectent tout seuls.'), h('div.panel', { style: { padding: '18px 22px', width: 'min(100%, 420px)' } }, list), h('button.btn.btn-primary.btn-lg', { onclick: () => { go = true; } }, 'Continuer sans attendre'));
      while (ctx.alive && !go && Date.now() - t0 < 20000 && phones.some((p) => !p.dev)) {
        list.replaceChildren(...phones.map((p) => h('div.player-row', { class: p.dev ? '' : 'gone' }, avatar(p, 34), h('b', { translate: 'no', style: { color: p.color, flex: 1, textAlign: 'left' } }, p.name), h('span', p.dev ? '🟢' : '⏳'))));
        await ctx.wait(300);
      }
      phones.forEach((p) => { if (!p.dev) setGone(p); });
      if (ctx.alive) await ctx.wait(600);
    }
    async function soiree(order, mix, from = null) {
      phase = 'play'; presence(); music(null); caster();
      if (from) { await regroup(); if (!ctx.alive) return; } else players.forEach((p) => { if (p.gone) players.delete(p.id); });
      if (!players.size) { phase = 'lobby'; presence(); return; }
      const teams = from ? from.teams : session.teams && players.size >= 4;
      session.sender.clear(); players.forEach(sendMini); // vignettes pas encore arrivées
      if (from) { order = from.order; pool = from.pool; }
      else {
        players.forEach((p) => { p.pts = 0; p.st = newStats(); p.hand = p.fresh = null; });
        removed.forEach((p) => { p.pts = 0; p.st = newStats(); p.hand = null; });
        order = order.filter((id) => { const E = epreuve(id); return E && enough(E); });
        pool = mix && order.length ? order : null; session.drawn = null; // la prochaine soirée aura un autre tirage
        if (mix) order = [];
        else if (!session.draw && fullSet(order)) {
          // toutes les épreuves : jamais deux fois le même déroulé, et d'abord celles qu'on n'a pas jouées depuis longtemps
          order = inTurn(order, 1);
        }
      }
      const manual = order.length > 0, done = from ? [...from.done] : [], uid = from?.uid || Math.random().toString(36).slice(2, 12),  t0 = Date.now() - (from?.spent || 0);
      let next = from?.next || null; // épreuve interrompue : elle recommence aux règles
      clock = () => Date.now() - t0;
      let far = !!from?.far; // au moins un écran à distance pendant la soirée
      const state = (id = null) => { far ||= !!(session.far && session.caster?.count); return { order, pool, done, teams, next: id, spent: clock(), uid, far }; };
      if (back?.stage === 'over' && from) { await finale(teams, done, uid, far); return; }
      const left = () => (manual ? Infinity : session.mins * 60_000 - (Date.now() - t0));
      let final = false;
      while (!final) {
        sweep(); letIn();
        final = manual ? done.length === order.length - 1 || left() < LAST_MS : left() < LAST_MS;
        const double = final && done.length > 0;
        keepGame('play', state(next));
        const id = next || (manual ? order[done.length] : session.vote ? await voteNext(done, double) : proposals(1, done)[0]);
        if (!ctx.alive) return;
        sweep();
        if (bonusOn()) players.forEach((p) => { if (!p.local && !p.gone && !p.hand) { p.hand = []; deal(p, START_HAND); } });
        next = null; keepGame('play', state(id)); rotate(TOUR, id);
        const G = epreuve(id); session.caster?.exact(TAILLE_FIXE.includes(id));
        const mins = Math.max(1, Math.round(left() / 60000));
        const head = manual ? (order.length > 1 ? `Épreuve ${done.length + 1} sur ${order.length}` : '') : double ? `Épreuve ${done.length + 1}` : `Épreuve ${done.length + 1} · encore ${mins} min environ`;
        if (double) { await enterFinal(); if (!ctx.alive) return; }
        let hits = await readRules(G, head, double); if (!ctx.alive) return;
        // il ne reste plus assez de joueurs pour cette épreuve : on passe à la suivante
        if (sweep() && G.min && players.size < G.min) { players.forEach((p) => plays.forEach((x) => { if (x.p === p) p.hand.push(x.id); })); plays = []; done.push(id); if (!manual) final = false; continue; }
        const absent = away();
        let { entries, note } = await (G.jeu ? jeuGame(G.jeu) : RUN[G.id]()); if (!ctx.alive) return;
        onLive = onTap = onPick = onNum = onScore = null;
        // retiré pendant l'épreuve : il disparaît du classement
        const out = (p) => !!p?.out;
        entries = entries.filter((e) => !out(e.p)); plays = plays.filter((x) => !out(x.p)); hits = hits.filter((x) => !out(x.by) && !out(x.to)); sweep();
        // parti avant le départ et jamais revenu : il ne marque pas
        entries = withPlaces(entries.map((e) => (absent.includes(e.p) && e.p.gone ? { ...e, v: null, detail: '📵 Absent' } : e)));
        const before = ranking();
        entries.forEach((e) => { e.gain = e.v == null ? 0 : Math.max(0, (entries.length >= CROWD ? 6 : 4) - e.place) * (double ? 2 : 1); });
        done.push(id);
        entries.forEach((e) => { if (!(absent.includes(e.p) && e.p.gone)) (e.p.st.did ||= []).push(done.length - 1); }); // jeux vraiment joués, pour les succès de chacun
        const won = entries.filter((e) => e.gain && e.place === 1).map((e) => e.p);
        const bonus = plays.length ? applyBonus({ plays, hits, gains: new Map(entries.map((e) => [e.p, e.gain])), bank: (p) => p.pts, winners: won }) : null;
        hits.forEach((x) => { if (x.how !== 'shield') x.by.st.hits++; });
        entries.forEach((e) => { e.p.pts += e.gain; e.p.st.places.push(e.v == null ? 0 : e.place); });
        // ceux qui n'ont pas marqué piochent un bonus ; si tout le monde a marqué, c'est le dernier
        if (bonusOn() && !final) { const low = entries.filter((e) => !e.gain); (low.length ? low : entries.filter((e) => e.place === entries[entries.length - 1].place)).forEach((e) => { if (e.p.hand && !e.p.gone) deal(e.p); }); }
        keepGame(final ? 'over' : 'play', state(), bonus?.delta || new Map());
        const sendResult = (list, b) => padState({ phase: 'result', rows: entries.map((e) => [e.p.id, e.v == null ? 0 : e.place, e.gain, e.p.pts, list.find((a) => a.p === e.p).place]), tie: won.length > 1, boss: boss()?.id, b });
        players.forEach(sendHand); sendResult(ranking());
        scene.replaceChildren(endScene({ G, entries, note, double })); scene.scrollTop = 0;
        won.length ? (sfx.win(), confetti()) : sfx.lose();
        speak([won.length === 1 ? `${won[0].name} gagne l’épreuve !` : won.length ? say('Ex æquo ! {0} gagnent l’épreuve !', names(won)) : 'Personne ne marque cette fois'], { named: won.length > 0 });
        await waitGo(calm(5000 + Math.min(entries.length, 10) * 450)); if (!ctx.alive) return;
        if (bonus) {
          bonus.delta.forEach((d, p) => { p.pts = Math.max(0, p.pts + d); });
          scene.replaceChildren(bonusScene(bonus.lines)); scene.scrollTop = 0; sfx.go();
          sendResult(ranking(), Object.fromEntries([...bonus.delta].filter(([, d]) => d).map(([p, d]) => [p.id, d])));
          await waitGo(calm(3600 + Math.min(bonus.lines.length * 1100, 9000))); if (!ctx.alive) return;
        }
        plays = [];
        const after = ranking();
        after.forEach((e) => { const r = e.p.st.ranks; if (r.length) e.p.st.climb = Math.max(...r) - e.place; r.push(e.place); });
        if (!final) {
          scene.replaceChildren(...standingsScene({ before, after, news: newsOf(before, after), teams: teams ? byTeam(teamRanking()) : null, height: ctx.stage.clientHeight / (Number(getComputedStyle(scene).zoom) || 1) - (teams ? 330 : 190) }));
          await waitGo(calm(5200)); if (!ctx.alive) return;
        }
      }
      await finale(teams, done, uid, far);
    }
    /** Rideau, projecteurs et joueurs en tête, juste avant la dernière épreuve. */
    async function enterFinal() {
      padState({ phase: 'pause', text: '🔥 Manche finale ! Regarde l’écran' });
      scene.replaceChildren(finalScene(ranking())); scene.scrollTop = 0;
      music(null, 0.3); drumRoll(); ctx.timeout(() => speak(['Manche finale !', 'Points doublés !']), 1300);
      await ctx.wait(calm(5600, 1.3));
    }
    /** Podium, classement complet avec titres drôles et image souvenir. */
    async function finale(teams, done, uid, far) {
      sweep(); phase = 'over'; session.caster?.exact(false); presence(); music(null); hush(); keepGame('over', { order: [], pool: null, done, teams, next: null, spent: 0, uid, far }); onLive = onTap = onPick = onNum = onScore = null;
      const solo = ranking().map((e) => ({ ...e, members: [e.p] }));
      const all = teams ? teamRanking() : solo;
      const groups = all.some((g) => g.v) ? all.filter((g) => g.v || teams) : all; // pas de podium à zéro point
      const top = groups.filter((g) => g.place === 1), winners = top.flatMap((g) => g.members);
      const [phrase, who] = teams ? (top.length > 1 ? ['Égalité parfaite entre les deux équipes !', ''] : ['{0} gagne la soirée !', top[0].label]) : winners.length > 1 ? ['Ex æquo ! {0} gagnent la soirée !', names(winners)] : ['{0} gagne la soirée !', winners[0].name];
      const headline = say(phrase, tr(who));
      const titles = awards([...players.values()], winners);
      padState({ phase: 'pause', text: '🏆 Le podium ! Regarde l’écran' });
      const { box, reveal } = podium(groups, (ms) => ctx.wait(ms));
      const head = banner('🏆 Et le podium est…');
      scene.replaceChildren(head, box); scene.scrollTop = 0;
      await ctx.wait(900); await reveal(); if (!ctx.alive) return;
      head.textContent = headline; music('podium'); speak([headline], { named: true });
      // le podium se range à gauche (ou en haut) et laisse la place au classement complet
      const bar = h('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' } });
      const full = finalRanking({ ranked: solo, titles, teams, height: scene.clientHeight }), from = box.getBoundingClientRect();
      scene.append(h('div.fete-over', h('div.side', box, bar), full.box));
      const to = box.getBoundingClientRect();
      box.animate([{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: 'none' }], { duration: 500, easing: 'ease-out' });
      let url = null;
      const pic = souvenir({ groups, ranked: solo, titles, headline }).then((c) => {
        url = shrink(c, 1080, 0.86);
        // version plus légère envoyée aux téléphones, pour l'enregistrer ou la partager
        if ([...players.values()].some((p) => !p.local)) session.sender.send('souvenir-' + Date.now(), shrink(c, 760, 0.72));
      }).catch((e) => console.error(e));
      const rows = solo.map((e) => [e.p.id, e.place, titles.get(e.p).icon, titles.get(e.p).title, e.v]);
      padState({ phase: 'end', rows, phrase, who, won: winners.map((p) => p.id), uid, far, games: done, did: Object.fromEntries([...players.values()].map((p) => [p.id, p.st.did || []])) });
      await ctx.wait(full.ms); if (!ctx.alive) return;
      await pic; if (!ctx.alive) return;
      const finish = () => { stopParty(snap); snap = null; ctx.end({ emoji: teams && top.length === 1 ? (top[0].label === TEAMS[0].name ? '🔴' : '🔵') : winners[0].photo ? avatar(winners[0], 88) : winners[0].emoji, title: headline, display: '🏆', label: `${players.size} joueur${players.size > 1 ? 's' : ''} · ${done.length} épreuve${done.length > 1 ? 's' : ''}`, win: true, multi: true, feteUid: uid, extra: url ? souvenirCard(url) : null }); };
      bar.append(h('button.btn.btn-primary.btn-lg', { onclick: finish }, '📸 Image souvenir et suite'));
    }
    /** Résultat d'une épreuve. val(p) : plus grand = mieux, égal = ex æquo, null = aucun point ; detail(p) : texte affiché. */
    const fin = (val, detail, note = '') => ({ entries: withPlaces([...players.values()].map((p) => ({ p, v: val(p) ?? null, detail: detail(p) }))), note });
    /** Résultat d'un total de points : zéro ou moins ne rapporte rien. */
    const finScore = (score, detail = (p, n) => ptsTxt(n), note) => fin((p) => ((score.get(p) || 0) > 0 ? score.get(p) : null), (p) => detail(p, score.get(p) || 0), note);
    /** Bonne réponse, pour les titres de fin de soirée (t : temps de réponse en ms). */
    const nailed = (p, t) => { p.st.right++; p.st.time += t; };
    /** Joueurs qui ont trouvé, du plus rapide au plus lent, avec leurs points. */
    const found = (list, gain) => (list.length ? chips(list.map(([p, a], i) => chip(p, `${i === 0 && list.length > 1 ? '⚡ ' : ''}${gain ? gain(p, a, i) : ''}`))) : h('p', 'Personne n’a trouvé 😅'));
    const slow = () => session.pace === 'slow';
    /** Temps de réponse : un peu plus long en famille, beaucoup plus en rythme tranquille. */
    const paced = (ms) => Math.round(ms * (slow() ? 2.4 : session.mood === 'family' ? 1.35 : 1));
    /** Durées d'affichage et d'animation : allongées en rythme tranquille seulement. */
    const calm = (ms, k = 1.6) => (slow() ? Math.round(ms * k) : ms);
    const rows = (list, val) => h('div.fete-list', { class: list.length >= CROWD ? 'wide' : '' }, list.map((p) => h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '10px', padding: '8px 12px', borderRadius: '12px', background: 'rgba(255,255,255,.05)' } }, h('span', { style: { display: 'flex', gap: '10px', alignItems: 'center' } }, avatar(p, 32), h('span', p.name)), h('b', val(p)))));
    const timerBar = (ms) => { const bar = h('div', { style: { height: '100%', width: '100%', background: 'linear-gradient(90deg,#7c5cff,#00d1b2)', borderRadius: '8px' } }); bar.animate([{ width: '100%' }, { width: '0%' }], { duration: ms, easing: 'linear', fill: 'forwards' }); return h('div', { style: { width: 'min(90vw,640px)', height: '10px', borderRadius: '8px', background: 'rgba(255,255,255,.08)', overflow: 'hidden' } }, bar); };
    /** Qui a déjà répondu : le compte, et chaque joueur (photo ou personnage) qui s'allume dès sa réponse. */
    const answered = (got, due = () => [...players.values()].filter((p) => !p.gone)) => {
      const txt = h('span', ''), who = new Map(due().map((p) => [p, avatar(p, players.size >= CROWD ? 30 : 40)]));
      const update = () => { txt.textContent = `Réponses : ${got.size}/${due().length || 1}`; who.forEach((el, p) => el.classList.toggle('in', got.has(p))); };
      update();
      return { el: h('div.fete-answered.faint', txt, [...who.values()]), update };
    };

    /**
     * Pose une question à choix. Résout avec Map joueur -> {k, t} (k : réponse, ou tableau si count > 1 ; t : ms).
     * only : seuls ces joueurs répondent (out : texte affiché sur le téléphone des autres, par id).
     * labels : question propre à certains joueurs, par id ; cut : réponses impossibles, par id (ou '*' pour tous) ; cols > 2 : grille serrée.
     * tries : essais déjà faits, par id (essais.js) : le téléphone montre les siens et les couleurs qu'il est en train de choisir.
     * draw(info) affiche la scène ; info est mis à jour à chaque réponse.
     */
    /** Joker : numéros de mauvaises réponses à cacher sur le téléphone du joueur, { idJoueur: [k, k] }. */
    const jokers = (n, good) => (good == null || n < 4 ? {} : Object.fromEntries(plays.filter((x) => x.id === 'joker').map((x) => [x.p.id, shuffle([...Array(n).keys()].filter((k) => k !== good)).slice(0, 2)])));
    /** Texte des téléphones qui ne jouent pas ce tour : { id: texte } pour tous sauf list. */
    const except = (list, text = 'Regarde l’écran') => Object.fromEntries([...players.values()].filter((p) => !list.includes(p)).map((p) => [p.id, text]));
    function ask({ label, choices, ms, count = 1, cols = 2, fixed = false, good = null, only = null, out = only ? except(only) : undefined, labels, cut, cue, tries, draw }) {
      ms = fixed ? calm(ms) : paced(ms);
      const due = () => (only || [...players.values()]).filter((p) => !p.gone); // ceux dont on attend la réponse
      return new Promise((res) => {
        const got = new Map(), seqs = new Map(), t0 = performance.now(), q = ++qNow;
        settled = (p) => got.has(p);
        const info = answered(got, due);
        draw(info.el, timerBar(ms), localChoices(choices.map((c, i) => ({ ...c, s: c.s || c.t, k: c.k ?? i })).filter((c) => !cut?.['*']?.includes(c.k)), only));
        const wait = due(), some = only && wait.length < [...players.values()].filter((p) => !p.gone).length && wait.length <= 8;
        padState({ cue: cue ?? [REPONDS, false, some ? wait : null], phase: 'choose', q, label, out, count, cols, tries, slow: slow(), labels, cut: cut || jokers(choices.length, good), choices: choices.map((c, i) => ({ k: c.k ?? i, t: c.t, c: c.c, f: c.f, s: c.s, p: c.p })) });
        let over = false;
        const finish = () => { if (over) return; over = true; onPick = settled = recheck = null; res(got); };
        const check = recheck = () => { const l = due(); if (l.length && l.every((p) => got.has(p))) ctx.timeout(finish, 400); };
        onPick = (p, k, i) => {
          if (got.has(p) || (only && !only.includes(p)) || cut?.['*']?.includes(k) || cut?.[p.id]?.includes(k)) return;
          if (count > 1) { const s = i === 0 ? [] : seqs.get(p) || []; s.push(k); // i = 0 : il recommence sa suite (téléphone reconnecté)
            seqs.set(p, s); if (s.length < count) return; k = s; }
          got.set(p, { k, t: (performance.now() - t0) * (p.help ? 0.5 : 1) }); sfx.tick(); // coup de pouce : son temps compte moitié moins
          info.update(); check();
        };
        ctx.timeout(finish, ms);
      });
    }
    function askNumber({ label, unit, ms, labels, only = null, cue, draw }) {
      ms = paced(ms);
      const due = () => (only || [...players.values()]).filter((p) => !p.gone);
      return new Promise((res) => {
        const got = new Map(), q = ++qNow;
        settled = (p) => got.has(p);
        const info = answered(got, due);
        draw(info.el, timerBar(ms), localNumbers());
        padState({ cue, phase: 'number', q, label, unit, labels });
        let over = false;
        const finish = () => { if (over) return; over = true; onNum = settled = recheck = null; res(got); };
        const check = recheck = () => { const l = due(); if (l.length && l.every((x) => got.has(x))) ctx.timeout(finish, 400); };
        onNum = (p, v) => { if (got.has(p) || (only && !only.includes(p))) return; got.set(p, v); sfx.tick(); info.update(); check(); };
        ctx.timeout(finish, ms);
      });
    }
    /** Estimations, de la plus proche à la plus lointaine : [joueur, valeur, points]. +3, +2, +1, et +2 si c'est pile ; à égale distance, mêmes points. */
    const closest = (got, answer) => withPlaces([...got].map(([p, n]) => ({ p, n, v: -Math.abs(n - answer) }))).map((e) => [e.p, e.n, Math.max(0, 4 - e.place) + (e.v ? 0 : 2)]);
    /** cue : consigne du grand écran quand le téléphone montre un secret (fete-regard.js). */
    const pause = (text, per, cue) => padState({ cue, phase: 'pause', text, per });
    /** Points pour une bonne réponse : 500 + bonus de vitesse jusqu'à 500 (rythme tranquille : toujours 1000). */
    const speedPts = (t, ms) => slow() ? 1000 : 500 + Math.round(500 * Math.max(0, 1 - t / paced(ms)));
    const qText = (txt, size = 34) => h('div', { style: { fontSize: `clamp(22px,4.5vw,${size}px)`, fontWeight: 800, textAlign: 'center', maxWidth: '900px', lineHeight: 1.2 } }, txt);
    /** Réponses en 2 colonnes, dans le même ordre et les mêmes couleurs que sur les téléphones. by[i] : joueurs qui ont choisi i. */
    const tilesGrid = (choices, good = null, by = null) => h('div.fete-tiles', { class: choices.length > 8 ? 'many crowd' : choices.length > 4 ? 'many' : '' },
      choices.map((c, i) => h('div.fete-tile', { class: good == null ? '' : good === i ? 'good' : 'off', style: { background: c.c, color: c.f || '' } }, c.s && c.s !== c.t ? h('span.s', c.s) : '', h('span', c.t),
        by?.[i]?.length ? h('span', { style: { display: 'flex', gap: '4px', flexWrap: 'wrap', justifyContent: 'center' } }, by[i].map((p) => avatar(p, good == null && choices.length <= 8 ? 48 : 34))) : '')));
    /** Qui a choisi quoi, pour l'affichage de la réponse. */
    const byChoice = (got, n) => Array.from({ length: n }, (_, i) => [...got].filter(([, a]) => a.k === i).map(([p]) => p));
    /** Épreuve générique de questions à choix (quiz, vrai/fake, calcul). */
    async function quizRounds({ title, items, ms, reveal = 2600, scene: view }) {
      const score = new Map(), hits = new Map();
      for (let r = 0; r < items.length; r++) {
        const it = items[r];
        const got = await ask({ label: `${title} ${r + 1}/${items.length}`, choices: it.choices, good: it.good, ms, draw: (info, bar, loc) => scene.replaceChildren(h('p.faint', `${title} · ${r + 1} sur ${items.length}`), view(it.q), tilesGrid(it.choices), bar, info, loc) });
        if (!ctx.alive) return [];
        const right = [...got].filter(([, a]) => a.k === it.good).sort((a, b) => a[1].t - b[1].t);
        right.forEach(([p, a]) => { score.set(p, (score.get(p) || 0) + speedPts(a.t, ms)); hits.set(p, (hits.get(p) || 0) + 1); nailed(p, a.t); });
        pause('Regarde l’écran');
        right.length ? sfx.ok() : sfx.bad();
        scene.replaceChildren(view(it.q, it.good), tilesGrid(it.choices, it.good, byChoice(got, it.choices.length)), it.why ? h('p.muted', { style: { textAlign: 'center', maxWidth: '640px' } }, it.why) : '',
          found(right, (p, a) => `+${speedPts(a.t, ms)}`));
        await ctx.wait(calm(it.why ? reveal + 1200 : reveal)); if (!ctx.alive) return [];
      }
      return finScore(score, (p, n) => `${hits.get(p) || 0}/${items.length} justes · ${ptsTxt(n)}`);
    }

    // 🧠 Quiz express
    async function quizGame() {
      const items = pickNew('quiz', QS, 5).map(([q, ...ans]) => { const order = shuffle([0, 1, 2, 3]); return { q, good: order.indexOf(0), choices: order.map((j, i) => ({ t: ans[j], ...TILES[i] })) }; });
      return quizRounds({ title: '🧠 Quiz', items, ms: 14000, scene: (q) => pupitre('quiz', q) });
    }
    // 🕵️ Vrai ou Fake
    async function fakeGame() {
      const items = pickNew('vrai-ou-fake', FACTS, 6).map(([q, truth, why]) => ({ q, why, good: truth ? 0 : 1, choices: [{ t: 'Vrai', s: '✅', c: VERT }, { t: 'Fake', s: '❌', c: ROUGE }] }));
      return quizRounds({ title: '🕵️ Vrai ou Fake', items, ms: 10000, reveal: 2400, scene: (q, good) => gazette(q, good == null ? null : good === 0) });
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
        return { q: `${q} = ?`, good: vals.indexOf(a), choices: vals.map((v, i) => ({ t: String(v), ...TILES[i] })) };
      });
      return quizRounds({ title: '➕ Calcul', items, ms: 9000, reveal: 1800, scene: (q) => pupitre('calc', q) });
    }
    // 🎨 Couleur piège (effet Stroop)
    async function stroopGame() {
      const score = new Map(), ROUNDS = 8, ms = 5000;
      for (let r = 0; r < ROUNDS; r++) {
        const four = pickN(INKS, 4);
        const ink = four[rnd(0, 3)];
        const word = pickN(INKS.filter((c) => c !== ink), 1)[0];
        const choices = four.map(([t, c, f]) => ({ t, c, f, s: '' }));
        const good = four.indexOf(ink);
        const got = await ask({ label: '🎨 Couleur de l’ENCRE ?', choices, ms, draw: (info, bar, loc) => scene.replaceChildren(h('p.faint', `🎨 Manche ${r + 1} sur ${ROUNDS} · touchez la couleur de l’ENCRE`), chevalet(word[0], ink[1]), tilesGrid(choices.map((c) => ({ ...c, t: c.t }))), bar, info, loc) });
        if (!ctx.alive) return [];
        const right = [...got].filter(([, a]) => a.k === good).sort((x, y) => x[1].t - y[1].t);
        right.forEach(([p, a], i) => { score.set(p, (score.get(p) || 0) + (i === 0 && !slow() ? 3 : 2)); nailed(p, a.t); });
        [...got].filter(([, a]) => a.k !== good).forEach(([p]) => score.set(p, (score.get(p) || 0) - 1));
        pause('Regarde l’écran');
        scene.replaceChildren(chevalet(word[0], ink[1], `C’était ${ink[0]} !`), found(right, (p, a, i) => (i === 0 && !slow() ? '+3' : '+2')));
        right.length ? sfx.ok() : sfx.bad();
        await ctx.wait(calm(1900)); if (!ctx.alive) return [];
      }
      return finScore(score);
    }
    // 🗳️ Majorité : on marque en votant comme le plus grand nombre
    async function pollGame() {
      const score = new Map(), ms = 12000;
      const qs = session.mood === 'friends' ? shuffle([...pickNew('fete:sondage-amis', POLLS_FRIENDS, 2), ...pickNew('majorite', POLLS, 2)]) : pickNew('majorite', POLLS, 4);
      for (let r = 0; r < qs.length; r++) {
        const [q, opts] = qs[r];
        const choices = opts.map((t, i) => ({ t, ...TILES[i] }));
        const got = await ask({ label: `🗳️ ${q}`, choices, ms, draw: (info, bar, loc) => scene.replaceChildren(h('p.faint', `🗳️ Question ${r + 1} sur ${qs.length} · votez comme la majorité !`), pupitre('poll', q), tilesGrid(choices), bar, info, loc) });
        if (!ctx.alive) return [];
        const votes = choices.map((_, i) => [...got.values()].filter((a) => a.k === i).length);
        const top = Math.max(...votes);
        const winners = top > 0 ? votes.map((v, i) => (v === top ? i : -1)).filter((i) => i >= 0) : [];
        got.forEach((a, p) => { if (winners.includes(a.k)) score.set(p, (score.get(p) || 0) + 1); });
        pause('Regarde l’écran'); sfx.ok();
        scene.replaceChildren(qText(q, 34), depouillement(choices, byChoice(got, choices.length), winners),
          h('p.muted', winners.length ? 'La majorité marque 1 point.' : 'Personne n’a voté !'));
        await ctx.wait(calm(3200)); if (!ctx.alive) return [];
      }
      return finScore(score, (p, n) => `${n} fois avec la majorité`);
    }
    // 🔢 Combien ? : estimation d'un nombre d'objets vus 4 secondes
    async function guessGame() {
      const score = new Map(), ROUNDS = 3;
      for (let r = 0; r < ROUNDS; r++) {
        const n = rnd(12 + r * 10, 30 + r * 18), em = pickNew('fete:compter', COUNT_EMOJI, 1)[0];
        const decoys = r > 0 ? rnd(4, 10) : 0, decoy = pickN(COUNT_EMOJI.filter((e) => e !== em), 1)[0];
        const field = guessField(em);
        const items = shuffle([...Array(n).fill(em), ...Array(decoys).fill(decoy)]);
        items.forEach((e) => field.append(h('span', { style: { position: 'absolute', left: rnd(2, 92) + '%', top: rnd(2, 86) + '%', fontSize: '30px', transform: `rotate(${rnd(-30, 30)}deg)` } }, e)));
        pause(`👀 Compte les ${em} !`);
        scene.replaceChildren(h('p.faint', `🔢 Manche ${r + 1} sur ${ROUNDS}`), banner(`Combien de ${em} ?${decoys ? ` (pas les ${decoy})` : ''}`), field);
        await ctx.wait(calm(4000)); if (!ctx.alive) return [];
        field.replaceChildren(h('div', { style: { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: '90px' } }, '🙈'));
        const got = await askNumber({ label: `Combien de ${em} ?`, ms: 15000, draw: (info, bar, loc) => scene.replaceChildren(banner(`Combien de ${em} ?`), field, bar, info, loc) });
        if (!ctx.alive) return [];
        const ranked = closest(got, n);
        ranked.forEach(([p, , pts]) => score.set(p, (score.get(p) || 0) + pts));
        pause('Regarde l’écran'); sfx.ok();
        field.replaceChildren(); items.forEach((e) => field.append(h('span', { style: { position: 'absolute', left: rnd(2, 92) + '%', top: rnd(2, 86) + '%', fontSize: '30px', opacity: e === em ? 1 : 0.2 } }, e)));
        scene.replaceChildren(banner(`Il y en avait ${n} ${em}`), rows(ranked.map(([p]) => p), (p) => `${got.get(p)} ${got.get(p) === n ? '🎯' : `(${got.get(p) > n ? '+' : ''}${got.get(p) - n})`}`), h('p.faint', 'Le plus proche +3, puis +2, +1 · pile juste +2 bonus'));
        await ctx.wait(calm(3800)); if (!ctx.alive) return [];
      }
      return finScore(score);
    }
    // 🧩 Mémoire flash : refaire une suite de couleurs
    async function memoGame() {
      const score = new Map();
      for (let r = 0; r < 3; r++) {
        const len = 4 + r, seq = Array.from({ length: len }, () => rnd(0, 3));
        const big = h('div', { style: { width: 'min(60vw,300px)', aspectRatio: '1', borderRadius: '40px', background: 'rgba(255,255,255,.06)', display: 'grid', placeItems: 'center', fontSize: 'min(30vw,150px)' } });
        pause('👀 Mémorise la suite sur l’écran !');
        scene.replaceChildren(h('p.faint', `🧩 Manche ${r + 1} sur 3 · ${len} couleurs`), banner('Mémorisez !'), big);
        await ctx.wait(calm(1200));
        for (const k of seq) {
          big.textContent = MEMO[k].t; big.style.background = MEMO[k].c; big.style.color = MEMO[k].f; sfx.tick();
          await ctx.wait(calm(700)); if (!ctx.alive) return [];
          big.textContent = ''; big.style.background = 'rgba(255,255,255,.06)'; await ctx.wait(calm(220));
        }
        const ms = 6000 + len * 1500;
        const got = await ask({ label: `🧩 Refais la suite (${len})`, choices: MEMO.map((m) => ({ t: m.t, c: m.c, f: m.f, s: m.t })), ms, count: len, draw: (info, bar, loc) => scene.replaceChildren(banner(`À vous ! Refaites les ${len} couleurs`), tilesGrid(MEMO.map((m) => ({ t: '', s: m.t, c: m.c, f: m.f }))), bar, info, loc) });
        if (!ctx.alive) return [];
        const ok = [...got].filter(([, a]) => a.k.every((k, i) => k === seq[i])).sort((x, y) => x[1].t - y[1].t);
        ok.forEach(([p], i) => { score.set(p, (score.get(p) || 0) + len + (i === 0 && !slow() ? 2 : 0)); });
        pause('Regarde l’écran'); ok.length ? sfx.ok() : sfx.bad();
        scene.replaceChildren(banner('La bonne suite'), h('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' } }, seq.map((k) => h('span', { style: { width: '72px', height: '72px', borderRadius: '18px', display: 'grid', placeItems: 'center', fontSize: '38px', background: MEMO[k].c, color: MEMO[k].f } }, MEMO[k].t))),
          ok.length ? found(ok, (p, a, i) => `+${len + (i === 0 && !slow() ? 2 : 0)}`) : h('p', 'Personne n’a réussi 😅'));
        await ctx.wait(calm(3000)); if (!ctx.alive) return [];
      }
      return finScore(score);
    }
    // 💣 Patate chaude : la bombe explose dans les mains de quelqu'un, il est éliminé
    async function bombGame() {
      const out = [], start = here(), decor = bombScene(start);
      let alive = [...start];
      while (alive.length > 1) {
        let holder = alive[rnd(0, alive.length - 1)];
        const who = h('div.big-msg', { style: { textAlign: 'center' } });
        const sendPad = () => padState({ phase: 'play', label: '😅 Ouf, pas toi… pour l’instant', per: { [holder.id]: '💣 TU AS LA BOMBE ! TAPE !' } });
        const paint = () => { who.replaceChildren(...mix('{0} {1} a la bombe !', ...faceOf(holder, 72))); who.style.color = holder.color; decor.give(holder); };
        scene.replaceChildren(h('p.faint', `💣 Encore ${alive.length} en jeu`, out.length ? [' · éliminés : ', faces(out)] : ''), decor.el, who, localPads());
        decor.again(); paint(); sendPad();
        // à beaucoup de joueurs, les mèches sont plus courtes pour que l'épreuve ne traîne pas
        let got = 0; // instant où le porteur actuel a reçu la bombe
        const fuse = calm(6000 + Math.random() * 7000, 1.3) * Math.min(1, 7 / (start.length - 1));
        await new Promise((res) => {
          onTap = (p) => {
            if (p !== holder) return;
            const others = alive.filter((q) => q !== holder);
            holder = others[rnd(0, others.length - 1)]; got = performance.now(); sfx.pop(); paint(); sendPad();
          };
          // coup de pouce : la bombe n'explose pas à peine reçue
          ctx.timeout(() => { if (holder.help && performance.now() - got < 1500) ctx.timeout(res, 1500); else res(); }, fuse);
        });
        onTap = null; if (!ctx.alive) return [];
        out.push(holder); alive = alive.filter((q) => q !== holder);
        sfx.bad(); vibrate(200); pause(`💥 ${holder.name} a explosé !`);
        holder.st.outs++; decor.boom(holder); who.replaceChildren(...mix('{0} {1} a explosé !', ...faceOf(holder, 72)));
        await ctx.wait(alive.length >= 6 ? 1500 : 2400); if (!ctx.alive) return [];
      }
      return fin((p) => (alive.includes(p) ? 100 : out.indexOf(p) + 1 || null), (p) => (alive.includes(p) ? '🛡️ survivant' : `💥 explosion n° ${out.indexOf(p) + 1}`));
    }
    // ⏱️ 10 secondes pile
    async function chronoGame() {
      const TARGET = 10000;
      const stops = new Map();
      const watch = watchScene([...players.values()]);
      const info = h('p.faint', '');
      scene.replaceChildren(banner('⏱️ Tapez à 10,00 s'), watch.el, info, localPads());
      padState({ phase: 'countdown' });
      await ctx.countdown(); if (!ctx.alive) return [];
      const t0 = performance.now();
      padState({ phase: 'play', label: '⏱️ Tape à 10 secondes !' });
      let raf = 0;
      const tick = () => { const t = performance.now() - t0; watch.set(t < 3000 ? t / 1000 : null); raf = requestAnimationFrame(tick); };
      tick(); ctx.onCleanup(() => cancelAnimationFrame(raf));
      await new Promise((res) => {
        onTap = (p, age) => { if (stops.has(p)) return; stops.set(p, performance.now() - age - t0); watch.done(p); sfx.tick(); info.textContent = `${stops.size}/${present()} ont tapé`; if (allIn(stops)) ctx.timeout(res, 500); };
        ctx.timeout(res, 18000);
      });
      cancelAnimationFrame(raf); onTap = null; if (!ctx.alive) return [];
      const err = (p) => (stops.has(p) ? Math.abs(stops.get(p) - TARGET) : Infinity);
      return fin((p) => (stops.has(p) ? -Math.round(err(p) / 10) : null), (p) => (stops.has(p) ? `${(stops.get(p) / 1000).toFixed(2).replace('.', ',')} s ${err(p) < 100 ? '🎯' : ''}` : 'pas tapé'), 'Il fallait taper à 10,00 s');
    }
    // 📱 Jeu du catalogue : chaque téléphone joue la même partie (même graine), le grand écran montre la course des scores en direct
    async function jeuGame(g) {
      const r = Math.random().toString(36).slice(2, 8), seed = (Math.random() * 2 ** 31) | 0, mode = soloMode(g), diff = ECART.includes(g.id);
      const all = [...players.values()], remote = all.filter((p) => !p.local && !p.gone), res = new Map(), run = new Map();
      if (!remote.length) {
        scene.replaceChildren(h('div', { style: { fontSize: '70px' } }, g.emoji), banner(g.title), h('p.muted', 'Ce jeu se joue sur les téléphones : aucun téléphone n’est connecté, on passe.'));
        await ctx.wait(2500); return fin(() => null, () => '');
      }
      const ms = calm(limitOf(durMs(g) / 1000, DUREE[g.id]), 1.5);
      padState({ phase: 'countdown', cue: cueOf({ phase: 'jeu' }) });
      scene.replaceChildren(h('div', { style: { fontSize: '70px' } }, g.emoji), banner('📱 À vos téléphones !'));
      await ctx.countdown(); if (!ctx.alive) return [];
      const live = directScene({ icon: g.emoji, title: g.title, players: all.filter((p) => !p.local), ms, diff, mood: moodOf(FAMILIES.find(([, l]) => l.includes(g.id))?.[0]) });
      let finish = () => {};
      scene.replaceChildren(live.el, h('button.btn.btn-sm.btn-ghost', { onclick: () => finish() }, 'Voir les résultats maintenant'));
      ctx.onCleanup(live.stop); music('rules');
      const end = performance.now() + ms, state = { phase: 'jeu', game: g.id, r, seed, deal: nextDeal(g.id), mode, ms };
      padState(state);
      // un téléphone qui revient reçoit le temps qui reste, pas le temps du départ
      const clockLeft = ctx.interval(() => { if (lastPad?.r === r) lastPad.ms = Math.max(0, end - performance.now()); }, 1000);
      let lower = !!g.lowerIsBetter;
      /** Jeu où il faut le plus petit résultat : ceux qui ont fini d'abord, puis les autres selon leur avancement. */
      const value = (p) => { const f = res.get(p); if (f && !f.quit) return lower ? 1e6 - f.score : f.score; const l = run.get(p); return l ? l.v : null; };
      await new Promise((resolve) => {
        let over = false;
        finish = () => { if (over) return; over = true; onScore = onLive = onGone = null; resolve(); };
        const check = () => { if (remote.every((q) => q.gone || res.has(q))) ctx.timeout(finish, 1200); };
        onGone = check;
        onLive = (p, m) => { if (res.has(p) || !Number.isFinite(m.v)) return; const t = String(m.t ?? m.v).slice(0, 16); run.set(p, { v: m.v, t }); live.set(p, m.v, t); };
        onScore = (p, m) => {
          if (m.round !== r || res.has(p)) return;
          const score = m.score == null || !Number.isFinite(Number(m.score)) ? null : Number(m.score);
          if (m.lower) lower = true;
          if (m.quit || score == null) { res.set(p, { quit: true }); const l = run.get(p); live.end(p, l?.v ?? null, l?.t ?? '–', '🏳️'); } // il garde les points déjà gagnés
          else { res.set(p, { score, t: String(m.display ?? score).slice(0, 24) }); sfx.ok(); live.end(p, value(p), res.get(p).t); }
          check();
        };
        ctx.timeout(finish, ms + 900); // le dernier score envoyé a le temps d'arriver
      });
      clearInterval(clockLeft); live.stop(); music(null);
      if (!ctx.alive) return [];
      pause('⏱️ Terminé ! Regarde l’écran'); sfx.go();
      await ctx.wait(calm(1400)); if (!ctx.alive) return [];
      return fin((p) => { const v = value(p); return v == null || (!diff && v <= 0) ? null : v; }, (p) => { const f = res.get(p); return f && !f.quit ? f.t : run.get(p)?.t ?? (p.local ? '📱 il faut un téléphone' : '–'); });
    }
    // 🎈 Ballon gourmand : 3 manches, le même point d'éclatement secret pour tout le monde (aucun ballon « malchanceux »).
    // Le ballon tremble quand la limite approche. Sans tap pendant un moment, il est noué : inutile d'attendre que les autres éclatent.
    async function balloonGame() {
      const ROUNDS = 3, score = new Map();
      for (let r = 0; r < ROUNDS; r++) {
        const limit = rnd(12, 26), warn = limit - rnd(3, 6), max = calm(12000);
        const hold = (p) => calm(p.help ? 3500 : 2200);
        const st = new Map([...players.values()].map((p) => [p, { n: 0, pop: false, tied: false, at: 0 }])), fair = balloonScene([...st.keys()]);
        const open = (s) => !s.pop && !s.tied;
        const note = h('p.muted', { style: { textAlign: 'center' } }, 'Même limite secrète pour tous. S’il tremble, il va bientôt éclater !');
        const pads = () => padState({ phase: 'play', label: '🎈 Tape pour gonfler… arrête-toi à temps !', per: Object.fromEntries([...st].filter(([, s]) => !open(s)).map(([p, s]) => [p.id, s.pop ? '💥 Éclaté !' : '🪢 Ballon noué !'])) });
        scene.replaceChildren(h('p.faint', `🎈 Manche ${r + 1} sur ${ROUNDS}`), banner('🎈 Gonflez… mais pas trop !'), fair.el, note, localPads());
        padState({ phase: 'countdown' });
        await ctx.countdown(); if (!ctx.alive) return [];
        pads();
        const t0 = performance.now();
        onTap = (p) => {
          const s = st.get(p); if (!s || !open(s)) return;
          s.n++; s.at = performance.now() - t0;
          if (s.n > limit) {
            s.pop = true; p.st.outs++; fair.pop(p); fair.note(p, 'éclaté'); sfx.bad(); pads();
          } else {
            fair.grow(p, s.n); sfx.tick();
            if (s.n >= warn) fair.shake(p, true);
          }
        };
        for (;;) {
          await ctx.wait(100); if (!ctx.alive) return [];
          const now = performance.now() - t0; let tied = false;
          st.forEach((s, p) => {
            // premier tap : un peu plus de temps pour se lancer
            if (open(s) && (p.gone || now >= max || now - s.at > hold(p) + (s.n ? 0 : 2000))) { s.tied = tied = true; fair.shake(p, false); fair.note(p, '🪢 noué'); }
          });
          if (tied) pads();
          if (![...st.values()].some(open)) break;
        }
        onTap = null;
        // la taille n'est révélée qu'ici ; chaque manche vaut 100 points au plus
        st.forEach((s, p) => {
          const pts = s.pop ? 0 : Math.round((s.n / limit) * 100);
          score.set(p, (score.get(p) || 0) + pts);
          fair.note(p, s.pop ? '💥 0 pt' : `${s.n === limit ? '🎯 ' : ''}${s.n} → ${pts} pts`);
        });
        note.textContent = `La limite était de ${limit} pour tout le monde`;
        pause('Regarde l’écran'); sfx.ok();
        await ctx.wait(calm(3000)); if (!ctx.alive) return [];
      }
      return finScore(score);
    }

    // 🚀 Course : premier à GOAL taps
    async function raceGame() {
      players.forEach((p) => (p.pos = 0));
      const finished = [], space = raceScene([...players.values()]);
      scene.replaceChildren(banner(`Tapez ! Premier à ${GOAL}`), space.el, localPads());
      padState({ phase: 'countdown' });
      await ctx.countdown(); if (!ctx.alive) return [];
      padState({ phase: 'play', label: '🚀 TAPE !' });
      return new Promise((res) => {
        onTap = (p) => { if (finished.includes(p)) return; p.pos = Math.min(GOAL, p.pos + (p.help ? 1.6 : 1)); sfx.tick(); space.set(p, p.pos / GOAL); if (p.pos >= GOAL) { finished.push(p); if (finished.length === 1) { sfx.win(); ctx.timeout(done, 1500); } } };
        const done = () => { onTap = null; res(fin((p) => (finished.includes(p) ? 1000 - finished.indexOf(p) : p.pos || null), (p) => (finished.includes(p) ? '🏁 arrivé' : `${Math.floor(p.pos)} / ${GOAL}`))); };
      });
    }

    // ⚡ Réflexe : le premier à taper après le vert gagne la manche, le premier à 3 manches gagnées gagne le jeu
    async function reflexGame() {
      const wins = new Map([...players.values()].map((p) => [p, 0])), bestMs = new Map(), GOAL_WINS = 3; let greenAt = 0, idle = 0;
      // idle : manches de suite où personne n’a tapé au vert ; après 3, on n’attend plus
      for (let r = 0; idle < 3 && Math.max(...wins.values()) < GOAL_WINS; r++) {
        const burnt = new Set(), tried = new Map(); let green = false, winner = null;
        const road = lightsScene([...players.values()], wins, GOAL_WINS);
        const info = h('p.muted', `Manche ${r + 1} · premier à ${GOAL_WINS} victoires`);
        scene.replaceChildren(banner('⚡ Réflexe'), road.el, info, localPads());
        padState({ phase: 'play', label: '⚡ Attends le VERT…' });
        await new Promise((res) => {
          onTap = (p, age) => {
            if (winner || burnt.has(p) || tried.has(p)) return;
            const ms = performance.now() - age - greenAt, lead = tried.size === 0;
            if (!green || ms < 0) { burnt.add(p); road.burn(p); info.replaceChildren(...mix('{0} {1} est grillé·e !', ...faceOf(p, 34))); sfx.bad(); if (allIn(burnt)) { winner = { none: true }; ctx.timeout(res, 1200); } return; }
            tried.set(p, { ms, v: ms * (p.help ? 0.6 : 1) });
            // un toucher plus rapide peut être en route, et un joueur avec coup de pouce peut encore passer devant : on leur laisse le temps
            const waiting = [...players.values()].filter((q) => !q.gone && !burnt.has(q) && !tried.has(q));
            const close = () => { if (!winner) settle(); };
            if (!waiting.length) close(); else if (lead) ctx.timeout(close, LATE + (waiting.some((q) => q.help) ? ms * 0.67 : 0));
          };
          const settle = () => {
            const [p, { ms }] = [...tried].sort((a, b) => a[1].v - b[1].v)[0];
            winner = p; idle = 0; wins.set(p, wins.get(p) + 1); const last = wins.get(p) >= GOAL_WINS; bestMs.set(p, Math.min(bestMs.get(p) ?? 1e9, Math.round(ms))); road.win(p, avatar(p, 120), h('span', { translate: 'no' }, `${p.name} !`), wins.get(p)); if (last) sfx.win(); else sfx.ok(); ctx.timeout(res, last ? 2600 : 1500);
          };
          ctx.timeout(() => { if (winner) return; green = true; greenAt = performance.now(); road.go('MAINTENANT !'); sfx.go(); padState({ phase: 'play', label: '⚡ TAPE !' }); ctx.timeout(() => { if (winner || tried.size) return; winner = { none: true }; idle++; res(); }, calm(6000)); }, 1800 + Math.random() * 3200);
        });
        onTap = null; if (!ctx.alive) return [];
      }
      return finScore(wins, (p, n) => (n ? `${n} manche${n > 1 ? 's' : ''} · ${bestMs.get(p)} ms` : '0 manche'));
    }

    // 🐑 Compte les moutons : un tap par mouton, les autres animaux sont des pièges. Trois manches de plus en plus dures.
    async function countGame() {
      const LANES = 7, TRAPS = ['🐐', '🐩', '🐇'];
      const ROUNDS = [
        { name: '🌼 Le pré : ils arrivent des deux côtés', n: 14, traps: 1, herd: 1, back: 0, gap: [350, 850] },
        { name: '🐾 Le troupeau : par groupes, avec des demi-tours', n: 20, traps: 2, herd: 3, back: 0.2, gap: [650, 1100] },
        { name: '🌫️ Le brouillard : on ne les voit pas toujours', n: 24, traps: 3, herd: 4, back: 0.25, gap: [600, 1000], fog: true },
      ];
      const everyone = [...players.values()], gaps = new Map(everyone.map((p) => [p, 0])), total = new Map(everyone.map((p) => [p, 0]));
      let exact = 0;
      for (const [r, R] of ROUNDS.entries()) {
        const taps = new Map(everyone.map((p) => [p, 0])), free = Array(LANES).fill(0);
        const field = meadow(R.fog);
        scene.replaceChildren(h('p.faint', `🐑 Manche ${r + 1} sur ${ROUNDS.length}`), banner(R.name), field, h('p.muted', 'Un tap par 🐑, rien pour les autres. Un demi-tour ne compte qu’une fois !'), localPads());
        padState({ phase: 'countdown' });
        await ctx.countdown(); if (!ctx.alive) return [];
        padState({ phase: 'play', label: '🐑 Tape pour chaque mouton' });
        onTap = (p) => { taps.set(p, taps.get(p) + 1); sfx.tick(); };
        let sheep = 0, last = 0;
        const send = (emoji) => {
          // un seul animal à la fois par couloir : on peut toujours les distinguer
          const now = performance.now(), open = free.map((t, i) => i).filter((i) => free[i] <= now);
          const lane = open.length ? pickN(open, 1)[0] : free.indexOf(Math.min(...free));
          const right = Math.random() < 0.5, back = Math.random() < R.back, dur = calm(1500 + Math.random() * 900) * (back ? 1.25 : 1);
          free[lane] = now + dur; last = Math.max(last, now + dur);
          const from = right ? '-12%' : '108%', to = right ? '108%' : '-12%', turn = `${right ? rnd(40, 70) : rnd(25, 55)}%`;
          const [ahead, behind] = right ? ['scaleX(-1)', 'scaleX(1)'] : ['scaleX(1)', 'scaleX(-1)']; // les emojis regardent à gauche
          const el = h('span', { style: { position: 'absolute', top: `${3 + lane * 12.5}%`, left: from, fontSize: 'min(6vh,48px)', lineHeight: 1.1 } }, emoji);
          field.append(el);
          el.animate(back ? [{ left: from, transform: ahead }, { left: turn, transform: ahead, offset: 0.5 }, { left: turn, transform: behind, offset: 0.5 }, { left: from, transform: behind }]
            : [{ left: from, transform: ahead }, { left: to, transform: ahead }], { duration: dur, easing: 'linear', fill: 'forwards' }).onfinish = () => el.remove();
          if (emoji === '🐑') sheep++;
        };
        for (let i = 0; i < R.n;) {
          const size = Math.min(R.n - i, rnd(1, R.herd));
          for (let k = 0; k < size; k++, i++) {
            send(i > 1 && Math.random() < 0.35 ? TRAPS[rnd(0, R.traps - 1)] : '🐑');
            await ctx.wait(calm(160)); if (!ctx.alive) return [];
          }
          await ctx.wait(calm(rnd(...R.gap))); if (!ctx.alive) return [];
        }
        await ctx.wait(Math.max(0, last - performance.now()) + 700); onTap = null; if (!ctx.alive) return [];
        const off = (p) => Math.abs(taps.get(p) - sheep);
        // coup de pouce : une erreur pardonnée par manche
        everyone.forEach((p) => { total.set(p, total.get(p) + taps.get(p)); gaps.set(p, gaps.get(p) + Math.max(0, off(p) - (p.help ? 1 : 0))); });
        exact += sheep;
        pause('Regarde l’écran'); sfx.ok();
        const ranked = everyone.filter((p) => !p.gone).sort((a, b) => off(a) - off(b));
        scene.replaceChildren(h('p.faint', `🐑 Manche ${r + 1} sur ${ROUNDS.length}`), banner(`Il y avait ${sheep} moutons 🐑`), rows(ranked, (p) => `${taps.get(p)} ${off(p) ? `(${taps.get(p) > sheep ? '+' : ''}${taps.get(p) - sheep})` : '🎯'}`));
        await ctx.wait(calm(3800)); if (!ctx.alive) return [];
      }
      return fin((p) => (total.get(p) ? -gaps.get(p) : null), (p) => (gaps.get(p) ? `${gaps.get(p)} d’écart` : 'sans faute 🎯'), `${exact} moutons en 3 manches · le plus petit écart gagne`);
    }
    // ——— Épreuves 14 à 30 ———
    /** Course de survie au gros bouton : renvoie le classement (derniers éliminés en premier). */
    // 🎯 Stop la jauge
    async function gaugeGame() {
      const score = new Map(), ROUNDS = 5;
      for (let r = 0; r < ROUNDS; r++) {
        const zone = 0.22 - r * 0.035, speed = (1.3 + r * 0.25) / (slow() ? 1.8 : 1), hits = new Map();
        const gauge = gaugeScene(zone);
        scene.replaceChildren(h('p.faint', `🎯 Manche ${r + 1} sur ${ROUNDS} · zone verte de plus en plus petite`), banner('Tapez quand le curseur est dans le VERT'), gauge.el, localPads());
        padState({ phase: 'play', label: '🎯 Tape dans le vert !' });
        const t0 = performance.now(), at = (t) => 0.5 - 0.5 * Math.cos((Math.max(0, t - t0) / 1000) * speed * Math.PI); let raf = 0, end = Infinity;
        const tick = () => { gauge.set(at(performance.now())); raf = requestAnimationFrame(tick); };
        tick(); ctx.onCleanup(() => cancelAnimationFrame(raf));
        await new Promise((res) => {
          // la place du curseur au moment du toucher, pas à l'arrivée du message : à cette vitesse, 100 ms de réseau font rater la zone
          onTap = (p, age) => { const t = performance.now() - age; if (hits.has(p) || t > end) return; const x = at(t); hits.set(p, x); sfx.tick(); gauge.pin(p, x); if (allIn(hits)) ctx.timeout(res, 500); };
          // fin de manche : le curseur s'arrête, puis on laisse arriver les touchers déjà partis
          ctx.timeout(() => { end = performance.now(); cancelAnimationFrame(raf); ctx.timeout(res, 300); }, calm(6000));
        });
        cancelAnimationFrame(raf); onTap = null; if (!ctx.alive) return [];
        hits.forEach((v, p) => { const d = Math.abs(v - 0.5) * (p.help ? 0.6 : 1); score.set(p, (score.get(p) || 0) + (d <= zone / 2 ? 3 + (d < zone / 6 ? 2 : 0) : 0)); });
        pause('Regarde l’écran'); sfx.ok();
        await ctx.wait(calm(1400)); if (!ctx.alive) return [];
      }
      return finScore(score);
    }
    // 🙅 Ne tape PAS !
    async function simonGame() {
      const start = here(); let alive = [...start]; const out = new Map(); // joueur -> manche de son élimination
      const robot = robotScene(start);
      const info = h('p.muted', '');
      scene.replaceChildren(banner('🙅 Ne tape PAS !'), robot.el, info, localPads());
      padState({ phase: 'play', label: '🙅 Écoute bien l’écran…' });
      await ctx.wait(1500);
      for (let r = 0; r < 14 && alive.length > 1; r++) {
        const go = r < 2 ? true : Math.random() < 0.55;
        const win = calm(Math.max(650, 1300 - r * 45), 1.8), tapped = new Set(), from = performance.now(); let till = Infinity;
        robot.show(go, go ? 'TAPE !' : (Math.random() < 0.5 ? 'NE TAPE PAS !' : 'TAPE PAS !')); sfx.go();
        onTap = (p, age) => { const t = performance.now() - age; if (!alive.includes(p) || t < from || t > till) return; tapped.add(p); };
        await ctx.wait(win);
        // coup de pouce : un petit délai de plus pour taper, sans risque de faux départ
        if (go && alive.some((p) => p.help && !p.gone && !tapped.has(p))) { const late = onTap; onTap = (p, age) => { if (p.help || performance.now() - age <= from + win) late(p, age); }; await ctx.wait(500); }
        till = performance.now(); robot.show(null); await ctx.wait(LATE); // touchers déjà partis
        onTap = null; if (!ctx.alive) return [];
        const bad = alive.filter((p) => (go ? !tapped.has(p) : tapped.has(p)));
        if (bad.length && bad.length < alive.length) { alive = alive.filter((p) => !bad.includes(p)); bad.forEach((p) => { p.st.outs++; out.set(p, r + 1); }); robot.out(bad); sfx.bad(); info.replaceChildren(...mix('Éliminé{0} : {1}', bad.length > 1 ? 's' : '', faces(bad, 34, true))); }
        else if (bad.length) info.textContent = 'Tout le monde s’est trompé… on continue !';
        await ctx.wait(calm(500 + Math.random() * 900)); if (!ctx.alive) return [];
      }
      return fin((p) => (start.includes(p) ? out.get(p) ?? 100 : null), (p) => (out.has(p) ? `❌ manche ${out.get(p)}` : '✅ sans faute'));
    }
    // 🥁 Dans le rythme : 8 temps montrés, 8 temps à l'aveugle
    async function rhythmGame() {
      const BEAT = calm(650, 1.3), taps = new Map([...players.values()].map((p) => [p, []]));
      const stage = drumScene([...players.values()]); let blind = false, called = false;
      // sans consigne, on croit devoir seulement écouter les premiers coups : on dit tout de suite de taper, et où
      const tel = [...players.values()].some((p) => !p.local), info = h('p.fc-msg', 'Un coup de tambour = tape une fois. Prêts ?');
      const title = banner(tel ? '📱 Tapez sur votre téléphone dès le premier coup !' : '🥁 Tapez dès le premier coup !');
      const idle = () => here().filter((p) => !taps.get(p)?.length), call = () => { const l = idle(); info.replaceChildren(...(l.length ? mix('👋 À toi de taper : {0}', faces(l, 34, true)) : ['👏 Tout le monde tape, continuez !'])); };
      scene.replaceChildren(title, stage.el, info, localPads());
      padState({ phase: 'play', label: '🥁 Tape ici à chaque coup de tambour !' });
      await ctx.wait(calm(3000)); if (!ctx.alive) return [];
      const t0 = performance.now();
      onTap = (p, age) => { taps.get(p).push(performance.now() - age - t0); if (!blind) { stage.hop(p); if (called) call(); } }; // dans le noir, personne ne voit le rythme des autres
      for (let b = 0; b < 16; b++) {
        if (b < 8) { sfx.count(); stage.beat(); }
        if (b === 3) { called = true; call(); const l = idle().filter((p) => !p.local); if (l.length) padState({ phase: 'play', label: '🥁 Tape ici à chaque coup de tambour !', per: Object.fromEntries(l.map((p) => [p.id, '👇 TAPE ICI À CHAQUE COUP !'])) }); }
        if (b === 8) { blind = true; stage.dark(); title.textContent = '🤫 Continuez de taper au même rythme !'; info.textContent = 'Plus de son ni de lumière : gardez le tempo dans votre tête'; padState({ phase: 'play', label: '🤫 Continue de taper au même rythme !' }); }
        await ctx.wait(Math.max(0, t0 + (b + 1) * BEAT - performance.now())); if (!ctx.alive) return [];
      }
      await ctx.wait(300); onTap = null;
      const err = (p) => { const ts = taps.get(p); let s = 0; for (let b = 8; b < 16; b++) { const at = b * BEAT; s += Math.min(300, ...ts.map((t) => Math.abs(t - at)), 300); } s += 300 * Math.max(0, ts.filter((t) => t > 7.5 * BEAT).length - 9); return Math.min(300, Math.round(s / 8)); }; // taper sans arrêt ne donne pas un bon rythme
      return fin((p) => (taps.get(p).length ? -err(p) : null), (p) => `écart moyen ${err(p)} ms`);
    }
    // 🔢 Compteur aveugle : trois manches, le nombre grandit, les écarts s'additionnent
    async function blindCountGame() {
      const ROUNDS = [[12, 19], [20, 29], [30, 40]], secs = slow() ? 16 : 10;
      const everyone = [...players.values()], gaps = new Map(everyone.map((p) => [p, 0])), total = new Map(everyone.map((p) => [p, 0]));
      for (const [r, range] of ROUNDS.entries()) {
        const target = rnd(...range), n = new Map(everyone.map((p) => [p, 0])), off = (p) => Math.abs(n.get(p) - target);
        const head = () => h('p.faint', `🔢 Manche ${r + 1} sur ${ROUNDS.length}`);
        scene.replaceChildren(head(), banner(`Tapez exactement ${target} fois`), boardScene(target), h('p.muted', `En ${secs} secondes. Aucun compteur… comptez dans votre tête !`), timerBar(secs * 1000 + 3000), localPads());
        padState({ phase: 'countdown' });
        await ctx.countdown(); if (!ctx.alive) return [];
        padState({ phase: 'play', label: `🔢 Tape ${target} fois !` });
        onTap = (p) => { if (n.has(p)) n.set(p, n.get(p) + 1); };
        await ctx.wait(secs * 1000); onTap = null; if (!ctx.alive) return [];
        everyone.forEach((p) => { total.set(p, total.get(p) + n.get(p)); gaps.set(p, gaps.get(p) + off(p)); });
        pause('Regarde l’écran'); sfx.ok();
        const ranked = everyone.filter((p) => !p.gone).sort((a, b) => off(a) - off(b));
        scene.replaceChildren(head(), banner(`Il fallait ${target} taps`), rows(ranked, (p) => `${n.get(p)} ${off(p) ? `(${n.get(p) > target ? '+' : ''}${n.get(p) - target})` : '🎯'}`));
        await ctx.wait(calm(3800)); if (!ctx.alive) return [];
      }
      return fin((p) => (total.get(p) ? -gaps.get(p) : null), (p) => (gaps.get(p) ? `${gaps.get(p)} d’écart` : 'sans faute 🎯'), '3 manches · le plus petit écart total gagne');
    }
    // 😬 Nerfs d'acier : taper le plus tard possible avant l'explosion secrète
    async function nervesGame() {
      const end = 6000 + Math.random() * 9000, at = new Map();
      const desert = nervesScene([...players.values()]);
      const info = h('p.muted', '');
      scene.replaceChildren(banner('😬 Tapez le plus tard possible…'), desert.el, info, localPads());
      padState({ phase: 'countdown' });
      await ctx.countdown(); if (!ctx.alive) return [];
      padState({ phase: 'play', label: '😬 Tape juste avant l’explosion !' });
      const t0 = performance.now();
      const shake = ctx.interval(desert.tremble, 900);
      onTap = (p, age) => { const t = performance.now() - age - t0; if (at.has(p) || t > end) return; at.set(p, t); desert.hide(p); sfx.tick(); info.replaceChildren(...mix('{0} se sont mis à l’abri', faces([...at.keys()], 40))); };
      await ctx.wait(end); clearInterval(shake); if (!ctx.alive) return [];
      desert.boom(); sfx.boom?.(); vibrate(200);
      await ctx.wait(LATE); onTap = null; if (!ctx.alive) return []; // touchers partis juste avant l'explosion
      players.forEach((p) => { if (!at.has(p)) p.st.outs++; });
      pause('💥 BOUM ! Regarde l’écran');
      await ctx.wait(calm(1400));
      return fin((p) => (at.has(p) ? Math.round(at.get(p) / 10) : null), (p) => (at.has(p) ? `${((end - at.get(p)) / 1000).toFixed(2).replace('.', ',')} s avant` : '💥 explosé'), `💥 Explosion à ${(end / 1000).toFixed(1).replace('.', ',')} s`);
    }
    // 🃏 Plus ou moins
    async function higherGame() {
      const NAMES = ['', 'As', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Valet', 'Dame', 'Roi'];
      const start = here(); let alive = [...start]; const out = new Map();
      const table = cardTable(NAMES, start);
      let cur = rnd(4, 10);
      for (let r = 0; r < 10 && alive.length > 0 && !(alive.length === 1 && start.length > 1); r++) {
        const choices = [{ t: 'Plus haut', s: '⬆️', c: VERT }, { t: 'Plus bas', s: '⬇️', c: ROUGE }];
        const got = await ask({ label: `🃏 Après ${NAMES[cur]} ?`, choices, cols: 1, ms: 8000, draw: (info, bar, loc) => scene.replaceChildren(h('p.faint', mix('🃏 Carte {0} · encore en jeu : {1}', String(r + 1), faces(alive))), table.draw(cur, null, alive), banner('La suivante sera plus haute ou plus basse ?'), bar, info, loc) });
        if (!ctx.alive) return [];
        let nxt = rnd(1, 13); while (nxt === cur) nxt = rnd(1, 13);
        const good = nxt > cur ? 0 : 1;
        const bad = alive.filter((p) => got.get(p)?.k !== good);
        pause('Regarde l’écran');
        scene.replaceChildren(table.draw(cur, nxt, alive.filter((p) => !bad.includes(p))), banner(good === 0 ? '⬆️ Plus haut !' : '⬇️ Plus bas !'), h('p', bad.length ? mix('Éliminé{0} : {1}', bad.length > 1 ? 's' : '', faces(bad, 34, true)) : 'Personne d’éliminé 👏'));
        bad.length ? sfx.bad() : sfx.ok();
        bad.forEach((p) => { p.st.outs++; out.set(p, r + 1); });
        alive = alive.filter((p) => !bad.includes(p)); cur = nxt;
        await ctx.wait(calm(2200)); if (!ctx.alive) return [];
      }
      return fin((p) => (out.has(p) ? out.get(p) - 1 || null : start.includes(p) ? 100 : null), (p) => (out.has(p) ? (out.get(p) > 1 ? `${out.get(p) - 1} bonne${out.get(p) > 2 ? 's' : ''} carte${out.get(p) > 2 ? 's' : ''}` : '❌ première carte') : '✅ sans faute'));
    }
    // 🏙️ Capitales
    async function capitalGame() {
      const items = pickNew('fete:capitales', CAPITALS, 6).map(([country, cap]) => { const wrong = pickN(CAPITALS.filter((c) => c[1] !== cap), 3).map((c) => c[1]); const opts = shuffle([cap, ...wrong]); return { q: `Quelle est la capitale : ${country} ?`, good: opts.indexOf(cap), choices: opts.map((t, i) => ({ t, ...TILES[i] })) }; });
      return quizRounds({ title: '🏙️ Capitales', items, ms: 10000, reveal: 1800, scene: (q) => pupitre('capital', h('span', q)) });
    }
    // 🎬 Film en emojis
    async function emojiFilmGame() {
      const pool = [...FILMS, ...EXPRESSIONS];
      const items = pickNew('fete:rebus', pool, 6).map(([em, ans]) => { const same = FILMS.some((f) => f[1] === ans) ? FILMS : EXPRESSIONS; const opts = shuffle([ans, ...pickN(same.filter((f) => f[1] !== ans), 3).map((f) => f[1])]); return { q: em, good: opts.indexOf(ans), choices: opts.map((t, i) => ({ t, ...TILES[i] })) }; });
      return quizRounds({ title: '🎬 Emojis', items, ms: 12000, reveal: 2000, scene: (q) => pupitre('film', q) });
    }
    // ⚖️ Lequel est le plus… ?
    async function compareGame() {
      const items = pickNew('fete:compare', COMPARE, 6).map(([q, a, b, good, why]) => ({ q, why, good, choices: [{ t: a, s: '◀', c: BLEU }, { t: b, s: '▶', c: '#ff8a1f' }] }));
      return quizRounds({ title: '⚖️ Lequel ?', items, ms: 10000, reveal: 2000, scene: balance });
    }
    // 🔍 L'intrus : dans quel coin ?
    async function oddGame() {
      const score = new Map(), ROUNDS = 5, COLS = 10, ROWS = 6, pairs = pickNew('fete:intrus', ODD_PAIRS, ROUNDS);
      const QUAD = [{ t: 'En haut à gauche', s: '↖️', c: ROUGE }, { t: 'En haut à droite', s: '↗️', c: BLEU }, { t: 'En bas à gauche', s: '↙️', c: JAUNE, f: SUR_JAUNE }, { t: 'En bas à droite', s: '↘️', c: VERT }];
      for (let r = 0; r < ROUNDS; r++) {
        const [a, b] = pairs[r];
        const x = rnd(0, COLS - 1), y = rnd(0, ROWS - 1), good = (y >= ROWS / 2 ? 2 : 0) + (x >= COLS / 2 ? 1 : 0);
        const cells = Array.from({ length: COLS * ROWS }, (_, i) => (i === y * COLS + x ? b : a));
        const got = await ask({ label: '🔍 Où est l’intrus ?', choices: QUAD, good, ms: 15000, draw: (info, bar, loc) => scene.replaceChildren(h('p.faint', `🔍 Manche ${r + 1} sur ${ROUNDS} · un emoji n’est pas comme les autres`), planche(cells, COLS, QUAD), bar, info, loc) });
        if (!ctx.alive) return [];
        const right = [...got].filter(([, v]) => v.k === good).sort((m, n) => m[1].t - n[1].t);
        right.forEach(([p, a], i) => { score.set(p, (score.get(p) || 0) + (i === 0 && !slow() ? 3 : 2)); nailed(p, a.t); });
        pause('Regarde l’écran');
        right.length ? sfx.ok() : sfx.bad();
        scene.replaceChildren(planche(cells, COLS, QUAD, y * COLS + x), h('p', { style: { textAlign: 'center', fontSize: '22px' } }, `${QUAD[good].s} C’était ${b} !`), found(right, (p, a, i) => (i === 0 && !slow() ? '+3' : '+2')));
        await ctx.wait(calm(2200)); if (!ctx.alive) return [];
      }
      return finScore(score);
    }
    /** Image cachée qui se dévoile en `ms`, de cinq façons différentes. */
    function mysteryPic(em, look, ms) {
      const anim = { duration: ms, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' };
      const inner = h('div', { style: { fontSize: '120px', lineHeight: 1, gridArea: '1 / 1' } }, em);
      const box = h('div.fete-pic', { style: { width: 'min(60vw,31vh,300px)', height: 'min(60vw,31vh,300px)', borderRadius: '30px', overflow: 'hidden', background: 'rgba(255,255,255,.9)', display: 'grid', placeItems: 'center', position: 'relative' } }, inner);
      if (look === 'flou') { inner.animate([{ filter: 'blur(34px) grayscale(1)' }, { filter: 'blur(12px) grayscale(.6)', offset: 0.6 }, { filter: 'blur(0) grayscale(0)' }], { ...anim, easing: 'linear' }); return { box, hint: '🌫️ Image floue' }; }
      if (look === 'ombre') { inner.animate([{ filter: 'brightness(0)', transform: 'rotate(180deg) scale(.5)' }, { filter: 'brightness(0)', transform: 'rotate(0) scale(1)', offset: 0.75 }, { filter: 'brightness(1)', transform: 'none' }], { ...anim, easing: 'linear' }); return { box, hint: '👤 Ombre qui tourne' }; }
      if (look === 'loupe') {
        const at = () => `${rnd(30, 70)}% ${rnd(30, 70)}%`;
        inner.animate([{ clipPath: `circle(9% at ${at()})` }, { clipPath: `circle(12% at ${at()})`, offset: 0.25 }, { clipPath: `circle(16% at ${at()})`, offset: 0.5 }, { clipPath: `circle(24% at ${at()})`, offset: 0.75 }, { clipPath: 'circle(80% at 50% 50%)' }], { ...anim, easing: 'linear' });
        return { box, hint: '🔦 Coup de projecteur' };
      }
      if (look === 'tuiles') {
        const N = 5, order = shuffle(Array.from({ length: N * N }, (_, i) => i));
        const grid = h('div', { style: { position: 'absolute', inset: 0, display: 'grid', gridTemplateColumns: `repeat(${N},1fr)` } }, order.map(() => h('i', { style: { background: '#3b2f7a', outline: '1px solid #55479f' } })));
        order.forEach((k, i) => grid.children[k].animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 300 + (i / (N * N)) * ms * 0.9, fill: 'forwards' }));
        box.append(grid); return { box, hint: '🧱 Tuiles qui tombent' };
      }
      inner.style.transformOrigin = `${rnd(35, 65)}% ${rnd(35, 65)}%`;
      inner.animate([{ transform: 'scale(14)' }, { transform: 'scale(1)' }], anim);
      return { box, hint: '🔎 Zoom géant' };
    }
    // 🔎 Zoom mystère
    async function zoomGame() {
      const score = new Map(), ROUNDS = 5, ms = 12000, looks = shuffle(['zoom', 'flou', 'ombre', 'tuiles', 'loupe']);
      for (let r = 0; r < ROUNDS; r++) {
        const [em, name] = pickNew('fete:zoom', ZOOM, 1)[0];
        const opts = shuffle([name, ...pickN(ZOOM.filter((z) => z[1] !== name), 3).map((z) => z[1])]);
        const good = opts.indexOf(name), choices = opts.map((t, i) => ({ t, ...TILES[i] }));
        const { box, hint } = mysteryPic(em, looks[r % looks.length], slow() ? paced(ms) : ms);
        const got = await ask({ label: '🔎 Qu’est-ce que c’est ?', choices, good, ms, draw: (info, bar, loc) => scene.replaceChildren(h('p.faint', slow() ? `🔎 Manche ${r + 1} sur ${ROUNDS}` : `🔎 Manche ${r + 1} sur ${ROUNDS} · plus tu réponds tôt, plus ça rapporte`), h('b', hint), pupitre('zoom', box), tilesGrid(choices), bar, info, loc) });
        if (!ctx.alive) return [];
        const right = [...got].filter(([, v]) => v.k === good).sort((a, b) => a[1].t - b[1].t);
        right.forEach(([p, v]) => { score.set(p, (score.get(p) || 0) + speedPts(v.t, ms)); nailed(p, v.t); });
        pause('Regarde l’écran'); right.length ? sfx.ok() : sfx.bad();
        scene.replaceChildren(revelation('zoom', em, name), found(right, (p, v) => `+${speedPts(v.t, ms)}`));
        await ctx.wait(calm(2000)); if (!ctx.alive) return [];
      }
      return finScore(score);
    }
    /** Épreuve d'écoute : le grand écran joue le son. items : { name, wrong, make, look, hint, shown, sub } ; le son suivant est calculé d'avance. */
    async function soundRounds({ title, items, ms, loop }) {
      const score = new Map(), hits = new Map();
      ctx.onCleanup(stopSound);
      let ready = items[0].make();
      for (let r = 0; r < items.length; r++) {
        const it = items[r], sound = ready, { dur } = await sound; if (!ctx.alive) return [];
        ready = items[r + 1]?.make();
        const opts = shuffle([it.name, ...it.wrong]), good = opts.indexOf(it.name), choices = opts.map((t, i) => ({ t, ...TILES[i] }));
        const help = h('div', { style: { minHeight: '44px' } });
        const play = async () => {
          const ok = await playSound(sound);
          help.replaceChildren(sfx.muted || !ok ? h('button.btn.btn-primary', { onclick: () => { if (sfx.muted) sfx.setMuted(false); play(); } }, '🔊 Activer le son') : '');
        };
        const disc = player(it.look, /[🎵🎼🎻]/u.test(it.look));
        let open = true;
        const again = () => { if (open) { play(); ctx.timeout(again, (dur + loop) * 1000); } };
        const got = await ask({ label: `${title} ${r + 1}/${items.length}`, choices, good, ms, draw: (info, bar, loc) => { scene.replaceChildren(h('p.faint', `${title} · ${r + 1} sur ${items.length}`), it.hint ? h('b', it.hint) : '', disc, help, tilesGrid(choices), bar, info, loc); again(); } });
        open = false; if (!ctx.alive) return [];
        const right = [...got].filter(([, a]) => a.k === good).sort((a, b) => a[1].t - b[1].t);
        right.forEach(([p, a]) => { score.set(p, (score.get(p) || 0) + speedPts(a.t, ms)); hits.set(p, (hits.get(p) || 0) + 1); nailed(p, a.t); });
        pause('Regarde l’écran'); right.length ? sfx.ok() : sfx.bad();
        scene.replaceChildren(revelation(it.shown ? 'noise' : 'air', it.shown || '🎶', it.name, it.sub), found(right, (p, a) => `+${speedPts(a.t, ms)}`));
        await ctx.wait(calm(3000)); stopSound(); if (!ctx.alive) return [];
      }
      return finScore(score, (p, n) => `${hits.get(p) || 0}/${items.length} justes · ${ptsTxt(n)}`);
    }
    // 🎵 Blind test
    async function airsGame() {
      const airs = pickNew('airs', AIRS, 5), items = airs.map((a) => ({ name: a[0], sub: a[1], look: '🎵', hint: FAMILLES[a[2]], wrong: pickN(AIRS.filter((x) => x[2] === a[2] && x !== a), 3).map((x) => x[0]), make: () => tuneSound(a, 13) }));
      // Deux manches changent de question : le compositeur (musique classique seulement) et l'instrument
      const c = airs.findIndex((a) => COMPOSITEURS.includes(a[1]));
      if (c >= 0) Object.assign(items[c], { name: airs[c][1], sub: airs[c][0], look: '🎼', hint: '🎼 Qui a composé cet air ?', wrong: pickN(COMPOSITEURS.filter((x) => x !== airs[c][1]), 3) });
      const k = pickN([0, 1, 2, 3, 4].filter((i) => i !== c), 1)[0], [ins, ...others] = pickNew('fete:instruments', INSTRUMENTS, 1).concat(INSTRUMENTS), alike = others.filter((x) => x[2] !== ins[2]);
      Object.assign(items[k], { name: ins[1], sub: airs[k][0], look: '🎻', hint: '🎻 Quel instrument joue cet air ?', wrong: distinctFam(shuffle(alike), 3).map((x) => x[1]), make: () => tuneSound([...airs[k].slice(0, 8), ins[0]], 13) });
      return soundRounds({ title: '🎵 Blind test', items, ms: 15000, loop: 1 });
    }
    // 👂 Quel est ce bruit ?
    async function bruitGame() {
      const list = pickNew('bruits', BRUITS, 7), items = list.slice(0, 5).map((b) => ({ name: b[0], look: '👂', shown: b[1], wrong: pickDecoys(b, shuffle).map((x) => x[0]), make: () => noiseSound(b) }));
      // Dernière manche : deux bruits en même temps. Chaque nom revient deux fois dans les réponses, il faut reconnaître les deux.
      const [a, b] = list.slice(5), [a2] = pickDecoys(a, shuffle).filter((x) => x !== b), [b2] = pickDecoys(b, shuffle).filter((x) => x !== a && x !== a2), duo = (x, y) => `${x[0]} + ${y[0]}`;
      items.push({ name: duo(a, b), look: '👂👂', shown: a[1] + b[1], hint: '👂 Deux bruits en même temps ! Lesquels ?', wrong: [duo(a, b2), duo(a2, b), duo(a2, b2)], make: () => noiseSound(mixNoises(a, b)) });
      return soundRounds({ title: '👂 Bruit', items, ms: 11000, loop: 1.2 });
    }
    // 👀 Qu'est-ce qui a disparu ?
    async function missingGame() {
      const score = new Map(), ROUNDS = 4;
      for (let r = 0; r < ROUNDS; r++) {
        const n = 6 + r, set = pickNew('fete:disparu', ZOOM, n), gone = set[rnd(0, n - 1)];
        const show = (list, closed) => shelf(list.map(([e]) => e), closed);
        pause('👀 Mémorise les objets !');
        scene.replaceChildren(h('p.faint', `👀 Manche ${r + 1} sur ${ROUNDS} · ${n} objets`), banner('Mémorisez !'), show(set), timerBar(calm(4500)));
        await ctx.wait(calm(4500)); if (!ctx.alive) return [];
        scene.replaceChildren(banner('🙈'), show(set, true)); await ctx.wait(900);
        // Les leurres n'étaient pas dans la série : regarder l'écran ne permet pas de trouver par élimination.
        const opts = shuffle([gone, ...pickN(ZOOM.filter((z) => !set.includes(z)), 3)]);
        const good = opts.indexOf(gone), choices = opts.map(([e, t], i) => ({ t, s: e, c: TILES[i].c, f: TILES[i].f }));
        const got = await ask({ label: '👀 Lequel a disparu ?', choices, good, ms: 10000, draw: (info, bar, loc) => scene.replaceChildren(banner('Lequel a disparu ?'), show(shuffle(set.filter((s) => s !== gone))), tilesGrid(choices), bar, info, loc) });
        if (!ctx.alive) return [];
        const right = [...got].filter(([, v]) => v.k === good).sort((a, b) => a[1].t - b[1].t);
        right.forEach(([p, v]) => { score.set(p, (score.get(p) || 0) + speedPts(v.t, 10000)); nailed(p, v.t); });
        pause('Regarde l’écran'); right.length ? sfx.ok() : sfx.bad();
        scene.replaceChildren(revelation('shelfy', gone[0], `${gone[1]} avait disparu`), found(right, (p, v) => `+${speedPts(v.t, 10000)}`));
        await ctx.wait(calm(2200)); if (!ctx.alive) return [];
      }
      return finScore(score);
    }
    /**
     * Estimations au pavé numérique : le plus proche +3, puis +2, +1, dans le mille +2. À égalité d'écart, mêmes points.
     * items : { emoji, q, label, answer, unit? (voir UNITES, montrée en grand), hint? (repère affiché), lo?, hi? (marge acceptée comme juste), note? }
     */
    async function estimateRounds({ title, kind, items }) {
      const score = new Map();
      for (let r = 0; r < items.length; r++) {
        const it = items[r], { unit, lo = it.answer, hi = it.answer } = it;
        const off = (v) => (v >= lo && v <= hi ? 0 : Math.abs(v - it.answer));
        const got = await askNumber({ label: it.label, unit, ms: 20000, draw: (info, bar, loc) => scene.replaceChildren(h('p.faint', `${title} · ${r + 1} sur ${items.length}`), showcase(it.emoji, kind), qText(it.q, 38), unit ? unitPlate(unit) : '', it.hint ? h('div.fete-hint', h('b', '💡 Repère'), h('span', it.hint)) : '', bar, info, loc) });
        if (!ctx.alive) return [];
        const ranked = [...got].sort((a, b) => off(a[1]) - off(b[1]));
        ranked.forEach(([p, v]) => { const ahead = ranked.filter(([, w]) => off(w) < off(v)).length; score.set(p, (score.get(p) || 0) + Math.max(0, 3 - ahead) + (off(v) === 0 ? 2 : 0)); });
        pause('Regarde l’écran'); sfx.ok();
        scene.replaceChildren(qText(it.q, 28), etiquette(kind, it.emoji, withUnit(it.answer, unit), it.note), ranked.length ? '' : h('p.muted', 'Personne n’a répondu 😅'), rows(ranked.map(([p]) => p), (p) => `${off(got.get(p)) === 0 ? '🎯 ' : ''}${withUnit(got.get(p), unit)}`));
        await ctx.wait(calm(3800)); if (!ctx.alive) return [];
      }
      return finScore(score);
    }
    // 💰 Le juste prix (arrondi à l’euro) : un autre prix sert de repère, et la marge absorbe les écarts d'un magasin à l'autre
    async function priceGame() {
      const pool = ITEMS.filter((i) => i[2] >= 3 && i[2] <= 9999), picked = pickNew('fete:prix', pool, 3);
      const items = picked.map(([emoji, name, price]) => {
        const answer = Math.round(price), margin = Math.max(1, answer * 0.15), step = answer >= 1000 ? 50 : answer >= 100 ? 5 : 1;
        const lo = Math.round((answer - margin) / step) * step, hi = Math.round((answer + margin) / step) * step;
        // repère du même ordre de grandeur, plus cher ou moins cher au hasard, sinon le plus voisin
        const others = pool.filter((o) => !picked.includes(o)), gap = (o) => Math.abs(Math.log(o[2] / price));
        const near = others.filter((o) => gap(o) >= Math.log(1.4) && gap(o) <= Math.log(4));
        const side = shuffle([true, false]).map((up) => near.filter((o) => o[2] > price === up)).find((l) => l.length);
        const ref = side ? pickN(side, 1)[0] : others.filter((o) => gap(o) >= Math.log(1.4)).sort((a, b) => gap(a) - gap(b))[0];
        return { emoji, q: `${name} : combien d’euros ?`, label: name, answer, unit: { icon: '💰', sym: '€', word: 'euros' }, lo, hi, hint: `${ref[1]} : environ ${Math.round(ref[2])} €`, note: `De ${lo} à ${hi} €, c’est gagné 🎯` };
      });
      return estimateRounds({ title: '💰 Le juste prix', kind: 'price', items });
    }
    // 📏 À vue de nez : des mesures vérifiables, avec un repère (à 2 % près, c'est dans le mille)
    async function measureGame() {
      const items = pickNew('fete:mesures', MESURES, 3).map(([emoji, q, answer, u, hint]) => ({ emoji, q, hint, answer, label: q, unit: UNITES[u], lo: Math.ceil(answer * 0.98), hi: Math.floor(answer * 1.02) }));
      return estimateRounds({ title: '📏 À vue de nez', kind: 'measure', items });
    }
    // 📅 En quelle année ?
    async function yearGame() {
      const items = pickNew('fete:annee', EVENTS.filter((e) => e.y >= 1000), 3).map((e) => ({ emoji: e.e, q: e.t, label: '📅 En quelle année ?', answer: e.y }));
      return estimateRounds({ title: '📅 En quelle année ?', kind: 'year', items });
    }
    // 🤫 Le nombre unique : le plus petit nombre choisi par une seule personne gagne
    async function uniqueGame() {
      const score = new Map(), ROUNDS = 4;
      for (let r = 0; r < ROUNDS; r++) {
        const got = await askNumber({ label: '🤫 Un nombre de 1 à 10', ms: 15000, draw: (info, bar, loc) => scene.replaceChildren(h('p.faint', `🤫 Manche ${r + 1} sur ${ROUNDS}`), banner('Choisissez un nombre de 1 à 10'), h('p.muted', { style: { textAlign: 'center', maxWidth: '560px' } }, 'Le plus PETIT nombre que personne d’autre n’a choisi gagne 3 points. Trop petit, tout le monde y pense…'), lotto(), bar, info, loc) });
        if (!ctx.alive) return [];
        const v = new Map([...got].map(([p, n]) => [p, Math.min(10, Math.max(1, n))]));
        const counts = new Map(); v.forEach((n) => counts.set(n, (counts.get(n) || 0) + 1));
        const uniq = [...counts].filter(([, c]) => c === 1).map(([n]) => n).sort((a, b) => a - b);
        const winner = uniq.length ? [...v].find(([, n]) => n === uniq[0])[0] : null;
        if (winner) score.set(winner, (score.get(winner) || 0) + 3);
        pause('Regarde l’écran'); winner ? sfx.win() : sfx.bad();
        scene.replaceChildren(banner(winner ? mix('{0} {1} gagne avec le {2} !', ...faceOf(winner, 72), String(uniq[0])) : 'Aucun nombre unique 😅'),
          lotto({ win: uniq[0], twice: (n) => counts.get(n) > 1, at: (n) => faces([...v].filter(([, m]) => m === n).map(([p]) => p), 34) }));
        await ctx.wait(calm(3600)); if (!ctx.alive) return [];
      }
      return finScore(score);
    }
    // 🗳️ Qui est le plus susceptible de… ? (on vote pour un joueur, voter comme la majorité rapporte)
    async function whoGame() {
      const score = new Map(), list = [...players.values()];
      const qs = session.mood === 'friends' ? shuffle([...pickNew('fete:qui-amis', WHO_FRIENDS, 3), ...pickNew('fete:qui', WHO, 1)]) : pickNew('fete:qui', WHO, 4);
      for (let r = 0; r < qs.length; r++) {
        const choices = list.map((p, i) => ({ k: i, t: p.name, s: p.emoji, c: darker(p.color), p: p.id }));
        const got = await ask({ label: `Qui est le plus susceptible ${qs[r]} ?`, choices, ms: 15000, draw: (info, bar, loc) => scene.replaceChildren(h('p.faint', `🫵 Question ${r + 1} sur ${qs.length} · votez comme la majorité !`), pupitre('who', `Qui est le plus susceptible ${qs[r]} ?`), tilesGrid(choices.map((c, i) => (list[i].photo ? { ...c, s: '' } : c)), null, list.map((p) => (p.photo ? [p] : []))), bar, info, loc) });
        if (!ctx.alive) return [];
        const votes = list.map((_, i) => [...got.values()].filter((a) => a.k === i).length), top = Math.max(0, ...votes);
        const chosen = top ? votes.map((v, i) => (v === top ? i : -1)).filter((i) => i >= 0) : [];
        got.forEach((a, p) => { if (chosen.includes(a.k)) score.set(p, (score.get(p) || 0) + 1); });
        pause('Regarde l’écran'); sfx.win();
        scene.replaceChildren(qText(`Qui est le plus susceptible ${qs[r]} ?`, 28), chosen.length ? elus(chosen.map((i) => list[i])) : '', banner(chosen.length ? `${names(chosen.map((i) => list[i]))} !` : 'Personne n’a voté'),
          rows(list.filter((_, i) => votes[i]).sort((a, b) => votes[list.indexOf(b)] - votes[list.indexOf(a)]), (p) => `${votes[list.indexOf(p)]} vote${votes[list.indexOf(p)] > 1 ? 's' : ''}`), h('p.faint', 'Ceux qui ont voté comme la majorité marquent 1 point.'));
        await ctx.wait(calm(3800)); if (!ctx.alive) return [];
      }
      return finScore(score);
    }
    // ⛏️ La mine d'or : creuser encore ou rentrer ? Chaque coup de pioche rapporte, mais peut casser une des 3 poutres ; à la dernière, tout s'écroule.
    async function mineGame() {
      const ROUNDS = 3, all = [...players.values()], few = all.length < CROWD, bank = new Map(all.map((p) => [p, 0]));
      // plus le plafond est fragile, plus le filon est riche : [chance de casser une poutre, or minimum, or maximum] selon les poutres restantes
      const STEP = { 3: [0.7, 2, 4], 2: [0.55, 4, 7], 1: [0.4, 8, 14] };
      const gain = (left) => rnd(STEP[left][1], STEP[left][2]);
      const digC = (next) => ({ t: `Creuser : +${next} 🪙`, s: '⛏️', c: JAUNE, f: SUR_JAUNE }), homeC = (bag) => ({ t: `Rentrer avec ${bag} 🪙`, s: '🏠', c: VERT });
      const fate = new Map(); // ce que voient sur leur téléphone ceux qui sont déjà rentrés
      const out = () => Object.fromEntries([...fate].map(([p, n]) => [p.id, `🏠 À l’abri avec ${n} 🪙`]));
      for (let r = 0; r < ROUNDS; r++) {
        const mine = mineScene(all), head = h('p.faint', `⛏️ Manche ${r + 1} sur ${ROUNDS}`);
        let inside = [...all], left = BEAMS, bag = 0, next = gain(left);
        const status = (txt, hot) => h('div.mine-status', { class: hot ? 'hot' : '' }, beamMeter(left), h('span', txt));
        const view = (txt, hot, ...more) => scene.replaceChildren(head, status(txt, hot), mine.el, ...more);
        fate.clear(); mine.show(bag, next);
        for (let dig = 0; inside.length; dig++) {
          // premier coup de pioche : tout le monde creuse, sans danger
          if (dig) {
            const choices = [digC(next), homeC(bag)];
            const got = await ask({ label: left === 1 ? '⚠️ Dernière poutre ! On continue ?' : '⛏️ On continue ?', choices, ms: 8000, only: inside, out: out(),
              draw: (info, bar, loc) => view(left === 1 ? 'Dernière poutre ! Si elle casse, tout s’écroule' : 'Creuser encore ou rentrer ?', left === 1, tilesGrid(choices), bar, info, loc) });
            if (!ctx.alive) return [];
            const home = inside.filter((p) => got.get(p)?.k !== 0); // pas de réponse : on rentre, personne ne perd son or par oubli
            home.forEach((p) => { bank.set(p, bank.get(p) + bag); fate.set(p, bag); });
            inside = inside.filter((p) => !home.includes(p));
            if (home.length) {
              pause('Regarde l’écran', out()); sfx.ok();
              view(inside.length ? 'Leur or est à l’abri !' : 'Tout le monde est rentré !', false, few ? chips(home.map((p) => chip(p, `+${bag} 🪙`))) : ''); mine.leave(home, bag);
              await ctx.wait(calm(inside.length ? 1500 : 2300)); if (!ctx.alive) return [];
            }
            if (!inside.length) break;
          }
          pause('⛏️ Ça creuse… regarde l’écran', out());
          view('Ça creuse…', left === 1); mine.digging(true); sfx.tick();
          for (let i = 0; i < 3; i++) { await ctx.wait(330); if (!ctx.alive) return []; sfx.tick(); }
          mine.digging(false);
          const crack = dig > 0 && Math.random() < STEP[left][0];
          if (crack && left === 1) {
            left = 0; mine.crack(); mine.collapse(); sfx.boom(); vibrate(200);
            inside.forEach((p) => { p.st.outs++; });
            pause('Regarde l’écran', { ...out(), ...Object.fromEntries(inside.map((p) => [p.id, `🪨 Tout s’est écroulé ! ${bag} 🪙 perdus`])) });
            view('Tout s’écroule !', true, few ? chips(inside.map((p) => chip(p, `${bag} 🪙 perdus`))) : '');
            await ctx.wait(calm(2800)); if (!ctx.alive) return [];
            break;
          }
          bag += next; mine.collect(next); sfx.ok();
          await ctx.wait(650); if (!ctx.alive) return [];
          mine.show(bag, 0);
          if (crack) { left--; mine.crack(); sfx.boom(); vibrate(80); }
          view(crack ? (left === 1 ? 'Crac ! Il ne reste qu’une poutre' : 'Crac ! Une poutre a cassé') : `+${next} 🪙 dans chaque sac !`, crack);
          await ctx.wait(calm(crack ? 1500 : 900)); if (!ctx.alive) return [];
          next = gain(left); mine.show(bag, next);
        }
      }
      return finScore(bank, (p, n) => `${n} 🪙`);
    }
    const kit = { ctx, scene, players, padState, cue: showCue, pause, banner, localPads, fin, finScore, calm, paced, slow, timerBar, tilesGrid, byChoice, found, nailed, ask, askNumber, except, rows, darker, qText, pickNew, closest, names, crowd: CROWD, friends: () => session.mood === 'friends',
      teams: () => session.teams && players.size >= 4, tap: (f) => { onTap = f; }, live: (f) => { onLive = f; },
      note: (p, text, buzz) => { if (!p.local) net.send({ type: 'note', to: p.id, text, buzz }); } };
    Object.assign(RUN, epreuves(kit), capteurs(kit), jeux(kit), plateau(kit));
    if (back) soiree(null, false, back.game); else lobby();
  },
};

/** Personnage préféré de ce téléphone, reproposé à la partie suivante. */
const FAV = 'manigames:fete-perso';
const favFace = () => { try { return localStorage.getItem(FAV); } catch { return null; } };

/** Écran manette (ouvert via le QR code). */
export function controller(root, params) {
  const room = (params.get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  let id = 'c-' + Math.random().toString(36).slice(2, 8);
  const tel = phoneId(), dev = Math.random().toString(36).slice(2, 10); // tel : ce navigateur, gardé d'une page à l'autre ; dev : ce téléphone, pour qu'une place n'en ait qu'un
  let tab = false, notMe = false, asking = false, touched = false; // voir sendJoin ; asking : « C'est toi ? » est affiché ; touched : prénom en cours de saisie
  let left = false, beatAt = 0, renewAt = 0, wait = 10000, seats = [], lock = null;
  let me = null, name = '', joined = false, photo = null, last = null, end = null, stopCam = null, waitTimer = null, status = 'signal';
  const net = padNet(room, (st) => { status = st; showStatus(); if (st === 'online' && joined && !left && !asking) sendJoin({ auto: !!me }); });
  /** tab : page rechargée, la place est reprise sans rien demander ; other : c'est bien une autre personne que celle du même prénom. */
  function sendJoin(extra = {}) { net.send({ type: 'join', id, name, dev, tel, tab: tab ? 1 : 0, other: notMe ? 1 : 0, face: favFace(), ...extra }); }
  document.title = 'Manette · Minigames';
  const tell = (phase) => tellFrame({ part: 'pad', phase, game: last?.game, joined: !!me && !left });
  const wrap = h('div.fete-pad');
  let awayEl = null, awayTimer = null; // l'organisateur est parti
  const statusEl = h('p.faint', { style: { position: 'fixed', left: 0, right: 0, bottom: '12px', margin: 0, fontSize: '13px', textAlign: 'center', pointerEvents: 'none' } });
  const gameRoot = h('div', { style: { position: 'fixed', inset: 0, zIndex: 10, display: 'none' } });
  // Toujours un moyen de sortir, sauf pendant les épreuves (caché par la feuille de style selon wrap.dataset.phase)
  const quitBtn = h('button.btn.btn-icon.fete-quit', { class: framed ? 'framed' : '', 'aria-label': 'Quitter la partie', title: 'Quitter la partie', onclick: () => { sfx.click(); if (framed) tellFrame({ phase: 'ask-quit' }); else if (joined && !left) askQuit(); else toHome(); } }, '✕');
  clear(root).append(wrap, quitBtn, statusEl, gameRoot);
  const clock = padClock((sent) => net.send({ type: 'clock', id, sent }));
  const emos = reactionBar(root, (e) => net.send({ type: 'emo', id, e }));
  const STATUS_TXT = { signal: '⏳ Recherche du salon en ligne…', connecting: '⏳ Liaison directe avec l’écran…', blocked: '🟠 Le réseau bloque la liaison directe, nouvel essai…', online: '🟢 Connecté à l’écran', lost: '🟠 Connexion perdue, reconnexion…', noroom: `🔴 Aucun écran trouvé pour le salon ${room || '????'}`, offline: '🔴 Pas d’Internet, nouvel essai…' };
  function showStatus() { statusEl.textContent = awayEl ? '' : STATUS_TXT[status] || ''; }
  showStatus();

  // places à reprendre : mises à jour sans toucher au prénom en cours de saisie
  const seatBox = h('div.fete-seats');
  const paintSeats = () => seatBox.replaceChildren(...(seats.length ? [h('b', '👋 Tu jouais déjà ? Reprends ta place'), h('div.fete-targets', seats.map(([to, n, emoji, color]) => h('button', { style: { '--pc': color }, onclick: () => { id = to; name = n; enter(); } }, other(to, emoji, color, 36), h('b', { translate: 'no' }, n)))), h('small.faint', 'Sinon, entre dans la partie :')] : []));
  const seatHere = tabSeat(room);
  const hello = () => net.send({ type: 'hello', id, known: [seatHere?.id, ...knownSeats(room).map((x) => x.id)].filter(Boolean) });
  const join = () => {
    const input = h('input.input', { placeholder: 'Ton prénom', maxLength: 14, value: name || knownSeats(room).at(-1)?.name || '', oninput: () => { touched = true; }, style: { textAlign: 'center', fontSize: '20px', width: 'min(100%,340px)' } });
    const go = () => {
      name = input.value.trim(); enter();
    };
    input.onkeydown = (e) => { if (e.key === 'Enter') go(); };
    wrap.replaceChildren(h('div.logo', h('span.logo-mark', { html: icon('logo') }), 'Minigames'), h('h2', `Salon ${room || '????'}`),
      seatBox, input,
      h('button.btn.btn-primary.btn-lg.btn-block', { style: { maxWidth: '340px' }, onclick: go }, 'Rejoindre'));
  };
  /** Même prénom ou même téléphone qu'un joueur déjà là : on demande, plutôt que d'inscrire la personne deux fois. */
  const askTwin = (list) => {
    asking = true; clearTimeout(waitTimer);
    wrap.replaceChildren(h('div', { style: { fontSize: '60px' } }, '👋'), h('div.big-msg', { style: { fontSize: '26px' } }, 'C’est toi ?'), h('p.muted', { style: { maxWidth: '340px', margin: 0 } }, 'Tu es peut-être déjà dans la partie. Touche ton prénom pour reprendre ta place.'),
      h('div.fete-seats', h('div.fete-targets', list.map(([to, n, emoji, color]) => h('button', { style: { '--pc': color }, onclick: () => takeSeat(to, n) }, other(to, emoji, color, 36), h('b', { translate: 'no' }, n))))),
      h('button.btn.btn-lg', { onclick: () => { notMe = true; enter(); } }, 'Non, je suis quelqu’un d’autre'));
  };
  const takeSeat = (to, n) => { dropSeat(id); id = to; name = n; enter(); };
  const enter = () => { joined = true; left = asking = false; saveSeat(room, id, name); newSender(); sendJoin(); guard(); stayAwake(); waiting(); };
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
      h('button.btn.btn-primary.btn-lg', { onclick: () => { net.retry(); sendJoin(); waiting(); } }, 'Réessayer'));
  };
  // ——— Photo de profil : prise dans la page (ou avec l'appareil photo du téléphone), gardée en mémoire seulement ———
  let sender; const newSender = () => { sender?.clear(); sender = blobSender((m) => net.send(m), { from: id }); };
  newSender();
  const mine = (size) => avatar({ ...me, photo }, size);
  const minis = new Map(); let taken = []; // vignettes des autres joueurs ; personnages déjà pris
  const other = (pid, emoji, color, size) => avatar({ emoji, color, photo: minis.get(pid) }, size);
  /** Choix du personnage, pour qui ne veut pas de photo. */
  let paintPersos = null;
  const choosePerso = () => {
    stopCam?.(); const box = h('div');
    paintPersos = () => box.replaceChildren(persoGrid(me, taken, (e) => {
      try { localStorage.setItem(FAV, e); } catch { /* stockage bloqué */ }
      me = { ...me, emoji: e }; net.send({ type: 'perso', id, e }); vibrate(14); show(last);
    }));
    paintPersos();
    wrap.replaceChildren(h('div.big-msg', { style: { fontSize: '26px' } }, 'Choisis ton personnage'), box, h('button.btn', { onclick: () => show(last) }, 'Annuler'));
  };
  /** Recadre au carré et réduit : quelques ko suffisent pour le grand écran. */
  const usePhoto = (src, w, hgt, mirror) => {
    const c = document.createElement('canvas'); c.width = c.height = 240;
    const g = c.getContext('2d'), side = Math.min(w, hgt);
    if (mirror) { g.translate(240, 0); g.scale(-1, 1); }
    g.imageSmoothingQuality = 'high'; g.drawImage(src, (w - side) / 2, (hgt - side) / 2, side, side, 0, 0, 240, 240);
    let q = 0.75; do { photo = c.toDataURL('image/jpeg', q); q -= 0.12; } while (photo.length > 24000 && q > 0.3);
    sendPhoto(); vibrate(20); show(last);
  };
  const pickFile = () => {
    const inp = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' } }); inp.setAttribute('capture', 'user');
    inp.onchange = () => { const f = inp.files[0]; inp.remove(); if (!f) return; const im = new Image(); im.onload = () => { usePhoto(im, im.naturalWidth, im.naturalHeight); URL.revokeObjectURL(im.src); }; im.src = URL.createObjectURL(f); };
    document.body.append(inp); inp.click();
  };
  const camera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) { pickFile(); return; }
    const token = {}; let stream = null;
    stopCam = () => { token.off = true; stream?.getTracks().forEach((x) => x.stop()); stopCam = null; };
    const video = h('video', { playsInline: true, muted: true, autoplay: true });
    const shoot = h('button.btn.btn-primary.btn-lg', { disabled: true, onclick: () => { const w = video.videoWidth, hh = video.videoHeight; if (!w) return; usePhoto(video, w, hh, true); } }, '📸 Clic !');
    wrap.replaceChildren(h('div.big-msg', { style: { fontSize: '26px' } }, 'Souris !'), h('div.fete-cam', { style: { '--pc': me.color } }, video), shoot, h('button.btn', { onclick: () => show(last) }, 'Annuler'));
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } }, audio: false });
      if (token.off) { stream.getTracks().forEach((x) => x.stop()); return; }
      video.srcObject = stream; video.onloadeddata = () => { shoot.disabled = false; }; await video.play();
    } catch (e) {
      if (token.off || e?.name === 'AbortError') return;
      stopCam?.();
      wrap.replaceChildren(h('div', { style: { fontSize: '60px' } }, '📷'), h('div.big-msg', { style: { fontSize: '24px' } }, 'La caméra n’est pas disponible ici'),
        h('p.muted', { style: { maxWidth: '340px' } }, 'Autorise la caméra dans ton navigateur, ou passe par l’appareil photo du téléphone.'), h('button.btn.btn-primary.btn-lg', { onclick: pickFile }, 'Ouvrir l’appareil photo'), h('button.btn', { onclick: () => show(last) }, 'Annuler'));
    }
  };
  const sendPhoto = () => { sender.clear(); sender.send('photo-' + Math.random().toString(36).slice(2, 8), photo); };
  const photoButtons = () => [
    h('button.btn.btn-lg', { class: photo ? '' : 'btn-primary', onclick: camera }, photo ? '📸 Refaire la photo' : '📸 Prendre ma photo'),
    photo ? '' : h('button.btn', { onclick: choosePerso }, '🎭 Changer de personnage'),
    photo ? h('button.btn.btn-sm.btn-ghost', { onclick: () => { photo = null; sender.clear(); net.send({ type: 'nophoto', id }); show(last); } }, 'Retirer la photo') : '',
    h('p.faint', { style: { maxWidth: '330px', fontSize: '13px', margin: 0 } }, 'Facultatif. Ta photo remplace ton personnage sur le grand écran, les téléphones des joueurs et l’image souvenir. Elle n’est enregistrée nulle part : elle disparaît quand on ferme la page.'),
  ];
  /** Coup de pouce : chacun peut le demander ou l'enlever sur son téléphone, à l'accueil et pendant les règles. */
  const helpButton = () => h('button.btn.btn-sm.fete-help-pad', { 'aria-pressed': String(!!me.help), onclick: () => { net.send({ type: 'help', id, on: !me.help }); vibrate(10); } }, me.help ? '⏳ Coup de pouce activé' : '⏳ Trop rapide ? Coup de pouce');
  const home = () => wrap.replaceChildren(mine(130), h('div.big-msg', photo ? 'Superbe !' : 'C’est bon !'), h('p.muted', { style: { margin: 0 } }, 'Regarde le grand écran, la partie va commencer.'), ...photoButtons(), helpButton());
  // ——— Règles, fin d'épreuve, fin de soirée ———
  const goBtn = (txt, mic) => {
    // petit délai : on évite de lancer sans le vouloir en tapant encore
    const b = h('button.btn.btn-primary.btn-lg.btn-block', { disabled: true, style: { maxWidth: '360px', minHeight: '76px', fontSize: '22px' }, onclick: async () => { b.disabled = true; vibrate(20); if (mic) await askMic(); /* sans l'accord, on lance quand même : jeu au doigt */ if (b.isConnected) net.send({ type: 'go', id }); } }, txt);
    setTimeout(() => { b.disabled = false; }, 1200);
    return b;
  };
  /** Joueur 1 : fait apparaître le QR code sur le grand écran pour un joueur qui a perdu la partie. */
  const qrButton = () => h('button.btn.btn-sm.btn-ghost', { onclick: () => { net.send({ type: 'qr', id }); vibrate(10); } }, '📱 Un joueur est sorti ? QR code à l’écran');
  /** Joueur 1 : retire de la partie quelqu'un qui a dû partir, sans toucher au grand écran. */
  let peopleBox = null, kick = null;
  const closePeople = () => { peopleBox?.remove(); peopleBox = kick = null; };
  const openPeople = () => { closePeople(); root.append(peopleBox = h('div.fete-leave', { onclick: (e) => { if (e.target === e.currentTarget) closePeople(); } })); paintPeople(null); net.send({ type: 'people', id }); vibrate(10); };
  function paintPeople(list) {
    peopleBox.replaceChildren(h('div.panel', h('div.big-msg', { style: { fontSize: '24px' } }, 'Qui a dû partir ?'), h('p.muted', { style: { margin: 0 } }, 'Le joueur retiré ne compte plus. S’il revient, il retrouve ses points.'),
      list?.length ? h('div.players-list.fete-people', list.map(([to, n, emoji, color, off]) => h('div.player-row', other(to, emoji, color, 34), h('b', { translate: 'no', style: { color, flex: 1, textAlign: 'left' } }, n), off ? h('span', { title: 'Absent' }, '📵') : '',
        h('button.btn.btn-sm', { class: kick === to ? 'btn-danger' : '', onclick: () => { if (kick === to) { kick = null; net.send({ type: 'remove', id, who: to }); } else { kick = to; paintPeople(list); } vibrate(10); } }, kick === to ? 'Retirer ?' : '✖ Retirer')))) : h('p', list ? 'Personne à retirer.' : '⏳'),
      h('button.btn.btn-primary.btn-block', { onclick: closePeople }, 'Fermer')));
  }
  const bossButtons = () => [qrButton(), h('button.btn.btn-sm.btn-ghost', { onclick: openPeople }, '✖ Retirer un joueur parti')];
  // ——— Bonus ———
  let hand = null, fxNote = null;
  const bonusBox = h('div.fete-bonus');
  const sendBonus = (b, to) => { net.send({ type: 'bonus', id, b, to }); vibrate(14); };
  const paintBonus = () => {
    if (!hand?.open || (!hand.hand.length && !hand.played)) { bonusBox.replaceChildren(); return; }
    if (hand.played) {
      const B = bonusOf(hand.played[0]);
      bonusBox.replaceChildren(h('div.fete-bonus-card.on', h('span.ic', B.icon), h('div', h('b', B.name), hand.played[1] ? h('small', `Cible : ${hand.played[1]}`) : h('small', '🤫 Bonus prêt !'))), h('button.btn.btn-sm.btn-ghost', { onclick: () => sendBonus(null) }, 'Reprendre ce bonus'));
      return;
    }
    bonusBox.replaceChildren(h('b', '🎁 Jouer un bonus ? (facultatif)'), ...hand.hand.map((k) => { const B = bonusOf(k), off = hand.no.includes(k);
      return h('button.fete-bonus-card', { disabled: off, onclick: () => (B.target ? target(B) : sendBonus(k)) }, h('span.ic', B.icon), h('div', h('b', B.name), h('small', off ? 'Ne sert à rien dans cette épreuve' : B.desc))); }));
  };
  const target = (B) => {
    const list = hand.who.filter((q) => B.target === 'any' || q[4]);
    bonusBox.replaceChildren(h('b', B.target === 'any' ? `${B.icon} Qui va gagner ?` : `${B.icon} Contre qui ?`), h('div.fete-targets', list.map(([to, n, emoji, color, , help]) => h('button', { disabled: !!(B.prank && help), style: { '--pc': color }, onclick: () => sendBonus(B.id, to) }, other(to, emoji, color, 36), h('b', { translate: 'no' }, n)))),
      B.prank && list.some((q) => q[5]) ? h('small.faint', 'Pas de farce contre un joueur avec coup de pouce ⏳') : '', h('button.btn.btn-sm.btn-ghost', { onclick: paintBonus }, 'Annuler'));
  };
  /** Farce reçue : retourne ou brouille l'écran jusqu'à la fin de l'épreuve. */
  const prank = (fx) => { wrap.classList.toggle('fx-flip', fx?.[0] === 'flip'); wrap.classList.toggle('fx-fog', fx?.[0] === 'fog'); fxNote?.remove(); fxNote = null;
    if (fx) { root.append(fxNote = h('div.fete-fx', say(fx[0] === 'flip' ? '🙃 {0} a retourné ton écran !' : '🌫️ {0} t’envoie du brouillard !', fx[1]))); vibrate([40, 40, 40]); } };
  const ready = (m) => {
    const mineToGo = m.boss === id || m.boss === '*';
    wrap.replaceChildren(m.final ? h('div.fete-final', '🔥 POINTS DOUBLÉS') : '', h('div.ic', { style: { fontSize: '60px', lineHeight: 1.1 } }, m.icon), h('div.big-msg', { style: { fontSize: '28px' } }, m.name),
      h('div.panel.how', { style: { padding: '16px 18px', fontSize: '18px', lineHeight: 1.4, maxWidth: '420px' } }, m.how), m.motion ? motionBox() : '', m.mic ? micBox() : '',
      mineToGo ? goBtn('▶ Lancer l’épreuve', m.mic) : h('p.muted', `Lis bien les règles ! ${m.bossName || '…'} lance l’épreuve.`),
      mineToGo ? h('p.faint', { style: { margin: 0 } }, 'Attends que tout le monde ait lu les règles.') : '', bonusBox, photo ? '' : h('button.btn.btn-sm', { onclick: camera }, '📸 Prendre ma photo'), helpButton(), ...(m.boss === id ? bossButtons() : []));
    paintBonus();
  };
  const result = (m) => {
    const r = (m.rows || []).find((x) => x[0] === id);
    if (!r) { wrap.replaceChildren(mine(110), h('div.big-msg', 'Regarde l’écran')); return; }
    const [, place, gain, pts, rank] = r, won = place === 1;
    const extra = m.b?.[id], fresh = !m.b && hand?.fresh && bonusOf(hand.fresh);
    const line = won ? (m.tie ? 'Vainqueur ex æquo !' : 'Tu gagnes l’épreuve !') : gain ? `${place}e de l’épreuve` : 'Pas de point cette fois';
    wrap.replaceChildren(won ? h('div.fete-winner', mine(130)) : mine(110), h('div.big-msg', line), gain ? h('div.score-big.grad-text', `+${gain}`) : h('div', { style: { fontSize: '50px' } }, '💪'),
      extra ? h('div.fete-extra', { class: extra > 0 ? 'up' : 'down' }, `🎁 Bonus : ${extra > 0 ? '+' : '−'}${Math.abs(extra)}`) : '', fresh ? h('div.fete-extra', '🎁 Nouveau bonus : ', h('b', `${fresh.icon} ${tr(fresh.name)}`)) : '',
      h('p.muted', { style: { margin: 0 } }, `Total : ${ptsTxt(pts)}`), h('p.muted', { style: { margin: 0 } }, rank === 1 ? 'Tu es en tête de la soirée 👑' : `Tu es ${rank}e de la soirée`), ...(m.boss === id ? [goBtn('Suite ▶'), ...bossButtons()] : []));
    if (won) vibrate([30, 50, 30]);
  };
  /** Soirée finie : XP et succès pour ce téléphone (le message vient de l'écran, on n'en garde que ce qu'on attend). */
  const reward = (m) => {
    const r = (m.rows || []).find((x) => x[0] === id); if (!r || typeof m.uid !== 'string') return null;
    const games = [...new Set((m.did?.[id] || []).map((i) => m.games?.[i]).filter((x) => EPREUVES.some((E) => E.id === x)))];
    const got = recordGame(byId('mode-fete'), { multi: true, fete: { uid: m.uid.slice(0, 20), players: m.rows.length, place: r[4] > 0 ? r[1] : null, won: r[4] > 0 && (m.won || []).includes(id), far: !!m.far, games } }, GAMES);
    return got.xp ? got : null;
  };
  const rewardBox = (g) => h('div.xp-block', { style: { width: '100%', maxWidth: '420px' } },
    h('div.xp-head', h('b', `+${g.xp} XP`), h('span.faint', g.levelUp ? `Niveau ${g.levelUp.to} atteint !` : `Niveau ${g.after.lvl} · ${g.after.title}`)),
    h('div.xp-lines', g.lines.slice(0, 6).map(([t, x]) => h('span', t, ` +${x}`))),
    g.achievements.length ? h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px' } }, g.achievements.map((a) => h('span.chip.anim-pop', { title: a.desc }, a.icon, ' ', h('span', a.name)))) : '');
  const ending = () => {
    const r = (end.rows || []).find((x) => x[0] === id);
    const won = (end.won || []).includes(id);
    wrap.replaceChildren(h('div', { class: won ? 'fete-winner' : '' }, avatar({ ...me, photo: end.lobby ? photo : end.photo }, 110)), h('div.big-msg', { style: { fontSize: '26px' } }, won ? '🏆 Tu gagnes la soirée !' : say(end.phrase || '', tr(end.who || ''))),
      r ? h('div.fete-award', h('div', h('b', r[3]), h('small', `${placeTxt({ place: r[1], v: r[4] })} · ${ptsTxt(r[4])}`)), h('span.ic', r[2])) : '',
      end.got ? rewardBox(end.got) : '',
      ...(end.lobby ? [h('p.muted', { style: { margin: 0 } }, photo ? 'C’est bon ! Une nouvelle partie se prépare !' : 'Une nouvelle partie se prépare !'), ...photoButtons()] : []),
      end.pic ? souvenirCard(end.pic) : h('p.muted', '📸 L’image souvenir arrive…'));
  };
  const pictures = blobReceiver((m, data) => {
    if (m.key.startsWith('mini-')) { const who = m.key.slice(5, m.key.lastIndexOf('-')); if (isImageData(data) && last?.phase !== 'end') { minis.set(who, data); if (!joined) paintSeats(); } return; }
    if (m.key.startsWith('face-')) { if (m.key.startsWith(`face-${id}-`) && isImageData(data) && !photo) { photo = data; if (!stopCam && (!last || last.phase === 'lobby')) show(last); } return; }
    if (end && isImageData(data)) { end.pic = data; if (last?.phase === 'end' || last?.phase === 'lobby') { if (!stopCam) ending(); } } }, (need) => net.send({ type: 'need', to: 'host', ...need }));
  const pad = (msg) => {
    const b = h('button.fete-tap', { style: { '--pc': me.color }, 'aria-label': 'Tape ici',
      onpointerdown: (e) => { e.preventDefault(); net.send({ type: 'tap', id, at: clock.at(e) }); vibrate(8); b.animate([{ transform: 'scale(.94)' }, { transform: 'scale(1)' }], { duration: 120 }); } }, photo ? h('img', { src: photo, alt: '', draggable: false }) : me.emoji);
    wrap.replaceChildren(h('div.big-msg', msg), b, h('p.muted', 'Regarde le grand écran et tape ici.'));
  };
  // Boutons de réponse (quiz, vote, couleurs…). count > 1 : une suite de touches (mémoire).
  const choose = (m) => {
    const need = Math.max(1, m.count || 1); let n = 0;
    const mine = m.tries?.[id], slots = m.tries && h('div.essais-choix', Array.from({ length: need }, () => h('i')));
    const prog = slots || h('p.muted', need > 1 ? `0 / ${need}` : m.slow ? 'Prends ton temps' : 'Réponds vite !');
    // même disposition que sur le grand écran : 2 colonnes, même ordre, mêmes couleurs
    const grid = h('div.fete-pad-tiles', { style: { '--n': m.cols }, class: `${m.cols === 1 ? 'one' : m.cols > 2 ? 'dense' : ''} ${m.cols > 2 ? '' : (m.choices || []).length > 8 ? 'many crowd' : (m.choices || []).length > 4 ? 'many' : ''}` }, (m.choices || []).map((c) => h('button', { disabled: !!(m.cut?.[id]?.includes(c.k) || m.cut?.['*']?.includes(c.k)),
      style: { background: c.c || '#555', color: c.f || '#fff', fontSize: String(c.t).length > 14 ? '18px' : '24px' },
      onpointerdown: (e) => {
        e.preventDefault(); if (n >= need) return;
        n++; net.send({ type: 'pick', id, q: m.q, k: c.k, i: n - 1 }); vibrate(10);
        e.currentTarget.animate([{ transform: 'scale(.92)' }, { transform: 'scale(1)' }], { duration: 140 });
        if (slots) slots.children[n - 1].style.background = c.c; else if (need > 1) prog.textContent = `${n} / ${need}  ${'●'.repeat(n)}`;
        if (n >= need) wrap.replaceChildren(c.p ? other(c.p, c.s, '#fff', 110) : h('div', { style: { fontSize: '70px' } }, need > 1 ? '🧩' : (c.s && c.s.length <= 2 ? c.s : '✔️')), h('div.big-msg', 'Réponse envoyée !'), need > 1 ? '' : h('p', { style: { fontWeight: 700 } }, c.t), h('p.muted', 'Regarde le grand écran.'));
      },
    }, c.p && minis.has(c.p) ? h('div', other(c.p, c.s, '#fff', 44)) : c.s && c.s !== c.t ? h('div.s', c.s) : '', c.t)));
    wrap.replaceChildren(h('div.big-msg', { style: { fontSize: '22px' } }, m.labels?.[id] || m.label || 'Choisis !'), mine ? h('div.essais-tel', essaiCard({ who: tr('Tes essais'), color: me.color, essais: mine })) : '', ...(slots ? [slots, grid] : [grid, prog]));
  };
  // Pavé numérique (estimations)
  const numberPad = (m) => {
    let v = '';
    const u = m.unit, shown = h('div.fete-typed'), show = () => shown.replaceChildren(h('b.mono', v ? withUnit(v, { k: u?.k }) : u?.k ? '? 000' : '?'), u?.sym ? h('span', u.sym) : '');
    show();
    const key = (t, f, extra = {}) => h('button.btn', { style: { minHeight: 'clamp(46px,8vh,64px)', fontSize: '26px', fontWeight: 800, ...extra }, onpointerdown: (e) => { e.preventDefault(); f(); vibrate(6); show(); } }, t);
    const send = () => { if (!v) return; net.send({ type: 'num', id, q: m.q, v: Number(v) }); wrap.replaceChildren(h('div', { style: { fontSize: '70px' } }, '🔢'), h('div.big-msg', `Envoyé : ${withUnit(v, u)}`), h('p.muted', 'Regarde le grand écran.')); };
    wrap.replaceChildren(h('div.big-msg', { style: { fontSize: u ? 'clamp(17px,2.8vh,22px)' : '22px' } }, m.labels?.[id] || m.label || 'Ton nombre ?'), u?.word ? h('div.fete-unit-tag', h('span', u.icon), h('b', u.word)) : '', shown,
      h('div.fete-keys', { style: { display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '8px', width: 'min(90vw,340px)' } },
        [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => key(String(d), () => { if (v.length < 4) v = (v === '0' ? '' : v) + d; })),
        key('⌫', () => { v = v.slice(0, -1); }), key('0', () => { if (v && v.length < 4) v += '0'; }), key('OK', send, { background: 'linear-gradient(135deg,#7c5cff,#00d1b2)', color: '#fff' })));
  };
  // Jeu du catalogue, lancé sur ce téléphone (même graine pour tous)
  let game = null, mini = null; // mini : { r, stop }, mini-jeu en cours (fete-manette.js)
  const stopMini = () => { mini?.stop(); mini = null; };
  const stopGame = () => { if (!game) return; game.unmount?.(); clearInterval(game.tick); game.chip?.remove(); game = null; emos.inGame(null); clear(gameRoot); gameRoot.style.display = 'none'; document.title = 'Manette · Minigames'; };
  const playGame = async (m) => {
    if (game?.round === m.r) { if (game.sent) net.send(game.sent); else if (game.live) net.send(game.live); return; }
    stopGame();
    const g = game = { round: m.r, sent: null, live: null }, end = performance.now() + m.ms;
    const [{ mountGame }, { byId }] = await Promise.all([import('../shell.js'), import('./index.js')]);
    if (game !== g) return;
    const meta = byId(m.game);
    if (!meta) { wrap.replaceChildren(h('div.big-msg', 'Ce jeu n’existe pas sur ce téléphone'), h('p.muted', 'Recharge la page puis rescanne le QR code.')); return; }
    gameRoot.style.display = '';
    const sendScore = (msg) => { if (g.sent) return; g.sent = { type: 'score', id, round: m.r, ...msg }; net.send(g.sent); };
    // score en cours, 2 fois par seconde au plus ; le dernier part toujours
    const flush = () => { if (!g.live || g.sent || g.live === g.told) return; g.told = g.live; net.send(g.live); };
    g.chip = h('div.fete-left'); g.chip.hidden = true; // prend la place du titre du jeu, sans rien cacher
    g.tick = setInterval(() => {
      flush(); const s = Math.max(0, Math.ceil((end - performance.now()) / 1000));
      if (s > 15 || g.sent) { g.chip.hidden = true; return; }
      if (!g.chip.isConnected) (gameRoot.querySelector('.game-header .title') || root).append(g.chip);
      if (g.chip.hidden) vibrate(60); g.chip.hidden = false; g.chip.textContent = `⏳ ${s} s`;
    }, 500);
    g.unmount = mountGame(gameRoot, meta, {
      seed: m.seed, deal: m.deal, mode: m.mode,
      onLive: (v, t) => { if (Number.isFinite(v)) g.live = { type: 'live', id, r: m.r, v: Math.round(v * 100) / 100, t: t == null ? undefined : String(t).slice(0, 16) }; },
      onEnd: (res, lower) => { flush(); sendScore({ score: res.score ?? null, display: String(res.display ?? res.score ?? '–'), lower }); },
      onQuit: () => { flush(); sendScore({ quit: true }); stopGame(); wrap.replaceChildren(h('div', { style: { fontSize: '70px' } }, '🏳️'), h('div.big-msg', 'Tu as abandonné'), h('p.muted', 'Regarde le grand écran, la course continue.')); },
    });
    emos.inGame(gameRoot.querySelector('.game-header'));
  };
  const hold = (text) => wrap.replaceChildren(mine(110), h('div.big-msg', text), h('p.muted', 'Garde ce téléphone en main.'));
  /** Affiche l'état envoyé par le grand écran (null : accueil). */
  function show(m) {
    if (m?.phase === 'mini' && mini?.r === m.r) return; // manette reconnectée : le mini-jeu continue
    if (!['ready', 'countdown', 'mini', 'pause'].includes(m?.phase)) closeMic();
    if (m) setAway(false);
    stopCam?.(); stopMini(); last = m; paintPersos = null; tell(m?.phase || 'home'); wrap.dataset.phase = m?.phase || 'home';
    if (['ready', 'result', 'lobby', 'end'].includes(m?.phase)) prank(null);
    if (m?.phase === 'jeu') { playGame(m); return; }
    stopGame();
    if (m && !['end', 'lobby'].includes(m.phase)) end = null;
    if (!m) return home();
    if (m.phase === 'lobby') { if (end) { if (photo && !end.lobby) sendPhoto(); end.lobby = true; ending(); } else home(); }
    if (m.phase === 'mini') mini = { r: m.r, stop: miniPad(wrap, { ...m, late: clock.since(m.at) }, me, (x) => net.send({ type: 'live', id, r: m.r, ...x })) };
    if (m.phase === 'play') { if (m.out?.[id]) hold(m.out[id]); else pad((m.per && m.per[id]) || m.label || 'GO !'); }
    if (m.phase === 'choose') { if (m.out?.[id]) hold(m.out[id]); else choose(m); }
    if (m.phase === 'number') numberPad(m);
    if (m.phase === 'ready') ready(m);
    if (m.phase === 'result') result(m);
    if (m.phase === 'end') { if (!end) { end = { ...m, photo, got: reward(m) }; sender.clear(); minis.clear(); } ending(); }
    if (m.phase === 'countdown') wrap.replaceChildren(h('div.countdown', '3…'));
    if (m.phase === 'pause') hold(m.per?.[id] || m.text || 'Regarde l’écran');
  }
  net.on((m) => {
    if (m.type === 'seats' && m.to === id && !joined) {
      seats = m.list || [];
      // même onglet rechargé, ou une seule place libre connue de ce téléphone : on la reprend sans rien demander
      const mine = knownSeats(room).map((x) => x.id), free = seats.filter((x) => x[4] && mine.includes(x[0]));
      const typing = touched;
      const back = typing ? null : seats.find((x) => x[0] === seatHere?.id) || (free.length === 1 ? free[0] : null);
      if (back) { id = back[0]; name = back[1]; enter(); } else paintSeats();
    }
    if (m.type === 'beat' && !joined) hello();
    if (m.type === 'roll' && joined && !left && !asking) sendJoin({ auto: !!me });
    if (m.type === 'twin' && m.to === id && joined && !me && !asking && m.list?.length) { if (m.sure) takeSeat(...m.list[0]); else askTwin(m.list); }
    if (m.type === 'kicked' && m.id === id && joined && !left) { dropSeat(id); gone('👋', 'Tu as été retiré de la partie', 'Revenir dans la partie'); }
    if (m.type === 'people' && m.to === id && peopleBox) paintPeople(m.list || []);
    if (m.type === 'freed' && m.id === id && m.dev === dev && joined && !left) gone('📱', 'Ta place est libre pour un autre téléphone', 'Reprendre ma place ici');
    if (m.type === 'beat' && joined && !left) {
      setAway(!!m.away);
      beatAt = Date.now(); wait = 10000;
      if (!asking && !(m.ids || []).includes(id)) sendJoin({ auto: !!me });
    }
    if (m.type === 'late' && m.id === id && !me) {
      clearTimeout(waitTimer);
      wrap.replaceChildren(h('div', { style: { fontSize: '70px' } }, m.full ? '🙈' : '⏳'), h('div.big-msg', m.full ? `Le salon est complet (${MAX_PLAYERS} joueurs)` : 'Une épreuve est en cours'), h('p.muted', m.full ? 'Attends qu’une place se libère.' : 'Tu entres dans la partie dès la prochaine épreuve.'));
    }
    if (m.type === 'welcome' && m.id === id) {
      if (left) return;
      beatAt = Date.now(); saveSeat(room, id, m.name || name);
      if (m.photo && photo) sendPhoto();
      const first = !me, helped = !!me?.help !== !!m.help, changed = me && me.emoji !== m.emoji; me = m; tab = notMe = false; clock.start(); clearTimeout(waitTimer); emos.show(true);
      if (first) { show(null); vibrate(30); }
      else if (changed && !stopCam && (!last || last.phase === 'lobby')) show(last);
      else if (helped) document.querySelector('.fete-help-pad')?.replaceWith(helpButton());
    }
    if (!joined && m.type === 'part' && m.to === 'pads' && String(m.key).startsWith('mini-')) pictures.part(m);
    if (!me || left) return;
    if (m.type === 'clock' && m.to === id) clock.reply(m);
    if (m.type === 'need' && m.to === id) sender.onNeed(m);
    if (m.type === 'part' && m.to === 'pads') pictures.part(m);
    if (m.type === 'faces') {
      taken = (m.used || []).filter((x) => x[0] !== id).map((x) => x[1]);
      minis.forEach((_, k) => { if (!(m.pics || []).includes(k)) minis.delete(k); });
      paintPersos?.();
    }
    if (m.type === 'note' && m.to === id && ['play', 'mini'].includes(last?.phase)) { const t = wrap.querySelector('.big-msg'); if (t) t.textContent = m.text; if (m.buzz) vibrate(m.buzz); }
    if (m.type === 'hand' && m.to === id) { hand = m; paintBonus(); }
    if (m.type === 'fx') prank(m.fx?.[id]);
    if (m.type === 'state' && (!m.to || m.to === id)) show(m);
  });
  // ——— Rester dans la partie : signe de vie, écran allumé, retour arrière sans sortie ———
  const alive = () => { if (joined && !left && document.visibilityState === 'visible') net.send({ type: 'alive', id, dev }); };
  /** Silence de l'écran alors qu'il donnait des nouvelles : la liaison est morte, on la refait (de moins en moins souvent). */
  const check = (max) => { if (!joined || left || !beatAt || Date.now() - beatAt < max || Date.now() - renewAt < wait) return; renewAt = Date.now(); wait = Math.min(60000, wait * 1.6); net.renew(); };
  /** Sortie de la page. Dans un cadre, c'est la page entière qui s'en va (main.js). */
  const toHome = () => { bye(); left = true; location.hash = '#/'; };
  const homeBtn = () => h('button.btn', { onclick: toHome }, 'Accueil');
  /** L'organisateur a quitté : on attend un instant, car une nouvelle partie passe aussi par là. */
  function setAway(on) {
    if (!on) { clearTimeout(awayTimer); awayTimer = null; if (awayEl) { awayEl.remove(); awayEl = null; quitBtn.hidden = false; showStatus(); tell(last?.phase || 'home'); if (me) emos.show(true); } return; }
    if (awayEl || awayTimer) return;
    awayTimer = setTimeout(() => {
      awayTimer = null; if (left || !joined) return;
      const over = !!end; // soirée finie : le résultat et l'image souvenir restent là
      if (!over) { clearTimeout(waitTimer); ask?.remove(); closePeople(); prank(null); show(null); emos.show(false); }
      awayEl = over ? h('div.fete-away-bar', { role: 'status' }, h('b', '👋 L’organisateur a quitté la partie'), homeBtn())
        : h('div.fete-away', { role: 'status' }, h('div', { style: { fontSize: '60px' } }, '👋'), h('div.big-msg', 'L’organisateur a quitté la partie'), h('p.muted', { style: { maxWidth: '340px', margin: 0 } }, 'Si la soirée reprend, tu y reviendras tout seul : laisse cette page ouverte.'), h('button.btn.btn-primary.btn-lg', { onclick: toHome }, 'Accueil'));
      root.append(awayEl); quitBtn.hidden = true; showStatus(); if (!over) tell('gone');
    }, 1200);
  }
  const pulse = setInterval(() => { if (joined && !left && beatAt && Date.now() - beatAt > 12000 && ['noroom', 'blocked'].includes(status)) setAway(true); alive(); if (document.visibilityState === 'visible') check(11000); }, 4000);
  async function stayAwake() { try { if (joined && !left && !lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch { lock = null; /* refusé ou absent : le téléphone peut se mettre en veille, la place est gardée */ } }
  const visible = () => { if (document.visibilityState !== 'visible') return; wait = 10000; stayAwake(); check(5000); alive(); };
  const online = () => { if (joined && !left) { renewAt = Date.now(); net.renew(); } };
  /** Étape d'historique en plus : le bouton ou le geste « retour » demande confirmation au lieu de quitter. */
  function guard() { if (joined && !left && !history.state?.fetePad) pushStep({ fetePad: 1 }); }
  let ask = null;
  const popped = () => { if (joined && !left && !history.state?.fetePad && location.hash.startsWith('#/manette')) { guard(); askQuit(); } };
  function askQuit() {
    ask?.remove();
    root.append(ask = h('div.fete-leave', h('div.panel', h('div.big-msg', { style: { fontSize: '26px' } }, 'Quitter la partie ?'), h('p.muted', 'Tes points sont gardés si tu reviens.'),
      h('button.btn.btn-primary.btn-lg.btn-block', { onclick: () => { ask.remove(); } }, 'Continuer à jouer'), h('button.btn.btn-ghost', { onclick: () => { ask.remove(); quit(); } }, 'Quitter'))));
  }
  const gone = (ic, title, again) => {
    left = true; setAway(false); quitBtn.hidden = true; tell('gone'); emos.show(false); stopCam?.(); stopGame(); stopMini(); prank(null); ask?.remove(); closePeople(); lock?.release();
    wrap.replaceChildren(h('div', { style: { fontSize: '60px' } }, ic), h('div.big-msg', title), h('button.btn.btn-primary.btn-lg', { onclick: () => { me = null; quitBtn.hidden = false; enter(); } }, again), homeBtn());
  };
  const quit = () => { net.send({ type: 'leave', id, dev }); gone('👋', 'Tu as quitté la partie', 'Revenir dans la partie'); };
  // Page fermée : l'écran garde la place (et on revient si le navigateur la ressort de son cache)
  const bye = () => { if (me && !left) net.send({ type: 'leave', id, dev }); };
  const back = (e) => { if (e.persisted) online(); };
  const evs = [[window, 'pagehide', bye], [window, 'pageshow', back], [window, 'online', online], [window, 'popstate', popped], [document, 'visibilitychange', visible], [window, 'pointerdown', () => { guard(); if (!lock) stayAwake(); }]];
  evs.forEach(([t, k, f]) => t.addEventListener(k, f));
  // tirer vers le bas ne recharge pas la page en plein jeu
  const page = document.documentElement, over = page.style.overscrollBehavior; page.style.overscrollBehavior = 'none';
  hello();
  // page rechargée : on retourne à sa place sans repasser par le prénom, qui ferait croire que l'inscription a raté
  if (seatHere) { ({ id, name } = seatHere); tab = true; enter(); } else join();
  return () => { evs.forEach(([t, k, f]) => t.removeEventListener(k, f)); clearInterval(pulse); clearTimeout(awayTimer); clock.stop(); lock?.release(); page.style.overscrollBehavior = over; clearTimeout(waitTimer); stopCam?.(); pictures.clear(); sender.clear(); stopGame(); stopMini(); emos.close(); bye(); net.close(); };
}
