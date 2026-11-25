import { NextResponse } from "next/server";
import { query, getConnection } from "@/lib/db";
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
      objId,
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
    } = body || {};

    if (!objId || typeof objId !== "string") {
      return NextResponse.json({ error: "objId is required." }, { status: 400 });
    }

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
    const trimmedJoinDate = joinDate ? normalizeDate(joinDate) : null;
    const trimmedGender = gender ? String(gender).trim() : null;
    const trimmedDob = dob ? normalizeDate(dob) : null;
    const trimmedBloodGroup = bloodGroup ? String(bloodGroup).trim() : null;
    const trimmedPhoneNo = phoneNo ? String(phoneNo).trim() : null;
    const trimmedWhatsappNo = whatsappNo ? String(whatsappNo).trim() : null;
    const trimmedAddress = address ? String(address).trim() : null;
    const trimmedObjId = String(objId).trim();

    if (!trimmedName || !trimmedMemberId) {
      return NextResponse.json({ error: "Name and Member ID are required." }, { status: 400 });
    }

    const existingMembers = await query(
      "SELECT obj_id, membership_id FROM add_members WHERE obj_id = ? LIMIT 1",
      [trimmedObjId]
    );

    if (!existingMembers.length) {
      return NextResponse.json({ error: "Member not found." }, { status: 404 });
    }

    const oldMembershipId = String(existingMembers[0].membership_id).trim();

    // Check if the new membership_id is already taken by a different member
    const conflictRows = await query(
      "SELECT obj_id FROM add_members WHERE membership_id = ? AND obj_id != ? LIMIT 1",
      [trimmedMemberId, trimmedObjId]
    );

    if (conflictRows.length > 0) {
      return NextResponse.json({ error: "Member ID already exists. Please choose a different one." }, { status: 409 });
    }

    const membershipIdChanged = oldMembershipId !== trimmedMemberId;

    const conn = await getConnection();
    try {
      await conn.beginTransaction();

      // Update the main member record
      await conn.execute(
        `UPDATE add_members
           SET membership_id = ?,
               member_name = ?,
               joining_date = ?,
               gender = ?,
               dob = ?,
               weight = ?,
               height = ?,
               blood_group = ?,
               phone_no = ?,
               whatsup_no = ?,
               address = ?
         WHERE obj_id = ?`,
        [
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
          trimmedObjId,
        ]
      );

      // Cascade membership_id change to all related tables
      if (membershipIdChanged) {
        const relatedTables = [
          "add_membership_plan",
          "edited_add_membership_plan",
          "pt_membership_plan",
          "transaction",
          "edited_transaction",
          "balance",
          "blacklist",
          "attendance",
          "access_log",
          "member_category",
        ];

        for (const table of relatedTables) {
          // Verify old membership_id exists in this table before updating
          const [existingRows] = await conn.execute(
            `SELECT COUNT(*) AS cnt FROM \`${table}\` WHERE membership_id = ?`,
            [oldMembershipId]
          );
          if (existingRows[0].cnt > 0) {
            await conn.execute(
              `UPDATE \`${table}\` SET membership_id = ? WHERE membership_id = ?`,
              [trimmedMemberId, oldMembershipId]
            );
          }
        }
      }

      if (category !== undefined) {
        const trimmedCategory = String(category).trim();
        const [existingCatRows] = await conn.execute(
          "SELECT obj_id FROM member_category WHERE membership_id = ?",
          [trimmedMemberId]
        );
        if (existingCatRows.length > 0) {
          await conn.execute(
            "UPDATE member_category SET category = ? WHERE membership_id = ?",
            [trimmedCategory, trimmedMemberId]
          );
        } else if (trimmedCategory) {
          await conn.execute(
            "INSERT INTO member_category (obj_id, membership_id, category) VALUES (?, ?, ?)",
            [generateObjId(), trimmedMemberId, trimmedCategory]
          );
        }
      }

      await conn.commit();
    } catch (txError) {
      await conn.rollback();
      throw txError;
    } finally {
      conn.release();
    }

    const member = {
      membership_id: trimmedMemberId,
      member_name: trimmedName,
      category: category !== undefined ? String(category).trim() : null,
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

    return NextResponse.json({ message: "Profile edited", member }, { status: 200 });
  } catch (error) {
    console.error("edit_member_data error", error);
    return NextResponse.json({ error: "Unable to edit member right now." }, { status: 500 });
  }
}

function generateObjId() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let value = "";
  for (let i = 0; i < 8; i += 1) {
    value += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return value;
}
