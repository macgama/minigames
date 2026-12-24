/**
 * Couleurs du jeu « Couleur piège » (jeu solo et épreuve du Mode Fête) : [nom, couleur, couleur du texte posé dessus].
 * Choisies pour rester faciles à distinguer sur une télé, sur un téléphone et pour les daltoniens
 * (écart CIEDE2000 d'au moins 30 entre deux couleurs). L'ancien violet se confondait avec le bleu,
 * et l'orange avec le jaune et le rouge : ils sont remplacés par du rose clair et du blanc.
 */
export const INKS = [
  ['ROUGE', '#d90016', '#fff'],
  ['BLEU', '#2a7bff', '#fff'],
  ['VERT', '#1fc24d', '#0b1a10'],
  ['JAUNE', '#ffe600', '#1a1700'],
  ['ROSE', '#ff8ee0', '#2a0d22'],
  ['BLANC', '#ffffff', '#14172e'],
];
