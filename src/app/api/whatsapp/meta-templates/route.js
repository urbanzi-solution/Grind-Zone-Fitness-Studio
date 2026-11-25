import { NextResponse } from "next/server";
import { verifyAccessToken } from "@/lib/jwt";

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) return authHeader.slice(7).trim();
  return null;
}

export async function GET(req) {
  const token = getToken(req);
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try { verifyAccessToken(token); } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const wabaId      = process.env.META_WABA_ID?.trim();
  const accessToken = process.env.META_ACCESS_TOKEN?.trim();
  const apiVersion  = process.env.META_API_VERSION || "v19.0";

  if (!wabaId)
    return NextResponse.json(
      { error: "META_WABA_ID is not set in .env. Find it in Meta Business Manager → Business Settings → WhatsApp Accounts." },
      { status: 500 }
    );

  if (!accessToken)
    return NextResponse.json({ error: "META_ACCESS_TOKEN is not set in .env" }, { status: 500 });

  const url = `https://graph.facebook.com/${apiVersion}/${wabaId}/message_templates`
    + `?fields=id,name,status,language,category,quality_score,components`
    + `&limit=100`;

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
      { error: isTimeout ? "Request timed out reaching Meta API" : `Network error: ${err.message}` },
      { status: 502 }
    );
  }

  let data;
  try { data = await metaRes.json(); } catch { data = {}; }

  if (!metaRes.ok) {
    const code = data?.error?.code;
    let msg = data?.error?.message || "Meta API returned an error";
    if (code === 190) msg = "Access token is invalid or expired (error 190). Regenerate it in Meta Developer Console.";
    else if (code === 100) msg = "WABA ID not found (error 100). Double-check META_WABA_ID in .env.";
    else if (code === 200) msg = "Permission denied (error 200). Token may need whatsapp_business_management permission.";
    console.error(`[meta-templates] Meta ${metaRes.status} code=${code}:`, msg);
    return NextResponse.json({ error: msg, details: data?.error ?? data }, { status: 422 });
  }

  // Normalise the quality_score field — Meta returns it as { score: "HIGH" } or null
  const templates = (data.data || []).filter((t) => t.name !== "hello_world").map((t) => ({
    id:           t.id,
    name:         t.name,
    status:       t.status,           // APPROVED | PENDING | REJECTED | PAUSED | DISABLED | IN_APPEAL
    language:     t.language,
    category:     t.category,         // MARKETING | UTILITY | AUTHENTICATION
    qualityScore: t.quality_score?.score ?? null,  // HIGH | MEDIUM | LOW | null
    components:   (t.components || []).map((c) => ({
      type:   c.type,                 // HEADER | BODY | FOOTER | BUTTONS
      format: c.format ?? null,       // TEXT | IMAGE | VIDEO | DOCUMENT (header only)
      text:   c.text   ?? null,
    })),
  }));

  return NextResponse.json({ templates, total: templates.length });
}
