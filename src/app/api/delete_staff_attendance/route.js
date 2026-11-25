import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

function getToken(request, body = {}) {
  const cookieToken = request.cookies?.get("access_token")?.value;
  if (cookieToken) return cookieToken;

  const authHeader = request.headers.get("authorization") || request.headers.get("Authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }

  const accessTokenHeader = request.headers.get("access_token");
  if (accessTokenHeader) return accessTokenHeader.trim();

  if (body?.access_token) return body.access_token.trim();

  return null;
}

function toISODate(value) {
  if (!value) return null;
  if (value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const s = String(value).trim();
  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  const dmyMatch = s.match(/^(\d{2})-(\d{2})-(\d{4})/);
  if (dmyMatch) return `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, "0");
    const d = String(parsed.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return s;
}

async function handleDelete(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const token = getToken(request, body);

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
      await verifyAccessToken(token);
    } catch (e) {
      return NextResponse.json({ error: "Invalid or expired access token" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const trainer_id = (body.trainer_id || body.trainerId || searchParams.get("trainer_id") || searchParams.get("trainerId") || "").trim();
    const obj_id = (body.obj_id || body.objId || searchParams.get("obj_id") || searchParams.get("objId") || "").trim();
    const rawDate = body.raw_date || body.date || searchParams.get("raw_date") || searchParams.get("date");
    const shift = (body.shift || body.session || searchParams.get("shift") || searchParams.get("session") || "").trim();

    if (!trainer_id) {
      return NextResponse.json({ error: "trainer_id is required" }, { status: 400 });
    }

    if (!obj_id && !rawDate) {
      return NextResponse.json(
        { error: "Either obj_id or date is required along with trainer_id" },
        { status: 400 }
      );
    }

    let result = null;

    // 1. If obj_id is present, delete matching record by primary key obj_id AND trainer_id
    if (obj_id) {
      result = await query(
        "DELETE FROM trainer_attendance WHERE obj_id = ? AND trainer_id = ?",
        [obj_id, trainer_id]
      );
    }

    // 2. If no record was deleted by obj_id (or obj_id wasn't provided), fall back to trainer_id + date (+ shift)
    if ((!result || result.affectedRows === 0) && rawDate) {
      const isoDate = toISODate(rawDate);
      if (isoDate) {
        if (shift && shift !== "-") {
          result = await query(
            "DELETE FROM trainer_attendance WHERE trainer_id = ? AND date = ? AND (shift = ? OR shift IS NULL OR shift = '')",
            [trainer_id, isoDate, shift]
          );
        } else {
          result = await query(
            "DELETE FROM trainer_attendance WHERE trainer_id = ? AND date = ?",
            [trainer_id, isoDate]
          );
        }
      }
    }

    if (!result || result.affectedRows === 0) {
      return NextResponse.json(
        { error: "No matching attendance record found to delete." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { message: "Staff attendance deleted successfully.", affectedRows: result.affectedRows },
      { status: 200 }
    );
  } catch (error) {
    console.error("delete_staff_attendance error:", error);
    return NextResponse.json(
      { error: "Unable to delete staff attendance right now." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  return handleDelete(request);
}

export async function DELETE(request) {
  return handleDelete(request);
}

