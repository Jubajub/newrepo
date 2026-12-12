import type { NextFunction, Request, Response } from "express";
import type { Role } from "@cleannow/shared";
import { forbidden, unauthorized } from "../lib/errors";
import { verifyAccessToken } from "../lib/jwt";

export interface AuthUser {
  id: string;
  role: Role;
}

declare module "express-serve-static-core" {
  interface Request {
    auth?: AuthUser;
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    next(unauthorized());
    return;
  }
  const claims = verifyAccessToken(header.slice("Bearer ".length).trim());
  req.auth = { id: claims.sub, role: claims.role };
  next();
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(unauthorized());
      return;
    }
    if (!roles.includes(req.auth.role)) {
      next(forbidden("Cette action est réservée aux comptes " + roles.map(roleLabel).join(" ou ") + "."));
      return;
    }
    next();
  };
}

function roleLabel(role: Role): string {
  switch (role) {
    case "CLIENT":
      return "client";
    case "CLEANER":
      return "prestataire";
    case "ADMIN":
      return "administrateur";
  }
}

/** Récupère l'utilisateur authentifié (garanti par requireAuth). */
export function getAuth(req: Request): AuthUser {
  if (!req.auth) throw unauthorized();
  return req.auth;
}
