import assert from "node:assert/strict";
import {
  checkTransition,
  clientCanCancel,
  computePrice,
  createBookingSchema,
  formatEuros,
  haversineKm,
  interpolatePath,
  nextCleanerStatus,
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
assert.equal(formatEuros(1234.5), "1 234,50 €");

// Machine à états
assert.deepEqual(checkTransition("ACCEPTED", "ON_THE_WAY", "CLEANER"), { ok: true });
assert.equal(checkTransition("PENDING", "COMPLETED", "CLEANER").ok, false);
assert.equal(checkTransition("IN_PROGRESS", "CANCELLED", "CLIENT").ok, false);
assert.equal(checkTransition("ON_THE_WAY", "IN_PROGRESS", "CLIENT").ok, false);
assert.equal(clientCanCancel("ACCEPTED"), true);
assert.equal(clientCanCancel("ON_THE_WAY"), false);
assert.equal(nextCleanerStatus("IN_PROGRESS"), "COMPLETED");

// Interpolation
const path = interpolatePath(nice, paris, 4);
assert.equal(path.length, 4);
assert.deepEqual(path[3], paris);

// Validation Zod
const parsed = createBookingSchema.safeParse({ address: "1 rue de France, Nice", lat: 43.7, lng: 7.26, durationHours: 2 });
assert.ok(parsed.success);
assert.equal(createBookingSchema.safeParse({ address: "x", lat: 100, lng: 7, durationHours: 9 }).success, false);

console.log("✔ @cleannow/shared : tous les tests passent");
