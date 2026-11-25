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

function normalizeDate(value) {
  if (!value) return "";
  const stringValue = String(value);
  return stringValue.length > 10 ? stringValue.slice(0, 10) : stringValue;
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
      name,
      trainerId,
      joinDate,
      gender,
      dob,
      weight,
      height,
      bloodGroup,
      phoneNo,
      whatsappNo,
      address,
    } = body || {};

    if (!name || !trainerId) {
      return NextResponse.json({ error: "Trainer ID and Name are required." }, { status: 400 });
    }

    const trimmedName = String(name).trim();
    const trimmedTrainerId = String(trainerId).trim();
    if (!trimmedName || !trimmedTrainerId) {
      return NextResponse.json({ error: "Trainer ID and Name are required." }, { status: 400 });
    }

    const trimmedJoinDate = joinDate ? normalizeDate(joinDate) : null;
    const trimmedGender = gender ? String(gender).trim() : null;
    const trimmedDob = dob ? normalizeDate(dob) : null;
    const trimmedBloodGroup = bloodGroup ? String(bloodGroup).trim() : null;
    const trimmedPhoneNo = phoneNo ? String(phoneNo).trim() : null;
    const trimmedWhatsappNo = whatsappNo ? String(whatsappNo).trim() : null;
    const trimmedAddress = address ? String(address).trim() : null;

    const weightNumber = weight !== undefined && weight !== null && weight !== "" ? Math.round(Number(weight)) : null;
    const heightNumber = height !== undefined && height !== null && height !== "" ? Math.round(Number(height)) : null;

    if (weightNumber !== null && (!Number.isFinite(weightNumber) || weightNumber < 0)) {
      return NextResponse.json({ error: "Weight must be a positive number." }, { status: 400 });
    }

    if (heightNumber !== null && (!Number.isFinite(heightNumber) || heightNumber < 0)) {
      return NextResponse.json({ error: "Height must be a positive number." }, { status: 400 });
    }

    const existing = await query(
      "SELECT trainer_id FROM trainers WHERE trainer_id = ? LIMIT 1",
      [trimmedTrainerId]
    );

    if (!existing.length) {
      return NextResponse.json({ error: "Trainer not found." }, { status: 404 });
    }

    await query(
      `UPDATE trainers
         SET trainer_name = ?,
             joining_date = ?,
             gender = ?,
             dob = ?,
             weight = ?,
             height = ?,
             blood_group = ?,
             phone_no = ?,
             whatsup_no = ?,
             address = ?
       WHERE trainer_id = ?`,
      [
        trimmedName,
        trimmedJoinDate,
        trimmedGender,
        trimmedDob,
        weightNumber,
        heightNumber,
        trimmedBloodGroup,
        trimmedPhoneNo,
        trimmedWhatsappNo,
        trimmedAddress,
        trimmedTrainerId,
      ]
    );

    const trainer = {
      trainer_id: trimmedTrainerId,
      trainer_name: trimmedName,
      joining_date: trimmedJoinDate,
      gender: trimmedGender,
      dob: trimmedDob,
      weight: weightNumber !== null ? String(weightNumber) : null,
      height: heightNumber !== null ? String(heightNumber) : null,
      blood_group: trimmedBloodGroup,
      phone_no: trimmedPhoneNo,
      whatsup_no: trimmedWhatsappNo,
      address: trimmedAddress,
    };

    return NextResponse.json({ message: "Profile edited", trainer }, { status: 200 });
  } catch (error) {
    console.error("edit_trainer_data error", error);
    return NextResponse.json({ error: "Unable to edit trainer right now." }, { status: 500 });
  }
}
