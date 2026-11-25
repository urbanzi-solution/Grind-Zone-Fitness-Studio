import { NextResponse } from "next/server";
import { verifyAccessToken } from "@/lib/jwt";

function getTokenFromRequest(request) {
  const header = request.headers.get("authorization") || request.headers.get("Authorization");
  if (header?.startsWith("Bearer ")) {
    return header.slice(7);
  }
  const cookieToken = request.cookies.get("access_token")?.value;
  return cookieToken || null;
}

export function requireAuth(handler) {
  return async (request, context) => {
    const token = getTokenFromRequest(request);

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
      const user = verifyAccessToken(token);
      return handler(request, { ...context, user });
    } catch (error) {
      return NextResponse.json({ error: "Invalid or expired token" }, { status: 401 });
    }
  };
}

export function respondUnauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}
