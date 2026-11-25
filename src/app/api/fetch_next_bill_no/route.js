import { NextResponse } from "next/server";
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

export async function POST(request) {
	try {
		const token = getToken(request);
		if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

		try {
			verifyAccessToken(token);
		} catch (e) {
			return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
		}

		const body = await request.json().catch(() => ({}));
		const year = body && body.year ? String(body.year).slice(0, 4) : String(new Date().getFullYear());

		// Find the maximum numeric suffix for bills in the current year
		const likePattern = `Bill-${year}-%`;
		const rows = await query(
			`
			SELECT 
				MAX(CAST(SUBSTRING_INDEX(bill_no, '-', -1) AS UNSIGNED)) AS max_index,
				(SELECT bill_no FROM add_membership_plan WHERE bill_no LIKE ? ORDER BY CAST(SUBSTRING_INDEX(bill_no, '-', -1) AS UNSIGNED) DESC LIMIT 1) AS last_bill_no
			FROM add_membership_plan
			WHERE bill_no LIKE ?
			`,
			[likePattern, likePattern]
		);

		const maxIndex = rows && rows[0] && rows[0].max_index ? Number(rows[0].max_index) : 0;
		const lastBillNo = rows && rows[0] ? rows[0].last_bill_no || null : null;
		const nextIndex = Number(maxIndex || 0) + 1;
		const nextBillNo = `Bill-${year}-${nextIndex}`;

		return NextResponse.json({ lastBillNo, nextBillNo }, { status: 200 });
	} catch (error) {
		console.error("fetch_next_bill_no error", error);
		return NextResponse.json({ error: "Unable to compute next bill number." }, { status: 500 });
	}
}