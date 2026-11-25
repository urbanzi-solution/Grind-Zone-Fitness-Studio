// ADMS protocol endpoints for ZKTeco / eSSL fingerprint devices.
//
// WHY these routes are NOT behind the standard JWT auth layer:
//   The physical device (eSSL K30 Pro) makes raw HTTP calls using the ADMS
//   protocol. It has no concept of browser cookies or Bearer tokens — it
//   simply POSTs tab-separated attendance records and expects "OK" in return.
//   Protection here comes from the registered_devices allowlist: if the
//   device serial number (SN) is not in that table and active, the push is
//   silently ignored. Do NOT add getToken()/verifyAccessToken() to these
//   handlers or the device integration will break permanently.

import { query } from "@/lib/db";

// ── Shared helpers ────────────────────────────────────────────────────────────

function generateObjId() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let value = "";
  for (let i = 0; i < 8; i += 1) {
    value += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return value;
}

function ok() {
  return new Response("OK", { status: 200, headers: { "Content-Type": "text/plain" } });
}

async function isDeviceActive(deviceSn) {
  if (!deviceSn) return false;
  const rows = await query(
    "SELECT is_active FROM registered_devices WHERE device_sn = ? LIMIT 1",
    [deviceSn]
  );
  return rows.length > 0 && Number(rows[0].is_active) === 1;
}

// Stamp last_seen_at on every device call regardless of whether it is registered.
// Wrapped in try/catch so a DB hiccup never prevents the device from getting "OK".
async function touchHeartbeat(deviceSn) {
  if (!deviceSn) return;
  try {
    await query(
      "UPDATE registered_devices SET last_seen_at = NOW() WHERE device_sn = ?",
      [deviceSn]
    );
  } catch (err) {
    console.error("[ADMS] heartbeat write failed:", err);
  }
}

// ── GET /iclock/cdata?SN=xxx&options=all ─────────────────────────────────────
// Device handshake. Called once when the device boots or reconnects.
// Always return "OK" — never reveal whether the SN is known.
export async function GET(request) {
  const sn = new URL(request.url).searchParams.get("SN") || "";
  console.log(`[ADMS] GET /iclock/cdata — SN=${sn}`);
  await touchHeartbeat(sn);
  return ok();
}

// ── POST /iclock/cdata?SN=xxx&table=ATTLOG ────────────────────────────────────
// Device pushes attendance records as raw tab-separated text.
// Expected line format (ZKTeco ADMS / eSSL firmware):
//   {UserID}\t{YYYY-MM-DD HH:MM:SS}\t{Status}\t{Verify}\t{WorkCode}\t{Reserved}\n
// Field order can vary by firmware — raw body is logged first so you can
// confirm the exact layout from your device before adjusting the parser.
export async function POST(request) {
  const url = new URL(request.url);
  const sn    = url.searchParams.get("SN")    || "";
  const table = url.searchParams.get("table") || "";
  await touchHeartbeat(sn);

  const rawBody = await request.text();

  // Always log the raw push so the exact field layout can be verified.
  console.log(`[ADMS] POST /iclock/cdata — SN=${sn} table=${table}`);
  console.log("[ADMS] raw body:\n", rawBody);

  // Return OK regardless — the device must not retry indefinitely.
  if (table !== "ATTLOG") return ok();

  try {
    const active = await isDeviceActive(sn);
    if (!active) {
      // Unknown or inactive device — ignore silently.
      console.log(`[ADMS] SN=${sn} not in registered_devices or inactive — skipping`);
      return ok();
    }

    const lines = rawBody
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith("ATTLOG")); // strip header line if present

    for (const line of lines) {
      await processAttlogLine(line, sn);
    }
  } catch (err) {
    // Never let an error propagate to the device — always return OK.
    console.error("[ADMS] Error processing ATTLOG push:", err);
  }

  return ok();
}

async function processAttlogLine(line, deviceSn) {
  // Split on tab; fall back to splitting on multiple spaces if no tabs found.
  const parts = line.includes("\t") ? line.split("\t") : line.split(/\s{2,}/);

  const rawDeviceUserId = (parts[0] || "").trim();
  const rawTime         = (parts[1] || "").trim();

  if (!rawDeviceUserId || !rawTime) {
    console.warn("[ADMS] Skipping unparseable line:", JSON.stringify(line));
    return;
  }

  // Normalise timestamp to DATETIME-compatible string.
  // Device sends "YYYY-MM-DD HH:MM:SS" — accept that or ISO variants.
  const loggedAt = rawTime.replace("T", " ").slice(0, 19);

  // 1. Look up member by device_user_id
  const memberRows = await query(
    "SELECT membership_id FROM add_members WHERE device_user_id = ? LIMIT 1",
    [rawDeviceUserId]
  );

  if (!memberRows.length) {
    await insertAccessLog({
      deviceUserId: rawDeviceUserId,
      deviceSn,
      loggedAt,
      membershipId: null,
      accessGranted: 0,
      denialReason: "NOT_FOUND",
      membershipPlanId: null,
    });
    return;
  }

  const membershipId = memberRows[0].membership_id;

  // 2. Blacklist check
  const blacklistRows = await query(
    "SELECT 1 FROM blacklist WHERE membership_id = ? LIMIT 1",
    [membershipId]
  );
  if (blacklistRows.length) {
    await insertAccessLog({
      deviceUserId: rawDeviceUserId,
      deviceSn,
      loggedAt,
      membershipId,
      accessGranted: 0,
      denialReason: "BLACKLISTED",
      membershipPlanId: null,
    });
    return;
  }

  // 3. Active plan check
  const planRows = await query(
    `SELECT membership_plan_id FROM add_membership_plan
     WHERE membership_id = ? AND exp_date >= CURDATE()
     ORDER BY exp_date DESC LIMIT 1`,
    [membershipId]
  );

  if (!planRows.length) {
    await insertAccessLog({
      deviceUserId: rawDeviceUserId,
      deviceSn,
      loggedAt,
      membershipId,
      accessGranted: 0,
      denialReason: "EXPIRED",
      membershipPlanId: null,
    });
    return;
  }

  // 4. Access granted
  await insertAccessLog({
    deviceUserId: rawDeviceUserId,
    deviceSn,
    loggedAt,
    membershipId,
    accessGranted: 1,
    denialReason: null,
    membershipPlanId: planRows[0].membership_plan_id,
  });
}

async function insertAccessLog({ deviceUserId, deviceSn, loggedAt, membershipId, accessGranted, denialReason, membershipPlanId }) {
  const objId = generateObjId();
  await query(
    `INSERT INTO access_log
       (obj_id, logged_at, membership_id, device_user_id, device_sn, access_granted, denial_reason, membership_plan_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [objId, loggedAt, membershipId, deviceUserId, deviceSn, accessGranted, denialReason, membershipPlanId]
  );
}
