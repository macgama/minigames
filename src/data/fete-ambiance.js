/** Contenus et réglages de l'ambiance du Mode Fête (« en famille » ou « entre amis »). */

/** Familles d'épreuves du salon, pour les choisir d'un coup. Chaque épreuve du grand écran est dans une seule famille. */
export const FAMILIES = [
  ['🧠 Quiz et culture', ['quiz', 'fake', 'calc', 'capital', 'film', 'compare', 'price', 'measure', 'year']],
  ['🏃 Action', ['soleil', 'saute', 'corde', 'tour', 'chaises', 'bouteille', 'oeuf', 'taupe', 'duel', 'tarte', 'fleches', 'peche']],
  ['⚡ Vitesse et réflexes', ['race', 'reflex', 'stroop', 'count', 'gauge', 'simon', 'rhythm', 'chrono', 'blind']],
  ['👀 Œil, oreille et mémoire', ['memo', 'missing', 'zoom', 'odd', 'guess', 'airs', 'bruit', 'gobelet', 'foule', 'deforme']],
  ['😈 Bluff et chance', ['poll', 'who', 'unique', 'mine', 'higher', 'bomb', 'nerves', 'balloon', 'sol', 'chifoumi']],
];

/** Épreuves de culture trop difficiles pour les plus jeunes : écartées du hasard et du vote en famille (toujours sélectionnables à la main). */
export const NOT_FAMILY = ['year', 'price', 'capital'];
/** Épreuves de bluff et de fous rires : elles sortent deux fois plus souvent entre amis. */
export const FRIENDS_BOOST = ['who', 'poll', 'bomb', 'nerves', 'mine', 'unique'];
/** Épreuves à questions : pas plus de deux dans un même vote. */
export const QUIZ_LIKE = ['quiz', 'fake', 'calc', 'capital', 'film', 'compare', 'price', 'measure', 'year'];

// « Qui est le plus susceptible… » entre amis
export const WHO_FRIENDS = [
  'd’envoyer un message à son ex à 2 h du matin', 'de tomber amoureux en vacances', 'de mentir sur son âge', 'de se faire recaler à l’entrée d’une boîte', 'de finir la soirée sur la table à danser',
  'de liker une vieille photo par accident', 'd’oublier le prénom de son rendez-vous', 'de faire semblant d’être malade pour ne pas aller travailler', 'de dépenser tout son salaire en un week-end', 'd’annuler une soirée à la dernière minute',
  'de perdre son téléphone ce soir', 'de se marier à Las Vegas', 'de se faire tatouer sur un coup de tête', 'de ghoster quelqu’un', 'de regarder le téléphone des autres par-dessus leur épaule',
  'de se disputer avec un inconnu sur Internet', 'de commander à manger alors que le frigo est plein', 'de rire à une blague sans l’avoir comprise', 'de draguer le serveur ou la serveuse', 'd’arriver les mains vides à une soirée',
  'de garder un secret moins de cinq minutes', 'de stalker une personne avant un premier rendez-vous', 'de pleurer à cause d’une chanson ce soir', 'de disparaître quand il faut faire la vaisselle', 'de participer à une émission de téléréalité',
  'de se réveiller avec un hamster acheté la veille', 'de démissionner par message vocal', 'de chanter faux au karaoké sans aucune honte', 'de croire à une fausse nouvelle', 'de proposer un dernier jeu à 4 h du matin',
];

// Sondages « votez comme la majorité » entre amis : [question, réponses]
export const POLLS_FRIENDS = [
  ['Premier rendez-vous ?', ['🍝 Restaurant', '🎳 Bowling', '🚶 Balade', '🍿 Cinéma']], ['Ton ex t’écrit…', ['💬 Je réponds', '👻 J’ignore', '📸 Je montre aux amis', '🚫 Je bloque']],
  ['Le pire en soirée ?', ['🎵 Mauvaise musique', '🍕 Plus rien à manger', '🥱 Partir trop tôt', '📱 Tous sur leur téléphone']], ['Après la soirée ?', ['🍔 Burger', '🛏️ Au lit', '🪩 Une autre fête', '🎲 Un dernier jeu']],
  ['Le mensonge le plus courant ?', ['🚗 J’arrive dans 5 minutes', '📖 J’ai lu les conditions', '😊 Ça va', '📵 Je n’ai pas vu ton message']], ['Ton rôle dans le groupe ?', ['🗓️ Organise tout', '🤡 Fait rire', '😴 Dort le premier', '🔥 Lance les idées folles']],
  ['Le plus gênant ?', ['👋 Saluer un inconnu', '🎤 Micro resté ouvert', '💌 Message au mauvais groupe', '🤝 Oublier un prénom']], ['Voyage entre amis ?', ['🏕️ Camping', '🏨 Hôtel', '🚐 Van', '🏝️ Tout compris']],
  ['Tu lis un message et…', ['⚡ Je réponds tout de suite', '⏰ Dans une heure', '📅 Demain', '👀 Jamais']], ['Budget cadeau d’anniversaire ?', ['💶 Je partage avec d’autres', '🎁 Je fais des folies', '🧶 Fait maison', '🙈 J’ai oublié']],
  ['Un ami chante faux…', ['🤫 Je ne dis rien', '😂 Je me moque', '🎤 Je chante avec', '🔇 Je coupe la musique']], ['On te confie un secret…', ['🤐 Je le garde', '🗣️ Je le dis à une personne', '📢 Tout le monde sait', '🧠 Je l’oublie']],
];
