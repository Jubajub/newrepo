import { requireUser } from "@/lib/auth";
import { searchAddress } from "@/lib/geocoding";
import { handleError, ok, parseQuery } from "@/lib/http";
import { geocodeQuerySchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    await requireUser();
    const { q } = parseQuery(request, geocodeQuerySchema);
    return ok({ results: await searchAddress(q) });
  } catch (error) {
    return handleError(error);
  }
}
