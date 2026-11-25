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
  const token = getToken(req);
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try { verifyAccessToken(token); } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { name, category = "UTILITY", language = "en", body: messageBody } = body || {};

  if (!name?.trim())        return NextResponse.json({ error: "Template name is required" }, { status: 400 });
  if (!messageBody?.trim()) return NextResponse.json({ error: "Message body is required" }, { status: 400 });

  // Sanitise name — Meta requires lowercase with underscores only
  const safeName = name.trim().toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");
  if (!safeName)
    return NextResponse.json({ error: "Template name must contain letters, numbers, or underscores" }, { status: 400 });

  const safeCategory = ["UTILITY", "MARKETING", "AUTHENTICATION"].includes(category) ? category : "UTILITY";

  // Detect {{1}}, {{2}} params and build example values
  const paramMatches = [...messageBody.matchAll(/\{\{(\d+)\}\}/g)];
  const paramIndices = [...new Set(paramMatches.map(m => Number(m[1])))].sort((a, b) => a - b);
  const exampleValues = paramIndices.map(i => i === 1 ? "John" : i === 2 ? "10 May" : `Value${i}`);

  const components = [{
    type: "BODY",
    text: messageBody.trim(),
    ...(paramIndices.length > 0 && { example: { body_text: [exampleValues] } }),
  }];

  const wabaId      = process.env.META_WABA_ID?.trim();
  const accessToken = process.env.META_ACCESS_TOKEN?.trim();
  const apiVersion  = process.env.META_API_VERSION || "v19.0";

  if (!wabaId)      return NextResponse.json({ error: "META_WABA_ID is not set in .env" }, { status: 500 });
  if (!accessToken) return NextResponse.json({ error: "META_ACCESS_TOKEN is not set in .env" }, { status: 500 });

  const url = `https://graph.facebook.com/${apiVersion}/${wabaId}/message_templates`;

  let metaRes;
  try {
    const controller = new AbortController();
    const timeout    = setTimeout(() => controller.abort(), 15000);
    metaRes = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: safeName, category: safeCategory, language, components }),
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
    if (code === 190)    msg = "Access token is invalid or expired (error 190). Regenerate it in Meta Developer Console.";
    else if (code === 100)    msg = "Invalid parameter (error 100) — check your WABA ID and template fields.";
    else if (code === 132000) msg = "Template name already exists (error 132000). Use a different name.";
    else if (code === 132001) msg = "Template with this name and language already exists.";
    console.error(`[templates/create] Meta ${metaRes.status} code=${code}:`, msg);
    return NextResponse.json({ error: msg, details: data?.error ?? data }, { status: 422 });
  }

  return NextResponse.json({
    id:       data.id,
    name:     safeName,
    status:   data.status || "PENDING",
    category: safeCategory,
  });
}
