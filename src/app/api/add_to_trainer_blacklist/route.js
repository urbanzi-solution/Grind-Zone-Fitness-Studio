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

function generateObjId() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let value = "";
  for (let i = 0; i < 8; i += 1) {
    value += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return value;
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
    const { trainerId, remark = "", enable = true } = body || {};

    const trimmedId = typeof trainerId === "string" ? trainerId.trim() : "";
    const trimmedRemark = typeof remark === "string" ? remark.trim().slice(0, 100) : "";
    const enableFlag = Boolean(enable);

    if (!trimmedId) {
      return NextResponse.json({ error: "trainerId is required" }, { status: 400 });
    }

    if (enableFlag && !trimmedRemark) {
      return NextResponse.json({ error: "Remark is required to blacklist." }, { status: 400 });
    }

    const trainerRows = await query(
      "SELECT trainer_id FROM trainers WHERE trainer_id = ? LIMIT 1",
      [trimmedId]
    );

    if (!trainerRows.length) {
      return NextResponse.json({ error: "Trainer not found." }, { status: 404 });
    }

    if (enableFlag) {
      await query(
        "INSERT INTO trainer_blacklist (obj_id, trainer_id, remark) VALUES (?, ?, ?)",
        [generateObjId(), trimmedId, trimmedRemark]
      );

      return NextResponse.json(
        { message: "Trainer blacklisted", blacklisted: true, remark: trimmedRemark },
        { status: 200 }
      );
    }

    await query("DELETE FROM trainer_blacklist WHERE trainer_id = ?", [trimmedId]);

    return NextResponse.json(
      { message: "Trainer removed from blacklist", blacklisted: false, remark: "" },
      { status: 200 }
    );
  } catch (error) {
    console.error("add_to_trainer_blacklist error", error);
    return NextResponse.json({ error: "Unable to update trainer blacklist right now." }, { status: 500 });
  }
}
