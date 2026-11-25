// /api/download_report_transactions/route.js

import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;

  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }

  return null;
}

// ─────────────────────────────────────────────────────────────
// Shared PDF builder — accepts rows + stats and returns a Buffer
// ─────────────────────────────────────────────────────────────
async function buildPDF(rows, stats = {}) {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let page = pdfDoc.addPage();
  let { width, height } = page.getSize();
  const margin = 40;
  let cursorY = height - margin;

  const headerSize = 18;
  page.drawText("Transactions Report", {
    x: margin, y: cursorY, size: headerSize, font: bold, color: rgb(0, 0, 0),
  });
  cursorY -= headerSize + 6;

  page.drawText(
    `Generated: ${new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })}`,
    { x: margin, y: cursorY, size: 10, font, color: rgb(0.35, 0.35, 0.35) }
  );
  cursorY -= 18;

  // ── Stats summary boxes ──
  const statKeys = [
    ["Total Paid Amount",     stats?.totalPaidAmount     ?? 0],
    ["Total Discount",        stats?.totalDiscount       ?? 0],
    ["Total Pending Balance", stats?.totalPendingBalance ?? 0],
    ["Total Plan Sales",      stats?.totalPlanSales      ?? 0],
    ["Total Members",         stats?.totalMembers        ?? 0],
    ["Total Trainers",        stats?.totalTrainers       ?? 0],
  ];

  const statBoxHeight = 36;
  const statBoxWidth  = (width - margin * 2 - 16) / 3; // 3 columns
  let sx = margin;
  let sy = cursorY;

  for (let i = 0; i < statKeys.length; i++) {
    const [label, value] = statKeys[i];
    page.drawRectangle({
      x: sx, y: sy - statBoxHeight,
      width: statBoxWidth, height: statBoxHeight,
      color: rgb(0.95, 0.95, 0.95),
      borderColor: rgb(0.85, 0.85, 0.85), borderWidth: 1,
    });
    page.drawText(label,        { x: sx + 8, y: sy - 12, size: 9,  font,  color: rgb(0.1, 0.1, 0.1) });
    page.drawText(String(value ?? "0"), { x: sx + 8, y: sy - 28, size: 12, font: bold, color: rgb(0.1, 0.1, 0.1) });

    sx += statBoxWidth + 8;
    if ((i + 1) % 3 === 0) {
      sx = margin;
      sy -= statBoxHeight + 8;
    }
  }

  cursorY = sy - statBoxHeight - 12;

  // ── Column layout helper ──
  const computeColX = (pageWidth) => {
    const available = pageWidth - margin * 2;
    const colPerc   = [0.17, 0.17, 0.20, 0.17, 0.17, 0.17];
    const colWidths = colPerc.map((p) => Math.floor(available * p));
    let acc = margin;
    return colWidths.map((w) => { const x = acc; acc += w; return x; });
  };

  const headers        = ["Date", "Bill No", "Member", "Method", "Amount", "Balance"];
  const headerBgHeight = 20;
  const rowHeight      = 14;

  const drawTableHeader = (pg, pgWidth, y) => {
    const xs = computeColX(pgWidth);
    pg.drawRectangle({
      x: margin, y: y + headerBgHeight - 6 - headerBgHeight,
      width: pgWidth - margin * 2, height: headerBgHeight,
      color: rgb(0.95, 0.95, 0.95),
      borderColor: rgb(0.85, 0.85, 0.85), borderWidth: 1,
    });
    headers.forEach((h, idx) =>
      pg.drawText(h, { x: xs[idx], y: y - 4, size: 10, font: bold, color: rgb(0.1, 0.1, 0.1) })
    );
    return xs;
  };

  let colX = drawTableHeader(page, width, cursorY);
  cursorY -= 18;

  for (const r of rows) {
    // New page if needed
    if (cursorY < margin + rowHeight) {
      page = pdfDoc.addPage();
      ({ width, height } = page.getSize());
      cursorY = height - margin;
      colX    = drawTableHeader(page, width, cursorY);
      cursorY -= 18;
    }

    const dateVal    = r.date            ? String(r.date).slice(0, 10)   : "--";
    const bill       = r.bill_no         || r.billNo                     || "--";
    const memberName = r.member_name     || r.memberName  || r.member    || "--";
    const method     = r.payment_method  || r.paymentMethod              || "--";
    const amount     = r.amount_paid != null ? String(r.amount_paid)     : "--";
    const balance    = r.balance    != null  ? String(r.balance)         : "--";

    const cells = [dateVal, bill, String(memberName).slice(0, 28), method, amount, balance];
    cells.forEach((cell, idx) =>
      page.drawText(cell, { x: colX[idx], y: cursorY, size: 9, font, color: rgb(0.1, 0.1, 0.1) })
    );
    cursorY -= rowHeight;
  }

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}

// ─────────────────────────────────────────────────────────────
// Route handler
// ─────────────────────────────────────────────────────────────
export async function POST(request) {
  try {
    const token = getToken(request);
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
      verifyAccessToken(token);
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { type, payment_method, fromDate, toDate, searchTerm } = body || {};
    const sortOrder = (body.sortOrder || "desc").toLowerCase() === "asc" ? "ASC" : "DESC";
    const limit  = Number(body.limit  || 10);
    const offset = Number(body.offset || 0);
    const safeLimit  = Math.max(0, Math.floor(limit));
    const safeOffset = Math.max(0, Math.floor(offset));

    let rows = [];

    // ── PENDING BALANCE branch ──────────────────────────────
    if (type === "pending") {
      const latestBalanceRows = await query(
        `
          SELECT membership_plan_id, balance
          FROM (
            SELECT b.membership_plan_id, b.balance,
                   ROW_NUMBER() OVER (PARTITION BY b.membership_plan_id ORDER BY b.time_stamp DESC) AS rn
            FROM balance b
          ) t
          WHERE rn = 1 AND t.balance > 0
          ORDER BY membership_plan_id
        `
      );

      if (!latestBalanceRows || latestBalanceRows.length === 0) {
        // Return empty PDF (no rows) instead of JSON
        rows = [];
      } else {
        const ids          = latestBalanceRows.map((r) => r.membership_plan_id);
        const placeholders = ids.map(() => "?").join(",");

        const pendingRows = await query(
          `
            SELECT amp.date, amp.membership_plan_id, amp.membership_id, amp.transaction_id,
                   amp.bill_no, amp.plan_name, amp.amount_paid, amp.payment_method,
                   m.member_name, b.balance, amp.time_stamp, 'add_membership_plan' AS source
            FROM add_membership_plan amp
            LEFT JOIN add_members m ON amp.membership_id = m.membership_id
            LEFT JOIN (
              SELECT membership_plan_id, balance FROM (
                SELECT b.membership_plan_id, b.balance,
                       ROW_NUMBER() OVER (PARTITION BY b.membership_plan_id ORDER BY b.time_stamp DESC) AS rn
                FROM balance b
              ) tb WHERE rn = 1
            ) b ON b.membership_plan_id = amp.membership_plan_id
            WHERE amp.membership_plan_id IN (${placeholders})
            UNION ALL
            SELECT t.date, t.membership_plan_id, t.membership_id, t.transaction_id,
                   t.bill_no, t.plan_name, t.amount_paid, t.payment_method,
                   m.member_name,
                   (
                     SELECT tb.balance FROM (
                       SELECT b.membership_plan_id, b.balance,
                              ROW_NUMBER() OVER (PARTITION BY b.membership_plan_id ORDER BY b.time_stamp DESC) AS rn
                       FROM balance b
                     ) tb WHERE tb.rn = 1 AND tb.membership_plan_id = t.membership_plan_id
                   ) AS balance,
                   t.time_stamp, 'transaction' AS source
            FROM transaction t
            LEFT JOIN add_members m ON t.membership_id = m.membership_id
            WHERE t.membership_plan_id IN (${placeholders})
            ORDER BY date ${sortOrder}, time_stamp ${sortOrder}, transaction_id ${sortOrder}
          `,
          [...ids, ...ids]
        );

        // Enrich balance from map if JOIN didn't resolve it
        const balanceMap = new Map(latestBalanceRows.map((r) => [r.membership_plan_id, r.balance]));
        rows = pendingRows.map((r) => ({
          ...r,
          balance: r.balance ?? balanceMap.get(r.membership_plan_id) ?? 0,
        }));
      }
    } else {
      // ── ALL / payment_method / search branch ───────────────
      const ampWhere = [], ampParams = [], txnWhere = [], txnParams = [];

      if (payment_method) {
        ampWhere.push("amp.payment_method = ?"); ampParams.push(payment_method);
        txnWhere.push("t.payment_method = ?");   txnParams.push(payment_method);
      }
      if (fromDate) {
        ampWhere.push("amp.date >= ?"); ampParams.push(fromDate);
        txnWhere.push("t.date >= ?");   txnParams.push(fromDate);
      }
      if (toDate) {
        ampWhere.push("amp.date <= ?"); ampParams.push(toDate);
        txnWhere.push("t.date <= ?");   txnParams.push(toDate);
      }
      if (searchTerm) {
        ampWhere.push("(m.member_name LIKE ? OR amp.membership_id LIKE ? OR amp.bill_no LIKE ?)");
        ampParams.push(`%${searchTerm}%`, `%${searchTerm}%`, `%${searchTerm}%`);
        txnWhere.push("(m.member_name LIKE ? OR t.membership_id LIKE ? OR t.bill_no LIKE ?)");
        txnParams.push(`%${searchTerm}%`, `%${searchTerm}%`, `%${searchTerm}%`);
      }

      const ampWhereSql = ampWhere.length ? `WHERE ${ampWhere.join(" AND ")}` : "";
      const txnWhereSql = txnWhere.length ? `WHERE ${txnWhere.join(" AND ")}` : "";

      const sql = `
        SELECT amp.date, amp.membership_plan_id, amp.membership_id, amp.transaction_id, amp.bill_no, amp.plan_name,
               amp.amount_paid, amp.payment_method, m.member_name, NULL AS balance, amp.time_stamp, 'add_membership_plan' AS source
        FROM add_membership_plan amp
        LEFT JOIN add_members m ON amp.membership_id = m.membership_id
        ${ampWhereSql}
        UNION ALL
        SELECT t.date, t.membership_plan_id, t.membership_id, t.transaction_id, t.bill_no, t.plan_name,
               t.amount_paid, t.payment_method, m.member_name,
               (
                 SELECT tb.balance FROM (
                   SELECT b.membership_plan_id, b.balance,
                          ROW_NUMBER() OVER (PARTITION BY b.membership_plan_id ORDER BY b.time_stamp DESC) AS rn
                   FROM balance b
                 ) tb WHERE tb.rn = 1 AND tb.membership_plan_id = t.membership_plan_id
               ) AS balance,
               t.time_stamp, 'transaction' AS source
        FROM transaction t
        LEFT JOIN add_members m ON t.membership_id = m.membership_id
        ${txnWhereSql}
        ORDER BY date ${sortOrder}, time_stamp ${sortOrder}, transaction_id ${sortOrder}
      `;

      rows = await query(sql, [...ampParams, ...txnParams]);
    }

    // ── Fetch stats (shared for both branches) ──────────────
    let stats = body.stats || null;
    try {
      if (!stats) {
        const origin      = new URL(request.url).origin;
        const statsFilter = body.statsFilter || body.reportFilter || body.reportGraphFilter || body.filter
          || { range: "all", fromDate: fromDate || null, toDate: toDate || null };

        const resp = await fetch(origin + "/api/fetch_report_stat_card", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify(statsFilter),
        });

        stats = resp.ok ? await resp.json().catch(() => ({})) : {};
      }
    } catch {
      stats = {};
    }

    // ── Generate PDF for ALL filter types ───────────────────
    try {
      const buffer = await buildPDF(rows, stats);

      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Type":        "application/pdf",
          "Content-Disposition": `attachment; filename=transactions-report.pdf`,
          "Content-Length":      String(buffer.length),
        },
      });
    } catch (err) {
      console.error("pdf generation error", err);
      // Fallback to JSON so the caller at least gets data
      return NextResponse.json({ transactions: rows || [] }, { status: 200 });
    }
  } catch (error) {
    console.error("fetch_report_transactions error", error);
    return NextResponse.json({ error: "Unable to fetch transactions right now." }, { status: 500 });
  }
}