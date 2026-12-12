import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { TransitionError } from "./booking-state";

/** Erreur métier transportant un code HTTP et un message en français. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface ApiErrorBody {
  error: string;
  details?: Record<string, string>;
}

export function ok<T>(data: T, status = 200): NextResponse<T> {
  return NextResponse.json(data, { status });
}

function zodDetails(error: ZodError): Record<string, string> {
  const details: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_";
    if (!(key in details)) details[key] = issue.message;
  }
  return details;
}

/** Convertit n'importe quelle erreur en réponse JSON propre. */
export function handleError(error: unknown): NextResponse<ApiErrorBody> {
  // Laisse passer les signaux internes de Next.js (prérendu, redirections…).
  unstable_rethrow(error);
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message, details: error.details }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: "Données invalides.", details: zodDetails(error) },
      { status: 400 },
    );
  }
  if (error instanceof TransitionError) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }
  console.error("[api] erreur inattendue", error);
  return NextResponse.json({ error: "Erreur interne du serveur." }, { status: 500 });
}

/** Lit et valide le corps JSON d'une requête. */
export async function parseBody<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new ApiError(400, "Corps de requête JSON invalide.");
  }
  return schema.parse(raw);
}

/** Valide les paramètres de l'URL (query string). */
export function parseQuery<T>(request: Request, schema: ZodType<T>): T {
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  return schema.parse(params);
}
