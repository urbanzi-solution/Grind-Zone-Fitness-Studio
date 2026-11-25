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

export async function POST(request) {
  try {
    const token = getToken(request);
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    try { verifyAccessToken(token); } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 1. WhatsApp system settings (single row, new schema — no api_key in DB)
    await query(`
      CREATE TABLE IF NOT EXISTS whatsapp_settings (
        id INT PRIMARY KEY DEFAULT 1,
        is_enabled TINYINT(1) NOT NULL DEFAULT 0,
        api_provider ENUM('meta','msg91','twilio','wati','custom') NOT NULL DEFAULT 'meta',
        provider_config JSON DEFAULT NULL,
        admin_number VARCHAR(50) DEFAULT NULL,
        admin_copy_enabled TINYINT(1) NOT NULL DEFAULT 0,
        reminder_intervals JSON DEFAULT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    // ── Migrations for existing installs ─────────────────────────────────────

    // Add provider_config column if not already present
    try {
      await query(`ALTER TABLE whatsapp_settings ADD COLUMN provider_config JSON DEFAULT NULL`);
    } catch (e) {
      if (e.code !== "ER_DUP_FIELDNAME") throw e;
    }

    // Extend ENUM to include 'meta' and set it as default
    try {
      await query(`
        ALTER TABLE whatsapp_settings
        MODIFY COLUMN api_provider ENUM('meta','msg91','twilio','wati','custom') NOT NULL DEFAULT 'meta'
      `);
    } catch { /* safe to ignore — column already correct on fresh installs */ }

    // Drop gym_name column (removed — templates handle their own text)
    try {
      await query(`ALTER TABLE whatsapp_settings DROP COLUMN gym_name`);
    } catch { /* column may not exist on fresh installs */ }

    // Seed default row if absent
    await query(`
      INSERT IGNORE INTO whatsapp_settings (id, is_enabled, reminder_intervals)
      VALUES (1, 0, JSON_ARRAY(1, 3, 7))
    `);

    // 2. Message templates
    await query(`
      CREATE TABLE IF NOT EXISTS message_templates (
        id INT PRIMARY KEY AUTO_INCREMENT,
        name VARCHAR(200) NOT NULL,
        template_type ENUM('expiry_reminder','custom') NOT NULL DEFAULT 'expiry_reminder',
        body TEXT NOT NULL,
        is_default TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    // 3. Message queue
    await query(`
      CREATE TABLE IF NOT EXISTS whatsapp_queue (
        id INT PRIMARY KEY AUTO_INCREMENT,
        membership_id VARCHAR(100) NOT NULL,
        phone VARCHAR(50) NOT NULL,
        message TEXT NOT NULL,
        template_id INT DEFAULT NULL,
        reminder_type ENUM('auto','manual') NOT NULL DEFAULT 'manual',
        days_before INT DEFAULT NULL,
        reminder_date DATE NOT NULL,
        status ENUM('pending','processing','sent','failed') NOT NULL DEFAULT 'pending',
        retry_count INT NOT NULL DEFAULT 0,
        max_retries INT NOT NULL DEFAULT 3,
        error_msg TEXT DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_wq_status (status),
        INDEX idx_wq_membership (membership_id)
      )
    `);

    // 4. Message logs (immutable audit trail)
    await query(`
      CREATE TABLE IF NOT EXISTS whatsapp_logs (
        id INT PRIMARY KEY AUTO_INCREMENT,
        membership_id VARCHAR(100) NOT NULL,
        phone VARCHAR(50) NOT NULL,
        message TEXT NOT NULL,
        template_id INT DEFAULT NULL,
        reminder_type ENUM('auto','manual') NOT NULL DEFAULT 'manual',
        days_before INT DEFAULT NULL,
        reminder_date DATE NOT NULL,
        sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        status ENUM('sent','failed') NOT NULL DEFAULT 'sent',
        is_admin_copy TINYINT(1) NOT NULL DEFAULT 0,
        api_response TEXT DEFAULT NULL,
        INDEX idx_wl_member_date (membership_id, reminder_date, reminder_type),
        INDEX idx_wl_date (reminder_date)
      )
    `);

    // 5. Per-user encrypted API credentials
    await query(`
      CREATE TABLE IF NOT EXISTS whatsapp_credentials (
        id               INT PRIMARY KEY AUTO_INCREMENT,
        user_name        VARCHAR(200) NOT NULL UNIQUE,
        access_token_enc TEXT NOT NULL,
        phone_number_id  VARCHAR(100) NOT NULL,
        verified_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_wc_user (user_name)
      )
    `);

    return NextResponse.json({ message: "WhatsApp tables created/updated successfully." }, { status: 200 });
  } catch (error) {
    console.error("whatsapp/setup-db error:", error);
    return NextResponse.json({ error: "Failed to create tables." }, { status: 500 });
  }
}
