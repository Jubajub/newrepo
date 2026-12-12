import { requireUser } from "@/lib/auth";
import { createReview } from "@/lib/bookings";
import { handleError, ok, parseBody } from "@/lib/http";
import { reviewSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const user = await requireUser("CLIENT");
    const input = await parseBody(request, reviewSchema);
    return ok({ booking: await createReview(user, input) }, 201);
  } catch (error) {
    return handleError(error);
  }
}
