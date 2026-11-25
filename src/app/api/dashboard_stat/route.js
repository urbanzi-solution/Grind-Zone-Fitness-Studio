import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

export async function GET(request) {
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

    const [totalMembers, pendingBalance, totalMonthlyRevenue, totalRevenue] = await Promise.all([
      getTotalMembers(),
      getPendingBalance(),
      getTotalMonthlyRevenue(),
      getTotalRevenue(),
    ]);

    // console.log({ totalMembers, pendingBalance, totalMonthlyRevenue, totalRevenue });
    return NextResponse.json(
      { totalMembers, pendingBalance, totalMonthlyRevenue, totalRevenue },
      { status: 200 }
    );
  } catch (error) {
    console.error("dashboard_stat GET error", error);
    return NextResponse.json({ error: "Unable to load dashboard stats." }, { status: 500 });
  }
}

async function getTotalMembers() {
  const rows = await query("SELECT COUNT(*) AS count FROM add_members");
  return Number(rows?.[0]?.count || 0);
}

async function getPendingBalance() {
  const rows = await query(
    `SELECT COALESCE(SUM(balance), 0) AS total_balance
     FROM (
       SELECT b.balance,
              ROW_NUMBER() OVER (PARTITION BY b.membership_plan_id ORDER BY b.time_stamp DESC) AS rn
       FROM balance b
       INNER JOIN add_members m ON m.membership_id = b.membership_id
     ) latest
     WHERE latest.rn = 1`
  );
  return Number(rows?.[0]?.total_balance || 0);
}

async function getTotalMonthlyRevenue() {
  const rows = await query(
    `SELECT
       COALESCE((SELECT SUM(total_amount) FROM add_membership_plan WHERE date >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-01') AND date < DATE_ADD(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH)), 0) +
       COALESCE((SELECT SUM(amount_paid) FROM \`transaction\` WHERE date >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-01') AND date < DATE_ADD(DATE_FORMAT(CURRENT_DATE, '%Y-%m-01'), INTERVAL 1 MONTH)), 0) AS total_sum`
  );
  return Number(rows?.[0]?.total_sum || 0);
}

async function getTotalRevenue() {
  const rows = await query(
    `SELECT
       COALESCE((SELECT SUM(total_amount) FROM add_membership_plan), 0) +
       COALESCE((SELECT SUM(amount_paid) FROM \`transaction\`), 0) AS total_sum`
  );
  return Number(rows?.[0]?.total_sum || 0);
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