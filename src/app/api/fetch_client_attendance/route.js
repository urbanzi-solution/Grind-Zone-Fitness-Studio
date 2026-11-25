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
    const { trainerId, date, month, membership_id, listMembers } = body || {};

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

    // find membership_ids assigned to this trainer and also exist in pt_membership_plan
    const members = await query(
      `SELECT DISTINCT amp.membership_id, am.member_name FROM add_membership_plan amp
       JOIN add_members am ON amp.membership_id = am.membership_id
       JOIN pt_membership_plan pt ON amp.membership_id = pt.membership_id
       WHERE amp.trainer_id = ?`,
      [trainerId]
    );

    const membershipIds = members.map((m) => m.membership_id);

    if (listMembers) {
      return new Response(JSON.stringify({ members: members.map((m) => ({ membership_id: m.membership_id, member_name: m.member_name })) }), { status: 200 });
    }

    const dates = getDateRange(month || date);
    const start = dates[0];
    const end = dates[dates.length - 1];

    let targetMemberships = [];
    if (membership_id && membership_id !== "all") {
      // ensure membership_id is valid
      if (!membershipIds.includes(membership_id)) {
        return new Response(JSON.stringify({ error: "membership_id not found for this trainer" }), { status: 400 });
      }
      targetMemberships = [membership_id];
    } else {
      targetMemberships = membershipIds;
    }

    if (!targetMemberships.length) {
      // no members
      // produce absent rows per date with no client info
      const out = dates.map((d) => ({ date: formatDateDisplay(d), client: '-', membership_id: '-', session: '-', in: '-', out: '-', duration: '-', status: 'Absent' }));
      return new Response(JSON.stringify({ rows: out, members: [] }), { status: 200 });
    }

    // fetch attendance rows for target memberships
    const placeholders = targetMemberships.map(() => '?').join(',');
    const attendRows = await query(
      `SELECT date, membership_id, shift, punch_in, punch_out, status FROM attendance WHERE membership_id IN (${placeholders}) AND date BETWEEN ? AND ? ORDER BY date ASC`,
      [...targetMemberships, start, end]
    );

    // map by membership_id + date
    const map = {};
    for (const r of attendRows) {
      const d = formatDate(r.date);
      const key = `${r.membership_id}::${d}`;
      if (!map[key]) map[key] = r;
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
    for (const mId of targetMemberships) {
      const memberName = members.find((x) => x.membership_id === mId)?.member_name || "-";
      for (const d of dates) {
        const key = `${mId}::${d}`;
        const r = map[key];
        if (r) {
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

          out.push({ date: formatDateDisplay(d), client: memberName, membership_id: mId, session: r.shift || '-', in: r.punch_in || '-', out: r.punch_out || '-', duration: duration_formatted || '-', duration_hours: duration_hours, status: r.status === 1 ? 'On Time' : r.status === 2 ? 'Late Entry' : 'Absent' });
        } else {
          out.push({ date: formatDateDisplay(d), client: memberName, membership_id: mId, session: '-', in: '-', out: '-', duration: '-', duration_hours: null, status: 'Absent' });
        }
      }
    }

    // sort by date ascending then membership_id
    out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.membership_id.localeCompare(b.membership_id)));

    return new Response(JSON.stringify({ rows: out, members: members.map((m) => ({ membership_id: m.membership_id, member_name: m.member_name })) }), { status: 200 });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: e.message || String(e) }), { status: 500 });
  }
}
