import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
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
    end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  } else if (/^\d{4}-\d{2}$/.test(monthOrDateStr)) {
    const [y, m] = monthOrDateStr.split("-").map((s) => Number(s));
    start = new Date(y, m - 1, 1);
    const now = new Date();
    if (y === now.getFullYear() && m === now.getMonth() + 1) {
      end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else {
      end = new Date(y, m, 0);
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

async function buildPdf(rows, meta) {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const margin = 40;
  const lineGap = 3;
  let page = pdfDoc.addPage();
  let { width, height } = page.getSize();
  let y = height - margin;
  const cellPaddingY = 6;
  const cellPaddingX = 6;
  const headerHeight = 22;
  const bodyFontSize = 10;
  const headerFontSize = 11;
  const columns = [
    { key: "date", label: "Date", width: 90 },
    { key: "session", label: "Session", width: 100 },
    { key: "in", label: "Punch In", width: 90 },
    { key: "out", label: "Punch Out", width: 90 },
    { key: "duration", label: "Duration", width: 90 },
    { key: "status", label: "Status", width: 80 },
  ];

  const drawHeader = () => {
    let x = margin;
    const headerY = y;
    columns.forEach((col) => {
      page.drawRectangle({
        x,
        y: headerY - headerHeight,
        width: col.width,
        height: headerHeight,
        color: rgb(0.95, 0.95, 0.95),
        borderColor: rgb(0.85, 0.85, 0.85),
        borderWidth: 1,
      });
      page.drawText(col.label, {
        x: x + cellPaddingX,
        y: headerY - headerHeight + (headerHeight - headerFontSize) / 2,
        size: headerFontSize,
        font: boldFont,
        color: rgb(0.1, 0.1, 0.1),
      });
      x += col.width;
    });
    y = headerY - headerHeight;
  };

  const ensureSpace = (heightNeeded) => {
    if (y - heightNeeded < margin) {
      page = pdfDoc.addPage();
      ({ width, height } = page.getSize());
      y = height - margin;
      drawHeader();
    }
  };

  const addMeta = () => {
    page.drawText("Attendance Report", {
      x: margin,
      y: y - 18,
      size: 16,
      font: boldFont,
      color: rgb(0, 0, 0),
    });

    // move the vertical cursor to just below the title so metadata appears
    // immediately under the heading
    y -= 34;

    // Print member or trainer metadata when provided in meta
    if (meta) {
      if (meta.memberName || meta.membership_id) {
        const memberText = meta.memberName ? `${meta.memberName} (${meta.membership_id || ""})` : `${meta.membership_id}`;
        page.drawText(`Member: ${memberText}`, {
          x: margin,
          y: y,
          size: 10,
          font,
          color: rgb(0.15, 0.15, 0.15),
        });
        y -= 14;
      }

      if (meta.mode === "trainer" && (meta.trainerName || meta.trainerId)) {
        const trainerText = meta.trainerName ? `${meta.trainerName} (${meta.trainerId || ""})` : `${meta.trainerId}`;
        page.drawText(`Trainer: ${trainerText}`, {
          x: margin,
          y: y,
          size: 10,
          font,
          color: rgb(0.15, 0.15, 0.15),
        });
        y -= 14;
      }
    }

    page.drawText(`Generated: ${new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })}`, {
      x: margin,
      y: y,
      size: 10,
      font,
      color: rgb(0.35, 0.35, 0.35),
    });
    y -= 18;
  };

  addMeta();
  drawHeader();

  const lineHeight = bodyFontSize + lineGap;

  if (!rows.length) {
    ensureSpace(headerHeight + 20);
    page.drawText("No attendance rows for the selected filters.", {
      x: margin,
      y: y - bodyFontSize - 4,
      size: 12,
      font,
      color: rgb(0.1, 0.1, 0.1),
    });
    const pdfBytes = await pdfDoc.save();
    return Buffer.from(pdfBytes);
  }

  rows.forEach((r) => {
    const texts = {
      date: r.date || "-",
      session: r.session || "-",
      in: r.in || "-",
      out: r.out || "-",
      duration: r.duration || "-",
      status: r.status || "-",
    };

    const lineCounts = Object.values(texts).map((t) => String(t).split("\n").length);
    const maxLines = Math.max(...lineCounts, 1);
    const rowHeight = maxLines * lineHeight + cellPaddingY * 2;

    ensureSpace(rowHeight);

    // choose text color for the whole row based on status
    const textColor = (r.status === 'Absent') ? rgb(0.85, 0.2, 0.2) : (r.status === 'Late Entry') ? rgb(0.95, 0.6, 0.1) : rgb(0.1, 0.1, 0.1);

    let x = margin;
    columns.forEach((col) => {
      page.drawRectangle({
        x,
        y: y - rowHeight,
        width: col.width,
        height: rowHeight,
        borderColor: rgb(0.85, 0.85, 0.85),
        borderWidth: 1,
      });

      const lines = String(texts[col.key] ?? "").split("\n");
      let lineY = y - cellPaddingY - bodyFontSize;
      lines.forEach((line) => {
        page.drawText(line, { x: x + cellPaddingX, y: lineY, size: bodyFontSize, font, color: textColor });
        lineY -= lineHeight;
      });

      x += col.width;
    });

    y -= rowHeight;
  });

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}

export async function POST(request) {
  try {
    const token = getToken(request);
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
      await verifyAccessToken(token);
    } catch (err) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { mode = "trainer", trainerId, month, date, membership_id } = body || {};

    if (!trainerId) return NextResponse.json({ error: "Missing trainerId" }, { status: 400 });

    const dates = getDateRange(month || date);
    const start = dates[0];
    const end = dates[dates.length - 1];

    const outRows = [];

    if (mode === "trainer") {
      const rows = await query(
        `SELECT date, shift AS session, punch_in, punch_out, status FROM trainer_attendance WHERE trainer_id = ? AND date BETWEEN ? AND ? ORDER BY date ASC`,
        [trainerId, start, end]
      );

      // map by date to first matching row, but include all rows if multiple present
      const map = {};
      for (const r of rows) {
        const d = formatDate(r.date);
        if (!map[d]) map[d] = r;
      }

      for (const d of dates) {
        const r = map[d];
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

          outRows.push({ date: formatDateDisplay(d), session: r.session || '-', in: r.punch_in || '-', out: r.punch_out || '-', duration: duration_formatted || '-', duration_hours, status: r.status === 1 ? 'On Time' : r.status === 2 ? 'Late Entry' : 'Absent' });
        } else {
          outRows.push({ date: formatDateDisplay(d), session: '-', in: '-', out: '-', duration: '-', duration_hours: null, status: 'Absent' });
        }
      }
    } else {
      // client (PT) mode: find memberships for trainer
      const members = await query(
        `SELECT DISTINCT amp.membership_id, am.member_name FROM add_membership_plan amp JOIN add_members am ON amp.membership_id = am.membership_id JOIN pt_membership_plan pt ON amp.membership_id = pt.membership_id WHERE amp.trainer_id = ?`,
        [trainerId]
      );

      const membershipIds = members.map((m) => m.membership_id);
      let targetMemberships = [];
      if (membership_id && membership_id !== 'all') {
        if (!membershipIds.includes(membership_id)) return NextResponse.json({ error: "membership_id not found for this trainer" }, { status: 400 });
        targetMemberships = [membership_id];
      } else {
        targetMemberships = membershipIds;
      }

      if (!targetMemberships.length) {
        // produce absent rows per date
        for (const d of dates) outRows.push({ date: formatDateDisplay(d), session: '-', in: '-', out: '-', duration: '-', status: 'Absent' });
      } else {
        const placeholders = targetMemberships.map(() => '?').join(',');
        const attendRows = await query(
          `SELECT date, membership_id, shift AS session, punch_in, punch_out, status FROM attendance WHERE membership_id IN (${placeholders}) AND date BETWEEN ? AND ? ORDER BY date ASC`,
          [...targetMemberships, start, end]
        );

        const map = {};
        for (const r of attendRows) {
          const d = formatDate(r.date);
          const key = `${r.membership_id}::${d}`;
          if (!map[key]) map[key] = r;
        }

        for (const mId of targetMemberships) {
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
              const duration_formatted = formatDurationFromMinutes(durationMinutes);
              outRows.push({ date: formatDateDisplay(d), session: r.session || '-', in: r.punch_in || '-', out: r.punch_out || '-', duration: duration_formatted || '-', status: r.status === 1 ? 'On Time' : r.status === 2 ? 'Late Entry' : 'Absent' });
            } else {
              outRows.push({ date: formatDateDisplay(d), session: '-', in: '-', out: '-', duration: '-', status: 'Absent' });
            }
          }
        }
      }
    }

    // fetch trainer name for meta when possible
    let trainerName = null;
    if (trainerId) {
      try {
        const trow = await query(`SELECT trainer_name FROM trainers WHERE trainer_id = ? LIMIT 1`, [trainerId]);
        trainerName = (trow && trow[0] && trow[0].trainer_name) || null;
      } catch (err) {
        trainerName = null;
      }
    }

    // if a specific membership_id was requested, fetch member name directly
    let memberNameForMeta = null;
    if (membership_id && membership_id !== 'all') {
      try {
        const mrow = await query(`SELECT member_name FROM add_members WHERE membership_id = ? LIMIT 1`, [membership_id]);
        memberNameForMeta = (mrow && mrow[0] && mrow[0].member_name) || null;
      } catch (err) {
        memberNameForMeta = null;
      }
    }

    const pdfBuffer = await buildPdf(outRows, { mode, trainerId, trainerName, month, date, membership_id, memberName: memberNameForMeta });

    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename=attendance-${mode}-${trainerId}-${month || date || 'report'}.pdf`,
        "Content-Length": String(pdfBuffer.length),
      },
    });
  } catch (error) {
    console.error("download_trainer_client_atten error", error);
    return NextResponse.json({ error: "Unable to generate attendance report right now." }, { status: 500 });
  }
}
