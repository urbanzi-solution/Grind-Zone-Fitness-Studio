import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { query } from "../../../lib/db.js";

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
    { key: "plan_name", label: "Plan Name", width: 150 },
    { key: "duration", label: "Duration", width: 70 },
    { key: "amount", label: "Amount", width: 50 },
    { key: "description", label: "Description", width: 200 },
    { key: "status", label: "Status", width: 70 },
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
    page.drawText("Plans Report", {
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

  if (!rows.length) {
    ensureSpace(headerHeight + 20);
    page.drawText("No plans found for the selected filters.", {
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
    const durationText = `${r.duration ?? ""} ${String((r.duration_category || "").toString()).toUpperCase()}`.trim();
    const amountText = String(r.amount ?? "");
    const statusText = String((r.status || "").toString()).toUpperCase();

    const cellValues = {
      plan_name: String(r.plan_name || ""),
      duration: durationText,
      amount: amountText,
      description: String(r.description || ""),
      status: statusText,
    };

    const lineCounts = columns.map((col) => String(cellValues[col.key] ?? "").split("\n").reduce((acc, part) => Math.max(acc, Math.ceil(part.length / Math.floor(col.width / (bodyFontSize * 0.6)) || 1)), 1));
    const maxLines = Math.max(...lineCounts, 1);
    const rowHeight = maxLines * lineHeight + cellPaddingY * 2;

    ensureSpace(rowHeight);

    // determine color per status
    const isInactive = (r.status || "").toString().toLowerCase() === "inactive";
    const isActive = (r.status || "").toString().toLowerCase() === "active";
    const textColor = isInactive ? rgb(234 / 255, 88 / 255, 12 / 255) : isActive ? rgb(37 / 255, 99 / 255, 235 / 255) : rgb(0.1, 0.1, 0.1);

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

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const filter = body?.filter || "All Plans";

    let sql = `SELECT plan_name, duration, duration_category, amount, description, status FROM add_plan`;
    if (filter === "Active Plans") {
      sql += ` WHERE status = 'active'`;
    } else if (filter === "Inactive Plans") {
      sql += ` WHERE status = 'inactive'`;
    }

    const rows = await query(sql);

    const pdfBytes = await buildPdf(rows, { filter });

    return new Response(pdfBytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="plans.pdf"`,
      },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: "Server error" }), { status: 500 });
  }
}
