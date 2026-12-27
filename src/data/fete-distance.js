/**
 * Partie à distance : ce qui change dans le choix des jeux.
 * L'image arrive chez les autres environ un dixième de seconde après l'écran de l'organisateur, et leur tap met le même temps à revenir.
 */

/** Tout se joue à quelques dixièmes de seconde sur un signal du grand écran : injuste à distance (les jeux de vitesse sur téléphone, eux, restent justes). */
export const TROP_JUSTE = ['reflex', 'simon', 'soleil', 'saute', 'chaises', 'gauge', 'rhythm', 'nerves', 'chrono', 'duel', 'tour', 'tarte', 'peche', 'dernier-debout', 'ligne-rouge', 'degaine'];
/** Il faut se voir ou s'entendre : seulement si tout le monde est en appel. */
export const EN_APPEL = ['mime-express', 'mots-interdits', 'qui-suis-je', 'menteur-express', 'loup-garou', 'bombe-patate'];
/** Positions calculées en pixels : les écrans distants prennent exactement la même taille que celui de l'organisateur. */
export const TAILLE_FIXE = ['dernier-debout', 'ligne-rouge'];
