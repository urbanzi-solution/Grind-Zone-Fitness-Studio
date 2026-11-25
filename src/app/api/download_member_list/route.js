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

function normalizeSearch(value) {
  if (typeof value !== "string") return "";
  return value.trim().toLowerCase();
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

async function buildPdf(members, meta) {

  // console.log("===== PDF DATA START =====");
  // console.log("Meta:", meta);
  // console.log("Members Count:", members.length);
  // console.dir(members, { depth: null });
  // console.log("===== PDF DATA END =====");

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
    { key: "name", label: "Name", width: 100 },
    { key: "plans", label: "Plans (name | exp)", width: 260 },
    { key: "balance", label: "Pending Balance", width: 180 },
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
    page.drawText("Members Report", {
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

  if (!members.length) {
    ensureSpace(headerHeight + 20);
    page.drawText("No members found for the selected filters.", {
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

  members.forEach((member) => {
    const planLines = (member.plans || []).map((plan) => {
      const exp = formatDate(plan.expDate) || "--";
      return `${plan.name || "Plan"} | Exp: ${exp}`;
    });

    const balanceLines = (member.planBalances || []).map(
      (pb) => `${pb.name || "Plan"}: INR ${pb.balance}`
    );

    const rows = {
      name: member.name || "Unknown",
      plans: planLines.length ? planLines.join("\n") : "--",
      balance: balanceLines.length ? balanceLines.join("\n") : "INR 0",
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
      filter = "All Members",
      selectedPlan = "",
      joiningFrom = "",
      joiningTo = "",
      expiryFrom = "",
      expiryTo = "",
      searchTerm = "",
    } = body || {};

    const whereParts = ["1=1"];
    const params = [];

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
        expiryConditions.push("mp3.exp_date >= ?");
        params.push(expiryFrom);
      }
      if (expiryTo) {
        expiryConditions.push("mp3.exp_date <= ?");
        params.push(expiryTo);
      }
      whereParts.push(
        `EXISTS (SELECT 1 FROM add_membership_plan mp3 WHERE mp3.membership_id = m.membership_id AND ${expiryConditions.join(
          " AND "
        )})`
      );
    }

    const normalizedSearch = normalizeSearch(searchTerm);
    if (normalizedSearch) {
      const likeTerm = `%${normalizedSearch}%`;
      whereParts.push("(LOWER(m.member_name) LIKE ? OR LOWER(CAST(m.membership_id AS CHAR)) LIKE ?)");
      params.push(likeTerm, likeTerm);
    }

    const today = todayIST();

    // If a specific plan is selected, ensure only members whose latest plan (by date)
    // matches that plan_name are returned.
    if (selectedPlan) {
      whereParts.push(
        `EXISTS (SELECT 1 FROM add_membership_plan mp WHERE mp.membership_id = m.membership_id AND mp.plan_name = ? AND mp.date = (SELECT MAX(mp2.date) FROM add_membership_plan mp2 WHERE mp2.membership_id = m.membership_id))`
      );
      params.push(selectedPlan);
    }

    switch (filter) {
      case "Black Listed":
        whereParts.push("EXISTS (SELECT 1 FROM blacklist bl WHERE bl.membership_id = m.membership_id)");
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
              WHERE b.membership_id = m.membership_id
            ) latest
            WHERE latest.rn = 1 AND latest.balance > 0
          )`
        );
        break;
      case "Expire Today":
        whereParts.push(
          "EXISTS (SELECT 1 FROM add_membership_plan mp4 WHERE mp4.membership_id = m.membership_id AND mp4.exp_date = ?)"
        );
        params.push(today);
        break;
      case "Expired Plans":
        whereParts.push(
          "EXISTS (SELECT 1 FROM add_membership_plan mp5 WHERE mp5.membership_id = m.membership_id AND mp5.exp_date < ?)"
        );
        params.push(today);
        break;
      case "Expired Members":
        // Members that have at least one membership plan but none of their plans are currently active (exp_date >= today)
        whereParts.push(
          "EXISTS (SELECT 1 FROM add_membership_plan mp_em WHERE mp_em.membership_id = m.membership_id) AND NOT EXISTS (SELECT 1 FROM add_membership_plan mp_em2 WHERE mp_em2.membership_id = m.membership_id AND mp_em2.exp_date >= ?)"
        );
        params.push(today);
        break;

      case "Inactive Members":
        // Members that do not have any membership plans at all (newly added without plans)
        whereParts.push(
          "NOT EXISTS (SELECT 1 FROM add_membership_plan mp_in WHERE mp_in.membership_id = m.membership_id)"
        );
        break;
      default:
        break;
    }

    const membersQuery = `
      SELECT m.membership_id, m.member_name, m.joining_date
      FROM add_members m
      WHERE ${whereParts.join(" AND ")}
      ORDER BY m.joining_date DESC
    `;

    const memberRows = await query(membersQuery, params);

    if (!memberRows.length) {
      const pdfBuffer = await buildPdf([], { filter, joiningFrom, joiningTo, expiryFrom, expiryTo, searchTerm });
      return new NextResponse(pdfBuffer, {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": "attachment; filename=members-report.pdf",
        },
      });
    }

    const memberIds = memberRows.map((row) => row.membership_id);
    const placeholders = memberIds.map(() => "?").join(", ");

    // When the client requests "Expired Plans", only fetch those expired
    // plan records (mp.exp_date < today) for the matched members. For
    // other filters fetch all plan rows for the member set.
    const onlyExpiredPlans = filter === "Expired Plans";

    let planQuery = `
      SELECT 
        mp.membership_id AS membership_id,
        mp.membership_plan_id,
        mp.plan_name,
        mp.exp_date,
        mp.total_amount,
        mp.discount,
        mp.amount_paid,
        mp.date
      FROM add_membership_plan mp
      WHERE mp.membership_id IN (${placeholders})
    `;

    const planParams = [...memberIds];
    if (onlyExpiredPlans) {
      planQuery += ` AND mp.exp_date < ? `;
      planParams.push(today);
    }

    planQuery += ` ORDER BY mp.date DESC, mp.exp_date DESC `;

    const planRows = await query(planQuery, planParams);

    const planIds = planRows.map((row) => row.membership_plan_id);

    const blacklistRows = await query(
      `SELECT DISTINCT membership_id FROM blacklist WHERE membership_id IN (${placeholders})`,
      memberIds
    );

    let balanceRows = [];
    if (planIds.length) {
      const balancePlaceholders = planIds.map(() => "?").join(", ");
      balanceRows = await query(
        `
          SELECT membership_id, membership_plan_id, balance FROM (
            SELECT 
              b.membership_id,
              b.membership_plan_id,
              b.balance,
              ROW_NUMBER() OVER (PARTITION BY b.membership_plan_id ORDER BY b.time_stamp DESC) AS rn
            FROM balance b
            WHERE b.membership_plan_id IN (${balancePlaceholders})
          ) sub
          WHERE sub.rn = 1
        `,
        planIds
      );
    }

    const blacklistedSet = new Set(blacklistRows.map((row) => row.membership_id));

    const planBalanceMap = new Map();
    balanceRows.forEach((row) => {
      const key = row.membership_plan_id;
      planBalanceMap.set(key, Number(row.balance || 0));
    });

    const memberTotalBalance = new Map();

    const grouped = memberRows.map((member) => {
      const plans = planRows
        .filter((plan) => plan.membership_id === member.membership_id)
        .map((plan) => ({
          membershipPlanId: plan.membership_plan_id,
          name: plan.plan_name,
          expDate: plan.exp_date,
          startDate: plan.date,
          totalAmount: plan.total_amount,
          discount: plan.discount,
          amountPaid: plan.amount_paid,
        }));

      const primaryPlan = plans[0] || null;

      const planBalances = plans.map((plan) => {
        const entry = planBalanceMap.get(plan.membershipPlanId) || { hasZero: false, sum: 0 };
        const balanceValue = entry.hasZero ? 0 : entry.sum;
        return { id: plan.membershipPlanId, name: plan.name, balance: balanceValue };
      });

      const totalBalanceForMember = planBalances.reduce((acc, pb) => acc + (pb.balance || 0), 0);
      memberTotalBalance.set(member.membership_id, totalBalanceForMember);

      return {
        memberId: member.membership_id,
        name: member.member_name,
        joiningDate: member.joining_date,
        plans,
        primaryPlan,
        isBlacklisted: blacklistedSet.has(member.membership_id),
        totalBalance: totalBalanceForMember,
        planBalances,
      };
    });

    const enriched = grouped.map((member) => {
      const todayDate = today;
      const hasExpiringToday = member.plans.some((plan) => plan.expDate && plan.expDate === todayDate);
      const hasExpired = member.plans.some((plan) => plan.expDate && plan.expDate < todayDate);

      let status = "Active";
      if (member.isBlacklisted) {
        status = "Blacklisted";
      } else if (hasExpiringToday) {
        status = "Expire Today";
      } else if (hasExpired) {
        status = "Expired";
      } else if (member.totalBalance > 0) {
        status = "Pending Balance";
      }

      return {
        ...member,
        status,
        hasExpiringToday,
        hasExpired,
      };
    });

    const pdfBuffer = await buildPdf(enriched, {
      filter,
      joiningFrom,
      joiningTo,
      expiryFrom,
      expiryTo,
      searchTerm,
    });

    // console.log("download_member_list response", enriched.length);

    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "attachment; filename=members-report.pdf",
        "Content-Length": String(pdfBuffer.length),
      },
    });
  } catch (error) {
    console.error("download_member_list error", error);
    return NextResponse.json(
      { error: "Unable to generate the member report right now." },
      { status: 500 }
    );
  }
}
