import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function POST(req) {
  try {
    const body = await req.json();
    const originalPlanName = (body.originalPlanName || body.original_plan_name || "").toString();
    const planName = (body.planName || body.plan_name || body.name || "").toString();
    const duration = Number(body.duration ?? body.durationValue ?? 0);
    const durationCategory = (body.durationCategory || body.duration_category || "month").toString();
    const amount = Number(body.amount ?? 0);
    const description = (body.description || "").toString();
    const status = (body.status || "active").toString();

    if (!originalPlanName) {
      return NextResponse.json({ error: "Missing originalPlanName" }, { status: 400 });
    }

    const sql = `UPDATE add_plan SET plan_name = ?, duration = ?, duration_category = ?, amount = ?, description = ?, status = ? WHERE plan_name = ?`;
    const params = [planName, duration, durationCategory, amount, description, status, originalPlanName];

    const result = await query(sql, params);

    return NextResponse.json({ message: `Updated plan ${originalPlanName} -> ${planName}` });
  } catch (err) {
    console.error("edit_plan error", err);
    return NextResponse.json({ error: err.message || "Unable to edit plan" }, { status: 500 });
  }
}
