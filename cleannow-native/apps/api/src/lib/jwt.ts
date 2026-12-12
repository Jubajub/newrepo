import jwt, { type SignOptions } from "jsonwebtoken";
import type { AuthTokens, Role } from "@cleannow/shared";
import { ROLES } from "@cleannow/shared";
import { env } from "../config/env";
import { unauthorized } from "./errors";

export interface AccessClaims {
  sub: string;
  role: Role;
  type: "access" | "refresh";
}

function sign(claims: AccessClaims, secret: string, ttl: string): string {
  const options: SignOptions = { expiresIn: ttl as SignOptions["expiresIn"] };
  return jwt.sign({ role: claims.role, type: claims.type }, secret, { ...options, subject: claims.sub });
}

export function issueTokens(userId: string, role: Role): AuthTokens {
  return {
    accessToken: sign({ sub: userId, role, type: "access" }, env.JWT_ACCESS_SECRET, env.JWT_ACCESS_TTL),
    refreshToken: sign({ sub: userId, role, type: "refresh" }, env.JWT_REFRESH_SECRET, env.JWT_REFRESH_TTL),
  };
}

function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

function verify(token: string, secret: string, expected: AccessClaims["type"]): AccessClaims {
  try {
    const payload = jwt.verify(token, secret);
    if (typeof payload === "string" || typeof payload.sub !== "string" || !isRole(payload.role) || payload.type !== expected) {
      throw unauthorized("Jeton invalide.");
    }
    return { sub: payload.sub, role: payload.role, type: expected };
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) throw unauthorized("Session expirée, veuillez vous reconnecter.");
    throw unauthorized("Jeton invalide.");
  }
}

export const verifyAccessToken = (token: string) => verify(token, env.JWT_ACCESS_SECRET, "access");
export const verifyRefreshToken = (token: string) => verify(token, env.JWT_REFRESH_SECRET, "refresh");
