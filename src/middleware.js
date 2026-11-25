import { NextResponse } from "next/server";
import { jwtDecode } from "jwt-decode";

const AUTH_PAGES = ["/", "/Login"]; // pages that should be reachable without auth

export function middleware(request) {
  const { pathname } = request.nextUrl;

  const accessToken = request.cookies.get("access_token")?.value;
  const hasValidToken = Boolean(accessToken);

  let userRole = null;
  if (hasValidToken) {
    try {
      const decoded = jwtDecode(accessToken);
      userRole = decoded?.user_role;
    } catch (error) {
      console.error("Error decoding token in middleware:", error);
    }
  }

  const isAuthPage = AUTH_PAGES.includes(pathname);

  // No token trying to reach protected content -> go to login root.
  if (!hasValidToken && !isAuthPage) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // Token exists trying to reach auth pages -> send to dashboard.
  if (hasValidToken && isAuthPage) {
    return NextResponse.redirect(new URL("/Dashboard", request.url));
  }

  // Restrict Report page access for normal users
  if (hasValidToken && userRole === "user" && pathname.startsWith("/Report")) {
    return NextResponse.redirect(new URL("/Dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // iclock is excluded so ZKTeco/eSSL ADMS device calls bypass the auth redirect.
    "/((?!api|iclock|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest).*)",
  ],
};