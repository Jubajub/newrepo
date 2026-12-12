# CleanNow — le ménage à la demande (MVP)

Marketplace temps réel mettant en relation clients et prestataires de ménage (modèle « Uber du ménage »).
Fonctionne entièrement en local : **aucune clé API** (carte OpenStreetMap, géocodage Nominatim, paiement simulé).

## Démarrage

```bash
cd cleannow
npm install          # installe les dépendances et génère le client Prisma
npm run setup        # crée .env, applique les migrations SQLite et charge les données de démo
npm run dev          # http://localhost:3000
```

Réinitialiser la base de démo à tout moment : `npm run db:reset`.

## Comptes de démonstration (mot de passe : `demo1234`)

| Rôle | E-mail | Remarque |
| --- | --- | --- |
| Client | `client@cleannow.fr` | Claire Dupont, historique + avis |
| Prestataire A | `prestataire.a@cleannow.fr` | Amina, en ligne, vérifiée |
| Prestataire B | `prestataire.b@cleannow.fr` | Julien, en ligne, vérifié |
| Prestataire C | `prestataire.c@cleannow.fr` | Sofia, hors ligne |

Sur `/login`, les boutons « Client », « Prestataire A » et « Prestataire B » connectent en un clic.

**Tester le flux complet** : connectez le client dans un onglet et un prestataire dans un autre onglet du
même navigateur (une session par rôle est conservée). Pour deux prestataires simultanés, utilisez une
fenêtre privée ou un second navigateur.

1. Client : choisir l'adresse (recherche ou clic sur la carte), la durée, les options → « Commander » → autoriser le paiement simulé.
2. Prestataire : passer « En ligne » → la demande apparaît (triée par distance) → « Accepter la mission ».
3. Prestataire : « Je suis en route » (position GPS simulée qui se rapproche) → « Démarrer le ménage » → « Terminer la mission » (capture du paiement).
4. Client : suivi en direct de chaque étape puis notation 1–5 étoiles.

## Architecture

```
prisma/              schéma, migrations, seed (Lyon)
src/proxy.ts         redirections optimistes selon la session (ex-middleware)
src/lib/             logique métier, sans UI
  pricing.ts         calcul du prix (centimes entiers, frais de service, commission)
  geo.ts             Haversine, ETA, simulation de déplacement
  booking-state.ts   machine à états stricte des réservations
  bookings.ts        création, acceptation atomique, transitions, annulation, avis (transactions Prisma)
  cleaners.ts        disponibilité, flux des demandes, tableau de bord
  auth.ts            bcrypt + JWT (jose) en cookie HTTP-only, contrôle des rôles
  validation.ts      schémas Zod de toutes les entrées API
src/app/api/         routes REST : auth, bookings, cleaner, cleaners, reviews, geocode
src/components/      UI (carte Leaflet chargée en ssr:false, bottom-sheet, écrans client/prestataire)
```

- **Tarifs** : 25 €/h ; repassage +12 €, vitres +15 €, produits fournis +8 € ; frais de service client 12 % ;
  commission prestataire 8 %. Invariant : `totalPrice = platformFee + cleanerPayout`.
- **Concurrence** : l'acceptation est une mise à jour conditionnelle (`status = PENDING AND cleanerId IS NULL`)
  dans une transaction : un seul prestataire peut gagner, l'autre reçoit une erreur 409.
- **Temps réel** : polling léger toutes les 3 s (suspendu quand l'onglet est masqué).
- **PostgreSQL** : changer `provider` en `postgresql` dans `prisma/schema.prisma`, adapter `DATABASE_URL`,
  puis régénérer les migrations (`npx prisma migrate dev`).

## Qualité

```bash
npm run typecheck   # tsc --noEmit
npm run lint
npm run build
```
