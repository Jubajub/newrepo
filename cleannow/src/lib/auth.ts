import "server-only";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import type { Role, User } from "@prisma/client";
import { prisma } from "./prisma";
import { ApiError } from "./http";
import {
  cookieNameForRole,
  parseSpace,
  resolveSession,
  rolesForSpace,
  SESSION_MAX_AGE_SECONDS,
  signSession,
  SPACE_HEADER,
  type Space,
} from "./session-token";

const BCRYPT_ROUNDS = 10;

export type SessionUser = Pick<User, "id" | "email" | "fullName" | "phone" | "role">;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/** Crée le JWT et le dépose dans un cookie HTTP-only. */
export async function startSession(user: SessionUser): Promise<void> {
  const token = await signSession({ sub: user.id, role: user.role, name: user.fullName });
  const store = await cookies();
  store.set(cookieNameForRole(user.role), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

async function currentSpace(): Promise<Space | null> {
  return parseSpace((await headers()).get(SPACE_HEADER));
}

/** Déconnecte l'espace courant (ou toutes les sessions si aucun espace). */
export async function endSession(): Promise<void> {
  const store = await cookies();
  for (const role of rolesForSpace(await currentSpace())) {
    store.delete(cookieNameForRole(role));
  }
}

/** Utilisateur courant (vérifié en base), ou null. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const payload = await resolveSession((name) => store.get(name)?.value, await currentSpace());
  if (!payload) return null;
  return prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true, fullName: true, phone: true, role: true },
  });
}

/** Exige une session valide et, si précisé, l'un des rôles autorisés. */
export async function requireUser(...roles: Role[]): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new ApiError(401, "Vous devez être connecté.");
  }
  if (roles.length > 0 && !roles.includes(user.role)) {
    throw new ApiError(403, "Accès refusé pour votre rôle.");
  }
  return user;
}
