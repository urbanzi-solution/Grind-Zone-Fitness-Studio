import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

function formatDate(value) {
  if (!value) return null;
  if (typeof value === "string") return value.slice(0, 10);
  if (value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return null;
}
function formatDateDisplay(value) {
  if (!value) return null;
  if (value instanceof Date) {
    const dd = String(value.getDate()).padStart(2, "0");
    const mm = String(value.getMonth() + 1).padStart(2, "0");
    const yyyy = value.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }
  if (typeof value === "string") {
    const m = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
    const parsed = new Date(value);
    if (!Number.isNaN(parsed)) return formatDateDisplay(parsed);
  }
  return String(value);
}

function getDateRange(monthOrDateStr) {
  // Accept either `YYYY-MM` (month) or a full date string. When month provided,
  // return all dates from the 1st to the last day of that month.
  let start;
  let end;

  if (!monthOrDateStr) {
    const now = new Date();
    start = new Date(now.getFullYear(), now.getMonth(), 1);
    // for current month, don't include upcoming days — limit end to today
    end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  } else if (/^\d{4}-\d{2}$/.test(monthOrDateStr)) {
    const [y, m] = monthOrDateStr.split("-").map((s) => Number(s));
    start = new Date(y, m - 1, 1);
    const now = new Date();
    if (y === now.getFullYear() && m === now.getMonth() + 1) {
      end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else {
      end = new Date(y, m, 0); // last day of month
    }
  } else {
    const ref = new Date(monthOrDateStr);
    const year = ref.getFullYear();
    const month = ref.getMonth();
    start = new Date(year, month, 1);
    end = new Date(year, month + 1, 0);
  }

  const dates = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    dates.push(formatDate(new Date(d)));
  }
  return dates;
}

export async function POST(req) {
  try {
    const body = await req.json();
    const { trainerId, date, month } = body || {};

    // extract token from Authorization header, access_token header, cookies, or body
    const authHeader = req.headers.get("authorization") || req.headers.get("Authorization") || req.headers.get("access_token");
    let token = null;
    if (authHeader) {
      const s = String(authHeader);
      if (s.toLowerCase().startsWith("bearer ")) token = s.slice(7).trim();
      else token = s.trim();
    }

    // check Cookie header for access_token if not found yet
    if (!token) {
      const cookieHeader = req.headers.get("cookie") || req.headers.get("Cookie");
      if (cookieHeader) {
        const cookies = {};
        for (const part of cookieHeader.split(";")) {
          const p = part.trim();
          if (!p) continue;
          const idx = p.indexOf("=");
          if (idx === -1) continue;
          const name = p.slice(0, idx).trim();
          const val = p.slice(idx + 1).trim();
          cookies[name] = val;
        }
        if (cookies.access_token) token = cookies.access_token;
      }
    }

    if (!token && body && body.access_token) token = body.access_token;
    if (!token) {
      return new Response(JSON.stringify({ error: "Missing access token" }), { status: 401 });
    }

    try {
      await verifyAccessToken(token);
    } catch (err) {
      return new Response(JSON.stringify({ error: "Invalid access token" }), { status: 401 });
    }

    if (!trainerId) {
      return new Response(JSON.stringify({ error: "Missing trainerId" }), { status: 400 });
    }

    const dates = getDateRange(month || date);
    const start = dates[0];
    const end = dates[dates.length - 1];

    const rows = await query(
      `SELECT obj_id, date, trainer_id, shift, punch_in, punch_out, status FROM trainer_attendance WHERE trainer_id = ? AND date BETWEEN ? AND ? ORDER BY date ASC`,
      [trainerId, start, end]
    );

    // map by date to array of matching rows
    const map = {};
    for (const r of rows) {
      const d = formatDate(r.date);
      if (!map[d]) map[d] = [];
      map[d].push(r);
    }

    const out = [];
    function parseTimeToMinutes(t) {
      if (!t) return null;
      const s = String(t).trim();
      if (!s || s === "-") return null;
      const parts = s.split(":");
      const hh = parseInt(parts[0], 10);
      const mm = parts[1] ? parseInt(parts[1], 10) : 0;
      if (Number.isNaN(hh) || Number.isNaN(mm)) return null;
      return hh * 60 + mm;
    }

    function formatDurationFromMinutes(minutes) {
      if (minutes == null) return null;
      const h = Math.floor(minutes / 60);
      const m = Math.round(minutes % 60);
      if (h > 0 && m > 0) return `${h}h ${m}m`;
      if (h > 0) return `${h}h`;
      return `${m}m`;
    }
    for (const d of dates) {
      const rList = map[d];
      if (rList && rList.length > 0) {
        for (const r of rList) {
          const inTime = r.punch_in || null;
          const outTime = r.punch_out || null;
          const inMin = parseTimeToMinutes(inTime);
          const outMin = parseTimeToMinutes(outTime);
          let durationMinutes = null;
          if (inMin != null && outMin != null) {
            let diff = outMin - inMin;
            if (diff < 0) diff += 24 * 60;
            durationMinutes = diff;
          }
          const duration_hours = durationMinutes != null ? Number((durationMinutes / 60).toFixed(2)) : null;
          const duration_formatted = formatDurationFromMinutes(durationMinutes);

          out.push({
            obj_id: r.obj_id || null,
            trainer_id: r.trainer_id || trainerId,
            raw_date: formatDate(r.date),
            date: formatDateDisplay(d),
            session: r.shift || "-",
            shift: r.shift || "",
            in: r.punch_in || "-",
            out: r.punch_out || "-",
            duration: duration_formatted || '-',
            duration_hours: duration_hours,
            status: r.status === 1 ? "On Time" : r.status === 2 ? "Late Entry" : "Absent",
            hasRecord: true,
          });
        }
      } else {
        out.push({
          obj_id: null,
          trainer_id: trainerId,
          raw_date: d,
          date: formatDateDisplay(d),
          session: "-",
          shift: "",
          in: "-",
          out: "-",
          duration: "-",
          duration_hours: null,
          status: "Absent",
          hasRecord: false,
        });
      }
    }

    return new Response(JSON.stringify({ rows: out }), { status: 200 });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: e.message || String(e) }), { status: 500 });
  }
}
