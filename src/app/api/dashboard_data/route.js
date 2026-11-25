import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyAccessToken } from "@/lib/jwt";
import fs from "fs";
import path from "path";

export async function GET(request) {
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

		const members = await getRecentMembers();
		const trainers = await getRecentTrainers();
		const plans = await getRecentPlans();

		return NextResponse.json({ members, trainers, plans }, { status: 200 });
	} catch (error) {
		console.error("dashboard_data GET error", error);
		return NextResponse.json({ error: "Unable to load dashboard data." }, { status: 500 });
	}
}

async function getRecentMembers() {
	const memberRows = await query(
		"SELECT membership_id AS membershipId, member_name AS name, joining_date AS joiningDate, gender FROM add_members ORDER BY time_stamp DESC LIMIT 5"
	);

	if (!memberRows.length) return [];

	const membershipIds = memberRows.map((m) => m.membershipId);
	const placeholders = membershipIds.map(() => "?").join(",");

	const planRows = await query(
		`SELECT membership_id AS membershipId, membership_plan_id AS membershipPlanId, plan_name AS planName, duration, duration_category AS durationCategory, total_amount AS totalAmount, amount_paid AS amountPaid, exp_date AS expDate
		 FROM (
			 SELECT *, ROW_NUMBER() OVER (PARTITION BY membership_id ORDER BY time_stamp DESC, membership_plan_id DESC) AS rn
			 FROM add_membership_plan
			 WHERE membership_id IN (${placeholders})
		 ) t
		 WHERE rn = 1`,
		membershipIds
	);

	const balanceRows = await query(
		`SELECT membership_id AS membershipId, SUM(balance) AS totalBalance
		 FROM (
			 SELECT membership_id, membership_plan_id, balance,
							ROW_NUMBER() OVER (PARTITION BY membership_plan_id ORDER BY time_stamp DESC) AS rn
			 FROM balance
			 WHERE membership_id IN (${placeholders})
		 ) b
		 WHERE rn = 1
		 GROUP BY membership_id`,
		membershipIds
	);

	const blacklistRows = await query(
		`SELECT DISTINCT membership_id AS membershipId
		 FROM blacklist
		 WHERE membership_id IN (${placeholders})`,
		membershipIds
	);

	const planByMember = new Map(planRows.map((row) => [row.membershipId, row]));
	const balanceByMember = new Map(
		balanceRows.map((row) => [row.membershipId, Number(row.totalBalance) || 0])
	);

	const blacklistSet = new Set(blacklistRows.map((row) => row.membershipId));

	const base = memberRows.map((member) => ({
		...member,
		latestPlan: planByMember.get(member.membershipId) || null,
		totalBalance: balanceByMember.get(member.membershipId) ?? 0,
		isBlacklisted: blacklistSet.has(member.membershipId),
	}));

	// attach avatar data URLs when present in /uploads/profiles/[membership_id].webp
	const withAvatars = await Promise.all(
		base.map(async (member) => {
			try {
				const filePath = path.join(process.cwd(), "uploads", "profiles", `${member.membershipId}.webp`);
				const exists = await fs.promises
					.access(filePath, fs.constants.F_OK)
					.then(() => true)
					.catch(() => false);

				if (!exists) return { ...member };

				const buffer = await fs.promises.readFile(filePath);
				return { ...member, avatar: `data:image/webp;base64,${buffer.toString("base64")}` };
			} catch (e) {
				return { ...member };
			}
		})
	);

	return withAvatars;
}

async function getRecentTrainers() {
	const rows = await query(
		`SELECT 
			t.trainer_id AS trainerId,
			t.trainer_name AS trainerName,
			t.joining_date AS joiningDate,
			t.gender,
			COALESCE(active_counts.active_clients, 0) AS activeClients
		FROM trainers t
		LEFT JOIN (
			SELECT trainer_id, COUNT(DISTINCT membership_id) AS active_clients
			FROM add_membership_plan
			WHERE exp_date >= CURRENT_DATE
			GROUP BY trainer_id
		) AS active_counts ON active_counts.trainer_id = t.trainer_id
		ORDER BY t.joining_date DESC
		LIMIT 5`
	);

	// attach avatar data URLs when present in /uploads/trainers/[trainerId].webp
	const withAvatars = await Promise.all(
		rows.map(async (trainer) => {
			try {
				const filePath = path.join(process.cwd(), "uploads", "trainers", `${trainer.trainerId}.webp`);
				const exists = await fs.promises
					.access(filePath, fs.constants.F_OK)
					.then(() => true)
					.catch(() => false);

				if (!exists) return { ...trainer };

				const buffer = await fs.promises.readFile(filePath);
				return { ...trainer, avatar: `data:image/webp;base64,${buffer.toString("base64")}` };
			} catch (e) {
				return { ...trainer };
			}
		})
	);

	return withAvatars;
}

async function getRecentPlans() {
	const rows = await query(
		"SELECT time_stamp AS timeStamp, plan_name AS planName, duration, duration_category AS durationCategory, amount, description, status FROM add_plan ORDER BY time_stamp DESC LIMIT 5"
	);

	return rows;
}

function getToken(request) {
	const cookieToken = request.cookies.get("access_token")?.value;
	if (cookieToken) return cookieToken;

	const authHeader = request.headers.get("authorization") || "";
	if (authHeader.toLowerCase().startsWith("bearer ")) {
		return authHeader.slice(7).trim();
	}

	return null;
}
