import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

async function authenticate(req) {
  const authHeader = req.headers.get("authorization") || req.headers.get("Authorization") || req.headers.get("access_token");
  let token = null;
  if (authHeader) {
    const s = String(authHeader);
    if (s.toLowerCase().startsWith("bearer ")) token = s.slice(7).trim();
    else token = s.trim();
  }
  if (!token) {
    const cookieHeader = req.headers.get("cookie") || req.headers.get("Cookie");
    if (cookieHeader) {
      const cookies = {};
      for (const part of cookieHeader.split(";")) {
        const p = part.trim();
        if (!p) continue;
        const idx = p.indexOf("=");
        if (idx === -1) continue;
        cookies[p.slice(0, idx).trim()] = p.slice(idx + 1).trim();
      }
      if (cookies.access_token) token = cookies.access_token;
    }
  }
  if (!token) throw new Error("Missing access token");
  await verifyAccessToken(token);
}

export async function GET(req) {
  try {
    await authenticate(req);
    const rows = await query("SELECT membership_id, member_name FROM add_members ORDER BY member_name ASC");
    return new Response(JSON.stringify({ members: rows }), { status: 200, headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: e.message || String(e) }), { status: e.message === "Missing access token" ? 401 : 500, headers: { "Content-Type": "application/json" } });
  }
}
