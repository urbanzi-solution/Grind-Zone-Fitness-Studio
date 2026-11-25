// ADMS protocol — device command poll endpoint.
//
// WHY this route is NOT behind the standard JWT auth layer:
//   See the comment in /iclock/cdata/route.js. The physical device polls this
//   URL periodically for pending commands (e.g. privilege changes).
//   Do NOT add JWT checks here — it will break the device's polling loop.
//
// COMMAND DELIVERY:
//   When a command is pending in device_command_queue, this endpoint returns
//   it in ADMS format: C:{seq}:{command}
//   The device executes it, then polls again. Commands are marked 'delivered'
//   immediately on serve. One command is delivered per poll cycle.

import { query } from "@/lib/db";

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

export async function GET(request) {
  const sn = new URL(request.url).searchParams.get("SN") || "";
  console.log(`[ADMS] GET /iclock/getrequest — SN=${sn}`);

  await touchHeartbeat(sn);

  // Serve the oldest pending command for this device, if any
  try {
    const rows = await query(
      `SELECT id, command
       FROM device_command_queue
       WHERE device_sn = ? AND status = 'pending'
       ORDER BY id ASC
       LIMIT 1`,
      [sn]
    );

    if (rows.length) {
      const { id, command } = rows[0];

      // Mark delivered before responding — best-effort, no ACK tracking
      await query(
        "UPDATE device_command_queue SET status = 'delivered', delivered_at = NOW() WHERE id = ?",
        [id]
      );

      console.log(`[ADMS] serving command id=${id} to SN=${sn}: ${command}`);
      return new Response(`C:${id}:${command}`, {
        status: 200,
        headers: { "Content-Type": "text/plain" },
      });
    }
  } catch (err) {
    // Never block the device — log and fall through to "OK"
    console.error("[ADMS] command queue lookup failed:", err);
  }

  return new Response("OK", { status: 200, headers: { "Content-Type": "text/plain" } });
}
