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

    const trimmedJoinDate = joinDate ? String(joinDate).trim() : null;
    const trimmedGender = gender ? String(gender).trim() : null;
    const trimmedDob = dob ? String(dob).trim() : null;
    const trimmedBloodGroup = bloodGroup ? String(bloodGroup).trim() : null;
    const trimmedPhoneNo = phoneNo ? String(phoneNo).trim() : null;
    const trimmedWhatsappNo = whatsappNo ? String(whatsappNo).trim() : null;
    const trimmedAddress = address ? String(address).trim() : null;

    const weightNumber = weight !== undefined && weight !== null && weight !== "" ? Math.round(Number(weight)) : null;
    const heightNumber = height !== undefined && height !== null && height !== "" ? Math.round(Number(height)) : null;

    if (weightNumber !== null && (!Number.isFinite(weightNumber) || weightNumber < 0)) {
      return NextResponse.json({ error: "Weight must be a positive integer." }, { status: 400 });
    }

    if (heightNumber !== null && (!Number.isFinite(heightNumber) || heightNumber < 0)) {
      return NextResponse.json({ error: "Height must be a positive integer." }, { status: 400 });
    }

    const objId = generateObjId();

    // Verify trainer_id uniqueness
    try {
      const existingRows = await query(
        "SELECT COUNT(*) AS count FROM trainers WHERE trainer_id = ?",
        [trimmedTrainerId]
      );
      const trainerCount = (existingRows && existingRows[0] && existingRows[0].count) || 0;
      if (Number(trainerCount) > 0) {
        return NextResponse.json({ error: "Trainer ID aleady exist" }, { status: 409 });
      }
    } catch (e) {
      console.error("Error checking trainer_id uniqueness", e);
      return NextResponse.json({ error: "Unable to verify trainer id." }, { status: 500 });
    }

    await query(
      "INSERT INTO trainers (obj_id, trainer_id, trainer_name, joining_date, gender, dob, weight, height, blood_group, phone_no, whatsup_no, address) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        objId,
        trimmedTrainerId,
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
      ]
    );

    const trainer = {
      obj_id: objId,
      trainer_id: trimmedTrainerId,
      trainer_name: trimmedName,
      joining_date: trimmedJoinDate,
      gender: trimmedGender,
      dob: trimmedDob,
      weight: weightNumber,
      height: heightNumber,
      blood_group: trimmedBloodGroup,
      phone_no: trimmedPhoneNo,
      whatsup_no: trimmedWhatsappNo,
      address: trimmedAddress,
    };

    return NextResponse.json({ message: "Trainer saved successfully.", trainer }, { status: 201 });
  } catch (error) {
    console.error("Add trainer error", error);
    return NextResponse.json({ error: "Unable to save trainer right now." }, { status: 500 });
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
