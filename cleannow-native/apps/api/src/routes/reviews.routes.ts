import { Router } from "express";
import * as ctrl from "../controllers/reviews.controller";
import { requireAuth, requireRole } from "../middleware/auth";

export const reviewsRoutes = Router();
reviewsRoutes.post("/", requireAuth, requireRole("CLIENT"), ctrl.create);
