/**
 * Couleurs des jeux où il faut reconnaître une couleur. À utiliser partout plutôt que des codes au cas par cas.
 * Le jaune est vif et très clair, le vert est franc et foncé : même sur une télé mal réglée, sous une lampe
 * chaude ou pour un daltonien, leur différence de luminosité suffit à les séparer. Ne pas revenir à un vert
 * menthe ou clair à côté du jaune, ni à un jaune moutarde à côté du vert.
 */
export const ROUGE = '#e8112d', BLEU = '#2f86ff', VERT = '#008a3e', JAUNE = '#ffe600', ORANGE = '#ff8a00', VIOLET = '#a04dff', BLANC = '#ffffff';
/** Texte posé sur le jaune (le blanc y est illisible). */
export const SUR_JAUNE = '#1a1700';

/**
 * Jeu « Couleur piège » (jeu solo et épreuve du Mode Fête) : [nom, couleur, couleur du texte posé dessus].
 * Pas de violet (trop proche du bleu) ni d'orange (trop proche du jaune et du rouge) : rose clair et blanc à la place.
 */
export const INKS = [
  ['ROUGE', ROUGE, '#fff'],
  ['BLEU', BLEU, '#fff'],
  ['VERT', VERT, '#fff'],
  ['JAUNE', JAUNE, SUR_JAUNE],
  ['ROSE', '#ff9ee6', '#2a0d22'],
  ['BLANC', BLANC, '#14172e'],
];
