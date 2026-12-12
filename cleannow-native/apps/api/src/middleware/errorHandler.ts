import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import type { ApiErrorBody } from "@cleannow/shared";
import { HttpError } from "../lib/errors";

export function notFoundHandler(req: Request, res: Response<ApiErrorBody>): void {
  res.status(404).json({ error: { code: "NOT_FOUND", message: `Route introuvable : ${req.method} ${req.path}` } });
}

export function errorHandler(err: unknown, _req: Request, res: Response<ApiErrorBody>, next: NextFunction): void {
  if (res.headersSent) {
    next(err);
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    return;
  }
  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({ error: { code: "BAD_JSON", message: "Corps de requête JSON invalide." } });
    return;
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    res.status(409).json({ error: { code: "CONFLICT", message: "Cette ressource existe déjà." } });
    return;
  }
  console.error("[api] Erreur inattendue :", err);
  res.status(500).json({ error: { code: "INTERNAL", message: "Une erreur interne est survenue. Réessayez plus tard." } });
}
