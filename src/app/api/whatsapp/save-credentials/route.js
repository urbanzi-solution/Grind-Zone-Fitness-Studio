import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";
import { encryptValue } from "@/lib/encryption";

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) return authHeader.slice(7).trim();
  return null;
}

export async function POST(req) {
  const sessionToken = getToken(req);
  if (!sessionToken) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let decoded;
  try { decoded = verifyAccessToken(sessionToken); } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userName = decoded?.user_name;
  if (!userName) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const accessToken   = String(body?.accessToken   || "").trim();
  const phoneNumberId = String(body?.phoneNumberId || "").trim();

  if (!accessToken)   return NextResponse.json({ error: "accessToken is required" }, { status: 400 });
  if (!phoneNumberId) return NextResponse.json({ error: "phoneNumberId is required" }, { status: 400 });
  if (accessToken.length > 512) return NextResponse.json({ error: "Access token is too long" }, { status: 400 });

  let encryptedToken;
  try {
    encryptedToken = encryptValue(accessToken);
  } catch (err) {
    return NextResponse.json({ error: `Encryption failed: ${err.message}` }, { status: 500 });
  }

  await query(`
    INSERT INTO whatsapp_credentials (user_name, access_token_enc, phone_number_id)
    VALUES (?, ?, ?)
    ON DUPLICATE KEY UPDATE
      access_token_enc = VALUES(access_token_enc),
      phone_number_id  = VALUES(phone_number_id),
      updated_at       = CURRENT_TIMESTAMP
  `, [userName, encryptedToken, phoneNumberId.slice(0, 100)]);

  return NextResponse.json({ success: true, message: "Credentials saved successfully." });
}
