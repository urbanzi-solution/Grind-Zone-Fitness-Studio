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

function todayISTPlus(days = 0) {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utc + 330 * 60 * 1000);
  ist.setDate(ist.getDate() + days);
  return ist.toISOString().slice(0, 10);
}

export async function GET(request) {
  try {
    const token = getToken(request);
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
      verifyAccessToken(token);
    } catch (err) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const today = todayISTPlus(0);
    const tomorrow = todayISTPlus(1);
    const dayAfter = todayISTPlus(2);

    const countsQuery = `
      SELECT
        COALESCE(SUM(CASE WHEN s.exp_date < ? THEN 1 ELSE 0 END),0) AS alreadyExpired,
        COALESCE(SUM(CASE WHEN s.exp_date = ? THEN 1 ELSE 0 END),0) AS expiredToday,
        COALESCE(SUM(CASE WHEN s.exp_date = ? THEN 1 ELSE 0 END),0) AS in1Day,
        COALESCE(SUM(CASE WHEN s.exp_date = ? THEN 1 ELSE 0 END),0) AS in2Days
      FROM (
        SELECT membership_id, exp_date FROM (
          SELECT membership_id, exp_date, ROW_NUMBER() OVER (PARTITION BY membership_id ORDER BY date DESC, membership_plan_id DESC) AS rn
          FROM add_membership_plan
        ) t
        WHERE t.rn = 1
      ) s
    `;

    const rows = await query(countsQuery, [today, today, tomorrow, dayAfter]);
    const r = rows && rows[0] ? rows[0] : { alreadyExpired: 0, expiredToday: 0, in1Day: 0, in2Days: 0 };

    return NextResponse.json(
      {
        alreadyExpired: Number(r.alreadyExpired || 0),
        expiredToday: Number(r.expiredToday || 0),
        in1Day: Number(r.in1Day || 0),
        in2Days: Number(r.in2Days || 0),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("dashboard_expire_soon_data error", error);
    return NextResponse.json({ error: "Unable to compute expire soon counts" }, { status: 500 });
  }
}
