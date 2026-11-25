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

function toIsoDate(value) {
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

function formatDateDisplay(value) {
  if (!value) return null;
  if (value instanceof Date) {
    const dd = String(value.getDate()).padStart(2, "0");
    const mm = String(value.getMonth() + 1).padStart(2, "0");
    const yyyy = value.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }
  const s = String(value).trim();
  const dmy = s.match(/^(\d{2})-(\d{2})-(\d{4})/);
  if (dmy) return `${dmy[1]}-${dmy[2]}-${dmy[3]}`;
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}-${iso[2]}-${iso[1]}`;
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    const dd = String(parsed.getDate()).padStart(2, "0");
    const mm = String(parsed.getMonth() + 1).padStart(2, "0");
    const yyyy = parsed.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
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
    const membership_id = (body.membership_id || body.membershipId || searchParams.get("membership_id") || searchParams.get("membershipId") || "").trim();
    const obj_id = (body.obj_id || body.objId || searchParams.get("obj_id") || searchParams.get("objId") || "").trim();
    const rawDate = body.raw_date || body.date || body.iso_date || searchParams.get("raw_date") || searchParams.get("date") || searchParams.get("iso_date");
    const shift = (body.shift || body.session || searchParams.get("shift") || searchParams.get("session") || "").trim();

    if (!membership_id) {
      return NextResponse.json({ error: "membership_id is required" }, { status: 400 });
    }

    if (!obj_id && !rawDate) {
      return NextResponse.json(
        { error: "Either obj_id or date is required along with membership_id" },
        { status: 400 }
      );
    }

    let result = null;

    // 1. If obj_id is present, delete matching record by primary key obj_id AND membership_id
    if (obj_id) {
      result = await query(
        "DELETE FROM attendance WHERE obj_id = ? AND membership_id = ?",
        [obj_id, membership_id]
      );
    }

    // 2. If no record was deleted by obj_id (or obj_id wasn't provided), fall back to membership_id + date (+ shift)
    if ((!result || result.affectedRows === 0) && rawDate) {
      const isoDate = toIsoDate(rawDate);
      const dmyDate = formatDateDisplay(rawDate);

      if (shift && shift !== "-") {
        result = await query(
          "DELETE FROM attendance WHERE membership_id = ? AND (date = ? OR date = ?) AND (shift = ? OR shift IS NULL OR shift = '')",
          [membership_id, isoDate, dmyDate, shift]
        );
      } else {
        result = await query(
          "DELETE FROM attendance WHERE membership_id = ? AND (date = ? OR date = ?)",
          [membership_id, isoDate, dmyDate]
        );
      }
    }

    if (!result || result.affectedRows === 0) {
      return NextResponse.json(
        { error: "No matching attendance record found to delete." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { message: "Member attendance deleted successfully.", affectedRows: result.affectedRows },
      { status: 200 }
    );
  } catch (error) {
    console.error("delete_member_attendance error:", error);
    return NextResponse.json(
      { error: "Unable to delete member attendance right now." },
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

