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

function generateRandomId() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let value = "";
  for (let i = 0; i < 8; i += 1) {
    value += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return value;
}

function normalizeDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().split("T")[0];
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
    const {
      membershipId,
      membershipPlanId,
      planName,
      billNo: billNoFromBody,
      bill_no: billNoAlt,
      amountPaid,
      paymentMethod = "Cash",
      paymentDate,
    } = body || {};

    const billNo = String(billNoFromBody || billNoAlt || "").trim();

    if (!membershipId || !membershipPlanId || !planName || amountPaid === undefined || !paymentDate || !billNo) {
      return NextResponse.json({ error: "Missing required fields." }, { status: 400 });
    }

    const amountPaidNumber = Math.max(Math.round(Number(amountPaid) || 0), 0);
    if (!Number.isFinite(amountPaidNumber) || amountPaidNumber <= 0) {
      return NextResponse.json({ error: "Invalid amount." }, { status: 400 });
    }

    const normalizedDate = normalizeDate(paymentDate);
    if (!normalizedDate) {
      return NextResponse.json({ error: "Invalid payment date." }, { status: 400 });
    }

    const latestBalanceRow = await query(
      "SELECT balance FROM balance WHERE membership_id = ? AND membership_plan_id = ? ORDER BY time_stamp DESC LIMIT 1",
      [membershipId, membershipPlanId]
    );

    const previousBalance = latestBalanceRow?.[0]?.balance ?? 0;
    const prevBalanceNumber = Math.max(Math.round(Number(previousBalance) || 0), 0);
    const newBalance = Math.max(prevBalanceNumber - amountPaidNumber, 0);

    const transactionId = generateRandomId();
    let balanceObjId = generateRandomId();
    let transactionObjId = generateRandomId();
    if (balanceObjId === transactionObjId) {
      balanceObjId = generateRandomId();
    }

    const safeBillNo = String(billNo).trim();

    await query(
      "INSERT INTO `transaction` (obj_id, date, membership_plan_id, membership_id, transaction_id, bill_no, plan_name, amount_paid, payment_method) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [transactionObjId, normalizedDate, membershipPlanId, membershipId, transactionId, safeBillNo, planName, amountPaidNumber, String(paymentMethod || "Cash").trim() || "Cash"]
    );

    await query(
      "INSERT INTO balance (obj_id, membership_plan_id, membership_id, transaction_id, bill_no, balance) VALUES (?, ?, ?, ?, ?, ?)",
      [balanceObjId, membershipPlanId, membershipId, transactionId, safeBillNo, newBalance]
    );

    return NextResponse.json(
      {
        transactionId,
        balance: newBalance,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("add_balance error", error);
    return NextResponse.json(
      { error: "Unable to add balance right now." },
      { status: 500 }
    );
  }
}
