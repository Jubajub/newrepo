import { rateLimit } from "express-rate-limit";
import type { ApiErrorBody } from "@cleannow/shared";
import { env } from "../config/env";

const body: ApiErrorBody = {
  error: { code: "TOO_MANY_REQUESTS", message: "Trop de tentatives. Patientez une minute avant de réessayer." },
};

/** Freine les essais de mots de passe en série. */
export const authLimiter = rateLimit({
  windowMs: 60_000,
  limit: env.AUTH_RATE_LIMIT,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: body,
});
