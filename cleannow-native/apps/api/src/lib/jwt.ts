import jwt, { type SignOptions } from "jsonwebtoken";
import { ROLES, type AuthTokens, type Role } from "@cleannow/shared";
import { env } from "../config/env";
import { unauthorized } from "./errors";

export interface AccessClaims {
  sub: string;
  role: Role;
}

export interface RefreshClaims extends AccessClaims {
  /** Session en base : la supprimer révoque le jeton. */
  sid: string;
}

export function issueTokens(userId: string, role: Role, sessionId: string): AuthTokens {
  return {
    accessToken: jwt.sign({ role, type: "access" }, env.JWT_ACCESS_SECRET, {
      expiresIn: env.JWT_ACCESS_TTL as SignOptions["expiresIn"],
      subject: userId,
    }),
    refreshToken: jwt.sign({ role, type: "refresh", sid: sessionId }, env.JWT_REFRESH_SECRET, {
      expiresIn: `${env.REFRESH_TTL_DAYS}d`,
      subject: userId,
    }),
  };
}

function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

function verify(token: string, secret: string, expected: "access" | "refresh"): AccessClaims & { sid: unknown } {
  let payload: string | jwt.JwtPayload;
  try {
    payload = jwt.verify(token, secret);
  } catch (err) {
    throw unauthorized(err instanceof jwt.TokenExpiredError ? "Session expirée, veuillez vous reconnecter." : "Jeton invalide.");
  }
  if (typeof payload === "string" || typeof payload.sub !== "string" || !isRole(payload.role) || payload.type !== expected) {
    throw unauthorized("Jeton invalide.");
  }
  return { sub: payload.sub, role: payload.role, sid: payload.sid as unknown };
}

export function verifyAccessToken(token: string): AccessClaims {
  const { sub, role } = verify(token, env.JWT_ACCESS_SECRET, "access");
  return { sub, role };
}

export function verifyRefreshToken(token: string): RefreshClaims {
  const { sub, role, sid } = verify(token, env.JWT_REFRESH_SECRET, "refresh");
  if (typeof sid !== "string") throw unauthorized("Jeton invalide.");
  return { sub, role, sid };
}
