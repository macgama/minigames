# Commandes et supports

Chaque jeu se joue au doigt (téléphone, tablette), à la souris et, sur ordinateur, au clavier.
Les touches s'affichent à l'écran seulement sur un appareil avec souris et clavier.

## Plusieurs joueurs sur un même ordinateur

Le module `src/core/keys.js` donne les mêmes touches à chaque joueur dans tous les jeux.
On lit la position physique de la touche (`e.code`) et on affiche la lettre gravée selon le clavier
(AZERTY France/Belgique, QWERTZ Suisse, QWERTY).

| Type de jeu | Joueur 1 | Joueur 2 | Joueur 3 | Joueur 4 |
|---|---|---|---|---|
| Une touche par joueur | S (ou Espace) | L (ou Entrée) | V | P |
| Se déplacer | ZQSD / WASD | Flèches | | |

| Jeu | Mode | Touches |
|---|---|---|
| Ligne Rouge | 2 joueurs | J1 ZQSD + Espace (turbo), J2 flèches + Entrée |
| Le Dernier Debout | 2 à 4 joueurs | S, L, V, P |
| Air Hockey | 2 joueurs | J1 (bas) ZQSD, J2 (haut) flèches. En solo : souris, ZQSD ou flèches |
| Duel de Cowboys | 2 joueurs, Piège | J1 S (Espace), J2 L (Entrée) |
| Tir à la Corde | Équipes | Bleus : moitié gauche du clavier, Rouges : moitié droite |
| Quiz Duel Live | 2 joueurs | J1 réponses 1 2 3 4, jokers S D F · J2 réponses 7 8 9 0, jokers J K L |
| Vrai ou Fake | 2 joueurs | J1 Q (fake) / D (vrai) · J2 ← / → |
| Mode Fête | joueurs « sur cet écran » | S, L, V, P pour les 4 premiers |
| Orchestre | Duo | D F / J K (PR 7) |
| Bouclier Orbital | Coopération | J1 Q D (A D), J2 ← → |
| Tape-Taupe | 2 joueurs | J1 A Z E / Q S D / W X C (QWE ASD ZXC), J2 pavé numérique ou U I O / J K L / M , ; |
| Pouce Tenace | 2 à 6 joueurs | Maintenir S, L, V, P ; « Changez ! » : relâcher puis rappuyer |
| Tape la Paire | 2 à 4 joueurs | S, L, V, P |
| Grand Prix Hippique | 2 à 4 joueurs | S, L, V, P (tape = galop, appui long = saut) |
| Jacques a Dit | 2 joueurs | J1 A Z E R (Q W E R), J2 U I O P |
| Feu d’Artifice | Solo | S D F J K L, une touche par couloir |
| Mime Express, Mots Interdits | Équipes | Espace : trouvé, → : passer, ⌫ : mot interdit |

Les jeux au tour par tour (Mémoire Éclair, Mini Golf, Tour Bancale, Radar Fantôme, Code Secret, jeux de plateau 84 à 90…) se jouent
avec la souris partagée : pas besoin de touches séparées.

Sur ordinateur et tablette à l'horizontale, les duels « face à face » (Quiz Duel, Vrai ou Fake, Duel de
Cowboys, Dernier Debout) s'affichent côte à côte, sans texte à l'envers.

## Contrôle automatique

Les 100 jeux, dans tous leurs modes, sont lancés par un robot (Playwright) sur 4 écrans :
téléphone (iPhone 13), tablette à l'horizontale, ordinateur 1366×768 et petit portable 1024×600.
On vérifie : aucune erreur JavaScript, pas de défilement horizontal, aucun bouton hors de l'écran.
