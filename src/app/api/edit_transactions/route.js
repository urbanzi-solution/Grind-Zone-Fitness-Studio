import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

// ── helpers ───────────────────────────────────────────────────────────────────

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;

  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }
  return null;
}

function generateRandomId() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let id = "";
  for (let i = 0; i < 8; i++) {
    id += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return id;
}

function normalizeDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().split("T")[0];
}

/**
 * Builds a dynamic SET clause from only the fields that differ from the DB row.
 * Returns { setClause, values } or null if nothing changed.
 */
function buildDiff(incoming, existing) {
  const parts  = [];
  const values = [];

  for (const [col, newVal] of Object.entries(incoming)) {
    // eslint-disable-next-line eqeqeq
    if (newVal != null && String(newVal) !== String(existing[col] ?? "")) {
      parts.push(`\`${col}\` = ?`);
      values.push(newVal);
    }
  }

  if (parts.length === 0) return null;
  return { setClause: parts.join(", "), values };
}

/**
 * Upserts a row in the balance table.
 * - Existing row (same transaction_id + bill_no) → UPDATE balance + refresh time_stamp
 * - No existing row                               → INSERT new row
 * Skips entirely when balance is null / undefined.
 */
async function upsertBalance({ transactionId, billNo, membershipPlanId, membershipId, balance }) {
  const existing = await query(
    "SELECT obj_id FROM balance WHERE transaction_id = ? AND bill_no = ? LIMIT 1",
    [transactionId, billNo]
  );

  if (existing?.length) {
    await query(
      `UPDATE balance
          SET balance            = ?,
              membership_plan_id = ?,
              membership_id      = ?,
              time_stamp         = CURRENT_TIMESTAMP
        WHERE transaction_id = ? AND bill_no = ?`,
      [balance, membershipPlanId, membershipId, transactionId, billNo]
    );
    return { objId: existing[0].obj_id, action: "updated" };
  }

  const newObjId = generateRandomId();
  await query(
    `INSERT INTO balance
       (obj_id, membership_plan_id, membership_id, transaction_id, bill_no, balance)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [newObjId, membershipPlanId, membershipId, transactionId, billNo, balance]
  );
  return { objId: newObjId, action: "inserted" };
}

// ── route handler ─────────────────────────────────────────────────────────────

export async function POST(request) {
  try {
    // 1. Auth
    const token = getToken(request);
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    try {
      verifyAccessToken(token);
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Parse body
    const body = await request.json().catch(() => ({}));
    console.log("[edit_transactions] received body:", body);

    const {
      membershipId,
      membershipPlanId,
      planName,
      billNo: billNoFromBody,
      bill_no: billNoAlt,
      amountPaid,
      pendingBalance,       // → balance table
      paymentMethod,
      paymentDate,
      transaction_id: txFromBody,
    } = body || {};

    const billNo        = String(billNoFromBody || billNoAlt || "").trim();
    const transactionId = String(txFromBody     || "").trim();

    // 3. Only bill_no + transaction_id are required to locate the record
    if (!billNo || !transactionId) {
      return NextResponse.json(
        { error: "Missing required fields: bill_no, transaction_id." },
        { status: 400 }
      );
    }

    // Normalise date only when provided
    let normalizedDate = null;
    if (paymentDate) {
      normalizedDate = normalizeDate(paymentDate);
      if (!normalizedDate) {
        return NextResponse.json({ error: "Invalid paymentDate." }, { status: 400 });
      }
    }

    // Normalise pendingBalance — must be a non-negative integer when present
    const resolvedBalance =
      pendingBalance !== undefined && pendingBalance !== null
        ? Math.max(Math.round(Number(pendingBalance) || 0), 0)
        : null;

    // 4. Identify source table — add_membership_plan takes priority over transaction
    const ampRows = await query(
      "SELECT * FROM add_membership_plan WHERE transaction_id = ? AND bill_no = ? ORDER BY time_stamp DESC LIMIT 1",
      [transactionId, billNo]
    );
    const txRows = await query(
      "SELECT * FROM `transaction` WHERE transaction_id = ? AND bill_no = ? ORDER BY time_stamp DESC LIMIT 1",
      [transactionId, billNo]
    );

    const ampRow = ampRows?.[0] ?? null;
    const txRow  = txRows?.[0]  ?? null;

    if (!ampRow && !txRow) {
      return NextResponse.json(
        { error: "No record found with the given bill_no and transaction_id." },
        { status: 404 }
      );
    }

    // ── branch: add_membership_plan ───────────────────────────────────────────
    if (ampRow) {
      // Resolved IDs — fall back to existing DB values when not provided by caller
      const resolvedPlanId      = membershipPlanId || ampRow.membership_plan_id;
      const resolvedMembershipId = membershipId    || ampRow.membership_id;

      // Build change map — only columns the caller actually sent
      const incomingAmp = {
        ...(normalizedDate !== null                         && { date:               normalizedDate }),
        ...(membershipPlanId                                && { membership_plan_id: membershipPlanId }),
        ...(membershipId                                    && { membership_id:      membershipId }),
        ...(planName                                        && { plan_name:          planName }),
        ...(amountPaid !== undefined && amountPaid !== null && {
          amount_paid: Math.max(Math.round(Number(amountPaid) || 0), 0),
        }),
        ...(paymentMethod && { payment_method: String(paymentMethod) }),
      };

      // Diff — only changed columns go into SET
      const diff = buildDiff(incomingAmp, ampRow);

      if (diff) {
        await query(
          `UPDATE add_membership_plan SET ${diff.setClause} WHERE obj_id = ?`,
          [...diff.values, ampRow.obj_id]
        );
        console.log("[edit_transactions] add_membership_plan updated columns:", Object.keys(incomingAmp));
      } else {
        console.log("[edit_transactions] add_membership_plan — no changes detected, skipping UPDATE");
      }

      // Upsert audit row in edited_add_membership_plan
      const auditAmp = {
        date:               normalizedDate || ampRow.date,
        membership_plan_id: resolvedPlanId,
        membership_id:      resolvedMembershipId,
        plan_name:          planName       || ampRow.plan_name,
      };

      const existingEdit = await query(
        "SELECT obj_id FROM edited_add_membership_plan WHERE transaction_id = ? AND bill_no = ? LIMIT 1",
        [transactionId, billNo]
      );

      let editAction;
      if (existingEdit?.length) {
        await query(
          `UPDATE edited_add_membership_plan
              SET date               = ?,
                  membership_plan_id = ?,
                  membership_id      = ?,
                  plan_name          = ?,
                  time_stamp         = CURRENT_TIMESTAMP
            WHERE transaction_id = ? AND bill_no = ?`,
          [auditAmp.date, auditAmp.membership_plan_id, auditAmp.membership_id, auditAmp.plan_name, transactionId, billNo]
        );
        editAction = { objId: existingEdit[0].obj_id, action: "updated" };
      } else {
        const newObjId = generateRandomId();
        await query(
          `INSERT INTO edited_add_membership_plan
             (obj_id, date, membership_plan_id, membership_id, transaction_id, bill_no, plan_name)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [newObjId, auditAmp.date, auditAmp.membership_plan_id, auditAmp.membership_id, transactionId, billNo, auditAmp.plan_name]
        );
        editAction = { objId: newObjId, action: "inserted" };
      }

      // Upsert balance row — only when pendingBalance was sent by the caller
      let balanceAction = null;
      if (resolvedBalance !== null) {
        balanceAction = await upsertBalance({
          transactionId,
          billNo,
          membershipPlanId: resolvedPlanId,
          membershipId:     resolvedMembershipId,
          balance:          resolvedBalance,
        });
        console.log("[edit_transactions] balance upsert (amp):", balanceAction);
      }

      return NextResponse.json(
        {
          success:     true,
          sourceTable: "add_membership_plan",
          changed:     diff ? Object.keys(incomingAmp) : [],
          edit:        editAction,
          balance:     balanceAction,
        },
        { status: 200 }
      );
    }

    // ── branch: transaction ───────────────────────────────────────────────────
    if (txRow) {
      // Resolved IDs — fall back to existing DB values when not provided by caller
      const resolvedPlanId       = membershipPlanId || txRow.membership_plan_id;
      const resolvedMembershipId = membershipId     || txRow.membership_id;

      // Build change map — only columns the caller actually sent
      const incomingTx = {
        ...(normalizedDate !== null                         && { date:               normalizedDate }),
        ...(membershipPlanId                                && { membership_plan_id: membershipPlanId }),
        ...(membershipId                                    && { membership_id:      membershipId }),
        ...(planName                                        && { plan_name:          planName }),
        ...(amountPaid !== undefined && amountPaid !== null && {
          amount_paid: Math.max(Math.round(Number(amountPaid) || 0), 0),
        }),
        ...(paymentMethod && { payment_method: String(paymentMethod) }),
      };

      // Diff — only changed columns go into SET
      const diff = buildDiff(incomingTx, txRow);

      if (diff) {
        await query(
          `UPDATE \`transaction\` SET ${diff.setClause} WHERE obj_id = ?`,
          [...diff.values, txRow.obj_id]
        );
        console.log("[edit_transactions] transaction updated columns:", Object.keys(incomingTx));
      } else {
        console.log("[edit_transactions] transaction — no changes detected, skipping UPDATE");
      }

      // Upsert audit row in edited_transaction
      const auditTx = {
        date:               normalizedDate || txRow.date,
        membership_plan_id: resolvedPlanId,
        membership_id:      resolvedMembershipId,
        plan_name:          planName       || txRow.plan_name,
      };

      const existingEdit = await query(
        "SELECT obj_id FROM edited_transaction WHERE transaction_id = ? AND bill_no = ? LIMIT 1",
        [transactionId, billNo]
      );

      let editAction;
      if (existingEdit?.length) {
        await query(
          `UPDATE edited_transaction
              SET date               = ?,
                  membership_plan_id = ?,
                  membership_id      = ?,
                  plan_name          = ?,
                  time_stamp         = CURRENT_TIMESTAMP
            WHERE transaction_id = ? AND bill_no = ?`,
          [auditTx.date, auditTx.membership_plan_id, auditTx.membership_id, auditTx.plan_name, transactionId, billNo]
        );
        editAction = { objId: existingEdit[0].obj_id, action: "updated" };
      } else {
        const newObjId = generateRandomId();
        await query(
          `INSERT INTO edited_transaction
             (obj_id, date, membership_plan_id, membership_id, transaction_id, bill_no, plan_name)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [newObjId, auditTx.date, auditTx.membership_plan_id, auditTx.membership_id, transactionId, billNo, auditTx.plan_name]
        );
        editAction = { objId: newObjId, action: "inserted" };
      }

      // Upsert balance row — only when pendingBalance was sent by the caller
      let balanceAction = null;
      if (resolvedBalance !== null) {
        balanceAction = await upsertBalance({
          transactionId,
          billNo,
          membershipPlanId: resolvedPlanId,
          membershipId:     resolvedMembershipId,
          balance:          resolvedBalance,
        });
        console.log("[edit_transactions] balance upsert (tx):", balanceAction);
      }

      return NextResponse.json(
        {
          success:     true,
          sourceTable: "transaction",
          changed:     diff ? Object.keys(incomingTx) : [],
          edit:        editAction,
          balance:     balanceAction,
        },
        { status: 200 }
      );
    }

    return NextResponse.json({ error: "Unexpected server error." }, { status: 500 });

  } catch (error) {
    console.error("[edit_transactions] error:", error);
    return NextResponse.json({ error: "Unable to edit transaction right now." }, { status: 500 });
  }
}