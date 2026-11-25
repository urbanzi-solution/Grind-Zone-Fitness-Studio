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

function formatDate(value) {
  if (!value) return null;

  if (typeof value === "string") {
    return value.slice(0, 10);
  }

  if (value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  return null;
}

function formatTimestamp(value) {
  if (!value) return null;

  if (typeof value === "string") {
    // keep first 19 chars (YYYY-MM-DDTHH:MM:SS) and convert T to space
    return value.slice(0, 19).replace("T", " ");
  }

  if (value instanceof Date) {
    const iso = value.toISOString();
    return iso.slice(0, 19).replace("T", " ");
  }

  return null;
}

function formatDuration(duration, category) {
  const value = Number(duration);
  if (!value || !category) return "";
  const unit = String(category).trim().toLowerCase();
  const suffix = value > 1 ? `${unit}s` : unit;
  return `${value} ${suffix.charAt(0).toUpperCase()}${suffix.slice(1)}`;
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
    const { membershipId, viewAll = false } = body || {};

    if (!membershipId || typeof membershipId !== "string") {
      return NextResponse.json({ error: "membershipId is required" }, { status: 400 });
    }

    const limitClause = viewAll ? "" : "LIMIT 3";

    // select all columns from add_membership_plan so we can return full row data
    const planRows = await query(
      `
        SELECT *
        FROM add_membership_plan
        WHERE membership_id = ?
        ORDER BY time_stamp DESC, membership_plan_id DESC
      `,
      [membershipId]
    );

    // debug: log fetched plan rows
    // console.log("member_profile_recent_active_plans - planRows:", planRows);

    if (!planRows.length) {
      return NextResponse.json({ plans: [] }, { status: 200 });
    }

    const today = formatDate(new Date());

    const groupedByPlan = new Map();
    planRows.forEach((row) => {
      const key = row.plan_name;
      const current = groupedByPlan.get(key) || [];
      current.push(row);
      groupedByPlan.set(key, current);
    });

    const dedupedRows = Array.from(groupedByPlan.values()).map((rows) => {
      const sorted = rows
        .slice()
        .sort((a, b) => {
          const aTs = new Date(a.time_stamp || a.date || a.exp_date || 0).getTime();
          const bTs = new Date(b.time_stamp || b.date || b.exp_date || 0).getTime();
          return bTs - aTs;
        });

      const valid = sorted.find((row) => {
        const exp = formatDate(row.exp_date);
        return exp && (!today || exp >= today);
      });

      return valid || sorted[0];
    });

    const sortedRows = dedupedRows
      .slice()
      .sort((a, b) => new Date(b.date || b.exp_date || 0) - new Date(a.date || a.exp_date || 0));

    const limitedRows = viewAll ? sortedRows : sortedRows.slice(0, 3);

    const planIds = limitedRows.map((row) => row.membership_plan_id);
    const placeholders = planIds.map(() => "?").join(", ");

    const balanceRows = planIds.length
      ? await query(
          `
            SELECT membership_plan_id, balance FROM (
              SELECT 
                b.membership_plan_id,
                b.balance,
                ROW_NUMBER() OVER (PARTITION BY b.membership_plan_id ORDER BY b.time_stamp DESC) AS rn
              FROM balance b
              WHERE b.membership_id = ? AND b.membership_plan_id IN (${placeholders})
            ) t
            WHERE t.rn = 1
          `,
          [membershipId, ...planIds]
        )
      : [];

    // console.log("member_profile_recent_active_plans - balanceRows:", balanceRows);

    const balanceMap = new Map();
    balanceRows.forEach((row) => {
      balanceMap.set(row.membership_plan_id, Number(row.balance || 0));
    });

    // Also fetch balance by transaction_id for the rows we pulled
    const transactionIds = limitedRows.map((r) => r.transaction_id).filter(Boolean);
    const txPlaceholders = transactionIds.map(() => "?").join(", ");
    const txBalanceRows = transactionIds.length
      ? await query(
          `
            SELECT transaction_id, balance FROM (
              SELECT
                b.transaction_id,
                b.balance,
                ROW_NUMBER() OVER (PARTITION BY b.transaction_id ORDER BY b.time_stamp DESC) AS rn
              FROM balance b
              WHERE b.membership_id = ? AND b.transaction_id IN (${txPlaceholders})
            ) t
            WHERE t.rn = 1
          `,
          [membershipId, ...transactionIds]
        )
      : [];

    // console.log("member_profile_recent_active_plans - txBalanceRows:", txBalanceRows);

    const txBalanceMap = new Map();
    txBalanceRows.forEach((row) => {
      txBalanceMap.set(row.transaction_id, Number(row.balance || 0));
    });

    // Check edited_add_membership_plan for edited entries by bill_no
    const billNos = limitedRows.map((r) => r.bill_no).filter(Boolean);
    const editedMap = new Map();
    if (billNos.length) {
      const billPlaceholders = billNos.map(() => "?").join(", ");
      const editedRows = await query(
        `SELECT bill_no, obj_id, time_stamp FROM edited_add_membership_plan WHERE bill_no IN (${billPlaceholders})`,
        [...billNos]
      );
      editedRows.forEach((r) => {
        editedMap.set(r.bill_no, { obj_id: r.obj_id, time_stamp: r.time_stamp });
      });
    }

    // Return the formatted fields used by the UI, but keep the full original row
    // available on `raw` so the frontend can open the editor with complete data.
    const plans = limitedRows.map((row) => {
      const activated = formatDate(row.date);
      const expiry = formatDate(row.exp_date);
      const pendingBalance = balanceMap.get(row.membership_plan_id) || 0;
      const status = expiry && today && expiry < today ? "Expired" : "Active";

      // attach transaction_balance into raw so frontend can render it
      const txBal = txBalanceMap.get(row.transaction_id) || null;

      const editedEntry = editedMap.get(row.bill_no) || null;
      const rawRow = {
        ...row,
        date: formatDate(row.date),
        exp_date: formatDate(row.exp_date),
        time_stamp: formatTimestamp(row.time_stamp),
        transaction_balance: txBal,
        edited: !!editedEntry,
        edited_obj_id: editedEntry?.obj_id || null,
        edited_time_stamp: editedEntry?.time_stamp || null,
      };

      return {
        id: row.membership_plan_id,
        name: row.plan_name,
        duration: formatDuration(row.duration, row.duration_category),
        activated,
        expiry,
        amount: Number(row.total_amount || 0),
        pendingBalance,
        status,
        edited: !!editedEntry,
        raw: rawRow,
      };
    });

    // also prepare formatted raw arrays for debugging/response
    const rawRowsAllFormatted = planRows.map((r) => ({ ...r, date: formatDate(r.date), exp_date: formatDate(r.exp_date), time_stamp: formatTimestamp(r.time_stamp) }));
    const rawRowsLimitedFormatted = limitedRows.map((r) => ({ ...r, date: formatDate(r.date), exp_date: formatDate(r.exp_date), time_stamp: formatTimestamp(r.time_stamp) }));

    // include formatted raw rows in response for debugging purposes
    return NextResponse.json({ plans, rawRowsAll: rawRowsAllFormatted, rawRowsLimited: rawRowsLimitedFormatted }, { status: 200 });
  } catch (error) {
    console.error("member_profile_recent_active_plans error", error);
    return NextResponse.json(
      { error: "Unable to load membership plans right now." },
      { status: 500 }
    );
  }
}
