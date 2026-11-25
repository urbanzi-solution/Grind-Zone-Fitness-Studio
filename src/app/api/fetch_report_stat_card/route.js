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

function buildDateFilter(range, fromDate, toDate, tableAlias = "", dateColumn = "date") {
  const safeAlias = tableAlias && /^[A-Za-z0-9_.]+$/.test(tableAlias) ? tableAlias + "." : "";
  const safeDateCol = /^[A-Za-z0-9_]+$/.test(dateColumn) ? dateColumn : "date";

  if (fromDate && toDate) {
    return { where: `AND ${safeAlias}${safeDateCol} BETWEEN ? AND ?`, params: [fromDate, toDate] };
  }

  if (!range || range === "all") return { where: "", params: [] };

  if (range === "year") {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 1).toISOString().slice(0, 10);
    const end = now.toISOString().slice(0, 10);
    return { where: `AND ${safeAlias}${safeDateCol} BETWEEN ? AND ?`, params: [start, end] };
  }

  const days = parseInt(range, 10);
  if (!Number.isNaN(days) && days > 0) {
    const end = new Date();
    const startDt = new Date();
    startDt.setDate(end.getDate() - (days - 1));
    const start = startDt.toISOString().slice(0, 10);
    const endStr = end.toISOString().slice(0, 10);
    return { where: `AND ${safeAlias}${safeDateCol} BETWEEN ? AND ?`, params: [start, endStr] };
  }

  return { where: "", params: [] };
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
    const { range, fromDate, toDate } = body || {};

    const dfAddPlan  = buildDateFilter(range, fromDate, toDate, "add_membership_plan");
    const dfTrx      = buildDateFilter(range, fromDate, toDate, "tr");
    const dfDiscount = buildDateFilter(range, fromDate, toDate, "add_membership_plan");
    const dfPlanSales= buildDateFilter(range, fromDate, toDate, "add_membership_plan");
    const dfMembers  = buildDateFilter(range, fromDate, toDate, "add_members", "joining_date");
    const dfTrainers = buildDateFilter(range, fromDate, toDate, "trainers",    "joining_date");

    // Total amount_paid from add_membership_plan
    const addPlanRows = await query(
      `SELECT COALESCE(SUM(amount_paid), 0) AS total FROM add_membership_plan WHERE 1=1 ${dfAddPlan.where}`,
      dfAddPlan.params
    );

    // Total amount_paid from transaction table
    const trxRows = await query(
      `SELECT COALESCE(SUM(amount_paid), 0) AS total FROM \`transaction\` tr WHERE 1=1 ${dfTrx.where}`,
      dfTrx.params
    );

    // Total discount from add_membership_plan
    const discountRows = await query(
      `SELECT COALESCE(SUM(discount), 0) AS total FROM add_membership_plan WHERE 1=1 ${dfDiscount.where}`,
      dfDiscount.params
    );

    // Total pending balance:
    // For every bill_no in the balance table, pick the single latest row (by time_stamp DESC).
    // Sum those latest balances only where balance > 0.
    // No join required — the balance table already carries membership_plan_id, membership_id,
    // transaction_id and bill_no on every row.
    // Date filter is intentionally NOT applied here because pending balance reflects the
    // current outstanding amount, not revenue within a time window.
    const balanceRows = await query(
      `
        SELECT COALESCE(SUM(latest.balance), 0) AS total
        FROM (
          SELECT bill_no, balance,
                 ROW_NUMBER() OVER (PARTITION BY bill_no ORDER BY time_stamp DESC) AS rn
          FROM balance
        ) latest
        WHERE latest.rn = 1
          AND latest.balance > 0
      `,
      []
    );

    // Total plan sales (count)
    const planSalesRows = await query(
      `SELECT COUNT(*) AS total FROM add_membership_plan WHERE 1=1 ${dfPlanSales.where}`,
      dfPlanSales.params
    );

    // Total members
    const membersRows = await query(
      `SELECT COUNT(*) AS total FROM add_members WHERE 1=1 ${dfMembers.where}`,
      dfMembers.params
    );

    // Total trainers
    const trainersRows = await query(
      `SELECT COUNT(*) AS total FROM trainers WHERE 1=1 ${dfTrainers.where}`,
      dfTrainers.params
    );

    const totalFromAddPlan   = Number(addPlanRows?.[0]?.total  || 0);
    const totalFromTrx       = Number(trxRows?.[0]?.total      || 0);
    const totalPaidAmount    = totalFromAddPlan + totalFromTrx;
    const totalDiscount      = Number(discountRows?.[0]?.total  || 0);
    const totalPendingBalance= Number(balanceRows?.[0]?.total   || 0);
    const totalPlanSales     = Number(planSalesRows?.[0]?.total || 0);
    const totalMembers       = Number(membersRows?.[0]?.total   || 0);
    const totalTrainers      = Number(trainersRows?.[0]?.total  || 0);

    return NextResponse.json(
      {
        totalPaidAmount,
        totalDiscount,
        totalPendingBalance,
        totalPlanSales,
        totalMembers,
        totalTrainers,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("fetch_report_stat_card error", error);
    return NextResponse.json({ error: "Unable to fetch stats right now." }, { status: 500 });
  }
}