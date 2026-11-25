import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

function generateObjectId() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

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

function todayIST() {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utc + 330 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

function addDaysISO(days) {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utc + 330 * 60 * 1000);
  ist.setDate(ist.getDate() + days);
  return ist.toISOString().slice(0, 10);
}

function normalizeStatusFilter(value) {
  const normalized = String(value || "").trim().toLowerCase();
  if (!normalized) return "";

  if (["on time", "on_time", "ontime", "1"].includes(normalized)) return "ON_TIME";
  if (["late entry", "late_entry", "lateentry", "2"].includes(normalized)) return "LATE_ENTRY";
  if (["absent", "0"].includes(normalized)) return "ABSENT";

  return "";
}

function formatDateDDMMYYYY(value) {
  if (!value) return null;

  const raw = String(value).slice(0, 10);
  const parts = raw.split("-");
  if (parts.length === 3) {
    const [yyyy, mm, dd] = parts;
    return `${dd}-${mm}-${yyyy}`;
  }

  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export async function GET(req) {
  try {
    await authenticate(req);
    const { searchParams } = new URL(req.url);
    const membershipId = searchParams.get("membership_id");
    const date = searchParams.get("date");
    const logDateFrom = (searchParams.get("logDateFrom") || searchParams.get("logFrom") || searchParams.get("from") || "").trim();
    const logDateTo = (searchParams.get("logDateTo") || searchParams.get("logTo") || searchParams.get("to") || "").trim();

    const filter = (searchParams.get("filter") || "").trim();
    const selectedPlan = (searchParams.get("selectedPlan") || "").trim();
    const selectedCategory = (searchParams.get("selectedCategory") || "").trim();
    const session = (searchParams.get("selectedSession") || searchParams.get("session") || searchParams.get("shift") || "").trim();
    const searchTerm = (searchParams.get("searchTerm") || "").trim().toLowerCase();
    const joiningFrom = (searchParams.get("joiningFrom") || "").trim();
    const joiningTo = (searchParams.get("joiningTo") || "").trim();
    const expiryFrom = (searchParams.get("expiryFrom") || "").trim();
    const expiryTo = (searchParams.get("expiryTo") || "").trim();
    const statusFilter = normalizeStatusFilter(searchParams.get("status"));
    const sortOrder = (searchParams.get("sortOrder") || "desc").toLowerCase() === "asc" ? "ASC" : "DESC";

    const whereParts = ["1=1"];
    const params = [];

    if (membershipId) {
      whereParts.push("a.membership_id = ?");
      params.push(membershipId);
    }

    if (date) {
      whereParts.push("a.date = ?");
      params.push(date);
    }

    if (logDateFrom && logDateTo) {
      whereParts.push("a.date BETWEEN ? AND ?");
      params.push(logDateFrom, logDateTo);
    } else {
      if (logDateFrom) {
        whereParts.push("a.date >= ?");
        params.push(logDateFrom);
      }
      if (logDateTo) {
        whereParts.push("a.date <= ?");
        params.push(logDateTo);
      }
    }

    if (selectedPlan) {
      whereParts.push("a.plan_name = ?");
      params.push(selectedPlan);
    }

    if (session) {
      whereParts.push("LOWER(a.shift) = LOWER(?)");
      params.push(session);
    }

    if (selectedCategory) {
      whereParts.push(
        "EXISTS (SELECT 1 FROM member_category mc2 WHERE mc2.membership_id = a.membership_id AND mc2.category = ?)"
      );
      params.push(selectedCategory);
    }

    if (joiningFrom) {
      whereParts.push("m.joining_date >= ?");
      params.push(joiningFrom);
    }

    if (joiningTo) {
      whereParts.push("m.joining_date <= ?");
      params.push(joiningTo);
    }

    if (expiryFrom || expiryTo) {
      const expiryConditions = [];
      if (expiryFrom) {
        expiryConditions.push("mp.exp_date >= ?");
        params.push(expiryFrom);
      }
      if (expiryTo) {
        expiryConditions.push("mp.exp_date <= ?");
        params.push(expiryTo);
      }
      whereParts.push(
        `EXISTS (SELECT 1 FROM add_membership_plan mp WHERE mp.membership_id = a.membership_id AND ${expiryConditions.join(" AND ")})`
      );
    }

    if (searchTerm) {
      const likeTerm = `%${searchTerm}%`;
      whereParts.push(
        "(LOWER(m.member_name) LIKE ? OR LOWER(CAST(a.membership_id AS CHAR)) LIKE ? OR LOWER(CAST(a.membership_plan_id AS CHAR)) LIKE ? OR LOWER(a.plan_name) LIKE ?)"
      );
      params.push(likeTerm, likeTerm, likeTerm, likeTerm);
    }

    if (statusFilter === "ON_TIME") {
      whereParts.push("a.status = ?");
      params.push(1);
    } else if (statusFilter === "LATE_ENTRY") {
      whereParts.push("a.status = ?");
      params.push(2);
    } else if (statusFilter === "ABSENT") {
      whereParts.push("(a.status IS NULL OR a.status = 0 OR a.status NOT IN (1, 2))");
    }

    const today = todayIST();
    const tomorrow = addDaysISO(1);
    const twoDays = addDaysISO(2);

    switch (filter) {
      case "Black Listed":
        whereParts.push(
          "EXISTS (SELECT 1 FROM blacklist bl WHERE bl.membership_id = a.membership_id)"
        );
        break;
      case "Pending Balance":
        whereParts.push(
          `EXISTS (
            SELECT 1
            FROM (
              SELECT 
                b.balance,
                ROW_NUMBER() OVER (PARTITION BY b.membership_plan_id ORDER BY b.time_stamp DESC) AS rn
              FROM balance b
              WHERE b.membership_id = a.membership_id
            ) latest
            WHERE latest.rn = 1 AND latest.balance > 0
          )`
        );
        break;
      case "Expire Today":
        whereParts.push(
          "EXISTS (SELECT 1 FROM add_membership_plan mp4 WHERE mp4.membership_id = a.membership_id AND mp4.exp_date = ?) AND NOT EXISTS (SELECT 1 FROM add_membership_plan mp4b WHERE mp4b.membership_id = a.membership_id AND mp4b.exp_date > ?)"
        );
        params.push(today, today);
        break;
      case "Expire Tomorrow":
        whereParts.push(
          "EXISTS (SELECT 1 FROM add_membership_plan mp_t WHERE mp_t.membership_id = a.membership_id AND mp_t.exp_date = ?) AND NOT EXISTS (SELECT 1 FROM add_membership_plan mp_tb WHERE mp_tb.membership_id = a.membership_id AND mp_tb.exp_date > ?)"
        );
        params.push(tomorrow, tomorrow);
        break;
      case "Expire in 2 days":
        whereParts.push(
          "EXISTS (SELECT 1 FROM add_membership_plan mp2d WHERE mp2d.membership_id = a.membership_id AND mp2d.exp_date <= ? AND mp2d.exp_date > ?) AND NOT EXISTS (SELECT 1 FROM add_membership_plan mp2db WHERE mp2db.membership_id = a.membership_id AND mp2db.exp_date > ?)"
        );
        params.push(twoDays, today, twoDays);
        break;
      case "Active Members":
        whereParts.push(
          "EXISTS (SELECT 1 FROM add_membership_plan mp_active WHERE mp_active.membership_id = a.membership_id AND mp_active.exp_date >= ?)"
        );
        params.push(today);
        break;
      case "Expired Plans":
        whereParts.push(
          "EXISTS (SELECT 1 FROM add_membership_plan mp5 WHERE mp5.membership_id = a.membership_id AND mp5.exp_date < ?) AND NOT EXISTS (SELECT 1 FROM add_membership_plan mp5b WHERE mp5b.membership_id = a.membership_id AND mp5b.exp_date >= ?)"
        );
        params.push(today, today);
        break;
      case "Expired Members":
        whereParts.push(
          "EXISTS (SELECT 1 FROM add_membership_plan mp_em WHERE mp_em.membership_id = a.membership_id) AND NOT EXISTS (SELECT 1 FROM add_membership_plan mp_em2 WHERE mp_em2.membership_id = a.membership_id AND mp_em2.exp_date >= ?)"
        );
        params.push(today);
        break;
      case "Inactive Members":
        whereParts.push(
          "NOT EXISTS (SELECT 1 FROM add_membership_plan mp_in WHERE mp_in.membership_id = a.membership_id AND mp_in.exp_date >= ?)"
        );
        params.push(today);
        break;
      default:
        break;
    }

    const limitParam = searchParams.get("limit");
    const offsetParam = searchParams.get("offset");

    const limit = limitParam !== null ? Math.max(1, parseInt(limitParam, 10) || 25) : 25;
    const offset = Math.max(0, parseInt(offsetParam || "0", 10) || 0);

    const countSql = `
      SELECT COUNT(*) AS total
      FROM attendance a
      LEFT JOIN add_members m ON a.membership_id = m.membership_id
      WHERE ${whereParts.join(" AND ")}
    `;
    const countRows = await query(countSql, params);
    const totalCount = countRows[0]?.total || 0;

    const sql = `
      SELECT
        a.*,
        m.member_name AS client,
        m.joining_date,
        (
          SELECT mc.category
          FROM member_category mc
          WHERE mc.membership_id = a.membership_id
          ORDER BY mc.obj_id DESC
          LIMIT 1
        ) AS category
      FROM attendance a
      LEFT JOIN add_members m ON a.membership_id = m.membership_id
      WHERE ${whereParts.join(" AND ")}
      ORDER BY a.date ${sortOrder}, a.obj_id ${sortOrder}
      LIMIT ${limit} OFFSET ${offset}
    `;

    const rows = await query(sql, params);

    // Process rows to ensure formatting consistency
    const processedRows = rows.map(r => {
      // Basic formatting for status
      let statusStr = 'Absent';
      if (r.status === 1) statusStr = 'On Time';
      else if (r.status === 2) statusStr = 'Late Entry';

      // Format date nicely if available
      const formattedDate = formatDateDDMMYYYY(r.date);

      return {
        ...r,
        session: r.shift || '',
        statusStr,
        formattedDate
      };
    });

    // console.log("Response data:", processedRows);

    return new Response(JSON.stringify({ logs: processedRows, totalCount, hasMore: offset + processedRows.length < totalCount }), { status: 200 });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: e.message || String(e) }), { status: e.message === "Missing access token" ? 401 : 500 });
  }
}

export async function POST(req) {
  try {
    await authenticate(req);
    const body = await req.json();
    const { date, membership_id, membership_plan_id, plan_name, shift, punch_in, punch_out, status } = body;

    if (!date || !membership_id || status === undefined) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), { status: 400 });
    }

    const obj_id = generateObjectId();

    await query(
      `INSERT INTO attendance (obj_id, date, membership_id, membership_plan_id, plan_name, shift, punch_in, punch_out, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        obj_id, date, membership_id,
        membership_plan_id || '', plan_name || '',
        shift || '', punch_in || '-', punch_out || '-', status
      ]
    );

    return new Response(JSON.stringify({ message: "Attendance logged successfully", obj_id }), { status: 200 });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: e.message || String(e) }), { status: 500 });
  }
}

export async function PUT(req) {
  try {
    await authenticate(req);
    const body = await req.json();
    const { obj_id, date, membership_id, membership_plan_id, plan_name, shift, punch_in, punch_out, status } = body;

    if (!obj_id) {
      return new Response(JSON.stringify({ error: "Missing obj_id" }), { status: 400 });
    }

    await query(
      `UPDATE attendance 
       SET date = ?, membership_id = ?, membership_plan_id = ?, plan_name = ?, shift = ?, punch_in = ?, punch_out = ?, status = ?
       WHERE obj_id = ?`,
      [
        date, membership_id,
        membership_plan_id || '', plan_name || '',
        shift || '', punch_in || '-', punch_out || '-', status,
        obj_id
      ]
    );

    return new Response(JSON.stringify({ message: "Attendance updated successfully" }), { status: 200 });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: e.message || String(e) }), { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    await authenticate(req);
    const { searchParams } = new URL(req.url);
    const obj_id = searchParams.get('obj_id');

    if (!obj_id) {
      return new Response(JSON.stringify({ error: "Missing obj_id" }), { status: 400 });
    }

    await query(`DELETE FROM attendance WHERE obj_id = ?`, [obj_id]);

    return new Response(JSON.stringify({ message: "Attendance deleted successfully" }), { status: 200 });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: e.message || String(e) }), { status: 500 });
  }
}
