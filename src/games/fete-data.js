/** Contenus des épreuves du Mode Fête (capitales, duels de comparaison, intrus, zoom, questions de soirée). */

// [pays, capitale]
export const CAPITALS = [
  ['la Suisse', 'Berne'], ['la France', 'Paris'], ['l’Italie', 'Rome'], ['l’Allemagne', 'Berlin'], ['l’Autriche', 'Vienne'], ['l’Espagne', 'Madrid'],
  ['le Portugal', 'Lisbonne'], ['la Belgique', 'Bruxelles'], ['les Pays-Bas', 'Amsterdam'], ['la Suède', 'Stockholm'], ['la Norvège', 'Oslo'], ['le Danemark', 'Copenhague'],
  ['la Finlande', 'Helsinki'], ['la Pologne', 'Varsovie'], ['la Grèce', 'Athènes'], ['l’Irlande', 'Dublin'], ['la Hongrie', 'Budapest'], ['la Tchéquie', 'Prague'],
  ['le Canada', 'Ottawa'], ['l’Australie', 'Canberra'], ['le Brésil', 'Brasília'], ['l’Argentine', 'Buenos Aires'], ['le Japon', 'Tokyo'], ['la Chine', 'Pékin'],
  ['l’Inde', 'New Delhi'], ['la Turquie', 'Ankara'], ['l’Égypte', 'Le Caire'], ['le Maroc', 'Rabat'], ['le Sénégal', 'Dakar'], ['le Kenya', 'Nairobi'],
  ['le Mexique', 'Mexico'], ['le Pérou', 'Lima'], ['la Russie', 'Moscou'], ['la Corée du Sud', 'Séoul'], ['la Thaïlande', 'Bangkok'], ['le Vietnam', 'Hanoï'],
  ['la Nouvelle-Zélande', 'Wellington'], ['l’Islande', 'Reykjavik'], ['la Croatie', 'Zagreb'], ['la Roumanie', 'Bucarest'], ['le Liechtenstein', 'Vaduz'], ['le Luxembourg', 'Luxembourg'],
  ['les États-Unis', 'Washington'], ['la Colombie', 'Bogota'], ['le Chili', 'Santiago'], ['l’Afrique du Sud', 'Pretoria'], ['la Tunisie', 'Tunis'], ['l’Ukraine', 'Kiev'],
];

// [question, A, B, index de la bonne réponse, explication]
export const COMPARE = [
  ['Lequel est le plus lourd ?', '🐘 Un éléphant d’Afrique', '🚗 Une petite voiture', 0, 'Environ 6 tonnes pour l’éléphant, environ 1 tonne pour la voiture.'],
  ['Lequel est le plus haut ?', '🗼 La tour Eiffel', '🏔️ Le Cervin', 1, 'Le Cervin culmine à 4478 m, la tour Eiffel mesure environ 330 m.'],
  ['Lequel est le plus peuplé ?', '🇨🇭 La Suisse', '🇧🇪 La Belgique', 1, 'Environ 11,8 millions d’habitants en Belgique, 9 millions en Suisse.'],
  ['Lequel vit le plus longtemps ?', '🐢 Une tortue géante', '🐘 Un éléphant', 0, 'Une tortue géante peut dépasser 150 ans.'],
  ['Lequel est le plus rapide ?', '🐆 Le guépard', '🦅 Le faucon pèlerin en piqué', 1, 'Le faucon dépasse 300 km/h en piqué, le guépard environ 110 km/h.'],
  ['Lequel est le plus long ?', '🌊 Le Nil', '🌊 Le Rhin', 0, 'Le Nil fait environ 6650 km, le Rhin environ 1230 km.'],
  ['Lequel est le plus grand ?', '🌍 L’Australie', '🌍 Le Brésil', 1, 'Le Brésil fait environ 8,5 millions de km², l’Australie 7,7 millions.'],
  ['Lequel est le plus vieux ?', '🔺 Les pyramides de Gizeh', '🏛️ Le Colisée de Rome', 0, 'Environ 4500 ans pour les pyramides, moins de 2000 ans pour le Colisée.'],
  ['Lequel a le plus de pattes ?', '🦀 Un crabe', '🕷️ Une araignée', 0, 'Le crabe en a 10 (avec les pinces), l’araignée 8.'],
  ['Lequel est le plus chaud ?', '☀️ La surface du Soleil', '⚡ Un éclair', 1, 'Un éclair atteint environ 30 000 °C, la surface du Soleil environ 5500 °C.'],
  ['Lequel est le plus grand ?', '🐋 La baleine bleue', '🦕 Le tyrannosaure', 0, 'Jusqu’à 30 m pour la baleine bleue, environ 12 m pour le T-rex.'],
  ['Lequel est le plus profond ?', '🏞️ Le Léman', '🏞️ Le lac de Neuchâtel', 0, 'Environ 310 m pour le Léman, 152 m pour le lac de Neuchâtel.'],
  ['Lequel est le plus peuplé ?', '🏙️ Zurich', '🏙️ Genève', 0, 'Environ 430 000 habitants à Zurich, 200 000 à Genève.'],
  ['Lequel est le plus rapide ?', '🚄 Un TGV en service', '✈️ Un avion de ligne', 1, 'Environ 900 km/h pour l’avion, 320 km/h pour le TGV.'],
  ['Lequel est le plus long ?', '🚇 Le tunnel de base du Gothard', '🚇 Le tunnel sous la Manche', 0, '57 km pour le Gothard, 50 km pour le tunnel sous la Manche.'],
  ['Lequel dort le plus ?', '🐨 Le koala', '🐱 Le chat', 0, 'Le koala dort jusqu’à 20 heures par jour, le chat environ 15.'],
  ['Lequel est le plus éloigné du Soleil ?', '🪐 Saturne', '🪐 Jupiter', 0, 'L’ordre : Jupiter, puis Saturne.'],
  ['Lequel est le plus haut ?', '🏙️ Le Burj Khalifa', '🗽 La statue de la Liberté', 0, '828 m pour le Burj Khalifa, 93 m pour la statue de la Liberté (socle compris).'],
  ['Lequel a le plus d’habitants ?', '🌏 L’Inde', '🌎 Les États-Unis', 0, 'Plus de 1,4 milliard en Inde, environ 340 millions aux États-Unis.'],
  ['Lequel contient le plus de calories ?', '🥑 Un avocat', '🍎 Une pomme', 0, 'Environ 240 kcal pour un avocat, 80 pour une pomme.'],
  ['Lequel est le plus grand ?', '🦒 Une girafe', '🐘 Un éléphant', 0, 'Jusqu’à 5,5 m pour la girafe, environ 4 m pour l’éléphant.'],
  ['Lequel est le plus ancien ?', '📺 La télévision', '📻 La radio', 1, 'La radio date des années 1890, la télévision des années 1920.'],
  ['Lequel est le plus grand ?', '🌙 La Lune', '🪐 Mercure', 1, 'Mercure mesure 4880 km de diamètre, la Lune 3475 km.'],
  ['Lequel est le plus rapide ?', '🐌 Un escargot', '🐢 Une tortue terrestre', 1, 'La tortue avance environ 10 fois plus vite.'],
];

// [emoji partout, intrus qui lui ressemble]
export const ODD_PAIRS = [
  ['😀', '😃'], ['🙂', '🙃'], ['😐', '😑'], ['🐶', '🐕'], ['🍏', '🍎'], ['🌕', '🌝'], ['⭐', '🌟'], ['🔵', '🟦'], ['🕐', '🕑'], ['🐟', '🐠'],
  ['🌲', '🌳'], ['🍪', '🥠'], ['🍊', '🍑'], ['💛', '💚'], ['🐭', '🐹'], ['📕', '📙'], ['🌷', '🌹'], ['🚗', '🚕'], ['🐻', '🐨'], ['🥔', '🥜'],
  ['😺', '😸'], ['⚽', '🏐'], ['🌑', '⚫'], ['🦆', '🐤'], ['🎈', '🏮'], ['🐝', '🪲'], ['🧡', '❤️'], ['🍋', '🍌'], ['🙈', '🙊'], ['🕶️', '👓'],
];

// [emoji, nom] (zoom mystère et objets disparus)
export const ZOOM = [
  ['🍕', 'Une pizza'], ['🚲', 'Un vélo'], ['🎸', 'Une guitare'], ['🦒', 'Une girafe'], ['🍩', 'Un donut'], ['🚀', 'Une fusée'], ['🐙', 'Une pieuvre'], ['🌵', 'Un cactus'],
  ['🎩', 'Un chapeau'], ['🦋', 'Un papillon'], ['🧀', 'Du fromage'], ['⌚', 'Une montre'], ['🍉', 'Une pastèque'], ['🐧', 'Un manchot'], ['🎻', 'Un violon'], ['🍄', 'Un champignon'],
  ['🦔', 'Un hérisson'], ['🔑', 'Une clé'], ['🧲', 'Un aimant'], ['🍓', 'Une fraise'], ['🐢', 'Une tortue'], ['🎃', 'Une citrouille'], ['🦜', 'Un perroquet'], ['🚁', 'Un hélicoptère'],
  ['🥨', 'Un bretzel'], ['🦀', 'Un crabe'], ['🧸', 'Un ours en peluche'], ['🏀', 'Un ballon de basket'], ['🍍', 'Un ananas'], ['🦩', 'Un flamant rose'], ['🐌', 'Un escargot'], ['☂️', 'Un parapluie'],
  ['🥐', 'Un croissant'], ['🐳', 'Une baleine'], ['🎺', 'Une trompette'], ['🦊', 'Un renard'], ['🧁', 'Un cupcake'], ['⛵', 'Un voilier'], ['🦉', 'Une chouette'], ['🥕', 'Une carotte'],
];

// « Qui est le plus susceptible… »
export const WHO = [
  'd’arriver en retard à son propre mariage', 'de devenir célèbre', 'de se perdre avec un GPS', 'de manger le dernier morceau sans demander', 'de pleurer devant un dessin animé',
  'de partir faire le tour du monde demain', 'de s’endormir le premier ce soir', 'de gagner à un jeu télévisé', 'd’adopter dix chats', 'de rire au mauvais moment',
  'd’oublier l’anniversaire de son meilleur ami', 'de survivre seul sur une île déserte', 'de devenir président·e', 'de chanter sous la douche à tue-tête', 'de répondre à un message trois jours plus tard',
  'd’acheter un truc inutile en ligne à 3 h du matin', 'de tricher au Monopoly', 'de parler à ses plantes', 'de raconter la fin d’un film', 'de se lancer dans un marathon sans s’entraîner',
  'd’avoir 50 onglets ouverts', 'de faire une sieste au travail', 'de devenir youtubeur', 'de connaître les paroles de toutes les chansons', 'd’être le dernier à quitter la fête',
];
