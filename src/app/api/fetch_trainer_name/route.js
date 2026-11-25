import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;

  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }

  return null;
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { trainerId = null } = body || {};

    const token = getToken(request);
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
      verifyAccessToken(token);
    } catch (error) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!trainerId) {
      return NextResponse.json({ trainer_name: "N/A" });
    }

    const rows = await query(
      "SELECT trainer_name FROM trainers WHERE trainer_id = ?",
      [trainerId]
    );

    if (rows.length === 0) {
      return NextResponse.json({ trainer_name: "N/A" });
    }

    return NextResponse.json({ trainer_name: rows[0].trainer_name });
  } catch (error) {
    console.error("fetch_trainer_name error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
