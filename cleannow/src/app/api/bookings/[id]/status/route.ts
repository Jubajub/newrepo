import { requireUser } from "@/lib/auth";
import { advanceBooking } from "@/lib/bookings";
import { handleError, ok, parseBody } from "@/lib/http";
import { cleanerStatusSchema, idParamSchema } from "@/lib/validation";

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser("CLEANER");
    const id = idParamSchema.parse((await ctx.params).id);
    const { status } = await parseBody(request, cleanerStatusSchema);
    return ok({ booking: await advanceBooking(user, id, status) });
  } catch (error) {
    return handleError(error);
  }
}
