import { PrismaClient } from "@prisma/client";
import { env } from "../config/env";

export const prisma = new PrismaClient({
  log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
});

export type TxClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/** SQLite : le journal WAL permet de lire pendant une écriture. Sans effet sur PostgreSQL. */
export async function prepareDatabase(): Promise<void> {
  if (env.DATABASE_URL.startsWith("file:")) await prisma.$queryRawUnsafe("PRAGMA journal_mode=WAL");
}
