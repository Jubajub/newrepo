import { requireUser } from "@/lib/auth";
import { getFeed } from "@/lib/cleaners";
import { handleError, ok } from "@/lib/http";

export async function GET() {
  try {
    const user = await requireUser("CLEANER");
    return ok(await getFeed(user));
  } catch (error) {
    return handleError(error);
  }
}
