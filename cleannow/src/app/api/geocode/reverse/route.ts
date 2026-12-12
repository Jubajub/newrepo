import { requireUser } from "@/lib/auth";
import { reverseGeocode } from "@/lib/geocoding";
import { handleError, ok, parseQuery } from "@/lib/http";
import { coordinatesSchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    await requireUser();
    const point = parseQuery(request, coordinatesSchema);
    return ok({ result: await reverseGeocode(point) });
  } catch (error) {
    return handleError(error);
  }
}
