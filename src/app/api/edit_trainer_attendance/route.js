import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

export async function POST(request) {
  try {
    const token = getToken(request);
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
      verifyAccessToken(token);
    } catch (e) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { date, trainer_id, shift, punch_in, punch_out, status } = body || {};

    if (!date || !trainer_id) {
      return NextResponse.json({ error: "Date and trainer_id are required" }, { status: 400 });
    }

    function generateObjId() {
      const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
      let value = "";
      for (let i = 0; i < 8; i += 1) {
        value += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      return value;
    }

    // try to find existing record for this date + trainer + shift
    let rows = [];
    if (shift) {
      rows = await query(
        "SELECT obj_id FROM trainer_attendance WHERE date = ? AND trainer_id = ? AND shift = ? LIMIT 1",
        [date, trainer_id, shift]
      );
    }
    if (!rows || rows.length === 0) {
      rows = await query(
        "SELECT obj_id FROM trainer_attendance WHERE date = ? AND trainer_id = ? LIMIT 1",
        [date, trainer_id]
      );
    }

    const s = String(status).trim().toLowerCase();
    let statusNum = 1;
    if (s === "0" || s === "absent") statusNum = 0;
    else if (s === "2" || s === "late entry") statusNum = 2;
    else if (s === "1" || s === "on time" || s === "present") statusNum = 1;
    else if (!isNaN(Number(status))) statusNum = Number(status);

    if (rows && rows.length > 0) {
      const objId = rows[0].obj_id;
      await query(
        "UPDATE trainer_attendance SET shift = ?, punch_in = ?, punch_out = ?, status = ? WHERE obj_id = ?",
        [shift, punch_in, punch_out, statusNum, objId]
      );
      return NextResponse.json({ message: "Trainer attendance updated" }, { status: 200 });
    }

    const objId = generateObjId();
    await query(
      "INSERT INTO trainer_attendance (obj_id, date, trainer_id, shift, punch_in, punch_out, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [objId, date, trainer_id, shift, punch_in, punch_out, statusNum]
    );

    return NextResponse.json({ message: "Trainer attendance saved" }, { status: 201 });
  } catch (error) {
    console.error("edit_trainer_attendance error", error);
    return NextResponse.json({ error: "Unable to save trainer attendance right now." }, { status: 500 });
  }
}

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;

  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }

  return null;
}
