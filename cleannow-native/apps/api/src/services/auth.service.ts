import bcrypt from "bcryptjs";
import {
  DEMO_ACCOUNTS,
  type AuthResponse,
  type DemoLoginInput,
  type LoginInput,
  type RegisterInput,
  type UserDTO,
} from "@cleannow/shared";
import { prisma } from "../lib/prisma";
import { conflict, notFound, unauthorized } from "../lib/errors";
import { issueTokens, verifyRefreshToken } from "../lib/jwt";
import { toUserDTO, type UserWithProfile } from "../lib/serializers";

const BCRYPT_ROUNDS = 10;

function buildAuthResponse(user: UserWithProfile): AuthResponse {
  return { ...issueTokens(user.id, user.role), user: toUserDTO(user) };
}

export async function register(input: RegisterInput): Promise<AuthResponse> {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw conflict("Un compte existe déjà avec cette adresse e-mail.");
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const user = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      fullName: input.fullName,
      phone: input.phone,
      role: input.role,
      cleanerProfile:
        input.role === "CLEANER"
          ? { create: { bio: "Nouveau prestataire CleanNow.", hourlyRate: 25, isAvailable: false, verified: false } }
          : undefined,
    },
    include: { cleanerProfile: true },
  });
  return buildAuthResponse(user);
}

export async function login(input: LoginInput): Promise<AuthResponse> {
  const user = await prisma.user.findUnique({ where: { email: input.email }, include: { cleanerProfile: true } });
  const valid = user ? await bcrypt.compare(input.password, user.passwordHash) : false;
  if (!user || !valid) throw unauthorized("E-mail ou mot de passe incorrect.");
  return buildAuthResponse(user);
}

export async function demoLogin(input: DemoLoginInput): Promise<AuthResponse> {
  const email = DEMO_ACCOUNTS[input.account];
  const user = await prisma.user.findUnique({ where: { email }, include: { cleanerProfile: true } });
  if (!user) throw notFound("Compte démo introuvable : lancez `npm run setup` pour initialiser la base.");
  return buildAuthResponse(user);
}

export async function refresh(refreshToken: string): Promise<AuthResponse> {
  const claims = verifyRefreshToken(refreshToken);
  const user = await prisma.user.findUnique({ where: { id: claims.sub }, include: { cleanerProfile: true } });
  if (!user) throw unauthorized("Compte introuvable.");
  return buildAuthResponse(user);
}

export async function me(userId: string): Promise<UserDTO> {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { cleanerProfile: true } });
  if (!user) throw unauthorized("Compte introuvable.");
  return toUserDTO(user);
}
