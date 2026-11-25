import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";
import { queuePrivilegeCommand } from "@/lib/deviceCommands";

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
      planId,
      planName,
      trainerId = "",
      renewDate,
      expiryDate,
      durationValue,
      durationUnit,
      totalAmount,
      discountAmount = 0,
      amountPaidNow,
      pendingAmount,
      paymentMethod = "Cash",
      billNo: billNoFromBody,
      bill_no: billNoAlt,
      checksum = false,
    } = body || {};

    const billNo = String(billNoFromBody || billNoAlt || "").trim();

    if (!membershipId || !planId || !planName || !renewDate || !expiryDate || !durationValue || !durationUnit || totalAmount === undefined || amountPaidNow === undefined || pendingAmount === undefined || !billNo) {
      return NextResponse.json({ error: "Missing required fields." }, { status: 400 });
    }

    const duration = Number(durationValue);
    if (!Number.isFinite(duration) || duration <= 0) {
      return NextResponse.json({ error: "Invalid duration." }, { status: 400 });
    }

    const totalAmountNumber = Math.round(Number(totalAmount) || 0);
    const discountNumber = Math.max(Math.round(Number(discountAmount) || 0), 0);
    const netAmount = Math.max(totalAmountNumber - discountNumber, 0);
    const amountPaidNumber = Math.min(Math.max(Math.round(Number(amountPaidNow) || 0), 0), netAmount);
    const pendingBalance = Math.max(Math.round(Number(pendingAmount) || 0), 0);
    const computedPending = Math.max(netAmount - amountPaidNumber, 0);
    const normalizedPending = Math.min(Math.max(pendingBalance, 0), computedPending);

    const normalizedRenewDate = normalizeDate(renewDate);
    const normalizedExpiryDate = normalizeDate(expiryDate);
    if (!normalizedRenewDate || !normalizedExpiryDate) {
      return NextResponse.json({ error: "Invalid date supplied." }, { status: 400 });
    }

    const transactionId = generateRandomId();
    let membershipPlanId = generateRandomId();
    let objId = generateRandomId();
    if (objId === transactionId) {
      objId = generateRandomId();
    }
    if (membershipPlanId === transactionId) {
      membershipPlanId = generateRandomId();
    }
    if (membershipPlanId === objId) {
      membershipPlanId = generateRandomId();
    }
    const safeTrainerId = String(trainerId || "NA").trim() || "NA";
    const safePlanName = String(planName).trim();
    const safeMembershipId = String(membershipId).trim();
    const safeDurationUnit = String(durationUnit).trim();
    const safePaymentMethod = String(paymentMethod || "Cash").trim() || "Cash";
    const safeBillNo = String(billNo).trim();

    // Check if same plan already exists and is still active (exp_date >= today)
    try {
      const today = new Date().toISOString().split("T")[0];
      const existingPlan = await query(
        "SELECT COUNT(*) AS count FROM add_membership_plan WHERE membership_id = ? AND plan_name = ? AND exp_date >= ?",
        [safeMembershipId, safePlanName, today]
      );
      const existingCount = (existingPlan && existingPlan[0] && existingPlan[0].count) || 0;
      if (Number(existingCount) > 0) {
        return NextResponse.json({ error: "Plan Already Exist, Use renew to add existing plan" }, { status: 409 });
      }
    } catch (e) {
      console.error("Error checking existing active plan", e);
      return NextResponse.json({ error: "Unable to verify existing plans." }, { status: 500 });
    }

    // Verify bill_no uniqueness
    try {
      const existingRows = await query(
        "SELECT COUNT(*) AS count FROM add_membership_plan WHERE bill_no = ?",
        [safeBillNo]
      );
      const billCount = (existingRows && existingRows[0] && existingRows[0].count) || 0;
      if (Number(billCount) > 0) {
        return NextResponse.json({ error: "Bill No aleady exist" }, { status: 409 });
      }
    } catch (e) {
      console.error("Error checking bill_no uniqueness", e);
      return NextResponse.json({ error: "Unable to verify bill number." }, { status: 500 });
    }

    await query(
      "INSERT INTO add_membership_plan (obj_id, date, membership_plan_id, membership_id, transaction_id, bill_no, plan_name, trainer_id, duration, duration_category, exp_date, total_amount, discount, amount_paid, payment_method) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        objId,
        normalizedRenewDate,
        membershipPlanId,
        safeMembershipId,
        transactionId,
        safeBillNo,
        safePlanName,
        safeTrainerId,
        duration,
        safeDurationUnit,
        normalizedExpiryDate,
        totalAmountNumber,
        discountNumber,
        amountPaidNumber,
        safePaymentMethod,
      ]
    );

    const balanceObjId = generateRandomId();

    await query(
      "INSERT INTO balance (obj_id, membership_plan_id, membership_id, transaction_id, balance, bill_no) VALUES (?, ?, ?, ?, ?, ?)",
      [balanceObjId, membershipPlanId, safeMembershipId, transactionId, normalizedPending, safeBillNo]
    );

    let ptObjId = null;
    if (checksum) {
      ptObjId = generateRandomId();
      if (ptObjId === transactionId) ptObjId = generateRandomId();
      if (ptObjId === objId) ptObjId = generateRandomId();

      await query(
        "INSERT INTO pt_membership_plan (obj_id, date, membership_id, membership_plan_id, plan_name) VALUES (?, ?, ?, ?, ?)",
        [ptObjId, normalizedRenewDate, safeMembershipId, membershipPlanId, safePlanName]
      );
    }

    // Grant device access — failure must not affect the plan save response
    try {
      await queuePrivilegeCommand(safeMembershipId, 1);
    } catch (cmdErr) {
      console.error("add_membership_plan: device command failed:", cmdErr);
    }

    return NextResponse.json(
      {
        objId,
        membershipPlanId,
        transactionId,
        ptObjId,
        message: "Membership plan added successfully.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("add_membership_plan error", error);
    return NextResponse.json(
      { error: "Unable to add membership plan right now." },
      { status: 500 }
    );
  }
}
