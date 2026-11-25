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
    console.log("write_off received body:", body);

    const {
      membershipId,
      membershipPlanId,
      planName,
      billNo: billNoFromBody,
      bill_no: billNoAlt,
      paymentMethod = "Write Off",
      paymentDate,
    } = body || {};

    const billNo = String(billNoFromBody || billNoAlt || "").trim();

    const normalizedDate = normalizeDate(paymentDate) || new Date().toISOString().split("T")[0];

    if (!membershipId || !membershipPlanId || !planName || !billNo) {
      return NextResponse.json({ error: "Missing required fields." }, { status: 400 });
    }

    const transactionId = generateRandomId();
    let transactionObjId = generateRandomId();
    if (!transactionObjId) transactionObjId = generateRandomId();

    const safeBillNo = String(billNo).trim();

    // Insert transaction with amount_paid set to 0 for write-off
    await query(
      "INSERT INTO `transaction` (obj_id, date, membership_plan_id, membership_id, transaction_id, bill_no, plan_name, amount_paid, payment_method) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [transactionObjId, normalizedDate, membershipPlanId, membershipId, transactionId, safeBillNo, planName, 0, String(paymentMethod || "Write Off").trim() || "Write Off"]
    );

    // Also insert a balance row with balance = 0
    let balanceObjId = generateRandomId();
    if (balanceObjId === transactionObjId) {
      balanceObjId = generateRandomId();
    }

    await query(
      "INSERT INTO balance (obj_id, membership_plan_id, membership_id, transaction_id, bill_no, balance) VALUES (?, ?, ?, ?, ?, ?)",
      [balanceObjId, membershipPlanId, membershipId, transactionId, safeBillNo, 0]
    );

    return NextResponse.json({ transactionId }, { status: 201 });
  } catch (error) {
    console.error("add_balance error", error);
    return NextResponse.json(
      { error: "Unable to add balance right now." },
      { status: 500 }
    );
  }
}
