import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, handleError, ok, parseBody } from "@/lib/http";
import { hashPassword, startSession } from "@/lib/auth";
import { registerSchema } from "@/lib/validation";
import { DEMO_CITY, randomPointAround } from "@/lib/geo";
import type { MeDTO } from "@/lib/dto";

export async function POST(request: Request) {
  try {
    const input = await parseBody(request, registerSchema);
    const passwordHash = await hashPassword(input.password);
    const start = randomPointAround(DEMO_CITY, 3);
    let user;
    try {
      user = await prisma.user.create({
        data: {
          email: input.email,
          passwordHash,
          fullName: input.fullName,
          phone: input.phone ?? null,
          role: input.role,
          ...(input.role === "CLEANER"
            ? { cleaner: { create: { bio: "", hourlyRate: 25, currentLat: start.lat, currentLng: start.lng } } }
            : {}),
        },
        select: { id: true, email: true, fullName: true, phone: true, role: true },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new ApiError(409, "Un compte existe déjà avec cette adresse e-mail.", { email: "Adresse déjà utilisée." });
      }
      throw error;
    }
    await startSession(user);
    return ok<MeDTO>(user, 201);
  } catch (error) {
    return handleError(error);
  }
}
