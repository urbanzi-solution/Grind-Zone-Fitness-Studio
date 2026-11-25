import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

export async function POST(request) {
  try {
    const token = getToken(request);
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
      verifyAccessToken(token);
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const {
      membershipId = "",
      dateFrom     = "",
      dateTo       = "",
      accessGranted = null, // 1, 0, or null for all
      offset       = 0,
      limit        = 20,
    } = body || {};

    const safeLimit  = Math.min(Math.max(Math.floor(Number(limit)  || 20), 1), 100);
    const safeOffset = Math.max(Math.floor(Number(offset) || 0), 0);

    const whereParts = ["1=1"];
    const params     = [];

    if (membershipId && membershipId.trim()) {
      whereParts.push("al.membership_id = ?");
      params.push(membershipId.trim());
    }

    if (dateFrom) {
      whereParts.push("DATE(al.logged_at) >= ?");
      params.push(dateFrom);
    }

    if (dateTo) {
      whereParts.push("DATE(al.logged_at) <= ?");
      params.push(dateTo);
    }

    if (accessGranted === 1 || accessGranted === 0) {
      whereParts.push("al.access_granted = ?");
      params.push(accessGranted);
    }

    const sql = `
      SELECT
        al.obj_id,
        al.logged_at,
        al.membership_id,
        al.device_user_id,
        al.device_sn,
        al.access_granted,
        al.denial_reason,
        al.membership_plan_id,
        m.member_name
      FROM access_log al
      LEFT JOIN add_members m ON m.membership_id = al.membership_id
      WHERE ${whereParts.join(" AND ")}
      ORDER BY al.logged_at DESC
      LIMIT ${safeLimit} OFFSET ${safeOffset}
    `;

    const rows = await query(sql, params);

    const logs = rows.map((r) => ({
      objId:            r.obj_id,
      loggedAt:         r.logged_at,
      membershipId:     r.membership_id || null,
      memberName:       r.member_name   || null,
      deviceUserId:     r.device_user_id,
      deviceSn:         r.device_sn     || null,
      accessGranted:    Number(r.access_granted) === 1,
      denialReason:     r.denial_reason || null,
      membershipPlanId: r.membership_plan_id || null,
    }));

    return NextResponse.json({ logs }, { status: 200 });
  } catch (error) {
    console.error("fetch_access_log error", error);
    return NextResponse.json({ error: "Unable to fetch access log right now." }, { status: 500 });
  }
}

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;

  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) return authHeader.slice(7).trim();

  return null;
}
