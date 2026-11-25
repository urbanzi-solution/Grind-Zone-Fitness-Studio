import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { renderTemplate } from "@/lib/whatsapp";
import { queuePrivilegeCommand } from "@/lib/deviceCommands";

function isCronAuthorized(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get("x-cron-secret") === secret;
}

function todayIST() {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utc + 330 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

function addDaysToIST(days) {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utc + 330 * 60 * 1000);
  ist.setDate(ist.getDate() + days);
  return ist.toISOString().slice(0, 10);
}

/**
 * POST /api/whatsapp/trigger-automated
 *
 * Called by the daily cron job in server.js (e.g. every morning at 9 AM IST).
 * Protected by x-cron-secret header.
 *
 * For each configured reminder interval (e.g. 1, 3, 7 days before expiry):
 *  - Find members whose LATEST plan expires exactly N days from now
 *  - Check duplicate: skip if already queued/logged for same member + date + days_before
 *  - Check manual conflict: skip if manual message sent/queued TODAY for the same member
 *  - Queue the message
 */
export async function POST(request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const settingsRows = await query("SELECT * FROM whatsapp_settings WHERE id = 1 LIMIT 1");
    if (!settingsRows.length || !settingsRows[0].is_enabled) {
      return NextResponse.json({ message: "WhatsApp reminders disabled." }, { status: 200 });
    }
    const s = settingsRows[0];
    const gymName = s.gym_name || "My Gym";

    const rawIntervals = s.reminder_intervals
      ? (typeof s.reminder_intervals === "string" ? JSON.parse(s.reminder_intervals) : s.reminder_intervals)
      : [1, 3, 7];
    const intervals = rawIntervals.filter((n) => Number.isFinite(n) && n > 0);
    if (!intervals.length) {
      return NextResponse.json({ message: "No reminder intervals configured." }, { status: 200 });
    }

    // Fetch the default template
    const tRows = await query(
      "SELECT * FROM message_templates WHERE template_type = 'expiry_reminder' AND is_default = 1 ORDER BY id ASC LIMIT 1"
    );
    if (!tRows.length) {
      return NextResponse.json({ message: "No default template found." }, { status: 200 });
    }
    const template = tRows[0];
    const today = todayIST();
    let totalQueued = 0, totalSkipped = 0;

    for (const daysBefore of intervals) {
      const targetDate = addDaysToIST(daysBefore);

      // Get members whose latest plan expires exactly on targetDate and have a whatsapp number
      const expiringMembers = await query(
        `SELECT m.membership_id, m.member_name, m.whatsup_no, m.phone_no, mp.exp_date
         FROM add_members m
         JOIN (
           SELECT t.membership_id, t.exp_date
           FROM (
             SELECT membership_id, exp_date,
               ROW_NUMBER() OVER (PARTITION BY membership_id ORDER BY date DESC, membership_plan_id DESC) AS rn
             FROM add_membership_plan
           ) t
           WHERE t.rn = 1 AND t.exp_date = ?
         ) mp ON mp.membership_id = m.membership_id
         WHERE (m.whatsup_no IS NOT NULL AND m.whatsup_no != '')
            OR (m.phone_no IS NOT NULL AND m.phone_no != '')`,
        [targetDate]
      );

      for (const member of expiringMembers) {
        const phone = (member.whatsup_no || member.phone_no || "").replace(/\D/g, "");
        if (!phone) continue;

        // Duplicate check: same auto reminder for same member + date already queued/logged
        const dupQueue = await query(
          `SELECT id FROM whatsapp_queue
           WHERE membership_id = ? AND reminder_date = ? AND reminder_type = 'auto' AND days_before = ?
             AND status IN ('pending','processing','sent') LIMIT 1`,
          [member.membership_id, today, daysBefore]
        );
        const dupLog = await query(
          `SELECT id FROM whatsapp_logs
           WHERE membership_id = ? AND reminder_date = ? AND reminder_type = 'auto' AND days_before = ? AND is_admin_copy = 0 LIMIT 1`,
          [member.membership_id, today, daysBefore]
        );
        if (dupQueue.length || dupLog.length) {
          totalSkipped++;
          continue;
        }

        // Manual conflict: if a manual message was already sent/queued today, skip auto
        const manualToday = await query(
          `SELECT id FROM whatsapp_queue
           WHERE membership_id = ? AND reminder_date = ? AND reminder_type = 'manual'
             AND status IN ('pending','processing','sent') LIMIT 1`,
          [member.membership_id, today]
        );
        const manualLogToday = await query(
          `SELECT id FROM whatsapp_logs
           WHERE membership_id = ? AND reminder_date = ? AND reminder_type = 'manual' AND is_admin_copy = 0 LIMIT 1`,
          [member.membership_id, today]
        );
        if (manualToday.length || manualLogToday.length) {
          totalSkipped++;
          continue;
        }

        const expDate = typeof member.exp_date === "string"
          ? member.exp_date.slice(0, 10)
          : new Date(member.exp_date).toISOString().slice(0, 10);

        const message = renderTemplate(template.body, {
          name: member.member_name,
          expiry_date: expDate,
          gym_name: gymName,
          days_left: daysBefore,
          phone,
        });

        await query(
          `INSERT INTO whatsapp_queue
            (membership_id, phone, message, template_id, reminder_type, days_before, reminder_date)
           VALUES (?, ?, ?, ?, 'auto', ?, ?)`,
          [member.membership_id, phone, message, template.id, daysBefore, today]
        );
        totalQueued++;
      }
    }

    // Block device access for members whose plan expired today with no remaining active plan
    let totalBlocked = 0;
    try {
      const expiredToday = await query(
        `SELECT m.membership_id
         FROM add_members m
         JOIN (
           SELECT t.membership_id, t.exp_date
           FROM (
             SELECT membership_id, exp_date,
               ROW_NUMBER() OVER (PARTITION BY membership_id ORDER BY date DESC, membership_plan_id DESC) AS rn
             FROM add_membership_plan
           ) t
           WHERE t.rn = 1 AND t.exp_date = ?
         ) mp ON mp.membership_id = m.membership_id
         WHERE m.device_user_id IS NOT NULL AND m.device_user_id != ''`,
        [today]
      );

      for (const row of expiredToday) {
        try {
          await queuePrivilegeCommand(row.membership_id, 0);
          totalBlocked++;
        } catch (cmdErr) {
          console.error(`trigger-automated: block command failed for ${row.membership_id}:`, cmdErr);
        }
      }
    } catch (blockErr) {
      console.error("trigger-automated: expired-plan block step failed:", blockErr);
    }

    return NextResponse.json({ message: "Automated reminders queued.", queued: totalQueued, skipped: totalSkipped, blocked: totalBlocked }, { status: 200 });
  } catch (error) {
    console.error("whatsapp/trigger-automated error:", error);
    return NextResponse.json({ error: "Failed to trigger automated reminders." }, { status: 500 });
  }
}
