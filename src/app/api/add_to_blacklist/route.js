import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";
import { queuePrivilegeCommand, syncMemberPrivilege } from "@/lib/deviceCommands";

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
    const { membershipId, remark = "", enable = true } = body || {};

    const trimmedId = typeof membershipId === "string" ? membershipId.trim() : "";
    const trimmedRemark = typeof remark === "string" ? remark.trim().slice(0, 100) : "";
    const enableFlag = Boolean(enable);

    if (!trimmedId) {
      return NextResponse.json({ error: "membershipId is required" }, { status: 400 });
    }

    if (enableFlag && !trimmedRemark) {
      return NextResponse.json({ error: "Remark is required to blacklist." }, { status: 400 });
    }

    // Ensure member exists
    const memberRows = await query(
      "SELECT membership_id FROM add_members WHERE membership_id = ? LIMIT 1",
      [trimmedId]
    );

    if (!memberRows.length) {
      return NextResponse.json({ error: "Member not found." }, { status: 404 });
    }

    if (enableFlag) {
      await query(
        "INSERT INTO blacklist (obj_id, membership_id, remark) VALUES (?, ?, ?)",
        [generateObjId(), trimmedId, trimmedRemark]
      );

      // Block device access immediately
      try {
        await queuePrivilegeCommand(trimmedId, 0);
      } catch (cmdErr) {
        console.error("add_to_blacklist: device block command failed:", cmdErr);
      }

      return NextResponse.json(
        { message: "Member blacklisted", blacklisted: true, remark: trimmedRemark },
        { status: 200 }
      );
    }

    await query("DELETE FROM blacklist WHERE membership_id = ?", [trimmedId]);

    // Restore access only if they have an active plan
    try {
      await syncMemberPrivilege(trimmedId);
    } catch (cmdErr) {
      console.error("add_to_blacklist: device restore command failed:", cmdErr);
    }

    return NextResponse.json(
      { message: "Member removed from blacklist", blacklisted: false, remark: "" },
      { status: 200 }
    );
  } catch (error) {
    console.error("add_to_blacklist error", error);
    return NextResponse.json({ error: "Unable to update blacklist right now." }, { status: 500 });
  }
}
