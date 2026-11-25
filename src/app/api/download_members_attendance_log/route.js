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

async function buildPdf(logs, meta) {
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
  const headerHeight = 24;
  const bodyFontSize = 9.5;
  const headerFontSize = 10;
  let rowIndex = 0;

  // --- Color palette ---
  const primaryDark = rgb(0.29, 0.11, 0.53);   // deep purple
  const primaryMid = rgb(0.49, 0.23, 0.93);    // vibrant purple
  const primaryLight = rgb(0.65, 0.45, 0.95);  // soft lavender
  const accentGold = rgb(0.93, 0.76, 0.26);    // gold accent
  const headerBg = rgb(0.22, 0.09, 0.42);      // dark purple for table header
  const headerText = rgb(1, 1, 1);             // white
  const rowEven = rgb(0.97, 0.96, 1);          // very light lavender
  const rowOdd = rgb(1, 1, 1);                 // white
  const borderCol = rgb(0.82, 0.78, 0.92);     // soft purple border
  const textDark = rgb(0.12, 0.1, 0.18);
  const textMuted = rgb(0.4, 0.38, 0.5);
  const statusOnTime = rgb(0.07, 0.55, 0.35);
  const statusLate = rgb(0.82, 0.52, 0.05);
  const statusAbsent = rgb(0.78, 0.15, 0.15);
  const filterLabelCol = rgb(0.35, 0.2, 0.6);
  const filterValueCol = rgb(0.15, 0.12, 0.25);
  const filterBg = rgb(0.95, 0.93, 1);

  const columns = [
    { key: "member", label: "Member", width: 145 },
    { key: "date", label: "Date", width: 78 },
    { key: "session", label: "Session", width: 78 },
    { key: "time", label: "In / Out", width: 110 },
    { key: "status", label: "Status", width: 80 },
  ];
  const tableWidth = columns.reduce((s, c) => s + c.width, 0);

  // --- Draw colored table header ---
  const drawHeader = () => {
    let x = margin;
    const headerY = y;
    // Full-width header background
    page.drawRectangle({
      x: margin,
      y: headerY - headerHeight,
      width: tableWidth,
      height: headerHeight,
      color: headerBg,
    });
    columns.forEach((col) => {
      page.drawText(col.label, {
        x: x + cellPaddingX,
        y: headerY - headerHeight + (headerHeight - headerFontSize) / 2,
        size: headerFontSize,
        font: boldFont,
        color: headerText,
      });
      x += col.width;
    });
    y = headerY - headerHeight;
    rowIndex = 0;
  };

  const ensureSpace = (heightNeeded) => {
    if (y - heightNeeded < margin) {
      page = pdfDoc.addPage();
      ({ width, height } = page.getSize());
      y = height - margin;
      drawHeader();
    }
  };

  // --- Title banner ---
  const bannerH = 52;
  page.drawRectangle({
    x: 0,
    y: height - bannerH,
    width,
    height: bannerH,
    color: primaryDark,
  });
  // Accent stripe
  page.drawRectangle({
    x: 0,
    y: height - bannerH,
    width,
    height: 3,
    color: accentGold,
  });
  page.drawText("Members Attendance Report", {
    x: margin,
    y: height - 32,
    size: 18,
    font: boldFont,
    color: rgb(1, 1, 1),
  });
  page.drawText(`Generated: ${new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })}`, {
    x: margin,
    y: height - 46,
    size: 9,
    font,
    color: rgb(0.82, 0.78, 0.92),
  });
  // Total count badge on right
  page.drawText(`Total Records: ${logs.length}`, {
    x: width - margin - 100,
    y: height - 32,
    size: 10,
    font: boldFont,
    color: accentGold,
  });
  y = height - bannerH - 12;

  // --- Applied Filters Section ---
  const filterEntries = [];
  if (meta.filter) filterEntries.push(["Filter", meta.filter]);
  if (meta.selectedPlan) filterEntries.push(["Plan", meta.selectedPlan]);
  if (meta.selectedCategory) filterEntries.push(["Category", meta.selectedCategory]);
  if (meta.selectedSession || meta.session || meta.shift) {
    filterEntries.push(["Session", meta.selectedSession || meta.session || meta.shift]);
  }
  if (meta.status) {
    const sNorm = normalizeStatusFilter(meta.status);
    const sLabel = sNorm === "ON_TIME" ? "On Time" : sNorm === "LATE_ENTRY" ? "Late Entry" : sNorm === "ABSENT" ? "Absent" : meta.status;
    filterEntries.push(["Status", sLabel]);
  }
  if (meta.searchTerm) filterEntries.push(["Search", meta.searchTerm]);
  if (meta.joiningFrom) filterEntries.push(["Joining From", meta.joiningFrom]);
  if (meta.joiningTo) filterEntries.push(["Joining To", meta.joiningTo]);
  if (meta.expiryFrom) filterEntries.push(["Expiry From", meta.expiryFrom]);
  if (meta.expiryTo) filterEntries.push(["Expiry To", meta.expiryTo]);
  if (meta.sortOrder) filterEntries.push(["Sort", meta.sortOrder === "asc" ? "Oldest First" : "Newest First"]);

  if (filterEntries.length > 0) {
    const filterLineH = 14;
    const filterPad = 10;
    const filterHeaderH = 18;
    const filterBlockH = filterHeaderH + filterEntries.length * filterLineH + filterPad * 2;

    ensureSpace(filterBlockH + 10);

    // Filter box background
    page.drawRectangle({
      x: margin,
      y: y - filterBlockH,
      width: tableWidth,
      height: filterBlockH,
      color: filterBg,
      borderColor: borderCol,
      borderWidth: 1,
    });
    // Filter section accent bar
    page.drawRectangle({
      x: margin,
      y: y - filterHeaderH,
      width: tableWidth,
      height: filterHeaderH,
      color: primaryLight,
    });
    page.drawText("Applied Filters", {
      x: margin + cellPaddingX,
      y: y - filterHeaderH + 5,
      size: 10,
      font: boldFont,
      color: rgb(1, 1, 1),
    });

    let filterY = y - filterHeaderH - filterPad - 2;
    filterEntries.forEach(([label, value]) => {
      page.drawText(`${label}:`, {
        x: margin + cellPaddingX + 4,
        y: filterY,
        size: 9,
        font: boldFont,
        color: filterLabelCol,
      });
      page.drawText(String(value), {
        x: margin + cellPaddingX + 90,
        y: filterY,
        size: 9,
        font,
        color: filterValueCol,
      });
      filterY -= filterLineH;
    });

    y -= filterBlockH + 10;
  }

  drawHeader();

  if (!logs.length) {
    ensureSpace(headerHeight + 20);
    page.drawText("No attendance logs found for the selected filters.", {
      x: margin,
      y: y - bodyFontSize - 4,
      size: 12,
      font,
      color: textMuted,
    });
    const pdfBytes = await pdfDoc.save();
    return Buffer.from(pdfBytes);
  }

  const lineHeight = bodyFontSize + lineGap;

  logs.forEach((log) => {
    const memberName = log.client || "Unknown";
    const memberId = log.membership_id || "";
    
    const rows = {
      member: `${memberName}\n${memberId}`,
      date: log.formattedDate || log.date || "--",
      session: log.shift || "--",
      time: `In: ${log.punch_in || "-"}\nOut: ${log.punch_out || "-"}`,
      status: log.statusStr || "Unknown",
    };

    const lineCounts = Object.values(rows).map((text) => String(text).split("\n").length);
    const maxLines = Math.max(...lineCounts, 1);
    const rowHeight = maxLines * lineHeight + cellPaddingY * 2;

    ensureSpace(rowHeight);

    const bgColor = rowIndex % 2 === 0 ? rowEven : rowOdd;
    // Full-width row background
    page.drawRectangle({
      x: margin,
      y: y - rowHeight,
      width: tableWidth,
      height: rowHeight,
      color: bgColor,
    });

    let x = margin;
    columns.forEach((col) => {
      // Cell border
      page.drawRectangle({
        x,
        y: y - rowHeight,
        width: col.width,
        height: rowHeight,
        borderColor: borderCol,
        borderWidth: 0.5,
      });

      const cellText = rows[col.key];
      const lines = String(cellText ?? "").split("\n");
      let lineY = y - cellPaddingY - bodyFontSize;

      // Pick color based on status column
      let textColor = textDark;
      if (col.key === "status") {
        const sv = (log.statusStr || "").toLowerCase();
        if (sv === "on time") textColor = statusOnTime;
        else if (sv === "late entry") textColor = statusLate;
        else if (sv === "absent") textColor = statusAbsent;
      }
      if (col.key === "member") {
        // First line bold (name), second line muted (ID)
        lines.forEach((line, idx) => {
          page.drawText(line, {
            x: x + cellPaddingX,
            y: lineY,
            size: bodyFontSize,
            font: idx === 0 ? boldFont : font,
            color: idx === 0 ? textDark : textMuted,
          });
          lineY -= lineHeight;
        });
      } else {
        lines.forEach((line) => {
          page.drawText(line, {
            x: x + cellPaddingX,
            y: lineY,
            size: bodyFontSize,
            font: col.key === "status" ? boldFont : font,
            color: textColor,
          });
          lineY -= lineHeight;
        });
      }

      x += col.width;
    });

    y -= rowHeight;
    rowIndex++;
  });

  // --- Footer line ---
  page.drawRectangle({
    x: margin,
    y: y - 2,
    width: tableWidth,
    height: 2,
    color: primaryMid,
  });
  page.drawText(`End of Report  -  ${logs.length} record(s)`, {
    x: margin,
    y: y - 16,
    size: 8,
    font,
    color: textMuted,
  });

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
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
    
    const membershipId = body.membership_id || "";
    const date = body.date || "";
    const from = body.from || "";
    const to = body.to || "";
    const filter = (body.filter || "").trim();
    const selectedPlan = (body.selectedPlan || "").trim();
    const selectedCategory = (body.selectedCategory || "").trim();
    const session = (body.selectedSession || body.session || body.shift || "").trim();
    const searchTerm = (body.searchTerm || "").trim().toLowerCase();
    const joiningFrom = (body.joiningFrom || "").trim();
    const joiningTo = (body.joiningTo || "").trim();
    const expiryFrom = (body.expiryFrom || "").trim();
    const expiryTo = (body.expiryTo || "").trim();
    const statusFilter = normalizeStatusFilter(body.status);
    const sortOrder = (body.sortOrder || "desc").toLowerCase() === "asc" ? "ASC" : "DESC";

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

    if (from && to) {
      whereParts.push("a.date BETWEEN ? AND ?");
      params.push(from, to);
    } else {
      if (from) {
        whereParts.push("a.date >= ?");
        params.push(from);
      }
      if (to) {
        whereParts.push("a.date <= ?");
        params.push(to);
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
        statusStr,
        formattedDate
      };
    });

    const pdfBuffer = await buildPdf(processedRows, body);

    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "attachment; filename=members-attendance-report.pdf",
        "Content-Length": String(pdfBuffer.length),
      },
    });
  } catch (error) {
    console.error("download_members_attendance_log error", error);
    return NextResponse.json(
      { error: "Unable to generate the member attendance report right now." },
      { status: 500 }
    );
  }
}

