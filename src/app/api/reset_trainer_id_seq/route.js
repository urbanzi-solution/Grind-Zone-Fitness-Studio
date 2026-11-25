import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) return authHeader.slice(7).trim();
  return null;
}

export async function POST(request) {
  try {
    const token = getToken(request);
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    try {
      verifyAccessToken(token);
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await query(
      "UPDATE trainer_id_format SET current_seq = 0, last_seq_year = NULL WHERE id = 1"
    );

    return NextResponse.json({ message: "Sequence counter reset to 0." }, { status: 200 });
  } catch (error) {
    console.error("reset_trainer_id_seq error:", error);
    return NextResponse.json({ error: "Unable to reset sequence." }, { status: 500 });
  }
}
