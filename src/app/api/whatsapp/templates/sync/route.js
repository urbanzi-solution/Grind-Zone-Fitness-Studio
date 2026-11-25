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

/**
 * POST /api/whatsapp/templates/sync
 * Body: { templates: [{ name, status, category, language }] }
 *
 * Upserts synced Meta templates into the local `meta_templates` table.
 * Creates the table if it doesn't exist (idempotent).
 */
export async function POST(req) {
  const token = getToken(req);
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try { verifyAccessToken(token); } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { templates } = body || {};
  if (!Array.isArray(templates) || templates.length === 0) {
    return NextResponse.json({ message: "Nothing to sync." }, { status: 200 });
  }

  try {
    // Ensure the table exists (safe to run repeatedly)
    await query(`
      CREATE TABLE IF NOT EXISTS meta_templates (
        id          INT AUTO_INCREMENT PRIMARY KEY,
        name        VARCHAR(512) NOT NULL UNIQUE,
        status      VARCHAR(64)  NOT NULL DEFAULT 'PENDING',
        category    VARCHAR(64)  NOT NULL DEFAULT 'UTILITY',
        language    VARCHAR(16)  NOT NULL DEFAULT 'en',
        synced_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    let upserted = 0;
    for (const t of templates) {
      const { name, status = "PENDING", category = "UTILITY", language = "en" } = t;
      if (!name) continue;
      await query(
        `INSERT INTO meta_templates (name, status, category, language, synced_at)
         VALUES (?, ?, ?, ?, NOW())
         ON DUPLICATE KEY UPDATE
           status    = VALUES(status),
           category  = VALUES(category),
           language  = VALUES(language),
           synced_at = NOW()`,
        [name.slice(0, 512), status, category, language]
      );
      upserted++;
    }

    return NextResponse.json({ message: `Synced ${upserted} template(s) to local DB.`, upserted });
  } catch (err) {
    console.error("[templates/sync] DB error:", err);
    // Return 200 so the UI doesn't treat this as a fatal failure
    return NextResponse.json({ message: "Sync to local DB skipped (table may not exist yet).", error: err.message }, { status: 200 });
  }
}
