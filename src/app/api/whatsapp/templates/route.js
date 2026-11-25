import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) return authHeader.slice(7).trim();
  return null;
}

// GET - list all templates
export async function GET(request) {
  try {
    const token = getToken(request);
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    try { verifyAccessToken(token); } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rows = await query(
      "SELECT id, name, template_type, body, is_default, created_at FROM message_templates ORDER BY is_default DESC, created_at ASC"
    );
    return NextResponse.json({ templates: rows }, { status: 200 });
  } catch (error) {
    console.error("whatsapp/templates GET error:", error);
    return NextResponse.json({ error: "Unable to fetch templates." }, { status: 500 });
  }
}

// POST - create or update template
export async function POST(request) {
  try {
    const token = getToken(request);
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    try { verifyAccessToken(token); } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { id, name, template_type, templateBody, is_default } = body || {};

    if (!name || !templateBody) {
      return NextResponse.json({ error: "Name and template body are required." }, { status: 400 });
    }

    const validTypes = ["expiry_reminder", "custom"];
    const type = validTypes.includes(template_type) ? template_type : "expiry_reminder";

    if (is_default) {
      // Unset any existing default of the same type
      await query("UPDATE message_templates SET is_default = 0 WHERE template_type = ?", [type]);
    }

    if (id) {
      // Update existing
      await query(
        "UPDATE message_templates SET name = ?, template_type = ?, body = ?, is_default = ?, updated_at = NOW() WHERE id = ?",
        [name.slice(0, 200), type, templateBody, is_default ? 1 : 0, id]
      );
      return NextResponse.json({ message: "Template updated." }, { status: 200 });
    } else {
      // Create new
      const result = await query(
        "INSERT INTO message_templates (name, template_type, body, is_default) VALUES (?, ?, ?, ?)",
        [name.slice(0, 200), type, templateBody, is_default ? 1 : 0]
      );
      return NextResponse.json({ message: "Template created.", id: result.insertId }, { status: 201 });
    }
  } catch (error) {
    console.error("whatsapp/templates POST error:", error);
    return NextResponse.json({ error: "Unable to save template." }, { status: 500 });
  }
}

// DELETE - remove template (cannot delete the last default)
export async function DELETE(request) {
  try {
    const token = getToken(request);
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    try { verifyAccessToken(token); } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { id } = body || {};
    if (!id) return NextResponse.json({ error: "Template id is required." }, { status: 400 });

    const rows = await query("SELECT is_default FROM message_templates WHERE id = ?", [id]);
    if (!rows.length) return NextResponse.json({ error: "Template not found." }, { status: 404 });
    if (rows[0].is_default) {
      return NextResponse.json({ error: "Cannot delete the default template." }, { status: 400 });
    }

    await query("DELETE FROM message_templates WHERE id = ?", [id]);
    return NextResponse.json({ message: "Template deleted." }, { status: 200 });
  } catch (error) {
    console.error("whatsapp/templates DELETE error:", error);
    return NextResponse.json({ error: "Unable to delete template." }, { status: 500 });
  }
}
