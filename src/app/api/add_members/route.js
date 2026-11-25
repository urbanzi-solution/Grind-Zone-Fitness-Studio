import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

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

    const body = await request.json();
    const {
      name,
      memberId,
      category,
      joinDate,
      gender,
      dob,
      weight,
      height,
      bloodGroup,
      phoneNo,
      whatsappNo,
      address,
      addPlan = false,
      plan = null,
    } = body || {};

    if (!name || !memberId) {
      return NextResponse.json({ error: "Name and Member ID are required." }, { status: 400 });
    }

    const weightNumber = weight ? Number(weight) : null;
    const heightNumber = height ? Number(height) : null;

    if ((weight && (!Number.isFinite(weightNumber) || weightNumber < 0)) || (height && (!Number.isFinite(heightNumber) || heightNumber < 0))) {
      return NextResponse.json({ error: "Height and weight must be positive numbers." }, { status: 400 });
    }

    const trimmedName = String(name).trim();
    const trimmedMemberId = String(memberId).trim();
    // check if membership id already exists
    const existing = await query(
      "SELECT COUNT(*) AS cnt FROM add_members WHERE membership_id = ?",
      [trimmedMemberId]
    );
    const existsCount = (existing && existing[0] && (existing[0].cnt ?? existing[0].COUNT)) || 0;
    if (Number(existsCount) > 0) {
      return NextResponse.json({ error: "Memebre ID aleady exist" }, { status: 409 });
    }
    const trimmedJoinDate = joinDate ? String(joinDate).trim() : null;
    const trimmedGender = gender ? String(gender).trim() : null;
    const trimmedDob = dob ? String(dob).trim() : null;
    const trimmedBloodGroup = bloodGroup ? String(bloodGroup).trim() : null;
    const trimmedPhoneNo = phoneNo ? String(phoneNo).trim() : null;
    const trimmedWhatsappNo = whatsappNo ? String(whatsappNo).trim() : null;
    const trimmedAddress = address ? String(address).trim() : null;
    const objId = generateObjId();

    await query(
      "INSERT INTO add_members (obj_id, membership_id, member_name, joining_date, gender, dob, weight, height, blood_group, phone_no, whatsup_no, address) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        objId,
        trimmedMemberId,
        trimmedName,
        trimmedJoinDate,
        trimmedGender,
        trimmedDob,
        weightNumber !== null ? String(weightNumber) : null,
        heightNumber !== null ? String(heightNumber) : null,
        trimmedBloodGroup,
        trimmedPhoneNo,
        trimmedWhatsappNo,
        trimmedAddress,
      ]
    );

    if (category) {
      await query(
        "INSERT INTO member_category (obj_id, membership_id, category) VALUES (?, ?, ?)",
        [generateObjId(), trimmedMemberId, String(category).trim()]
      );
    }

    // ── Optional plan insertion ──────────────────────────────────────────────
    let planResult = null;
    if (addPlan && plan) {
      try {
        const {
          planId = "",
          planName,
          trainerId = "",
          billNo: billNoRaw,
          renewDate,
          expiryDate,
          durationValue,
          durationUnit,
          totalAmount,
          discountAmount = 0,
          amountPaidNow,
          pendingAmount,
          paymentMethod = "Cash",
          ptPlan = false,
        } = plan;

        const safeBillNo = String(billNoRaw || "").trim();

        if (!planName || !safeBillNo || !renewDate || !expiryDate || !durationValue || !durationUnit || totalAmount === undefined || amountPaidNow === undefined || pendingAmount === undefined) {
          return NextResponse.json({ error: "Missing required plan fields." }, { status: 400 });
        }

        const duration = Number(durationValue);
        if (!Number.isFinite(duration) || duration <= 0) {
          return NextResponse.json({ error: "Invalid plan duration." }, { status: 400 });
        }

        const normalizedRenewDate = normalizeDate(renewDate);
        const normalizedExpiryDate = normalizeDate(expiryDate);
        if (!normalizedRenewDate || !normalizedExpiryDate) {
          return NextResponse.json({ error: "Invalid plan date supplied." }, { status: 400 });
        }

        // Verify bill_no uniqueness
        const existingBill = await query(
          "SELECT COUNT(*) AS count FROM add_membership_plan WHERE bill_no = ?",
          [safeBillNo]
        );
        const billCount = (existingBill && existingBill[0] && existingBill[0].count) || 0;
        if (Number(billCount) > 0) {
          return NextResponse.json({ error: "Bill No aleady exist" }, { status: 409 });
        }

        const totalAmountNumber = Math.round(Number(totalAmount) || 0);
        const discountNumber = Math.max(Math.round(Number(discountAmount) || 0), 0);
        const netAmount = Math.max(totalAmountNumber - discountNumber, 0);
        const amountPaidNumber = Math.min(Math.max(Math.round(Number(amountPaidNow) || 0), 0), netAmount);
        const pendingBalance = Math.max(Math.round(Number(pendingAmount) || 0), 0);
        const computedPending = Math.max(netAmount - amountPaidNumber, 0);
        const normalizedPending = Math.min(Math.max(pendingBalance, 0), computedPending);

        const transactionId = generateObjId();
        const membershipPlanId = generateObjId();
        const balanceObjId = generateObjId();
        const safeTrainerId = String(trainerId || "NA").trim() || "NA";
        const safePlanName = String(planName).trim();
        const safeDurationUnit = String(durationUnit).trim();
        const safePaymentMethod = String(paymentMethod || "Cash").trim() || "Cash";

        await query(
          "INSERT INTO add_membership_plan (obj_id, date, membership_plan_id, membership_id, transaction_id, bill_no, plan_name, trainer_id, duration, duration_category, exp_date, total_amount, discount, amount_paid, payment_method) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          [
            generateObjId(),
            normalizedRenewDate,
            membershipPlanId,
            trimmedMemberId,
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

        await query(
          "INSERT INTO balance (obj_id, membership_plan_id, membership_id, transaction_id, balance, bill_no) VALUES (?, ?, ?, ?, ?, ?)",
          [balanceObjId, membershipPlanId, trimmedMemberId, transactionId, normalizedPending, safeBillNo]
        );

        if (ptPlan) {
          await query(
            "INSERT INTO pt_membership_plan (obj_id, date, membership_id, membership_plan_id, plan_name) VALUES (?, ?, ?, ?, ?)",
            [generateObjId(), normalizedRenewDate, trimmedMemberId, membershipPlanId, safePlanName]
          );
        }

        planResult = { membershipPlanId, transactionId };
      } catch (planError) {
        console.error("Plan insertion error after member save", planError);
        return NextResponse.json({ error: "Member saved but plan could not be added. Please add the plan manually." }, { status: 207 });
      }
    }

    return NextResponse.json(
      { message: "Member saved successfully.", ...(planResult ? { plan: planResult } : {}) },
      { status: 201 }
    );
  } catch (error) {
    console.error("Add member error", error);
    return NextResponse.json({ error: "Unable to save member right now." }, { status: 500 });
  }
}

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;

  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }

  return null;
}

function generateObjId() {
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
