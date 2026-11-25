import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

export async function POST(request) {
  try {
    const token = getToken(request);
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    try {
      verifyAccessToken(token);
    } catch (error) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { category } = body || {};

    const trimmedCategory = String(category || "").trim();

    if (!trimmedCategory) {
      return NextResponse.json({ error: "Category is required." }, { status: 400 });
    }

    // Check if category already exists
    const existing = await query(
      "SELECT COUNT(*) AS cnt FROM categories WHERE category = ?",
      [trimmedCategory]
    );
    
    const existsCount = (existing && existing[0] && (existing[0].cnt ?? existing[0].COUNT)) || 0;
    if (Number(existsCount) > 0) {
      return NextResponse.json({ error: "Category already exists." }, { status: 409 });
    }

    const objId = generateObjId();

    await query(
      "INSERT INTO categories (obj_id, category) VALUES (?, ?)",
      [objId, trimmedCategory]
    );

    return NextResponse.json({ message: "Category added successfully.", category: { obj_id: objId, category: trimmedCategory } }, { status: 201 });
  } catch (error) {
    console.error("Add category error", error);
    return NextResponse.json({ error: "Unable to add category right now." }, { status: 500 });
  }
}

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;

  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }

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
