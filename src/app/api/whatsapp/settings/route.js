import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";
import { getProviderEnvStatus } from "@/lib/whatsapp";

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) return authHeader.slice(7).trim();
  return null;
}

export async function GET(request) {
  try {
    const token = getToken(request);
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    try { verifyAccessToken(token); } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rows = await query("SELECT * FROM whatsapp_settings WHERE id = 1 LIMIT 1");
    if (!rows.length) return NextResponse.json({ settings: null }, { status: 200 });

    const s = rows[0];
    const provider = s.api_provider || "meta";

    const providerConfig = s.provider_config
      ? (typeof s.provider_config === "string" ? JSON.parse(s.provider_config) : s.provider_config)
      : {};

    // Booleans only — never expose actual secret values to the client
    const providerEnvStatus = getProviderEnvStatus(provider);

    return NextResponse.json({
      settings: {
        isEnabled:         Boolean(s.is_enabled),
        apiProvider:       provider,
        providerConfig,
        providerEnvStatus,
        adminNumber:       s.admin_number || "",
        adminCopyEnabled:  Boolean(s.admin_copy_enabled),
        reminderIntervals: s.reminder_intervals
          ? (typeof s.reminder_intervals === "string" ? JSON.parse(s.reminder_intervals) : s.reminder_intervals)
          : [1, 3, 7],
      },
    }, { status: 200 });
  } catch (error) {
    console.error("whatsapp/settings GET error:", error);
    return NextResponse.json({ error: "Unable to fetch settings." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const token = getToken(request);
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    try { verifyAccessToken(token); } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const {
      isEnabled,
      apiProvider,
      providerConfig,
      adminNumber,
      adminCopyEnabled,
      reminderIntervals,
    } = body || {};

    const validProviders = ["meta", "msg91", "twilio", "wati", "custom"];
    const provider = validProviders.includes(apiProvider) ? apiProvider : "meta";

    // Validate and sanitise non-sensitive provider config (no secrets allowed)
    const safeConfig = sanitiseProviderConfig(provider, providerConfig || {});

    let intervals = [1, 3, 7];
    if (Array.isArray(reminderIntervals)) {
      intervals = reminderIntervals
        .map((n) => parseInt(n, 10))
        .filter((n) => Number.isFinite(n) && n > 0 && n <= 365)
        .slice(0, 10);
      if (!intervals.length) intervals = [1];
    }

    await query(`
      INSERT INTO whatsapp_settings
        (id, is_enabled, api_provider, provider_config, admin_number, admin_copy_enabled, reminder_intervals)
      VALUES (1, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        is_enabled          = VALUES(is_enabled),
        api_provider        = VALUES(api_provider),
        provider_config     = VALUES(provider_config),
        admin_number        = VALUES(admin_number),
        admin_copy_enabled  = VALUES(admin_copy_enabled),
        reminder_intervals  = VALUES(reminder_intervals)
    `, [
      isEnabled ? 1 : 0,
      provider,
      JSON.stringify(safeConfig),
      (adminNumber || "").slice(0, 50) || null,
      adminCopyEnabled ? 1 : 0,
      JSON.stringify(intervals),
    ]);

    return NextResponse.json({ message: "Settings saved." }, { status: 200 });
  } catch (error) {
    console.error("whatsapp/settings POST error:", error);
    return NextResponse.json({ error: "Unable to save settings." }, { status: 500 });
  }
}

/**
 * Strips any keys that look like secrets. Only whitelisted non-sensitive
 * fields per provider are stored in the DB.
 */
function sanitiseProviderConfig(provider, config) {
  switch (provider) {
    case "meta":
      return {
        phoneNumberId: String(config.phoneNumberId || "").slice(0, 100) || undefined,
        apiVersion:    String(config.apiVersion    || "v19.0").slice(0, 20),
      };
    case "msg91":
      return { fromNumber: String(config.fromNumber || "").slice(0, 50) || undefined };
    case "twilio":
      return { fromNumber: String(config.fromNumber || "").slice(0, 50) || undefined };
    case "wati":
      return {
        baseUrl:    String(config.baseUrl    || "").slice(0, 500) || undefined,
        fromNumber: String(config.fromNumber || "").slice(0, 50) || undefined,
      };
    case "custom":
      return { baseUrl: String(config.baseUrl || "").slice(0, 500) || undefined };
    default:
      return {};
  }
}
