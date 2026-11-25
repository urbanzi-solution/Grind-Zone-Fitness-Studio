import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

function normalizeDate(val) {
  if (!val) return "";
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const d = String(val.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const s = String(val).trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = s.match(/^(\d{2})-(\d{2})-(\d{4})/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  const parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, "0");
    const d = String(parsed.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return s;
}

function parseStatus(status) {
  if (status === undefined || status === null || status === "") {
    return 1;
  }
  if (typeof status === "number") {
    return status;
  }
  const s = String(status).trim().toLowerCase();
  if (s === "0" || s === "absent") {
    return 0;
  }
  if (s === "2" || s === "late entry" || s === "late") {
    return 2;
  }
  if (s === "1" || s === "present" || s === "on time") {
    return 1;
  }
  const num = Number(status);
  return !isNaN(num) ? num : 1;
}

function generateObjId() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let value = "";
  for (let i = 0; i < 8; i += 1) {
    value += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return value;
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
      shift,
      punch_in,
      punch_out,
      status,
      membership_plan_id: bodyPlanId,
      plan_name: bodyPlanName,
    } = body || {};

    if (!date || !membership_id) {
      return NextResponse.json({ error: "Date and membership_id are required" }, { status: 400 });
    }

    const normalizedDate = normalizeDate(date);
    const statusNum = parseStatus(status);
    const finalPunchIn = statusNum === 0 ? "" : (punch_in || "");
    const finalPunchOut = statusNum === 0 ? "" : (punch_out || "");

    // Lookup plan if not provided
    let membership_plan_id = bodyPlanId || "";
    let plan_name = bodyPlanName || "";
    if (!membership_plan_id || !plan_name) {
      const planRows = await query(
        "SELECT membership_plan_id, plan_name FROM add_membership_plan WHERE membership_id = ? ORDER BY date DESC LIMIT 1",
        [membership_id]
      );
      if (planRows && planRows.length > 0) {
        if (!membership_plan_id) membership_plan_id = planRows[0].membership_plan_id || "";
        if (!plan_name) plan_name = planRows[0].plan_name || "";
      }
    }

    // Check if similar record already exists for this date, membership_id, and shift
    const existing = await query(
      "SELECT obj_id FROM attendance WHERE date = ? AND membership_id = ? AND (shift = ? OR (shift IS NULL AND ? = '') OR (shift = '' AND ? IS NULL)) LIMIT 1",
      [normalizedDate, membership_id, shift || "", shift || "", shift || ""]
    );

    if (existing && existing.length > 0) {
      const objId = existing[0].obj_id;
      await query(
        "UPDATE attendance SET membership_plan_id = ?, plan_name = ?, shift = ?, punch_in = ?, punch_out = ?, status = ? WHERE obj_id = ?",
        [
          membership_plan_id || "",
          plan_name || "",
          shift || "",
          finalPunchIn,
          finalPunchOut,
          statusNum,
          objId,
        ]
      );
      return NextResponse.json({ message: "Client attendance updated" }, { status: 200 });
    }

    const objId = generateObjId();
    await query(
      "INSERT INTO attendance (obj_id, date, membership_id, membership_plan_id, plan_name, shift, punch_in, punch_out, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        objId,
        normalizedDate,
        membership_id,
        membership_plan_id || "",
        plan_name || "",
        shift || "",
        finalPunchIn,
        finalPunchOut,
        statusNum,
      ]
    );

    return NextResponse.json({ message: "Client attendance saved" }, { status: 201 });
  } catch (error) {
    console.error("add_client_attendance error", error);
    return NextResponse.json({ error: "Unable to save client attendance right now." }, { status: 500 });
  }
}
