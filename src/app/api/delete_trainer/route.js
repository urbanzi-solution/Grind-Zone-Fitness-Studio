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
    const token = getToken(request);
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
      verifyAccessToken(token);
    } catch (error) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { trainerId } = body || {};

    const trimmedId = typeof trainerId === "string" ? trainerId.trim() : "";
    if (!trimmedId) {
      return NextResponse.json({ error: "trainerId is required" }, { status: 400 });
    }

    const existing = await query(
      "SELECT trainer_id FROM trainers WHERE trainer_id = ? LIMIT 1",
      [trimmedId]
    );

    if (!existing.length) {
      return NextResponse.json({ error: "Trainer not found." }, { status: 404 });
    }

    await query("DELETE FROM trainers WHERE trainer_id = ?", [trimmedId]);

    return NextResponse.json({ message: "Trainer deleted successfully." }, { status: 200 });
  } catch (error) {
    console.error("delete_trainer error", error);
    return NextResponse.json({ error: "Unable to delete trainer right now." }, { status: 500 });
  }
}
