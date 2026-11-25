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
    const body = await request.json().catch(() => ({}));
    const { membershipId = null } = body || {};

    const token = getToken(request);
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
      verifyAccessToken(token);
    } catch (error) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const planRows = await query(
      "SELECT obj_id, plan_name, duration, duration_category, amount, description, status FROM add_plan WHERE status = 'active' ORDER BY time_stamp DESC LIMIT 100",
      []
    );

    const trainerRows = await query(
      "SELECT obj_id, trainer_id, trainer_name FROM trainers ORDER BY trainer_name ASC",
      []
    );

    let membershipPlans = [];
    if (membershipId) {
      const membershipPlanRows = await query(
        `
          SELECT amp.obj_id, amp.membership_plan_id, amp.plan_name, amp.exp_date, amp.duration, amp.duration_category, amp.total_amount, amp.trainer_id, amp.date
          FROM add_membership_plan amp
          INNER JOIN (
            SELECT plan_name, MAX(date) AS latest_date
            FROM add_membership_plan
            WHERE membership_id = ?
            GROUP BY plan_name
          ) latest ON latest.plan_name = amp.plan_name AND latest.latest_date = amp.date
          WHERE amp.membership_id = ?
          ORDER BY amp.date DESC
        `,
        [membershipId, membershipId]
      );

      membershipPlans = membershipPlanRows.map((row) => ({
        objId: row.obj_id,
        membershipPlanId: row.membership_plan_id,
        planName: row.plan_name,
        expDate: row.exp_date?.toISOString?.().split("T")[0] || String(row.exp_date || ""),
        duration: row.duration,
        durationCategory: row.duration_category,
        totalAmount: row.total_amount,
        trainerId: row.trainer_id,
        date: row.date,
      }));
    }

    const plans = planRows.map((row) => ({
      planId: row.obj_id,
      planName: row.plan_name,
      duration: row.duration,
      durationCategory: row.duration_category,
      amount: row.amount,
      description: row.description,
      status: row.status,
    }));

    const trainers = trainerRows.map((row) => ({
      objId: row.obj_id,
      trainerId: row.trainer_id,
      trainerName: row.trainer_name,
    }));

    return NextResponse.json({ plans, trainers, membershipPlans }, { status: 200 });
  } catch (error) {
    console.error("fetch_plan_trainer error", error);
    return NextResponse.json(
      { error: "Unable to fetch plans or trainers right now." },
      { status: 500 }
    );
  }
}
