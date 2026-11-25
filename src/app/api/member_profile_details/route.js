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

function toDateOnly(value) {
  if (!value) return null;

  if (typeof value === "string") {
    return value.slice(0, 10);
  }

  if (value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  return null;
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
    const { membershipId } = body || {};

    if (!membershipId || typeof membershipId !== "string") {
      return NextResponse.json({ error: "membershipId is required" }, { status: 400 });
    }

    const memberRows = await query(
      `
        SELECT
          obj_id,
          membership_id,
          member_name,
          joining_date,
          gender,
          dob,
          weight,
          height,
          blood_group,
          phone_no,
          whatsup_no,
          address,
          device_user_id
        FROM add_members
        WHERE membership_id = ?
        LIMIT 1
      `,
      [membershipId]
    );

    if (!memberRows.length) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }

    const blacklistRows = await query(
      `
        SELECT remark
        FROM blacklist
        WHERE membership_id = ?
        ORDER BY time_stamp DESC
        LIMIT 1
      `,
      [membershipId]
    );

    const categoryRows = await query(
      `
        SELECT category
        FROM member_category
        WHERE membership_id = ?
        LIMIT 1
      `,
      [membershipId]
    );

    const balanceRows = await query(
      `
        SELECT SUM(balance) AS total_balance
        FROM (
          SELECT 
            balance,
            ROW_NUMBER() OVER (
              PARTITION BY membership_plan_id
              ORDER BY time_stamp DESC
            ) AS rn
          FROM balance
          WHERE membership_id = ?
        ) t
        WHERE rn = 1
      `,
      [membershipId]
    );

    const totalBalance = Number(balanceRows?.[0]?.total_balance || 0);

    const isBlacklisted = blacklistRows.length > 0;
    const blacklistRemark = blacklistRows?.[0]?.remark || "";
    const memberCategory = categoryRows?.[0]?.category || "";

    const member = {
      ...memberRows[0],
      joining_date: toDateOnly(memberRows[0].joining_date),
      dob: toDateOnly(memberRows[0].dob),
      totalBalance,
      blacklisted: isBlacklisted,
      remark: blacklistRemark,
      category: memberCategory,
    };

    // console.log("member_profile_details response", member.membership_id, member.totalBalance, member.blacklisted);

    return NextResponse.json({ member }, { status: 200 });
  } catch (error) {
    console.error("member_profile_details error", error);
    return NextResponse.json(
      { error: "Unable to fetch member profile right now." },
      { status: 500 }
    );
  }
}
