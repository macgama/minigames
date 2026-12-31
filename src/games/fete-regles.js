/**
 * Mode Fête : les règles de chaque épreuve en trois petits dessins, sur le grand écran.
 * Une image par idée, une phrase courte dessous. La règle complète (how) reste sur les téléphones.
 * Une carte : [dessin, phrase, genre]. genre : 'ok' (ce qu'il faut faire, cadre vert), 'ko' (le piège, cadre rouge) ou rien.
 */
import '../styles/fete-regles.css';
import { h } from '../core/dom.js';
import { avatar } from './fete-ui.js';
import { ART, CHAIR } from './fete-decors.js';
import { POUPEE, GOBELET, BOUCHON } from './fete-epreuves.js';
import { DESSINS, balle } from './fete-capteurs-dessins.js';
import { beamMeter } from './fete-mine.js';
import { t } from '../core/i18n.js';
import { INKS, ROUGE, BLEU, VERT, JAUNE, SUR_JAUNE } from '../data/encres.js';

// ——— Briques de dessin ———
const FOUR = [ROUGE, BLEU, JAUNE, VERT];
/** Dessin ou emoji à une taille donnée (en em de l'image). */
const e = (txt, size = 1, cls = '') => h('span.e', { class: cls, style: { fontSize: `${size}em` } }, txt);
const art = (svg, w, cls = '') => h('span.art', { class: cls, style: { width: `${w}em` }, html: svg });
const finger = () => h('i.finger', '👆');
/** Un téléphone tenu en main. tap : un doigt le touche. */
const phone = (inside, { tap = false, cls = '' } = {}) => h('span.tel', { class: cls }, h('span.glass', inside), tap ? finger() : '');
const button = () => h('i.push');
/** Le téléphone et son gros bouton. */
const tapper = () => phone(button(), { tap: true });
const quiet = () => h('span.pair', phone(button(), { cls: 'off' }), h('i.no', '✕'));
/** Le grand écran. */
const tv = (inside, cls = '') => h('span.tv', { class: cls }, h('span.glass', inside), h('i.foot'));
/** Les quatre réponses de couleur ; on : celle que le doigt touche. */
const tiles = (on = 1, labels = []) => phone(h('span.four', FOUR.map((c, i) => h('i', { class: i === on ? 'on' : '', style: { background: c, color: c === JAUNE ? SUR_JAUNE : '#fff' } }, labels[i] || '', i === on ? finger() : ''))));
/** Deux ou trois réponses l'une sous l'autre. */
const stack = (list, on = 0) => phone(h('span.stack', list.map(([txt, c], i) => h('i', { style: { background: c, color: c === JAUNE ? SUR_JAUNE : '#fff' } }, txt, i === on ? finger() : ''))));
const pad = (n) => phone(h('span.typed', n), { cls: 'num' });
const then = () => h('i.then', '→');
const both = (...kids) => h('span.pair', kids);
const big = (txt, cls = '') => h('b.big', { class: cls, ...(/\p{L}{3}/u.test(txt) ? {} : { translate: 'no' }) }, txt);
/** Éliminé ou annulé : grisé, avec une croix dans le coin. */
const out = (kid) => h('span.pair.out', kid, h('i.no.small', '✕'));

// ——— Cartes communes ———
const answer = (on) => [tiles(on), 'Réponds sur ton téléphone'];
/** En rythme tranquille, la vitesse ne rapporte rien : on ne la réclame pas. */
const fast = ({ slow }) => (slow ? [both(e('✅', 1.5)), 'Bonne réponse : tu marques, sans te presser', 'ok'] : [both(e('✅', 1.3), e('⚡', 1.3)), 'Juste et rapide : plus de points', 'ok']);
const first = ({ slow, face }) => (slow ? fast({ slow }) : [both(e('⚡', 1.2), face(0, 1.4)), 'Le plus rapide prend un point de plus', 'ok']);
const nearest = [both(e('🎯', 1.9)), 'Le plus proche gagne', 'ok'];
const crowd = (f) => [both(face3(f), e('🎉', 0.9)), 'Vote comme la majorité : tu marques', 'ok'];
const face3 = (f) => h('span.trio', f(0, 1), f(1, 1), f(2, 1));

const RULES = {
  race: (c) => ['', [tapper(), 'Tape le plus vite possible'], [tv(both(art(ART.ROCKET(ROUGE), 1.7, 'fly'), e('🌙', 0.8)), 'night'), 'Chaque tap fait avancer ta fusée'], [both(c.face(0, 1.3), e('🏁', 1.2)), 'Le premier sur la Lune gagne', 'ok']],
  reflex: () => ['3 victoires', [both(tv(h('i.lamp.red')), quiet()), 'Feu rouge : attends, sinon grillé !', 'ko'], [both(tv(h('i.lamp.green')), tapper()), 'Feu vert : le plus rapide gagne la manche', 'ok'], [both(e('⭐', 0.9), e('⭐', 0.9), e('⭐', 0.9)), 'Le premier à 3 manches gagne', 'ok']],
  count: () => ['3 manches', [both(tv(e('🐑', 1), 'grass'), tapper()), 'Un mouton passe : tape une fois', 'ok'], [both(tv(e('🐷', 1), 'grass'), quiet()), 'Un autre animal : ne tape pas', 'ko'], [tv(both(e('🐑', 0.9), e('↩️', 0.6)), 'grass'), 'Un demi-tour ne compte qu’une fois']],
  quiz: (c) => ['5 questions', [tv(big('?')), 'Lis la question sur le grand écran'], answer(1), fast(c)],
  fake: (c) => ['6 affirmations', [tv(e('🗞️', 1.1)), 'Une info étonnante s’affiche'], [stack([['✓', VERT], ['✕', ROUGE]]), 'Vraie ou fausse ? Choisis'], fast(c)],
  calc: (c) => ['6 calculs', [tv(big('7 × 8')), 'Un calcul s’affiche'], [tiles(3), 'Trouve le bon résultat'], fast(c)],
  capital: (c) => ['6 pays', [tv(e('🌍', 1.2)), 'Un pays s’affiche'], [tiles(0), 'Choisis sa capitale'], fast(c)],
  film: (c) => ['', [tv(both(e('🦁', 0.9), e('👑', 0.9))), 'Des emojis cachent un film ou une expression'], [tiles(2), 'Choisis le bon titre'], fast(c)],
  compare: (c) => ['6 duels', [tv(both(e('🐘', 0.9), big('/', 'thin'), e('🐋', 0.9))), 'Deux choses face à face'], [stack([['🐘', BLEU], ['🐋', ROUGE]], 1), 'Laquelle est la plus lourde, la plus haute… ?'], fast(c)],
  stroop: () => { const w = (n, i) => h('b.big.word', { style: { color: INKS[i][1] } }, INKS[n][0]); return ['8 manches', [tv(w(0, 1)), 'Un mot s’affiche dans une autre couleur'], [both(w(0, 1), stack([['', BLEU]])), 'Touche la couleur de l’encre', 'ok'], [both(w(0, 1), stack([['', ROUGE]])), 'Pas la couleur écrite : tu perds 1 point', 'ko']]; },
  poll: (c) => ['4 questions', [tv(both(e('🍕', 0.9), big('/', 'thin'), e('🍔', 0.9))), 'Une question de goût, sans bonne réponse'], crowd(c.face), [out(c.face(3, 1.4)), 'Un avis différent : rien cette fois', 'ko']],
  who: (c) => ['', [tv(e('🫵', 1.2)), 'Qui est le plus susceptible de… ?'], [phone(h('span.faces4', [0, 1, 2, 3].map((i) => c.face(i, 0.62)), finger())), 'Vote pour un joueur'], crowd(c.face)],
  guess: () => ['3 manches', [tv(h('span.scatter', [[8, 12], [34, 48], [60, 8], [78, 56], [14, 66], [52, 64], [84, 14], [38, 4]].map(([x, y]) => h('i', { style: { left: `${x}%`, top: `${y}%` } }, '🍓')))), 'Des objets s’affichent quelques secondes'], [both(e('🙈', 1.1), pad('24')), 'Écris combien tu en as vu'], nearest],
  memo: () => ['3 manches', [tv(h('span.dots', [0, 3, 1].map((i) => h('i', { style: { background: FOUR[i] } })))), 'Retiens la suite de couleurs'], [tiles(0), 'Refais-la dans le même ordre'], [h('span.dots.long', [0, 3, 1, 2, 0].map((i) => h('i', { style: { background: FOUR[i] } }))), 'Elle s’allonge à chaque manche']],
  bomb: (c) => ['', [both(c.face(0, 1.3), art(ART.BOMB, 1.4)), 'Tu as la bombe ?'], [both(tapper(), then(), art(ART.BOMB, 0.9), c.face(1, 1.1)), 'Tape pour la passer à quelqu’un', 'ok'], [both(art(ART.BOOM, 1.9)), 'Elle explose chez toi : éliminé', 'ko']],
  chrono: () => ['', [tv(big('3,00')), 'Le chrono démarre…'], [tv(big('?,??', 'dim')), '…puis disparaît : compte dans ta tête'], [both(big('10,00'), tapper()), 'Tape une seule fois, à 10 secondes', 'ok']],
  balloon: () => ['3 manches', [both(tapper(), art(ART.BALLOON(BLEU), 1.5)), 'Chaque tap gonfle ton ballon : plus gros, plus de points'], [both(art(ART.BALLOON(ROUGE), 1.5, 'shake'), then(), art(ART.BURST(ROUGE), 1.4)), 'Il tremble… puis il éclate : 0 point !', 'ko'], [both(e('✋', 1), art(ART.BALLOON(VERT), 1.4), e('🎀', 0.6)), 'Arrête de taper : il est noué, tes points sont gardés', 'ok']],
  gauge: () => ['5 manches', [h('span.gauge', h('i.good'), h('i.cur.move')), 'Un curseur va et vient'], [both(h('span.gauge', h('i.good'), h('i.cur')), tapper()), 'Tape quand il est dans le vert', 'ok'], [h('span.gauge.thin', h('i.good')), 'Le vert rétrécit à chaque manche']],
  simon: () => ['', [both(h('i.sign.yes'), tapper()), 'Rond vert : tape vite', 'ok'], [both(h('i.sign.stop'), quiet()), 'Octogone rouge : surtout pas', 'ko'], [both(art(ART.ROBOT, 1.7), e('👋', 0.9)), 'Une seule erreur : éliminé']],
  rhythm: () => ['', [both(art(ART.DRUM, 1.5), tapper()), 'Dès le premier coup de tambour, tape sur ton téléphone à chaque coup'], [both(e('🔇', 1), tapper()), 'Le son se coupe : continue de taper au même rythme'], [h('span.beats', [0, 1, 2, 3, 4].map(() => h('i'))), 'Le plus régulier gagne', 'ok']],
  blind: () => ['3 manches', [tv(big('17')), 'Un nombre s’affiche'], [both(tapper(), big('× 17')), 'Tape exactement ce nombre de fois', 'ok'], [both(e('🧠', 1.2), big('?', 'dim')), 'Aucun compteur : compte dans ta tête']],
  nerves: () => ['', [both(art(ART.BOMB, 1.5), big('?')), 'La bombe explose à un moment secret'], [both(tapper(), then(), art(ART.BUNKER, 1.5)), 'Tape le plus tard possible pour t’abriter', 'ok'], [both(art(ART.BOOM, 1.9)), 'Pas à l’abri quand elle explose : 0 point', 'ko']],
  higher: () => ['', [tv(both(h('i.card', '7♥'), h('i.card.back', '★'))), 'Une carte, et la suivante cachée'], [stack([['⬆️', BLEU], ['⬇️', ROUGE]]), 'Plus haute ou plus basse ?'], [both(h('i.card', '7♥'), h('i.card.black', '3♠'), h('i.no', '✕')), 'Une erreur : éliminé', 'ko']],
  odd: (c) => ['5 manches', [tv(h('span.grid', Array.from({ length: 15 }, (_, i) => h('i', i === 8 ? '🐱' : '🐶')))), 'Un emoji n’est pas comme les autres'], [both(h('span.four.mini', FOUR.map((x) => h('i', { style: { background: x } }))), then(), tiles(1)), 'Touche la couleur de son coin'], first(c)],
  zoom: (c) => ['5 manches', [tv(e('🐘', 1.3, 'blur')), 'Une image cachée se dévoile petit à petit'], [tiles(2), 'Réponds dès que tu as une idée'], fast(c)],
  airs: (c) => ['5 airs', [both(e('🔊', 0.9), tv(e('🎵', 1))), 'Montez le son : un air connu se joue'], [tiles(1), 'Touche la bonne réponse'], fast(c)],
  bruit: (c) => ['6 bruits', [both(e('🔊', 0.9), e('👂', 1.4)), 'Montez le son : écoutez bien'], [both(e('🐄', 0.8), e('🚗', 0.8), e('🔔', 0.8)), 'Animal, machine, objet ? Trouve d’où ça vient'], fast(c)],
  missing: (c) => ['', [h('span.plank', ['🍎', '⚽', '🔑'].map((x) => h('i', x))), 'Retiens bien tous les objets'], [h('span.plank', ['🍎', '', '🔑'].map((x) => h('i', { class: x ? '' : 'gone' }, x || '?'))), 'L’un d’eux disparaît : lequel ?'], fast(c)],
  price: () => ['3 manches', [tv(both(e('🎁', 1), big('?'))), 'Un prix en euros à deviner'], [both(h('span.tally', e('☕', 0.9), big('5 €')), pad('?')), 'Aide-toi du prix de l’autre objet'], [both(e('🎯', 1.9)), 'À 15 % près, c’est gagné', 'ok']],
  measure: () => ['3 manches', [both(h('span.tally', e('🚪', 0.9), big('2 m')), h('span.tally', e('🦒', 1.3), big('? m'))), 'Une porte fait 2 m. Et une girafe ? Devine !'], [both(tv(big('? m')), pad('5 m')), 'L’unité s’affiche en grand : tape juste le nombre'], nearest],
  year: () => ['3 manches', [tv(e('📜', 1.2)), 'Un événement historique s’affiche'], [pad('1789'), 'Écris l’année'], nearest],
  unique: (c) => ['', [pad('1-10'), 'Choisis un nombre de 1 à 10'], [out(both(h('i.ball', '2'), c.face(0, 0.9), c.face(1, 0.9))), 'Choisi à plusieurs : il ne compte pas', 'ko'], [both(h('i.ball.win', '3'), c.face(2, 1.2)), 'Le plus petit nombre choisi par une seule personne gagne', 'ok']],
  mine: () => ['3 manches', [both(e('⛏️', 1.2), e('🪙', 1)), 'Creuse : ton sac se remplit d’or'], [beamMeter(1), '3e poutre cassée : tout s’écroule, ton sac est perdu', 'ko'], [both(e('🏠', 1.3), e('🪙', 1)), 'Rentre à temps : ton or est gardé', 'ok']],
  soleil: () => ['', [both(art(POUPEE(false), 0.95), tapper()), 'De dos : tape pour avancer', 'ok'], [both(art(POUPEE(true), 0.95), quiet()), 'Elle se retourne : ne bouge plus !', 'ko'], [both(e('🏁', 0.9), h('i.then.back', '→'), e('😱', 1.1)), 'Un tap de trop : retour au départ']],
  saute: (c) => ['', [both(h('span.rope', c.face(0, 1.1), h('i')), tapper()), 'La corde arrive : tape pour sauter', 'ok'], [out(h('span.rope.hit', c.face(1, 1.1), h('i'))), 'Touché par la corde : éliminé', 'ko'], [both(e('🌀', 1.3), e('💨', 0.9)), 'Elle tourne de plus en plus vite']],
  corde: (c) => ['', [h('span.tug', c.face(0, 1), h('i'), e('🚩', 0.8), h('i'), c.face(1, 1)), 'Deux équipes tirent la corde'], [tapper(), 'Tape le plus vite possible'], [both(e('🏆', 1.5), big('2')), '2 manches gagnées : victoire', 'ok']],
  tour: () => ['', [both(h('span.crane', h('i.cable'), h('i.blk.move'), h('i.blk')), tapper()), 'Tape pour lâcher ton bloc'], [h('span.crane', h('i.blk.over'), h('i.blk.cut'), h('i.blk')), 'Ce qui dépasse tombe', 'ko'], [both(h('span.crane', h('i.blk'), h('i.blk'), h('i.blk'), h('i.blk'), h('i.blk')), e('👑', 1)), 'La tour la plus haute gagne', 'ok']],
  chaises: (c) => ['', [both(e('🎶', 1.1), quiet()), 'Musique : ne tape pas'], [both(e('🔇', 0.9), art(CHAIR, 1), tapper()), 'Silence : tape vite pour t’asseoir', 'ok'], [out(c.face(1, 1.4)), 'Le plus lent n’a plus de chaise : éliminé', 'ko']],
  sol: (c) => ['', [tiles(1), 'Choisis une des 4 cases'], [h('span.four.lava', FOUR.map((x, i) => h('i', { class: i === 2 ? 'gone' : '', style: { background: x } }))), 'Une case tombe dans la lave, puis deux', 'ko'], [both(c.face(0, 1.4), e('👑', 1)), 'Le dernier debout gagne', 'ok']],
  bouteille: () => ['', [phone(e('🍾', 0.9), { cls: 'shaken' }), 'Secoue ton téléphone, tiens-le bien'], [art(ART.FLASK, 0.85), 'La mousse monte dans ta bouteille'], [h('span.pop', art(ART.FOAM, 0.85), art(ART.FLASK, 0.5)), 'Le premier bouchon qui saute gagne', 'ok']],
  oeuf: () => ['', [both(phone(art(ART.EGG, 0.5), { cls: 'flat' }), e('🤚', 0.9)), 'Téléphone bien à plat dans la main', 'ok'], [tv(e('👋', 1.1)), 'Suis les consignes du grand écran'], [art(ART.CRACKED, 1.6), 'Penché ou secoué : l’œuf se casse', 'ko']],
  taupe: () => ['', [phone(h('span.holes', ['', '🐹', '', '👑', '', '', '', '💣', ''].map((x) => h('i', x)))), 'Regarde ton téléphone'], [both(h('span.tally', e('🐹', 0.9), big('+1')), h('span.tally', e('👑', 0.9), big('+3'))), 'Tape les taupes et les couronnes', 'ok'], [both(e('💣', 1.2), big('−2', 'bad')), 'Pas les bombes', 'ko']],
  chifoumi: (c) => ['', [stack([['✊', ROUGE], ['✋', BLEU], ['✌️', VERT]], 1), 'Choisis ton signe'], [both(tv(e('✊', 1)), h('span.trio.low', c.face(0, 0.75), c.face(1, 0.75), c.face(2, 0.75))), 'Tous contre le grand écran'], [both(e('👋', 1.2)), 'Perdu : tu sors. Égalité : tu restes']],
  gobelet: (c) => ['4 manches', [h('span.cups', h('i', { html: GOBELET }), h('i.up', { html: GOBELET }), h('i', { html: GOBELET })), 'Regarde où est la balle'], [both(art(GOBELET, 0.9), e('🔀', 0.8), art(GOBELET, 0.9)), 'Suis bien son gobelet des yeux'], first(c)],
  duel: (c) => ['', [both(c.face(0, 1.2), e('🤠', 0.9), c.face(1, 1.2)), 'Deux joueurs face à face'], [both(big('!'), tapper()), 'Premier à taper au signal : 2 points. Trop tôt : perdu', 'ok'], [both(c.face(2, 1), then(), c.face(0, 1), big('+1')), 'Les autres parient sur le vainqueur']],
  tarte: () => ['', [phone(h('span.swipe', e('⬆️', 0.6), e('🥧', 0.8)), { tap: true }), 'Glisse le doigt pour lancer ta tarte'], [tv(both(h('i.then.back', '→'), e('🤡', 1), h('i.then', '→'))), 'Vise le clown du grand écran, il bouge'], [both(e('🤡', 1.2), e('💥', 0.9), big('+3')), 'En plein nez : 3 points. Au bord : 1 point', 'ok']],
  fleches: () => ['', [both(h('i.arrow.yellow', '➜'), phone(h('span.swipe', e('👉', 0.8)))), 'Flèche jaune : glisse dans le même sens', 'ok'], [both(h('i.arrow.red', '➜'), phone(h('span.swipe', e('👈', 0.8)))), 'Flèche rouge : glisse dans l’autre sens', 'ok'], [both(e('💨', 1.3)), 'De plus en plus vite !']],
  foule: (c) => ['3 manches', [tv(h('span.trio', c.face(0, 0.85), c.face(0, 0.85), c.face(0, 0.85))), 'Des clones te ressemblent'], [h('span.crowned', e('👑', 0.8), c.face(0, 1.5)), 'Le vrai toi porte la couronne', 'ok'], [tiles(1), 'Touche vite la couleur de son coin']],
  deforme: (c) => ['', [tv(h('span.warp', c.face(1, 1.2))), 'Un joueur apparaît tout déformé'], [phone(h('span.faces4', [0, 1, 2, 3].map((i) => c.face(i, 0.62)), finger())), 'Reconnais-le le premier', 'ok'], [both(big('1'), tapper()), 'Une seule réponse par manche']],
  peche: () => ['5 manches', [both(h('span.water', art(BOUCHON, 0.6, 'shake')), quiet()), 'Le bouchon tremble : c’est un piège', 'ko'], [both(h('span.water.deep', art(BOUCHON, 0.6)), tapper()), 'Il plonge sous l’eau : tape !', 'ok'], [both(e('🐟', 1.2), e('💨', 0.9)), 'Trop tôt : le poisson s’enfuit']],
  // ——— Jeux de capteurs (fete-capteurs.js) ———
  bougies: () => ['3 gâteaux', [both(phone(art(DESSINS.gateau, 0.8)), e('🌬️', 1.1)), 'Souffle vraiment sur le bas de ton téléphone'], [both(e('🕯️', 1.2), then(), e('💨', 1)), 'Éteins toutes les bougies', 'ok'], [both(e('😮‍💨', 1.1), then(), e('🕯️', 1.1)), 'Tu t’arrêtes trop longtemps : elles se rallument', 'ko']],
  bille: () => ['', [both(h('i.then.back', '→'), phone(e('🎱', 0.7), { cls: 'flat' }), then()), 'Incline ton téléphone pour faire rouler la bille'], [both(e('⭐', 1.4), big('+1')), 'Va chercher les étoiles', 'ok'], [both(e('🕳️', 1.4)), 'Évite les trous, il y en a de plus en plus', 'ko']],
  crepe: () => ['', [both(e('⬆️', 0.8), art(DESSINS.poele, 1.6)), 'Un petit coup vers le haut : la crêpe s’envole'], [both(phone(art(DESSINS.crepe, 0.6), { cls: 'flat' }), e('🤚', 0.9)), 'Téléphone bien à plat pour la rattraper', 'ok'], [both(e('🔥', 1.1), big('+2')), '3 d’affilée : chaque crêpe vaut 2 points', 'ok']],
  verre: () => ['5 verres', [both(phone(e('🥤', 0.7), { cls: 'fc-lean' }), then()), 'Penche le téléphone sur le côté pour verser'], [both(e('🥤', 1.2), e('🎯', 1)), 'Redresse-le pile sur le trait', 'ok'], [both(e('💦', 1.4), big('0', 'bad')), 'Ça déborde : zéro point', 'ko']],
  maracas: () => ['', [phone(e('🪇', 0.8), { cls: 'shaken' }), 'Secoue pile quand 🪇 arrive dans le rond', 'ok'], [both(e('🤫', 1.3), h('i.no', '✕')), 'Ne secoue pas sur les silences', 'ko'], [both(e('💨', 1.3)), 'De plus en plus vite !']],
  degaine: () => ['5 manches', [both(phone(e('⬇️', 0.7), { cls: 'fc-down' })), 'Le haut du téléphone vers le sol'], [both(tv(big('FEU !')), phone(e('🔫', 0.7))), 'FEU ! Relève-le le plus vite possible', 'ok'], [both(tv(big('FLEUR !', 'thin')), h('i.no', '✕')), 'Un autre mot : ne bouge pas', 'ko']],
  statue: () => ['6 manches', [both(e('🎶', 1), e('💃', 1.3)), 'Musique : danse pour remplir la barre', 'ok'], [both(e('🔇', 0.9), e('🗿', 1.3)), 'Silence : plus un geste, sinon tu perds 2 points', 'ok'], [both(e('😴', 1.4), big('0', 'bad')), 'Pas assez dansé : 0 point pour la manche', 'ko']],
  tournevis: () => ['', [both(e('↩️', 0.8), art(DESSINS.vis, 1.1), e('↪️', 0.8)), 'Tourne le poignet à gauche et à droite'], [h('span.gauge', h('i.good'), h('i.cur')), 'Arrête-toi dans le vert', 'ok'], [both(art(DESSINS.visCote, 0.7), e('💥', 1)), 'Trop serrée : la vis casse', 'ko']],
  grattage: () => ['5 tickets', [phone(e('🎟️', 0.8), { tap: true }), 'Gratte un petit bout du ticket'], [stack([['🐶', '#fff'], ['🐺', '#fff']], 1), 'Devine l’image cachée', 'ok'], [both(e('🤏', 1.2), then(), big('+100')), 'Moins tu grattes, plus tu gagnes', 'ok']],
  doigts: () => ['', [phone(both(e('🟡', 0.38), e('🟡', 0.38))), 'Des ronds s’allument'], [both(art(DESSINS.main, 1.5)), 'Pose un doigt sur chacun, tous en même temps', 'ok'], [both(e('🔀', 1.3)), 'Ils changent : garde les autres doigts en place']],
  pincer: () => ['5 manches', [tv(art(balle(0), 0.9)), 'Retiens la taille de la balle'], [phone(e('🤏', 0.7)), 'Refais-la de mémoire en écartant deux doigts'], nearest],
  fantome: () => ['', [both(phone(e('🔦', 0.7), { cls: 'fc-aiming' }), then(), tv(h('i.lamp.fc-light.aimed'), 'night')), 'Penche le téléphone : ta lumière va du même côté'], [tv(h('span.fc-sweep', art(DESSINS.fantome, 0.7), h('i.lamp.fc-light')), 'night'), 'Les fantômes sont invisibles : cherche partout'], [both(tv(h('span.fc-caught', h('i.lamp.fc-light'), art(DESSINS.fantome, 0.6)), 'night'), big('+1')), 'Garde-les dans ta lumière. En or : 3 points', 'ok']],
  ordres: () => ['22 ordres', [both(e('🫨', 0.9), e('🙃', 0.9), e('🙈', 0.9)), 'Secoue, penche, retourne : obéis à l’ordre', 'ok'], [both(e('🗿', 1.4)), 'Parfois, il faut surtout ne plus bouger', 'ok'], [both(e('⏱️', 1.2), e('💨', 0.9)), 'De plus en plus vite !']],
  bebe: () => ['', [both(h('i.then.back', '→'), art(DESSINS.berceau, 1.5), then()), 'Berce le téléphone de gauche à droite'], [both(e('🐢', 1.1), e('😴', 1.1)), 'Lentement et régulièrement : il s’endort', 'ok'], [both(e('😭', 1.4)), 'Trop vite ou trop fort : il se réveille', 'ko']],
  escargot: (c) => ['Le plus lent gagne', [both(phone(e('🐌', 0.7), { tap: true }), e('⬆️', 0.8)), 'Garde le doigt sur l’escargot et glisse-le vers le haut, sans jamais t’arrêter'], [h('span.fc-lanes', h('i', art(DESSINS.escargot, 1), c.face(0, 0.7), e('👑', 0.6)), h('i', art(DESSINS.escargot, 1), c.face(1, 0.7))), 'À la fin du temps, le moins avancé gagne', 'ok'], [both(e('✋', 1), then(), e('🐌', 1), e('💤', 0.8)), 'Doigt arrêté ou levé : il s’endort, tu es éliminé', 'ko']],
  // ——— Jeux du catalogue sur le grand écran (fete-jeux.js, fete-plateau.js) ———
  'dernier-debout': (c) => ['', [both(c.face(0, 1.4), h('i.then', '→'), tapper()), 'Ton sumo tourne : tape pour foncer là où il regarde'], [both(c.face(0, 1.1), e('💥', 0.9), out(c.face(1, 1.1))), 'Pousse les autres hors du cercle', 'ok'], [both(e('⭕', 1.5), then(), e('⭕', 0.8)), 'Le cercle rétrécit : reste au milieu']],
  'ligne-rouge': (c) => ['2 manches', [stack([['↰', BLEU], ['↱', ROUGE]]), 'Tourne à gauche ou à droite'], [both(c.face(0, 1.2), h('i.then', '→'), e('🧱', 0.8)), 'Ta moto laisse un mur derrière elle'], [both(out(c.face(1, 1.3)), e('💥', 1)), 'Touche un mur : éliminé', 'ko']],
  'mime-express': (c) => ['', [phone(e('🤫', 0.8)), 'À ton tour, lis le mot secret sur ton téléphone'], [both(e('🕺', 1.4), c.face(0, 1)), 'Mime-le, sans parler', 'ok'], [tiles(1), 'Les autres choisissent la bonne réponse']],
  'mots-interdits': (c) => ['', [phone(e('🚫', 0.8)), 'À ton tour, lis le mot et les mots interdits'], [both(c.face(0, 1.1), e('🗣️', 1.2)), 'Fais-le deviner à voix haute, sans les dire', 'ok'], [tiles(2), 'Les autres choisissent la bonne réponse']],
  'qui-suis-je': (c) => ['', [both(c.face(0, 1.3), big('?')), 'À ton tour, tu ne sais pas qui tu es'], [both(e('🗣️', 1), e('👍', 0.9), e('👎', 0.9)), 'Pose des questions : on répond par oui ou non'], [tiles(0), 'Choisis la bonne réponse', 'ok']],
  'menteur-express': (c) => ['3 manches', [both(pad('12'), pad('12'), pad('40')), 'Même question pour tous, sauf un intrus'], [both(face3(c.face), e('🗣️', 1)), 'Comparez les réponses et débattez'], [both(e('🕵️', 1.2), c.face(2, 1.2)), 'Vote pour démasquer l’intrus', 'ok']],
  'qui-a-dessine': (c) => ['', [phone(e('✏️', 0.8), { tap: true }), 'Tous dessinent le même sujet'], [tv(both(e('🐱', 0.8), e('🐈', 0.8))), 'Votez pour le meilleur dessin'], [both(e('🎨', 1), big('?'), c.face(0, 1)), 'Puis trouvez qui l’a dessiné', 'ok']],
  'loup-garou': (c) => ['', [both(phone(e('🐺', 0.8)), phone(e('🧑‍🌾', 0.8))), 'Ton rôle secret est sur ton téléphone'], [both(e('🌙', 1), e('🐺', 1), out(c.face(1, 1.1))), 'La nuit, les loups dévorent un joueur', 'ko'], [both(e('☀️', 1), e('🗳️', 1.1)), 'Le jour, votez pour éliminer un loup', 'ok']],
  'bombe-patate': (c) => ['', [both(c.face(0, 1.2), e('🧨', 1.2)), 'Tu as la bombe ? Dis un mot du thème'], [both(tapper(), then(), c.face(1, 1.1)), 'Puis tape pour la passer', 'ok'], [both(e('💥', 1.8)), 'Elle explose chez toi : raté !', 'ko']],
  'encheres-folles': () => ['4 caisses', [both(e('📦', 1.4), big('?')), 'Que cache la caisse mystère ?'], [pad('250'), 'Mise en secret : la plus haute mise l’emporte'], [both(e('💎', 1.1), big('/', 'thin'), e('🧦', 1.1)), 'Trésor ou arnaque ? Le plus riche gagne', 'ok']],
  'de-menteur': () => ['3 manches', [phone(big('⚂⚃')), 'Regarde tes dés cachés'], [tv(big('4 × ⚃')), 'L’annonce monte : y en a-t-il autant sur toute la table ?'], [stack([['👍', VERT], ['🤥', ROUGE]], 1), 'Dis « Menteur ! » dès qu’elle devient fausse, pas avant', 'ok']],
  'nombre-mystere': () => ['2 nombres', [both(e('🔢', 1), big('?')), 'Un nombre est caché'], [pad('42'), 'Tout le monde propose le sien'], [both(big('30'), h('i.then', '→'), big('55')), 'Les limites se resserrent : trouve-le !', 'ok']],
  'code-secret': () => ['', [tv(h('span.dots', [0, 1, 2, 3].map(() => h('i', { style: { background: '#ffffff44' } })))), '4 couleurs différentes sont cachées'], [phone(h('span.dots', [0, 1, 2, 3].map((i) => h('i', { style: { background: FOUR[i] } })))), 'Propose un code'], [both(e('✅', 1.2), e('🟡', 1.2)), 'Bien placée ou mal placée : sers-toi des essais des autres', 'ok']],
  'bataille-navale': () => ['7 salves', [tv(both(e('🌊', 0.9), big('?'))), 'Une flotte est cachée dans la mer'], [phone(big('B4'), { tap: true }), 'Choisis une case : tout le monde tire en même temps'], [both(e('🚢', 1.1), e('🔥', 1.1), big('+2')), 'Touché : 2 points, et 2 de plus s’il coule', 'ok']],
  'quatre-en-ligne': () => plateauRules(tv(both(e('🔴', 0.6), e('🔴', 0.6), e('🔴', 0.6), e('🔴', 0.6))), 'Aligne 4 pions pour gagner'),
  'morpion-ultime': () => plateauRules(tv(both(e('❌', 0.8), e('❌', 0.8), e('❌', 0.8))), 'Gagne 3 petits morpions alignés'),
  retournement: () => plateauRules(tv(both(e('🔴', 0.7), e('🔵', 0.7), e('🔴', 0.7))), 'Encadre les pions adverses : ils prennent ta couleur'),
  awale: () => plateauRules(both(e('🌰', 0.9), big('2'), big('/', 'thin'), big('3')), 'Finis en face avec 2 ou 3 graines : tu les gagnes'),
  'points-carres': () => plateauRules(both(e('🟦', 1.5), big('+1')), 'Ferme un carré : il est à toi et tu rejoues'),
  allumettes: () => plateauRules(both(e('🔥', 1.4), h('i.no', '✕')), 'Ne prends pas la dernière allumette', 'ko'),
};
/** Jeux de plateau : même façon de jouer, seul le but change. */
const plateauRules = (goal, txt, kind = 'ok') => ['2 équipes', [both(e('🔴', 1.1), e('⚔️', 0.8), e('🔵', 1.1)), 'Deux équipes jouent chacune à leur tour'], [tiles(1, ['1', '2', '3', '4']), 'Votez : le coup le plus choisi est joué'], [goal, txt, kind]];
/** Phrase traduite, sans « : » ni « ! » tout seul en début de ligne. */
const line = (txt) => t(txt).replace(/ ([:!?])/g, '\u00a0$1');
/** Épreuves expliquées en images. */
export const DRAWN = Object.keys(RULES);

/** Règle du catalogue sans ce qui ne concerne pas un téléphone en Mode Fête : clavier, souris, parties à deux. */
const ELSEWHERE = /clavier|keyboard|ordinateur|computer|souris|mouse|Espace|Space|← →|duel|soirée|en ligne|à deux|à plusieurs|two players|several players|flèches au|arrow keys/i;
const onPhone = (r) => { const full = t(r), keep = full.replace(/ \(([^()]*)\)/g, (m, x) => (ELSEWHERE.test(x) ? '' : m)).split(/(?<=[.!?])\s+/).filter((x) => !ELSEWHERE.test(x)); return keep.length ? keep.join(' ') : full; };
/** Jeu joué sur chaque téléphone : ses règles du catalogue, et la course à suivre sur le grand écran. */
const jeuRules = (g) => ['📱 Chacun sur son téléphone', ...g.rules.slice(0, 3).map((r, i) => [i === 0 ? phone(e(g.emoji, 0.9), { tap: true }) : i === 1 ? both(e('👉', 1.2)) : both(e('🏆', 1.4)), onPhone(r)])];

/** Règles en images d'une épreuve, avec les vrais joueurs dessus. Renvoie { el, tag, lines }, ou null si elle n'en a pas. */
export function drawnRules(id, { players, slow, jeu }) {
  const R = Object.hasOwn(RULES, id) ? RULES[id] : jeu && (() => jeuRules(jeu)); if (!R) return null;
  const face = (i, size) => h('span.face', { style: { fontSize: `${size}em` } }, avatar(players[i % players.length], 40));
  const [tag, ...cards] = R({ slow, face });
  return {
    tag, lines: cards.map((c) => t(c[1])),
    el: h('div.fete-how', { class: Object.hasOwn(RULES, id) ? '' : 'mots' }, cards.map(([pic, txt, kind = ''], i) => h('div.step', { class: kind, style: { animationDelay: `${0.15 + i * 0.25}s` } }, h('div.pic', h('b.n', { translate: 'no' }, i + 1), pic, kind ? h('i.mark', kind === 'ok' ? '✓' : '✕') : ''), h('p', { translate: 'no' }, line(txt))))),
  };
}
