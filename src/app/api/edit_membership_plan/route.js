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

function formatDuration(duration, category) {
  const value = Number(duration);
  if (!value || !category) return "";
  const unit = String(category).trim().toLowerCase();
  const suffix = value > 1 ? `${unit}s` : unit;
  return `${value} ${suffix.charAt(0).toUpperCase()}${suffix.slice(1)}`;
}

function generateRandomId() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let value = "";
  for (let i = 0; i < 8; i += 1) {
    value += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return value;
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

    // This endpoint edits an existing membership plan row in add_membership_plan
    // and also archives the pre-edit (or post-edit) state into edited_add_membership_plan.
    const body = await request.json().catch(() => ({}));

    const {
      membership_plan_id,
      date,
      membership_id,
      transaction_id,
      bill_no,
      plan_name,
      trainer_id,
      duration,
      duration_category,
      exp_date,
      total_amount,
      discount,
      amount_paid,
      payment_method,
      balance,
    } = body || {};

    if (!bill_no || !transaction_id) {
      return NextResponse.json({ error: "bill_no and transaction_id are required" }, { status: 400 });
    }

    // find existing row in add_membership_plan by bill_no & transaction_id
    const existingRows = await query(
      `SELECT * FROM add_membership_plan WHERE bill_no = ? AND transaction_id = ? LIMIT 1`,
      [bill_no, transaction_id]
    );

    const existing = existingRows && existingRows[0] ? existingRows[0] : null;
    const targetMembershipPlanId = existing ? existing.membership_plan_id : membership_plan_id;

    // Update the add_membership_plan row by bill_no & transaction_id
    await query(
      `
        UPDATE add_membership_plan SET
          date = ?,
          membership_id = ?,
          transaction_id = ?,
          plan_name = ?,
          trainer_id = ?,
          duration = ?,
          duration_category = ?,
          exp_date = ?,
          total_amount = ?,
          discount = ?,
          amount_paid = ?,
          payment_method = ?
        WHERE bill_no = ? AND transaction_id = ?
      `,
      [
        date || null,
        membership_id || null,
        transaction_id || null,
        plan_name || null,
        trainer_id || null,
        duration || 0,
        duration_category || null,
        exp_date || null,
        total_amount || 0,
        discount || 0,
        amount_paid || 0,
        payment_method || null,
        bill_no || null,
        transaction_id || null,
      ]
    );

    // Update or insert balance row by bill_no & transaction_id
    const updRes = await query(
      `UPDATE balance SET balance = ?, membership_plan_id = ? WHERE bill_no = ? AND transaction_id = ?`,
      [Number(balance || 0), targetMembershipPlanId, bill_no, transaction_id]
    );

    // If no rows were updated, insert a new balance row (obj_id required)
    // Note: depending on your DB driver, updRes may be an object; fall back to SELECT check
    if (!updRes || (typeof updRes.affectedRows === "number" && updRes.affectedRows === 0)) {
      const balanceObjId = generateRandomId();
      await query(
        `INSERT INTO balance (obj_id, membership_plan_id, membership_id, transaction_id, bill_no, balance) VALUES (?, ?, ?, ?, ?, ?)`,
        [balanceObjId, targetMembershipPlanId, membership_id || null, transaction_id || null, bill_no || null, Number(balance || 0)]
      );
    }

    // Insert edited snapshot into edited_add_membership_plan with a new obj_id
    const objId = generateRandomId();
    // Insert or replace minimal edited snapshot into edited_add_membership_plan
    // If a row with the same bill_no exists, update it; otherwise insert a new row.
    const existingEdited = await query(
      `SELECT obj_id FROM edited_add_membership_plan WHERE bill_no = ? LIMIT 1`,
      [bill_no]
    );

    let usedObjId = objId;
    if (existingEdited && existingEdited[0] && existingEdited[0].obj_id) {
      // replace existing row
      usedObjId = existingEdited[0].obj_id;
      await query(
        `
          UPDATE edited_add_membership_plan SET
            date = ?,
            membership_plan_id = ?,
            membership_id = ?,
            transaction_id = ?,
            plan_name = ?,
            time_stamp = CURRENT_TIMESTAMP
          WHERE bill_no = ?
        `,
        [
          date || null,
          targetMembershipPlanId || null,
          membership_id || null,
          transaction_id || null,
          plan_name || null,
          bill_no || null,
        ]
      );
    } else {
      // insert new snapshot
      await query(
        `
          INSERT INTO edited_add_membership_plan (
            obj_id,
            date,
            membership_plan_id,
            membership_id,
            transaction_id,
            bill_no,
            plan_name
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
        [
          objId,
          date || null,
          targetMembershipPlanId || null,
          membership_id || null,
          transaction_id || null,
          bill_no || null,
          plan_name || null,
        ]
      );
    }

    // Fetch the updated add_membership_plan row
    const updatedRows = await query(
      `SELECT * FROM add_membership_plan WHERE bill_no = ? AND transaction_id = ? LIMIT 1`,
      [bill_no, transaction_id]
    );
    const updatedRow = updatedRows && updatedRows[0] ? updatedRows[0] : null;

    // fetch latest balance for this membership_plan_id
    let updatedBalance = null;
    if (updatedRow && updatedRow.membership_plan_id) {
      const balRows = await query(
        `SELECT balance FROM (SELECT b.balance, ROW_NUMBER() OVER (PARTITION BY b.membership_plan_id ORDER BY b.time_stamp DESC) AS rn FROM balance b WHERE b.membership_plan_id = ?) t WHERE t.rn = 1`,
        [updatedRow.membership_plan_id]
      );
      if (balRows && balRows[0]) updatedBalance = Number(balRows[0].balance || 0);
    }

    // prepare formatted plan similar to recent API
    const activated = formatDate(updatedRow?.date);
    const expiry = formatDate(updatedRow?.exp_date);
    const pendingBalance = updatedBalance || 0;
    const status = expiry && new Date(expiry) < new Date(formatDate(new Date())) ? "Expired" : "Active";

    function formatDurationLocal(duration, category) {
      const v = Number(duration);
      if (!v || !category) return "";
      const unit = String(category).trim().toLowerCase();
      const suffix = v > 1 ? `${unit}s` : unit;
      return `${v} ${suffix.charAt(0).toUpperCase()}${suffix.slice(1)}`;
    }

    const plan = updatedRow
      ? {
          id: updatedRow.membership_plan_id,
          name: updatedRow.plan_name,
          duration: formatDurationLocal(updatedRow.duration, updatedRow.duration_category),
          activated,
          expiry,
          amount: Number(updatedRow.total_amount || 0),
          pendingBalance,
          status,
          raw: { ...updatedRow, transaction_balance: updatedBalance },
        }
      : null;

    return NextResponse.json({ success: true, membership_plan_id: targetMembershipPlanId, obj_id: usedObjId, plan, raw: updatedRow }, { status: 200 });
  } catch (error) {
    console.error("member_profile_recent_active_plans error", error);
    return NextResponse.json(
      { error: "Unable to load membership plans right now." },
      { status: 500 }
    );
  }
}
