# Version anglaise (i18n)

Minigames existe en français et en anglais (britannique), sur le même site et la même adresse.

## Choix de la langue

- Paramètre `?lang=en` ou `?lang=fr` dans l'adresse (mémorisé).
- Sinon le choix précédent (`localStorage` `manigames:lang`, bouton **FR / EN** de la barre du haut).
- Sinon la langue du navigateur : français si le navigateur a le français, anglais sinon.

## Fonctionnement

Le code des jeux reste écrit en français. `src/core/i18n.js` traduit au moment de l'affichage :

- textes du DOM (observés avec un `MutationObserver`) et attributs `placeholder`, `aria-label`, `title`, `alt` ;
- texte dessiné sur canvas (`fillText`, `strokeText`, `measureText`) ;
- `alert`, `confirm`, `prompt`, partage (`navigator.share`) et presse-papiers.

Le dictionnaire est `src/i18n/en.js` : `{ 'texte français': 'English text' }`. Il n'est chargé qu'en anglais.

- Gabarits : `'Arrête à {0} s': 'Stop at {0} s'`. Les parties variables sont elles-mêmes traduites.
- `{0}th` dans l'anglais donne le bon ordinal (1st, 2nd, 3rd…).
- Un `{n}` collé à une lettre (`'{0} point{1}'`) est traité comme une marque de pluriel : `s` sauf pour 1.
- Les nombres à la française sont convertis (`1,5` → `1.5`, `12 619` → `12,619`).
- Un élément avec `translate="no"` n'est pas traduit (noms de joueurs, bouton de langue…).
- Pour du texte calculé en dehors du DOM, `t('texte')` traduit, `L({ fr, en })` choisit une valeur.

Ce qui n'est pas une simple traduction est écrit à part :

- jeux de mots : dictionnaire anglais `public/data/words-en.txt` et `tirages-en.json` (`npm run words`),
  thèmes anglais de Mots Mêlés et Mot Caché (clavier QWERTY), cartes anglaises de Mots Interdits (`src/data/en/`) ;
- le compte ManiGames (`compte.js` partagé) reçoit la langue par `data-lang`.

## Ajouter ou modifier un texte

1. Écrire le texte en français dans le jeu, comme d'habitude.
2. `npm run i18n` liste les textes sans traduction, groupés par fichier.
   Il essaie aussi toutes les phrases assemblées à partir de morceaux (`${n} coup${n > 1 ? 's' : ''} · sans faute`)
   et montre celles où il reste du français. Les deux compteurs doivent être à 0.
3. Ajouter la traduction dans `src/i18n/en.js` (ou, si le texte s'écrit pareil en anglais, l'ajouter à `scripts/i18n-same.json`).
4. Tester avec `?lang=en`.

Limites connues :

- Un mot choisi par une condition au milieu d'une phrase (`` `${nom} ${ok ? 'gagne' : 'perd'}` ``) : écrire plutôt deux phrases complètes.
- Un gabarit très court comme `{0} en {1}` attrape des phrases qui ne sont pas les siennes : lui donner un texte fixe plus précis.
