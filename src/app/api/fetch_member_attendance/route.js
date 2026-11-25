import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";

function toIsoDate(value) {
  if (!value) return null;
  if (value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const s = String(value).trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = s.match(/^(\d{2})-(\d{2})-(\d{4})/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, "0");
    const d = String(parsed.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return s.slice(0, 10);
}

function formatDateDisplay(value) {
  if (!value) return "-";
  if (value instanceof Date) {
    const dd = String(value.getDate()).padStart(2, "0");
    const mm = String(value.getMonth() + 1).padStart(2, "0");
    const yyyy = value.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }
  const s = String(value).trim();
  const dmy = s.match(/^(\d{2})-(\d{2})-(\d{4})/);
  if (dmy) return `${dmy[1]}-${dmy[2]}-${dmy[3]}`;
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}-${iso[2]}-${iso[1]}`;
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    const dd = String(parsed.getDate()).padStart(2, "0");
    const mm = String(parsed.getMonth() + 1).padStart(2, "0");
    const yyyy = parsed.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }
  return s;
}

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

function getToken(req, body) {
  const authHeader =
    req.headers.get("authorization") ||
    req.headers.get("Authorization") ||
    req.headers.get("access_token");
  if (authHeader) {
    const s = String(authHeader);
    if (s.toLowerCase().startsWith("bearer ")) return s.slice(7).trim();
    return s.trim();
  }

  const cookieToken = req.cookies?.get?.("access_token")?.value;
  if (cookieToken) return cookieToken;

  const cookieHeader = req.headers.get("cookie") || req.headers.get("Cookie");
  if (cookieHeader) {
    for (const part of cookieHeader.split(";")) {
      const p = part.trim();
      const idx = p.indexOf("=");
      if (idx !== -1 && p.slice(0, idx).trim() === "access_token") {
        return p.slice(idx + 1).trim();
      }
    }
  }

  if (body?.access_token) return body.access_token;
  return null;
}

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const { membership_id, month, date } = body || {};

    const token = getToken(req, body);
    if (!token) {
      return new Response(JSON.stringify({ error: "Missing access token" }), { status: 401 });
    }

    try {
      await verifyAccessToken(token);
    } catch (err) {
      return new Response(JSON.stringify({ error: "Invalid access token" }), { status: 401 });
    }

    if (!membership_id) {
      return new Response(JSON.stringify({ error: "Missing membership_id" }), { status: 400 });
    }

    // Lookup member name
    const memberNameRow = await query(
      `SELECT member_name FROM add_members WHERE membership_id = ? LIMIT 1`,
      [membership_id]
    );
    const memberName =
      (memberNameRow && memberNameRow[0] && memberNameRow[0].member_name) || "-";

    const isAll = !month || month === "all" || month === "ALL";

    let attendRows = [];
    if (isAll) {
      // Fetch all attendance records of this particular membership_id
      attendRows = await query(
        `SELECT obj_id, date, membership_id, membership_plan_id, plan_name, shift, punch_in, punch_out, status
         FROM attendance
         WHERE membership_id = ?
         ORDER BY date DESC`,
        [membership_id]
      );
    } else {
      // Month specified e.g. 'YYYY-MM'
      const [yStr, mStr] = month.split("-");
      const y = Number(yStr);
      const m = Number(mStr);
      const start = `${month}-01`;
      const lastDay = new Date(y, m, 0).getDate();
      const end = `${month}-${String(lastDay).padStart(2, "0")}`;
      const isoPattern = `${month}%`;
      const dmyPattern = `%-${String(m).padStart(2, "0")}-${y}`;

      attendRows = await query(
        `SELECT obj_id, date, membership_id, membership_plan_id, plan_name, shift, punch_in, punch_out, status
         FROM attendance
         WHERE membership_id = ?
           AND ((date >= ? AND date <= ?) OR date LIKE ? OR date LIKE ?)
         ORDER BY date ASC`,
        [membership_id, start, end, isoPattern, dmyPattern]
      );
    }

    const out = [];

    if (isAll) {
      // Output all records directly
      for (const r of attendRows) {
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
        const duration_hours =
          durationMinutes != null ? Number((durationMinutes / 60).toFixed(2)) : null;
        const duration_formatted = formatDurationFromMinutes(durationMinutes);

        out.push({
          obj_id: r.obj_id || null,
          date: formatDateDisplay(r.date),
          iso_date: toIsoDate(r.date),
          raw_date: toIsoDate(r.date),
          client: memberName,
          membership_id: membership_id,
          membership_plan_id: r.membership_plan_id || "",
          plan_name: r.plan_name || "",
          session: r.shift || "-",
          shift: r.shift || "",
          in: r.punch_in || "-",
          out: r.punch_out || "-",
          duration: duration_formatted || "-",
          duration_hours: duration_hours,
          status: r.status === 1 ? "On Time" : r.status === 2 ? "Late Entry" : "Absent",
          hasRecord: true,
        });
      }
    } else {
      // Map records by normalized ISO date (arrays to preserve multiple sessions on same day)
      const map = {};
      for (const r of attendRows) {
        const d = toIsoDate(r.date);
        if (!d) continue;
        if (!map[d]) map[d] = [];
        map[d].push(r);
      }

      const [y, m] = month.split("-").map(Number);
      const now = new Date();
      const isCurrentMonth = y === now.getFullYear() && m === now.getMonth() + 1;
      const lastDayOfMonth = new Date(y, m, 0).getDate();

      // Determine the range of days to display
      let maxDay = lastDayOfMonth;
      if (isCurrentMonth) {
        // Up to today, or highest day logged in month
        const loggedDays = Object.keys(map).map((d) => Number(d.split("-")[2]) || 0);
        maxDay = Math.max(now.getDate(), ...loggedDays, 1);
        if (maxDay > lastDayOfMonth) maxDay = lastDayOfMonth;
      }

      const dates = [];
      for (let day = 1; day <= maxDay; day += 1) {
        const dateStr = `${month}-${String(day).padStart(2, "0")}`;
        dates.push(dateStr);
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
            const duration_hours =
              durationMinutes != null ? Number((durationMinutes / 60).toFixed(2)) : null;
            const duration_formatted = formatDurationFromMinutes(durationMinutes);

            out.push({
              obj_id: r.obj_id || null,
              date: formatDateDisplay(d),
              iso_date: d,
              raw_date: toIsoDate(r.date) || d,
              client: memberName,
              membership_id: membership_id,
              membership_plan_id: r.membership_plan_id || "",
              plan_name: r.plan_name || "",
              session: r.shift || "-",
              shift: r.shift || "",
              in: r.punch_in || "-",
              out: r.punch_out || "-",
              duration: duration_formatted || "-",
              duration_hours: duration_hours,
              status: r.status === 1 ? "On Time" : r.status === 2 ? "Late Entry" : "Absent",
              hasRecord: true,
            });
          }
        } else {
          out.push({
            obj_id: null,
            date: formatDateDisplay(d),
            iso_date: d,
            raw_date: d,
            client: memberName,
            membership_id: membership_id,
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

      // Also ensure any rows in attendRows outside standard dates list are included
      const dateSet = new Set(dates);
      for (const r of attendRows) {
        const d = toIsoDate(r.date);
        if (d && !dateSet.has(d)) {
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
          const duration_hours =
            durationMinutes != null ? Number((durationMinutes / 60).toFixed(2)) : null;
          const duration_formatted = formatDurationFromMinutes(durationMinutes);

          out.push({
            obj_id: r.obj_id || null,
            date: formatDateDisplay(d),
            iso_date: d,
            raw_date: toIsoDate(r.date) || d,
            client: memberName,
            membership_id: membership_id,
            membership_plan_id: r.membership_plan_id || "",
            plan_name: r.plan_name || "",
            session: r.shift || "-",
            shift: r.shift || "",
            in: r.punch_in || "-",
            out: r.punch_out || "-",
            duration: duration_formatted || "-",
            duration_hours: duration_hours,
            status: r.status === 1 ? "On Time" : r.status === 2 ? "Late Entry" : "Absent",
            hasRecord: true,
          });
        }
      }
    }

    return new Response(JSON.stringify({ rows: out }), { status: 200 });
  } catch (e) {
    console.error("fetch_member_attendance error:", e);
    return new Response(JSON.stringify({ error: e.message || String(e) }), { status: 500 });
  }
}
