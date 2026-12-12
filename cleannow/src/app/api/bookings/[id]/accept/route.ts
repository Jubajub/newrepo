import { requireUser } from "@/lib/auth";
import { acceptBooking } from "@/lib/bookings";
import { handleError, ok } from "@/lib/http";
import { idParamSchema } from "@/lib/validation";

export async function POST(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser("CLEANER");
    const id = idParamSchema.parse((await ctx.params).id);
    return ok({ booking: await acceptBooking(user, id) });
  } catch (error) {
    return handleError(error);
  }
}
