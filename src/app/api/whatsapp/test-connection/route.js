import { NextResponse } from "next/server";
import { verifyAccessToken } from "@/lib/jwt";

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) return authHeader.slice(7).trim();
  return null;
}

export async function POST(req) {
  // Auth guard
  const sessionToken = getToken(req);
  if (!sessionToken) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  try { verifyAccessToken(sessionToken); } catch {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  let body;
  try { body = await req.json(); } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON body" }, { status: 400 });
  }

  const accessToken   = String(body?.accessToken   || "").trim();
  const phoneNumberId = String(body?.phoneNumberId || "").trim();

  if (!accessToken)   return NextResponse.json({ success: false, error: "accessToken is required" }, { status: 400 });
  if (!phoneNumberId) return NextResponse.json({ success: false, error: "phoneNumberId is required" }, { status: 400 });

  const apiVersion = process.env.META_API_VERSION || "v19.0";
  const url = `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(phoneNumberId)}`;

  let metaRes;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    metaRes = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timeout);
  } catch (err) {
    const isTimeout = err?.name === "AbortError";
    return NextResponse.json(
      { success: false, error: isTimeout ? "Request timed out reaching Meta API" : `Network error: ${err.message}` },
      { status: 502 }
    );
  }

  let data;
  try { data = await metaRes.json(); } catch { data = {}; }

  if (!metaRes.ok) {
    const metaError = data?.error ?? data;
    const code      = metaError?.code;
    const rawMsg    = metaError?.message || "Meta API returned an error";

    // Log full Meta error server-side for terminal debugging
    console.error(`[test-connection] Meta ${metaRes.status} — code=${code} type=${metaError?.type}:`, rawMsg);

    let userMessage = `Meta error ${code ?? metaRes.status}: ${rawMsg}`;
    if (code === 190)      userMessage = "Access token is invalid or expired (Meta error 190). Regenerate it in Meta Developer Console.";
    else if (code === 100) userMessage = "Phone Number ID not found (Meta error 100). Double-check the ID in your Meta Developer Console.";
    else if (code === 200) userMessage = "Permission denied (Meta error 200). Ensure the token has whatsapp_business_messaging permission.";
    else if (code === 131000) userMessage = "Something went wrong on Meta's side (error 131000). Try again in a moment.";

    return NextResponse.json(
      { success: false, error: userMessage, details: metaError, httpStatus: metaRes.status },
      { status: 422 }
    );
  }

  return NextResponse.json({
    success:       true,
    phoneNumber:   data.display_phone_number || null,
    verifiedName:  data.verified_name        || null,
    qualityRating: data.quality_rating       || null,
    status:        "connected",
  });
}
