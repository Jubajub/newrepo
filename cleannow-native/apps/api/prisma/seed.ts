import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { computePrice, DEMO_PASSWORD, type BookingOptions } from "@cleannow/shared";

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

interface PastBookingSeed {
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
];

async function main(): Promise<void> {
  console.log("🌱 Réinitialisation des données de démonstration…");
  await prisma.review.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.cleanerProfile.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const client = await prisma.user.create({
    data: { email: "client@demo.fr", passwordHash, fullName: "Julien Dupont", phone: "06 98 76 54 32", role: "CLIENT" },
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
    await prisma.booking.create({
      data: {
        clientId: client.id,
        cleanerId: b.status === "COMPLETED" ? cleanerId : null,
        address: b.address,
        lat: b.lat,
        lng: b.lng,
        scheduledAt,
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
            status: b.status === "COMPLETED" ? "CAPTURED" : "REFUNDED",
            mockIntentId: `pi_mock_${randomUUID().replace(/-/g, "")}`,
            createdAt,
          },
        },
        review: b.review
          ? { create: { authorId: client.id, targetId: cleanerId, rating: b.review.rating, comment: b.review.comment, createdAt: finishedAt } }
          : undefined,
      },
    });
  }

  // Agrégats cohérents avec les données insérées.
  for (const cleanerId of cleanerIds.values()) {
    const [avg, count] = await Promise.all([
      prisma.review.aggregate({ where: { targetId: cleanerId }, _avg: { rating: true } }),
      prisma.booking.count({ where: { cleanerId, status: "COMPLETED" } }),
    ]);
    await prisma.cleanerProfile.update({
      where: { userId: cleanerId },
      data: { ratingAvg: Math.round((avg._avg.rating ?? 0) * 100) / 100, completedJobsCount: count },
    });
  }

  console.log("✔ Seed terminé :");
  console.log(`   • 1 client : client@demo.fr`);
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
