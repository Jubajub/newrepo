import { requireUser } from "@/lib/auth";
import { getBookingForUser } from "@/lib/bookings";
import { handleError, ok } from "@/lib/http";
import { idParamSchema } from "@/lib/validation";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const id = idParamSchema.parse((await ctx.params).id);
    return ok({ booking: await getBookingForUser(user, id) });
  } catch (error) {
    return handleError(error);
  }
}
