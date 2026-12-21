// Silhouettes supplémentaires pour Ombre Chinoise : [emoji, nom, famille]
// a = animaux, o = objets, v = véhicules, f = aliments, s = sport et loisirs, n = nature
export const OMBRE_PLUS = [
  ['🐕', 'Chien', 'a'], ['🐈', 'Chat', 'a'], ['🐎', 'Cheval', 'a'], ['🐄', 'Vache', 'a'], ['🐖', 'Cochon', 'a'], ['🐑', 'Mouton', 'a'], ['🐐', 'Chèvre', 'a'], ['🦌', 'Cerf', 'a'],
  ['🐒', 'Singe', 'a'], ['🦍', 'Gorille', 'a'], ['🐅', 'Tigre', 'a'], ['🐆', 'Léopard', 'a'], ['🦏', 'Rhinocéros', 'a'], ['🦛', 'Hippopotame', 'a'], ['🐪', 'Dromadaire', 'a'], ['🦙', 'Lama', 'a'],
  ['🐁', 'Souris', 'a'], ['🐀', 'Rat', 'a'], ['🦇', 'Chauve-souris', 'a'], ['🦅', 'Aigle', 'a'], ['🦆', 'Canard', 'a'], ['🦉', 'Hibou', 'a'], ['🦢', 'Cygne', 'a'], ['🦜', 'Perroquet', 'a'],
  ['🦚', 'Paon', 'a'], ['🐧', 'Manchot', 'a'], ['🐬', 'Dauphin', 'a'], ['🐳', 'Baleine', 'a'], ['🦈', 'Requin', 'a'], ['🐟', 'Poisson', 'a'], ['🦞', 'Homard', 'a'], ['🦑', 'Calamar', 'a'],
  ['🐍', 'Serpent', 'a'], ['🦎', 'Lézard', 'a'], ['🦖', 'T-rex', 'a'], ['🦕', 'Diplodocus', 'a'], ['🐝', 'Abeille', 'a'], ['🐞', 'Coccinelle', 'a'], ['🐜', 'Fourmi', 'a'], ['🕷️', 'Araignée', 'a'],
  ['🦂', 'Scorpion', 'a'], ['🦗', 'Criquet', 'a'], ['🦥', 'Paresseux', 'a'], ['🦦', 'Loutre', 'a'], ['🦨', 'Mouffette', 'a'], ['🦡', 'Blaireau', 'a'], ['🐓', 'Poule', 'a'], ['🦃', 'Dinde', 'a'],
  ['🔔', 'Cloche', 'o'], ['💡', 'Ampoule', 'o'], ['🕯️', 'Bougie', 'o'], ['🔒', 'Cadenas', 'o'], ['📎', 'Trombone', 'o'], ['✏️', 'Crayon', 'o'], ['🖌️', 'Pinceau', 'o'], ['📌', 'Punaise', 'o'],
  ['🧹', 'Balai', 'o'], ['🧺', 'Panier', 'o'], ['🪒', 'Rasoir', 'o'], ['🧦', 'Chaussette', 'o'], ['👟', 'Basket', 'o'], ['👑', 'Couronne', 'o'], ['🎀', 'Nœud', 'o'], ['👜', 'Sac à main', 'o'],
  ['☎️', 'Téléphone', 'o'], ['📷', 'Appareil photo', 'o'], ['🔭', 'Télescope', 'o'], ['🔬', 'Microscope', 'o'], ['⏳', 'Sablier', 'o'], ['🧭', 'Boussole', 'o'], ['🪓', 'Hache', 'o'], ['🔧', 'Clé à molette', 'o'],
  ['🪚', 'Scie', 'o'], ['🧯', 'Extincteur', 'o'], ['🎻', 'Violon', 'o'], ['🥁', 'Tambour', 'o'], ['🎷', 'Saxophone', 'o'], ['🎹', 'Piano', 'o'], ['🛁', 'Baignoire', 'o'], ['🚪', 'Porte', 'o'],
  ['🚗', 'Voiture', 'v'], ['🚌', 'Bus', 'v'], ['🚑', 'Ambulance', 'v'], ['🚒', 'Camion de pompiers', 'v'], ['🚜', 'Tracteur', 'v'], ['🏍️', 'Moto', 'v'], ['🚤', 'Hors-bord', 'v'], ['🛶', 'Canoë', 'v'],
  ['🚠', 'Téléphérique', 'v'], ['🚡', 'Télécabine', 'v'], ['🛸', 'Soucoupe volante', 'v'], ['🚃', 'Wagon', 'v'], ['🚚', 'Camion', 'v'], ['🛹', 'Skateboard', 'v'], ['🚢', 'Paquebot', 'v'], ['🛺', 'Tuk-tuk', 'v'],
  ['🍎', 'Pomme', 'f'], ['🍓', 'Fraise', 'f'], ['🍒', 'Cerises', 'f'], ['🍉', 'Pastèque', 'f'], ['🥑', 'Avocat', 'f'], ['🥦', 'Brocoli', 'f'], ['🌽', 'Maïs', 'f'], ['🍆', 'Aubergine', 'f'],
  ['🥐', 'Croissant', 'f'], ['🍕', 'Pizza', 'f'], ['🍔', 'Hamburger', 'f'], ['🌭', 'Hot-dog', 'f'], ['🍦', 'Cornet de glace', 'f'], ['🍩', 'Beignet', 'f'], ['🧀', 'Fromage', 'f'], ['🥕', 'Carotte', 'f'],
  ['🍗', 'Cuisse de poulet', 'f'], ['🥥', 'Noix de coco', 'f'], ['🍋', 'Citron', 'f'], ['🍑', 'Pêche', 'f'], ['🥜', 'Cacahuète', 'f'], ['🍭', 'Sucette', 'f'], ['🍰', 'Part de gâteau', 'f'], ['🥖', 'Baguette', 'f'],
  ['⚽', 'Ballon de foot', 's'], ['🏀', 'Ballon de basket', 's'], ['🏈', 'Ballon de rugby', 's'], ['🎾', 'Balle de tennis', 's'], ['🏓', 'Ping-pong', 's'], ['🏸', 'Badminton', 's'], ['🥊', 'Gant de boxe', 's'], ['⛸️', 'Patin à glace', 's'],
  ['🎿', 'Skis', 's'], ['🏒', 'Crosse de hockey', 's'], ['🎯', 'Cible', 's'], ['🎳', 'Bowling', 's'], ['🏆', 'Trophée', 's'], ['🥇', 'Médaille', 's'], ['🎣', 'Canne à pêche', 's'], ['🪀', 'Yo-yo', 's'],
  ['🌲', 'Sapin', 'n'], ['🌴', 'Palmier', 'n'], ['🌵', 'Cactus', 'n'], ['🌻', 'Tournesol', 'n'], ['🌷', 'Tulipe', 'n'], ['🍁', 'Feuille d’érable', 'n'], ['🍀', 'Trèfle', 'n'], ['⛄', 'Bonhomme de neige', 'n'],
  ['🌙', 'Croissant de lune', 'n'], ['⭐', 'Étoile', 'n'], ['☁️', 'Nuage', 'n'], ['⚡', 'Éclair', 'n'], ['❄️', 'Flocon', 'n'], ['🌈', 'Arc-en-ciel', 'n'], ['🔥', 'Flamme', 'n'], ['💧', 'Goutte', 'n'],
];
