/**
 * Données de démonstration CleanNow (Lyon).
 * Lancer avec : npm run db:seed
 */
import { PrismaClient, type BookingStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { computePrice } from "../src/lib/pricing";
import type { BookingOptions } from "../src/lib/options";

const prisma = new PrismaClient();

export const DEMO_PASSWORD = "demo1234";

interface CleanerSeed {
  email: string;
  fullName: string;
  phone: string;
  bio: string;
  lat: number;
  lng: number;
  isAvailable: boolean;
  verified: boolean;
}

const CLEANERS: CleanerSeed[] = [
  {
    email: "prestataire.a@cleannow.fr",
    fullName: "Amina Benali",
    phone: "06 11 22 33 44",
    bio: "5 ans d'expérience, minutieuse et ponctuelle. Spécialiste du repassage.",
    lat: 45.7676,
    lng: 4.8344, // Hôtel de Ville
    isAvailable: true,
    verified: true,
  },
  {
    email: "prestataire.b@cleannow.fr",
    fullName: "Julien Moreau",
    phone: "06 55 66 77 88",
    bio: "Rapide et efficace, j'apporte mes produits écologiques.",
    lat: 45.7485,
    lng: 4.8467, // Guillotière
    isAvailable: true,
    verified: true,
  },
  {
    email: "prestataire.c@cleannow.fr",
    fullName: "Sofia Lopes",
    phone: "06 99 88 77 66",
    bio: "Nettoyage en profondeur, vitres et finitions impeccables.",
    lat: 45.7705,
    lng: 4.8635, // Brotteaux
    isAvailable: false,
    verified: false,
  },
];

interface HistorySeed {
  cleanerIndex: number;
  daysAgo: number;
  address: string;
  lat: number;
  lng: number;
  durationHours: number;
  options: BookingOptions;
  status: Extract<BookingStatus, "COMPLETED" | "CANCELLED">;
  review?: { rating: number; comment: string };
}

const HISTORY: HistorySeed[] = [
  {
    cleanerIndex: 0,
    daysAgo: 12,
    address: "12 Rue de la République, 69002 Lyon",
    lat: 45.7606,
    lng: 4.8358,
    durationHours: 3,
    options: { ironing: true, windows: false, suppliesProvided: false },
    status: "COMPLETED",
    review: { rating: 5, comment: "Travail impeccable, Amina est adorable !" },
  },
  {
    cleanerIndex: 1,
    daysAgo: 8,
    address: "12 Rue de la République, 69002 Lyon",
    lat: 45.7606,
    lng: 4.8358,
    durationHours: 2,
    options: { ironing: false, windows: true, suppliesProvided: true },
    status: "COMPLETED",
    review: { rating: 4, comment: "Très bien, un peu de retard à l'arrivée." },
  },
  {
    cleanerIndex: 0,
    daysAgo: 4,
    address: "12 Rue de la République, 69002 Lyon",
    lat: 45.7606,
    lng: 4.8358,
    durationHours: 4,
    options: { ironing: true, windows: true, suppliesProvided: false },
    status: "COMPLETED",
    review: { rating: 5, comment: "Toujours parfait, je recommande." },
  },
  {
    cleanerIndex: 2,
    daysAgo: 2,
    address: "12 Rue de la République, 69002 Lyon",
    lat: 45.7606,
    lng: 4.8358,
    durationHours: 2,
    options: { ironing: false, windows: false, suppliesProvided: false },
    status: "COMPLETED",
    review: { rating: 4, comment: "Bon travail sur les vitres." },
  },
  {
    cleanerIndex: 1,
    daysAgo: 1,
    address: "12 Rue de la République, 69002 Lyon",
    lat: 45.7606,
    lng: 4.8358,
    durationHours: 2,
    options: { ironing: false, windows: false, suppliesProvided: false },
    status: "CANCELLED",
  },
];

async function main(): Promise<void> {
  console.log("🧹 Nettoyage de la base…");
  await prisma.review.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.cleanerProfile.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const client = await prisma.user.create({
    data: {
      email: "client@cleannow.fr",
      passwordHash,
      fullName: "Claire Dupont",
      phone: "06 12 34 56 78",
      role: "CLIENT",
    },
  });

  await prisma.user.create({
    data: {
      email: "admin@cleannow.fr",
      passwordHash,
      fullName: "Admin CleanNow",
      role: "ADMIN",
    },
  });

  const cleaners = [];
  for (const c of CLEANERS) {
    const user = await prisma.user.create({
      data: {
        email: c.email,
        passwordHash,
        fullName: c.fullName,
        phone: c.phone,
        role: "CLEANER",
        cleaner: {
          create: {
            bio: c.bio,
            hourlyRate: 25,
            isAvailable: c.isAvailable,
            currentLat: c.lat,
            currentLng: c.lng,
            verified: c.verified,
          },
        },
      },
    });
    cleaners.push(user);
  }

  for (const [index, h] of HISTORY.entries()) {
    const cleaner = cleaners[h.cleanerIndex];
    if (!cleaner) throw new Error(`Prestataire ${h.cleanerIndex} introuvable`);
    const price = computePrice(h.durationHours, h.options);
    const date = new Date(Date.now() - h.daysAgo * 24 * 60 * 60 * 1000);
    await prisma.booking.create({
      data: {
        clientId: client.id,
        cleanerId: h.status === "COMPLETED" ? cleaner.id : null,
        address: h.address,
        lat: h.lat,
        lng: h.lng,
        durationHours: h.durationHours,
        options: h.options,
        totalPrice: price.totalPrice,
        platformFee: price.platformFee,
        cleanerPayout: price.cleanerPayout,
        status: h.status,
        createdAt: date,
        updatedAt: date,
        payment: {
          create: {
            amount: price.totalPrice,
            status: h.status === "COMPLETED" ? "CAPTURED" : "REFUNDED",
            mockIntentId: `pi_mock_seed_${index.toString().padStart(4, "0")}`,
            createdAt: date,
          },
        },
        ...(h.review
          ? {
              review: {
                create: {
                  authorId: client.id,
                  targetId: cleaner.id,
                  rating: h.review.rating,
                  comment: h.review.comment,
                  createdAt: date,
                },
              },
            }
          : {}),
      },
    });
  }

  // Recalcul des statistiques des prestataires à partir de l'historique.
  for (const cleaner of cleaners) {
    const [agg, completed] = await Promise.all([
      prisma.review.aggregate({ where: { targetId: cleaner.id }, _avg: { rating: true } }),
      prisma.booking.count({ where: { cleanerId: cleaner.id, status: "COMPLETED" } }),
    ]);
    await prisma.cleanerProfile.update({
      where: { userId: cleaner.id },
      data: {
        ratingAvg: Math.round((agg._avg.rating ?? 0) * 100) / 100,
        completedJobsCount: completed,
      },
    });
  }

  console.log("✅ Données de démonstration créées :");
  console.log(`   Client        : client@cleannow.fr / ${DEMO_PASSWORD}`);
  console.log(`   Prestataire A : prestataire.a@cleannow.fr / ${DEMO_PASSWORD}`);
  console.log(`   Prestataire B : prestataire.b@cleannow.fr / ${DEMO_PASSWORD}`);
  console.log(`   Prestataire C : prestataire.c@cleannow.fr / ${DEMO_PASSWORD} (hors ligne)`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
