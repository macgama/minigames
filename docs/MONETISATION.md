# Monétisation sans publicité

Modèle décidé par Gaël le 27.12.2026 : **pas de pub, un seul achat**. Il remplace Premium par abonnement et le Pass Soirée, qui n'est plus vendu (un Pass déjà payé reste valable jusqu'à sa fin).

## Le jeu complet (CHF 9.99, une fois, à vie)

- Mode Fête sans limite : autant de parties que l'on veut, tous les jeux au choix
- Classement mondial : le meilleur score compte toujours
- Tous les jeux téléchargés pour jouer hors ligne, les nouveaux aussi
- Archives du Code du Jour

## Sans le jeu (gratuit)

- Tous les jeux de l'accueil, en ligne
- Rejoindre une partie du Mode Fête : les invités ne paient jamais
- Créer une partie courte du Mode Fête (10 jeux au hasard) toutes les 24 heures ; le serveur la compte
- Classement mondial : un score par jeu, celui que le joueur choisit

Tant que la boutique est fermée (pas de clé Stripe, ou clé de test et visiteur non testeur), tout est offert à tous.

## Dans le code

- `src/core/premium.js` : offre, droits du compte, partie gratuite, paiement Stripe Checkout (carte, TWINT, Apple Pay, Google Pay).
- `src/pages.js` : page `#/premium`. Les nombres de jeux y sont calculés (`partyCount()`, `CATALOGUE`, `SOLO`), ne pas les écrire à la main.
- Le serveur (paiement, droits, partie gratuite) est dans le dépôt mmosports, sous `/minigames/shop/`.
