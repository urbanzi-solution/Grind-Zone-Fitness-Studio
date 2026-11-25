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

function toDateOnly(value) {
  if (!value) return null;

  if (typeof value === "string") {
    return value.slice(0, 10);
  }

  if (value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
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

    if (!trainerId || typeof trainerId !== "string") {
      return NextResponse.json({ error: "trainerId is required" }, { status: 400 });
    }

    const rows = await query(
      `
        SELECT 
          trainer_id,
          trainer_name,
          joining_date,
          gender,
          dob,
          weight,
          height,
          blood_group,
          phone_no,
          whatsup_no,
          address
        FROM trainers
        WHERE trainer_id = ?
        LIMIT 1
      `,
      [trainerId]
    );

    if (!rows.length) {
      return NextResponse.json({ error: "Trainer not found" }, { status: 404 });
    }

    const blacklistRows = await query(
      `
        SELECT remark
        FROM trainer_blacklist
        WHERE trainer_id = ?
        ORDER BY time_stamp DESC
        LIMIT 1
      `,
      [trainerId]
    );

    const trainer = {
      ...rows[0],
      joining_date: toDateOnly(rows[0].joining_date),
      dob: toDateOnly(rows[0].dob),
      blacklisted: blacklistRows.length > 0,
      remark: blacklistRows?.[0]?.remark || "",
    };

    return NextResponse.json({ trainer }, { status: 200 });
  } catch (error) {
    console.error("trainer_pfrofile_details error", error);
    return NextResponse.json(
      { error: "Unable to fetch trainer profile right now." },
      { status: 500 }
    );
  }
}