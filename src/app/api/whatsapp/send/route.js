import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";
import { renderTemplate } from "@/lib/whatsapp";

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) return authHeader.slice(7).trim();
  return null;
}

function todayIST() {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utc + 330 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

/**
 * POST /api/whatsapp/send
 *
 * Body: { membershipIds: string[], templateId?: number }
 *   - membershipIds: one or many
 *   - templateId: use this template (falls back to default)
 *
 * Pushes messages to whatsapp_queue after duplicate check.
 * Does NOT send directly — the queue worker handles delivery.
 */
export async function POST(request) {
  try {
    const token = getToken(request);
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    try { verifyAccessToken(token); } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { membershipIds, templateId } = body || {};

    if (!Array.isArray(membershipIds) || !membershipIds.length) {
      return NextResponse.json({ error: "membershipIds array is required." }, { status: 400 });
    }

    // Fetch system settings
    const settingsRows = await query("SELECT * FROM whatsapp_settings WHERE id = 1 LIMIT 1");
    if (!settingsRows.length || !settingsRows[0].is_enabled) {
      return NextResponse.json({ error: "WhatsApp reminders are disabled." }, { status: 400 });
    }
    const settings = settingsRows[0];
    const gymName = settings.gym_name || "My Gym";

    // Fetch the template
    let template;
    if (templateId) {
      const tRows = await query("SELECT * FROM message_templates WHERE id = ? LIMIT 1", [templateId]);
      template = tRows[0] || null;
    }
    if (!template) {
      // Fallback to default expiry_reminder template
      const tRows = await query(
        "SELECT * FROM message_templates WHERE is_default = 1 ORDER BY id ASC LIMIT 1"
      );
      template = tRows[0] || null;
    }
    if (!template) {
      return NextResponse.json({ error: "No message template found. Please create one first." }, { status: 400 });
    }

    const today = todayIST();
    const results = { queued: [], skipped: [], errors: [] };

    for (const membershipId of membershipIds) {
      try {
        // Fetch member data (name + whatsapp number)
        const memberRows = await query(
          "SELECT member_name, whatsup_no, phone_no FROM add_members WHERE membership_id = ? LIMIT 1",
          [membershipId]
        );
        if (!memberRows.length) {
          results.errors.push({ membershipId, reason: "Member not found" });
          continue;
        }
        const member = memberRows[0];
        const phone = (member.whatsup_no || member.phone_no || "").replace(/\D/g, "");
        if (!phone) {
          results.errors.push({ membershipId, reason: "No WhatsApp number on file" });
          continue;
        }

        // Duplicate check: same member, same date, manual type already in queue or logs
        const dupQueue = await query(
          "SELECT id FROM whatsapp_queue WHERE membership_id = ? AND reminder_date = ? AND reminder_type = 'manual' AND status IN ('pending','processing','sent') LIMIT 1",
          [membershipId, today]
        );
        const dupLog = await query(
          "SELECT id FROM whatsapp_logs WHERE membership_id = ? AND reminder_date = ? AND reminder_type = 'manual' AND is_admin_copy = 0 LIMIT 1",
          [membershipId, today]
        );
        if (dupQueue.length || dupLog.length) {
          results.skipped.push({ membershipId, reason: "Already sent/queued today" });
          continue;
        }

        // Fetch latest plan expiry for this member
        const planRows = await query(
          `SELECT exp_date FROM add_membership_plan
           WHERE membership_id = ?
           ORDER BY date DESC, membership_plan_id DESC LIMIT 1`,
          [membershipId]
        );
        const expDate = planRows[0]?.exp_date
          ? (typeof planRows[0].exp_date === "string"
            ? planRows[0].exp_date.slice(0, 10)
            : new Date(planRows[0].exp_date).toISOString().slice(0, 10))
          : "";

        // Calculate days left
        let daysLeft = null;
        if (expDate) {
          const diff = (new Date(expDate).getTime() - new Date(today).getTime()) / 86400000;
          daysLeft = Math.ceil(diff);
        }

        const message = renderTemplate(template.body, {
          name: member.member_name,
          expiry_date: expDate,
          gym_name: gymName,
          days_left: daysLeft,
          phone,
        });

        await query(
          `INSERT INTO whatsapp_queue
            (membership_id, phone, message, template_id, reminder_type, reminder_date)
           VALUES (?, ?, ?, ?, 'manual', ?)`,
          [membershipId, phone, message, template.id, today]
        );

        results.queued.push({ membershipId });
      } catch (memberErr) {
        console.error(`whatsapp/send member ${membershipId} error:`, memberErr);
        results.errors.push({ membershipId, reason: "Internal error" });
      }
    }

    return NextResponse.json({ ...results }, { status: 200 });
  } catch (error) {
    console.error("whatsapp/send error:", error);
    return NextResponse.json({ error: "Unable to queue messages." }, { status: 500 });
  }
}
