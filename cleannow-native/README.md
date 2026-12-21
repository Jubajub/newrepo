# CleanNow — ménage à la demande (API + mobile)

Monorepo npm workspaces :

| Dossier | Contenu |
|---|---|
| `packages/shared` | Types partagés, schémas Zod, machine à états des réservations, calcul de prix, règles de diffusion, index géographique |
| `apps/api` | Express 5 + Socket.io + Prisma (SQLite local, compatible PostgreSQL) + Swagger sur `/docs` |
| `apps/mobile` | Expo SDK 58 + Expo Router + Zustand + TanStack Query + Socket.io-client + carte Leaflet/OSM embarquée en WebView |

Aucune clé API : carte OpenStreetMap via Leaflet, géocodage natif de l'OS, paiement simulé (`pi_mock_…`).

## Ce que fait l'application

**Côté client** : commander tout de suite ou planifier un créneau, choisir le premier prestataire disponible ou une personne précise, s'abonner (chaque semaine ou toutes les deux semaines, −10 %), suivre l'arrivée en direct, échanger par messages, noter, garder des favoris, refaire un ancien ménage.

**Côté prestataire** : recevoir les demandes proches avec le gain net et le temps de trajet, accepter ou ignorer, tenir un agenda sans chevauchement, se désister (la demande repart aussitôt en recherche), consulter ses revenus des 7 derniers jours.

**Partout** : thème clair ou sombre, ouverture immédiate depuis le cache même sans serveur, bandeau de reconnexion.

Les captures du parcours sont dans `docs/captures/`.

## Démarrage

Prérequis : Node.js ≥ 20, l'app **Expo Go compatible SDK 58** sur le téléphone (ou un émulateur).

```bash
cd cleannow-native
npm install          # installe tout le monorepo + génère le client Prisma
npm run setup        # crée apps/api/.env, applique les migrations, remplit la base si elle est vide (Nice)
npm run dev:api      # API sur http://localhost:4000 — Swagger : http://localhost:4000/docs
```

Dans un second terminal :

```bash
cd cleannow-native
npm run dev:mobile   # expo start → scanner le QR code avec Expo Go
```

### Aperçu dans un navigateur (sans téléphone)

```bash
npm run web --workspace @cleannow/mobile   # http://localhost:8081
```

Le stockage sécurisé passe par `localStorage` sur web et la carte par une iframe (`src/components/map/MapView.web.tsx`). Les navigateurs n'ont pas de géocodeur : l'adresse affichée est alors « Ma position actuelle » et la recherche d'adresse n'est pas disponible.

### Venir de la version 1

Arrêtez l'API (sinon SQLite répond « database is locked »), puis `npm install && npm run setup` : la migration `v2` conserve les comptes, les réservations et les avis. Les données de démonstration ne sont créées que si la base est vide. Ajoutez au besoin les nouvelles variables de `apps/api/.env.example` à votre `.env` (toutes ont une valeur par défaut).

### Tester sur un vrai smartphone (Expo Go)

1. Le téléphone et l'ordinateur doivent être sur **le même réseau Wi-Fi**.
2. Par défaut, l'app déduit l'IP de l'ordinateur depuis Expo (celle qui sert le bundle) et appelle `http://<IP>:4000`. Rien à configurer dans la plupart des cas.
3. Si l'API n'est pas joignable (réseau d'entreprise, VPN, mode tunnel…), forcez l'URL :
   ```bash
   cp apps/mobile/.env.example apps/mobile/.env
   # puis dans apps/mobile/.env :
   EXPO_PUBLIC_API_URL=http://192.168.1.42:4000
   ```
   L'IP LAN est affichée au démarrage de l'API (`📱 Depuis un smartphone…`), ou via `ipconfig getifaddr en0` (macOS) / `ipconfig` (Windows) / `hostname -I` (Linux). Relancez `npm run dev:mobile` après modification (`npx expo start -c` pour vider le cache).
4. Autorisez le port 4000 dans le pare-feu de l'ordinateur si besoin.

Résolution automatique (`apps/mobile/src/config/api.ts`) : `EXPO_PUBLIC_API_URL` → IP de l'hôte Expo → `10.0.2.2` (émulateur Android) → `localhost` (simulateur iOS). En développement, l'adresse utilisée est affichée en bas de l'écran de connexion.

## Comptes démo (mot de passe : `demo1234`)

| Rôle | E-mail | Bouton |
|---|---|---|
| Client | `client@demo.fr` | « Démo Client » |
| Cliente abonnée de Claire | `camille@demo.fr` | — |
| Prestataire 1 (en ligne) | `claire@demo.fr` | « Démo Prestataire 1 » |
| Prestataire 2 (en ligne) | `nadia@demo.fr` | « Démo Prestataire 2 » |
| Prestataire 3 (hors ligne) | `sarah@demo.fr` | — |

Scénario conseillé avec deux appareils ou deux fenêtres de navigation privée :

1. Le client choisit Claire dans « Avec qui ? » et commande. Claire a 30 secondes d'exclusivité.
2. Claire touche « Ignorer » : Nadia reçoit la demande aussitôt et l'accepte.
3. Le client ouvre la messagerie, Nadia répond en un geste.
4. Nadia touche « Simuler » : le client voit le marqueur avancer et l'heure d'arrivée diminuer.
5. « Commencer le ménage », « Terminer la mission », puis le client publie son avis.

## Scripts

| Commande | Effet |
|---|---|
| `npm run dev:api` / `npm run dev:mobile` | Lance l'API (watch) / Expo |
| `npm run typecheck` | `tsc --noEmit` sur les 3 workspaces |
| `npm run check:quality` | Vérifie l'absence de `any` et de TODO |
| `npm run smoke` | 76 vérifications bout en bout (HTTP, Socket.io, acceptations simultanées, conflits d'agenda, vagues, messagerie…) sur une base temporaire |
| `npm run verify` | Tout ce qui précède + tests unitaires du package partagé |
| `npm run db:seed --workspace @cleannow/api` | **Efface toutes les données**, puis recrée celles de la démo |
| `npm run build:leaflet --workspace @cleannow/mobile` | Régénère `leafletSource.ts` après une mise à jour de Leaflet |

## Configuration de l'API (`apps/api/.env`)

| Variable | Défaut | Rôle |
|---|---|---|
| `DATABASE_URL` | `file:./dev.db` | Base de données |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | valeurs de démo | À changer ; les valeurs de démo sont refusées si `NODE_ENV=production` |
| `JWT_ACCESS_TTL`, `REFRESH_TTL_DAYS` | `15m`, `30` | Durée des jetons |
| `AUTH_RATE_LIMIT` | `30` | Tentatives de connexion par minute et par adresse IP |
| `TIME_ZONE` | `Europe/Paris` | Fuseau des créneaux, des récurrences et des revenus du jour |
| `DEMO_MODE` | actif hors production | Connexion en un clic aux comptes de démonstration |
| `CORS_ORIGIN` | `*` | Origines autorisées, séparées par des virgules |

## Points d'architecture

- **Couches API** : `routes/` → `controllers/` → `services/` → `prisma`. Tout l'envoi temps réel passe par `realtime/hub.ts`.
- **Index en mémoire** : prestataires en ligne (`realtime/presence.ts`), agendas (`realtime/missions.ts`) et demandes ouvertes (`services/dispatch.service.ts`). Ils sont reconstruits depuis la base au démarrage ; la base reste la référence.
- **Diffusion par vagues** : une demande part à 5 km, puis 10 km après 20 s, puis 25 km après 45 s, en ne visant que les prestataires libres sur le créneau. Un prestataire choisi a l'exclusivité pendant 30 s (10 min pour un créneau planifié).
- **Vie privée** : avant l'acceptation, le prestataire ne voit ni le numéro de rue, ni les consignes, ni le nom complet, et la position est arrondie.
- **Anti double-acceptation** : `updateMany` conditionné au statut `PENDING` dans une transaction ; le perdant reçoit un 409. Un créneau qui chevauche une autre mission, avec 30 min de battement, est refusé.
- **Transitions** : validées par la machine à états partagée, avec verrou optimiste sur le statut courant. `COMPLETED` encaisse le paiement simulé et crée le passage suivant d'un abonnement, `CANCELLED` rembourse.
- **Prix** : `computePrice` est partagé. L'app l'affiche en direct, le serveur le recalcule et fait foi.
- **Sessions** : jetons de rafraîchissement liés à une session révocable en base ; se déconnecter invalide le jeton côté serveur.
- **Temps réel mobile** : un seul hook (`useRealtime`) met à jour le cache TanStack Query. L'app n'interroge l'API régulièrement que si le socket est coupé.
- **Carte** : Leaflet est embarqué dans l'app ; seules les tuiles OpenStreetMap demandent Internet.
- **PostgreSQL** : remplacer `provider = "sqlite"` par `"postgresql"` dans `schema.prisma`, adapter `DATABASE_URL`, puis recréer les migrations avec `npx prisma migrate dev` (celles du dépôt sont en SQL SQLite).

## Performances mesurées

Même machine, même base de 20 000 réservations, 20 requêtes simultanées, aucune requête en échec :

| Mesure | v1 | v2 |
|---|---|---|
| Prestataires proches | 447 req/s, p95 70 ms | 1 166 req/s, p95 27 ms |
| Radar du prestataire | 285 req/s, p95 106 ms | 1 112 req/s, p95 25 ms |
| Historique | 212 req/s, p95 151 ms | 888 req/s, p95 34 ms |
| Revenus | 234 req/s, p95 120 ms | 807 req/s, p95 37 ms |
| Positions GPS par socket | 648 /s | 32 805 /s |
| Prestataires notifiés par une commande (1 000 en ligne) | 1 000 | 13 à la première vague |
| Programme Android (`expo export`) | 6,4 Mo | 4,4 Mo |

Une partie du gain vient de réponses plus courtes : l'historique est paginé par 20 et la liste des prestataires proches limitée à 40.

## Limites connues

- **Un seul processus API** : les index et les minuteries de diffusion sont en mémoire. Pour plusieurs instances, il faut les partager (Redis) et brancher l'adaptateur Redis de Socket.io.
- **Paiement simulé** : aucune carte n'est demandée ni débitée.
- **Pas de notification push** : l'app doit être ouverte pour recevoir une demande.
- **Tuiles OpenStreetMap publiques** : adaptées à une démonstration ; prévoir un fournisseur de tuiles pour un vrai trafic.
