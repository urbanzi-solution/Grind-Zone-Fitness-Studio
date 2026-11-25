import { NextResponse } from "next/server";
import { verifyAccessToken } from "@/lib/jwt";
import { sendWhatsAppTemplate } from "@/lib/whatsapp";

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) return authHeader.slice(7).trim();
  return null;
}

export async function POST(req) {
  const token = getToken(req);
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try { verifyAccessToken(token); } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { phone, templateName, languageCode = "en_US", parameters = [] } = body || {};
  const cleanPhone = String(phone || "").replace(/\D/g, "");

  if (!cleanPhone || cleanPhone.length < 10)
    return NextResponse.json({ error: "Valid phone number required — digits only with country code (e.g. 919876543210)" }, { status: 400 });
  if (!templateName)
    return NextResponse.json({ error: "templateName is required" }, { status: 400 });

  const result = await sendWhatsAppTemplate({
    to: cleanPhone,
    templateName,
    languageCode,
    parameters: Array.isArray(parameters) ? parameters.map(String) : [],
  });

  if (result.success) {
    return NextResponse.json({ success: true, messageId: result.messageId });
  }
  return NextResponse.json({ success: false, error: result.error }, { status: 422 });
}
