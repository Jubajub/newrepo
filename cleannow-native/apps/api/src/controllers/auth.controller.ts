import type { Request, Response } from "express";
import { demoLoginSchema, loginSchema, refreshSchema, registerSchema } from "@cleannow/shared";
import { getAuth } from "../middleware/auth";
import { parseWith } from "../middleware/validate";
import * as authService from "../services/auth.service";

export async function register(req: Request, res: Response): Promise<void> {
  res.status(201).json(await authService.register(parseWith(registerSchema, req.body)));
}

export async function login(req: Request, res: Response): Promise<void> {
  res.json(await authService.login(parseWith(loginSchema, req.body)));
}

export async function demoLogin(req: Request, res: Response): Promise<void> {
  res.json(await authService.demoLogin(parseWith(demoLoginSchema, req.body)));
}

export async function refresh(req: Request, res: Response): Promise<void> {
  res.json(await authService.refresh(parseWith(refreshSchema, req.body).refreshToken));
}

export async function logout(req: Request, res: Response): Promise<void> {
  await authService.logout(parseWith(refreshSchema, req.body).refreshToken);
  res.status(204).end();
}

export async function me(req: Request, res: Response): Promise<void> {
  res.json(await authService.me(getAuth(req).id));
}
