import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { query } from "@/lib/db";
import { expiryToSeconds, signAccessToken, signRefreshToken, tokenConfig } from "@/lib/jwt";

export async function POST(request) {
  try {
    const { username, password } = await request.json();

    if (!username || !password) {
      return NextResponse.json({ error: "Username and password are required" }, { status: 400 });
    }

    const rows = await query(
      "SELECT user_name, password, user_role FROM user_cred WHERE user_name = ? LIMIT 1",
      [username]
    );

    if (!rows.length) {
      return NextResponse.json({ error: "Invalid username or password" }, { status: 401 });
    }

    const user = rows[0];
    const passwordMatches = await bcrypt.compare(password, user.password);

    if (!passwordMatches) {
      return NextResponse.json({ error: "Invalid username or password" }, { status: 401 });
    }

    const payload = { user_name: user.user_name, user_role: user.user_role };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    const accessMaxAge = expiryToSeconds(tokenConfig.access.expiry);
    const refreshMaxAge = expiryToSeconds(tokenConfig.refresh.expiry);

    const response = NextResponse.json({ user: payload, accessToken });

    response.cookies.set("access_token", accessToken, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: accessMaxAge || undefined,
    });

    response.cookies.set("refresh_token", refreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: refreshMaxAge || undefined,
    });

    return response;
  } catch (error) {
    console.error("Login error", error);
    return NextResponse.json({ error: "Unable to log in right now" }, { status: 500 });
  }
}
