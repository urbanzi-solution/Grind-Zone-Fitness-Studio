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
    const { trainerId } = body || {};

    if (!trainerId || typeof trainerId !== "string") {
      return NextResponse.json({ error: "trainerId is required" }, { status: 400 });
    }

    // Count distinct membership_id for this trainer
    const totalRows = await query(
      `SELECT COUNT(DISTINCT membership_id) AS total
       FROM add_membership_plan
       WHERE trainer_id = ?`,
      [trainerId]
    );

    // Count distinct membership_id for this trainer that exist in pt_membership_plan
    const ptRows = await query(
      `SELECT COUNT(DISTINCT ap.membership_id) AS pt_count
       FROM add_membership_plan ap
       JOIN pt_membership_plan p ON ap.membership_id = p.membership_id
       WHERE ap.trainer_id = ?`,
      [trainerId]
    );

    const total = totalRows?.[0]?.total ?? 0;
    const clientsUnderPT = ptRows?.[0]?.pt_count ?? 0;

    return NextResponse.json({ totalClientsUnderTraining: Number(total), clientsUnderPT: Number(clientsUnderPT) }, { status: 200 });
  } catch (error) {
    console.error("fetch_trainer_profile_stat_card error", error);
    return NextResponse.json({ error: "Unable to fetch stats right now." }, { status: 500 });
  }
}
