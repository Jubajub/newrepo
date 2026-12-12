import { endSession } from "@/lib/auth";
import { handleError, ok } from "@/lib/http";

export async function POST() {
  try {
    await endSession();
    return ok({ success: true });
  } catch (error) {
    return handleError(error);
  }
}
