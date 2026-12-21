import "dotenv/config";
import { z } from "zod";

const flag = z.enum(["true", "false"]).transform((v) => v === "true");

const envSchema = z
  .object({
    DATABASE_URL: z.string().min(1).default("file:./dev.db"),
    PORT: z.coerce.number().int().positive().default(4000),
    HOST: z.string().default("0.0.0.0"),
    JWT_ACCESS_SECRET: z.string().min(16, "JWT_ACCESS_SECRET doit contenir au moins 16 caractères"),
    JWT_REFRESH_SECRET: z.string().min(16, "JWT_REFRESH_SECRET doit contenir au moins 16 caractères"),
    JWT_ACCESS_TTL: z.string().default("15m"),
    REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(30),
    CORS_ORIGIN: z.string().default("*"),
    /** Tentatives de connexion autorisées par minute et par adresse IP. */
    AUTH_RATE_LIMIT: z.coerce.number().int().positive().default(30),
    /** Connexion en un clic aux comptes de démonstration. */
    DEMO_MODE: flag.optional(),
    /** Fuseau des créneaux, des récurrences et des revenus du jour, quel que soit celui de la machine. */
    TIME_ZONE: z.string().default("Europe/Paris"),
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== "production") return;
    for (const key of ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"] as const) {
      if (env[key].includes("change-me")) {
        ctx.addIssue({ code: "custom", path: [key], message: "Le secret de démonstration est interdit en production" });
      }
    }
  });

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("❌ Configuration invalide :", z.prettifyError(parsed.error));
  console.error("   Copiez apps/api/.env.example vers apps/api/.env (npm run setup le fait pour vous).");
  process.exit(1);
}

process.env.TZ = parsed.data.TIME_ZONE;

export const env = { ...parsed.data, DEMO_MODE: parsed.data.DEMO_MODE ?? parsed.data.NODE_ENV !== "production" };
export type Env = typeof env;
