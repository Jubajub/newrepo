/**
 * Test de bout en bout : crée une base neuve (prisma/smoke.db), démarre l'API sur un port libre et vérifie
 * les endpoints, le temps réel, l'attribution des demandes et les accès concurrents.
 * Usage : npm run smoke
 */
import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { io as connect, type Socket } from "socket.io-client";
import type {
  ApiErrorBody,
  AuthResponse,
  AvailableBookingDTO,
  BookingDTO,
  BookingSummaryDTO,
  CleanerCardDTO,
  CleanerPublicDTO,
  CleanerStatsDTO,
  ClientToServerEvents,
  MessageDTO,
  NearbyCleanerDTO,
  PageDTO,
  ReviewDTO,
  ServerToClientEvents,
  UserDTO,
} from "@cleannow/shared";

const apiDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const smokeDb = join(apiDir, "prisma", "smoke.db");
const HOUR = 3_600_000;

function removeDb(): void {
  for (const suffix of ["", "-wal", "-shm", "-journal"]) rmSync(smokeDb + suffix, { force: true });
}

removeDb();
process.env.DATABASE_URL = "file:./smoke.db";
process.env.NODE_ENV = "test";
process.env.AUTH_RATE_LIMIT = "12";
execSync("npx prisma migrate deploy && npx tsx prisma/seed.ts", { cwd: apiDir, stdio: "pipe" });

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
type Payload<E extends keyof ServerToClientEvents> = Parameters<ServerToClientEvents[E]>[0];

let passed = 0;
function check(condition: boolean, label: string): void {
  if (!condition) throw new Error(`Échec : ${label}`);
  passed += 1;
  console.log(`  ✔ ${label}`);
}

/** Jour courant à Paris, quel que soit le fuseau de la machine qui lance le test. */
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main(): Promise<void> {
  const { startServer } = await import("../src/server");
  const { prisma } = await import("../src/lib/prisma");
  const { expireStaleRequests } = await import("../src/services/bookings.service");
  const { presence } = await import("../src/realtime/presence");
  const { dispatcher } = await import("../src/services/dispatch.service");
  const server = await startServer(0);
  const base = `http://127.0.0.1:${server.port}`;
  const sockets: TypedSocket[] = [];

  async function call<T>(method: string, path: string, token?: string, body?: unknown): Promise<{ status: number; data: T }> {
    const res = await fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    const data = (text.length > 0 && res.headers.get("content-type")?.includes("json") ? JSON.parse(text) : text) as T;
    return { status: res.status, data };
  }

  function openSocket(token: string): Promise<TypedSocket> {
    return new Promise((resolve, reject) => {
      const s: TypedSocket = connect(base, { auth: { token }, transports: ["websocket"], reconnection: false, forceNew: true });
      sockets.push(s);
      s.on("connect", () => resolve(s));
      s.on("connect_error", (err) => reject(err));
    });
  }

  function waitFor<E extends keyof ServerToClientEvents>(s: TypedSocket, event: E, timeoutMs = 3000): Promise<Payload<E>> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Rien reçu pour ${String(event)}`)), timeoutMs);
      // Le typage générique de socket.io-client ne permet pas de corréler E et le handler : on passe par once().
      (s.once as (ev: string, fn: (p: Payload<E>) => void) => TypedSocket)(String(event), (payload) => {
        clearTimeout(timer);
        resolve(payload);
      });
    });
  }

  /** Vrai si l'événement n'arrive PAS dans le délai. */
  const silent = (s: TypedSocket, event: keyof ServerToClientEvents, ms = 400) => waitFor(s, event, ms).then(() => false, () => true);
  const book = (token: string, extra: Record<string, unknown> = {}) =>
    call<BookingDTO & ApiErrorBody>("POST", "/api/bookings", token, {
      address: "12 rue de la Préfecture, 06300 Nice", lat: 43.6967, lng: 7.2759, durationHours: 2, ...extra,
    });
  const setStatus = (token: string, id: string, status: string) =>
    call<BookingDTO & ApiErrorBody>("PATCH", `/api/bookings/${id}/status`, token, { status });
  const radarOf = (token: string) => call<AvailableBookingDTO[]>("GET", "/api/cleaner/available-bookings", token);
  const inHours = (h: number) => new Date(Date.now() + h * HOUR).toISOString();

  try {
    console.log("\n🔎 Système");
    const health = await call<{ database: string }>("GET", "/health");
    check(health.status === 200 && health.data.database === "ok", "GET /health → base OK");
    const docs = await call<string>("GET", "/docs/");
    check(docs.status === 200 && docs.data.includes("swagger"), "GET /docs → Swagger");
    const spec = await call<{ paths: Record<string, unknown> }>("GET", "/docs.json");
    check("/api/bookings/{id}/release" in spec.data.paths && "/api/bookings/{id}/messages" in spec.data.paths, "OpenAPI à jour");

    console.log("\n🔐 Authentification");
    const demo = (account: string) => call<AuthResponse>("POST", "/api/auth/demo-login", undefined, { account });
    const [client, claire, nadia, sarah] = await Promise.all([demo("client"), demo("cleaner1"), demo("cleaner2"), demo("cleaner3")]);
    check(client.data.user.role === "CLIENT" && claire.data.user.role === "CLEANER", "Connexions démo");
    const me = await call<UserDTO>("GET", "/api/auth/me", client.data.accessToken);
    check(me.data.email === "client@demo.fr" && !JSON.stringify(me.data).includes("asswordHash"), "GET /me sans donnée sensible");
    const login = await call<AuthResponse>("POST", "/api/auth/login", undefined, { email: "Camille@demo.fr", password: "demo1234" });
    check(login.status === 200, "Connexion par mot de passe");
    const bad = await call<ApiErrorBody>("POST", "/api/auth/login", undefined, { email: "claire@demo.fr", password: "faux" });
    check(bad.status === 401 && bad.data.error.message.includes("incorrect"), "Mauvais mot de passe → 401 en français");
    const reg = await call<AuthResponse>("POST", "/api/auth/register", undefined, {
      email: "nouveau@demo.fr", password: "motdepasse", fullName: "Nouveau Client", phone: "0600000000", role: "CLIENT",
    });
    check(reg.status === 201, "Inscription");
    const refreshed = await call<AuthResponse>("POST", "/api/auth/refresh", undefined, { refreshToken: reg.data.refreshToken });
    check(refreshed.status === 200, "Renouvellement des jetons");
    await call("POST", "/api/auth/logout", undefined, { refreshToken: reg.data.refreshToken });
    const revoked = await call("POST", "/api/auth/refresh", undefined, { refreshToken: refreshed.data.refreshToken });
    check(revoked.status === 401, "Après déconnexion, le refresh token est révoqué");
    check((await call("GET", "/api/bookings")).status === 401, "Sans jeton → 401");

    const tClient = client.data.accessToken;
    const tCamille = login.data.accessToken;
    const tClaire = claire.data.accessToken;
    const tNadia = nadia.data.accessToken;
    const tSarah = sarah.data.accessToken;
    const claireId = claire.data.user.id;
    const nadiaId = nadia.data.user.id;

    console.log("\n📍 Prestataires");
    const nearby = () => call<NearbyCleanerDTO[]>("GET", "/api/cleaners/nearby?lat=43.6967&lng=7.2759&radiusKm=15", tClient);
    const near = await nearby();
    check(near.data.length === 2 && near.data[0]?.userId === claireId, "2 en ligne, triés par distance (Sarah hors ligne exclue)");
    check((await call("GET", "/api/cleaners/nearby?lat=abc&lng=7", tClient)).status === 400, "Coordonnées invalides → 400");
    const profile = await call<CleanerPublicDTO>("GET", `/api/cleaners/${claireId}`, tClient);
    check(profile.data.isFavorite && profile.data.reviews.length > 0 && !("phone" in profile.data), "Fiche publique : avis et favori, sans téléphone");
    await call("PUT", `/api/favorites/${nadiaId}`, tClient);
    check((await call<CleanerCardDTO[]>("GET", "/api/favorites", tClient)).data.length === 2, "Ajout d'un favori");
    await call("DELETE", `/api/favorites/${nadiaId}`, tClient);
    check((await call<CleanerCardDTO[]>("GET", "/api/favorites", tClient)).data.length === 1, "Retrait d'un favori");

    console.log("\n⚡ Demande et double acceptation");
    const [sClient, sClaire, sNadia] = await Promise.all([openSocket(tClient), openSocket(tClaire), openSocket(tNadia)]);
    check(await openSocket("jeton-invalide").then(() => false, () => true), "Socket avec jeton invalide refusé");
    check((await book(tClaire)).status === 403, "Un prestataire ne peut pas commander → 403");
    const requests = Promise.all([waitFor(sClaire, "booking:new_request"), waitFor(sNadia, "booking:new_request")]);
    const created = await book(tClient, { durationHours: 3, options: { ironing: true }, notes: "Digicode 1234", totalPrice: 1 });
    const id = created.data.id;
    check(created.status === 201 && created.data.totalPrice === 95 && created.data.cleanerPayout === 76, "Prix calculé par le serveur (95 €, dont 76 € reversés)");
    check(created.data.payment?.status === "AUTHORIZED" && created.data.timeline.length === 1, "Paiement pré-autorisé, chronologie ouverte");
    const [r1, r2] = await requests;
    check(r1.id === id && r2.id === id && r1.distanceKm < r2.distanceKm, "Demande reçue par les 2 prestataires, avec leur distance");
    const leaked = JSON.stringify([r1, (await radarOf(tNadia)).data]);
    check(!leaked.includes("Dupont") && !leaked.includes("06 98") && !leaked.includes("12 rue") && !leaked.includes("1234"), "Avant acceptation : ni nom, ni téléphone, ni numéro de rue, ni digicode");
    check((await call("GET", `/api/bookings/${id}`, tNadia)).status === 403, "Détail complet refusé avant acceptation → 403");

    await new Promise<void>((resolve) => sClient.emit("booking:join", { bookingId: id }, () => resolve()));
    const acceptedEvt = waitFor(sClient, "booking:accepted");
    const taken = Promise.race([
      waitFor(sClaire, "booking:taken").then((p) => ({ who: claireId, p })),
      waitFor(sNadia, "booking:taken").then((p) => ({ who: nadiaId, p })),
    ]);
    const accept = (token: string, bookingId: string) => call<BookingDTO & ApiErrorBody>("POST", `/api/bookings/${bookingId}/accept`, token);
    const [a1, a2] = await Promise.all([accept(tClaire, id), accept(tNadia, id)]);
    check([a1.status, a2.status].sort().join() === "200,409", "Double acceptation simultanée → un 200 et un 409");
    const win = a1.status === 200
      ? { id: claireId, token: tClaire, socket: sClaire, other: { id: nadiaId, token: tNadia, socket: sNadia } }
      : { id: nadiaId, token: tNadia, socket: sNadia, other: { id: claireId, token: tClaire, socket: sClaire } };
    check((await acceptedEvt).cleanerId === win.id, "Client prévenu de l'acceptation");
    const gone = await taken;
    check(gone.who === win.other.id && gone.p.reason === "accepted", "La demande quitte le radar de l'autre uniquement");
    check(!(await nearby()).data.some((c) => c.userId === win.id), "Un prestataire occupé n'est plus proposé aux clients");

    console.log("\n💬 Messagerie");
    const messageEvt = waitFor(win.socket, "message:new");
    const sent = await call<MessageDTO>("POST", `/api/bookings/${id}/messages`, tClient, { body: "  Bonjour, 3e étage !  " });
    check(sent.status === 201 && (await messageEvt).body === "Bonjour, 3e étage !", "Message reçu en temps réel");
    check((await call("GET", `/api/bookings/${id}/messages`, win.other.token)).status === 403, "Conversation fermée aux tiers → 403");
    check((await call("POST", `/api/bookings/${id}/messages`, tClient, { body: "   " })).status === 400, "Message vide refusé");
    const agenda = await call<PageDTO<BookingSummaryDTO>>("GET", "/api/bookings", win.token);
    check(agenda.data.items.find((b) => b.id === id)?.unreadMessages === 1, "Compteur de messages non lus");
    const readEvt = waitFor(sClient, "message:read");
    await call("POST", `/api/bookings/${id}/messages/read`, win.token);
    check((await readEvt).readerId === win.id, "Accusé de lecture");

    console.log("\n🛰️ GPS");
    const share = (s: TypedSocket) =>
      new Promise<boolean>((resolve) => s.emit("cleaner:update_location", { bookingId: id, lat: 43.697, lng: 7.27 }, (res) => resolve(res.ok)));
    const locEvt = waitFor(sClient, "cleaner:location_updated");
    check((await share(win.socket)) && (await locEvt).lat === 43.697, "Position diffusée au client");
    check(!(await share(win.other.socket)), "Position refusée pour une mission non attribuée");
    await presence.flush();
    const stored = await prisma.cleanerProfile.findUnique({ where: { userId: win.id }, select: { currentLat: true } });
    check(stored?.currentLat === 43.697, "Position enregistrée par lot");

    console.log("\n🔄 Désistement");
    check((await setStatus(win.token, id, "CANCELLED")).status === 409, "Le prestataire ne peut pas annuler la commande du client");
    const requeued = waitFor(sClient, "booking:status_changed");
    const reoffered = waitFor(win.other.socket, "booking:new_request");
    const notReoffered = silent(win.socket, "booking:new_request");
    check((await call("POST", `/api/bookings/${id}/release`, win.token)).status === 204, "POST /release");
    const back = await requeued;
    check(back.status === "PENDING" && back.cleaner === null && back.payment?.status === "AUTHORIZED", "La demande repart en recherche, paiement conservé");
    check((await reoffered).id === id && (await notReoffered), "Proposée à l'autre prestataire, plus à celui qui s'est désisté");
    check((await call("GET", `/api/bookings/${id}`, win.token)).status === 403, "L'ancien prestataire n'a plus accès au dossier");
    const cleaner = win.other;
    check((await accept(cleaner.token, id)).status === 200, "Acceptée par l'autre prestataire");
    check((await call<MessageDTO[]>("GET", `/api/bookings/${id}/messages`, cleaner.token)).data.length === 0, "La conversation précédente reste privée");

    console.log("\n🔁 Machine à états");
    check((await setStatus(cleaner.token, id, "COMPLETED")).status === 409, "ACCEPTED → COMPLETED interdit");
    check((await setStatus(tClient, id, "ON_THE_WAY")).status === 409, "Le client ne fait pas avancer la mission");
    for (const status of ["ON_THE_WAY", "IN_PROGRESS", "COMPLETED"] as const) {
      const evt = waitFor(sClient, "booking:status_changed");
      check((await setStatus(cleaner.token, id, status)).status === 200 && (await evt).status === status, `→ ${status}`);
    }
    const done = await call<BookingDTO>("GET", `/api/bookings/${id}`, tClient);
    check(done.data.payment?.status === "CAPTURED", "Paiement encaissé");
    check(done.data.timeline.map((e) => e.type).join() === "CREATED,ACCEPTED,RELEASED,ACCEPTED,ON_THE_WAY,IN_PROGRESS,COMPLETED", "Chronologie complète");
    check((await setStatus(tClient, id, "CANCELLED")).status === 409, "Mission terminée non annulable");

    console.log("\n⭐ Avis et revenus");
    const before = await call<CleanerStatsDTO>("GET", "/api/cleaner/stats", cleaner.token);
    const reviews = await Promise.all([1, 1].map((rating) => call<ReviewDTO>("POST", "/api/reviews", tClient, { bookingId: id, rating })));
    check(reviews.map((r) => r.status).sort().join() === "201,409", "Double envoi d'un avis → un seul enregistré");
    const after = await call<CleanerStatsDTO>("GET", "/api/cleaner/stats", cleaner.token);
    check(after.data.ratingAvg < before.data.ratingAvg && after.data.ratingCount === before.data.ratingCount + 1, "Note moyenne recalculée");
    check(after.data.week.length === 7 && (after.data.week[6]?.amount ?? 0) >= 76 && after.data.week[6]?.date === today(), "Revenus des 7 derniers jours");
    const seen = new Set<string>();
    let cursor: string | null = null;
    do {
      const page: PageDTO<BookingSummaryDTO> = (await call<PageDTO<BookingSummaryDTO>>("GET", `/api/bookings?scope=past&limit=3${cursor ? `&cursor=${cursor}` : ""}`, tClient)).data;
      page.items.forEach((b) => seen.add(b.id));
      cursor = page.nextCursor;
    } while (cursor);
    check(seen.size === (await prisma.booking.count({ where: { client: { email: "client@demo.fr" }, status: { in: ["COMPLETED", "CANCELLED"] } } })), `Historique paginé sans trou ni doublon (${seen.size})`);

    console.log("\n📡 Attribution par vagues");
    await call("PATCH", "/api/cleaner/availability", tNadia, { isAvailable: true, lat: 43.77, lng: 7.2759 });
    const far = silent(sNadia, "booking:new_request");
    const close = waitFor(sClaire, "booking:new_request");
    const wave = await book(tClient);
    check((await close).id === wave.data.id && (await far), "Vague 1 : à 1 km prévenue, à 8 km non");
    check((await radarOf(tNadia)).data.length === 0, "Le radar applique la même règle");
    await prisma.booking.update({ where: { id: wave.data.id }, data: { dispatchedAt: new Date(Date.now() - 21_000) } });
    const wave2 = waitFor(sNadia, "booking:new_request");
    await dispatcher.start(wave.data.id);
    check((await wave2).id === wave.data.id, "Vague 2 : le prestataire à 8 km est prévenu à son tour");
    check((await radarOf(tNadia)).data[0]?.id === wave.data.id, "Après 20 s, la recherche s'étend à 10 km");
    await call("PATCH", "/api/cleaner/availability", tNadia, { isAvailable: true, serviceRadiusKm: 5 });
    check((await radarOf(tNadia)).data.length === 0, "Le rayon choisi par le prestataire est respecté");
    await call("POST", `/api/bookings/${wave.data.id}/decline`, tClaire);
    check((await radarOf(tClaire)).data.length === 0, "Une demande ignorée disparaît");
    const closedEvt = waitFor(sNadia, "booking:taken");
    const cancelled = await setStatus(tClient, wave.data.id, "CANCELLED");
    check(cancelled.data.payment?.status === "REFUNDED" && (await closedEvt).reason === "cancelled", "Annulation client → remboursée, radars prévenus");
    await call("PATCH", "/api/cleaner/availability", tNadia, { isAvailable: true, lat: 43.7185, lng: 7.2762, serviceRadiusKm: 15 });

    console.log("\n💚 Prestataire préféré");
    const notNadia = silent(sNadia, "booking:new_request");
    const forClaire = waitFor(sClaire, "booking:new_request");
    const preferred = await book(tClient, { preferredCleanerId: claireId });
    check((await forClaire).exclusiveUntil !== null && (await notNadia), "Seule Claire est prévenue");
    const jump = await accept(tNadia, preferred.data.id);
    check(jump.status === 409 && jump.data.error.message.includes("priorité"), "Nadia ne peut pas passer devant");
    const nowNadia = waitFor(sNadia, "booking:new_request");
    await call("POST", `/api/bookings/${preferred.data.id}/decline`, tClaire);
    check((await nowNadia).exclusiveUntil === null, "Claire refuse → la demande s'ouvre aussitôt aux autres");
    await setStatus(tClient, preferred.data.id, "CANCELLED");
    const offline = await book(tClient, { preferredCleanerId: sarah.data.user.id });
    check(offline.status === 409 && offline.data.error.message.includes("Sarah"), "Préféré hors ligne pour une demande immédiate → message clair");

    console.log("\n📅 Agenda et abonnement");
    const slotA = await book(tCamille, { scheduledAt: inHours(26), recurrence: "WEEKLY" });
    check(slotA.data.totalPrice === 45, "Abonnement : remise de 10 %");
    const slotB = await book(tClient, { scheduledAt: inHours(27) });
    const slotC = await book(tClient, { scheduledAt: inHours(29) });
    check((await accept(tNadia, slotA.data.id)).status === 200, "Mission planifiée acceptée");
    check((await accept(tNadia, slotB.data.id)).status === 409, "Créneau qui se chevauche → 409");
    check((await accept(tNadia, slotC.data.id)).status === 200, "Autre créneau le même jour accepté");
    const both = await Promise.all([slotB, await book(tCamille, { scheduledAt: inHours(27.5) })].map((b) => accept(tClaire, b.data.id)));
    check(both.map((r) => r.status).sort().join() === "200,409", "Deux créneaux incompatibles acceptés en même temps → un seul passe");
    const early = await setStatus(tNadia, slotA.data.id, "ON_THE_WAY");
    check(early.status === 409 && early.data.error.message.includes("trop tôt"), "Départ la veille refusé");
    await prisma.booking.update({ where: { id: slotA.data.id }, data: { startsAt: new Date(), scheduledAt: new Date() } });
    const nextOffer = waitFor(sNadia, "booking:new_request");
    for (const status of ["ON_THE_WAY", "IN_PROGRESS", "COMPLETED"]) await setStatus(tNadia, slotA.data.id, status);
    const next = await nextOffer;
    const days = (new Date(next.startsAt).getTime() - Date.now()) / (24 * HOUR);
    check(next.recurrence === "WEEKLY" && days > 6.9 && days < 7.1 && next.exclusiveUntil !== null, "Occurrence suivante créée et proposée en priorité à Nadia");

    console.log("\n⏳ Expiration et sécurité");
    const lonely = await book(reg.data.accessToken);
    await prisma.booking.update({ where: { id: lonely.data.id }, data: { dispatchedAt: new Date(Date.now() - 31 * 60_000) } });
    check((await expireStaleRequests()) === 1, "Demande immédiate sans réponse expirée après 30 min");
    const expired = await call<BookingDTO>("GET", `/api/bookings/${lonely.data.id}`, reg.data.accessToken);
    check(expired.data.payment?.status === "REFUNDED" && expired.data.timeline.at(-1)?.type === "EXPIRED", "Client remboursé, motif visible");
    await call("PATCH", "/api/cleaner/availability", tSarah, { isAvailable: false });
    check((await radarOf(tSarah)).status === 200, "Espace prestataire accessible hors ligne");
    let limited = 0;
    for (let i = 0; i < 12; i += 1) {
      if ((await call("POST", "/api/auth/login", undefined, { email: "claire@demo.fr", password: "faux" })).status === 429) limited += 1;
    }
    check(limited > 0, "Essais de mots de passe en série bloqués → 429");
    await pause(50);

    console.log(`\n✅ Smoke test réussi : ${passed} vérifications.`);
  } finally {
    for (const s of sockets) s.disconnect();
    await server.close();
    removeDb();
  }
}

main()
  .then(() => process.exit(0))
  .catch((err: unknown) => {
    console.error("\n❌", err instanceof Error ? err.message : err);
    process.exit(1);
  });
