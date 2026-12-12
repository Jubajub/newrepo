import { NextResponse, type NextRequest } from "next/server";
import { homePathForRole, resolveSession } from "@/lib/session-token";

/**
 * Vérification optimiste des accès aux pages (le contrôle définitif est
 * fait par chaque route API via `requireUser`).
 * `/login` reste accessible même connecté, pour ouvrir une seconde session
 * (client + prestataire) dans un autre onglet.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const readCookie = (name: string) => request.cookies.get(name)?.value;

  if (pathname === "/") {
    const session = await resolveSession(readCookie, null);
    return NextResponse.redirect(new URL(session ? homePathForRole(session.role) : "/login", request.url));
  }

  const space = pathname.startsWith("/cleaner") ? "cleaner" : "client";
  const session = await resolveSession(readCookie, space);
  if (!session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/client/:path*", "/cleaner/:path*"],
};
