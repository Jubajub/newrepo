import { Router } from "express";
import * as ctrl from "../controllers/bookings.controller";
import { requireAuth, requireRole } from "../middleware/auth";

export const bookingsRoutes = Router();
bookingsRoutes.use(requireAuth);
bookingsRoutes.post("/", requireRole("CLIENT"), ctrl.create);
bookingsRoutes.get("/", ctrl.list);
bookingsRoutes.get("/:id", ctrl.getOne);
bookingsRoutes.post("/:id/accept", requireRole("CLEANER"), ctrl.accept);
bookingsRoutes.post("/:id/decline", requireRole("CLEANER"), ctrl.decline);
bookingsRoutes.post("/:id/release", requireRole("CLEANER"), ctrl.release);
bookingsRoutes.patch("/:id/status", ctrl.updateStatus);
bookingsRoutes.get("/:id/messages", ctrl.listMessages);
bookingsRoutes.post("/:id/messages", ctrl.sendMessage);
bookingsRoutes.post("/:id/messages/read", ctrl.readMessages);
