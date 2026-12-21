import { Router } from "express";
import * as ctrl from "../controllers/auth.controller";
import { requireAuth } from "../middleware/auth";
import { authLimiter } from "../middleware/rateLimit";

export const authRoutes = Router();
authRoutes.post("/register", authLimiter, ctrl.register);
authRoutes.post("/login", authLimiter, ctrl.login);
authRoutes.post("/demo-login", authLimiter, ctrl.demoLogin);
authRoutes.post("/refresh", ctrl.refresh);
authRoutes.post("/logout", ctrl.logout);
authRoutes.get("/me", requireAuth, ctrl.me);
