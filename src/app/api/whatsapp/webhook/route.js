// ─── Meta WhatsApp Cloud API Webhook ─────────────────────────────────────────
//
// GET  — one-time verification handshake from Meta when you save the webhook URL
//         in Developer Console. Returns hub.challenge if the verify token matches.
//
// POST — receives delivery receipts and incoming messages after verification.
//         For this app we only log delivery status updates; extend as needed.

import { NextResponse } from "next/server";

// ── Verification handshake (Meta calls this once when you configure the webhook)

export function GET(req) {
  const { searchParams } = new URL(req.url);

  const mode      = searchParams.get("hub.mode");
  const token     = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === process.env.META_WEBHOOK_VERIFY_TOKEN) {
    console.log("[webhook] Meta webhook verified");
    return new Response(challenge, { status: 200 });
  }

  console.warn("[webhook] Verification failed — token mismatch or wrong mode");
  return new Response("Forbidden", { status: 403 });
}

// ── Event receiver (delivery receipts, status updates, incoming messages)

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Meta sends a wrapper object with an "entry" array
  const entries = body?.entry ?? [];

  for (const entry of entries) {
    for (const change of entry.changes ?? []) {
      const value = change.value;

      // Delivery / read status updates
      for (const status of value?.statuses ?? []) {
        console.log(`[webhook] message=${status.id} status=${status.status} to=${status.recipient_id}`);
        // status.status is one of: sent | delivered | read | failed
        // Extend here: update whatsapp_logs.status in DB if you need live delivery tracking
      }

      // Incoming messages (replies from members)
      for (const msg of value?.messages ?? []) {
        console.log(`[webhook] incoming from=${msg.from} type=${msg.type}`);
        // Extend here: auto-reply, log, or trigger a workflow
      }
    }
  }

  // Meta expects a 200 quickly — always acknowledge
  return NextResponse.json({ received: true }, { status: 200 });
}
