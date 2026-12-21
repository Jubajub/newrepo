import assert from "node:assert/strict";
import {
  blurLatLng,
  checkTransition,
  clientCanCancel,
  computePrice,
  createBookingSchema,
  dispatchRadiusKm,
  exclusiveUntil,
  formatEuros,
  haversineKm,
  interpolatePath,
  maskAddress,
  nextCleanerStatus,
  nextOccurrence,
  slotsConflict,
} from "./index";

// Haversine : Nice (Promenade) -> Nice (Place Masséna) ≈ 0,7 km ; Nice -> Paris ≈ 686 km
const nice = { lat: 43.6959, lng: 7.2715 };
const massena = { lat: 43.6977, lng: 7.2701 };
const paris = { lat: 48.8566, lng: 2.3522 };
assert.ok(haversineKm(nice, massena) < 1);
assert.ok(Math.abs(haversineKm(nice, paris) - 686) < 10);

// Prix : 3 h + repassage + vitres, immédiat
const p = computePrice({ durationHours: 3, immediate: true, options: { ironing: true, windows: true, suppliesProvided: false } });
assert.equal(p.totalPrice, 75 + 15 + 15 + 5);
assert.equal(p.platformFee, 22);
assert.equal(p.cleanerPayout, 88);
assert.equal(formatEuros(1234.5), "1\u00a0234,50\u00a0€");

// Abonnement : −10 % sur le total, commission recalculée sur le montant remisé
const weekly = computePrice({ durationHours: 2, immediate: false, recurrence: "WEEKLY", options: { ironing: false, windows: false, suppliesProvided: false } });
assert.equal(weekly.totalPrice, 45);
assert.equal(weekly.platformFee, 9);
assert.equal(weekly.lines.at(-1)?.amount, -5);
assert.equal(formatEuros(-5), "−5,00\u00a0€");

// Machine à états
assert.deepEqual(checkTransition("ACCEPTED", "ON_THE_WAY", "CLEANER"), { ok: true });
assert.equal(checkTransition("PENDING", "COMPLETED", "CLEANER").ok, false);
assert.equal(checkTransition("IN_PROGRESS", "CANCELLED", "CLIENT").ok, false);
assert.equal(checkTransition("ON_THE_WAY", "IN_PROGRESS", "CLIENT").ok, false);
assert.equal(clientCanCancel("ACCEPTED"), true);
assert.equal(clientCanCancel("ON_THE_WAY"), false);
assert.equal(checkTransition("ACCEPTED", "CANCELLED", "CLEANER").ok, false, "un prestataire se désiste, il n'annule pas");
assert.equal(checkTransition("ACCEPTED", "PENDING", "CLEANER").ok, true);
assert.equal(checkTransition("IN_PROGRESS", "PENDING", "CLEANER").ok, false);
assert.equal(checkTransition("ACCEPTED", "PENDING", "CLIENT").ok, false);
assert.equal(nextCleanerStatus("IN_PROGRESS"), "COMPLETED");

// Interpolation
const path = interpolatePath(nice, paris, 4);
assert.equal(path.length, 4);
assert.deepEqual(path[3], paris);

// Vagues d'attribution
assert.equal(dispatchRadiusKm(0), 5);
assert.equal(dispatchRadiusKm(19_999), 5);
assert.equal(dispatchRadiusKm(20_000), 10);
assert.equal(dispatchRadiusKm(3_600_000), 25);
assert.equal(exclusiveUntil({ preferredCleanerId: null, dispatchedAt: 0, immediate: true }), null);
assert.equal(exclusiveUntil({ preferredCleanerId: "c", dispatchedAt: 1_000, immediate: true }), 31_000);

// Créneaux : la marge de trajet de 30 min compte dans les deux sens
const H = 3_600_000;
assert.equal(slotsConflict({ start: 0, end: 2 * H }, { start: 2 * H, end: 3 * H }), true);
assert.equal(slotsConflict({ start: 0, end: 2 * H }, { start: 2.5 * H, end: 3 * H }), false);
assert.equal(slotsConflict({ start: 5 * H, end: 6 * H }, { start: 0, end: 4 * H }), false);

// Récurrence : jamais dans le passé
const monday = new Date("2026-01-05T09:00:00.000Z");
assert.equal(nextOccurrence(monday, "WEEKLY", monday).toISOString().slice(0, 10), "2026-01-12");
assert.equal(nextOccurrence(monday, "BIWEEKLY", new Date("2026-02-01T00:00:00Z")).toISOString().slice(0, 10), "2026-02-02");

// L'heure du rendez-vous est conservée au passage à l'heure d'été : 10 h à Paris reste 10 h
process.env.TZ = "Europe/Paris";
const beforeDst = new Date("2026-03-27T09:00:00.000Z");
assert.equal(nextOccurrence(beforeDst, "WEEKLY", beforeDst).toISOString(), "2026-04-03T08:00:00.000Z");

// Anonymisation avant acceptation
assert.equal(maskAddress("12 rue de la Préfecture, 06300 Nice"), "rue de la Préfecture, 06300 Nice");
assert.equal(maskAddress("8 bis quai des États-Unis"), "quai des États-Unis");
assert.equal(maskAddress("5 avenue Jean Médecin"), "avenue Jean Médecin");
assert.equal(maskAddress("Ma position actuelle"), "Ma position actuelle");
assert.deepEqual(blurLatLng({ lat: 43.69674, lng: 7.27591 }), { lat: 43.697, lng: 7.276 });

// Validation Zod
const parsed = createBookingSchema.safeParse({ address: "1 rue de France, Nice", lat: 43.7, lng: 7.26, durationHours: 2 });
assert.ok(parsed.success);
assert.equal(createBookingSchema.safeParse({ address: "x", lat: 100, lng: 7, durationHours: 9 }).success, false);

console.log("✔ @cleannow/shared : tous les tests passent");
