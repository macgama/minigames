# Architecture et suite technique

## Aujourd’hui : 100 % statique

- **Vite** + JavaScript sans framework : chaque jeu est un module chargé à la demande (le premier écran pèse ~45 ko gzip).
- **PWA** : `vite.config.js` génère `dist/sw.js` avec la liste de tous les fichiers. Il n’est enregistré que pour ceux qui ont le jeu complet (`src/pwa.js`), ou pour tous tant que la vente est fermée ; sinon il est désinstallé. Le droit est lu sur le serveur des comptes (`src/core/premium.js`).
- **Données locales** (`localStorage`) : records, nombre de parties, défi du jour, fantôme de Gravité Folle, copie des droits d’achat.
- **Défi du jour** (`src/core/defi-jour.js`, page `#/defi`) : un des 51 jeux à mode « du jour », choisi par la date ; classement `jour.<jeu>.<date>`, récompenses aux 3 premiers une fois la journée finie partout (11 h UTC). Vérification : `node scripts/test-defi-jour.mjs`.
- **Code du Jour** (`daily-defi`) : le code est dérivé de la date (graine), donc identique pour tout le monde sans serveur.

## Ce qui demandera un serveur

| Besoin | Jeux / fonctions | Piste |
|--------|------------------|-------|
| Temps réel (salles, synchro) | Tap Royale, Pixel War, Glouton en ligne, duels en ligne, paris de Bluff Pixel | Serveur WebSocket (Node.js) |
| Relais des manettes | Mode Fête entre téléphones | **Fait** : relais Colyseus `fete` sur le serveur Pixel Sports (dépôt mmosports) + WebRTC direct (PeerJS) en parallèle, voir src/core/party-net.js |
| Classements et fantômes partagés | Défi du jour, Course de Mots, Gravité Folle | Petite API + base de données |
| Comptes et achats | Jeu complet | **Fait** : comptes ManiGames et Stripe Checkout sur le serveur Pixel Sports, voir MONETISATION.md |

### Où héberger le serveur

L’hébergement web Infomaniak sert parfaitement le site statique, mais il ne garde pas de connexions WebSocket ouvertes. Deux options :

1. **Infomaniak Jelastic Cloud ou un VPS Infomaniak** avec un petit serveur Node.js (WebSocket + API). Tout reste chez Infomaniak, en Suisse.
2. **Un service temps réel géré** (par ex. Cloudflare Durable Objects ou PartyKit) pour les salons, et l’API ailleurs.

Le code du Mode Fête isole déjà le transport (`transport()` dans `src/games/mode-fete.js`) : il suffit de remplacer le `BroadcastChannel` par un WebSocket.

## Records mondiaux

Tous les jeux solo ont un record absolu (un par mode qui a son propre record) et, s’ils ont un mode « du jour », un classement remis à zéro chaque jour (seule la première partie du jour compte). La liste vient du catalogue (`src/core/world-catalog.js`), l’affichage est dans `src/core/worldboard.js`, le stockage dans mmosports (`server/src/minigamesBoards.ts`).

Après l’ajout d’un jeu ou d’un mode à médailles : `node scripts/world-boards.mjs ../mmosports/server/src/minigamesCatalog.ts`, puis fusionner ce fichier dans mmosports. Sans cela, le serveur refuse le score et le jeu affiche « classement injoignable ».
