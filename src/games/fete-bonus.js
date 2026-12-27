/**
 * Bonus du Mode Fête : cartes que chaque joueur joue depuis son téléphone pendant les règles d'une épreuve.
 * Tout est calculé ici, sans affichage : defend() règle les attaques, applyBonus() ajuste les points de l'épreuve.
 *   self    : le joueur le joue sur lui-même
 *   attack  : vise un adversaire (jamais un coéquipier), arrêté par le bouclier, renvoyé par le miroir
 *   prank   : farce sur le téléphone de la cible pendant l'épreuve (pas contre un joueur avec coup de pouce)
 */
export const BONUS = [
  { id: 'x2', icon: '🚀', name: 'Points doublés', desc: 'Tes points de cette épreuve comptent double.', w: 3 },
  { id: 'risk', icon: '🎲', name: 'Quitte ou triple', desc: 'Tu marques ? Points triplés. Sinon, tu perds 3 points.', w: 2 },
  { id: 'clover', icon: '🍀', name: 'Trèfle', desc: 'Tu gagnes au moins 2 points, même en finissant dernier.', w: 2 },
  { id: 'joker', icon: '🃏', name: 'Joker', desc: 'Deux mauvaises réponses disparaissent à chaque question.', w: 2 },
  { id: 'shield', icon: '🛡️', name: 'Bouclier', desc: 'Bloque tout ce que les autres jouent contre toi.', w: 2 },
  { id: 'mirror', icon: '🪞', name: 'Miroir', desc: 'Renvoie les attaques à ceux qui te visent.', w: 1 },
  { id: 'bet', icon: '🔮', name: 'Pari', desc: 'Parie sur un joueur : s’il gagne l’épreuve, tu prends 3 points.', target: 'any', w: 2, min: 3 },
  { id: 'half', icon: '➗', name: 'Divisé par 2', desc: 'Les points d’un adversaire sont divisés par 2.', target: 'foe', w: 3 },
  { id: 'steal', icon: '🧲', name: 'Voleur', desc: 'Prends jusqu’à 2 points à un adversaire.', target: 'foe', w: 2 },
  { id: 'swap', icon: '🔄', name: 'Échange', desc: 'Échange tes points de l’épreuve avec ceux d’un adversaire.', target: 'foe', w: 2 },
  { id: 'flip', icon: '🙃', name: 'Tête en bas', desc: 'Retourne le téléphone d’un adversaire pendant l’épreuve.', target: 'foe', prank: true, w: 2 },
  { id: 'fog', icon: '🌫️', name: 'Brouillard', desc: 'Le téléphone d’un adversaire devient flou par moments.', target: 'foe', prank: true, w: 2 },
];
export const bonusOf = (id) => BONUS.find((b) => b.id === id);
/** Cartes au départ, et maximum en main. */
export const START_HAND = 2, MAX_HAND = 3;
/** Un joueur ne subit jamais plus de deux attaques par épreuve : la carte de trop revient à son propriétaire. */
export const MAX_ATTACKS = 2;
/** Épreuves à 4 réponses dont une seule est bonne : le joker y sert. */
const JOKER_OK = ['quiz', 'calc', 'capital', 'film', 'zoom', 'missing', 'airs', 'bruit', 'odd', 'gobelet', 'deforme'];
/** Épreuves au gros bouton (une farce sur l'écran n'y changerait rien) et jeux de capteurs (l'écran retourné fausserait les gestes). */
const TAP_ONLY = ['race', 'reflex', 'count', 'bomb', 'chrono', 'balloon', 'gauge', 'simon', 'rhythm', 'blind', 'nerves', 'soleil', 'saute', 'corde', 'tour', 'chaises', 'bouteille', 'oeuf', 'duel', 'tarte', 'peche',
  'bougies', 'bille', 'crepe', 'verre', 'maracas', 'degaine', 'statue', 'tournevis', 'grattage', 'doigts', 'pincer', 'fantome', 'ordres', 'bebe', 'escargot'];
/** Ce bonus sert-il à quelque chose dans cette épreuve ? G : { id, jeu? } */
export const usable = (id, G) => (id === 'joker' ? JOKER_OK.includes(G.id) : bonusOf(id).prank ? !G.jeu && !TAP_ONLY.includes(G.id) : true);

/** Pioche une carte que le joueur n'a pas déjà. */
export function drawBonus(hand, players, rand = Math.random) {
  const pool = BONUS.filter((b) => !hand.includes(b.id) && players >= (b.min || 2));
  let r = rand() * pool.reduce((s, b) => s + b.w, 0);
  return (pool.find((b) => (r -= b.w) < 0) || pool[pool.length - 1]).id;
}

/**
 * Règle les attaques au départ de l'épreuve. plays : [{ p, id, to }] dans l'ordre où ils ont été joués.
 * Renvoie { hits: [{ id, by, to, how }], refund: [play] }, how : 'hit', 'shield' (bloquée) ou 'mirror' (renvoyée, by et to déjà inversés).
 */
export function defend(plays) {
  const has = (p, id) => plays.some((x) => x.p === p && x.id === id);
  const count = new Map(), hits = [], refund = [];
  for (const x of plays) {
    if (bonusOf(x.id).target !== 'foe') continue;
    const n = (count.get(x.to) || 0) + 1; count.set(x.to, n);
    if (n > MAX_ATTACKS) { refund.push(x); continue; }
    if (has(x.to, 'shield')) hits.push({ id: x.id, by: x.p, to: x.to, how: 'shield' });
    else if (has(x.to, 'mirror')) hits.push({ id: x.id, by: x.to, to: x.p, how: 'mirror' });
    else hits.push({ id: x.id, by: x.p, to: x.to, how: 'hit' });
  }
  return { hits, refund };
}

/**
 * Applique les bonus après l'épreuve.
 * gains : Map joueur -> points de l'épreuve ; bank(p) : points déjà en poche avant l'épreuve ; winners : gagnants de l'épreuve.
 * Renvoie { delta: Map joueur -> écart de points, lines: [{ icon, by, to?, text, d: [[joueur, écart]] }] }.
 * text : phrase à trous {0} = by, {1} = to. Un total ne descend jamais sous zéro.
 */
export function applyBonus({ plays, hits, gains, bank, winners }) {
  const g = new Map(gains), lines = [];
  const add = (id, by, to, text, d = []) => lines.push({ icon: bonusOf(id).icon, by, to, text, d: d.filter(([, v]) => v) });
  const have = (p) => bank(p) + g.get(p);
  const lose = (p, n) => Math.min(n, Math.max(0, have(p)));
  hits.filter((x) => x.how === 'shield').forEach((x) => lines.push({ icon: '🛡️', by: x.to, to: x.by, text: '{0} bloque l’attaque de {1}', d: [] }));
  for (const x of plays) {
    if (x.id === 'joker') add('joker', x.p, null, '{0} a joué son joker');
    if (x.id === 'shield' && !hits.some((y) => y.how === 'shield' && y.to === x.p)) add('shield', x.p, null, '{0} avait sorti son bouclier… personne n’a attaqué');
    if (x.id === 'mirror' && !hits.some((y) => y.how === 'mirror' && y.by === x.p)) add('mirror', x.p, null, '{0} avait sorti son miroir… personne n’a attaqué');
  }
  const live = (id) => hits.filter((x) => x.id === id && x.how !== 'shield');
  const back = (x) => (x.how === 'mirror' ? '🪞' : '');
  for (const x of live('swap')) {
    const a = g.get(x.by), b = g.get(x.to);
    // échange renvoyé par un miroir : il n'a lieu que s'il profite au porteur du miroir
    if (back(x) && b <= a) { add('swap', x.by, x.to, '{0} renvoie l’attaque : {1} n’échange rien'); continue; }
    g.set(x.by, b); g.set(x.to, a);
    add('swap', x.by, x.to, '{0} échange ses points avec {1}', [[x.by, b - a], [x.to, a - b]]);
  }
  const halved = new Set();
  for (const x of live('half')) {
    const v = g.get(x.to), cut = halved.has(x.to) ? 0 : v - Math.floor(v / 2);
    halved.add(x.to); g.set(x.to, v - cut);
    add('half', x.by, x.to, cut ? (back(x) ? '{0} renvoie l’attaque : les points de {1} sont divisés par 2' : '{0} divise par 2 les points de {1}') : '{0} voulait diviser les points de {1}… il n’y avait rien à prendre', [[x.to, -cut]]);
  }
  for (const x of plays) {
    const v = g.get(x.p);
    if (x.id === 'x2') { g.set(x.p, v * 2); add('x2', x.p, null, v ? '{0} double ses points' : '{0} double ses points… deux fois zéro', [[x.p, v]]); }
    if (x.id === 'risk') { const d = v > 0 ? v * 2 : -lose(x.p, 3); g.set(x.p, v + d); add('risk', x.p, null, v > 0 ? '{0} tente quitte ou triple… et triple !' : '{0} tente quitte ou triple… et perd', [[x.p, d]]); }
    if (x.id === 'clover') { const d = Math.max(0, 2 - v); g.set(x.p, v + d); add('clover', x.p, null, d ? 'Le trèfle de {0} lui porte chance' : 'Le trèfle de {0} n’a pas servi', [[x.p, d]]); }
    if (x.id === 'bet') { const ok = winners.includes(x.to); if (ok) g.set(x.p, v + 3); add('bet', x.p, x.to, ok ? '{0} avait parié sur {1} : bien vu !' : '{0} avait parié sur {1} : raté', [[x.p, ok ? 3 : 0]]); }
  }
  for (const x of live('steal')) {
    const n = lose(x.to, 2); g.set(x.to, g.get(x.to) - n); g.set(x.by, g.get(x.by) + n);
    add('steal', x.by, x.to, n ? (back(x) ? '{0} renvoie l’attaque et vole {1}' : '{0} vole des points à {1}') : '{0} voulait voler {1}… poches vides', [[x.by, n], [x.to, -n]]);
  }
  for (const id of ['flip', 'fog']) for (const x of live(id)) add(id, x.by, x.to, back(x) ? '{0} a renvoyé sa farce à {1}' : id === 'flip' ? '{0} a retourné le téléphone de {1}' : '{0} a mis {1} dans le brouillard');
  return { delta: new Map([...g].map(([p, v]) => [p, v - gains.get(p)])), lines };
}
