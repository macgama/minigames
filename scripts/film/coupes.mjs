// Réglages des films : quels moments garder, et ce que le robot a le droit de voir pour bien jouer.
// de / dure : secondes après le départ ; morceaux : [phase, numéro, début, durée] mis bout à bout ; vite : accélération ; joueurs : 4 par défaut ; max : secondes d'attente.
export const COUPES = {
  race: { dure: 6 }, reflex: { morceaux: [['play', 1, 0.3, 6]] }, count: { dure: 7 }, bomb: { dure: 7 }, balloon: { dure: 6 },
  chrono: { morceaux: [['play', 1, 0, 3.8], ['play', 1, 8.6, 2.6]] }, gauge: { morceaux: [['play', 1, 0, 6.5]] }, simon: { de: 1.2, dure: 7 }, rhythm: { de: 3.4, dure: 6.5 }, blind: { dure: 6 },
  nerves: { morceaux: [['play', 1, 0, 3], ['pause 💥', 1, -3, 4.6]] },
  memo: { morceaux: [['pause', 1, 0.6, 4.6], ['choose', 1, 0, 4]] }, higher: { morceaux: [['choose', 1, -0.3, 5]] },
  soleil: { dure: 8 }, saute: { de: 1, dure: 7 }, corde: { dure: 8 }, tour: { dure: 7 }, chaises: { morceaux: [['play 🎶', 1, 0, 2.5], ['play 🛑', 1, -1.6, 4.6]] },
  gobelet: { morceaux: [['pause', 1, 0.4, 6], ['choose', 1, 0, 5.8]], vite: 1.2 }, duel: { morceaux: [['play', 1, 0, 1.2], ['play 🔥', 1, -1.4, 4]] }, missing: { morceaux: [['choose', 1, -4.2, 8]] }, guess: { morceaux: [['number', 1, -3.2, 8]] },
  peche: { morceaux: [['play', 1, 0, 7]] }, mine: { morceaux: [['choose', 1, -0.4, 8]] }, foule: { morceaux: [['choose', 1, -0.6, 6]] }, sol: { morceaux: [['choose', 1, -0.4, 7]] }, chifoumi: { morceaux: [['choose', 1, -0.4, 7]] },
  measure: { fin: 5 }, price: { fin: 5 }, year: { fin: 5 }, poll: { fin: 5 },
  'copie-conforme': { de: -2, dure: 8.5 }, 'code-secret': { fin: 4.5 }, 'chrono-inverse': { de: -5, dure: 9.5 }, 'pont-fragile': { dure: 11, vite: 1.25 }, 'domino-chaine': { dure: 8 }, 'serpent-fusion': { dure: 9 }, 'dernier-debout': { dure: 7 },
  'loup-garou': { joueurs: 6 },
};
const F = (s) => `/* film */ ${s}`;
/** Crochet dans une fonction intérieure d'un jeu : E2('variable') dans jeux.mjs. */
const inner = (a) => [[a, `window.__e2 = (c) => eval(c); ${a}`]];
export const RETOUCHES = {
  'mode-fete': [
    ['const go = r < 2 ? true : Math.random() < 0.55;', F('const go = r < 2 ? !r : Math.random() < 0.55;')], // un vrai ordre, puis un piège
    ['ms = fixed ? calm(ms) : paced(ms);', F('window.__ask?.({ good, count, choices, label }); ms = fixed ? calm(ms) : paced(ms);')],
    ['const good = four.indexOf(ink);', F('const good = four.indexOf(ink); window.__good = good;')],
    ['const ms = 6000 + len * 1500;', F('const ms = 6000 + len * 1500; window.__good = seq;')],
    ['const off = (v) =>', F('window.__num = it.answer; const off = (v) =>')],
    ['const field = guessField(em);', F('const field = guessField(em); window.__num = n;')],
    ['let holder = alive[rnd(0, alive.length - 1)];', F('let holder = alive[0];')], // la bombe commence chez Léa
  ],
  'bluff-pixel': [['choices.replaceChildren(...opts.map(', F('window.__opts = opts; choices.replaceChildren(...opts.map(')]],
  'fete-jeux': [
    ['secret = pickN([0, 1, 2, 3, 4, 5], 4)', F('secret = [0, 2, 1, 5]')], // premier essai de Léa : une bien placée, deux mal placées
    ["subject = pickNew('fete:dessin', DESSINS, 1)[0]", F("subject = 'Un chat'")],
    ['const place = () => B.forEach((b) => { b.moto', F('window.__moto = { B, grid, W, H, DIR, out }; const place = () => B.forEach((b) => { b.moto')],
    ['let rad = 0.96, on = false;', F('window.__sumo = { S, out, list }; let rad = 0.96, on = false;')],
    ['const order = shuffle(start), G = Math.min(4', F('const order = start, G = Math.min(4')], // Léa passe la première
    ['choices = tint(opts.map(name));', F('choices = tint(opts.map(name)); window.__good = good;')],
  ],
  'fete-plateau': [['const l = shuffle(all); return', F('const l = all; return')]], // l'équipe de Léa commence
  'fete-epreuves': [
    ['const pairs = () => { const l = shuffle(start), out', F('const pairs = () => { const l = [...start], out')], // Léa fait le premier duel
    ["pause('👑 Cherche-toi", F("window.__good = home.get(start[0]); pause('👑 Cherche-toi")],
  ],
  'tap-royale': [
    ['setHead(T.name, T.tag);', F('setHead(T.name, T.tag); window.__e2 = (c) => eval(c);')],
    ['const [word, col] = R.pick(COLORS);', F('const [word, col] = R.pick(COLORS); window.__word = word;')],
    ['grid(2, R.shuffle(COLORS).map(([n, c]) =>', F('grid(2, R.shuffle(COLORS).map(([n, c], i) => (window.__order = i ? [...window.__order, n] : [n]) &&')],
    ['if (!opts.includes(n)) opts[0] = n;', F('if (!opts.includes(n)) opts[0] = n; window.__n = n;')],
    ['const want = inverse ? opp : icon;', F('const want = inverse ? opp : icon; window.__want = want;')],
    ['let step = 0, input = false;', F('let step = 0, input = false; window.__seq = seq;')],
    ['input = true; setHead(', F('input = true; window.__inp = 1; setHead(')],
  ],
  'gravite-folle': inner('const holes = holeCells'), 'domino-chaine': inner('const placed = new Set()'), 'pont-fragile': inner('let beams = [], hist'), 'note-juste': inner('let v = R.float(-1, 1) * 9'), 'cache-cache': inner('const sc = makeScene(), spot'), 'atelier-couleurs': inner('const T = target();'), 'memoire-eclair': inner('const state = deck.map'), 'course-mots': inner('let letters = R.shuffle'), balance: inner('const cnt = F.map'), 'compte-juste': inner('let tiles = tir.nums'), 'frise-chrono': inner('const picked = [], t0'),
};
