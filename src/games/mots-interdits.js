import { CARTES_PLUS } from '../data/fete-plus.js';
import { pickFresh, freshDeck } from '../core/fresh.js';
import { h } from '../core/dom.js';
import { teamGame } from './tour-equipe.js';
import { isEn, local } from '../core/i18n.js';
import { CARDS_EN, CARTES_PLUS_EN } from '../data/en/mots-interdits-en.js';

// mot | 5 mots interdits (les 3 premiers en mode facile)
const CARDS_FR = `Plage|sable|mer|soleil|vacances|maillot
Pizza|italie|fromage|tomate|four|pâte
Football|ballon|but|équipe|match|pied
Hôpital|médecin|malade|infirmière|soigner|urgences
Anniversaire|gâteau|bougie|âge|cadeau|fête
Neige|blanc|froid|hiver|flocon|ski
École|élève|maître|classe|apprendre|cartable
Chocolat|cacao|sucré|noir|lait|tablette
Avion|voler|aéroport|pilote|ciel|ailes
Téléphone|appeler|portable|sonner|numéro|écran
Dentiste|dent|bouche|carie|brosse|docteur
Pirate|bateau|trésor|crochet|perroquet|mer
Vampire|sang|dent|nuit|Dracula|cercueil
Parapluie|pluie|ouvrir|mouillé|eau|protéger
Cinéma|film|écran|popcorn|salle|regarder
Bibliothèque|livre|lire|emprunter|silence|étagère
Montagne|haut|sommet|neige|grimper|Alpes
Cuisine|manger|cuisiner|four|frigo|repas
Hiver|froid|neige|saison|décembre|Noël
Noël|sapin|cadeau|décembre|Père|fête
Licorne|cheval|corne|magique|arc-en-ciel|rose
Sirène|poisson|mer|queue|femme|chanter
Robot|machine|métal|ordinateur|humain|programme
Fusée|espace|lune|décoller|astronaute|ciel
Glace|froid|vanille|cornet|été|fondre
Lunettes|yeux|voir|nez|soleil|verres
Pompier|feu|camion|rouge|éteindre|eau
Facteur|lettre|courrier|poste|boîte|vélo
Château|roi|reine|tour|princesse|fort
Dinosaure|préhistoire|énorme|T-rex|disparu|fossile
Arc-en-ciel|couleurs|pluie|soleil|ciel|sept
Piscine|nager|eau|plonger|maillot|bassin
Vélo|pédaler|roue|guidon|selle|rouler
Guitare|musique|cordes|jouer|instrument|rock
Piano|touches|noir|blanc|musique|jouer
Boulanger|pain|baguette|croissant|four|farine
Abeille|miel|piquer|ruche|insecte|fleur
Chaussette|pied|paire|laine|chaussure|porter
Réveil|matin|sonner|heure|dormir|lever
Miroir|reflet|voir|glace|visage|regarder
Fantôme|drap|blanc|peur|château|hanter
Sorcière|balai|chapeau|potion|magie|nez
Clown|cirque|nez|rouge|rire|maquillage
Cirque|clown|chapiteau|acrobate|lion|spectacle
Plombier|tuyau|fuite|eau|évier|réparer
Volcan|lave|éruption|chaud|montagne|feu
Kangourou|Australie|sauter|poche|bébé|animal
Girafe|cou|long|Afrique|tache|grand
Escargot|lent|coquille|baveux|jardin|antennes
Pingouin|banquise|noir|blanc|oiseau|froid
Tortue|lent|carapace|vieux|lièvre|mer
Ordinateur|écran|clavier|souris|internet|travail
Train|gare|rails|wagon|voyage|locomotive
Camping|tente|nature|feu|vacances|dormir
Mariage|mariée|robe|bague|église|amour
Bébé|petit|pleurer|couche|naître|biberon
Coiffeur|cheveux|couper|ciseaux|salon|brushing
Magicien|tour|lapin|chapeau|baguette|disparaître
Fromage|vache|lait|gruyère|raclette|trou
Chocolat chaud|boisson|tasse|cacao|hiver|lait
Tour Eiffel|Paris|monument|fer|haut|France
Soleil|chaud|jaune|étoile|lumière|été
Lune|nuit|ciel|croissant|pleine|astronaute
Dragon|feu|cracher|ailes|chevalier|monstre
Football américain|ballon|casque|touchdown|États-Unis|match
Escalier|marche|monter|descendre|étage|rampe
Parachute|sauter|avion|tomber|ciel|voile
Moustache|poils|nez|lèvre|barbe|homme
Pyjama|dormir|nuit|lit|vêtement|rayé
Banane|jaune|fruit|singe|éplucher|peau`;
export const CARDS = local('interdits', isEn ? CARDS_EN : CARDS_FR).split('\n').map((l) => { const [w, ...f] = l.split('|'); return { w, f }; });

for (const l of local('interditsPlus', isEn ? CARTES_PLUS_EN : CARTES_PLUS).split('\n')) { const [w, ...f] = l.split('|'); if (!CARDS.some((c) => c.w === w)) CARDS.push({ w, f }); }
export default {
  start(ctx) {
    const easy = ctx.mode === 'facile';
    const fd = freshDeck(ctx, ctx.rng, 'mots-interdits', CARDS);
    teamGame(ctx, {
      deck: fd.deck, mark: fd.mark, emoji: '🤐', passes: 3, penalty: true,
      intro: 'L’orateur fait deviner son équipe sans dire les mots interdits. L’autre équipe surveille par-dessus l’épaule !',
      render: (c) => h('div', { style: { textAlign: 'center', display: 'grid', gap: '10px' } },
        h('div', { style: { fontSize: 'clamp(32px,9vw,46px)', fontWeight: 900, lineHeight: 1.1 } }, c.w),
        h('div', { style: { display: 'grid', gap: '4px' } }, c.f.slice(0, easy ? 3 : 5).map((x) => h('div', { style: { fontSize: '20px', fontWeight: 700, color: '#ff8095' } }, `🚫 ${x}`)))),
      feats: (r) => [r.found.length >= 8 && 'dix', r.fouls === 0 && r.found.length >= 5 && 'propre'].filter(Boolean),
    });
  },
};
