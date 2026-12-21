import {
  DEMO_ACCOUNTS,
  type AuthResponse,
  type DemoLoginInput,
  type LoginInput,
  type RegisterInput,
  type UserDTO,
} from "@cleannow/shared";
import { env } from "../config/env";
import { conflict, forbidden, notFound, unauthorized } from "../lib/errors";
import { issueTokens, verifyRefreshToken } from "../lib/jwt";
import { hashPassword, verifyPassword } from "../lib/password";
import { prisma } from "../lib/prisma";
import { toUserDTO, userSelect, type UserRow } from "../lib/serializers";

/** Comparé quand l'e-mail est inconnu : la réponse prend le même temps et ne révèle pas les comptes existants. */
const DUMMY_HASH = "$2b$10$T3.YywO6wHsQyBPo0bAYsuzi28po./kaJm9RkahE9IE33u8ctns7W";

const sessionExpiry = (): Date => new Date(Date.now() + env.REFRESH_TTL_DAYS * 86_400_000);

async function openSession(user: UserRow): Promise<AuthResponse> {
  const session = await prisma.session.create({ data: { userId: user.id, expiresAt: sessionExpiry() }, select: { id: true } });
  return { ...issueTokens(user.id, user.role, session.id), user: toUserDTO(user) };
}

export async function register(input: RegisterInput): Promise<AuthResponse> {
  const existing = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (existing) throw conflict("Un compte existe déjà avec cette adresse e-mail.");
  const { password, ...profile } = input;
  const user = await prisma.user.create({
    data: {
      ...profile,
      passwordHash: await hashPassword(password),
      cleanerProfile: input.role === "CLEANER" ? { create: { bio: "Nouveau prestataire CleanNow." } } : undefined,
    },
    select: userSelect,
  });
  return openSession(user);
}

export async function login(input: LoginInput): Promise<AuthResponse> {
  const found = await prisma.user.findUnique({ where: { email: input.email }, select: { ...userSelect, passwordHash: true } });
  const valid = await verifyPassword(input.password, found?.passwordHash ?? DUMMY_HASH);
  if (!found || !valid) throw unauthorized("E-mail ou mot de passe incorrect.");
  const { passwordHash: _hash, ...user } = found;
  return openSession(user);
}

export async function demoLogin(input: DemoLoginInput): Promise<AuthResponse> {
  if (!env.DEMO_MODE) throw forbidden("Les comptes de démonstration sont désactivés sur ce serveur.");
  const user = await prisma.user.findUnique({ where: { email: DEMO_ACCOUNTS[input.account] }, select: userSelect });
  if (!user) throw notFound("Compte démo introuvable : lancez `npm run setup` pour initialiser la base.");
  return openSession(user);
}

export async function refresh(refreshToken: string): Promise<AuthResponse> {
  const { sid, sub } = verifyRefreshToken(refreshToken);
  // Prolonge la session si elle existe encore ; une session révoquée ne modifie aucune ligne.
  const extended = await prisma.session.updateMany({
    where: { id: sid, userId: sub, expiresAt: { gt: new Date() } },
    data: { expiresAt: sessionExpiry() },
  });
  if (extended.count === 0) throw unauthorized("Session expirée, veuillez vous reconnecter.");
  const user = await prisma.user.findUnique({ where: { id: sub }, select: userSelect });
  if (!user) throw unauthorized("Compte introuvable.");
  return { ...issueTokens(user.id, user.role, sid), user: toUserDTO(user) };
}

export async function logout(refreshToken: string): Promise<void> {
  const { sid } = verifyRefreshToken(refreshToken);
  await prisma.session.deleteMany({ where: { id: sid } });
}

export async function purgeExpiredSessions(): Promise<void> {
  await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
}

export async function me(userId: string): Promise<UserDTO> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: userSelect });
  if (!user) throw unauthorized("Compte introuvable.");
  return toUserDTO(user);
}
