import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function POST(req) {
  try {
    const body = await req.json();
    const planName = (body.planName || body.plan_name || body.name || "").toString();

    if (!planName) {
      return NextResponse.json({ error: "Missing planName" }, { status: 400 });
    }

    const sql = `DELETE FROM add_plan WHERE plan_name = ?`;
    const result = await query(sql, [planName]);

    return NextResponse.json({ message: `Deleted plan ${planName}` });
  } catch (err) {
    console.error("delete_plan error", err);
    return NextResponse.json({ error: err.message || "Unable to delete plan" }, { status: 500 });
  }
}
