/**
 * Mode Fête : quand il faut regarder son téléphone, le grand écran le dit.
 * Chaque état envoyé aux manettes (padState) choisit la consigne, affichée tout en haut de la scène par mode-fete.js.
 * Nouvelle épreuve : rien à faire pour les questions et les jeux du catalogue ; un nouveau mini-jeu s'ajoute à MINI ;
 * un secret montré par pause(), ask() ou askNumber() passe son texte dans cue. Ne jamais trahir un rôle : la consigne parle à tout le monde.
 * Consigne : un texte (à regarder vraiment), [texte, false] (réponse à donner, plus discret), ou null (tout est sur le grand écran).
 */
export const REGARDE = 'Regarde ton téléphone !';
export const REPONDS = 'Réponds sur ton téléphone';

/** Mini-jeux qui se jouent en regardant le téléphone. Absents : ceux où tout se voit ou s'entend sur le grand écran (bouteille, bougies, dégaine, fantôme, ordres, tarte, guidon). « pincer » change à chaque étape. */
const MINI = {
  oeuf: 'Surveille ton œuf sur ton téléphone, les consignes sont ici',
  statue: 'Remplis la barre sur ton téléphone, écoute la musique ici',
  bebe: 'Regarde ton téléphone : il te dit si tu berces bien',
  maracas: 'Regarde ton téléphone : le rythme défile dessus !',
  dessin: 'Dessine sur ton téléphone !',
  taupe: REGARDE, fleches: REGARDE, bille: REGARDE, crepe: REGARDE, verre: REGARDE, tournevis: REGARDE, grattage: REGARDE, doigts: REGARDE, escargot: REGARDE,
};

export function cueOf(m) {
  if (m.phase === 'jeu') return 'Regarde ton téléphone : tout se joue dessus !';
  if (m.phase === 'mini') return MINI[m.game] || null;
  if (m.phase === 'choose' || m.phase === 'number') return [REPONDS, false];
  if (m.phase === 'ready' && m.mic) return 'Regarde ton téléphone : il peut demander l’accès au micro';
  if (m.phase === 'ready' && m.motion) return 'Regarde ton téléphone : il peut demander l’accès aux mouvements';
  return null;
}
