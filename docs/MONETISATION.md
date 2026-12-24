# Monétisation sans publicité

Décision : **pas de pub**. Les 20 jeux sont gratuits en ligne pour tous (le Mode Fête multi-écrans demande le Pass Soirée ou Premium). Le jeu hors ligne est réservé à Premium. Prix validés le 27.11.2026.

## Minigames Premium (achat unique)

CHF 9.99, une fois, à vie (décidé le 20.12.2026, comme les autres jeux de manigames.online). Les nouveaux jeux sont inclus et téléchargés pour le hors ligne à la visite suivante.

- Tous les jeux téléchargés pour jouer hors ligne
- Salons privés pour défier ses amis
- Statistiques détaillées et historique
- Défis exclusifs et archives du Défi du jour
- Mode Fête inclus

## Pass Soirée (achat unique)

> Depuis le 24.12.2026, le Mode Fête est provisoirement gratuit et sans limite pour tous, et le Pass n'est plus vendu. Pour revenir en arrière : `PARTY_FREE = false` dans `src/core/premium.js`.

CHF 2.99, valable 24 h (20.12.2026). Essai gratuit du Mode Fête : 10 minutes, une fois par appareil.

- Débloque le Mode Fête multi-écrans (un écran hôte, jusqu’à 8 téléphones manettes)
- Seul l’hôte paie : les invités n’ont rien à installer ni à payer
- Pas d’abonnement

## Dans le prototype

- Page `#/premium` avec les deux offres. Les boutons activent l’offre **localement, sans paiement** (bouton « Réinitialiser la démo » pour revenir en arrière).
- Le Mode Fête est verrouillé sans Pass ou Premium ; les statistiques avancées et les archives du Défi du jour affichent un cadenas Premium.

## Pour la vraie version

- Paiement via Stripe Checkout (abonnement + paiement unique), avec TWINT pour la Suisse.
- Un webhook côté serveur active l’offre sur un compte léger (e-mail + lien magique, sans mot de passe).
- Le Pass Soirée est rattaché au salon de l’hôte : les manettes des invités n’ont jamais besoin de compte.
