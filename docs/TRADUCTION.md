# Langues (i18n)

Minigames existe en français, en anglais (britannique), en allemand, en italien et en espagnol, sur le même site et la même adresse.

## Choix de la langue

- Paramètre `?lang=fr`, `en`, `de`, `it` ou `es` dans l'adresse (mémorisé).
- Sinon le choix précédent (`localStorage` `manigames:lang`, liste des langues dans la barre du haut).
- Sinon la première langue du navigateur que le jeu connaît, et l'anglais s'il n'y en a aucune.

## Fonctionnement

Le code des jeux reste écrit en français. `src/core/i18n.js` traduit au moment de l'affichage :

- textes du DOM (observés avec un `MutationObserver`) et attributs `placeholder`, `aria-label`, `title`, `alt` ;
- texte dessiné sur canvas (`fillText`, `strokeText`, `measureText`) ;
- `alert`, `confirm`, `prompt`, partage (`navigator.share`) et presse-papiers.

Un dictionnaire par langue, `src/i18n/<langue>.js` : `{ 'texte français': 'English text' }`. Seul celui de la langue active est chargé.

- Gabarits : `'Arrête à {0} s': 'Stop at {0} s'`. Les parties variables sont elles-mêmes traduites.
- Pluriels en allemand, en italien et en espagnol : `'{0} {0:Runde|Runden}'` choisit selon le nombre `{0}`.
- `{0}th` dans l'anglais donne le bon ordinal (1st, 2nd, 3rd…).
- Un `{n}` collé à une lettre (`'{0} point{1}'`) est traité comme une marque de pluriel : `s` sauf pour 1.
- En anglais, les nombres à la française sont convertis (`1,5` → `1.5`, `12 619` → `12,619`).
- Un élément avec `translate="no"` n'est pas traduit (noms de joueurs, bouton de langue…).
- Pour du texte calculé en dehors du DOM, `t('texte')` traduit, `L({ fr, en })` choisit une valeur.

Ce qui n'est pas une simple traduction est écrit à part :

- jeux de mots : dictionnaire anglais `public/data/words-en.txt` et `tirages-en.json` (`npm run words`),
  thèmes anglais de Mots Mêlés et Mot Caché (clavier QWERTY), cartes anglaises de Mots Interdits (`src/data/en/`) ;
- en allemand, en italien et en espagnol, tout est dans `src/data/<langue>/` : questions de quiz et faits du pays (à la place de
  `src/data/francophonie.js`, même nombre et même ordre), expressions des rébus, cartes de Mots Interdits,
  thèmes de Mots Mêlés et Mot Caché. Les jeux les lisent avec `local()` et `adapt()` ;
- dictionnaires de mots `words-de.txt`, `words-it.txt`, `words-es.txt` et leurs tirages (voir `scripts/build-words.mjs`) ;
- le compte ManiGames (`compte.js` partagé) reçoit la langue par `data-lang`.

## Ajouter ou modifier un texte

1. Écrire le texte en français dans le jeu, comme d'habitude.
2. `npm run i18n` liste les textes sans traduction, groupés par fichier.
   Il essaie aussi toutes les phrases assemblées à partir de morceaux (`${n} coup${n > 1 ? 's' : ''} · sans faute`)
   et montre celles où il reste du français. Tous les compteurs doivent être à 0, dans chaque langue.
3. Ajouter la traduction dans `src/i18n/en.js`, `de.js`, `it.js` et `es.js` (ou, si le texte s'écrit pareil partout, l'ajouter à `scripts/i18n-same.json`).
4. Tester avec `?lang=en`, `?lang=de`, `?lang=it` et `?lang=es`.

Style : tutoiement partout ; guillemets „…“ en allemand et «…» en italien et en espagnol.
Espagnol : compréhensible en Espagne et en Amérique latine, « vosotros » pour un groupe, ¡! et ¿? toujours par paires.

## Ajouter une langue

`LANGS`, `LANG_NAMES`, `LOCALES`, `nth` et `LOAD` dans `src/core/i18n.js`, le dictionnaire, le dossier `src/data/<langue>/`,
la liste de mots, les claviers et alphabets (`mot-cache.js`, `mots-meles.js`), puis `AUTRES` dans `scripts/i18n-check.mjs`.

Limites connues :

- Un mot choisi par une condition au milieu d'une phrase (`` `${nom} ${ok ? 'gagne' : 'perd'}` ``) : écrire plutôt deux phrases complètes.
- Un gabarit très court comme `{0} en {1}` attrape des phrases qui ne sont pas les siennes : lui donner un texte fixe plus précis.
