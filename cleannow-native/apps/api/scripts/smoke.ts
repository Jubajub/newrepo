/**
 * Smoke test de bout en bout : démarre l'API sur un port libre avec une COPIE de la base (prisma/smoke.db),
 * puis vérifie les endpoints clés, le temps réel Socket.io et l'anti double-acceptation.
 * Usage : npm run smoke (après npm run setup)
 */
import { copyFileSync, existsSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { io as connect, type Socket } from "socket.io-client";
import type {
  AuthResponse,
  AvailableBookingDTO,
  BookingDTO,
  CleanerStatsDTO,
  ClientToServerEvents,
  NearbyCleanerDTO,
  ReviewDTO,
  ServerToClientEvents,
  UserDTO,
} from "@cleannow/shared";

const here = dirname(fileURLToPath(import.meta.url));
const prismaDir = join(here, "..", "prisma");
const devDb = join(prismaDir, "dev.db");
const smokeDb = join(prismaDir, "smoke.db");

if (!existsSync(devDb)) {
  console.error("❌ prisma/dev.db introuvable : lancez d'abord `npm run setup`.");
  process.exit(1);
}
copyFileSync(devDb, smokeDb);
process.env.DATABASE_URL = "file:./smoke.db";
process.env.NODE_ENV = "test";

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let passed = 0;
function check(condition: boolean, label: string): void {
  if (!condition) throw new Error(`Échec : ${label}`);
  passed += 1;
  console.log(`  ✔ ${label}`);
}

async function main(): Promise<void> {
  const { startServer } = await import("../src/server");
  const server = await startServer(0);
  const base = `http://127.0.0.1:${server.port}`;
  const sockets: TypedSocket[] = [];

  async function call<T>(method: string, path: string, token?: string, body?: unknown): Promise<{ status: number; data: T }> {
    const res = await fetch(base + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    const data = (text.length > 0 && res.headers.get("content-type")?.includes("json") ? JSON.parse(text) : text) as T;
    return { status: res.status, data };
  }

  function openSocket(token: string): Promise<TypedSocket> {
    return new Promise((resolve, reject) => {
      const s: TypedSocket = connect(base, { auth: { token }, transports: ["websocket"], reconnection: false });
      sockets.push(s);
      s.on("connect", () => resolve(s));
      s.on("connect_error", (err) => reject(err));
    });
  }

  function waitFor<E extends keyof ServerToClientEvents>(
    s: TypedSocket,
    event: E,
    timeoutMs = 3000,
  ): Promise<Parameters<ServerToClientEvents[E]>[0]> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timeout en attente de ${String(event)}`)), timeoutMs);
      const handler = (payload: Parameters<ServerToClientEvents[E]>[0]) => {
        clearTimeout(timer);
        resolve(payload);
      };
      // Le typage générique de socket.io-client ne permet pas de corréler E et le handler : on passe par once().
      (s.once as (ev: string, fn: (p: Parameters<ServerToClientEvents[E]>[0]) => void) => TypedSocket)(String(event), handler);
    });
  }

  try {
    console.log("\n🔎 Système");
    const health = await call<{ status: string; database: string }>("GET", "/health");
    check(health.status === 200 && health.data.database === "ok", "GET /health → 200, base OK");
    const docs = await call<string>("GET", "/docs/");
    check(docs.status === 200 && docs.data.includes("swagger"), "GET /docs → interface Swagger");
    const spec = await call<{ openapi: string; paths: Record<string, unknown> }>("GET", "/docs.json");
    check(spec.data.openapi === "3.1.0" && "/api/bookings/{id}/accept" in spec.data.paths, "GET /docs.json → spécification OpenAPI");

    console.log("\n🔐 Authentification");
    const client = await call<AuthResponse>("POST", "/api/auth/demo-login", undefined, { account: "client" });
    const claire = await call<AuthResponse>("POST", "/api/auth/demo-login", undefined, { account: "cleaner1" });
    const nadia = await call<AuthResponse>("POST", "/api/auth/demo-login", undefined, { account: "cleaner2" });
    check(client.status === 200 && client.data.user.role === "CLIENT", "demo-login client");
    check(claire.data.user.role === "CLEANER" && nadia.data.user.role === "CLEANER", "demo-login prestataires 1 et 2");
    const me = await call<UserDTO>("GET", "/api/auth/me", client.data.accessToken);
    check(me.status === 200 && me.data.email === "client@demo.fr", "GET /api/auth/me");
    const login = await call<AuthResponse>("POST", "/api/auth/login", undefined, { email: "claire@demo.fr", password: "demo1234" });
    check(login.status === 200, "POST /api/auth/login (mot de passe démo)");
    const badLogin = await call<{ error: { message: string } }>("POST", "/api/auth/login", undefined, { email: "claire@demo.fr", password: "faux" });
    check(badLogin.status === 401 && badLogin.data.error.message.includes("incorrect"), "Mauvais mot de passe → 401 en français");
    const refreshed = await call<AuthResponse>("POST", "/api/auth/refresh", undefined, { refreshToken: client.data.refreshToken });
    check(refreshed.status === 200 && refreshed.data.accessToken.length > 0, "POST /api/auth/refresh");
    const noAuth = await call("GET", "/api/bookings");
    check(noAuth.status === 401, "Sans jeton → 401");
    const reg = await call<AuthResponse>("POST", "/api/auth/register", undefined, {
      email: "nouveau@demo.fr", password: "motdepasse", fullName: "Nouveau Client", phone: "0600000000", role: "CLIENT",
    });
    check(reg.status === 201, "POST /api/auth/register");

    const tClient = client.data.accessToken;
    const tClaire = claire.data.accessToken;
    const tNadia = nadia.data.accessToken;

    console.log("\n📍 Prestataires à proximité");
    const near = await call<NearbyCleanerDTO[]>("GET", "/api/cleaners/nearby?lat=43.6967&lng=7.2759&radiusKm=15", tClient);
    check(near.status === 200 && near.data.length === 2, "2 prestataires en ligne (Sarah hors ligne exclue)");
    const sorted = near.data.every((c, i, arr) => i === 0 || (arr[i - 1]?.distanceKm ?? 0) <= c.distanceKm);
    check(sorted, "Tri par distance Haversine croissante");
    const badQuery = await call<{ error: { message: string } }>("GET", "/api/cleaners/nearby?lat=abc&lng=7", tClient);
    check(badQuery.status === 400, "Coordonnées invalides → 400");

    console.log("\n⚡ Temps réel & réservation");
    const sClient = await openSocket(tClient);
    const sClaire = await openSocket(tClaire);
    const sNadia = await openSocket(tNadia);
    check(sClient.connected && sClaire.connected && sNadia.connected, "3 sockets authentifiés par JWT");
    const refused = await openSocket("jeton-invalide").then(() => false).catch(() => true);
    check(refused, "Socket avec jeton invalide refusé");

    const forbiddenRole = await call("POST", "/api/bookings", tClaire, { address: "x x x", lat: 43.7, lng: 7.27, durationHours: 2 });
    check(forbiddenRole.status === 403, "Un prestataire ne peut pas créer de réservation → 403");

    const newReqClaire = waitFor(sClaire, "booking:new_request");
    const newReqNadia = waitFor(sNadia, "booking:new_request");
    const created = await call<BookingDTO>("POST", "/api/bookings", tClient, {
      address: "12 rue de la Préfecture, 06300 Nice",
      lat: 43.6967,
      lng: 7.2759,
      durationHours: 3,
      scheduledAt: null,
      options: { ironing: true, windows: false, suppliesProvided: false },
      totalPrice: 1,
    });
    check(created.status === 201 && created.data.status === "PENDING", "POST /api/bookings → PENDING");
    check(created.data.totalPrice === 95 && created.data.platformFee === 19 && created.data.cleanerPayout === 76, "Prix recalculé côté serveur (95 € dont 19 € de commission)");
    check(created.data.payment?.status === "AUTHORIZED", "Paiement simulé AUTHORIZED");
    const [r1, r2] = await Promise.all([newReqClaire, newReqNadia]);
    check(r1.id === created.data.id && r2.id === created.data.id, "booking:new_request reçu par les 2 prestataires en ligne");

    const radar = await call<AvailableBookingDTO[]>("GET", "/api/cleaner/available-bookings", tNadia);
    check(radar.status === 200 && radar.data.some((b) => b.id === created.data.id && b.distanceKm !== null), "GET /api/cleaner/available-bookings (avec distance)");

    const joined = await new Promise<boolean>((resolve) => sClient.emit("booking:join", { bookingId: created.data.id }, (res) => resolve(res.ok)));
    check(joined, "Client rejoint la room booking:<id>");

    const acceptedEvt = waitFor(sClient, "booking:accepted");
    const takenEvt = Promise.race([
      waitFor(sClaire, "booking:taken").then((p) => ({ who: "claire", p })),
      waitFor(sNadia, "booking:taken").then((p) => ({ who: "nadia", p })),
    ]);
    const [a1, a2] = await Promise.all([
      call<BookingDTO>("POST", `/api/bookings/${created.data.id}/accept`, tClaire),
      call<BookingDTO>("POST", `/api/bookings/${created.data.id}/accept`, tNadia),
    ]);
    const statuses = [a1.status, a2.status].sort();
    check(statuses[0] === 200 && statuses[1] === 409, `Double acceptation simultanée → un 200 et un 409 (reçu ${statuses.join(" / ")})`);
    const winner = a1.status === 200 ? { token: tClaire, socket: sClaire, name: "claire" } : { token: tNadia, socket: sNadia, name: "nadia" };
    const accepted = await acceptedEvt;
    check(accepted.status === "ACCEPTED" && accepted.cleanerId !== null, "booking:accepted reçu par le client");
    const taken = await takenEvt;
    check(taken.who !== winner.name && taken.p.bookingId === created.data.id, "booking:taken reçu par l'autre prestataire uniquement");

    const locEvt = waitFor(sClient, "cleaner:location_updated");
    const locAck = await new Promise<boolean>((resolve) =>
      winner.socket.emit("cleaner:update_location", { bookingId: created.data.id, lat: 43.697, lng: 7.27 }, (res) => resolve(res.ok)),
    );
    const loc = await locEvt;
    check(locAck && loc.lat === 43.697, "cleaner:update_location → cleaner:location_updated côté client");

    console.log("\n🔁 Machine à états");
    const skip = await call<{ error: { message: string } }>("PATCH", `/api/bookings/${created.data.id}/status`, winner.token, { status: "COMPLETED" });
    check(skip.status === 409, "ACCEPTED → COMPLETED interdit (409)");
    const clientAdvance = await call("PATCH", `/api/bookings/${created.data.id}/status`, tClient, { status: "ON_THE_WAY" });
    check(clientAdvance.status === 409, "Le client ne peut pas faire avancer la mission");
    for (const status of ["ON_THE_WAY", "IN_PROGRESS", "COMPLETED"] as const) {
      const evt = waitFor(sClient, "booking:status_changed");
      const res = await call<BookingDTO>("PATCH", `/api/bookings/${created.data.id}/status`, winner.token, { status });
      const pushed = await evt;
      check(res.status === 200 && pushed.status === status, `→ ${status} (+ booking:status_changed)`);
    }
    const done = await call<BookingDTO>("GET", `/api/bookings/${created.data.id}`, tClient);
    check(done.data.payment?.status === "CAPTURED", "COMPLETED → paiement CAPTURED");
    const cancelDone = await call("PATCH", `/api/bookings/${created.data.id}/status`, tClient, { status: "CANCELLED" });
    check(cancelDone.status === 409, "Mission terminée non annulable");

    console.log("\n⭐ Avis & statistiques");
    const before = await call<CleanerStatsDTO>("GET", "/api/cleaner/stats", winner.token);
    const review = await call<ReviewDTO>("POST", "/api/reviews", tClient, { bookingId: created.data.id, rating: 1, comment: "Test smoke" });
    check(review.status === 201, "POST /api/reviews");
    const dup = await call("POST", "/api/reviews", tClient, { bookingId: created.data.id, rating: 5 });
    check(dup.status === 409, "Avis en double refusé");
    const after = await call<CleanerStatsDTO>("GET", "/api/cleaner/stats", winner.token);
    check(after.data.ratingAvg < before.data.ratingAvg, `ratingAvg recalculé (${before.data.ratingAvg} → ${after.data.ratingAvg})`);
    check(after.data.todayEarnings >= 76 && after.data.history.length > 0, "GET /api/cleaner/stats (gains du jour, historique)");

    console.log("\n❌ Annulation");
    const toCancel = await call<BookingDTO>("POST", "/api/bookings", tClient, {
      address: "1 place Masséna, 06000 Nice", lat: 43.6977, lng: 7.2701, durationHours: 1,
      scheduledAt: new Date(Date.now() + DAY_MS).toISOString(),
    });
    check(toCancel.status === 201 && toCancel.data.totalPrice === 25, "Réservation planifiée (pas de frais d'immédiateté)");
    const cancelledEvt = waitFor(sNadia, "booking:status_changed");
    const cancelled = await call<BookingDTO>("PATCH", `/api/bookings/${toCancel.data.id}/status`, tClient, { status: "CANCELLED" });
    check(cancelled.status === 200 && cancelled.data.payment?.status === "REFUNDED", "Annulation client → REFUNDED");
    check((await cancelledEvt).status === "CANCELLED", "Radar prévenu de l'annulation");
    const history = await call<BookingDTO[]>("GET", "/api/bookings", tClient);
    check(history.status === 200 && history.data.length >= 8, "GET /api/bookings (historique client)");

    const offline = await call<{ isAvailable: boolean }>("PATCH", "/api/cleaner/availability", tNadia, { isAvailable: false });
    check(offline.status === 200 && !offline.data.isAvailable, "PATCH /api/cleaner/availability (hors ligne)");

    console.log(`\n✅ Smoke test réussi : ${passed} vérifications.`);
  } finally {
    for (const s of sockets) s.disconnect();
    await server.close();
    rmSync(smokeDb, { force: true });
    rmSync(`${smokeDb}-journal`, { force: true });
  }
}

const DAY_MS = 24 * 3_600_000;

main()
  .then(() => process.exit(0))
  .catch((err: unknown) => {
    console.error("\n❌", err instanceof Error ? err.message : err);
    process.exit(1);
  });
