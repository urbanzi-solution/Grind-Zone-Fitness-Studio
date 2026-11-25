import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

export async function POST(request) {
  try {
    const token = getToken(request);
    if (!token) {
      return NextResponse.json({ error: "Unauthorized Request," }, { status: 401 });
    }

    try {
      verifyAccessToken(token);
    } catch (err) {
      return NextResponse.json({ error: "Unauthorized Request," }, { status: 401 });
    }

    const body = await request.json();
    const {
      planName,
      duration,
      durationCategory,
      amount,
      description,
      status,
    } = body || {};

    if (!planName || !duration || !durationCategory || !amount || !description || !status) {
      return NextResponse.json({ error: "All fields are required." }, { status: 400 });
    }

    const durationNumber = Number(duration);
    const amountNumber = Number(amount);
    const category = String(durationCategory).toLowerCase();
    const normalizedStatus = status === "inactive" ? "inactive" : "active";

    if (!Number.isInteger(durationNumber) || durationNumber <= 0) {
      return NextResponse.json({ error: "Duration must be a positive integer." }, { status: 400 });
    }

    if (!Number.isInteger(amountNumber) || amountNumber < 0) {
      return NextResponse.json({ error: "Amount must be a non-negative integer." }, { status: 400 });
    }

    const allowedCategories = ["day", "week", "month", "year"];
    if (!allowedCategories.includes(category)) {
      return NextResponse.json({ error: "Invalid duration category." }, { status: 400 });
    }

    const trimmedName = String(planName).trim();
    const trimmedDescription = String(description).trim();
    const objId = generateObjId();

    // Verify plan_name uniqueness
    try {
      const existingRows = await query(
        "SELECT COUNT(*) AS count FROM add_plan WHERE plan_name = ?",
        [trimmedName]
      );
      const planCount = (existingRows && existingRows[0] && existingRows[0].count) || 0;
      if (Number(planCount) > 0) {
        return NextResponse.json({ error: "Plan Name aleady exist" }, { status: 409 });
      }
    } catch (e) {
      console.error("Error checking plan_name uniqueness", e);
      return NextResponse.json({ error: "Unable to verify plan name." }, { status: 500 });
    }

    await query(
      "INSERT INTO add_plan (obj_id, plan_name, duration, duration_category, amount, description, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [objId, trimmedName, durationNumber, category, amountNumber, trimmedDescription, normalizedStatus]
    );

    return NextResponse.json({ message: "Plan saved successfully." }, { status: 201 });
  } catch (error) {
    console.error("Add plan error", error);
    return NextResponse.json({ error: "Unable to save plan right now." }, { status: 500 });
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
