// Shared helper for queuing ADMS privilege commands to registered devices.
// Import and call from any route that changes a member's access status.
//
// ADMS command format served via GET /iclock/getrequest:
//   C:{seq}:DATA UPDATE USERINFO PIN={deviceUserId}\t...
//
// Privilege field meanings on ZKTeco / eSSL devices:
//   Privilege=0  → regular user role (not admin)
//   Group=1      → access control group 1 (default, 24/7 access allowed)
//   Group=0      → access control group 0 (no access at any time)
//   TimeZones=0000000100000000 → time zone 1 active (always open)
//   TimeZones=0000000000000000 → no time zone active (always blocked)
//
// NOTE: The exact fields accepted depend on your firmware version.
// Test with your physical K30 Pro and adjust GRANT_COMMAND / BLOCK_COMMAND
// if the device does not respond as expected.

import { query } from "@/lib/db";

function generateObjId() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let value = "";
  for (let i = 0; i < 8; i += 1) {
    value += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return value;
}

function buildCommand(deviceUserId, grant) {
  if (grant) {
    return `DATA UPDATE USERINFO PIN=${deviceUserId}\tPrivilege=0\tGroup=1\tTimeZones=0000000100000000`;
  }
  return `DATA UPDATE USERINFO PIN=${deviceUserId}\tPrivilege=0\tGroup=0\tTimeZones=0000000000000000`;
}

/**
 * Queue a privilege command for every active registered device.
 *
 * @param {string} membershipId  - The gym member ID
 * @param {1|0}    privilege     - 1 = grant access, 0 = block access
 *
 * Returns silently if the member has no linked device_user_id or
 * if there are no active registered devices.
 * Never throws — wrap callers in try/catch only if you need local handling.
 */
export async function queuePrivilegeCommand(membershipId, privilege) {
  if (!membershipId) return;

  const memberRows = await query(
    "SELECT device_user_id FROM add_members WHERE membership_id = ? LIMIT 1",
    [membershipId]
  );

  const deviceUserId = memberRows?.[0]?.device_user_id;
  if (!deviceUserId) return; // member not linked to any device yet

  const deviceRows = await query(
    "SELECT device_sn FROM registered_devices WHERE is_active = 1"
  );
  if (!deviceRows.length) return;

  const command = buildCommand(deviceUserId, privilege === 1);

  for (const device of deviceRows) {
    const objId = generateObjId();
    await query(
      `INSERT INTO device_command_queue
         (obj_id, device_sn, membership_id, command, status)
       VALUES (?, ?, ?, ?, 'pending')`,
      [objId, device.device_sn, membershipId, command]
    );
  }
}

/**
 * Determine current access privilege for a member and queue accordingly.
 * Used when first linking a device ID so the device immediately reflects
 * the member's current plan/blacklist status.
 *
 * Logic: blocked if blacklisted OR has no active plan. Granted otherwise.
 */
export async function syncMemberPrivilege(membershipId) {
  if (!membershipId) return;

  const blacklistRows = await query(
    "SELECT 1 FROM blacklist WHERE membership_id = ? LIMIT 1",
    [membershipId]
  );
  if (blacklistRows.length) {
    await queuePrivilegeCommand(membershipId, 0);
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  const planRows = await query(
    "SELECT 1 FROM add_membership_plan WHERE membership_id = ? AND exp_date >= ? LIMIT 1",
    [membershipId, today]
  );

  await queuePrivilegeCommand(membershipId, planRows.length ? 1 : 0);
}
