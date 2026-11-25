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
    const { membershipId } = body || {};

    if (!membershipId || typeof membershipId !== "string") {
      return NextResponse.json({ error: "membershipId is required" }, { status: 400 });
    }

    const latestPlanRows = await query(
      `
        SELECT membership_plan_id, plan_name, bill_no
        FROM (
          SELECT 
            amp.membership_plan_id,
            amp.plan_name,
            amp.bill_no,
            ROW_NUMBER() OVER (PARTITION BY amp.membership_plan_id ORDER BY amp.date DESC, amp.time_stamp DESC) AS rn
          FROM add_membership_plan amp
          WHERE amp.membership_id = ?
        ) t
        WHERE rn = 1
      `,
      [membershipId]
    );

    const latestBalanceRows = await query(
      `
        SELECT membership_plan_id, balance
        FROM (
          SELECT 
            b.membership_plan_id,
            b.balance,
            ROW_NUMBER() OVER (PARTITION BY b.membership_plan_id ORDER BY b.time_stamp DESC) AS rn
          FROM balance b
          WHERE b.membership_id = ?
        ) t
        WHERE rn = 1
      `,
      [membershipId]
    );

    const balanceMap = new Map();
    latestBalanceRows.forEach((row) => {
      balanceMap.set(row.membership_plan_id, Number(row.balance || 0));
    });

    const plans = latestPlanRows.map((row) => ({
      membershipPlanId: row.membership_plan_id,
      planName: row.plan_name,
      billNo: row.bill_no || "",
      balance: balanceMap.get(row.membership_plan_id) ?? 0,
    }));

    const totalBalance = plans.reduce((acc, plan) => acc + Number(plan.balance || 0), 0);

    return NextResponse.json({ plans, totalBalance }, { status: 200 });
  } catch (error) {
    console.error("fetch_balance error", error);
    return NextResponse.json(
      { error: "Unable to fetch balances right now." },
      { status: 500 }
    );
  }
}
