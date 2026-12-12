import { requireUser } from "@/lib/auth";
import { setAvailability } from "@/lib/cleaners";
import { handleError, ok, parseBody } from "@/lib/http";
import { availabilitySchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const user = await requireUser("CLEANER");
    const input = await parseBody(request, availabilitySchema);
    return ok({ profile: await setAvailability(user, input) });
  } catch (error) {
    return handleError(error);
  }
}
