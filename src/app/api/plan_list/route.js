import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;

  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }

  return null;
}

function formatDate(value) {
  if (!value) return null;

  if (typeof value === "string") {
    return value.slice(0, 10);
  }

  if (value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  return null;
}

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

    const body = await request.json().catch(() => ({}));
    const {
      filter = "All Plans",
      searchTerm = "",
    } = body || {};

    const whereParts = ["1=1"];
    const params = [];

    const normalizedSearch = typeof searchTerm === "string" ? searchTerm.trim().toLowerCase() : "";
    if (normalizedSearch) {
      const likeTerm = `%${normalizedSearch}%`;
      whereParts.push(
        "(LOWER(plan_name) LIKE ? OR LOWER(CAST(amount AS CHAR)) LIKE ? OR LOWER(CONCAT(CAST(duration AS CHAR), ' ', duration_category)) LIKE ?)"
      );
      params.push(likeTerm, likeTerm, likeTerm);
    }

    switch (filter) {
      case "Active Plans":
        whereParts.push("LOWER(status) = 'active'");
        break;
      case "Inactive Plans":
        whereParts.push("LOWER(status) = 'inactive'");
        break;
      default:
        break;
    }

    const sortOrder = (body.sortOrder || "desc").toLowerCase() === "asc" ? "ASC" : "DESC";

    const plansQuery = `
      SELECT 
        obj_id,
        time_stamp AS timeStamp,
        plan_name,
        duration,
        duration_category,
        amount,
        description,
        status
      FROM add_plan
      WHERE ${whereParts.join(" AND ")}
      ORDER BY time_stamp ${sortOrder}
      LIMIT 20
    `;

    const rows = await query(plansQuery, params);

    const plans = rows.map((row) => ({
      objId: row.obj_id,
      planName: row.plan_name,
      duration: row.duration,
      durationCategory: row.duration_category,
      amount: row.amount,
      description: row.description,
      status: row.status,
      timeStamp: row.timeStamp,
      createdAt: formatDate(row.timeStamp),
      updatedAt: formatDate(row.timeStamp),
    }));

    return NextResponse.json({ plans }, { status: 200 });
  } catch (error) {
    console.error("plan_list error", error);
    return NextResponse.json(
      { error: "Unable to fetch plans right now." },
      { status: 500 }
    );
  }
}
