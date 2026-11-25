import { NextResponse } from "next/server";
import { sendWhatsAppTemplate } from "@/lib/whatsapp";

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON body" },
      { status: 400 }
    );
  }

  const phone = String(body?.phone || "").replace(/\D/g, "");

  if (!phone || phone.length < 10) {
    return NextResponse.json(
      {
        success: false,
        error:
          "Invalid phone number. Provide digits only with country code and no + sign (e.g. 919876543210).",
      },
      { status: 400 }
    );
  }

  if (!process.env.META_ACCESS_TOKEN) {
    return NextResponse.json(
      { success: false, error: "META_ACCESS_TOKEN is not set in .env" },
      { status: 500 }
    );
  }

  if (!process.env.META_PHONE_NUMBER_ID) {
    return NextResponse.json(
      { success: false, error: "META_PHONE_NUMBER_ID is not set in .env" },
      { status: 500 }
    );
  }

  const result = await sendWhatsAppTemplate({
    to: phone,
    templateName: "hello_world",
    languageCode: "en_US",
  });

  if (result.success) {
    return NextResponse.json({ success: true, messageId: result.messageId });
  }

  // Surface Meta error codes clearly
  const metaCode = result.details?.error?.code;
  let userMessage = result.error;
  if (metaCode === 190) userMessage = "Access token is invalid or expired (Meta error 190). Refresh META_ACCESS_TOKEN in .env.";
  else if (metaCode === 100) userMessage = "Template not found or phone number ID is wrong (Meta error 100). Check META_PHONE_NUMBER_ID and ensure the 'hello_world' template is approved.";
  else if (metaCode === 131030) userMessage = "Recipient phone number is not a valid WhatsApp number.";
  else if (metaCode === 131047) userMessage = "Message failed — the number may not have WhatsApp or is outside a 24-hour window. For templates this shouldn't apply; check template status.";

  return NextResponse.json(
    { success: false, error: userMessage, details: result.details },
    { status: 422 }
  );
}
