import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) return authHeader.slice(7).trim();
  return null;
}

// GET - paginated logs + queue status
export async function GET(request) {
  try {
    const token = getToken(request);
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    try { verifyAccessToken(token); } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "20", 10)));
    const offset = Math.max(0, parseInt(searchParams.get("offset") || "0", 10));
    const membershipId = searchParams.get("membershipId") || "";

    let logsWhere = "WHERE l.is_admin_copy = 0";
    const logsParams = [];
    if (membershipId) {
      logsWhere += " AND l.membership_id = ?";
      logsParams.push(membershipId);
    }

    const logs = await query(
      `SELECT l.id, l.membership_id, m.member_name, l.phone, l.reminder_type,
              l.days_before, l.reminder_date, l.sent_at, l.status, l.is_admin_copy,
              t.name AS template_name
       FROM whatsapp_logs l
       LEFT JOIN add_members m ON m.membership_id = l.membership_id
       LEFT JOIN message_templates t ON t.id = l.template_id
       ${logsWhere}
       ORDER BY l.sent_at DESC
       LIMIT ${limit} OFFSET ${offset}`,
      logsParams
    );

    const queueRows = await query(
      "SELECT id, membership_id, reminder_type, status, retry_count, created_at FROM whatsapp_queue ORDER BY created_at DESC LIMIT 20"
    );

    return NextResponse.json({ logs, queue: queueRows }, { status: 200 });
  } catch (error) {
    console.error("whatsapp/logs GET error:", error);
    return NextResponse.json({ error: "Unable to fetch logs." }, { status: 500 });
  }
}
