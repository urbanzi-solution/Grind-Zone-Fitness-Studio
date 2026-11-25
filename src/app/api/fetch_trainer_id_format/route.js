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

const DEFAULTS = {
  isEnabled: false,
  formatTemplate: "TRN-{YEAR}-{SEQ}",
  seqPadding: 1,
  limitType: "never",
  limitValue: null,
  currentSeq: 0,
  resetSeqYearly: true,
  lastSeqYear: null,
};

export async function POST(request) {
  try {
    const token = getToken(request);
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    try {
      verifyAccessToken(token);
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rows = await query("SELECT * FROM trainer_id_format WHERE id = 1 LIMIT 1");

    if (!rows || rows.length === 0) {
      // No row yet — return defaults
      return NextResponse.json(DEFAULTS, { status: 200 });
    }

    const row = rows[0];
    return NextResponse.json(
      {
        isEnabled: Boolean(row.is_enabled),
        formatTemplate: row.format_template || DEFAULTS.formatTemplate,
        seqPadding: Number(row.seq_padding ?? DEFAULTS.seqPadding),
        limitType: row.limit_type || DEFAULTS.limitType,
        limitValue: row.limit_value !== null ? Number(row.limit_value) : null,
        currentSeq: Number(row.current_seq ?? 0),
        resetSeqYearly: Boolean(row.reset_seq_yearly),
        lastSeqYear: row.last_seq_year ? Number(row.last_seq_year) : null,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("fetch_trainer_id_format error:", error);
    return NextResponse.json({ error: "Unable to fetch settings." }, { status: 500 });
  }
}
