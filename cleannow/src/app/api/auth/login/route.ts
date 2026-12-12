import { prisma } from "@/lib/prisma";
import { ApiError, handleError, ok, parseBody } from "@/lib/http";
import { startSession, verifyPassword } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
import type { MeDTO } from "@/lib/dto";

export async function POST(request: Request) {
  try {
    const input = await parseBody(request, loginSchema);
    const user = await prisma.user.findUnique({ where: { email: input.email } });
    const valid = user ? await verifyPassword(input.password, user.passwordHash) : false;
    if (!user || !valid) {
      throw new ApiError(401, "E-mail ou mot de passe incorrect.");
    }
    const me: MeDTO = { id: user.id, email: user.email, fullName: user.fullName, phone: user.phone, role: user.role };
    await startSession(me);
    return ok(me);
  } catch (error) {
    return handleError(error);
  }
}
