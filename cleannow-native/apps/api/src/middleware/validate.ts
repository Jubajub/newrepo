import type { Request } from "express";
import type { z } from "zod";
import { badRequest } from "../lib/errors";

/** Valide une entrée avec un schéma Zod et lève une erreur 400 lisible en français. */
export function parseWith<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      path: issue.path.map(String).join("."),
      message: issue.message,
    }));
    throw badRequest(details[0]?.message ?? "Données invalides.", details);
  }
  return result.data;
}

/** Paramètre `:id` de la route. */
export function idParam(req: Request): string {
  const id = req.params.id;
  if (typeof id !== "string" || id.length === 0) throw badRequest("Identifiant manquant.");
  return id;
}
