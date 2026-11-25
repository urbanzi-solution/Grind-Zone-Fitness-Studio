import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { sendWhatsAppMessage, isProviderReady } from "@/lib/whatsapp";

const BATCH_SIZE = 10;

function isCronAuthorized(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get("x-cron-secret") === secret;
}

function todayIST() {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utc + 330 * 60 * 1000).toISOString().slice(0, 10);
}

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
    const provider = s.api_provider || "meta";

    if (!isProviderReady(provider)) {
      return NextResponse.json({ message: `Provider '${provider}' is not configured — check .env.` }, { status: 200 });
    }

    const providerConfig = s.provider_config
      ? (typeof s.provider_config === "string" ? JSON.parse(s.provider_config) : s.provider_config)
      : {};

    const pending = await query(
      `SELECT * FROM whatsapp_queue
       WHERE status = 'pending' AND retry_count < max_retries
       ORDER BY created_at ASC
       LIMIT ?`,
      [BATCH_SIZE]
    );

    if (!pending.length) {
      return NextResponse.json({ message: "No pending messages.", processed: 0 }, { status: 200 });
    }

    let sent = 0, failed = 0;

    for (const item of pending) {
      await query(
        "UPDATE whatsapp_queue SET status = 'processing', updated_at = NOW() WHERE id = ? AND status = 'pending'",
        [item.id]
      );

      const { success, response } = await sendWhatsAppMessage({
        provider,
        providerConfig,
        toNumber: item.phone,
        message: item.message,
      });

      if (success) {
        await query(
          `INSERT INTO whatsapp_logs
            (membership_id, phone, message, template_id, reminder_type, days_before, reminder_date, status, is_admin_copy, api_response)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'sent', 0, ?)`,
          [item.membership_id, item.phone, item.message, item.template_id, item.reminder_type, item.days_before, item.reminder_date, response]
        );

        await query("DELETE FROM whatsapp_queue WHERE id = ?", [item.id]);

        if (s.admin_copy_enabled && s.admin_number) {
          const adminPhone = String(s.admin_number).replace(/\D/g, "");
          if (adminPhone) {
            const adminMsg    = `[Admin Copy] Member ${item.membership_id}\n${item.message}`;
            const adminResult = await sendWhatsAppMessage({ provider, providerConfig, toNumber: adminPhone, message: adminMsg });
            await query(
              `INSERT INTO whatsapp_logs
                (membership_id, phone, message, template_id, reminder_type, days_before, reminder_date, status, is_admin_copy, api_response)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
              [item.membership_id, adminPhone, adminMsg, item.template_id, item.reminder_type, item.days_before, item.reminder_date,
               adminResult.success ? "sent" : "failed", adminResult.response]
            );
          }
        }

        sent++;
      } else {
        const newRetry = (item.retry_count || 0) + 1;
        if (newRetry >= item.max_retries) {
          await query(
            "UPDATE whatsapp_queue SET status = 'failed', retry_count = ?, error_msg = ?, updated_at = NOW() WHERE id = ?",
            [newRetry, response.slice(0, 500), item.id]
          );
          await query(
            `INSERT INTO whatsapp_logs
              (membership_id, phone, message, template_id, reminder_type, days_before, reminder_date, status, is_admin_copy, api_response)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'failed', 0, ?)`,
            [item.membership_id, item.phone, item.message, item.template_id, item.reminder_type, item.days_before, item.reminder_date, response]
          );
        } else {
          await query(
            "UPDATE whatsapp_queue SET status = 'pending', retry_count = ?, error_msg = ?, updated_at = NOW() WHERE id = ?",
            [newRetry, response.slice(0, 500), item.id]
          );
        }
        failed++;
      }
    }

    return NextResponse.json({ message: "Queue processed.", sent, failed }, { status: 200 });
  } catch (error) {
    console.error("whatsapp/process-queue error:", error);
    return NextResponse.json({ error: "Queue processing failed." }, { status: 500 });
  }
}
