import { QSJ_PLUS } from '../data/fete-plus.js';
import { pickFresh, freshDeck } from '../core/fresh.js';
import { h } from '../core/dom.js';
import { sfx, vibrate } from '../core/sfx.js';
import { keyHint } from '../core/keys.js';

const SECS = 60;
export const WORDS = {
  celebres: ['Père Noël', 'Blanche-Neige', 'Cendrillon', 'Le Petit Chaperon rouge', 'Pinocchio', 'Robin des Bois', 'Le Grand Méchant Loup', 'Une sorcière', 'Un pirate', 'Un chevalier',
    'Napoléon', 'Cléopâtre', 'Einstein', 'Mozart', 'Léonard de Vinci', 'Jules César', 'Christophe Colomb', 'Jeanne d’Arc', 'Le roi Arthur', 'Merlin l’enchanteur',
    'Un astronaute', 'Un pompier', 'Un cuisinier', 'Un vampire', 'Une momie', 'Un fantôme', 'Un super-héros', 'Un cow-boy', 'Un magicien', 'Un clown',
    'Le Petit Prince', 'Alice au pays des merveilles', 'Peter Pan', 'La Belle au bois dormant', 'Le Chat botté', 'Le Petit Poucet', 'Raiponce', 'Hansel et Gretel', 'Boucle d’or', 'Les trois petits cochons',
    'Guillaume Tell', 'Un détective', 'Une reine', 'Un dragon', 'Une sirène', 'Un lutin', 'Un ogre', 'Un géant', 'Un robot', 'Un extraterrestre',
    'Un dinosaure', 'Un ninja', 'Un samouraï', 'Un viking', 'Un chef d’orchestre', 'Une danseuse étoile', 'Un footballeur', 'Un explorateur', 'Un dentiste', 'Un boulanger'],
  animaux: ['Fourmi', 'Baleine', 'Éléphant', 'Girafe', 'Kangourou', 'Pingouin', 'Crocodile', 'Hibou', 'Chauve-souris', 'Escargot',
    'Pieuvre', 'Requin', 'Dauphin', 'Tortue', 'Lion', 'Tigre', 'Zèbre', 'Hippopotame', 'Rhinocéros', 'Gorille',
    'Paresseux', 'Koala', 'Panda', 'Flamant rose', 'Perroquet', 'Autruche', 'Chameau', 'Lama', 'Hérisson', 'Écureuil',
    'Castor', 'Loup', 'Renard', 'Ours polaire', 'Phoque', 'Morse', 'Méduse', 'Étoile de mer', 'Crabe', 'Homard',
    'Abeille', 'Papillon', 'Coccinelle', 'Araignée', 'Moustique', 'Libellule', 'Grenouille', 'Serpent', 'Caméléon', 'Lézard',
    'Vache', 'Cochon', 'Mouton', 'Chèvre', 'Poule', 'Canard', 'Cheval', 'Âne', 'Lapin', 'Hamster',
    'Cygne', 'Paon', 'Aigle', 'Corbeau', 'Taupe', 'Ver de terre', 'Raton laveur', 'Suricate', 'Ornithorynque', 'Toucan'],
  objets: ['Brosse à dents', 'Grille-pain', 'Aspirateur', 'Parapluie', 'Réveil', 'Oreiller', 'Fourchette', 'Casserole', 'Lave-linge', 'Télécommande',
    'Lampe de poche', 'Ciseaux', 'Agrafeuse', 'Tire-bouchon', 'Passoire', 'Fer à repasser', 'Sèche-cheveux', 'Peigne', 'Savon', 'Éponge',
    'Bougie', 'Horloge', 'Miroir', 'Tapis', 'Rideau', 'Coussin', 'Canapé', 'Frigo', 'Four', 'Micro-ondes',
    'Balai', 'Seau', 'Poubelle', 'Cintre', 'Valise', 'Clé', 'Cadenas', 'Ampoule', 'Prise électrique', 'Rallonge',
    'Ordinateur', 'Clavier', 'Écouteurs', 'Chargeur', 'Appareil photo', 'Livre', 'Crayon', 'Gomme', 'Taille-crayon', 'Règle',
    'Paire de chaussettes', 'Pantoufles', 'Écharpe', 'Bonnet', 'Gants', 'Lunettes de soleil', 'Montre', 'Sac à dos', 'Bouilloire', 'Théière',
    'Saladier', 'Rouleau à pâtisserie', 'Fouet', 'Louche', 'Spatule', 'Tasse', 'Verre', 'Paille', 'Nappe', 'Serviette'],
};

for (const k of Object.keys(QSJ_PLUS)) for (const w of QSJ_PLUS[k]) if (!WORDS[k].includes(w)) WORDS[k].push(w);
export default {
  async start(ctx) {
    const mode = WORDS[ctx.mode] ? ctx.mode : 'celebres';
    const fd = freshDeck(ctx, ctx.rng, 'qui-suis-je:' + mode, WORDS[mode]); const deck = fd.deck;
    const area = h('div.center-stage', { style: { gap: '14px' } }); ctx.stage.append(area);
    let tilt = false;
    // Écran de préparation (et autorisation des capteurs sur iPhone)
    await new Promise((res) => area.replaceChildren(h('div.card', { style: { textAlign: 'center', maxWidth: '460px' } },
      h('div', { style: { fontSize: '58px' } }, '🤔'), h('h2', 'Téléphone sur le front !'),
      h('p.muted', 'Écran tourné vers les autres. Penche vers le bas = trouvé, vers le haut = passer. Tu peux aussi toucher le bas ou le haut de l’écran.'),
      h('button.btn.btn-primary.btn-lg.btn-block', { onclick: async () => {
        try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) tilt = (await DeviceOrientationEvent.requestPermission()) === 'granted'; else tilt = 'ondeviceorientation' in window; } catch { tilt = false; }
        res();
      } }, 'Prêt !'))));
    if (!ctx.alive) return;
    await ctx.countdown(3); if (!ctx.alive) return;

    let i = 0, found = [], skipped = [], streak = 0, bestStreak = 0, done = false, lock = false, base = null, neutral = true;
    const t0 = performance.now();
    const word = h('div', { style: { fontSize: 'clamp(38px,11vw,72px)', fontWeight: 900, lineHeight: 1.1, textAlign: 'center', padding: '0 12px' } });
    const timer = h('div', { style: { fontSize: '22px', fontWeight: 900 } });
    const screen = h('div', { style: { position: 'absolute', inset: 0, display: 'grid', gridTemplateRows: '1fr auto 1fr', alignItems: 'center', justifyItems: 'center', transition: 'background .25s', touchAction: 'none' } },
      h('button', { 'aria-label': 'Passer', style: { alignSelf: 'stretch', justifySelf: 'stretch', border: 0, background: 'transparent', color: 'rgba(255,255,255,.35)', fontSize: '16px', fontWeight: 800 }, onclick: () => act(false) }, '⏭️ Passer (haut)'),
      h('div', { style: { display: 'grid', gap: '10px', justifyItems: 'center' } }, timer, word),
      h('button', { 'aria-label': 'Trouvé', style: { alignSelf: 'stretch', justifySelf: 'stretch', border: 0, background: 'transparent', color: 'rgba(255,255,255,.45)', fontSize: '16px', fontWeight: 800 }, onclick: () => act(true) }, '✅ Trouvé (bas)'));
    area.replaceChildren(screen, keyHint(h('span', '↓ ou Espace : trouvé · ↑ : passer')));
    const show = () => { word.textContent = deck[i % deck.length]; fd.mark(deck[i % deck.length]); ctx.hud({ s: `✅ ${found.length}` }); };
    const act = (ok) => {
      if (done || lock) return; lock = true; const w = deck[i % deck.length];
      if (ok) { found.push(w); streak++; bestStreak = Math.max(bestStreak, streak); sfx.ok(); vibrate(30); screen.style.background = 'rgba(61,220,151,.55)'; word.textContent = 'Trouvé !'; }
      else { skipped.push(w); streak = 0; sfx.whoosh(); vibrate([20, 20, 20]); screen.style.background = 'rgba(255,159,67,.5)'; word.textContent = 'Passe !'; }
      i++; ctx.timeout(() => { screen.style.background = ''; lock = false; if (!done) show(); }, 650);
    };
    // Inclinaison : on compare à la position de départ
    const onTilt = (e) => {
      const ang = window.screen.orientation?.angle ?? window.orientation ?? 0;
      const v = Math.abs(ang) === 90 || ang === 270 ? (ang === 90 ? -1 : 1) * (e.gamma ?? 0) : (e.beta ?? 0);
      if (base == null) { base = v; return; }
      const d = v - base;
      if (Math.abs(d) < 18) neutral = true;
      else if (neutral && Math.abs(d) > 40) { neutral = false; act(d < 0); }
    };
    if (tilt) ctx.on(window, 'deviceorientation', onTilt);
    ctx.on(window, 'keydown', (e) => { if (e.code === 'ArrowDown' || e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); act(true); } else if (e.code === 'ArrowUp') { e.preventDefault(); act(false); } });
    show();
    let lastS = SECS;
    const iv = ctx.interval(() => {
      const left = SECS - (performance.now() - t0) / 1000, s = Math.max(0, Math.ceil(left)); timer.textContent = `⏱️ ${s}`;
      if (s !== lastS) { lastS = s; if (s <= 5 && s > 0) sfx.tick(); }
      if (left <= 0 && !done) {
        clearInterval(iv); done = true; sfx.win();
        const n = found.length;
        ctx.end({ score: n, display: `${n} mot${n > 1 ? 's' : ''}`, emoji: '🤔', board: mode === 'celebres' ? null : mode,
          title: n >= 10 ? 'Télépathe !' : n >= 6 ? 'Bien joué !' : 'Pas facile, hein ?', label: found.length ? `✅ ${found.slice(0, 12).join(', ')}${found.length > 12 ? '…' : ''}` : 'Aucun mot trouvé',
          feats: [n >= 10 && 'dix', bestStreak >= 5 && 'sanspasse'].filter(Boolean) });
      }
    }, 200);
  },
};
