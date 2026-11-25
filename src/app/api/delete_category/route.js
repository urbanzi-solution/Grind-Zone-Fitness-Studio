import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

export async function POST(request) {
  try {
    const token = getToken(request);
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    verifyAccessToken(token);

    const body = await request.json();
    const { obj_id } = body || {};

    if (!obj_id) {
      return NextResponse.json({ error: "obj_id is required." }, { status: 400 });
    }

    // Fetch old category to update member_category
    const oldCatRows = await query("SELECT category FROM categories WHERE obj_id = ?", [obj_id]);
    const oldCat = oldCatRows?.[0]?.category;

    await query("DELETE FROM categories WHERE obj_id = ?", [obj_id]);

    if (oldCat) {
      await query("DELETE FROM member_category WHERE category = ?", [oldCat]);
    }

    return NextResponse.json({ message: "Category deleted successfully." }, { status: 200 });
  } catch (error) {
    console.error("Delete category error", error);
    return NextResponse.json({ error: "Unable to delete category right now." }, { status: 500 });
  }
}

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) return authHeader.slice(7).trim();
  return null;
}
