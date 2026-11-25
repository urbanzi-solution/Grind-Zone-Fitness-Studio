import axios from "axios";

/**
 * Provider-specific required env vars.
 * Used by the settings API to tell the UI what to set in .env.
 */
export const PROVIDER_REQUIRED_ENV = {
  meta:   ["META_ACCESS_TOKEN", "META_PHONE_NUMBER_ID", "META_WABA_ID"],
  msg91:  ["MSG91_API_KEY"],
  twilio: ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN"],
  wati:   ["WATI_API_KEY"],
  custom: ["CUSTOM_API_KEY"],
};

/**
 * Returns { varName: boolean } for each required env var of the given provider.
 * Only called server-side — never exposes values to client.
 */
export function getProviderEnvStatus(provider) {
  const required = PROVIDER_REQUIRED_ENV[provider] || [];
  return Object.fromEntries(required.map((k) => [k, Boolean(process.env[k])]));
}

/**
 * Returns true if all required env vars for the provider are set.
 */
export function isProviderReady(provider) {
  return Object.values(getProviderEnvStatus(provider)).every(Boolean);
}

// ─── Provider implementations ─────────────────────────────────────────────────

async function sendViaMeta({ providerConfig, toNumber, message }) {
  const accessToken   = process.env.META_ACCESS_TOKEN;
  const phoneNumberId = providerConfig?.phoneNumberId || process.env.META_PHONE_NUMBER_ID;
  const apiVersion    = providerConfig?.apiVersion    || process.env.META_API_VERSION || "v19.0";

  if (!accessToken)   throw new Error("META_ACCESS_TOKEN is not set in .env");
  if (!phoneNumberId) throw new Error("Meta Phone Number ID is not configured");

  const url = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;

  const res = await axios.post(
    url,
    {
      messaging_product: "whatsapp",
      to: toNumber,
      type: "text",
      text: { body: message },
    },
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      timeout: 15000,
    }
  );

  return res;
}

async function sendViaMsg91({ providerConfig, toNumber, message }) {
  const apiKey     = process.env.MSG91_API_KEY;
  const fromNumber = providerConfig?.fromNumber || "";

  if (!apiKey) throw new Error("MSG91_API_KEY is not set in .env");

  const res = await axios.post(
    "https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/",
    {
      integrated_number: fromNumber,
      content_type: "text",
      payload: {
        messaging_product: "whatsapp",
        type: "text",
        to: toNumber,
        text: { body: message },
      },
    },
    {
      headers: { authkey: apiKey, "Content-Type": "application/json" },
      timeout: 15000,
    }
  );

  return res;
}

async function sendViaTwilio({ providerConfig, toNumber, message }) {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken  = process.env.TWILIO_AUTH_TOKEN;
  const fromNumber = providerConfig?.fromNumber || "";

  if (!accountSid) throw new Error("TWILIO_ACCOUNT_SID is not set in .env");
  if (!authToken)  throw new Error("TWILIO_AUTH_TOKEN is not set in .env");

  const res = await axios.post(
    `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
    new URLSearchParams({
      From: `whatsapp:+${fromNumber}`,
      To:   `whatsapp:+${toNumber}`,
      Body: message,
    }),
    {
      auth: { username: accountSid, password: authToken },
      timeout: 15000,
    }
  );

  return res;
}

async function sendViaWati({ providerConfig, toNumber, message }) {
  const apiKey  = process.env.WATI_API_KEY;
  const baseUrl = (providerConfig?.baseUrl || "").replace(/\/$/, "");

  if (!apiKey)  throw new Error("WATI_API_KEY is not set in .env");
  if (!baseUrl) throw new Error("WATI base URL is not configured");

  const res = await axios.post(
    `${baseUrl}/api/v1/sendSessionMessage/${toNumber}`,
    { messageText: message },
    {
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      timeout: 15000,
    }
  );

  return res;
}

async function sendViaCustom({ providerConfig, toNumber, message }) {
  const apiKey  = process.env.CUSTOM_API_KEY;
  const baseUrl = (providerConfig?.baseUrl || "").replace(/\/$/, "");

  if (!apiKey)  throw new Error("CUSTOM_API_KEY is not set in .env");
  if (!baseUrl) throw new Error("Custom provider base URL is not configured");

  const res = await axios.post(
    baseUrl,
    { to: toNumber, message },
    {
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      timeout: 15000,
    }
  );

  return res;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Sends a WhatsApp message through the configured provider.
 *
 * @param {object} params
 * @param {"meta"|"msg91"|"twilio"|"wati"|"custom"} params.provider
 * @param {object}  params.providerConfig  Non-sensitive config from DB
 * @param {string}  params.toNumber        Digits only (no +)
 * @param {string}  params.message         Rendered message text
 *
 * @returns {{ success: boolean, response: string }}
 */
export async function sendWhatsAppMessage({ provider, providerConfig = {}, toNumber, message }) {
  const to = String(toNumber || "").replace(/\D/g, "");
  if (!to)      return { success: false, response: "Invalid recipient number" };
  if (!message) return { success: false, response: "Message body is empty" };

  try {
    let res;
    switch (provider) {
      case "meta":   res = await sendViaMeta  ({ providerConfig, toNumber: to, message }); break;
      case "msg91":  res = await sendViaMsg91 ({ providerConfig, toNumber: to, message }); break;
      case "twilio": res = await sendViaTwilio({ providerConfig, toNumber: to, message }); break;
      case "wati":   res = await sendViaWati  ({ providerConfig, toNumber: to, message }); break;
      default:       res = await sendViaCustom({ providerConfig, toNumber: to, message }); break;
    }

    return { success: true, response: JSON.stringify(res.data || {}).slice(0, 500) };
  } catch (err) {
    const errMsg = err?.response?.data
      ? JSON.stringify(err.response.data).slice(0, 300)
      : (err.message || "Unknown error");
    return { success: false, response: errMsg };
  }
}

/**
 * Sends a WhatsApp template message through the Meta Cloud API.
 *
 * @param {object} params
 * @param {string}   params.to              Recipient — digits only (no +), with country code
 * @param {string}   [params.templateName]  Meta-approved template name (default: "hello_world")
 * @param {string}   [params.languageCode]  BCP-47 language code (default: "en_US")
 * @param {string[]} [params.parameters]    Ordered body parameter values ({{1}}, {{2}}, …)
 * @param {string}   [params.headerImageUrl] Public image URL for header component (optional)
 *
 * @returns {{ success: boolean, messageId?: string, error?: string, details?: object }}
 */
export async function sendWhatsAppTemplate({
  to,
  templateName = "hello_world",
  languageCode = "en_US",
  parameters = [],
  headerImageUrl = null,
} = {}) {
  const toNum = String(to || "").replace(/\D/g, "");
  if (!toNum || toNum.length < 10) {
    return { success: false, error: "Invalid recipient number — provide digits with country code, no +" };
  }

  const accessToken   = process.env.META_ACCESS_TOKEN;
  const phoneNumberId = process.env.META_PHONE_NUMBER_ID;
  const apiVersion    = process.env.META_API_VERSION || "v19.0";

  if (!accessToken)   return { success: false, error: "META_ACCESS_TOKEN is not set in .env" };
  if (!phoneNumberId) return { success: false, error: "META_PHONE_NUMBER_ID is not set in .env" };

  const components = [];

  if (headerImageUrl) {
    components.push({
      type: "header",
      parameters: [{ type: "image", image: { link: headerImageUrl } }],
    });
  }

  if (parameters.length > 0) {
    components.push({
      type: "body",
      parameters: parameters.map((p) => ({ type: "text", text: String(p) })),
    });
  }

  const payload = {
    messaging_product: "whatsapp",
    to: toNum,
    type: "template",
    template: {
      name: templateName,
      language: { code: languageCode },
      ...(components.length > 0 && { components }),
    },
  };

  try {
    const res = await axios.post(
      `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`,
      payload,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        timeout: 15000,
      }
    );

    const messageId = res.data?.messages?.[0]?.id || null;
    return { success: true, messageId, response: res.data };
  } catch (err) {
    const details = err?.response?.data || null;
    const error = details
      ? (details.error?.message || JSON.stringify(details).slice(0, 400))
      : (err.message || "Unknown error");
    return { success: false, error, details };
  }
}

/**
 * Resolves template variables in a message body.
 */
export function renderTemplate(templateBody, vars = {}) {
  return (templateBody || "")
    .replace(/\{\{name\}\}/g,        vars.name        || "")
    .replace(/\{\{expiry_date\}\}/g, vars.expiry_date || "")
    .replace(/\{\{days_left\}\}/g,   vars.days_left   != null ? String(vars.days_left) : "")
    .replace(/\{\{phone\}\}/g,       vars.phone       || "");
}
