# CleanNow — ménage à la demande (API + mobile)

Monorepo npm workspaces :

| Dossier | Contenu |
|---|---|
| `packages/shared` | Types partagés, schémas Zod, machine à états des réservations, calcul de prix, Haversine |
| `apps/api` | Express 5 + Socket.io + Prisma (SQLite local, compatible PostgreSQL) + Swagger sur `/docs` |
| `apps/mobile` | Expo SDK 58 + Expo Router + Zustand + TanStack Query + Socket.io-client + carte Leaflet/OSM en WebView |

Aucune clé API : carte OpenStreetMap via Leaflet, géocodage natif de l'OS, paiement simulé (`pi_mock_…`).

## Démarrage

Prérequis : Node.js ≥ 20, l'app **Expo Go compatible SDK 58** sur le téléphone (ou un émulateur).

```bash
cd cleannow-native
npm install          # installe tout le monorepo + génère le client Prisma
npm run setup        # crée apps/api/.env, applique la migration, exécute le seed (Nice)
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

Le stockage sécurisé passe par `localStorage` sur web et la carte par une iframe (`LeafletMap.web.tsx`). Le géocodage inverse n'existe pas sur web : l'adresse affichée est alors « Ma position actuelle ». Les captures du parcours complet sont dans `docs/captures/`.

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

Résolution automatique (`apps/mobile/src/config/api.ts`) : `EXPO_PUBLIC_API_URL` → IP de l'hôte Expo → `10.0.2.2` (émulateur Android) → `localhost` (simulateur iOS).

L'URL utilisée est affichée en bas de l'écran de connexion.

## Comptes démo (mot de passe : `demo1234`)

| Rôle | E-mail | Bouton |
|---|---|---|
| Client | `client@demo.fr` | « Démo Client » |
| Prestataire 1 (en ligne) | `claire@demo.fr` | « Démo Prestataire 1 » |
| Prestataire 2 (en ligne) | `nadia@demo.fr` | « Démo Prestataire 2 » |
| Prestataire 3 (hors ligne) | `sarah@demo.fr` | — |

Scénario conseillé avec deux appareils (ou un appareil + Swagger) : le client commande → la demande apparaît instantanément sur le Radar des prestataires → l'un accepte (l'autre la voit disparaître) → « Simuler mon trajet » → le client voit le marqueur se déplacer en direct → « Démarrer le ménage » → « Terminer la mission » (paiement capturé) → le client note la prestation.

## Scripts

| Commande | Effet |
|---|---|
| `npm run dev:api` / `npm run dev:mobile` | Lance l'API (watch) / Expo |
| `npm run typecheck` | `tsc --noEmit` sur les 3 workspaces |
| `npm run check:quality` | Vérifie l'absence de `any` et de TODO |
| `npm run smoke` | Smoke test bout en bout (HTTP + Socket.io + double acceptation concurrente) sur une copie de la base |
| `npm run verify` | Tout ce qui précède + tests unitaires du package partagé |
| `npm run db:reset --workspace @cleannow/api` | Réinitialise la base et relance le seed |

## Points d'architecture

- **Couches API** : `routes/` → `controllers/` → `services/` → `prisma`. Les émissions Socket.io sont déclenchées par les contrôleurs après succès de la transaction.
- **Anti double-acceptation** : `updateMany` conditionné à `status: 'PENDING'` et `cleanerId: null` dans une transaction ; le perdant reçoit un 409 (vérifié par le smoke test avec deux acceptations simultanées).
- **Transitions** : validées par la machine à états partagée (`checkTransition`) + verrou optimiste sur le statut courant. `COMPLETED` capture le paiement dans la même transaction, `CANCELLED` le rembourse.
- **Prix** : `computePrice` partagé — aperçu en direct côté mobile, recalcul faisant foi côté serveur.
- **Temps réel** : JWT vérifié au handshake ; rooms `available_cleaners`, `user:<id>`, `booking:<id>` ; l'app rejoint à nouveau la room de suivi après chaque reconnexion et affiche une bannière en cas de perte de connexion.
- **PostgreSQL** : remplacer `provider = "sqlite"` par `"postgresql"` dans `schema.prisma`, adapter `DATABASE_URL`, puis `npx prisma migrate dev`.
- **Carte** : Leaflet est chargé depuis unpkg et les tuiles depuis OpenStreetMap : le téléphone doit avoir accès à Internet (un message « Carte indisponible » avec bouton Réessayer s'affiche sinon).
