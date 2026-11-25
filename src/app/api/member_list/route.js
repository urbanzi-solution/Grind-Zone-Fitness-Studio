// src\app\api\member_list\route.js
import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";
import fs from "fs";
import path from "path";

function getToken(request) {
  const cookieToken = request.cookies.get("access_token")?.value;
  if (cookieToken) return cookieToken;

  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }

  return null;
}

function toDateOnly(value) {
  if (!value) return null;

  // MySQL DATE usually arrives as string: 'YYYY-MM-DD'
  if (typeof value === "string") {
    return value.slice(0, 10);
  }

  // If it's a Date object, extract LOCAL date (not UTC)
  if (value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  return null;
}

function todayIST() {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utc + 330 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

function parseYMD(value) {
  if (!value) return null;

  if (typeof value === "string") {
    const [y, m, d] = value.split("-").map((part) => Number(part));
    if (Number.isInteger(y) && Number.isInteger(m) && Number.isInteger(d)) {
      return new Date(y, m - 1, d);
    }
    return null;
  }

  if (value instanceof Date) {
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }

  return null;
}

function daysUntil(expDate, todayStr) {
  const exp = parseYMD(expDate);
  const today = parseYMD(todayStr || todayIST());
  if (!exp || !today) return null;

  const diffMs = exp.getTime() - today.getTime();
  const diffDays = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
  return diffDays;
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
      selectedCategory = "",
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

    const normalizedSearch = typeof searchTerm === "string" ? searchTerm.trim().toLowerCase() : "";
    if (normalizedSearch) {
      const likeTerm = `%${normalizedSearch}%`;
      whereParts.push(
        "(LOWER(m.member_name) LIKE ? OR LOWER(CAST(m.membership_id AS CHAR)) LIKE ? OR m.phone_no LIKE ? OR m.whatsup_no LIKE ?)"
      );
      params.push(likeTerm, likeTerm, likeTerm, likeTerm);
    }

    const today = todayIST();

    function addDaysISO(days) {
      const now = new Date();
      const utc = now.getTime() + now.getTimezoneOffset() * 60000;
      const ist = new Date(utc + 330 * 60 * 1000);
      ist.setDate(ist.getDate() + days);
      return ist.toISOString().slice(0, 10);
    }

    const tomorrow = addDaysISO(1);
    const twoDays = addDaysISO(2);

    // If a specific plan is selected, ensure only members whose latest plan (by date)
    // matches that plan_name are returned.
    if (selectedPlan) {
      whereParts.push(
        `EXISTS (SELECT 1 FROM add_membership_plan mp WHERE mp.membership_id = m.membership_id AND mp.plan_name = ? AND mp.date = (SELECT MAX(mp2.date) FROM add_membership_plan mp2 WHERE mp2.membership_id = m.membership_id))`
      );
      params.push(selectedPlan);
    }

    if (selectedCategory) {
      whereParts.push(
        `EXISTS (SELECT 1 FROM member_category mc WHERE mc.membership_id = m.membership_id AND mc.category = ?)`
      );
      params.push(selectedCategory);
    }

    switch (filter) {
      case "Black Listed":
        whereParts.push(
          "EXISTS (SELECT 1 FROM blacklist bl WHERE bl.membership_id = m.membership_id)"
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
              WHERE b.membership_id = m.membership_id
            ) latest
            WHERE latest.rn = 1 AND latest.balance > 0
          )`
        );
        break;
      case "Expire Today":
        // Member has a plan expiring today AND has no other currently active plan (exp_date > today)
        whereParts.push(
          "EXISTS (SELECT 1 FROM add_membership_plan mp4 WHERE mp4.membership_id = m.membership_id AND mp4.exp_date = ?) AND NOT EXISTS (SELECT 1 FROM add_membership_plan mp4b WHERE mp4b.membership_id = m.membership_id AND mp4b.exp_date > ?)"
        );
        params.push(today, today);
        break;
      case "Expire Tomorrow":
        // Member has a plan expiring tomorrow AND has no other currently active plan (exp_date > tomorrow)
        whereParts.push(
          "EXISTS (SELECT 1 FROM add_membership_plan mp_t WHERE mp_t.membership_id = m.membership_id AND mp_t.exp_date = ?) AND NOT EXISTS (SELECT 1 FROM add_membership_plan mp_tb WHERE mp_tb.membership_id = m.membership_id AND mp_tb.exp_date > ?)"
        );
        params.push(tomorrow, tomorrow);
        break;
      case "Expire in 2 days":
        // Member has a plan expiring within next 2 days AND has no other active plan beyond that window
        whereParts.push(
          "EXISTS (SELECT 1 FROM add_membership_plan mp2d WHERE mp2d.membership_id = m.membership_id AND mp2d.exp_date <= ? AND mp2d.exp_date > ?) AND NOT EXISTS (SELECT 1 FROM add_membership_plan mp2db WHERE mp2db.membership_id = m.membership_id AND mp2db.exp_date > ?)"
        );
        params.push(twoDays, today, twoDays);
        break;
      case "Active Members":
        // Members with at least one membership plan that has not yet expired
        whereParts.push(
          "EXISTS (SELECT 1 FROM add_membership_plan mp_active WHERE mp_active.membership_id = m.membership_id AND mp_active.exp_date >= ?)"
        );
        params.push(today);
        break;
      case "Expired Plans":
        // Members with at least one expired plan AND no currently active plan
        whereParts.push(
          "EXISTS (SELECT 1 FROM add_membership_plan mp5 WHERE mp5.membership_id = m.membership_id AND mp5.exp_date < ?) AND NOT EXISTS (SELECT 1 FROM add_membership_plan mp5b WHERE mp5b.membership_id = m.membership_id AND mp5b.exp_date >= ?)"
        );
        params.push(today, today);
        break;
      case "Expired Members":
        // Members that have at least one membership plan but none of their plans are currently active (exp_date >= today)
        whereParts.push(
          "EXISTS (SELECT 1 FROM add_membership_plan mp_em WHERE mp_em.membership_id = m.membership_id) AND NOT EXISTS (SELECT 1 FROM add_membership_plan mp_em2 WHERE mp_em2.membership_id = m.membership_id AND mp_em2.exp_date >= ?)"
        );
        params.push(today);
        break;

      case "Inactive Members":
        // Members that are fully inactive: either have no plans at all, or all their plans have expired (no active plan)
        whereParts.push(
          "NOT EXISTS (SELECT 1 FROM add_membership_plan mp_in WHERE mp_in.membership_id = m.membership_id AND mp_in.exp_date >= ?)"
        );
        params.push(today);
        break;
      default:
        break;
    }

    // pagination - use a fixed server-side limit to avoid client-side overrides
    const FIXED_LIMIT = 10;
    const limit = body.fetchAll ? 1000000 : FIXED_LIMIT;
    const offset = Number(body.offset || 0);
    const safeLimit = Math.max(0, Math.floor(limit));
    const safeOffset = Math.max(0, Math.floor(offset));

    const sortOrder = (body.sortOrder || "desc").toLowerCase() === "asc" ? "ASC" : "DESC";

    const countQuery = `
      SELECT COUNT(DISTINCT m.membership_id) AS total
      FROM add_members m
      WHERE ${whereParts.join(" AND ")}
    `;
    const countRows = await query(countQuery, params);
    const totalCount = countRows[0]?.total || 0;

    // add a deterministic tie-breaker to avoid overlapping pages when joining_date is identical
    const membersQuery = `
      SELECT m.membership_id, m.member_name, m.time_stamp
      FROM add_members m
      WHERE ${whereParts.join(" AND ")}
      ORDER BY m.time_stamp ${sortOrder}, m.membership_id ${sortOrder}
      LIMIT ${safeLimit} OFFSET ${safeOffset}
    `;

    const memberRows = await query(membersQuery, params);

    if (!memberRows.length) {
      return NextResponse.json({ members: [] }, { status: 200 });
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

    const blacklistRows = await query(
      `SELECT DISTINCT membership_id FROM blacklist WHERE membership_id IN (${placeholders})`,
      memberIds
    );

    const latestBalanceRows = await query(
      `
        SELECT membership_id, membership_plan_id, balance FROM (
          SELECT 
            b.membership_id,
            b.membership_plan_id,
            b.balance,
            ROW_NUMBER() OVER (PARTITION BY b.membership_plan_id ORDER BY b.time_stamp DESC) AS rn
          FROM balance b
          WHERE b.membership_id IN (${placeholders})
        ) sub
        WHERE sub.rn = 1
      `,
      memberIds
    );

    const blacklistedSet = new Set(blacklistRows.map((row) => row.membership_id));

    const balanceMap = new Map();
    latestBalanceRows.forEach((row) => {
      const current = balanceMap.get(row.membership_id) || 0;
      balanceMap.set(row.membership_id, current + Number(row.balance || 0));
    });

    const grouped = memberRows.map((member) => {
      const allPlans = planRows
        .filter((plan) => plan.membership_id === member.membership_id)
        .map((plan) => ({
          membershipPlanId: plan.membership_plan_id,
          name: plan.plan_name,
          expDate: toDateOnly(plan.exp_date),
          daysToExpire: daysUntil(plan.exp_date, today),
          startDate: toDateOnly(plan.date),
          totalAmount: plan.total_amount,
          discount: plan.discount,
          amountPaid: plan.amount_paid,
        }));

      // Group by plan name; when multiple plans share the same name,
      // keep only the active ones (expDate >= today). If all are expired, keep as-is.
      const plansByName = new Map();
      allPlans.forEach((plan) => {
        if (!plansByName.has(plan.name)) plansByName.set(plan.name, []);
        plansByName.get(plan.name).push(plan);
      });

      const plans = [];
      plansByName.forEach((namePlans) => {
        if (namePlans.length > 1) {
          const activePlans = namePlans.filter((p) => p.expDate && p.expDate >= today);
          plans.push(...(activePlans.length > 0 ? activePlans : namePlans));
        } else {
          plans.push(...namePlans);
        }
      });

      const primaryPlan = plans.find((p) => p.expDate && p.expDate >= today) || plans[0] || null;

      return {
        memberId: member.membership_id,
        name: member.member_name,
        joiningDate: toDateOnly(member.joining_date),
        plans,
        primaryPlan,
        isBlacklisted: blacklistedSet.has(member.membership_id),
        totalBalance: balanceMap.get(member.membership_id) || 0,
      };
    });

    const enriched = grouped.map((member) => {
      const todayDate = today;

      // Plan expiring exactly today
      const hasExpiringToday = member.plans.some(
        (plan) => plan.expDate && plan.expDate === todayDate
      );

      // Plan still active strictly beyond today (exp_date > today)
      const hasActiveBeyondToday = member.plans.some(
        (plan) => plan.expDate && plan.expDate > todayDate
      );

      // "Expire Today" is meaningful only when there is NO other plan active past today
      // If the member has another plan running beyond today, they remain Active
      const hasExpiringTodayOnly = hasExpiringToday && !hasActiveBeyondToday;

      const hasExpired = member.plans.some(
        (plan) => plan.expDate && plan.expDate < todayDate
      );

      // If member has any plan that is not yet expired (exp_date >= today), consider Active
      const hasAnyNotExpired = member.plans.some(
        (plan) => plan.expDate && plan.expDate >= todayDate
      );

      let status = "Active";
      if (member.isBlacklisted) {
        status = "Blacklisted";
      } else if (hasExpiringTodayOnly) {
        // Only show "Expire Today" badge when no other plan keeps them active
        status = "Expire Today";
      } else if (hasAnyNotExpired) {
        status = "Active";
      } else if (hasExpired) {
        status = "Expired";
      } else if (member.totalBalance > 0) {
        status = "Pending Balance";
      } else if (member.plans.length === 0) {
        status = "Inactive";
      }

      return {
        ...member,
        status,
        hasExpiringToday,
        hasExpiringTodayOnly,
        hasActiveBeyondToday,
        hasExpired,
        hasAnyNotExpired,
      };
    });

    // Attach avatar data URLs when a profile image exists on disk.
    const withAvatars = await Promise.all(
      enriched.map(async (member) => {
        try {
          const filePath = path.join(process.cwd(), "uploads", "profiles", `${member.memberId}.webp`);
          const exists = await fs.promises
            .access(filePath, fs.constants.F_OK)
            .then(() => true)
            .catch(() => false);

          if (!exists) return { ...member };

          const buffer = await fs.promises.readFile(filePath);
          const base64 = buffer.toString("base64");
          return { ...member, avatar: `data:image/webp;base64,${base64}` };
        } catch (e) {
          return { ...member };
        }
      })
    );

    // When the client requested the "Expired" filter, ensure we only return
    // members that are actually expired. If a member ended up with
    // `hasExpired: false`, exclude them from the response.
    let finalMembers = withAvatars;
    if (filter === "Expired") {
      finalMembers = withAvatars.filter((m) => Boolean(m.hasExpired));
    }

    const response = { members: finalMembers, totalCount };

    // Create a sanitized copy for logging that excludes large `avatar` data
    // const sanitized = {
    //   members: finalMembers.map(({ avatar, ...rest }) => rest),
    // };
    // console.log("member_list response (no avatar):", sanitized);

    // console.log("member_list plans:", sanitized.members.map((member) => member.plans));

    // console.log("member_list primaryPlan:", sanitized.members.map((member) => member.primaryPlan));

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error("member_list error", error);
    return NextResponse.json(
      { error: "Unable to fetch members right now." },
      { status: 500 }
    );
  }
}
