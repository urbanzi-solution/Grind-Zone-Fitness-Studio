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
    const { membershipId } = body || {};

    const trimmedId = typeof membershipId === "string" ? membershipId.trim() : "";
    if (!trimmedId) {
      return NextResponse.json({ error: "membershipId is required" }, { status: 400 });
    }

    const existing = await query(
      "SELECT membership_id FROM add_members WHERE membership_id = ? LIMIT 1",
      [trimmedId]
    );

    if (!existing.length) {
      return NextResponse.json({ error: "Member not found." }, { status: 404 });
    }

    await query("DELETE FROM add_members WHERE membership_id = ?", [trimmedId]);

    return NextResponse.json({ message: "Member deleted successfully." }, { status: 200 });
  } catch (error) {
    console.error("delete_user error", error);
    return NextResponse.json({ error: "Unable to delete member right now." }, { status: 500 });
  }
}
