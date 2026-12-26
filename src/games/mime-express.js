import { MIME_PLUS } from '../data/fete-plus.js';
import { pickFresh, freshDeck } from '../core/fresh.js';
import { h } from '../core/dom.js';
import { teamGame } from './tour-equipe.js';

export const WORDS = {
  classic: [
    'Brosse à dents', 'Parapluie', 'Guitare', 'Aspirateur', 'Trottinette', 'Appareil photo', 'Téléphone', 'Ciseaux', 'Marteau', 'Échelle',
    'Kangourou', 'Pingouin', 'Éléphant', 'Serpent', 'Crabe', 'Singe', 'Poule', 'Girafe', 'Pieuvre', 'Escargot',
    'Pompier', 'Dentiste', 'Coiffeur', 'Magicien', 'Boulanger', 'Pilote', 'Chef d’orchestre', 'Astronaute', 'Facteur', 'Plongeur',
    'Faire du ski', 'Nager', 'Jongler', 'Se brosser les cheveux', 'Faire la vaisselle', 'Tricoter', 'Pêcher', 'Danser la valse', 'Faire du vélo', 'Boxer',
    'Escalader', 'Ramer', 'Repasser', 'Bâiller', 'Éternuer', 'Faire un selfie', 'Jouer au tennis', 'Surfer', 'Se maquiller', 'Promener le chien',
    'Gonfler un ballon', 'Monter une tente', 'Faire des crêpes', 'Ouvrir un cadeau', 'Changer une ampoule', 'Lancer une fléchette', 'Faire du yoga', 'Conduire un bus', 'Traire une vache', 'Peindre un mur',
    'Robot', 'Zombie', 'Statue', 'Fantôme', 'Pirate', 'Chevalier', 'Momie', 'Sirène', 'Vampire', 'Super-héros',
  ],
  films: [
    'Avoir un poil dans la main', 'Tomber dans les pommes', 'Couper les cheveux en quatre', 'Avoir le cœur sur la main', 'Poser un lapin',
    'Mettre les pieds dans le plat', 'Avoir la tête dans les nuages', 'Donner sa langue au chat', 'Casser les pieds', 'Avoir les yeux plus gros que le ventre',
    'Se serrer la ceinture', 'Tourner autour du pot', 'Prendre ses jambes à son cou', 'Mettre la main à la pâte', 'Avoir un chat dans la gorge',
    'Être dans la lune', 'Coûter les yeux de la tête', 'Mettre de l’eau dans son vin', 'Tirer les vers du nez', 'Avoir une mémoire de poisson rouge',
    'Rouler sous la table', 'Se lever du pied gauche', 'Avoir le bras long', 'Jeter l’éponge', 'Marcher sur des œufs',
    'Faire la grasse matinée', 'Avoir la main verte', 'Mettre la puce à l’oreille', 'Prendre la mouche', 'Être au bout du rouleau',
    'Avoir des fourmis dans les jambes', 'Raconter des salades', 'Se creuser la tête', 'Être sur son trente-et-un', 'Avoir la grosse tête',
    'Tomber des nues', 'Mener quelqu’un par le bout du nez', 'Ne pas avoir froid aux yeux', 'Couper la poire en deux', 'Faire d’une pierre deux coups',
  ],
  enfants: [
    'Chat', 'Chien', 'Lapin', 'Poisson', 'Oiseau', 'Grenouille', 'Lion', 'Ours', 'Vache', 'Cochon',
    'Ballon', 'Vélo', 'Voiture', 'Avion', 'Bateau', 'Train', 'Livre', 'Bonbon', 'Glace', 'Pomme',
    'Dormir', 'Manger', 'Courir', 'Sauter', 'Pleurer', 'Rire', 'Chanter', 'Nager', 'Dessiner', 'Applaudir',
    'Princesse', 'Dragon', 'Sorcière', 'Clown', 'Roi', 'Bébé', 'Docteur', 'Policier', 'Cowboy', 'Fée',
    'Brosse à dents', 'Chapeau', 'Lunettes', 'Téléphone', 'Parapluie', 'Gâteau d’anniversaire', 'Bonhomme de neige', 'Toboggan', 'Balançoire', 'Château de sable',
  ],
};

for (const k of Object.keys(MIME_PLUS)) for (const w of MIME_PLUS[k]) if (!WORDS[k].includes(w)) WORDS[k].push(w);
export default {
  start(ctx) {
    const mode = WORDS[ctx.mode] ? ctx.mode : 'classic';
    const fd = freshDeck(ctx, ctx.rng, 'mime-express:' + mode, WORDS[mode]);
    teamGame(ctx, {
      deck: fd.deck, mark: fd.mark, emoji: '🙊', passes: 3,
      intro: 'Le mimeur prend le téléphone, les autres de son équipe devinent. Pas un mot, pas un son !',
      render: (w) => h('div', { style: { textAlign: 'center' } }, h('div.faint', { style: { fontWeight: 800, letterSpacing: '.08em', fontSize: '13px', marginBottom: '8px' } }, 'MIME :'),
        h('div', { style: { fontSize: w.length > 22 ? 'clamp(24px,6.5vw,34px)' : 'clamp(32px,9vw,48px)', fontWeight: 900, lineHeight: 1.15 } }, w)),
      feats: (r) => [r.found.length >= 8 && 'dix', r.passes === 0 && r.found.length >= 3 && 'sanspasse'].filter(Boolean),
    });
  },
};
