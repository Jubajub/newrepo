import { Router } from "express";
import * as ctrl from "../controllers/cleaners.controller";
import { requireAuth, requireRole } from "../middleware/auth";

/** Routes publiques (côté client) : /api/cleaners */
export const cleanersRoutes = Router();
cleanersRoutes.get("/nearby", requireAuth, ctrl.nearby);

/** Routes de l'espace prestataire : /api/cleaner */
export const cleanerRoutes = Router();
cleanerRoutes.use(requireAuth, requireRole("CLEANER"));
cleanerRoutes.patch("/availability", ctrl.availability);
cleanerRoutes.get("/available-bookings", ctrl.availableBookings);
cleanerRoutes.get("/stats", ctrl.stats);
