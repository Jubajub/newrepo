import { Router } from "express";
import * as ctrl from "../controllers/auth.controller";
import { requireAuth } from "../middleware/auth";

export const authRoutes = Router();
authRoutes.post("/register", ctrl.register);
authRoutes.post("/login", ctrl.login);
authRoutes.post("/demo-login", ctrl.demoLogin);
authRoutes.post("/refresh", ctrl.refresh);
authRoutes.get("/me", requireAuth, ctrl.me);
