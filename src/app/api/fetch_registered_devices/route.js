import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

// Tune this once you know the device's actual getrequest polling interval.
// A device is considered "online" if it has checked in within this window.
const DEVICE_ONLINE_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes

function computeStatus(lastSeenAt) {
  if (!lastSeenAt) return "never_connected";
  const diffMs = Date.now() - new Date(lastSeenAt).getTime();
  return diffMs <= DEVICE_ONLINE_THRESHOLD_MS ? "online" : "offline";
}

function computeLastSeenLabel(lastSeenAt) {
  if (!lastSeenAt) return "Never connected";

  const diffMs = Date.now() - new Date(lastSeenAt).getTime();
  const diffSec  = Math.floor(diffMs / 1000);
  const diffMin  = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay  = Math.floor(diffHour / 24);

  if (diffSec < 60)  return `${diffSec} second${diffSec !== 1 ? "s" : ""} ago`;
  if (diffMin < 60)  return `${diffMin} minute${diffMin !== 1 ? "s" : ""} ago`;
  if (diffHour < 24) return `${diffHour} hour${diffHour !== 1 ? "s" : ""} ago`;
  return `${diffDay} day${diffDay !== 1 ? "s" : ""} ago`;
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
    const { isActive } = body || {};

    const whereParts = ["1=1"];
    const params     = [];

    if (isActive === 1 || isActive === 0) {
      whereParts.push("is_active = ?");
      params.push(isActive);
    }

    const rows = await query(
      `SELECT obj_id, device_sn, device_label, is_active, last_seen_at, created_at
       FROM registered_devices
       WHERE ${whereParts.join(" AND ")}
       ORDER BY created_at ASC`,
      params
    );

    const devices = rows.map((r) => {
      const lastSeenAt = r.last_seen_at ? new Date(r.last_seen_at).toISOString() : null;
      return {
        objId:         r.obj_id,
        deviceSn:      r.device_sn,
        deviceLabel:   r.device_label || null,
        isActive:      Number(r.is_active) === 1,
        lastSeenAt,
        status:        computeStatus(r.last_seen_at),
        lastSeenLabel: computeLastSeenLabel(r.last_seen_at),
      };
    });

    return NextResponse.json({ devices }, { status: 200 });
  } catch (error) {
    console.error("fetch_registered_devices error", error);
    return NextResponse.json({ error: "Unable to fetch devices right now." }, { status: 500 });
  }
}

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;

  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) return authHeader.slice(7).trim();

  return null;
}
