import { Router } from "express";
import * as ctrl from "../controllers/bookings.controller";
import { requireAuth, requireRole } from "../middleware/auth";

export const bookingsRoutes = Router();
bookingsRoutes.use(requireAuth);
bookingsRoutes.post("/", requireRole("CLIENT"), ctrl.create);
bookingsRoutes.get("/", ctrl.list);
bookingsRoutes.get("/:id", ctrl.getOne);
bookingsRoutes.post("/:id/accept", requireRole("CLEANER"), ctrl.accept);
bookingsRoutes.patch("/:id/status", ctrl.updateStatus);
