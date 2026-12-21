import { randomUUID } from "node:crypto";
import { hash } from "@node-rs/bcrypt";
import { PrismaClient } from "@prisma/client";
import { computePrice, DEMO_PASSWORD, type BookingOptions } from "@cleannow/shared";

process.env.TZ = process.env.TIME_ZONE ?? "Europe/Paris";

const prisma = new PrismaClient();

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

interface CleanerSeed {
  email: string;
  fullName: string;
  phone: string;
  bio: string;
  hourlyRate: number;
  isAvailable: boolean;
  lat: number;
  lng: number;
  verified: boolean;
}

const CLEANERS: CleanerSeed[] = [
  {
    email: "claire@demo.fr",
    fullName: "Claire Martin",
    phone: "06 11 22 33 44",
    bio: "8 ans d'expérience, spécialiste du repassage et des appartements anciens.",
    hourlyRate: 26,
    isAvailable: true,
    lat: 43.6951,
    lng: 7.2627,
    verified: true,
  },
  {
    email: "nadia@demo.fr",
    fullName: "Nadia Benali",
    phone: "06 55 66 77 88",
    bio: "Ménage écologique, produits naturels fournis sur demande.",
    hourlyRate: 25,
    isAvailable: true,
    lat: 43.7185,
    lng: 7.2762,
    verified: true,
  },
  {
    email: "sarah@demo.fr",
    fullName: "Sarah Lefèvre",
    phone: "07 12 34 56 78",
    bio: "Disponible en soirée, vitres et grands nettoyages.",
    hourlyRate: 24,
    isAvailable: false,
    lat: 43.6995,
    lng: 7.2853,
    verified: false,
  },
];

const NO_OPTION: BookingOptions = { ironing: false, windows: false, suppliesProvided: false };

interface PastBookingSeed {
  client?: "camille";
  cleanerEmail: string;
  address: string;
  lat: number;
  lng: number;
  durationHours: number;
  options: BookingOptions;
  ageMs: number;
  status: "COMPLETED" | "CANCELLED";
  review?: { rating: number; comment: string };
}

const CLIENT_HOME = { address: "12 rue de la Préfecture, 06300 Nice", lat: 43.6967, lng: 7.2759 };

const PAST_BOOKINGS: PastBookingSeed[] = [
  {
    cleanerEmail: "claire@demo.fr",
    ...CLIENT_HOME,
    durationHours: 3,
    options: { ironing: true, windows: false, suppliesProvided: false },
    ageMs: 2 * HOUR,
    status: "COMPLETED",
    review: { rating: 5, comment: "Impeccable, très soigneuse et ponctuelle !" },
  },
  {
    cleanerEmail: "claire@demo.fr",
    address: "5 avenue Jean Médecin, 06000 Nice",
    lat: 43.7009,
    lng: 7.2683,
    durationHours: 2,
    options: { ironing: false, windows: true, suppliesProvided: true },
    ageMs: 6 * DAY,
    status: "COMPLETED",
    review: { rating: 4, comment: "Très bon travail, vitres parfaites." },
  },
  {
    cleanerEmail: "nadia@demo.fr",
    ...CLIENT_HOME,
    durationHours: 4,
    options: { ironing: false, windows: true, suppliesProvided: true },
    ageMs: 12 * DAY,
    status: "COMPLETED",
    review: { rating: 5, comment: "Super prestation, produits écologiques appréciés." },
  },
  {
    cleanerEmail: "nadia@demo.fr",
    address: "30 boulevard de Cimiez, 06000 Nice",
    lat: 43.7128,
    lng: 7.2724,
    durationHours: 2,
    options: { ironing: false, windows: false, suppliesProvided: false },
    ageMs: 20 * DAY,
    status: "COMPLETED",
  },
  {
    cleanerEmail: "sarah@demo.fr",
    ...CLIENT_HOME,
    durationHours: 2,
    options: { ironing: false, windows: true, suppliesProvided: false },
    ageMs: 30 * DAY,
    status: "COMPLETED",
    review: { rating: 4, comment: "Efficace et agréable." },
  },
  {
    cleanerEmail: "sarah@demo.fr",
    address: "8 quai des États-Unis, 06300 Nice",
    lat: 43.6942,
    lng: 7.2726,
    durationHours: 1,
    options: { ironing: false, windows: false, suppliesProvided: false },
    ageMs: 3 * DAY,
    status: "CANCELLED",
  },
  // Semaine de Claire : alimente le graphique des revenus.
  { cleanerEmail: "claire@demo.fr", client: "camille", address: "3 rue Bonaparte, 06300 Nice", lat: 43.6999, lng: 7.2821, durationHours: 2, options: NO_OPTION, ageMs: 1 * DAY, status: "COMPLETED", review: { rating: 5, comment: "Rapide et discrète, je recommande." } },
  { cleanerEmail: "claire@demo.fr", client: "camille", address: "18 rue Gioffredo, 06000 Nice", lat: 43.6989, lng: 7.2731, durationHours: 4, options: { ironing: true, windows: true, suppliesProvided: false }, ageMs: 2 * DAY, status: "COMPLETED" },
  { cleanerEmail: "claire@demo.fr", client: "camille", address: "44 boulevard Victor Hugo, 06000 Nice", lat: 43.6988, lng: 7.2605, durationHours: 1, options: NO_OPTION, ageMs: 3 * DAY, status: "COMPLETED" },
  { cleanerEmail: "claire@demo.fr", client: "camille", address: "3 rue Bonaparte, 06300 Nice", lat: 43.6999, lng: 7.2821, durationHours: 3, options: NO_OPTION, ageMs: 5 * DAY, status: "COMPLETED", review: { rating: 5, comment: "Toujours aussi bien." } },
];

/** Mission hebdomadaire déjà acceptée pour après-demain 10 h : remplit l'agenda sans gêner une commande immédiate. */
async function seedPlannedMission(clientId: string, cleanerId: string | undefined): Promise<void> {
  if (!cleanerId) return;
  const startsAt = new Date();
  startsAt.setDate(startsAt.getDate() + 2);
  startsAt.setHours(10, 0, 0, 0);
  const durationHours = 3;
  const price = computePrice({ durationHours, options: NO_OPTION, immediate: false, recurrence: "WEEKLY" });
  await prisma.booking.create({
    data: {
      clientId,
      cleanerId,
      preferredCleanerId: cleanerId,
      address: "3 rue Bonaparte, 06300 Nice",
      lat: 43.6999,
      lng: 7.2821,
      scheduledAt: startsAt,
      startsAt,
      endsAt: new Date(startsAt.getTime() + durationHours * HOUR),
      durationHours,
      optionsJson: JSON.stringify(NO_OPTION),
      notes: "Code de l'immeuble : 24B7. Le chat ne doit pas sortir.",
      recurrence: "WEEKLY",
      totalPrice: price.totalPrice,
      platformFee: price.platformFee,
      cleanerPayout: price.cleanerPayout,
      status: "ACCEPTED",
      acceptedAt: new Date(),
      payment: { create: { amount: price.totalPrice, status: "AUTHORIZED", mockIntentId: `pi_mock_${randomUUID().replace(/-/g, "")}` } },
      events: { create: [{ type: "CREATED", createdAt: new Date(Date.now() - HOUR) }, { type: "ACCEPTED" }] },
    },
  });
}

async function main(): Promise<void> {
  // Lancé par `npm run setup` : ne jamais effacer une base déjà utilisée.
  if (process.argv.includes("--if-empty") && (await prisma.user.count()) > 0) {
    console.log("✔ Base déjà remplie, données conservées (npm run db:seed pour revenir à la démo).");
    return;
  }
  console.log("🌱 Réinitialisation des données de démonstration…");
  await prisma.favorite.deleteMany();
  await prisma.review.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.cleanerProfile.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await hash(DEMO_PASSWORD, { cost: 10 });

  const client = await prisma.user.create({
    data: { email: "client@demo.fr", passwordHash, fullName: "Julien Dupont", phone: "06 98 76 54 32", role: "CLIENT" },
  });

  const camille = await prisma.user.create({
    data: { email: "camille@demo.fr", passwordHash, fullName: "Camille Roux", phone: "06 20 30 40 50", role: "CLIENT" },
  });

  const cleanerIds = new Map<string, string>();
  for (const c of CLEANERS) {
    const user = await prisma.user.create({
      data: {
        email: c.email,
        passwordHash,
        fullName: c.fullName,
        phone: c.phone,
        role: "CLEANER",
        cleanerProfile: {
          create: {
            bio: c.bio,
            hourlyRate: c.hourlyRate,
            isAvailable: c.isAvailable,
            currentLat: c.lat,
            currentLng: c.lng,
            verified: c.verified,
          },
        },
      },
    });
    cleanerIds.set(c.email, user.id);
  }

  const now = Date.now();
  for (const b of PAST_BOOKINGS) {
    const cleanerId = cleanerIds.get(b.cleanerEmail);
    if (!cleanerId) throw new Error(`Prestataire inconnu : ${b.cleanerEmail}`);
    const price = computePrice({ durationHours: b.durationHours, options: b.options, immediate: false });
    const createdAt = new Date(now - b.ageMs - b.durationHours * HOUR - DAY);
    const scheduledAt = new Date(now - b.ageMs - b.durationHours * HOUR);
    const finishedAt = new Date(now - b.ageMs);
    const clientId = b.client === "camille" ? camille.id : client.id;
    const completed = b.status === "COMPLETED";
    await prisma.booking.create({
      data: {
        clientId,
        cleanerId: completed ? cleanerId : null,
        address: b.address,
        lat: b.lat,
        lng: b.lng,
        scheduledAt,
        startsAt: scheduledAt,
        endsAt: finishedAt,
        dispatchedAt: createdAt,
        acceptedAt: completed ? new Date(createdAt.getTime() + 2 * 60_000) : null,
        completedAt: completed ? finishedAt : null,
        durationHours: b.durationHours,
        optionsJson: JSON.stringify(b.options),
        totalPrice: price.totalPrice,
        platformFee: price.platformFee,
        cleanerPayout: price.cleanerPayout,
        status: b.status,
        createdAt,
        updatedAt: finishedAt,
        payment: {
          create: {
            amount: price.totalPrice,
            status: completed ? "CAPTURED" : "REFUNDED",
            mockIntentId: `pi_mock_${randomUUID().replace(/-/g, "")}`,
            createdAt,
          },
        },
        review: b.review
          ? { create: { authorId: clientId, targetId: cleanerId, rating: b.review.rating, comment: b.review.comment, createdAt: finishedAt } }
          : undefined,
        events: {
          create: completed
            ? [
                { type: "CREATED", createdAt },
                { type: "ACCEPTED", createdAt: new Date(createdAt.getTime() + 2 * 60_000) },
                { type: "ON_THE_WAY", createdAt: new Date(scheduledAt.getTime() - 15 * 60_000) },
                { type: "IN_PROGRESS", createdAt: scheduledAt },
                { type: "COMPLETED", createdAt: finishedAt },
              ]
            : [
                { type: "CREATED", createdAt },
                { type: "CANCELLED", createdAt: finishedAt },
              ],
        },
      },
    });
  }

  await seedPlannedMission(camille.id, cleanerIds.get("claire@demo.fr"));
  const claireId = cleanerIds.get("claire@demo.fr");
  if (claireId) await prisma.favorite.create({ data: { clientId: client.id, cleanerId: claireId } });

  // Agrégats cohérents avec les données insérées.
  for (const cleanerId of cleanerIds.values()) {
    const [avg, count] = await Promise.all([
      prisma.review.aggregate({ where: { targetId: cleanerId }, _avg: { rating: true }, _count: true }),
      prisma.booking.count({ where: { cleanerId, status: "COMPLETED" } }),
    ]);
    await prisma.cleanerProfile.update({
      where: { userId: cleanerId },
      data: { ratingAvg: Math.round((avg._avg.rating ?? 0) * 100) / 100, ratingCount: avg._count, completedJobsCount: count },
    });
  }

  console.log("✔ Seed terminé :");
  console.log(`   • 2 clients : client@demo.fr, camille@demo.fr`);
  console.log(`   • 3 prestataires à Nice : ${CLEANERS.map((c) => c.email).join(", ")}`);
  console.log(`   • ${PAST_BOOKINGS.length} missions passées, ${PAST_BOOKINGS.filter((b) => b.review).length} avis`);
  console.log(`   • Mot de passe commun : ${DEMO_PASSWORD}`);
}

main()
  .catch((err: unknown) => {
    console.error("❌ Échec du seed :", err);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
