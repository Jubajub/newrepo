import { requireUser } from "@/lib/auth";
import { updateLocation } from "@/lib/cleaners";
import { handleError, ok, parseBody } from "@/lib/http";
import { coordinatesSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const user = await requireUser("CLEANER");
    const position = await parseBody(request, coordinatesSchema);
    return ok({ profile: await updateLocation(user, position) });
  } catch (error) {
    return handleError(error);
  }
}
