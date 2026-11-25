import { NextResponse } from "next/server";
import { jwtDecode } from "jwt-decode";

export async function GET(request) {
  const token = request.cookies.get("access_token")?.value;
  let userRole = null;
  if (token) {
    try {
      const decoded = jwtDecode(token);
      userRole = decoded?.user_role;
    } catch (error) {
      console.error("Error decoding token in /api/auth/me:", error);
    }
  }
  return NextResponse.json({ user_role: userRole });
}
