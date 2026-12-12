import { requireUser } from "@/lib/auth";
import { createBooking, listBookingsForUser } from "@/lib/bookings";
import { handleError, ok, parseBody } from "@/lib/http";
import { createBookingSchema } from "@/lib/validation";

/** Historique des réservations de l'utilisateur connecté. */
export async function GET() {
  try {
    const user = await requireUser("CLIENT", "CLEANER", "ADMIN");
    return ok({ bookings: await listBookingsForUser(user) });
  } catch (error) {
    return handleError(error);
  }
}

/** Création d'une réservation + autorisation du paiement simulé. */
export async function POST(request: Request) {
  try {
    const user = await requireUser("CLIENT");
    const input = await parseBody(request, createBookingSchema);
    return ok({ booking: await createBooking(user, input) }, 201);
  } catch (error) {
    return handleError(error);
  }
}
