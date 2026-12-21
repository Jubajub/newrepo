import { Router } from "express";
import * as ctrl from "../controllers/cleaners.controller";
import { requireAuth, requireRole } from "../middleware/auth";

/** Côté client : /api/cleaners */
export const cleanersRoutes = Router();
cleanersRoutes.use(requireAuth);
cleanersRoutes.get("/nearby", ctrl.nearby);
cleanersRoutes.get("/:id", ctrl.publicProfile);

/** Prestataires favoris du client : /api/favorites */
export const favoritesRoutes = Router();
favoritesRoutes.use(requireAuth, requireRole("CLIENT"));
favoritesRoutes.get("/", ctrl.favorites);
favoritesRoutes.put("/:id", ctrl.addFavorite);
favoritesRoutes.delete("/:id", ctrl.removeFavorite);

/** Espace prestataire : /api/cleaner */
export const cleanerRoutes = Router();
cleanerRoutes.use(requireAuth, requireRole("CLEANER"));
cleanerRoutes.patch("/availability", ctrl.availability);
cleanerRoutes.get("/available-bookings", ctrl.availableBookings);
cleanerRoutes.get("/stats", ctrl.stats);
