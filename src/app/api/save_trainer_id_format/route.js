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
    try {
      verifyAccessToken(token);
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const {
      isEnabled,
      formatTemplate,
      seqPadding,
      limitType,
      limitValue,
      resetSeqYearly,
    } = body || {};

    // Validate and sanitize
    const enabled = isEnabled ? 1 : 0;
    const template = String(formatTemplate || "TRN-{YEAR}-{SEQ}").slice(0, 100).trim();

    if (!template) {
      return NextResponse.json({ error: "Format template is required." }, { status: 400 });
    }

    // Template must contain {SEQ} to guarantee uniqueness
    if (!template.includes("{SEQ}")) {
      return NextResponse.json({ error: "Format template must include {SEQ} variable." }, { status: 400 });
    }

    const padding = Math.max(0, Math.min(10, parseInt(seqPadding, 10) || 1));
    const lt = limitType === "number" ? "number" : "never";
    const lv =
      lt === "number" &&
      Number.isFinite(Number(limitValue)) &&
      Number(limitValue) > 0
        ? Number(limitValue)
        : null;
    const resetYearly = resetSeqYearly ? 1 : 0;

    // Upsert the single settings row (id = 1)
    await query(
      `INSERT INTO trainer_id_format
         (id, is_enabled, format_template, seq_padding, limit_type, limit_value, reset_seq_yearly)
       VALUES (1, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         is_enabled       = VALUES(is_enabled),
         format_template  = VALUES(format_template),
         seq_padding      = VALUES(seq_padding),
         limit_type       = VALUES(limit_type),
         limit_value      = VALUES(limit_value),
         reset_seq_yearly = VALUES(reset_seq_yearly)`,
      [enabled, template, padding, lt, lv, resetYearly]
    );

    return NextResponse.json({ message: "Settings saved successfully." }, { status: 200 });
  } catch (error) {
    console.error("save_trainer_id_format error:", error);
    return NextResponse.json({ error: "Unable to save settings." }, { status: 500 });
  }
}
