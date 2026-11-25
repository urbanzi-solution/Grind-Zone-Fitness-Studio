import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

export async function POST(request) {
  try {
    const token = getToken(request);
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    verifyAccessToken(token);

    const body = await request.json();
    const { obj_id, category } = body || {};
    const trimmedCategory = String(category || "").trim();

    if (!obj_id || !trimmedCategory) {
      return NextResponse.json({ error: "obj_id and category are required." }, { status: 400 });
    }

    // Check if category already exists with a different ID
    const existing = await query(
      "SELECT COUNT(*) AS cnt FROM categories WHERE category = ? AND obj_id != ?",
      [trimmedCategory, obj_id]
    );
    const existsCount = (existing && existing[0] && (existing[0].cnt ?? existing[0].COUNT)) || 0;
    if (Number(existsCount) > 0) {
      return NextResponse.json({ error: "Category already exists." }, { status: 409 });
    }

    // Fetch old category to update member_category
    const oldCatRows = await query("SELECT category FROM categories WHERE obj_id = ?", [obj_id]);
    const oldCat = oldCatRows?.[0]?.category;

    await query("UPDATE categories SET category = ? WHERE obj_id = ?", [trimmedCategory, obj_id]);

    if (oldCat && oldCat !== trimmedCategory) {
      await query("UPDATE member_category SET category = ? WHERE category = ?", [trimmedCategory, oldCat]);
    }

    return NextResponse.json({ message: "Category updated successfully." }, { status: 200 });
  } catch (error) {
    console.error("Edit category error", error);
    return NextResponse.json({ error: "Unable to update category right now." }, { status: 500 });
  }
}

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) return authHeader.slice(7).trim();
  return null;
}
