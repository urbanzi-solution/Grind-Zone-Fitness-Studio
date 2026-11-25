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

async function buildPdf(trainers, meta) {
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
    { key: "name", label: "Trainer Name", width: 260 },
    { key: "gender", label: "Gender", width: 80 },
    { key: "blacklisted", label: "Blacklisted", width: 100 },
    { key: "clients", label: "No of clients", width: 80 },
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
    page.drawText("Trainers Report", {
      x: margin,
      y: y - 18,
      size: 18,
      font: boldFont,
      color: rgb(0, 0, 0),
    });
    page.drawText(`Generated: ${new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })}`, {
      x: margin,
      y: y - 34,
      size: 10,
      font,
      color: rgb(0.35, 0.35, 0.35),
    });
    y -= 46;
  };

  addMeta();
  drawHeader();

  if (!trainers.length) {
    ensureSpace(headerHeight + 20);
    page.drawText("No trainers found for the selected filters.", {
      x: margin,
      y: y - bodyFontSize - 4,
      size: 12,
      font,
      color: rgb(0.1, 0.1, 0.1),
    });
    const pdfBytes = await pdfDoc.save();
    return Buffer.from(pdfBytes);
  }

  const lineHeight = bodyFontSize + lineGap;

  trainers.forEach((trainer) => {
    const nameLines = [];
    nameLines.push(trainer.trainerName || "Unknown");
    if (trainer.trainerId) nameLines.push(trainer.trainerId);
    nameLines.push(`JD: ${formatDate(trainer.joiningDate) || "--"}`);

    const rows = {
      name: nameLines.join("\n"),
      gender: trainer.gender || "--",
      blacklisted: trainer.isBlacklisted ? "Yes" : "No",
      clients: String(trainer.activeClients || trainer.active_clients || 0),
    };

    const lineCounts = Object.values(rows).map((text) => String(text).split("\n").length);
    const maxLines = Math.max(...lineCounts, 1);
    const rowHeight = maxLines * lineHeight + cellPaddingY * 2;

    ensureSpace(rowHeight);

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

      const cellText = rows[col.key];
      const lines = String(cellText ?? "").split("\n");
      let lineY = y - cellPaddingY - bodyFontSize;
      lines.forEach((line) => {
        page.drawText(line, {
          x: x + cellPaddingX,
          y: lineY,
          size: bodyFontSize,
          font,
          color: rgb(0.1, 0.1, 0.1),
        });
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
        whereParts.push("tb.trainer_id IS NOT NULL");
        break;
      default:
        break;
    }

    const trainersQuery = `
      SELECT 
        t.trainer_id,
        t.trainer_name,
        t.joining_date,
        t.gender,
        COALESCE(active_counts.active_clients, 0) AS active_clients,
        CASE WHEN tb.trainer_id IS NOT NULL THEN 1 ELSE 0 END AS is_blacklisted
      FROM trainers t
      LEFT JOIN trainer_blacklist tb ON tb.trainer_id = t.trainer_id
      LEFT JOIN (
        SELECT trainer_id, COUNT(DISTINCT membership_id) AS active_clients
        FROM add_membership_plan
        WHERE exp_date >= CURRENT_DATE
        GROUP BY trainer_id
      ) AS active_counts ON active_counts.trainer_id = t.trainer_id
      WHERE ${whereParts.join(" AND ")}
      ORDER BY t.joining_date DESC
    `;

    const rows = await query(trainersQuery, params);

    const trainers = rows.map((row) => ({
      trainerId: row.trainer_id,
      trainerName: row.trainer_name,
      joiningDate: formatDate(row.joining_date),
      gender: row.gender,
      activeClients: Number(row.active_clients) || 0,
      isBlacklisted: Boolean(row.is_blacklisted),
    }));

    const pdfBuffer = await buildPdf(trainers, { filter, joiningFrom, joiningTo, searchTerm });

    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "attachment; filename=trainers-report.pdf",
        "Content-Length": String(pdfBuffer.length),
      },
    });
  } catch (error) {
    console.error("download_trainer_list error", error);
    return NextResponse.json({ error: "Unable to generate the trainer report right now." }, { status: 500 });
  }
}
