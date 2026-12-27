// Contenus supplémentaires pour les jeux de soirée.
// Chaque jeu ajoute seulement ce qu'il n'a pas déjà (pas de doublon).

/** Mime Express : mots à mimer, par mode. */
export const MIME_PLUS = {
  classic: [
    'Se brosser les dents', 'Faire du ski', 'Jouer au tennis', 'Promener un chien', 'Changer une couche', 'Faire la vaisselle', 'Repasser une chemise', 'Conduire une moto',
    'Pêcher', 'Faire du surf', 'Monter à cheval', 'Faire de la boxe', 'Jouer du violon', 'Jouer de la batterie', 'Prendre un selfie', 'Faire un barbecue',
    'Tondre la pelouse', 'Escalader une montagne', 'Plonger dans une piscine', 'Faire du yoga', 'Traire une vache', 'Couper du bois', 'Faire un gâteau', 'Peindre un mur',
    'Bâiller', 'Éternuer', 'Avoir le hoquet', 'Marcher sur un Lego', 'Rater le bus', 'Attendre l’ascenseur', 'Chercher ses clés', 'Gonfler un ballon',
    'Faire un tour de magie', 'Jongler', 'Faire du patin à glace', 'Lancer une boule de bowling', 'Jouer au golf', 'Faire du karaté', 'Ramer en canoë', 'Sauter en parachute',
    'Un serveur au restaurant', 'Un chef d’orchestre', 'Un photographe', 'Un chirurgien', 'Un arbitre de foot', 'Un mannequin sur un podium', 'Un DJ', 'Un astronaute en apesanteur',
    'Un gorille', 'Un serpent', 'Un pingouin', 'Un kangourou', 'Un crabe', 'Un flamant rose', 'Une poule qui pond', 'Un chat qui fait sa toilette',
    'Ouvrir un cadeau', 'Manger des spaghettis', 'Manger une glace qui coule', 'Boire un café trop chaud', 'Peler un oignon', 'Faire une fondue', 'Ouvrir une bouteille de ketchup', 'Faire des crêpes',
    'Un zombie', 'Un robot qui tombe en panne', 'Un mime coincé dans une boîte', 'Une statue', 'Un vampire qui voit le soleil', 'Un super-héros qui vole', 'Un ninja', 'Un cow-boy qui dégaine',
    'Marcher contre le vent', 'Marcher sur la Lune', 'Glisser sur une peau de banane', 'Avoir un caillou dans la chaussure', 'Danser la macarena', 'Faire du hula hoop', 'Envoyer un texto', 'Jouer à un jeu vidéo',
  ],
  films: [
    'Harry Potter', 'Le Seigneur des anneaux', 'Jurassic Park', 'Le Roi Lion', 'Titanic', 'Star Wars', 'Spider-Man', 'Batman',
    'La Reine des neiges', 'Shrek', 'Toy Story', 'Le Monde de Nemo', 'Les Indestructibles', 'Cars', 'Ratatouille', 'Là-haut',
    'Pirates des Caraïbes', 'Indiana Jones', 'Retour vers le futur', 'E.T.', 'King Kong', 'Rocky', 'Karaté Kid', 'Mary Poppins',
    'La Petite Sirène', 'Aladdin', 'Cendrillon', 'Blanche-Neige', 'Le Livre de la jungle', 'Les Minions', 'Madagascar', 'L’Âge de glace',
    'Kung Fu Panda', 'Dragons', 'Coco', 'Vaiana', 'Raiponce', 'Zootopie', 'Vice-Versa', 'Les Tortues Ninja',
    'Astérix et Obélix', 'Les Bronzés font du ski', 'Bienvenue chez les Ch’tis', 'Intouchables', 'Le Dîner de cons', 'La Grande Vadrouille', 'Les Visiteurs', 'Le Fabuleux Destin d’Amélie Poulain',
    'Mamma Mia!', 'Grease', 'Dirty Dancing', 'Le Magicien d’Oz', 'Avatar', 'Les Dents de la mer', 'SOS Fantômes', 'Men in Black',
    'Mission impossible', 'James Bond', 'Top Gun', 'Matrix', 'Superman', 'Wonder Woman', 'Black Panther', 'Avengers',
  ],
  enfants: [
    'Un dinosaure', 'Un éléphant', 'Un singe', 'Un serpent', 'Un papillon', 'Un oiseau qui vole', 'Un poisson', 'Une tortue',
    'Un lapin', 'Un kangourou', 'Un pingouin', 'Une poule', 'Un canard', 'Un crocodile', 'Un cheval', 'Une araignée',
    'Se laver les mains', 'Se brosser les cheveux', 'Mettre ses chaussures', 'Faire un bisou', 'Faire un câlin', 'Faire coucou', 'Bâiller', 'Éternuer',
    'Faire du vélo', 'Jouer au ballon', 'Sauter à la corde', 'Faire de la balançoire', 'Nager', 'Faire un bonhomme de neige', 'Lancer une boule de neige', 'Faire du toboggan',
    'Un pirate', 'Une princesse', 'Un chevalier', 'Un robot', 'Un fantôme', 'Un magicien', 'Une fée', 'Un super-héros',
    'Manger une glace', 'Manger une banane', 'Boire avec une paille', 'Souffler les bougies', 'Ouvrir un cadeau', 'Lire un livre', 'Dessiner', 'Faire du bruit avec une casserole',
    'Un avion', 'Un train', 'Une voiture de course', 'Un bateau', 'Une fusée', 'Un hélicoptère', 'Un camion de pompiers', 'Une moto',
    'Avoir peur', 'Être content', 'Être fâché', 'Être triste', 'Avoir froid', 'Avoir chaud', 'Avoir faim', 'Être fatigué',
  ],
};

/** Qui Suis-Je ? : personnages et choses à faire deviner, par mode. */
export const QSJ_PLUS = {
  celebres: [
    'Mickey', 'Minnie', 'Donald', 'Dingo', 'Tintin', 'Milou', 'Astérix', 'Obélix', 'Idéfix', 'Lucky Luke',
    'Spirou', 'Gaston Lagaffe', 'Le capitaine Haddock', 'Les Schtroumpfs', 'Le Grand Schtroumpf', 'Heidi', 'Babar', 'Bambi', 'Simba', 'Nemo',
    'Shrek', 'L’âne de Shrek', 'Buzz l’Éclair', 'Woody', 'Elsa', 'Olaf', 'Vaiana', 'Aladdin', 'Le Génie', 'Jasmine',
    'Ariel', 'Mulan', 'Pocahontas', 'Tarzan', 'Mowgli', 'Baloo', 'Winnie l’ourson', 'Tigrou', 'Pikachu', 'Mario',
    'Luigi', 'Sonic', 'Pac-Man', 'Spider-Man', 'Batman', 'Superman', 'Wonder Woman', 'Hulk', 'Iron Man', 'Captain America',
    'Thor', 'Dark Vador', 'Yoda', 'Harry Potter', 'Hermione', 'Dumbledore', 'Voldemort', 'Gandalf', 'Gollum', 'Frodon',
    'Sherlock Holmes', 'Arsène Lupin', 'Zorro', 'Dracula', 'Frankenstein', 'King Kong', 'Godzilla', 'Le Chat du Cheshire', 'Le Capitaine Crochet', 'La fée Clochette',
    'Marie Curie', 'Charlie Chaplin', 'Elvis Presley', 'Michael Jackson', 'Roger Federer', 'Usain Bolt', 'Lionel Messi', 'Eddy Merckx', 'Didier Drogba', 'Teddy Riner', 'Céline Dion', 'Stromae', 'Édith Piaf', 'Youssou N’Dour', 'Toussaint Louverture', 'Kirikou', 'Le Marsupilami', 'Picasso', 'Van Gogh', 'Shakespeare',
    'Molière', 'Victor Hugo', 'Jules Verne', 'Louis XIV', 'Marie-Antoinette', 'Charlemagne', 'Vercingétorix', 'Toutânkhamon', 'Neil Armstrong', 'Henri Dunant',
    'Un pharaon', 'Un chevalier Jedi', 'Un lutin du Père Noël', 'Un yéti', 'Une licorne', 'Un zombie', 'Un loup-garou', 'Un druide', 'Un mousquetaire', 'Un gladiateur',
  ],
  animaux: [
    'Chien', 'Chat', 'Lapin', 'Hamster', 'Cochon d’Inde', 'Cheval', 'Âne', 'Vache', 'Mouton', 'Chèvre',
    'Cochon', 'Poule', 'Coq', 'Canard', 'Oie', 'Dindon', 'Lion', 'Tigre', 'Léopard', 'Guépard',
    'Zèbre', 'Hippopotame', 'Rhinocéros', 'Gorille', 'Chimpanzé', 'Orang-outan', 'Koala', 'Panda', 'Ours polaire', 'Ours brun',
    'Loup', 'Renard', 'Cerf', 'Sanglier', 'Hérisson', 'Écureuil', 'Castor', 'Marmotte', 'Bouquetin', 'Chamois',
    'Aigle', 'Vautour', 'Perroquet', 'Paon', 'Cygne', 'Flamant rose', 'Autruche', 'Manchot', 'Colibri', 'Pic-vert',
    'Requin', 'Dauphin', 'Baleine', 'Orque', 'Phoque', 'Morse', 'Pieuvre', 'Méduse', 'Hippocampe', 'Étoile de mer',
    'Crabe', 'Homard', 'Tortue', 'Serpent', 'Lézard', 'Caméléon', 'Grenouille', 'Abeille', 'Fourmi', 'Coccinelle',
    'Papillon', 'Moustique', 'Mouche', 'Araignée', 'Scorpion', 'Ver de terre', 'Limace', 'Chauve-souris', 'Paresseux', 'Ornithorynque',
  ],
  objets: [
    'Brosse à dents', 'Parapluie', 'Lunettes', 'Montre', 'Téléphone', 'Télécommande', 'Ordinateur', 'Clavier', 'Casque audio', 'Appareil photo',
    'Ciseaux', 'Agrafeuse', 'Gomme', 'Taille-crayon', 'Règle', 'Cartable', 'Trousse', 'Tableau noir', 'Globe terrestre', 'Calculatrice',
    'Fourchette', 'Cuillère', 'Couteau', 'Casserole', 'Poêle', 'Grille-pain', 'Micro-ondes', 'Frigo', 'Bouilloire', 'Tire-bouchon',
    'Lit', 'Oreiller', 'Couette', 'Réveil', 'Lampe', 'Armoire', 'Canapé', 'Tapis', 'Rideau', 'Miroir',
    'Baignoire', 'Douche', 'Serviette', 'Savon', 'Sèche-cheveux', 'Peigne', 'Papier toilette', 'Balance', 'Aspirateur', 'Balai',
    'Vélo', 'Trottinette', 'Skateboard', 'Luge', 'Ski', 'Ballon', 'Raquette', 'Frisbee', 'Cerf-volant', 'Yo-yo',
    'Clé', 'Cadenas', 'Marteau', 'Tournevis', 'Échelle', 'Brouette', 'Arrosoir', 'Tondeuse', 'Boîte aux lettres', 'Sonnette',
    'Bougie', 'Allumette', 'Lampe de poche', 'Boussole', 'Jumelles', 'Valise', 'Sac à dos', 'Tente', 'Hamac', 'Couteau suisse',
  ],
};

/** Mots Interdits : « mot|5 mots interdits ». */
export const CARTES_PLUS = `Raclette|fromage|fondre|pommes de terre|racler|appareil
Fondue|fromage|caquelon|pain|piquer|fondre
Couscous|semoule|légumes|pois chiches|Maghreb|agneau
Poutine|frites|sauce|fromage|Québec|Canada
Sirop d’érable|arbre|crêpes|Canada|sucré|cabane
Baobab|arbre|Afrique|tronc|énorme|savane
Djembé|tambour|mains|Afrique|rythme|peau
Frites|pommes de terre|huile|Belgique|sel|ketchup
Chat|miauler|souris|moustaches|ronronner|animal
Chien|aboyer|os|niche|laisse|animal
Ski|neige|montagne|piste|bâtons|glisser
Lac|eau|bateau|nager|poisson|rive
Train|rails|gare|wagon|locomotive|voyage
Bus|arrêt|chauffeur|ticket|transport|ville
Hôtel|chambre|nuit|réception|vacances|lit
Restaurant|manger|serveur|menu|table|addition
Médecin|malade|hôpital|soigner|ordonnance|docteur
Professeur|école|élèves|classe|enseigner|tableau
Police|voleur|sirène|uniforme|arrêter|gendarme
Avocat|tribunal|juge|défendre|fruit|guacamole
Pomme|fruit|rouge|arbre|tarte|croquer
Banane|jaune|singe|éplucher|fruit|courbe
Fraise|rouge|fruit|été|chantilly|confiture
Citron|jaune|acide|jus|fruit|pressé
Carotte|orange|légume|lapin|racine|râper
Pain|boulanger|farine|baguette|tartine|croûte
Café|tasse|boire|matin|noir|grain
Thé|boire|tasse|infusion|chaud|anglais
Lait|vache|blanc|boire|biberon|céréales
Œuf|poule|coquille|jaune|omelette|pâques
Gâteau|anniversaire|bougies|dessert|four|chocolat
Crêpe|poêle|farine|sucre|Bretagne|retourner
Hamburger|pain|steak|fast-food|frites|sandwich
Sushi|poisson|riz|Japon|cru|baguettes
Spaghetti|pâtes|Italie|sauce|bolognaise|long
Popcorn|maïs|cinéma|éclater|sucré|salé
Soleil|chaud|jaune|ciel|été|lumière
Pluie|eau|nuage|parapluie|tomber|mouillé
Orage|éclair|tonnerre|pluie|nuage|bruit
Neige|blanc|froid|hiver|flocon|bonhomme
Vent|souffler|air|tempête|éolienne|cheveux
Arc-en-ciel|couleurs|pluie|soleil|ciel|sept
Étoile|ciel|nuit|briller|filante|soleil
Lune|nuit|ciel|croissant|pleine|astronaute
Plage|sable|mer|serviette|bronzer|vagues
Forêt|arbres|bois|champignons|promenade|feuilles
Désert|sable|chaud|chameau|Sahara|sec
Île|mer|entourée|plage|déserte|bateau
Volcan|lave|éruption|montagne|feu|cratère
Cascade|eau|tomber|rivière|chute|rocher
Football|ballon|but|équipe|pied|match
Tennis|raquette|balle|filet|Federer|court
Basket|panier|ballon|dribbler|NBA|grand
Natation|piscine|nager|eau|maillot|brasse
Vélo|pédaler|roues|selle|guidon|casque
Course|courir|vite|ligne|arrivée|marathon
Judo|kimono|ceinture|Japon|combat|tatami
Danse|musique|bouger|pas|ballet|salsa
Chanteur|micro|voix|concert|chanson|scène
Guitare|cordes|instrument|musique|gratter|rock
Batterie|tambour|baguettes|rythme|frapper|instrument
Violon|archet|cordes|instrument|orchestre|musique
Télévision|écran|regarder|émission|chaîne|télécommande
Radio|écouter|musique|antenne|émission|voiture
Journal|lire|nouvelles|papier|article|quotidien
Livre|pages|lire|auteur|histoire|bibliothèque
Ordinateur|écran|clavier|souris|internet|portable
Internet|web|connexion|site|wifi|réseau
Jeu vidéo|console|manette|jouer|écran|niveau
Selfie|photo|téléphone|soi-même|bras|sourire
Valise|voyage|bagages|vêtements|roulettes|aéroport
Passeport|voyage|frontière|pays|photo|douane
Aéroport|avion|décoller|vol|bagages|piste
Bateau|eau|naviguer|voile|capitaine|port
Sous-marin|eau|sous|plonger|périscope|jaune
Hélicoptère|hélices|voler|pilote|tourner|ciel
Voiture|rouler|volant|roues|conduire|garage
Moto|deux roues|casque|rouler|vroum|motard
Feu rouge|stop|vert|orange|carrefour|arrêter
Pont|traverser|rivière|passer|dessus|construire
Tour|haut|grande|château|monter|Eiffel
Maison|habiter|toit|porte|fenêtres|famille
Jardin|fleurs|plantes|pelouse|arroser|potager
Fleur|pétales|rose|parfum|bouquet|tige
Arbre|tronc|branches|feuilles|forêt|racines
Champignon|forêt|cueillir|chapeau|vénéneux|pied
Cerveau|tête|penser|intelligence|neurones|organe
Cœur|amour|battre|sang|organe|rouge
Dent|bouche|brosser|dentiste|mâcher|blanche
Cheveux|tête|coiffeur|brosser|longs|couper
Lunettes de soleil|yeux|soleil|noires|été|protéger
Chapeau|tête|porter|cow-boy|magicien|casquette
Écharpe|cou|froid|laine|hiver|tricoter
Bague|doigt|mariage|bijou|or|diamant
Montre|heure|poignet|temps|aiguilles|suisse
Clé|porte|serrure|ouvrir|trousseau|fermer
Bougie|flamme|cire|allumer|anniversaire|lumière
Cadeau|offrir|emballage|anniversaire|Noël|surprise
Halloween|citrouille|bonbons|déguisement|peur|octobre
Pâques|œufs|chocolat|lapin|cloches|printemps
Vacances|partir|repos|été|école|voyage
Week-end|samedi|dimanche|repos|semaine|congé
Rêve|dormir|nuit|imaginer|cauchemar|lit
Fantôme|drap|hanter|peur|château|boo
Pirate|bateau|trésor|crochet|perroquet|jambe de bois
Chevalier|armure|épée|cheval|château|roi
Princesse|château|couronne|prince|robe|reine
Sorcier|magie|baguette|chapeau|formule|Harry Potter
Extraterrestre|vert|espace|soucoupe|planète|Martien
Astronaute|espace|fusée|Lune|combinaison|apesanteur
Mariage|mariés|alliance|robe|fête|église
Bébé|petit|pleurer|biberon|couche|naissance
Grand-mère|famille|âgée|mamie|petits-enfants|tricoter
Voisin|à côté|maison|habiter|palier|immeuble
Selfie stick|perche|photo|téléphone|tenir|touriste
Cirque|clown|chapiteau|acrobate|lion|spectacle
Zoo|animaux|cages|visiter|lion|girafe
Musée|tableaux|visiter|art|exposition|œuvres
Marché|fruits|légumes|acheter|stands|samedi
Supermarché|courses|caddie|caisse|acheter|rayons
Banque|argent|compte|carte|retirer|guichet
Poste|lettre|colis|timbre|facteur|envoyer`;

/** Menteur Express : [question de tous, question de l’intrus]. */
export const MENTEUR_PLUS = [
  ['Combien de fois par an vas-tu au cinéma ?', 'Combien de fois par an vas-tu chez le coiffeur ?'],
  ['Quel est le meilleur parfum de glace ?', 'Quel parfum de glace n’as-tu jamais goûté ?'],
  ['Quelle ville aimerais-tu visiter ?', 'Dans quelle ville ne voudrais-tu jamais habiter ?'],
  ['Combien de frères et sœurs voudrais-tu ?', 'Combien d’animaux de compagnie voudrais-tu ?'],
  ['Quelle est ta couleur préférée ?', 'Quelle couleur ne porterais-tu jamais ?'],
  ['Quel est le meilleur moment de la journée ?', 'À quel moment de la journée es-tu le plus grognon ?'],
  ['Quel légume aimes-tu le plus ?', 'Quel légume donnerais-tu à un lapin ?'],
  ['Quel est le meilleur sport à pratiquer ?', 'Quel sport es-tu nul à pratiquer ?'],
  ['Combien de temps dure ta douche ?', 'Combien de temps mets-tu à t’habiller le matin ?'],
  ['Quel est ton dessert préféré ?', 'Quel dessert sais-tu préparer ?'],
  ['Quel animal aurais-tu peur de croiser en forêt ?', 'Quel animal aimerais-tu croiser en forêt ?'],
  ['Quelle est la meilleure fête de l’année ?', 'Quelle fête de l’année est la plus fatigante ?'],
  ['Combien de livres lis-tu par an ?', 'Combien de films regardes-tu par mois ?'],
  ['Quel est ton plat de cantine préféré ?', 'Quel plat de cantine détestais-tu ?'],
  ['À quel âge as-tu appris à nager ?', 'À quel âge as-tu appris à faire du vélo ?'],
  ['Quel pays a la meilleure cuisine ?', 'Dans quel pays aimerais-tu vivre ?'],
  ['Quel est le meilleur métier du monde ?', 'Quel métier serais-tu incapable de faire ?'],
  ['Combien de messages envoies-tu par jour ?', 'Combien de fois par jour te laves-tu les mains ?'],
  ['Quel est le meilleur parfum de chips ?', 'Quel parfum de chips ne mangerais-tu jamais ?'],
  ['Quel est le meilleur endroit pour un pique-nique ?', 'Où aimerais-tu faire la sieste ?'],
  ['Quel personnage de dessin animé te ressemble ?', 'Quel personnage de dessin animé est le plus agaçant ?'],
  ['Quel est le meilleur jeu de cour de récréation ?', 'Quel jeu de société te fait tricher ?'],
  ['Combien de km peux-tu marcher sans t’arrêter ?', 'Combien d’étages peux-tu monter sans t’essouffler ?'],
  ['Quel est ton souvenir de vacances préféré ?', 'Quelle est ta pire galère en vacances ?'],
  ['Quel est le meilleur fromage ?', 'Quel fromage sent le plus fort ?'],
  ['Quel instrument est le plus beau à écouter ?', 'Quel instrument est le plus pénible à écouter ?'],
  ['Combien de temps peux-tu rester sans manger de chocolat ?', 'Combien de temps peux-tu rester sans regarder d’écran ?'],
  ['Quelle est la meilleure boisson d’été ?', 'Quelle boisson bois-tu au réveil ?'],
  ['Quel est le meilleur âge de la vie ?', 'Quel âge aimerais-tu avoir pour toujours ?'],
  ['Quelle émission télé regardes-tu en famille ?', 'Quelle émission télé regardes-tu en cachette ?'],
  ['Quelle est la meilleure invention ?', 'Quelle invention est la plus inutile ?'],
  ['Où passerais-tu ta lune de miel ?', 'Où partirais-tu avec tes amis ?'],
  ['Combien de fois as-tu déménagé ?', 'Combien de pays as-tu visités ?'],
  ['Quel est le meilleur goût de bonbon ?', 'Quel goût de médicament détestes-tu ?'],
  ['Quel animal ferait le meilleur colocataire ?', 'Quel animal ferait le pire colocataire ?'],
  ['Quelle est ta chanson pour faire la fête ?', 'Quelle chanson te rend triste ?'],
  ['Quel est le meilleur jouet de ton enfance ?', 'Quel jouet as-tu cassé enfant ?'],
  ['Quel est le moyen de transport le plus agréable ?', 'Quel moyen de transport te rend malade ?'],
  ['Combien de tasses de thé bois-tu par semaine ?', 'Combien de verres d’eau bois-tu par jour ?'],
  ['Quelle est la meilleure odeur du monde ?', 'Quelle odeur te donne faim ?'],
  ['Quel super-héros serait le meilleur prof ?', 'Quel super-héros serait le pire chauffeur ?'],
  ['Quel est ton fruit d’été préféré ?', 'Quel fruit mets-tu dans une salade de fruits ?'],
  ['À quelle heure te couches-tu en semaine ?', 'À quelle heure prends-tu ton goûter ?'],
  ['Quelle célébrité aimerais-tu rencontrer ?', 'Quelle célébrité éviterais-tu dans un ascenseur ?'],
  ['Quel est le meilleur film de Noël ?', 'Quel film t’a fait pleurer ?'],
  ['Combien de photos as-tu dans ton téléphone ?', 'Combien de contacts as-tu dans ton téléphone ?'],
  ['Quel est le pire temps pour sortir ?', 'Quel temps fait-il dans ta saison préférée ?'],
  ['Quel est ton mot préféré ?', 'Quel mot as-tu du mal à prononcer ?'],
  ['Quelle activité te détend le plus ?', 'Quelle activité fais-tu pour éviter de ranger ?'],
  ['Quel est le meilleur cadeau que tu aies reçu ?', 'Quel cadeau as-tu offert sans y croire ?'],
];

/** Qui A Dessiné Ça ? : mots à dessiner et paires pour le mode imposteur. */
export const DESSIN_PLUS = [
  'Un escargot sur un skateboard', 'Un éléphant en tutu', 'Un chat astronaute', 'Une banane qui fait du surf', 'Un hibou avec des lunettes', 'Un dragon qui éternue', 'Une tortue de course', 'Un yéti au soleil',
  'Un sandwich géant', 'Une fondue au chocolat', 'Un gâteau à dix étages', 'Une glace qui fond', 'Un spaghetti qui danse', 'Un fromage qui rigole', 'Une carotte en colère', 'Une pizza volante',
  'Un vélo à cinq roues', 'Une voiture volante', 'Un bateau pirate', 'Un sous-marin jaune', 'Un train dans les nuages', 'Un téléphérique', 'Un tracteur rouge', 'Une moto de course',
  'Un bonhomme de neige en été', 'Un cactus qui a froid', 'Un nuage qui pleure', 'Un soleil à lunettes', 'Une lune qui dort', 'Une tempête dans un verre', 'Une île au trésor', 'Un igloo',
  'Une sorcière en vacances', 'Un roi sans couronne', 'Un chevalier peureux', 'Une princesse boxeuse', 'Une sirène qui fait du ski', 'Un pirate sans bateau', 'Un clown triste', 'Un magicien raté',
  'Le Père Noël en maillot', 'Une citrouille d’Halloween', 'Un lapin de Pâques', 'Un sapin décoré', 'Une montgolfière', 'Un phare', 'Un moulin à vent', 'Une cabane dans un arbre',
  'Un robot cuisinier', 'Un ordinateur fatigué', 'Une fusée en carton', 'Un aimant géant', 'Une ampoule qui a une idée', 'Un réveil qui court', 'Un parapluie à l’envers', 'Une chaussette perdue',
  'Un chien qui fait du yoga', 'Une vache sur la Lune', 'Un poisson dans un bocal', 'Un serpent noué', 'Une girafe avec une écharpe', 'Un kangourou boxeur', 'Un pingouin cuisinier', 'Une abeille pressée',
];
export const DESSIN_PAIRES_PLUS = [
  ['Un chien', 'Un loup'], ['Une pomme', 'Une tomate'], ['Un vélo', 'Une moto'], ['Une guitare', 'Un violon'], ['Un lion', 'Un chat'],
  ['Un fantôme', 'Un drap'], ['Une fusée', 'Un crayon'], ['Une maison', 'Une tente'], ['Une étoile', 'Une fleur'], ['Un arbre', 'Un brocoli'],
  ['Un hamburger', 'Un sandwich'], ['Une montagne', 'Une pyramide'], ['Un bateau', 'Une baignoire'], ['Un nuage', 'Un mouton'], ['Un soleil', 'Une orange'],
  ['Une baleine', 'Un sous-marin'], ['Un sapin', 'Un cône de glace'], ['Une couronne', 'Un gâteau'], ['Une chaussure', 'Une botte'], ['Un oiseau', 'Un avion'],
  ['Une araignée', 'Une pieuvre'], ['Une tortue', 'Un escargot'], ['Une citrouille', 'Une orange'], ['Un pingouin', 'Un manchot'], ['Une clé', 'Une cuillère'],
  ['Une lampe', 'Un champignon'], ['Un parapluie', 'Un champignon'], ['Une horloge', 'Une boussole'], ['Une sorcière', 'Une fée'], ['Une chouette', 'Un hibou'],
  ['Un train', 'Un bus'], ['Une banane', 'Une lune'], ['Un éléphant', 'Un mammouth'], ['Un robot', 'Un chevalier'], ['Un igloo', 'Une tente'],
  ['Un hélicoptère', 'Un moustique'], ['Un poisson', 'Un dauphin'], ['Une carotte', 'Un crayon'], ['Une pizza', 'Une horloge'], ['Une ampoule', 'Une poire'],
];

/** Bombe Patate : thèmes à enchaîner, par mode. */
export const BOMBE_PLUS = {
  classic: [
    'Un fromage', 'Une ville où l’on parle français', 'Une ville d’Afrique', 'Une île', 'Un pays d’Europe', 'Un pays d’Asie', 'Une marque de vêtements', 'Un réseau social',
    'Un jeu de société', 'Un jeu vidéo', 'Un film d’animation', 'Un chanteur ou une chanteuse', 'Un groupe de musique', 'Une chanson de Noël', 'Une danse', 'Un sport de raquette',
    'Un sport olympique', 'Un club de foot', 'Un joueur de foot', 'Un outil de bricolage', 'Un appareil électroménager', 'Un meuble', 'Une pièce de la maison', 'Quelque chose de jaune',
    'Quelque chose de rond', 'Quelque chose qui pique', 'Quelque chose qui colle', 'Quelque chose qu’on trouve à la plage', 'Quelque chose qu’on emporte en voyage', 'Un mot qui rime avec « chapeau »', 'Un mot qui commence par « pro »', 'Un mot de 3 lettres',
    'Une épice', 'Une boisson', 'Une sauce', 'Une sorte de pâtes', 'Un plat typique de chez toi', 'Un plat asiatique', 'Une céréale', 'Une fleur',
    'Un insecte', 'Un poisson', 'Un animal d’Afrique', 'Un animal de la montagne', 'Un dinosaure', 'Une planète', 'Une constellation ou une étoile', 'Un personnage de conte',
    'Un super-pouvoir', 'Un métier de l’hôpital', 'Un moyen de transport', 'Une marque de chocolat', 'Une langue étrangère', 'Un prénom de garçon', 'Un prénom de fille', 'Un mot en anglais',
  ],
  enfants: [
    'Un animal de la mer', 'Un animal de la ferme', 'Un dinosaure', 'Un insecte', 'Une chose qui roule', 'Une chose qui vole', 'Un jeu de la cour', 'Un dessert',
    'Un légume', 'Une chose bleue', 'Une chose verte', 'Une chose ronde', 'Un instrument de musique', 'Un personnage de Disney', 'Un super-héros', 'Un métier',
    'Un vêtement d’hiver', 'Une chose qu’on trouve dans la cuisine', 'Une chose qu’on trouve dans la chambre', 'Une chose qu’on emporte à la plage', 'Un sport', 'Un oiseau', 'Un bonbon', 'Un jouet de bain',
  ],
  lettre: [
    'Un fruit ou un légume', 'Un sport', 'Un personnage célèbre', 'Un adjectif', 'Une couleur ou une matière', 'Un instrument ou une chanson', 'Un film ou une série', 'Un mot qui fait peur',
    'Une chose qu’on trouve dehors', 'Une chose qu’on trouve à la maison', 'Un animal sauvage', 'Une ville du monde',
  ],
};

/** Bluff Pixel : [emoji, nom, famille]. */
export const BLUFF_PLUS = [
  ['🍏', 'Pomme verte', 'fruit'], ['🍊', 'Orange', 'fruit'], ['🍐', 'Poire', 'fruit'], ['🥭', 'Mangue', 'fruit'], ['🥥', 'Noix de coco', 'fruit'], ['🫐', 'Myrtilles', 'fruit'], ['🍈', 'Melon', 'fruit'],
  ['🥗', 'Salade', 'plat'], ['🍝', 'Spaghetti', 'plat'], ['🥞', 'Pancakes', 'plat'], ['🍜', 'Ramen', 'plat'], ['🥟', 'Ravioli chinois', 'plat'], ['🧁', 'Cupcake', 'plat'], ['🍪', 'Cookie', 'plat'], ['🎂', 'Gâteau d’anniversaire', 'plat'],
  ['🦊', 'Renard', 'animal'], ['🐼', 'Panda', 'animal'], ['🐯', 'Tigre', 'animal'], ['🐨', 'Koala', 'animal'], ['🐸', 'Grenouille', 'animal'], ['🦓', 'Zèbre', 'animal'], ['🦒', 'Girafe', 'animal'], ['🦔', 'Hérisson', 'animal'],
  ['🏰', 'Château', 'lieu'], ['🗼', 'Tour', 'lieu'], ['⛪', 'Église', 'lieu'], ['🏟️', 'Stade', 'lieu'], ['🏝️', 'Île', 'lieu'], ['🌋', 'Volcan', 'lieu'], ['🏔️', 'Montagne', 'lieu'], ['🎡', 'Grande roue', 'lieu'],
  ['🎺', 'Trompette', 'objet'], ['🎲', 'Dé', 'objet'], ['🧲', 'Aimant', 'objet'], ['🔦', 'Lampe de poche', 'objet'], ['🪁', 'Cerf-volant', 'objet'], ['🧸', 'Nounours', 'objet'], ['📚', 'Livres', 'objet'], ['🎁', 'Cadeau', 'objet'],
];

/** Frise Chrono : « année|événement|emoji ». */
export const FRISE_PLUS = `-9500|Début de la construction de Göbekli Tepe, en Turquie|🗿
-814|Fondation de Carthage, en Tunisie (selon la tradition)|⛵
670|Fondation de Kairouan, en Tunisie|🕌
1070|Fondation de Marrakech|🌴
1235|Soundiata Keïta fonde l’empire du Mali|🦁
1324|Mansa Moussa, empereur du Mali, part pour La Mecque|🐫
1604|Les Français s’installent en Acadie|⛵
1718|Fondation de La Nouvelle-Orléans|🎺
1755|Début de la déportation des Acadiens|⚓
1791|Révolte des esclaves à Saint-Domingue, futur Haïti|✊
1943|Indépendance du Liban|🌲
1956|Indépendance du Maroc et de la Tunisie|🌍
1958|Exposition universelle de Bruxelles et son Atomium|⚛️
1960|Indépendance de la Côte d’Ivoire|🐘
1960|Indépendance de Madagascar|🌿
1960|Indépendance du Congo (Kinshasa)|🌍
1966|Festival mondial des arts nègres à Dakar|🎭
1967|Exposition universelle de Montréal|🌐
1968|Indépendance de l’île Maurice|🌴
1969|Eddy Merckx gagne son premier Tour de France|🚴
1970|Naissance de l’organisation de la Francophonie, à Niamey|🗣️
1974|Mohamed Ali bat George Foreman à Kinshasa|🥊
1976|Jeux olympiques de Montréal|🏅
1977|Le Québec adopte la loi 101 sur la langue française|⚜️
1984|La Haute-Volta devient le Burkina Faso|🌍
1984|Création du Cirque du Soleil au Québec|🎪
1990|Le Cameroun bat l’Argentine en Coupe du monde|⚽
2002|Le Sénégal bat la France en Coupe du monde|⚽
2010|Grand séisme en Haïti|🏚️
2011|Révolution en Tunisie|✊
2022|Le Maroc atteint les demi-finales de la Coupe du monde|⚽
-3000|Début de la construction de Stonehenge|🪨
-1750|Code de lois du roi Hammurabi à Babylone|📜
-1274|Ramsès II combat à la bataille de Qadesh|🐎
-509|Rome devient une république|🏛️
-508|Athènes invente la démocratie|🗳️
-399|Mort de Socrate|🧔
-334|Alexandre le Grand attaque l’Empire perse|🐴
-280|Construction du phare d’Alexandrie|🗼
-264|Début des guerres entre Rome et Carthage|⚔️
-218|Hannibal traverse les Alpes avec ses éléphants|🐘
-146|Rome détruit Carthage|🔥
-73|Révolte de Spartacus|⛓️
-49|Jules César franchit le Rubicon|🌊
-30|Mort de Cléopâtre|🐍
-27|Auguste devient le premier empereur romain|👑
64|Grand incendie de Rome sous Néron|🔥
105|Le papier est présenté à l’empereur de Chine|📃
313|Constantin autorise le christianisme|✝️
330|Fondation de Constantinople|🏛️
410|Les Wisigoths pillent Rome|🪓
451|Attila est arrêté aux champs Catalauniques|🏹
537|Inauguration de Sainte-Sophie à Constantinople|🕌
711|Les armées musulmanes débarquent en Espagne|⛵
793|Les Vikings attaquent le monastère de Lindisfarne|🛶
843|Traité de Verdun : l’empire de Charlemagne est partagé|🗺️
911|Le chef viking Rollon reçoit la Normandie|🪓
962|Otton Ier devient empereur du Saint-Empire|👑
1088|Fondation de l’université de Bologne|🎓
1099|Les croisés prennent Jérusalem|🏰
1119|Fondation de l’ordre des Templiers|🛡️
1173|Début de la construction de la tour de Pise|🗼
1187|Saladin reprend Jérusalem|🏹
1204|Les croisés pillent Constantinople|💰
1214|Bataille de Bouvines|⚔️
1226|Saint Louis devient roi de France|👑
1248|Début de la construction de la cathédrale de Cologne|⛪
1307|Arrestation des Templiers en France|⛓️
1315|Bataille de Morgarten|🪨
1321|Mort de Dante, auteur de la Divine Comédie|📖
1325|Fondation de Tenochtitlan par les Aztèques|🦅
1356|Bataille de Poitiers, le roi de France est capturé|⚔️
1415|Bataille d’Azincourt|🏹
1431|Jeanne d’Arc est brûlée à Rouen|🔥
1469|Laurent le Magnifique dirige Florence|🌸
1477|Mort de Charles le Téméraire à Nancy|🐺
1488|Bartolomeu Dias double le cap de Bonne-Espérance|⛵
1494|Espagne et Portugal se partagent le Nouveau Monde|🗺️
1500|Cabral arrive au Brésil|🦜
1504|Michel-Ange termine son David|🗿
1506|Création de la Garde suisse du pape|💂
1509|Henri VIII devient roi d’Angleterre|👑
1517|Luther publie ses 95 thèses|📜
1519|Magellan part pour son grand voyage|🧭
1521|Cortés prend la capitale des Aztèques|⚔️
1533|Pizarro s’empare de Cuzco, capitale des Incas|🦙
1539|Le français devient la langue des actes officiels en France|✒️
1547|Ivan le Terrible devient tsar de Russie|👑
1558|Élisabeth Ire devient reine d’Angleterre|👸
1571|Bataille navale de Lépante|⛵
1588|L’Invincible Armada est vaincue|🚢
1598|Henri IV signe l’édit de Nantes|📜
1600|Bataille de Sekigahara au Japon|🏯
1605|Cervantès publie Don Quichotte|🐴
1605|Guy Fawkes veut faire sauter le Parlement anglais|💣
1609|Galilée tourne sa lunette vers le ciel|🔭
1610|Henri IV est assassiné par Ravaillac|🗡️
1616|Mort de Shakespeare|🎭
1618|Début de la guerre de Trente Ans|⚔️
1628|Harvey décrit la circulation du sang|❤️
1633|Galilée est condamné par l’Inquisition|⚖️
1637|Descartes écrit « Je pense, donc je suis »|🧠
1642|Fondation de Montréal|🏙️
1642|Pascal invente sa machine à calculer|🧮
1642|Abel Tasman atteint la Nouvelle-Zélande|⛵
1649|Le roi d’Angleterre Charles Ier est exécuté|🪓
1661|Louis XIV commence à gouverner seul|☀️
1665|Grande peste de Londres|🐀
1668|La Fontaine publie ses premières Fables|🦊
1673|Mort de Molière après Le Malade imaginaire|🎭
1674|Van Leeuwenhoek observe des microbes au microscope|🔬
1685|Louis XIV révoque l’édit de Nantes|📜
1689|Déclaration des droits en Angleterre|📜
1692|Procès des sorcières de Salem|🧙
1697|Charles Perrault publie ses contes|👠
1707|L’Angleterre et l’Écosse forment la Grande-Bretagne|🤝
1715|Mort de Louis XIV|🕯️
1718|Mort du pirate Barbe Noire|🏴‍☠️
1719|Daniel Defoe publie Robinson Crusoé|🏝️
1721|Bach dédie ses Concertos brandebourgeois|🎼
1725|Vivaldi publie Les Quatre Saisons|🎻
1735|Linné publie son classement du vivant|🌿
1742|Celsius propose son échelle de température|🌡️
1748|Début des fouilles de Pompéi|🏺
1751|Premier volume de l’Encyclopédie de Diderot|📚
1759|Voltaire publie Candide|✒️
1759|Bataille des plaines d’Abraham à Québec|⚔️
1762|Catherine II devient impératrice de Russie|👑
1762|Rousseau publie Du contrat social|📖
1763|La France cède le Canada à la Grande-Bretagne|🍁
1769|Naissance de Napoléon en Corse|👶
1770|Naissance de Beethoven|🎹
1773|La Boston Tea Party|🍵
1774|Louis XVI devient roi de France|👑
1781|William Herschel découvre Uranus|🪐
1785|Traversée de la Manche en ballon|🎈
1788|Les premiers colons britanniques arrivent en Australie|🦘
1789|George Washington devient président des États-Unis|🎩
1791|Mozart compose La Flûte enchantée|🎶
1792|Rouget de Lisle compose La Marseillaise|🎵
1793|Ouverture du musée du Louvre|🖼️
1795|La France adopte le mètre|📏
1800|Volta présente la première pile électrique|🔋
1804|Haïti devient indépendant|🌴
1804|Première locomotive à vapeur sur rails|🚂
1805|Bataille d’Austerlitz|☀️
1805|Bataille navale de Trafalgar|⚓
1808|Beethoven présente sa 5e symphonie|🎼
1812|Napoléon envahit la Russie|❄️
1812|Les frères Grimm publient leurs contes|🍎
1814|Napoléon est exilé sur l’île d’Elbe|🏝️
1814|Ouverture du premier Parlement de Norvège|🏛️
1817|Invention de la draisienne, ancêtre du vélo|🚲
1818|Mary Shelley publie Frankenstein|🧟
1818|Naissance de Karl Marx|📕
1821|Mort de Napoléon à Sainte-Hélène|🏝️
1822|Le Brésil devient indépendant|🦜
1824|Beethoven présente sa 9e symphonie|🎶
1829|Louis Braille publie son alphabet pour les aveugles|👆
1830|Delacroix peint La Liberté guidant le peuple|🎨
1831|Victor Hugo publie Notre-Dame de Paris|🔔
1831|Charles Darwin embarque sur le Beagle|⛵
1836|Bataille de Fort Alamo|🏰
1837|Hans Christian Andersen publie La Petite Sirène|🧜‍♀️
1839|Daguerre présente son procédé photographique|📸
1840|Le premier timbre-poste, le Penny Black|✉️
1844|Morse envoie son premier télégramme public|📡
1844|Dumas publie Les Trois Mousquetaires|🤺
1845|Début de la grande famine en Irlande|🥔
1846|Découverte de la planète Neptune|🔵
1848|Début de la ruée vers l’or en Californie|⛏️
1848|Marx et Engels publient le Manifeste communiste|📕
1851|Première Exposition universelle, à Londres|🏛️
1851|Herman Melville publie Moby Dick|🐋
1852|Napoléon III devient empereur|👑
1853|Des navires américains forcent l’ouverture du Japon|🚢
1856|Premier os de Néandertal identifié en Allemagne|🦴
1859|L’horloge de Big Ben commence à sonner|🕰️
1861|Début de la guerre de Sécession|⚔️
1861|L’Italie devient un royaume uni|🍝
1863|Premier métro du monde, à Londres|🚇
1864|Première Convention de Genève|🕊️
1864|Jules Verne publie Voyage au centre de la Terre|🌋
1865|Abraham Lincoln est assassiné|🎩
1865|Lewis Carroll publie Alice au pays des merveilles|🐇
1866|Alfred Nobel met au point la dynamite|🧨
1867|Le Canada devient un pays|🍁
1867|La Russie vend l’Alaska aux États-Unis|❄️
1869|Mendeleïev publie son tableau des éléments|🧪
1871|L’Allemagne est unifiée|🦅
1871|La Commune de Paris|🚩
1872|Claude Monet peint Impression, soleil levant|🌅
1873|Jules Verne publie Le Tour du monde en 80 jours|🌍
1875|Première de l’opéra Carmen de Bizet|🌹
1876|Mark Twain publie Tom Sawyer|🛶
1877|Thomas Edison invente le phonographe|🎙️
1877|Premier tournoi de Wimbledon|🎾
1877|Création du Lac des cygnes de Tchaïkovski|🦢
1881|Johanna Spyri termine l’histoire de Heidi|🐐
1882|Début de la construction de la Sagrada Família|⛪
1883|Éruption du volcan Krakatoa|🌋
1883|Premier trajet de l’Orient-Express|🚂
1883|Carlo Collodi publie Pinocchio en livre|🤥
1884|Le méridien de Greenwich devient la référence mondiale|🌐
1886|Invention du Coca-Cola|🥤
1887|Première apparition de Sherlock Holmes|🕵️
1889|Ouverture du Moulin Rouge à Paris|💃
1889|Fondation de Nintendo, fabricant de cartes|🃏
1891|Invention du basket-ball|🏀
1893|Edvard Munch peint Le Cri|😱
1894|Début de l’affaire Dreyfus|⚖️
1895|Röntgen découvre les rayons X|🩻
1897|Bram Stoker publie Dracula|🧛
1897|Fondation du club de foot de la Juventus|⚽
1900|Ouverture du métro de Paris|🚇
1900|Freud publie L’Interprétation des rêves|💤
1901|Mort de la reine Victoria|👑
1901|Marconi envoie un signal radio à travers l’Atlantique|📻
1902|Georges Méliès tourne Le Voyage dans la Lune|🌙
1902|L’éruption de la montagne Pelée détruit Saint-Pierre|🌋
1904|Fondation de la FIFA|⚽
1905|La France sépare les Églises et l’État|⚖️
1906|Grand séisme de San Francisco|🏚️
1906|Ouverture du tunnel ferroviaire du Simplon|🚇
1907|Picasso peint Les Demoiselles d’Avignon|🎨
1909|Louis Blériot traverse la Manche en avion|🛩️
1910|Passage remarqué de la comète de Halley|☄️
1912|La Chine devient une république|🏮
1912|Ouverture du chemin de fer de la Jungfrau|🚞
1913|Première du Sacre du printemps de Stravinsky|💃
1914|Ouverture du canal de Panama|🚢
1914|Charlie Chaplin crée le personnage de Charlot|🎩
1916|Bataille de Verdun|🪖
1916|Naissance du mouvement Dada à Zurich|🎭
1917|Révolution russe|🚩
1918|Armistice de la Première Guerre mondiale|🕊️
1918|La grippe espagnole se répand dans le monde|😷
1919|Signature du traité de Versailles|📜
1920|Agatha Christie publie son premier Hercule Poirot|🔍
1921|Einstein reçoit le prix Nobel de physique (année du prix)|🏅
1922|Mussolini prend le pouvoir en Italie|⚫
1923|Premières 24 Heures du Mans|🏎️
1923|Fondation de la compagnie Disney|🏰
1926|A. A. Milne publie Winnie l’ourson|🐻
1927|Le Chanteur de jazz, premier grand film parlant|🎤
1928|Première apparition de Mickey dans Steamboat Willie|🐭
1930|Découverte de Pluton|🪐
1930|Marche du sel de Gandhi|🧂
1932|Amelia Earhart traverse l’Atlantique en solitaire|🛩️
1932|Fondation de l’entreprise Lego|🧱
1933|Hitler arrive au pouvoir en Allemagne|⚫
1933|Sortie du premier film King Kong|🦍
1934|Première apparition de Donald Duck|🦆
1935|Commercialisation du jeu Monopoly|🎩
1936|Début de la guerre d’Espagne|⚔️
1936|En France, les premiers congés payés|🏖️
1937|Ouverture du pont du Golden Gate|🌉
1937|Picasso peint Guernica|🎨
1937|Tolkien publie Le Hobbit|💍
1937|Incendie du dirigeable Hindenburg|🔥
1938|Première aventure de Superman|🦸
1938|Apparition de Spirou en Belgique|🛎️
1939|Première aventure de Batman|🦇
1939|Sortie du Magicien d’Oz au cinéma|🌪️
1940|De Gaulle lance l’appel du 18 juin|📻
1940|Découverte de la grotte de Lascaux|🔦
1941|Attaque de Pearl Harbor|✈️
1942|Sortie du film Bambi|🦌
1944|Débarquement de Normandie|🪖
1944|Libération de Paris|🔔
1944|Les Françaises obtiennent le droit de vote|🗳️
1945|Création de l’ONU|🌐
1945|Bombardement atomique d’Hiroshima|☢️
1946|Premier Festival de Cannes|🎬
1946|Première aventure de Lucky Luke|🤠
1947|Chuck Yeager franchit le mur du son|✈️
1949|Création de la République populaire de Chine|🏮
1949|George Orwell publie 1984|👁️
1949|Création de l’OTAN|🤝
1950|Premier championnat du monde de Formule 1|🏎️
1950|Première BD des Peanuts avec Charlie Brown|🐶
1952|Élisabeth II devient reine|👑
1954|Fondation du CERN près de Genève|⚛️
1954|Tolkien publie La Communauté de l’anneau|💍
1955|Ouverture du premier Disneyland, en Californie|🏰
1956|Elvis Presley devient une star avec Heartbreak Hotel|🎸
1957|Signature du traité de Rome, début de l’Europe unie|⭐
1957|Franquin crée Gaston Lagaffe|🧶
1958|Création des Schtroumpfs par Peyo|🍄
1958|Le Brésil de Pelé gagne la Coupe du monde|⚽
1959|Première aventure d’Astérix|⚔️
1959|Fidel Castro prend le pouvoir à Cuba|🌴
1960|Le Trieste plonge au fond de la fosse des Mariannes|🌊
1961|Fondation du WWF|🐼
1962|Crise des missiles de Cuba|🚀
1962|Premier film de James Bond|🕴️
1962|L’Algérie devient indépendante|🕊️
1962|Première apparition de Spider-Man|🕷️
1963|John Kennedy est assassiné à Dallas|🕯️
1963|Valentina Terechkova, première femme dans l’espace|👩‍🚀
1965|Première sortie d’un homme dans l’espace|👨‍🚀
1965|Ouverture du tunnel du Mont-Blanc|🚗
1966|L’Angleterre gagne la Coupe du monde de football|🏆
1966|Première diffusion de Star Trek|🖖
1967|Premier Montreux Jazz Festival|🎷
1968|Martin Luther King est assassiné|🕯️
1969|Le festival de Woodstock|🎸
1969|Premier vol du Concorde|✈️
1969|Premier message envoyé sur Arpanet, ancêtre d’Internet|💻
1970|Séparation des Beatles|🎵
1970|« Houston, nous avons eu un problème » : Apollo 13|🚀
1971|Premier e-mail envoyé entre deux ordinateurs|📧
1974|ABBA gagne l’Eurovision avec Waterloo|🎤
1974|Invention du Rubik’s Cube|🧊
1974|Découverte de Lucy, notre lointaine cousine|🦴
1974|Découverte de l’armée de terre cuite en Chine|🗿
1975|Sortie des Dents de la mer|🦈
1976|Premier vol commercial du Concorde|✈️
1976|Nadia Comaneci obtient un 10 parfait|🤸
1977|Mort d’Elvis Presley|🕺
1977|Lancement des sondes Voyager|🛰️
1977|Ouverture du Centre Pompidou à Paris|🎨
1978|Sortie du jeu Space Invaders|👾
1979|Margaret Thatcher devient Première ministre|🎩
1979|Sony lance le Walkman|🎧
1979|Mère Teresa reçoit le prix Nobel de la paix|🕊️
1980|L’OMS déclare la variole éradiquée|💉
1980|Ouverture du tunnel routier du Gothard|🚗
1981|Première ligne de TGV entre Paris et Lyon|🚄
1981|IBM lance son premier PC|💻
1981|Apparition de Mario dans Donkey Kong|🦍
1982|Michael Jackson sort l’album Thriller|🧟
1982|Le disque compact est mis en vente|💿
1983|La marque Swatch présente ses premières montres|⌚
1984|Apple présente le Macintosh|🖥️
1984|Création de Tetris|🧱
1985|Concert géant Live Aid|🎤
1985|Sortie de Retour vers le futur|🚗
1986|Explosion de la navette Challenger|🚀
1986|Maradona marque « la main de Dieu »|✋
1987|Première diffusion des Simpson, en courts sketchs|🍩
1988|Céline Dion gagne l’Eurovision pour la Suisse|🎤
1988|Sortie de Mon voisin Totoro|🌳
1989|Sortie de la Game Boy|🎮
1989|Inauguration de la pyramide du Louvre|🔺
1990|Réunification de l’Allemagne|🤝
1991|Fin de l’Union soviétique|🚩
1991|Découverte d’Ötzi, l’homme des glaces|🧊
1992|Ouverture d’Euro Disney près de Paris|🏰
1992|Envoi du premier SMS|💬
1992|Jeux olympiques de Barcelone|🏅
1993|Sortie de Jurassic Park|🦖
1994|Mandela devient président de l’Afrique du Sud|✊
1994|Sortie de la PlayStation au Japon|🎮
1994|Sortie du Roi Lion|🦁
1995|Sortie de Toy Story|🤠
1995|Fondation d’eBay|🛒
1997|Mort de la princesse Diana|🌹
1997|Un ordinateur bat le champion d’échecs Kasparov|♟️
1997|Sortie du film Titanic|🚢
1997|Hong Kong est rendue à la Chine|🏙️
1998|Lancement de la Station spatiale internationale|🛰️
1999|Premier tour du monde en ballon sans escale (Piccard et Jones)|🎈
1999|Une éclipse totale de Soleil traverse l’Europe|🌑
1999|Sortie de Matrix|🕶️
2000|Sortie du jeu Les Sims|🏠
2001|Sortie du premier film Harry Potter|⚡
2001|Apple présente l’iPod|🎵
2002|Le Brésil gagne sa 5e Coupe du monde|⚽
2003|Roger Federer gagne son premier Wimbledon|🎾
2003|Dernier vol du Concorde|🛬
2003|Première carte complète du génome humain|🧬
2003|Sortie du Monde de Nemo|🐠
2004|Jeux olympiques d’été d’Athènes|🏛️
2005|Premier vol de l’Airbus A380|✈️
2006|Pluton n’est plus une planète|🪐
2006|Création de Twitter|🐦
2006|Coup de tête de Zidane en finale|⚽
2006|Sortie de la console Wii|🎮
2008|Barack Obama est élu président|🗳️
2008|Jeux olympiques d’été de Pékin|🏮
2009|Mort de Michael Jackson|🕺
2009|Sortie du premier film Avatar|💙
2009|Sortie du jeu Angry Birds|🐦
2010|Le volcan Eyjafjallajökull bloque les avions|🌋
2010|Inauguration du Burj Khalifa|🏙️
2010|Lancement d’Instagram|📷
2010|L’Espagne gagne sa première Coupe du monde|🏆
2010|33 mineurs sont sauvés au Chili|⛏️
2011|Sortie officielle de Minecraft|⛏️
2011|Accident nucléaire de Fukushima|☢️
2011|Mariage du prince William et de Kate|💍
2012|Jeux olympiques d’été de Londres|🏅
2012|Découverte du boson de Higgs au CERN|⚛️
2012|Gangnam Style dépasse le milliard de vues|🕺
2013|Sortie de La Reine des neiges|❄️
2013|Élection du pape François|⛪
2014|L’Allemagne bat le Brésil 7 à 1|⚽
2014|Wawrinka gagne l’Open d’Australie|🎾
2015|La sonde New Horizons survole Pluton|🛰️
2016|Lancement du jeu Pokémon GO|📱
2016|Les Britanniques votent pour le Brexit|🗳️
2016|Jeux olympiques de Rio|🏅
2017|Sortie de la Nintendo Switch|🎮
2018|Une Tesla est envoyée dans l’espace|🚗
2019|Première image d’un trou noir|⚫
2020|Le Royaume-Uni quitte l’Union européenne|🎩
2021|Jeux olympiques de Tokyo, avec un an de retard|🏅
2021|Un petit hélicoptère vole sur Mars|🚁
2021|Un cargo bloque le canal de Suez|🚢
2022|Mort de la reine Élisabeth II|👑
2022|Lancement de ChatGPT|🤖
2023|Charles III est couronné roi|👑
2023|L’Inde se pose près du pôle Sud de la Lune|🌙
2024|Réouverture de Notre-Dame de Paris|⛪
2024|Jeux olympiques de Paris|🏅
-490|Bataille de Marathon|🏃
-331|Fondation d’Alexandrie en Égypte|🏺
80|Inauguration du Colisée de Rome|🏟️
732|Bataille de Poitiers (Charles Martel)|⚔️
987|Hugues Capet devient roi des Francs|👑
1206|Gengis Khan fonde l’Empire mongol|🏇
1337|Début de la guerre de Cent Ans|🏹
1498|Vasco de Gama atteint l’Inde par la mer|⛵
1534|Jacques Cartier explore le golfe du Saint-Laurent|🍁
1582|Adoption du calendrier grégorien|📅
1703|Pierre le Grand fonde Saint-Pétersbourg|🏛️
1755|Tremblement de terre de Lisbonne|🌊
1778|Mort de Voltaire et de Rousseau|✒️
1796|Jenner teste le premier vaccin (variole)|💉
1799|Découverte de la pierre de Rosette|🪨
1822|Champollion déchiffre les hiéroglyphes|📜
1830|Indépendance de la Belgique|🍟
1837|Victoria devient reine du Royaume-Uni|👸
1872|Premier parc national du monde, Yellowstone|🦬
1886|Inauguration de la statue de la Liberté|🗽
1903|Premier Tour de France cycliste|🚴
1911|Vol de la Joconde|🖼️
1924|Premiers Jeux olympiques d’hiver à Chamonix|⛷️
1929|Tintin apparaît pour la première fois|📰
1931|Inauguration de l’Empire State Building|🏙️
1943|Publication du Petit Prince|🌹
1947|Indépendance de l’Inde|🪷
1948|Déclaration universelle des droits de l’homme|🕊️
1953|Première ascension de l’Everest|🏔️
1960|Indépendance du Sénégal|🌍
1961|Construction du mur de Berlin|🧱
1981|La France abolit la peine de mort|⚖️
1985|On retrouve l’épave du Titanic|🚢
1990|Libération de Nelson Mandela|✊
1996|Naissance de Dolly, la brebis clonée|🐑
1998|Création de Google|🔎
2004|Création de Facebook|👍
2009|Usain Bolt court le 100 m en 9,58 s|🏃
2015|Accord de Paris sur le climat|🌱
2019|Incendie de Notre-Dame de Paris|🔥
-1200|Guerre de Troie (selon la tradition)|🐎
-480|Bataille des Thermopyles|🛡️
-447|Début de la construction du Parthénon à Athènes|🏛️
-58|Jules César commence la guerre des Gaules|⚔️
-52|Vercingétorix se rend à Alésia|🏳️
122|Début de la construction du mur d’Hadrien|🧱
1096|Départ de la première croisade|✝️
1215|Signature de la Grande Charte (Magna Carta) en Angleterre|📜
1386|Bataille de Sempach|⚔️
1453|Chute de Constantinople|🏰
1476|Batailles de Grandson et de Morat contre Charles le Téméraire|🛡️
1508|Michel-Ange commence le plafond de la chapelle Sixtine|🎨
1515|Bataille de Marignan|⚔️
1543|Copernic place le Soleil au centre du système|☀️
1564|Naissance de Shakespeare|🎭
1608|Fondation de la ville de Québec|🍁
1620|Le Mayflower arrive en Amérique|⛵
1643|Louis XIV devient roi (à 4 ans)|👑
1648|Traités de Westphalie : fin de la guerre de Trente Ans|📜
1666|Grand incendie de Londres|🔥
1752|Benjamin Franklin et son cerf-volant dans l’orage|🪁
1770|James Cook atteint l’Australie|🧭
1786|Première ascension du mont Blanc|🏔️
1792|La France devient une république|🇫🇷
1798|Napoléon part en Égypte|🐪
1816|L’année sans été (après l’éruption du Tambora)|🌋
1825|Premier train de voyageurs en Angleterre|🚂
1826|Plus ancienne photographie conservée (Niépce)|📷
1869|Ouverture du canal de Suez|🚢
1870|Début de la guerre franco-prussienne|⚔️
1874|Première exposition des impressionnistes à Paris|🖼️
1875|Mise au point du chocolat au lait à Vevey|🍫
1882|Ouverture du tunnel ferroviaire du Gothard|🚇
1888|Van Gogh peint ses Tournesols|🌻
1893|Les femmes votent en Nouvelle-Zélande, une première nationale|🗳️
1898|Marie et Pierre Curie découvrent le radium|☢️
1901|Premiers prix Nobel (dont Henri Dunant)|🏅
1908|Sortie de la Ford T|🚗
1911|Roald Amundsen atteint le pôle Sud|🧊
1920|La Société des Nations s’installe à Genève|🕊️
1927|Lindbergh traverse l’Atlantique en avion sans escale|✈️
1929|Krach boursier de Wall Street|📉
1936|Jeux olympiques de Berlin, Jesse Owens triomphe|🏃
1937|Sortie de Blanche-Neige, premier long métrage de Disney|🍎
1948|Création de l’OMS, installée à Genève|🏥
1950|Coupe du monde : l’Uruguay bat le Brésil au Maracanã|⚽
1955|Rosa Parks refuse de céder sa place dans le bus|🚌
1956|Premier Concours Eurovision, à Lugano|🎤
1959|Sortie de la première poupée Barbie|👱‍♀️
1963|Discours « I have a dream » de Martin Luther King|✊
1964|Les Beatles débarquent aux États-Unis|🎸
1967|Première greffe du cœur|❤️
1968|Mai 68 en France|✊
1971|Les Suissesses obtiennent le droit de vote fédéral|🗳️
1975|Création de Microsoft|💻
1976|Fondation d’Apple|🍎
1977|Sortie du premier Star Wars|⭐
1978|Naissance du premier bébé éprouvette|👶
1980|Sortie de Pac-Man|👾
1981|Premier vol de la navette spatiale|🚀
1986|Accident nucléaire de Tchernobyl|☢️
1996|Sortie des premiers jeux Pokémon au Japon|⚡
1998|Création de Google|🔍
2004|Création de Facebook|👍
2008|Mise en route du grand collisionneur du CERN (LHC)|⚛️
2012|Le robot Curiosity se pose sur Mars|🤖
2014|Une sonde se pose sur une comète (Philae)|☄️
2018|La France gagne sa 2e Coupe du monde de football|⚽
2019|Incendie de Notre-Dame de Paris|🔥
2021|Le télescope James Webb est lancé|🔭
2022|L’Argentine de Messi gagne la Coupe du monde|⚽`;
