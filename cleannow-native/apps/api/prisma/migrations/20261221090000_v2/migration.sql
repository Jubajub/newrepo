-- DropIndex
DROP INDEX "Review_targetId_idx";

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" DATETIME NOT NULL,
    CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BookingEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookingId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BookingEvent_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BookingDecline" (
    "bookingId" TEXT NOT NULL,
    "cleanerId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("bookingId", "cleanerId"),
    CONSTRAINT "BookingDecline_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BookingDecline_cleanerId_fkey" FOREIGN KEY ("cleanerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Message" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookingId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" DATETIME,
    CONSTRAINT "Message_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Message_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Favorite" (
    "clientId" TEXT NOT NULL,
    "cleanerId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY ("clientId", "cleanerId"),
    CONSTRAINT "Favorite_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Favorite_cleanerId_fkey" FOREIGN KEY ("cleanerId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Booking" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "clientId" TEXT NOT NULL,
    "cleanerId" TEXT,
    "preferredCleanerId" TEXT,
    "address" TEXT NOT NULL,
    "lat" REAL NOT NULL,
    "lng" REAL NOT NULL,
    "scheduledAt" DATETIME,
    "startsAt" DATETIME NOT NULL,
    "endsAt" DATETIME NOT NULL,
    "durationHours" INTEGER NOT NULL,
    "optionsJson" TEXT NOT NULL DEFAULT '{}',
    "notes" TEXT NOT NULL DEFAULT '',
    "recurrence" TEXT NOT NULL DEFAULT 'NONE',
    "totalPrice" REAL NOT NULL,
    "platformFee" REAL NOT NULL,
    "cleanerPayout" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "dispatchedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" DATETIME,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Booking_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Booking_cleanerId_fkey" FOREIGN KEY ("cleanerId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
-- Reprise des données v1 : créneau effectif, début de recherche et date de fin déduits des colonnes existantes.
INSERT INTO "new_Booking" ("address", "cleanerId", "cleanerPayout", "clientId", "createdAt", "durationHours", "id", "lat", "lng", "optionsJson", "platformFee", "scheduledAt", "status", "totalPrice", "updatedAt", "startsAt", "endsAt", "dispatchedAt", "acceptedAt", "completedAt")
SELECT "address", "cleanerId", "cleanerPayout", "clientId", "createdAt", "durationHours", "id", "lat", "lng", "optionsJson", "platformFee", "scheduledAt", "status", "totalPrice", "updatedAt",
    COALESCE("scheduledAt", "createdAt"),
    COALESCE("scheduledAt", "createdAt") + "durationHours" * 3600000,
    "createdAt",
    CASE WHEN "cleanerId" IS NOT NULL THEN "createdAt" END,
    CASE WHEN "status" = 'COMPLETED' THEN "updatedAt" END
FROM "Booking";
DROP TABLE "Booking";
ALTER TABLE "new_Booking" RENAME TO "Booking";
CREATE INDEX "Booking_clientId_startsAt_idx" ON "Booking"("clientId", "startsAt");
CREATE INDEX "Booking_cleanerId_status_startsAt_idx" ON "Booking"("cleanerId", "status", "startsAt");
CREATE INDEX "Booking_cleanerId_completedAt_idx" ON "Booking"("cleanerId", "completedAt");
CREATE INDEX "Booking_status_lat_lng_idx" ON "Booking"("status", "lat", "lng");
CREATE TABLE "new_CleanerProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "bio" TEXT NOT NULL DEFAULT '',
    "hourlyRate" REAL NOT NULL DEFAULT 25,
    "isAvailable" BOOLEAN NOT NULL DEFAULT false,
    "serviceRadiusKm" INTEGER NOT NULL DEFAULT 15,
    "currentLat" REAL,
    "currentLng" REAL,
    "ratingAvg" REAL NOT NULL DEFAULT 0,
    "ratingCount" INTEGER NOT NULL DEFAULT 0,
    "completedJobsCount" INTEGER NOT NULL DEFAULT 0,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "lastAcceptAt" DATETIME,
    CONSTRAINT "CleanerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_CleanerProfile" ("bio", "completedJobsCount", "currentLat", "currentLng", "hourlyRate", "id", "isAvailable", "ratingAvg", "userId", "verified", "ratingCount")
SELECT "bio", "completedJobsCount", "currentLat", "currentLng", "hourlyRate", "id", "isAvailable", "ratingAvg", "userId", "verified",
    (SELECT COUNT(*) FROM "Review" r WHERE r."targetId" = "CleanerProfile"."userId")
FROM "CleanerProfile";
DROP TABLE "CleanerProfile";
ALTER TABLE "new_CleanerProfile" RENAME TO "CleanerProfile";
CREATE UNIQUE INDEX "CleanerProfile_userId_key" ON "CleanerProfile"("userId");
CREATE INDEX "CleanerProfile_isAvailable_idx" ON "CleanerProfile"("isAvailable");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE INDEX "BookingEvent_bookingId_createdAt_idx" ON "BookingEvent"("bookingId", "createdAt");

-- CreateIndex
CREATE INDEX "BookingDecline_cleanerId_idx" ON "BookingDecline"("cleanerId");

-- CreateIndex
CREATE INDEX "Message_bookingId_createdAt_idx" ON "Message"("bookingId", "createdAt");

-- CreateIndex
CREATE INDEX "Message_bookingId_readAt_idx" ON "Message"("bookingId", "readAt");

-- CreateIndex
CREATE INDEX "Review_targetId_createdAt_idx" ON "Review"("targetId", "createdAt");

-- Chronologie des réservations antérieures : seules la création et l'issue sont connues.
INSERT INTO "BookingEvent" ("id", "bookingId", "type", "createdAt")
SELECT lower(hex(randomblob(12))), "id", 'CREATED', "createdAt" FROM "Booking";
INSERT INTO "BookingEvent" ("id", "bookingId", "type", "createdAt")
SELECT lower(hex(randomblob(12))), "id", "status", "updatedAt" FROM "Booking" WHERE "status" <> 'PENDING';
