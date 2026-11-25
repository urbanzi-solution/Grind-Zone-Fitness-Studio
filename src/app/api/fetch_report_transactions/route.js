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

// ---------------------------------------------------------------------------
// Helper: given a result-set, attach isEdited / editedSource / isWriteOff /
// writeOffAmount by joining the enrichment columns that are already present
// after the JOIN-based queries.  This replaces all four per-row await calls.
// ---------------------------------------------------------------------------
function enrichRows(rows) {
  return rows.map((r) => {
    const balance      = r.balance      ?? 0;
    const amount_paid  = r.amount_paid  ?? 0;
    const isWriteOff   = Number(amount_paid) === 0 && Number(balance) === 0;

    // prev_balance is only meaningful as writeOffAmount for write-off rows
    const writeOffAmount = isWriteOff
      ? (r.prev_balance ?? 0)
      : null;

    const isEdited =
      r.is_edited_amp == 1 || r.is_edited_txn == 1 ? true : false;

    const editedSource = r.is_edited_amp == 1
      ? "edited_add_membership_plan"
      : r.is_edited_txn == 1
        ? "edited_transaction"
        : null;

    // Strip the helper columns from the outgoing payload
    const {
      prev_balance,
      is_edited_amp,
      is_edited_txn,
      ...rest
    } = r;

    return {
      ...rest,
      balance,
      isWriteOff,
      writeOffAmount,
      isEdited,
      editedSource,
    };
  });
}

// ---------------------------------------------------------------------------
// Build the enrichment JOINs that are appended to BOTH main queries.
// Returns a SQL fragment string; caller supplies the table alias.
// alias = "amp" | "t"
// ---------------------------------------------------------------------------
function enrichmentJoins(alias) {
  return `
    -- latest balance for this transaction
    LEFT JOIN (
      SELECT transaction_id, balance,
             ROW_NUMBER() OVER (PARTITION BY transaction_id ORDER BY time_stamp DESC) AS rn
      FROM balance
    ) latest_bal
      ON latest_bal.transaction_id = ${alias}.transaction_id AND latest_bal.rn = 1

    -- second-latest balance for membership_plan_id (used as writeOffAmount)
    LEFT JOIN (
      SELECT membership_plan_id, balance,
             ROW_NUMBER() OVER (PARTITION BY membership_plan_id ORDER BY time_stamp DESC) AS rn
      FROM balance
    ) prev_bal
      ON prev_bal.membership_plan_id = ${alias}.membership_plan_id AND prev_bal.rn = 2

    -- edited flags — collapse to a single column each
    LEFT JOIN (
      SELECT membership_plan_id, transaction_id, bill_no, membership_id, 1 AS flag
      FROM edited_add_membership_plan
    ) eamp
      ON eamp.membership_plan_id = ${alias}.membership_plan_id
     AND eamp.transaction_id     = ${alias}.transaction_id
     AND eamp.bill_no            = ${alias}.bill_no
     AND eamp.membership_id      = ${alias}.membership_id

    LEFT JOIN (
      SELECT membership_plan_id, transaction_id, bill_no, membership_id, 1 AS flag
      FROM edited_transaction
    ) etxn
      ON etxn.membership_plan_id = ${alias}.membership_plan_id
     AND etxn.transaction_id     = ${alias}.transaction_id
     AND etxn.bill_no            = ${alias}.bill_no
     AND etxn.membership_id      = ${alias}.membership_id
  `;
}

export async function POST(request) {
  try {
    // ── Auth ────────────────────────────────────────────────────────────────
    const token = getToken(request);
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    try {
      verifyAccessToken(token);
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // ── Parse body ──────────────────────────────────────────────────────────
    const body = await request.json().catch(() => ({}));
    const {
      type,
      payment_method,
      fromDate,
      toDate,
      searchTerm,
    } = body || {};

    const membershipId = body?.membership_id || body?.membershipId || null;
    const sortOrder    = (body.sortOrder || "desc").toLowerCase() === "asc" ? "ASC" : "DESC";
    const safeLimit    = Math.max(0, Math.floor(Number(body.limit  || 10)));
    const safeOffset   = Math.max(0, Math.floor(Number(body.offset || 0)));

    // =========================================================================
    // BRANCH A — type === "pending"
    // =========================================================================
    if (type === "pending") {
      // Step 1: membership_plan_ids whose latest balance > 0
      const latestBalanceRows = await query(`
        SELECT membership_plan_id, balance
        FROM (
          SELECT b.membership_plan_id, b.balance,
                 ROW_NUMBER() OVER (PARTITION BY b.membership_plan_id ORDER BY b.time_stamp DESC) AS rn
          FROM balance b
        ) t
        WHERE rn = 1 AND t.balance > 0
        ORDER BY membership_plan_id
      `);

      if (!latestBalanceRows || latestBalanceRows.length === 0) {
        return NextResponse.json({ transactions: [] }, { status: 200 });
      }

      const ids          = latestBalanceRows.map((r) => r.membership_plan_id);
      const placeholders = ids.map(() => "?").join(",");

      // Step 2: Single query — main data + all enrichment via JOINs
      //         (replaces the former 4-queries-per-row loop)
      const rows = await query(
        `
        SELECT
          amp.date,
          amp.membership_plan_id,
          amp.membership_id,
          amp.transaction_id,
          amp.bill_no,
          amp.plan_name,
          amp.amount_paid,
          amp.payment_method,
          m.member_name,
          amp.time_stamp,
          COALESCE(latest_bal.balance, 0)    AS balance,
          prev_bal.balance                   AS prev_balance,
          COALESCE(eamp.flag, 0)             AS is_edited_amp,
          COALESCE(etxn.flag, 0)             AS is_edited_txn
        FROM add_membership_plan amp
        LEFT JOIN add_members m
          ON m.membership_id = amp.membership_id
        ${enrichmentJoins("amp")}
        WHERE amp.membership_plan_id IN (${placeholders})
        ORDER BY amp.time_stamp ${sortOrder}, amp.transaction_id ${sortOrder}
        LIMIT ${safeLimit} OFFSET ${safeOffset}
        `,
        [...ids]
      );

      const enriched = enrichRows(rows || []);
      return NextResponse.json({ transactions: enriched }, { status: 200 });
    }

    // =========================================================================
    // BRANCH B — all / payment_method / date-range / search
    // =========================================================================

    // Build WHERE clauses for each half of the UNION
    const ampWhere  = [];
    const ampParams = [];
    const txnWhere  = [];
    const txnParams = [];

    if (payment_method) {
      ampWhere.push("amp.payment_method = ?");
      ampParams.push(payment_method);
      txnWhere.push("t.payment_method = ?");
      txnParams.push(payment_method);
    }

    if (membershipId) {
      ampWhere.push("amp.membership_id = ?");
      ampParams.push(membershipId);
      txnWhere.push("t.membership_id = ?");
      txnParams.push(membershipId);
    }

    if (fromDate) {
      ampWhere.push("amp.date >= ?");
      ampParams.push(fromDate);
      txnWhere.push("t.date >= ?");
      txnParams.push(fromDate);
    }

    if (toDate) {
      ampWhere.push("amp.date <= ?");
      ampParams.push(toDate);
      txnWhere.push("t.date <= ?");
      txnParams.push(toDate);
    }

    if (searchTerm) {
      ampWhere.push("(m.member_name LIKE ? OR amp.membership_id LIKE ? OR amp.bill_no LIKE ?)");
      ampParams.push(`%${searchTerm}%`, `%${searchTerm}%`, `%${searchTerm}%`);
      txnWhere.push("(m.member_name LIKE ? OR t.membership_id LIKE ? OR t.bill_no LIKE ?)");
      txnParams.push(`%${searchTerm}%`, `%${searchTerm}%`, `%${searchTerm}%`);
    }

    const ampWhereSql = ampWhere.length ? `WHERE ${ampWhere.join(" AND ")}` : "";
    const txnWhereSql = txnWhere.length ? `WHERE ${txnWhere.join(" AND ")}` : "";

    // Single query — UNION of both tables, each enriched via JOINs.
    // Enrichment columns (balance, prev_balance, is_edited_*) are selected
    // in both halves so the UNION columns align.
    const sql = `
      SELECT
        amp.date,
        amp.membership_plan_id,
        amp.membership_id,
        amp.transaction_id,
        amp.bill_no,
        amp.plan_name,
        amp.amount_paid,
        amp.payment_method,
        m.member_name,
        amp.time_stamp,
        'add_membership_plan'              AS source,
        COALESCE(latest_bal.balance, 0)   AS balance,
        prev_bal.balance                  AS prev_balance,
        COALESCE(eamp.flag, 0)            AS is_edited_amp,
        COALESCE(etxn.flag, 0)            AS is_edited_txn
      FROM add_membership_plan amp
      LEFT JOIN add_members m
        ON m.membership_id = amp.membership_id
      ${enrichmentJoins("amp")}
      ${ampWhereSql}

      UNION ALL

      SELECT
        t.date,
        t.membership_plan_id,
        t.membership_id,
        t.transaction_id,
        t.bill_no,
        t.plan_name,
        t.amount_paid,
        t.payment_method,
        m.member_name,
        t.time_stamp,
        'transaction'                     AS source,
        COALESCE(latest_bal.balance, 0)   AS balance,
        prev_bal.balance                  AS prev_balance,
        COALESCE(eamp.flag, 0)            AS is_edited_amp,
        COALESCE(etxn.flag, 0)            AS is_edited_txn
      FROM transaction t
      LEFT JOIN add_members m
        ON m.membership_id = t.membership_id
      ${enrichmentJoins("t")}
      ${txnWhereSql}

      ORDER BY time_stamp ${sortOrder}, transaction_id ${sortOrder}
      LIMIT ${safeLimit} OFFSET ${safeOffset}
    `;

    const combinedParams = [...ampParams, ...txnParams];
    const rows = await query(sql, combinedParams);

    const enriched = enrichRows(rows || []);
    return NextResponse.json({ transactions: enriched }, { status: 200 });

  } catch (error) {
    console.error("fetch_report_transactions error", error);
    return NextResponse.json(
      { error: "Unable to fetch transactions right now." },
      { status: 500 }
    );
  }
}