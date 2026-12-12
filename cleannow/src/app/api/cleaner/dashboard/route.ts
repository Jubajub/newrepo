import { requireUser } from "@/lib/auth";
import { getDashboard } from "@/lib/cleaners";
import { handleError, ok } from "@/lib/http";

export async function GET() {
  try {
    const user = await requireUser("CLEANER");
    return ok(await getDashboard(user));
  } catch (error) {
    return handleError(error);
  }
}
