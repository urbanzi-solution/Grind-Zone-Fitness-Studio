import { NextResponse } from "next/server";
import { getConnection } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) return authHeader.slice(7).trim();
  return null;
}

/**
 * Builds a member ID string from the format template and a sequence number.
 */
function buildMemberId(template, seq, seqPadding) {
  const now = new Date();
  const year = String(now.getFullYear());
  const yy = year.slice(2);
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const seqStr =
    seqPadding > 0 ? String(seq).padStart(seqPadding, "0") : String(seq);

  return template
    .replace(/{YEAR}/g, year)
    .replace(/{YY}/g, yy)
    .replace(/{MONTH}/g, month)
    .replace(/{DAY}/g, day)
    .replace(/{SEQ}/g, seqStr);
}

/**
 * Converts a template into a regex that captures the SEQ segment value.
 * Also returns the full literal prefix attached to {SEQ} in the template.
 *
 * Example template: "MEM-{YEAR}-A{SEQ}"
 *   → seqSegmentPrefix = "A"
 *   → regex captures the numeric part after "A"
 *
 * Returns: { regex: RegExp, seqSegmentPrefix: string }
 */
function buildTemplateRegex(template) {
  // Escape everything except our known tokens
  const tokenMap = {
    "{YEAR}": "(\\d{4})",
    "{YY}":   "(\\d{2})",
    "{MONTH}":"(\\d{2})",
    "{DAY}":  "(\\d{2})",
  };

  // Find what literal characters sit immediately before {SEQ} in the template
  // e.g. "MEM-{YEAR}-A{SEQ}" → the segment before {SEQ} after the last separator is "A"
  const seqIndex = template.indexOf("{SEQ}");
  let seqSegmentPrefix = "";

  if (seqIndex > 0) {
    // Walk backwards from {SEQ} until we hit a separator or token boundary
    let i = seqIndex - 1;
    while (i >= 0) {
      const ch = template[i];
      // Stop at common separators or the end of a closing brace (token)
      if (ch === "-" || ch === "_" || ch === "/" || ch === "}" ) break;
      seqSegmentPrefix = ch + seqSegmentPrefix;
      i--;
    }
  }

  // Build the full regex by replacing tokens in order
  let regexStr = template;

  // Temporarily replace {SEQ} with a placeholder
  regexStr = regexStr.replace("{SEQ}", "%%SEQ%%");

  // Replace other tokens
  for (const [token, pattern] of Object.entries(tokenMap)) {
    regexStr = regexStr.replace(new RegExp(escapeRegex(token), "g"), pattern);
  }

  // Escape remaining literal characters (separators, letters, etc.)
  // but only the non-token parts
  regexStr = regexStr
    .split("%%SEQ%%")
    .map((part) => {
      // part may already contain captured groups from tokenMap replacements — don't double-escape
      // We only escape characters that aren't part of an existing regex group
      // Simple approach: escape only outside of ()
      return escapeRegexOutsideGroups(part);
    })
    .join(`(\\d+)`); // {SEQ} → capture group for digits

  return {
    regex: new RegExp("^" + regexStr + "$"),
    seqSegmentPrefix,
  };
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Escapes regex special characters in a string,
 * but leaves already-formed capture groups like (\d{4}) untouched.
 */
function escapeRegexOutsideGroups(str) {
  // If the string contains capture groups already inserted by tokenMap, skip escaping those parts
  const groupPattern = /\([^)]+\)/g;
  const parts = [];
  let lastIndex = 0;
  let match;
  while ((match = groupPattern.exec(str)) !== null) {
    const before = str.slice(lastIndex, match.index);
    parts.push(escapeRegex(before));
    parts.push(match[0]); // keep the group as-is
    lastIndex = match.index + match[0].length;
  }
  parts.push(escapeRegex(str.slice(lastIndex)));
  return parts.join("");
}

/**
 * Advances a letter prefix to the next uppercase letter(s).
 * "A" → "B", "Z" → "AA", "AZ" → "BA", etc.
 * If prefix is empty or non-alpha, returns "A".
 */
function nextAlphaPrefix(prefix) {
  if (!prefix || !/^[A-Za-z]+$/.test(prefix)) return "A";

  const upper = prefix.toUpperCase();
  let chars = upper.split("");
  let i = chars.length - 1;

  while (i >= 0) {
    if (chars[i] < "Z") {
      chars[i] = String.fromCharCode(chars[i].charCodeAt(0) + 1);
      return chars.join("");
    } else {
      chars[i] = "A";
      i--;
    }
  }
  // All letters were Z → prepend an extra A (e.g., ZZ → AAA)
  return "A" + chars.join("");
}

/**
 * Given the current format_template and its seqSegmentPrefix,
 * returns the new template with the prefix advanced to the next letter.
 */
// Build a SQL LIKE pattern from the format_template by substituting the
// current date tokens and replacing {SEQ} with the '%' wildcard.
function buildLikePattern(template) {
  const now = new Date();
  const year = String(now.getFullYear());
  const yy = year.slice(2);
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return template
    .replace(/{YEAR}/g, year)
    .replace(/{YY}/g, yy)
    .replace(/{MONTH}/g, month)
    .replace(/{DAY}/g, day)
    .replace(/{SEQ}/g, "%");
}

// Find the delimiter character that immediately precedes the alpha-prefix +
// {SEQ} segment in the template (e.g. '-' for 'MEM-{YEAR}-A{SEQ}').
function getSeqSeparator(template) {
  const seqIdx = template.indexOf("{SEQ}");
  if (seqIdx <= 0) return null;

  // Walk backwards past any alpha prefix characters
  let i = seqIdx - 1;
  while (i >= 0 && /[A-Za-z]/.test(template[i])) i--;

  if (i >= 0) {
    const ch = template[i];
    if (ch === "-" || ch === "_" || ch === "/" || ch === ".") return ch;
  }
  return null;
}

function advanceTemplatePrefix(template, oldPrefix, newPrefix) {
  // Replace only the literal prefix immediately before {SEQ}
  // e.g. "MEM-{YEAR}-A{SEQ}" → "MEM-{YEAR}-B{SEQ}"
  const target = oldPrefix + "{SEQ}";
  const replacement = newPrefix + "{SEQ}";
  // Replace last occurrence to be safe (the one right before {SEQ})
  const idx = template.lastIndexOf(target);
  if (idx === -1) return template; // nothing to replace (no prefix case)
  return template.slice(0, idx) + replacement + template.slice(idx + target.length);
}

export async function POST(request) {
  let conn = null;
  try {
    const token = getToken(request);
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    try {
      verifyAccessToken(token);
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    conn = await getConnection();

    // ── 1. Fetch format settings (read-only — suggestion does not write to DB) ─
    const [rows] = await conn.execute(
      "SELECT * FROM member_id_format WHERE id = 1 LIMIT 1"
    );

    if (!rows || rows.length === 0 || !rows[0].is_enabled) {
      return NextResponse.json(
        { error: "Member ID auto-format is disabled. Enable it in Settings first." },
        { status: 400 }
      );
    }

    let settings = { ...rows[0] };
    const now = new Date();
    const currentYear = now.getFullYear();

    // ── 2. Derive max seq from membership_id using the format_template ─────────
    // Build a LIKE pattern (date tokens → current values, {SEQ} → '%') so the
    // query is scoped to the current period (e.g. 'MEM-2026-%').
    let { seqSegmentPrefix } = buildTemplateRegex(settings.format_template);
    const likePattern = buildLikePattern(settings.format_template);
    const seqSep = getSeqSeparator(settings.format_template);
    // Length of any alpha prefix between the separator and the digits
    // (e.g. 1 for 'A' in 'MEM-{YEAR}-A{SEQ}', 0 when there is none).
    const prefixLen = seqSegmentPrefix ? seqSegmentPrefix.length : 0;

    // ── 3. Query max seq, scoped to current period via LIKE ───────────────────
    // Start from 0 — derive seq purely from the actual data table, never from
    // the stored current_seq counter (avoids stale/inflated state).
    let currentSeqFromDb = 0;

    if (seqSep) {
      const [maxSeqRows] = await conn.execute(
        `SELECT SUBSTRING_INDEX(membership_id, ?, -1) AS raw_seq
         FROM add_members
         WHERE membership_id LIKE ?
         ORDER BY CAST(SUBSTRING(SUBSTRING_INDEX(membership_id, ?, -1), ? + 1) AS UNSIGNED) DESC
         LIMIT 1`,
        [seqSep, likePattern, seqSep, prefixLen]
      );
      console.log("[member_id_auto_fill] likePattern:", likePattern, "| seqSep:", seqSep, "| prefixLen:", prefixLen);
      console.log("[member_id_auto_fill] maxSeqRows:", JSON.stringify(maxSeqRows));

      if (maxSeqRows && maxSeqRows.length > 0) {
        // Strip any leading alpha prefix (e.g. 'A001' → '001') then parse.
        const rawSeq = String(maxSeqRows[0].raw_seq || "");
        const numStr = rawSeq.replace(/^[A-Za-z]+/, "");
        const parsedSeq = parseInt(numStr, 10);
        if (!isNaN(parsedSeq)) {
          currentSeqFromDb = parsedSeq;
        }
      }
    }

    console.log("[member_id_auto_fill] currentSeqFromDb:", currentSeqFromDb);

    // ── 4. Handle yearly reset ────────────────────────────────────────────────
    let nextSeq = currentSeqFromDb + 1;
    const lastYear = settings.last_seq_year ? Number(settings.last_seq_year) : null;

    if (settings.reset_seq_yearly && lastYear && lastYear !== currentYear) {
      nextSeq = 1;
    }

    // ── 5. Check limit and advance alpha prefix if needed ─────────────────────
    let updatedTemplate = settings.format_template;
    let updatedSeqPadding = Number(settings.seq_padding || 1);

    if (
      settings.limit_type === "number" &&
      settings.limit_value !== null &&
      nextSeq > Number(settings.limit_value)
    ) {
      if (!seqSegmentPrefix) {
        // No alphabetic prefix — cannot auto-advance; hard stop
        return NextResponse.json(
          {
            error: `Member ID sequence limit reached (max ${settings.limit_value}) and no alphabetic prefix found in template to advance. Please update the format in Settings.`,
          },
          { status: 400 }
        );
      }

      // Advance the prefix (e.g. A → B, Z → AA)
      const newPrefix = nextAlphaPrefix(seqSegmentPrefix);
      updatedTemplate = advanceTemplatePrefix(
        settings.format_template,
        seqSegmentPrefix,
        newPrefix
      );
      nextSeq = 1; // reset SEQ after prefix roll-over

      // Refresh local copies
      settings.format_template = updatedTemplate;
      seqSegmentPrefix = newPrefix;
    }

    // ── 6. Generate the new member ID ─────────────────────────────────────────
    const memberId = buildMemberId(
      settings.format_template,
      nextSeq,
      updatedSeqPadding
    );

    // ── 7. Collision check ────────────────────────────────────────────────────
    const [existing] = await conn.execute(
      "SELECT COUNT(*) AS cnt FROM add_members WHERE membership_id = ?",
      [memberId]
    );
    const existsCount = Number(
      existing && existing[0] ? existing[0].cnt ?? existing[0].COUNT ?? 0 : 0
    );
    if (existsCount > 0) {
      return NextResponse.json(
        {
          error: `Generated ID "${memberId}" already exists. Save the current member first or reset the sequence in Settings.`,
        },
        { status: 409 }
      );
    }

    // ── 8. Return suggestion — no DB writes; sequence advances only when
    //       a real member record is inserted.
    const responsePayload = {
      memberId,
      seq: nextSeq,
      prefix: seqSegmentPrefix,
      template: settings.format_template,
    };
    console.log("[member_id_auto_fill] returning:", JSON.stringify(responsePayload));
    return NextResponse.json(responsePayload, { status: 200 });
  } catch (error) {
    console.error("member_id_auto_fill error:", error);
    return NextResponse.json({ error: "Unable to generate member ID." }, { status: 500 });
  } finally {
    if (conn) conn.release();
  }
}