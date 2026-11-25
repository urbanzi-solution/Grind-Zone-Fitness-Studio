import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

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
    const { deviceSn, deviceLabel } = body || {};

    if (!deviceSn || typeof deviceSn !== "string" || !deviceSn.trim()) {
      return NextResponse.json({ error: "deviceSn is required." }, { status: 400 });
    }

    const trimmedSn    = deviceSn.trim();
    const trimmedLabel = deviceLabel ? String(deviceLabel).trim() : null;

    const existing = await query(
      "SELECT COUNT(*) AS cnt FROM registered_devices WHERE device_sn = ?",
      [trimmedSn]
    );
    if (Number(existing[0]?.cnt) > 0) {
      return NextResponse.json({ error: "Device serial number already registered." }, { status: 409 });
    }

    const objId = generateObjId();
    await query(
      "INSERT INTO registered_devices (obj_id, device_sn, device_label, is_active) VALUES (?, ?, ?, 1)",
      [objId, trimmedSn, trimmedLabel]
    );

    return NextResponse.json({ message: "Device registered successfully." }, { status: 201 });
  } catch (error) {
    console.error("register_device error", error);
    return NextResponse.json({ error: "Unable to register device right now." }, { status: 500 });
  }
}

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;

  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) return authHeader.slice(7).trim();

  return null;
}

function generateObjId() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let value = "";
  for (let i = 0; i < 8; i += 1) {
    value += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return value;
}
