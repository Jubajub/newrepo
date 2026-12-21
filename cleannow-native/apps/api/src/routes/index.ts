import { Router } from "express";
import { authRoutes } from "./auth.routes";
import { bookingsRoutes } from "./bookings.routes";
import { cleanerRoutes, cleanersRoutes, favoritesRoutes } from "./cleaners.routes";
import { reviewsRoutes } from "./reviews.routes";

export const apiRoutes = Router();
apiRoutes.use("/auth", authRoutes);
apiRoutes.use("/cleaners", cleanersRoutes);
apiRoutes.use("/favorites", favoritesRoutes);
apiRoutes.use("/cleaner", cleanerRoutes);
apiRoutes.use("/bookings", bookingsRoutes);
apiRoutes.use("/reviews", reviewsRoutes);
