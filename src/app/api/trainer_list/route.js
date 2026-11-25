import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";
import fs from "fs";
import path from "path";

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
      filter = "All Trainers",
      joiningFrom = "",
      joiningTo = "",
      searchTerm = "",
    } = body || {};

    const whereParts = ["1=1"];
    const params = [];

    if (joiningFrom) {
      whereParts.push("t.joining_date >= ?");
      params.push(joiningFrom);
    }

    if (joiningTo) {
      whereParts.push("t.joining_date <= ?");
      params.push(joiningTo);
    }

    const normalizedSearch = typeof searchTerm === "string" ? searchTerm.trim().toLowerCase() : "";
    if (normalizedSearch) {
      const likeTerm = `%${normalizedSearch}%`;
      whereParts.push("(LOWER(t.trainer_name) LIKE ? OR LOWER(CAST(t.trainer_id AS CHAR)) LIKE ?)");
      params.push(likeTerm, likeTerm);
    }

    switch (filter) {
      case "Male":
        whereParts.push("LOWER(t.gender) = 'male'");
        break;
      case "Female":
        whereParts.push("LOWER(t.gender) = 'female'");
        break;
      case "Blacklisted":
        // filter trainers that exist in the trainer_blacklist table
        whereParts.push("tb.trainer_id IS NOT NULL");
        break;
      default:
        break;
    }

    // pagination - enforce fixed server-side limit and deterministic ordering
    const FIXED_LIMIT = 10;
    const limit = FIXED_LIMIT;
    const offset = Number(body.offset || 0);
    const safeLimit = Math.max(0, Math.floor(limit));
    const safeOffset = Math.max(0, Math.floor(offset));

    const sortOrder = (body.sortOrder || "desc").toLowerCase() === "asc" ? "ASC" : "DESC";

    const trainersQuery = `
      SELECT 
        t.trainer_id,
        t.trainer_name,
        t.joining_date,
        t.gender,
        COALESCE(active_counts.active_clients, 0) AS active_clients,
        CASE WHEN tb.trainer_id IS NOT NULL THEN 1 ELSE 0 END AS is_blacklisted,
        tb.remark AS blacklist_remark
      FROM trainers t
      LEFT JOIN (
        SELECT trainer_id, MAX(remark) AS remark
        FROM trainer_blacklist
        GROUP BY trainer_id
      ) tb ON tb.trainer_id = t.trainer_id
      LEFT JOIN (
        SELECT trainer_id, COUNT(DISTINCT membership_id) AS active_clients
        FROM add_membership_plan
        WHERE exp_date >= CURRENT_DATE
        GROUP BY trainer_id
      ) AS active_counts ON active_counts.trainer_id = t.trainer_id
      WHERE ${whereParts.join(" AND ")}
      ORDER BY t.joining_date ${sortOrder}, t.trainer_id ${sortOrder}
      LIMIT ${safeLimit} OFFSET ${safeOffset}
    `;

    const rows = await query(trainersQuery, params);

    const trainers = rows.map((row) => ({
      trainerId: row.trainer_id,
      trainerName: row.trainer_name,
      joiningDate: formatDate(row.joining_date),
      gender: row.gender,
      activeClients: Number(row.active_clients) || 0,
      isBlacklisted: Boolean(row.is_blacklisted),
      blacklistRemark: row.blacklist_remark || null,
    }));

    // Attach avatar data URLs when a profile image exists on disk.
    const withAvatars = await Promise.all(
      trainers.map(async (trainer) => {
        try {
          const filePath = path.join(process.cwd(), "uploads", "trainers", `${trainer.trainerId}.webp`);
          const exists = await fs.promises
            .access(filePath, fs.constants.F_OK)
            .then(() => true)
            .catch(() => false);

          if (!exists) return { ...trainer };

          const buffer = await fs.promises.readFile(filePath);
          const base64 = buffer.toString("base64");
          return { ...trainer, avatar: `data:image/webp;base64,${base64}` };
        } catch (e) {
          return { ...trainer };
        }
      })
    );

    return NextResponse.json({ trainers: withAvatars }, { status: 200 });
  } catch (error) {
    console.error("trainer_list error", error);
    return NextResponse.json(
      { error: "Unable to fetch trainers right now." },
      { status: 500 }
    );
  }
}
