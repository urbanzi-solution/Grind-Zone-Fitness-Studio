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
    const {
      date,
      membership_id,
      membership_plan_id = "",
      plan_name = "",
      shift,
      punch_in,
      punch_out,
      status,
    } = body || {};

    if (!date || !membership_id) {
      return NextResponse.json({ error: "Date and membership_id are required" }, { status: 400 });
    }

    function generateObjId() {
      const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
      let value = "";
      for (let i = 0; i < 8; i += 1) {
        value += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      return value;
    }

    // check existing record for that date + membership_id
    const rows = await query("SELECT obj_id FROM attendance WHERE date = ? AND membership_id = ? LIMIT 1", [date, membership_id]);

    const s = String(status).trim().toLowerCase();
    let statusNum = 1;
    if (s === "0" || s === "absent") statusNum = 0;
    else if (s === "2" || s === "late entry") statusNum = 2;
    else if (s === "1" || s === "on time" || s === "present") statusNum = 1;
    else if (!isNaN(Number(status))) statusNum = Number(status);

    if (rows && rows.length > 0) {
      const objId = rows[0].obj_id;
      await query(
        "UPDATE attendance SET membership_plan_id = ?, plan_name = ?, shift = ?, punch_in = ?, punch_out = ?, status = ? WHERE obj_id = ?",
        [membership_plan_id, plan_name, shift, punch_in, punch_out, statusNum, objId]
      );
      return NextResponse.json({ message: "Attendance updated" }, { status: 200 });
    }

    const objId = generateObjId();
    await query(
      "INSERT INTO attendance (obj_id, date, membership_id, membership_plan_id, plan_name, shift, punch_in, punch_out, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [objId, date, membership_id, membership_plan_id, plan_name, shift, punch_in, punch_out, statusNum]
    );

    return NextResponse.json({ message: "Attendance saved" }, { status: 201 });
  } catch (error) {
    console.error("edit_client_attendance error", error);
    return NextResponse.json({ error: "Unable to save attendance right now." }, { status: 500 });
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
