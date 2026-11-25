import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";
import { syncMemberPrivilege } from "@/lib/deviceCommands";

export async function POST(request) {
  try {
    const token = getToken(request);
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
      verifyAccessToken(token);
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { membershipId, deviceUserId } = body || {};

    if (!membershipId || typeof membershipId !== "string" || !membershipId.trim()) {
      return NextResponse.json({ error: "membershipId is required." }, { status: 400 });
    }

    const trimmedMembershipId = membershipId.trim();

    // deviceUserId may be explicitly null/empty to unlink
    const trimmedDeviceUserId =
      deviceUserId === null || deviceUserId === undefined || String(deviceUserId).trim() === ""
        ? null
        : String(deviceUserId).trim();

    // Verify the member exists
    const memberRows = await query(
      "SELECT obj_id FROM add_members WHERE membership_id = ? LIMIT 1",
      [trimmedMembershipId]
    );
    if (!memberRows.length) {
      return NextResponse.json({ error: "Member not found." }, { status: 404 });
    }

    // If linking (not unlinking), check uniqueness across other members
    if (trimmedDeviceUserId !== null) {
      const conflictRows = await query(
        "SELECT membership_id FROM add_members WHERE device_user_id = ? AND membership_id != ? LIMIT 1",
        [trimmedDeviceUserId, trimmedMembershipId]
      );
      if (conflictRows.length) {
        return NextResponse.json(
          { error: `Device ID is already linked to member ${conflictRows[0].membership_id}.` },
          { status: 409 }
        );
      }
    }

    await query(
      "UPDATE add_members SET device_user_id = ? WHERE membership_id = ?",
      [trimmedDeviceUserId, trimmedMembershipId]
    );

    // Immediately sync the member's current plan/blacklist status to all devices.
    // Runs after the DB write so device_user_id is already saved.
    // Failure must not block the response.
    if (trimmedDeviceUserId !== null) {
      try {
        await syncMemberPrivilege(trimmedMembershipId);
      } catch (cmdErr) {
        console.error("link_device_id: privilege sync failed:", cmdErr);
      }
    }

    return NextResponse.json({ message: "Device ID linked successfully." }, { status: 200 });
  } catch (error) {
    console.error("link_device_id error", error);
    return NextResponse.json({ error: "Unable to link device ID right now." }, { status: 500 });
  }
}

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;

  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) return authHeader.slice(7).trim();

  return null;
}
