# Exemples filmés dans les règles du Mode Fête

Pendant l’écran des règles, chaque jeu montre un court film d’une vraie partie : le grand écran à gauche, le téléphone de Léa à droite, avec son doigt ou le mouvement du téléphone.

- Films : `src/exemples/<langue>/<jeu>.mp4` (5 à 10 s, muets, en boucle, 50 à 200 Ko). Sans film dans la langue du joueur, c’est le film français.
- Affichage : `src/games/fete-exemples.js`. Si le film ne se charge pas, les règles dessinées reprennent toute la place.
- Les films ne sont pas mis en cache pour le jeu hors ligne : ils pèseraient trop lourd.

## Filmer un jeu (nouveau jeu, règles ou affichage changés)

```
npx vite --port 5173 &
TRY=1 KEEP=/tmp/films node scripts/film/film.mjs mon-jeu        # essai : film et planche d’images dans /tmp/films
node scripts/film/film.mjs mon-jeu                              # range le film dans src/exemples/fr
node scripts/film/film.mjs manque                               # tous les jeux sans film
JOBS=3 node scripts/film/film.mjs all en                        # tous, en anglais
```

Un jeu nouveau ou changé se filme dans les cinq langues (fr, en, de, it, es) : relance la commande avec chaque langue.

Regarde toujours la planche `KEEP/<jeu>.jpg` : le film doit montrer le bon geste et son résultat.

- `coupes.mjs` : le moment à garder, et les variables du jeu montrées au robot.
- `tablee.mjs` : Tom, Mamie et Max ; quand Léa doit taper dans les épreuves.
- `lea.mjs` : le doigt de Léa et ses réponses.
- `jeux.mjs` : comment bien jouer à chacun des 65 jeux joués sur le téléphone.
- `../robot-telephone.mjs` : les capteurs (pencher, secouer, souffler), partagés avec `test-capteurs-fete.mjs`.

Ne modifie rien dans `src/` pendant un tournage : la page se recharge et le film est raté.
