import { SignJWT, jwtVerify } from "jose";
import type { Role } from "@prisma/client";

/**
 * Utilitaires JWT sans dépendance à la base : utilisables dans `proxy.ts`.
 *
 * Un cookie distinct par rôle permet d'être connecté en tant que client dans un
 * onglet et prestataire dans un autre, dans le même navigateur (démo côte à côte).
 * L'interface indique son « espace » via l'en-tête `x-cleannow-space`.
 */
export const SESSION_COOKIE_PREFIX = "cleannow_session_";
export const SPACE_HEADER = "x-cleannow-space";
export type Space = "client" | "cleaner";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export interface SessionPayload {
  sub: string;
  role: Role;
  name: string;
}

const ROLES: readonly Role[] = ["CLIENT", "CLEANER", "ADMIN"];

function getSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.length >= 32) {
    return new TextEncoder().encode(secret);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET doit être défini (32 caractères minimum) en production.");
  }
  // Secret de développement pour que le MVP démarre sans configuration.
  return new TextEncoder().encode("cleannow-dev-only-secret-do-not-use-in-production");
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ role: payload.role, name: payload.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSecret());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret(), { algorithms: ["HS256"] });
    const role = payload.role;
    const name = payload.name;
    if (typeof payload.sub !== "string" || typeof name !== "string") return null;
    if (typeof role !== "string" || !ROLES.includes(role as Role)) return null;
    return { sub: payload.sub, role: role as Role, name };
  } catch {
    return null;
  }
}

export function cookieNameForRole(role: Role): string {
  return `${SESSION_COOKIE_PREFIX}${role.toLowerCase()}`;
}

/** Rôles dont la session est acceptée dans un espace donné, par ordre de priorité. */
export function rolesForSpace(space: Space | null): readonly Role[] {
  if (space === "client") return ["CLIENT", "ADMIN"];
  if (space === "cleaner") return ["CLEANER"];
  return ROLES;
}

export function parseSpace(value: string | null | undefined): Space | null {
  return value === "client" || value === "cleaner" ? value : null;
}

/** Première session valide parmi les cookies acceptés pour l'espace. */
export async function resolveSession(
  readCookie: (name: string) => string | undefined,
  space: Space | null,
): Promise<SessionPayload | null> {
  for (const role of rolesForSpace(space)) {
    const session = await verifySession(readCookie(cookieNameForRole(role)));
    if (session && session.role === role) return session;
  }
  return null;
}

export function homePathForRole(role: Role): string {
  return role === "CLEANER" ? "/cleaner" : "/client";
}
