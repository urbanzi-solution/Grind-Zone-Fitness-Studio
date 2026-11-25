import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

function formatDate(raw) {
  if (!raw) return null;
  const d = new Date(raw);
  if (isNaN(d.getTime())) return String(raw);
  return d.toISOString().split("T")[0]; // "YYYY-MM-DD"
}

function normalizeMethod(raw) {
  if (!raw) return "unknown";
  const val = String(raw).toLowerCase().trim();
  if (val === "cash") return "cash";
  if (val === "card" || val === "credit_card" || val === "debit_card") return "card";
  if (val === "upi") return "upi";
  if (val === "cheque" || val === "check") return "cheque";
  if (val === "write_off" || val === "writeoff") return "write_off";
  return val; // pass through anything else as-is
}

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;

  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }

  return null; // FIX: was returning "card" (orphaned SQL garbage)
}

export async function POST(request) {
  try {
    // FIX: verify the token — was extracted but never used
    const token = getToken(request);
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const decoded = verifyAccessToken(token);
    if (!decoded) {
      return NextResponse.json({ error: "Invalid or expired token" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { membershipId, viewAll = false } = body || {};

    if (!membershipId || typeof membershipId !== "string") {
      return NextResponse.json({ error: "membershipId is required" }, { status: 400 });
    }

    const limitClause = viewAll ? "" : "LIMIT 3";

    // FIX: added membership_plan_id to both SELECT arms of the UNION ALL
    // (was missing from the second arm, breaking write-off lookup later)
    const combined = (
      await query(
        `
        SELECT
          plan_name,
          date,
          amount_paid,
          payment_method,
          bill_no,
          transaction_id,
          time_stamp,
          membership_plan_id
        FROM add_membership_plan
        WHERE membership_id = ?
        UNION ALL
        SELECT
          plan_name,
          date,
          amount_paid,
          payment_method,
          bill_no,
          transaction_id,
          time_stamp,
          membership_plan_id
        FROM \`transaction\`
        WHERE membership_id = ?
        ORDER BY time_stamp DESC
        ${limitClause}
      `,
        [membershipId, membershipId]
      )
    ).map((row) => ({
      plan: row.plan_name || row.plan || "Plan",
      date: formatDate(row.date),
      amount: Number(row.amount_paid || row.amount || 0),
      method: normalizeMethod(row.payment_method),
      bill_no: row.bill_no || null,
      transaction_id: row.transaction_id || null,
      balance: null,
      edited: false,
      membership_plan_id: row.membership_plan_id || null, // FIX: was missing from this .map()
      previous_balance: null,
    }));

    // Collect all transaction_ids present in this result set
    const transactionIds = combined
      .map((r) => r.transaction_id)
      .filter(Boolean);

    if (transactionIds.length) {
      const placeholders = transactionIds.map(() => "?").join(",");

      // Fetch the latest balance row per transaction_id for this member
      const balRows = await query(
        `
        SELECT transaction_id, balance
        FROM (
          SELECT
            transaction_id,
            balance,
            ROW_NUMBER() OVER (
              PARTITION BY transaction_id
              ORDER BY time_stamp DESC
            ) AS rn
          FROM balance
          WHERE membership_id = ?
            AND transaction_id IN (${placeholders})
        ) t
        WHERE t.rn = 1
        `,
        [membershipId, ...transactionIds]
      );

      // Build a map: transaction_id -> balance
      const balMap = new Map(
        (balRows || []).map((br) => [br.transaction_id, Number(br.balance ?? 0)])
      );

      // Attach balance to each transaction row
      combined.forEach((r) => {
        if (r.transaction_id && balMap.has(r.transaction_id)) {
          r.balance = balMap.get(r.transaction_id);
        }
      });

      // Check edited tables for matching transaction_id + bill_no
      const editedRowsTrans = await query(
        `SELECT transaction_id, bill_no FROM edited_transaction WHERE membership_id = ? AND transaction_id IN (${placeholders})`,
        [membershipId, ...transactionIds]
      );

      const editedRowsAdd = await query(
        `SELECT transaction_id, bill_no FROM edited_add_membership_plan WHERE membership_id = ? AND transaction_id IN (${placeholders})`,
        [membershipId, ...transactionIds]
      );

      const editedSet = new Set();
      (editedRowsTrans || []).forEach((r) => {
        if (r.transaction_id && r.bill_no) editedSet.add(`${r.transaction_id}::${r.bill_no}`);
      });
      (editedRowsAdd || []).forEach((r) => {
        if (r.transaction_id && r.bill_no) editedSet.add(`${r.transaction_id}::${r.bill_no}`);
      });

      combined.forEach((r) => {
        if (r.transaction_id && r.bill_no) {
          r.edited = editedSet.has(`${r.transaction_id}::${r.bill_no}`) || false;
        }
      });
    }

    // Collect zero-amount plan/bill pairs for write-off lookup
    const zeroPairs = Array.from(
      new Set(
        combined
          .filter((r) => Number(r.amount) === 0 && r.membership_plan_id && r.bill_no)
          .map((r) => `${r.membership_plan_id}::${r.bill_no}`)
      )
    );

    if (zeroPairs.length) {
      const planIds = Array.from(new Set(zeroPairs.map((p) => p.split("::")[0])));
      const billNos = Array.from(new Set(zeroPairs.map((p) => p.split("::")[1])));

      const planPlaceholders = planIds.map(() => "?").join(",");
      const billPlaceholders = billNos.map(() => "?").join(",");

      const balRows = await query(
        `
        SELECT membership_plan_id, bill_no, balance, time_stamp
        FROM balance
        WHERE membership_id = ?
          AND balance > 0
          AND membership_plan_id IN (${planPlaceholders})
          AND bill_no IN (${billPlaceholders})
        ORDER BY time_stamp DESC
        `,
        [membershipId, ...planIds, ...billNos]
      );

      const prevMap = new Map();
      (balRows || []).forEach((row) => {
        const key = `${row.membership_plan_id}::${row.bill_no}`;
        if (!prevMap.has(key)) {
          prevMap.set(key, Number(row.balance || 0));
        }
      });

      combined.forEach((r) => {
        if (Number(r.amount) === 0 && r.membership_plan_id && r.bill_no) {
          const key = `${r.membership_plan_id}::${r.bill_no}`;
          if (prevMap.has(key)) r.previous_balance = prevMap.get(key);
        }
      });
    }

    // Normalize write-off method label
    combined.forEach((r) => {
      if (Number(r.amount) === 0) {
        r.method = "write_off";
      }
    });

    const transactions = viewAll ? combined : combined.slice(0, 3);

    return NextResponse.json({ transactions }, { status: 200 });
  } catch (error) {
    console.error("member_profile_recent_transactions error", error);
    return NextResponse.json(
      { error: "Unable to load transactions right now." },
      { status: 500 }
    );
  }
}