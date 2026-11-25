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
  if (!value) return "";
  // value may be a Date or a string (YYYY-MM-DD or ISO). Parse to Date then format dd-mm-yyyy
  let dt = null;
  if (value instanceof Date) dt = value;
  else if (typeof value === "string") {
    // try YYYY-MM-DD
    const m = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
    const parsed = new Date(value);
    if (!Number.isNaN(parsed)) dt = parsed;
  }
  if (dt instanceof Date && !Number.isNaN(dt)) {
    const dd = String(dt.getDate()).padStart(2, "0");
    const mm = String(dt.getMonth() + 1).padStart(2, "0");
    const yy = dt.getFullYear();
    return `${dd}-${mm}-${yy}`;
  }
  return String(value);
}

function getDateRange(monthOrDateStr) {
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
  let page = pdfDoc.addPage([595.28, 841.89]);
  let { width, height } = page.getSize();
  let y = height - margin;
  const cellPaddingY = 6;
  const cellPaddingX = 6;
  const headerHeight = 22;
  const bodyFontSize = 10;
  const headerFontSize = 11;

  const columns = [
    { key: "date", label: "Date", width: 100 },
    { key: "session", label: "Session", width: 80 },
    { key: "in", label: "Punch In", width: 80 },
    { key: "out", label: "Punch Out", width: 80 },
    { key: "duration", label: "Duration", width: 80 },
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
      page = pdfDoc.addPage([595.28, 841.89]);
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

    // place member metadata immediately below the title
    y -= 34;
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

  if (!rows.length) {
    ensureSpace(headerHeight + 20);
    page.drawText("No attendance records for the selected month.", {
      x: margin,
      y: y - bodyFontSize - 4,
      size: 12,
      font,
      color: rgb(0.1, 0.1, 0.1),
    });
    const pdfBytes = await pdfDoc.save();
    return pdfBytes;
  }

  const lineHeight = bodyFontSize + lineGap;

  rows.forEach((r) => {
    const inMin = parseTimeToMinutes(r.punch_in);
    const outMin = parseTimeToMinutes(r.punch_out);
    let duration = "-";
    if (inMin != null && outMin != null) {
      let diff = outMin - inMin;
      if (diff < 0) diff += 24 * 60;
      duration = formatDurationFromMinutes(diff);
    }

    const statusText = r.status === 1 ? "On Time" : r.status === 2 ? "Late Entry" : "Absent";

    const cellValues = {
      date: formatDateDisplay(r.date),
      session: r.shift || "-",
      in: r.punch_in || "-",
      out: r.punch_out || "-",
      duration: duration || "-",
      status: statusText,
    };

    const lineCounts = columns.map((col) => String(cellValues[col.key] ?? "").split("\n").length);
    const maxLines = Math.max(...lineCounts, 1);
    const rowHeight = maxLines * lineHeight + cellPaddingY * 2;

    ensureSpace(rowHeight);

    // choose text color for the whole row based on status
    const textColor = (statusText === 'Absent') ? rgb(0.85, 0.2, 0.2) : (statusText === 'Late Entry') ? rgb(0.95, 0.6, 0.1) : rgb(0.1, 0.1, 0.1);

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

      const text = String(cellValues[col.key] ?? "");
      const lines = text.split("\n");
      let lineY = y - cellPaddingY - bodyFontSize;
      lines.forEach((line) => {
        page.drawText(line, {
          x: x + cellPaddingX,
          y: lineY,
          size: bodyFontSize,
          font,
          color: textColor,
        });
        lineY -= lineHeight;
      });

      x += col.width;
    });

    y -= rowHeight;
  });

  const pdfBytes = await pdfDoc.save();
  return pdfBytes;
}

export async function POST(request) {
  try {
    const token = getToken(request);
    if (!token) {
      // allow unauthenticated? return unauthorized to match other routes
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
      verifyAccessToken(token);
    } catch (err) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { membership_id, month } = body || {};
    if (!membership_id) return NextResponse.json({ error: "Missing membership_id" }, { status: 400 });

    const dates = getDateRange(month);
    const start = dates[0];
    const end = dates[dates.length - 1];

    const rows = await query(
      `SELECT date, shift, punch_in, punch_out, status FROM attendance WHERE membership_id = ? AND date BETWEEN ? AND ? ORDER BY date ASC`,
      [membership_id, start, end]
    );

    // Build a map of existing attendance rows keyed by YYYY-MM-DD so we can
    // produce a row for every day in the requested range (marking absent days).
    const map = {};
    for (const r of rows) {
      const d = formatDate(r.date);
      if (!map[d]) map[d] = r;
    }

    const outRows = [];
    for (const d of dates) {
      const r = map[d];
      if (r) {
        outRows.push({ date: d, shift: r.shift || '-', punch_in: r.punch_in || '-', punch_out: r.punch_out || '-', status: r.status });
      } else {
        outRows.push({ date: d, shift: '-', punch_in: '-', punch_out: '-', status: null });
      }
    }

    const memberNameRow = await query(`SELECT member_name FROM add_members WHERE membership_id = ? LIMIT 1`, [membership_id]);
    const memberName = (memberNameRow && memberNameRow[0] && memberNameRow[0].member_name) || "";

    const pdfBytes = await buildPdf(outRows, { membership_id, memberName, month });

    return new NextResponse(pdfBytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${membership_id}-${month || "attendance"}.pdf"`,
        "Content-Length": String(pdfBytes.length),
      },
    });
  } catch (error) {
    console.error("download_member_attendance error", error);
    return NextResponse.json({ error: "Unable to generate attendance report right now." }, { status: 500 });
  }
}
