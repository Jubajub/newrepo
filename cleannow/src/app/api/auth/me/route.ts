import { requireUser } from "@/lib/auth";
import { handleError, ok } from "@/lib/http";
import type { MeDTO } from "@/lib/dto";

export async function GET() {
  try {
    const user = await requireUser();
    return ok<MeDTO>(user);
  } catch (error) {
    return handleError(error);
  }
}
