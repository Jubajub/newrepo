import { requireUser } from "@/lib/auth";
import { getNearbyCleaners } from "@/lib/cleaners";
import { handleError, ok, parseQuery } from "@/lib/http";
import { coordinatesSchema } from "@/lib/validation";

/** Prestataires disponibles autour d'une position (carte client). */
export async function GET(request: Request) {
  try {
    await requireUser("CLIENT", "ADMIN");
    const center = parseQuery(request, coordinatesSchema);
    return ok({ cleaners: await getNearbyCleaners(center) });
  } catch (error) {
    return handleError(error);
  }
}
