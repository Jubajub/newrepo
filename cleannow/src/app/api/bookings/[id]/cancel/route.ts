import { requireUser } from "@/lib/auth";
import { cancelBooking } from "@/lib/bookings";
import { handleError, ok } from "@/lib/http";
import { idParamSchema } from "@/lib/validation";

export async function POST(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser("CLIENT", "ADMIN");
    const id = idParamSchema.parse((await ctx.params).id);
    return ok({ booking: await cancelBooking(user, id) });
  } catch (error) {
    return handleError(error);
  }
}
