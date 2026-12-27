/**
 * Mode Fête : tous les jeux du site au même endroit, sans distinction.
 * Chaque jeu du catalogue a sa version Mode Fête :
 *  - MEMES : une épreuve du grand écran reprend déjà ce jeu, elle le remplace dans la liste ;
 *  - fete-jeux.js et fete-plateau.js : version écrite pour le grand écran (id = celui du jeu) ;
 *  - tous les autres : chacun joue la même partie sur son téléphone, la course des scores est en direct sur le grand écran.
 */

/** Jeu du catalogue -> épreuve qui en est la version Mode Fête. */
export const MEMES = {
  'dix-secondes': 'chrono', 'pfc-plus': 'chifoumi', 'chasse-intrus': 'odd', 'prix-juste': 'price', 'emoji-rebus': 'film', majorite: 'poll', 'couleur-piege': 'stroop',
  'calcul-rush': 'calc', 'duel-cowboys': 'duel', 'vrai-ou-fake': 'fake', 'tir-corde': 'corde', 'quiz-duel': 'quiz', 'tape-taupe': 'taupe', 'oreille-dor': 'bruit', 'daily-defi': 'code-secret',
};

/** Familles du salon : chaque jeu est dans une seule famille. */
export const FAMILIES = [
  ['🧠 Quiz et culture', ['quiz', 'fake', 'calc', 'capital', 'film', 'compare', 'price', 'measure', 'year', 'bluff-pixel', 'carte-mentale', 'frise-chrono']],
  ['🏃 Action', ['soleil', 'saute', 'corde', 'tour', 'chaises', 'taupe', 'duel', 'tarte', 'fleches', 'peche', 'dernier-debout', 'ligne-rouge', 'glouton', 'serpent-fusion', 'saut-infini', 'tunnel-turbo', 'envol-libellule', 'bouclier-orbital', 'casse-neon', 'gravite-folle', 'labyrinthe-noir', 'parapente', 'fusee-carburant', 'equilibriste', 'slalom', 'grand-prix']],
  ['📱 Le téléphone en main', ['bouteille', 'oeuf', 'bougies', 'bille', 'crepe', 'verre', 'maracas', 'degaine', 'statue', 'tournevis', 'grattage', 'doigts', 'pincer', 'fantome', 'ordres', 'bebe', 'escargot']],
  ['⚡ Vitesse et réflexes', ['race', 'reflex', 'stroop', 'count', 'gauge', 'simon', 'rhythm', 'chrono', 'blind', 'tap-royale', 'cible-mouvante', 'tri-express', 'jacques-a-dit', 'tape-paire', 'pouce-tenace', 'cuisine-chrono', 'ascenseur-fou', 'pixel-war']],
  ['🎳 Adresse et sport', ['bowling-express', 'archer-zen', 'basket-flick', 'flechettes', 'curling', 'mini-golf', 'air-hockey', 'tour-bancale', 'peche-express']],
  ['👀 Œil, oreille et mémoire', ['memo', 'missing', 'zoom', 'odd', 'guess', 'airs', 'bruit', 'gobelet', 'foule', 'deforme', 'memoire-eclair', 'copie-conforme', 'echo-rythmique', 'ombre-chinoise', 'cache-cache', 'chrono-inverse', 'note-juste', 'orchestre', 'feu-artifice', 'atelier-couleurs', 'radar-fantome', 'coffre-fort']],
  ['😈 Bluff et chance', ['poll', 'who', 'unique', 'mine', 'higher', 'bomb', 'nerves', 'balloon', 'sol', 'chifoumi', 'encheres-folles', 'de-menteur', 'menteur-express', 'loup-garou']],
  ['🗣️ À voix haute', ['mime-express', 'mots-interdits', 'qui-suis-je', 'bombe-patate', 'qui-a-dessine']],
  ['♟️ Plateau', ['quatre-en-ligne', 'morpion-ultime', 'retournement', 'awale', 'points-carres', 'allumettes', 'bataille-navale', 'code-secret']],
  ['🧩 Mots et logique', ['course-mots', 'chaine-mots', 'mots-meles', 'mot-cache', 'compte-juste', 'nombre-mystere', 'suite-logique', 'balance', 'sudoku-flash', 'pixel-logique', 'interrupteurs', 'tuyaux', 'trait-unique', 'laser-miroir', 'glisse-glace', 'puzzle-glissant', 'domino-chaine', 'pont-fragile', 'blocs-express']],
];

/** Jeux sur téléphone dont la vitesse ne se règle pas : en rythme Tranquille, ils ne sortent pas au hasard (toujours sélectionnables à la main). */
export const TROP_VITE = ['serpent-fusion', 'saut-infini', 'tunnel-turbo', 'envol-libellule', 'bouclier-orbital', 'casse-neon', 'slalom', 'grand-prix', 'glouton', 'parapente', 'fusee-carburant', 'equilibriste', 'tap-royale', 'cible-mouvante', 'tri-express', 'jacques-a-dit', 'tape-paire', 'pouce-tenace', 'cuisine-chrono', 'ascenseur-fou', 'pixel-war', 'air-hockey', 'orchestre', 'feu-artifice', 'blocs-express', 'ligne-rouge'];
/** Le score est un écart avec l'ordi : il peut être négatif ou nul et compte quand même. */
export const ECART = ['air-hockey', 'curling', 'tape-paire'];
/** Jeux à durée fixe plus longue que la limite commune (secondes). */
export const DUREE = { glouton: 135 };
