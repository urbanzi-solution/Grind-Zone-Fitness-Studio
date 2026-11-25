"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  FiSave, FiPlus, FiX, FiEdit3, FiSend,
  FiMessageSquare, FiDatabase, FiToggleLeft, FiToggleRight,
  FiAlertCircle, FiCheckCircle, FiKey, FiPhone, FiZap,
  FiClock, FiCopy, FiSettings, FiFileText, FiActivity,
  FiRefreshCw, FiInfo, FiCloud,
} from "react-icons/fi";
import WhatsAppTestSend from "@/components/WhatsAppTestSend";
import Response from "@/components/Response";

// ─── Constants ───────────────────────────────────────────────────────────────

const PRESETS = [
  {
    id:            "expiry",
    name:          "Membership Expiry",
    suggestedName: "membership_expiry",
    category:      "UTILITY",
    body:          "Hi {{1}}, this is a reminder from {{4}} that your *{{3}}* membership is expiring on *{{2}}*. To avoid any interruption in your fitness journey, please visit us or contact our team to renew your plan at the earliest. We look forward to welcoming you back! 💪",
    emoji:         "🗓️",
    badge:         "Utility",
    badgeCls:      "bg-blue-500/15 text-blue-300 border-blue-500/25",
  },
  {
    id:            "payment",
    name:          "Payment Reminder",
    suggestedName: "payment_reminder",
    category:      "UTILITY",
    body:          "Hi {{1}}, this is a gentle reminder from {{4}} that your payment of *₹{{5}}* for your *{{3}}* plan is currently pending. Kindly clear the dues before *{{2}}* to avoid any service interruption. If you have already paid, please ignore this message. Thank you! 🙏",
    emoji:         "💳",
    badge:         "Utility",
    badgeCls:      "bg-blue-500/15 text-blue-300 border-blue-500/25",
  },
  {
    id:            "offer",
    name:          "Offer Message",
    suggestedName: "special_offer",
    category:      "MARKETING",
    body:          "Hi {{1}}, exciting news from {{4}}! 🎉 We have an exclusive limited-time offer on our *{{3}}* membership — specially curated just for you. Don't miss this amazing deal! Visit us today or call us at {{6}} to know more and grab this offer before it expires. We can't wait to see you! 🏋️",
    emoji:         "🎁",
    badge:         "Marketing",
    badgeCls:      "bg-amber-500/15 text-amber-300 border-amber-500/25",
  },
];

// ─── Placeholder variable definitions ────────────────────────────────────────

const PLACEHOLDER_VARS = [
  { token: "{{1}}", label: "Member Name",   example: "John",          emoji: "👤", hint: "Member's first name" },
  { token: "{{2}}", label: "Date",           example: "10 May 2025",  emoji: "📅", hint: "Expiry or due date" },
  { token: "{{3}}", label: "Plan Name",      example: "Gold Plan",    emoji: "🏅", hint: "Current gym plan" },
  { token: "{{4}}", label: "Gym Name",       example: "FitZone Gym",  emoji: "🏢", hint: "Your gym name" },
  { token: "{{5}}", label: "Amount",         example: "2,500",        emoji: "💰", hint: "Payment amount (₹)" },
  { token: "{{6}}", label: "Contact Number", example: "9876543210",   emoji: "📞", hint: "Gym contact number" },
];

const META_ENV_VARS = [
  { name: "META_ACCESS_TOKEN",    hint: "API access token from Meta Developer Console" },
  { name: "META_PHONE_NUMBER_ID", hint: "Your WhatsApp sender phone number ID" },
  { name: "META_WABA_ID",         hint: "WhatsApp Business Account ID — required for templates" },
];

const TABS = [
  { id: "settings",  label: "Settings",  Icon: FiSettings  },
  { id: "templates", label: "Templates", Icon: FiFileText  },
  { id: "logs",      label: "Logs",      Icon: FiActivity  },
  { id: "test",      label: "Test Send", Icon: FiSend      },
];

const BLANK_FORM = { name: "", category: "UTILITY", language: "en", body: "" };

// Renders preview with placeholder values replaced and bolded
function PreviewBody({ body }) {
  const VAR_MAP = {
    "{{1}}": "John",
    "{{2}}": "10 May 2025",
    "{{3}}": "Gold Plan",
    "{{4}}": "FitZone Gym",
    "{{5}}": "2,500",
    "{{6}}": "9876543210",
  };
  // Split on {{N}} tokens and WhatsApp *bold* markers
  const text = body || "";
  // First handle WhatsApp *bold* syntax + placeholder tokens
  const parts = [];
  const regex = /(\*[^*]+\*|\{\{\d+\}\})/g;
  let last = 0;
  let m;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > last) parts.push({ type: "text", content: text.slice(last, m.index) });
    const chunk = m[0];
    if (chunk.startsWith("*") && chunk.endsWith("*")) {
      // WhatsApp bold — strip stars, check if inner is a placeholder
      const inner = chunk.slice(1, -1);
      const resolved = VAR_MAP[inner] ?? inner;
      parts.push({ type: "bold", content: resolved });
    } else {
      // Plain placeholder token
      const resolved = VAR_MAP[chunk];
      parts.push(resolved
        ? { type: "bold", content: resolved }
        : { type: "text", content: chunk }
      );
    }
    last = m.index + chunk.length;
  }
  if (last < text.length) parts.push({ type: "text", content: text.slice(last) });

  return (
    <>
      {parts.map((p, i) =>
        p.type === "bold"
          ? <strong key={i} className="text-white font-bold">{p.content}</strong>
          : <span key={i}>{p.content}</span>
      )}
    </>
  );
}

// ─── Small helpers ───────────────────────────────────────────────────────────

function Toggle({ checked, onChange, size = "md" }) {
  const w = size === "sm" ? 40 : 46;
  return checked
    ? <FiToggleRight size={w} className="text-[var(--primary,#7c3aed)] cursor-pointer transition" onClick={onChange} />
    : <FiToggleLeft  size={w} className="text-white/25 cursor-pointer transition" onClick={onChange} />;
}

function SectionCard({ icon: Icon, iconColor = "text-white/60", title, subtitle, children }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-white/10">
        {Icon && <Icon size={16} className={iconColor} />}
        <div>
          <p className="text-sm font-semibold text-white">{title}</p>
          {subtitle && <p className="text-xs text-white/45 mt-0.5">{subtitle}</p>}
        </div>
      </div>
      <div className="px-5 py-4 space-y-4">{children}</div>
    </div>
  );
}

function Field({ label, hint, required, children }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-white/60 mb-1.5">
        {label}{required && <span className="text-red-400 ml-0.5">*</span>}
        {hint && <span className="font-normal text-white/35 ml-1.5">— {hint}</span>}
      </label>
      {children}
    </div>
  );
}

const inputCls = "w-full rounded-xl border border-white/10 bg-[#4c405fce] px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-[var(--primary,#7c3aed)]/40 transition";

// Inline mini-component: custom placeholder with auto-numbered token
function CustomPlaceholderBtn({ onInsert }) {
  const [open,  setOpen]  = useState(false);
  const [label, setLabel] = useState("");
  const inputRef = useRef(null);

  const handleOpen = () => {
    setOpen(true);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const handleInsert = () => {
    const trimmed = label.trim();
    if (!trimmed) return;
    // Pick next token number beyond the standard 6
    const nextN = PLACEHOLDER_VARS.length + 1; // {{7}}, {{8}}, …
    const token = `{{${nextN}}}`;
    onInsert(token);
    setLabel("");
    setOpen(false);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={handleOpen}
        className="flex items-center gap-1 rounded-lg border border-dashed border-white/20 px-2.5 py-1.5 text-[11px] font-semibold text-white/40 hover:border-white/40 hover:text-white/70 transition"
        title="Add a custom placeholder"
      >
        <FiPlus size={11} /> Custom
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <input
        ref={inputRef}
        type="text"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") handleInsert(); if (e.key === "Escape") setOpen(false); }}
        placeholder="e.g. Trainer Name"
        className="rounded-lg border border-[var(--primary,#7c3aed)]/40 bg-[var(--primary,#7c3aed)]/10 px-2.5 py-1.5 text-[11px] text-white placeholder:text-white/30 outline-none w-36 focus:ring-1 focus:ring-[var(--primary,#7c3aed)]/50"
      />
      <button
        type="button"
        onClick={handleInsert}
        disabled={!label.trim()}
        className="rounded-lg bg-[var(--primary,#7c3aed)]/20 border border-[var(--primary,#7c3aed)]/40 px-2.5 py-1.5 text-[11px] font-semibold text-white/80 hover:bg-[var(--primary,#7c3aed)]/35 transition disabled:opacity-40"
      >
        Insert
      </button>
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="rounded-lg px-1.5 py-1.5 text-white/30 hover:text-white/70 transition"
      >
        <FiX size={12} />
      </button>
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function WhatsAppSettings({ className = "" }) {
  const [tab, setTab] = useState("settings");

  // Settings
  const [settings, setSettings] = useState({
    isEnabled:         false,
    apiProvider:       "meta",
    providerConfig:    {},
    providerEnvStatus: {},
    adminNumber:       "",
    adminCopyEnabled:  false,
    reminderIntervals: [1, 3, 7],
  });
  const [feedback, setFeedback] = useState({ type: "", message: "", errorDetails: null });
  const [settingsSaving,   setSettingsSaving]   = useState(false);
  const [intervalInput,    setIntervalInput]    = useState("");

  // Template creator
  const [templateForm,   setTemplateForm]   = useState(BLANK_FORM);
  const [creating,       setCreating]       = useState(false);
  const bodyInputRef = useRef(null);

  // Logs
  const [logs,         setLogs]         = useState([]);
  const [queue,        setQueue]        = useState([]);
  const [logsLoading,  setLogsLoading]  = useState(false);

  // DB + Meta sync
  const [dbState,               setDbState]               = useState({ loading: false });
  const [metaTemplates,         setMetaTemplates]         = useState(null);
  const [metaTemplatesLoading,  setMetaTemplatesLoading]  = useState(false);

  // ── Fetchers ──────────────────────────────────────────────────────────────

  const fetchSettings = useCallback(async () => {
    try {
      const res  = await fetch("/api/whatsapp/settings");
      if (!res.ok) return;
      const data = await res.json();
      if (data.settings) setSettings((p) => ({ ...p, ...data.settings }));
    } catch {}
  }, []);

  const fetchLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const res  = await fetch("/api/whatsapp/logs?limit=30");
      if (!res.ok) throw new Error("Failed to load logs");
      const data = await res.json();
      setLogs(data.logs || []);
      setQueue(data.queue || []);
    } catch (e) {
      setFeedback({ type: "error", message: e.message, errorDetails: null });
    } finally {
      setLogsLoading(false);
    }
  }, []);

  useEffect(() => { fetchSettings(); }, [fetchSettings]);
  useEffect(() => { if (tab === "logs") fetchLogs(); }, [tab, fetchLogs]);

  // ── Settings actions ─────────────────────────────────────────────────────

  const saveSettings = async () => {
    setSettingsSaving(true);
    try {
      const { providerEnvStatus: _ignored, ...toSend } = settings;
      const res  = await fetch("/api/whatsapp/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toSend),
      });
      const data = await res.json();
      if (res.ok) { setFeedback({ type: "success", message: "Settings saved.", errorDetails: null }); fetchSettings(); }
      else         setFeedback({ type: "error", message: data.error || "Failed to save.", errorDetails: null });
    } catch { setFeedback({ type: "error", message: "Network error. Please try again.", errorDetails: null }); }
    finally  { setSettingsSaving(false); }
  };

  const addInterval = () => {
    const val = parseInt(intervalInput, 10);
    if (!Number.isFinite(val) || val < 1 || val > 365) return;
    if (settings.reminderIntervals.includes(val)) { setIntervalInput(""); return; }
    setSettings((p) => ({ ...p, reminderIntervals: [...p.reminderIntervals, val].sort((a, b) => a - b) }));
    setIntervalInput("");
  };

  const removeInterval = (v) =>
    setSettings((p) => ({ ...p, reminderIntervals: p.reminderIntervals.filter((x) => x !== v) }));

  const runDbSetup = async () => {
    setDbState({ loading: true });
    try {
      const res  = await fetch("/api/whatsapp/setup-db", { method: "POST" });
      const data = await res.json();
      setDbState({ loading: false });
      setFeedback({
        type:    res.ok ? "success" : "error",
        message: res.ok ? (data.message || "Tables created successfully.") : (data.error || "Failed."),
        errorDetails: null,
      });
    } catch {
      setDbState({ loading: false });
      setFeedback({ type: "error", message: "Network error.", errorDetails: null });
    }
  };

  // ── Template creator actions ─────────────────────────────────────────────

  const applyPreset = (preset) => {
    setTemplateForm({ name: preset.suggestedName, category: preset.category, language: "en", body: preset.body });
  };

  const insertToken = (token) => {
    const el = bodyInputRef.current;
    if (!el) {
      setTemplateForm((p) => ({ ...p, body: (p.body || "") + token }));
      return;
    }
    const start = el.selectionStart ?? el.value.length;
    const end   = el.selectionEnd   ?? el.value.length;
    const next  = el.value.slice(0, start) + token + el.value.slice(end);
    setTemplateForm((p) => ({ ...p, body: next }));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const createTemplate = async () => {
    const { name, category, language, body } = templateForm;
    if (!name.trim()) { setFeedback({ type: "error", message: "Template name is required.", errorDetails: null }); return; }
    if (!body.trim()) { setFeedback({ type: "error", message: "Message body is required.", errorDetails: null }); return; }
    setCreating(true);
    try {
      const res  = await fetch("/api/whatsapp/templates/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), category, language, body: body.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback({
          type:    "success",
          message: `"${data.name}" submitted to Meta for approval. Sync the template list below to track status.`,
          errorDetails: null,
        });
        setTemplateForm(BLANK_FORM);
      } else {
        setFeedback({ type: "error", message: data.error || "Failed to create template.", errorDetails: null });
      }
    } catch { setFeedback({ type: "error", message: "Network error.", errorDetails: null }); }
    finally  { setCreating(false); }
  };

  // ── Meta sync ────────────────────────────────────────────────────────────

  const syncMetaTemplates = async () => {
    setMetaTemplatesLoading(true);
    try {
      const res  = await fetch("/api/whatsapp/meta-templates");
      const data = await res.json();
      if (res.ok) {
        const fetched = data.templates || [];
        setMetaTemplates(fetched);

        // Persist synced templates to local DB (name, status, category)
        if (fetched.length > 0) {
          try {
            await fetch("/api/whatsapp/templates/sync", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ templates: fetched.map(t => ({ name: t.name, status: t.status, category: t.category, language: t.language })) }),
            });
          } catch { /* sync-to-DB is best-effort; don't block UI */ }
        }

        setFeedback({
          type: "success",
          message: `Synced ${data.total ?? 0} template${data.total !== 1 ? "s" : ""} from Meta.`,
          errorDetails: null,
        });
      } else {
        setFeedback({ type: "error", message: data.error || "Sync failed.", errorDetails: null });
      }
    } catch {
      setFeedback({ type: "error", message: "Network error. Check your connection.", errorDetails: null });
    } finally {
      setMetaTemplatesLoading(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────

  return (
    <section className={`${className}`}>

      {/* ── Page header ────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between mb-6 px-1 gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-green-500/15 border border-green-500/25 flex items-center justify-center shrink-0">
            <FiMessageSquare size={18} className="text-green-400" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">WhatsApp Reminders</h2>
            <p className="text-xs text-white/45 mt-0.5">Automated + manual membership expiry notifications</p>
          </div>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border ${
          settings.isEnabled
            ? "bg-green-500/15 text-green-300 border-green-400/25"
            : "bg-white/5 text-white/40 border-white/10"
        }`}>
          <span className={`h-1.5 w-1.5 rounded-full ${settings.isEnabled ? "bg-green-400 animate-pulse" : "bg-white/25"}`} />
          {settings.isEnabled ? "System Active" : "System Inactive"}
        </span>
      </div>

      {/* ── Tabs ───────────────────────────────────────────────────────────── */}
      <div className="flex gap-1 mb-6 p-1 rounded-2xl bg-white/5 border border-white/10">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
              tab === id
                ? "bg-[var(--primary,#7c3aed)] text-white shadow-[0_4px_20px_-8px_rgba(124,58,237,0.8)]"
                : "text-white/50 hover:text-white/80 hover:bg-white/5"
            }`}
          >
            <Icon size={14} />
            {label}
          </button>
        ))}
      </div>

      {/* ════════════════════════════════════════════════════════════════════
          SETTINGS TAB
      ════════════════════════════════════════════════════════════════════ */}
      {tab === "settings" && (
        <div className="space-y-4">

          {/* System toggle */}
          <SectionCard icon={FiZap} iconColor="text-amber-400" title="System Status" subtitle="Master switch for all WhatsApp reminders">
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3">
              <div>
                <p className="text-sm font-medium text-white/90">Enable WhatsApp Reminders</p>
                <p className="text-xs text-white/40 mt-0.5">
                  {settings.isEnabled
                    ? "Automated reminders will fire daily. Manual sends enabled."
                    : "All reminders are paused. No messages will be sent."}
                </p>
              </div>
              <Toggle
                checked={settings.isEnabled}
                onChange={() => setSettings((p) => ({ ...p, isEnabled: !p.isEnabled }))}
              />
            </div>
          </SectionCard>

          {/* API credentials */}
          <SectionCard
            icon={FiKey}
            iconColor="text-yellow-400"
            title="API Credentials"
            subtitle="Set in your server .env file — never stored in the database"
          >
            <div className="space-y-2">
              {META_ENV_VARS.map(({ name, hint }) => {
                const isSet = settings.providerEnvStatus?.[name] === true;
                return (
                  <div
                    key={name}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 ${
                      isSet ? "border-green-500/20 bg-green-500/5" : "border-red-500/20 bg-red-500/5"
                    }`}
                  >
                    <div className="min-w-0">
                      <code className="text-[12px] font-mono text-white/70">{name}</code>
                      <p className="text-[10px] text-white/35 mt-0.5">{hint}</p>
                    </div>
                    {isSet ? (
                      <span className="flex items-center gap-1.5 text-[11px] font-semibold text-green-400 shrink-0">
                        <FiCheckCircle size={11} /> Set
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 text-[11px] font-semibold text-red-400 shrink-0">
                        <FiAlertCircle size={11} /> Not set
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </SectionCard>

          {/* Reminder schedule */}
          <SectionCard icon={FiClock} iconColor="text-purple-400" title="Reminder Schedule" subtitle="Automated reminders fire at 9:00 AM IST daily">
            <div>
              <p className="text-xs text-white/60 mb-3">
                Send a reminder <span className="font-semibold text-white/80">N days before</span> a plan expires.
              </p>

              {settings.reminderIntervals.length > 0 ? (
                <div className="flex flex-wrap gap-2 mb-4">
                  {settings.reminderIntervals.map((v) => (
                    <span
                      key={v}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--primary,#7c3aed)]/15 border border-[var(--primary,#7c3aed)]/30 text-white/85 text-[12px] font-semibold"
                    >
                      {v} day{v !== 1 ? "s" : ""}
                      <button
                        type="button"
                        onClick={() => removeInterval(v)}
                        className="text-white/35 hover:text-red-400 transition ml-0.5 rounded"
                        aria-label={`Remove ${v} day interval`}
                      >
                        <FiX size={10} />
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <div className="mb-4 rounded-xl border border-orange-400/20 bg-orange-500/5 px-4 py-2.5 flex items-center gap-2">
                  <FiAlertCircle size={14} className="text-orange-400 shrink-0" />
                  <p className="text-xs text-orange-200">No intervals set — automated reminders won't fire.</p>
                </div>
              )}

              <div className="flex gap-2 items-center">
                <div className="flex items-center gap-2 flex-1 rounded-xl border border-white/10 bg-[#4c405fce] px-3.5 py-2.5 focus-within:ring-2 focus-within:ring-[var(--primary,#7c3aed)]/40 transition">
                  <FiClock size={13} className="text-white/40 shrink-0" />
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={intervalInput}
                    onChange={(e) => setIntervalInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addInterval()}
                    placeholder="Days before expiry"
                    className="bg-transparent outline-none text-sm text-white placeholder:text-white/35 flex-1 min-w-0"
                  />
                </div>
                <button
                  type="button"
                  onClick={addInterval}
                  className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-white/80 hover:bg-white/10 hover:text-white transition shrink-0"
                >
                  <FiPlus size={14} /> Add
                </button>
              </div>
            </div>
          </SectionCard>

          {/* Admin copy */}
          <SectionCard icon={FiCopy} iconColor="text-cyan-400" title="Admin Notifications" subtitle="Receive a copy of every message sent to members">
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3">
              <div>
                <p className="text-sm font-medium text-white/90">Admin Copy</p>
                <p className="text-xs text-white/40 mt-0.5">Send a duplicate to your number each time a member is notified</p>
              </div>
              <Toggle
                checked={settings.adminCopyEnabled}
                onChange={() => setSettings((p) => ({ ...p, adminCopyEnabled: !p.adminCopyEnabled }))}
              />
            </div>

            {settings.adminCopyEnabled && (
              <Field label="Admin WhatsApp Number" hint="digits only, with country code, no +" required>
                <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#4c405fce] px-3.5 py-2.5 focus-within:ring-2 focus-within:ring-[var(--primary,#7c3aed)]/40 transition">
                  <FiPhone size={14} className="text-white/40 shrink-0" />
                  <input
                    type="text"
                    value={settings.adminNumber}
                    onChange={(e) => setSettings((p) => ({ ...p, adminNumber: e.target.value }))}
                    className="bg-transparent outline-none text-sm text-white placeholder:text-white/35 flex-1"
                    placeholder="919876543210"
                  />
                </div>
              </Field>
            )}
          </SectionCard>

          {/* DB setup */}
          <SectionCard icon={FiDatabase} iconColor="text-white/50" title="Database Setup" subtitle="Run once after first deployment">
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3">
              <div>
                <p className="text-sm font-medium text-white/80">Create WhatsApp Tables</p>
                <p className="text-xs text-white/40 mt-0.5">
                  Creates <code className="text-white/60">whatsapp_settings</code>, <code className="text-white/60">whatsapp_queue</code>, <code className="text-white/60">whatsapp_logs</code>
                </p>
              </div>
              <button
                type="button"
                onClick={runDbSetup}
                disabled={dbState.loading}
                className="flex items-center gap-1.5 rounded-xl border border-white/15 px-4 py-2 text-sm text-white/80 hover:bg-white/10 hover:text-white transition disabled:opacity-50 shrink-0"
              >
                {dbState.loading
                  ? <><FiRefreshCw size={13} className="animate-spin" /> Setting up…</>
                  : <><FiDatabase size={13} /> Setup DB</>}
              </button>
            </div>
          </SectionCard>

          {/* Save footer */}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={fetchSettings}
              className="rounded-xl border border-white/20 px-5 py-2.5 text-sm text-white/70 hover:bg-white/10 transition"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={saveSettings}
              disabled={settingsSaving}
              className="flex items-center gap-2 rounded-xl bg-[var(--primary,#7c3aed)] text-white px-6 py-2.5 text-sm font-semibold hover:brightness-95 transition disabled:opacity-60"
            >
              <FiSave size={14} />
              {settingsSaving ? "Saving…" : "Save Settings"}
            </button>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════
          TEMPLATES TAB
      ════════════════════════════════════════════════════════════════════ */}
      {tab === "templates" && (
        <div className="space-y-4">

          {/* Create Template */}
          <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
            <div className="flex items-center gap-3 px-5 py-4 border-b border-white/10">
              <FiEdit3 size={15} className="text-[var(--primary,#7c3aed)]" />
              <div>
                <p className="text-sm font-semibold text-white">Create Template</p>
                <p className="text-xs text-white/40 mt-0.5">Submit a new message template to Meta for approval</p>
              </div>
            </div>

            <div className="px-5 py-5 space-y-5">

              {/* Presets */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-xs font-bold text-white/50 uppercase tracking-widest">Quick Start</span>
                  <span className="h-px flex-1 bg-white/10" />
                  <span className="text-[10px] text-white/30">Pick a ready template</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {PRESETS.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-col rounded-2xl border border-white/10 bg-[#4c405fce] overflow-hidden hover:border-[var(--primary,#7c3aed)]/35 transition group"
                    >
                      <div className="px-4 pt-3.5 pb-2 flex-1">
                        <div className="flex items-start gap-2.5 mb-2">
                          <span className="text-2xl leading-none mt-0.5">{p.emoji}</span>
                          <div className="min-w-0">
                            <p className="text-[13px] font-bold text-white/90 leading-tight">{p.name}</p>
                            <span className={`inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${p.badgeCls}`}>
                              {p.badge}
                            </span>
                          </div>
                        </div>
                        <p className="text-[11px] text-white/45 leading-relaxed italic">{p.body}</p>
                      </div>
                      <div className="px-3 pb-3">
                        <button
                          type="button"
                          onClick={() => applyPreset(p)}
                          className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[var(--primary,#7c3aed)]/15 border border-[var(--primary,#7c3aed)]/25 hover:bg-[var(--primary,#7c3aed)]/25 hover:border-[var(--primary,#7c3aed)]/50 px-3 py-2 text-[12px] font-semibold text-[var(--primary,#7c3aed)] transition"
                        >
                          Use this template
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Name + Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Template Name" hint="lowercase_underscores" required>
                  <input
                    type="text"
                    value={templateForm.name}
                    onChange={(e) => setTemplateForm((p) => ({ ...p, name: e.target.value }))}
                    className={inputCls}
                    placeholder="e.g. membership_expiry"
                  />
                </Field>
                <Field label="Category">
                  <select
                    value={templateForm.category}
                    onChange={(e) => setTemplateForm((p) => ({ ...p, category: e.target.value }))}
                    className={inputCls}
                  >
                    <option value="UTILITY"        className="bg-gray-900">Utility</option>
                    <option value="MARKETING"      className="bg-gray-900">Marketing</option>
                    <option value="AUTHENTICATION" className="bg-gray-900">Authentication</option>
                  </select>
                </Field>
              </div>

              {/* Message body with insert buttons */}
              <Field label="Message Body" required>
                {/* Placeholder insert grid */}
                <div className="mb-2.5">
                  <p className="text-[10px] text-white/35 mb-1.5 font-semibold uppercase tracking-widest">Insert placeholder</p>
                  <div className="flex flex-wrap gap-1.5">
                    {PLACEHOLDER_VARS.map(({ token, label, emoji }) => (
                      <button
                        key={token}
                        type="button"
                        onClick={() => insertToken(token)}
                        className="flex items-center gap-1 rounded-lg border border-[var(--primary,#7c3aed)]/25 bg-[var(--primary,#7c3aed)]/10 px-2.5 py-1.5 text-[11px] font-semibold text-white/75 hover:bg-[var(--primary,#7c3aed)]/25 hover:text-white hover:border-[var(--primary,#7c3aed)]/50 transition"
                        title={`Insert ${label} placeholder`}
                      >
                        <span className="text-[13px] leading-none">{emoji}</span>
                        {label}
                        <code className="font-mono text-[9px] opacity-50 ml-0.5">{token}</code>
                      </button>
                    ))}
                    {/* Custom placeholder */}
                    <CustomPlaceholderBtn onInsert={insertToken} />
                  </div>
                </div>
                <textarea
                  ref={bodyInputRef}
                  value={templateForm.body}
                  onChange={(e) => setTemplateForm((p) => ({ ...p, body: e.target.value }))}
                  rows={5}
                  className={inputCls + " resize-none"}
                  placeholder={`Hi {{1}}, your {{3}} membership at {{4}} expires on {{2}}. Please renew to continue your fitness journey.`}
                />
                <p className="text-[10px] text-white/30 mt-1.5">Tip: Use *text* for bold in WhatsApp messages.</p>
              </Field>

              {/* Preview */}
              {templateForm.body && (
                <div className="rounded-2xl border border-[#075e54]/40 bg-[#075e54]/10 px-5 py-4">
                  <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-green-400/70 animate-pulse" />
                      <p className="text-[10px] font-semibold text-white/40 uppercase tracking-wide">WhatsApp Preview</p>
                    </div>
                    {/* Legend */}
                    <div className="flex items-center gap-3 flex-wrap">
                      {PLACEHOLDER_VARS.map(({ token, label, example }) => (
                        <span key={token} className="flex items-center gap-1 text-[9px] text-white/30">
                          <code className="font-mono bg-white/5 px-1 rounded">{token}</code>
                          <span className="text-white/20">→</span>
                          <strong className="text-white/50 font-bold">{example}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                  {/* Bubble */}
                  <div className="bg-[#1a2e28] rounded-xl rounded-tl-none px-4 py-3 max-w-sm shadow-lg">
                    <p className="text-[13px] text-white/80 whitespace-pre-wrap leading-relaxed">
                      <PreviewBody body={templateForm.body} />
                    </p>
                    <p className="text-[10px] text-white/30 text-right mt-2">9:41 AM ✓✓</p>
                  </div>
                </div>
              )}

              {/* Edit warning */}
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/[0.08] px-4 py-3">
                <FiAlertCircle size={14} className="text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-200/80 leading-relaxed">
                  Template changes require Meta re-approval. Once approved, submit a new template instead of editing.
                </p>
              </div>

              {/* Submit */}
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => { setTemplateForm(BLANK_FORM); setFeedback({ type: "", message: "", errorDetails: null }); }}
                  className="rounded-xl border border-white/20 px-5 py-2.5 text-sm text-white/70 hover:bg-white/10 transition"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={createTemplate}
                  disabled={creating || !templateForm.name.trim() || !templateForm.body.trim()}
                  className="flex items-center gap-2 rounded-xl bg-[var(--primary,#7c3aed)] text-white px-6 py-2.5 text-sm font-semibold hover:brightness-95 transition disabled:opacity-50"
                >
                  {creating
                    ? <><FiRefreshCw size={13} className="animate-spin" /> Submitting…</>
                    : <><FiSend size={13} /> Submit to Meta</>}
                </button>
              </div>
            </div>
          </div>

          {/* Template list — Meta sync */}
          <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/10 flex-wrap">
              <div className="flex items-center gap-3">
                <FiCloud size={15} className="text-blue-400 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-white">Your Templates</p>
                  <p className="text-xs text-white/40 mt-0.5">Approval status from your Meta account</p>
                </div>
              </div>
              <button
                type="button"
                onClick={syncMetaTemplates}
                disabled={metaTemplatesLoading}
                className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 px-4 py-2 text-xs font-semibold text-white/70 hover:text-white transition disabled:opacity-50 shrink-0"
              >
                <FiRefreshCw size={12} className={metaTemplatesLoading ? "animate-spin" : ""} />
                {metaTemplatesLoading ? "Syncing…" : "Sync from Meta"}
              </button>
            </div>

            <div className="px-5 py-4 space-y-3">
              {metaTemplates === null && !metaTemplatesLoading && (
                <p className="text-xs text-white/35 py-1">
                  Click <span className="font-semibold text-white/55">Sync from Meta</span> to see approval status.
                  Requires <code className="font-mono text-white/45 bg-white/5 px-1 rounded">META_WABA_ID</code> in <code className="font-mono text-white/45 bg-white/5 px-1 rounded">.env</code>.
                </p>
              )}

              {metaTemplatesLoading && (
                <div className="flex items-center gap-2 text-sm text-white/40 py-1">
                  <FiRefreshCw size={13} className="animate-spin" /> Fetching from Meta…
                </div>
              )}

              {metaTemplates !== null && !metaTemplatesLoading && metaTemplates.length === 0 && (
                <p className="text-xs text-white/40 py-1">No templates found — create one above and sync after submission.</p>
              )}

              {metaTemplates !== null && metaTemplates.length > 0 && (
                <div className="space-y-2">
                  {metaTemplates.map((t) => {
                    const statusCfg = {
                      APPROVED:         { cls: "bg-green-500/15  border-green-500/25  text-green-300",  Icon: FiCheckCircle },
                      PENDING:          { cls: "bg-yellow-500/15 border-yellow-500/25 text-yellow-300", Icon: FiClock       },
                      PENDING_DELETION: { cls: "bg-yellow-500/15 border-yellow-500/25 text-yellow-300", Icon: FiClock       },
                      REJECTED:         { cls: "bg-red-500/15    border-red-500/25    text-red-300",    Icon: FiAlertCircle },
                      PAUSED:           { cls: "bg-orange-500/15 border-orange-500/25 text-orange-300", Icon: FiAlertCircle },
                      DISABLED:         { cls: "bg-white/5       border-white/10      text-white/35",   Icon: FiX           },
                      IN_APPEAL:        { cls: "bg-blue-500/15   border-blue-500/25   text-blue-300",   Icon: FiInfo        },
                    };
                    const s = statusCfg[t.status] || statusCfg.PENDING;
                    const StatusIcon = s.Icon;
                    const bodyComp = t.components?.find(c => c.type === "BODY");

                    return (
                      <div key={t.id} className="rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <code className="text-[13px] font-mono font-semibold text-white/90">{t.name}</code>
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${s.cls}`}>
                              <StatusIcon size={9} />
                              {t.status.replace(/_/g, " ")}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap text-[11px] text-white/40 mb-1.5">
                            <span>{t.language}</span>
                            <span>·</span>
                            <span>{t.category}</span>
                            {t.qualityScore && (
                              <><span>·</span><span>Quality: <span className="text-white/60">{t.qualityScore}</span></span></>
                            )}
                          </div>
                          {bodyComp?.text && (
                            <p className="text-[11px] text-white/45 leading-relaxed line-clamp-2 italic">
                              {bodyComp.text}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════
          LOGS TAB
      ════════════════════════════════════════════════════════════════════ */}
      {tab === "logs" && (
        <div className="space-y-4">

          {!logsLoading && (logs.length > 0 || queue.length > 0) && (() => {
            const sentCount   = logs.filter((l) => l.status === "sent").length;
            const failedCount = logs.filter((l) => l.status === "failed").length;
            const pending     = queue.filter((q) => q.status === "pending").length;
            const stats = [
              { label: "Sent",    value: sentCount,   color: "text-green-400",  bg: "bg-green-500/10  border-green-500/20"  },
              { label: "Pending", value: pending,     color: "text-yellow-400", bg: "bg-yellow-500/10 border-yellow-500/20" },
              { label: "Failed",  value: failedCount, color: "text-red-400",    bg: "bg-red-500/10    border-red-500/20"    },
            ];
            return (
              <div className="grid grid-cols-3 gap-3">
                {stats.map(({ label, value, color, bg }) => (
                  <div key={label} className={`rounded-2xl border px-4 py-3 text-center ${bg}`}>
                    <p className={`text-xl font-bold ${color}`}>{value}</p>
                    <p className="text-[11px] text-white/45 mt-0.5">{label}</p>
                  </div>
                ))}
              </div>
            );
          })()}

          <div className="flex items-center justify-between">
            <p className="text-xs text-white/40">Showing last 30 messages</p>
            <button
              type="button"
              onClick={fetchLogs}
              disabled={logsLoading}
              className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs text-white/65 hover:bg-white/10 hover:text-white transition disabled:opacity-50"
            >
              <FiRefreshCw size={12} className={logsLoading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>

          {queue.length > 0 && (
            <div className="rounded-2xl border border-yellow-500/20 bg-yellow-500/5 overflow-hidden">
              <div className="flex items-center gap-3 px-5 py-3.5 border-b border-white/10">
                <FiSend size={14} className="text-yellow-400" />
                <p className="text-sm font-semibold text-white/80">Delivery Queue</p>
                <span className="ml-auto text-xs text-yellow-400/80 font-semibold">{queue.length} waiting</span>
              </div>
              <div className="divide-y divide-white/5">
                {queue.map((q) => {
                  const statusMap = {
                    pending:    "bg-yellow-500/20 text-yellow-300 border-yellow-500/30",
                    processing: "bg-blue-500/20   text-blue-300   border-blue-500/30",
                    sent:       "bg-green-500/20  text-green-300  border-green-500/30",
                    failed:     "bg-red-500/20    text-red-300    border-red-500/30",
                  };
                  return (
                    <div key={q.id} className="flex items-center justify-between px-5 py-2.5 gap-3">
                      <div>
                        <p className="text-[13px] font-semibold text-white/80">{q.membership_id}</p>
                        <p className="text-[11px] text-white/40 capitalize">{q.reminder_type} reminder · retry {q.retry_count}</p>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusMap[q.status] || statusMap.pending}`}>
                        {q.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
            <div className="flex items-center gap-3 px-5 py-3.5 border-b border-white/10">
              <FiActivity size={14} className="text-white/50" />
              <p className="text-sm font-semibold text-white/70">Message History</p>
            </div>

            {logsLoading ? (
              <div className="flex items-center justify-center gap-3 py-12">
                <FiRefreshCw size={16} className="text-white/40 animate-spin" />
                <p className="text-sm text-white/40">Loading logs…</p>
              </div>
            ) : logs.length === 0 ? (
              <div className="py-12 text-center">
                <FiMessageSquare size={28} className="text-white/15 mx-auto mb-3" />
                <p className="text-sm text-white/35">No messages sent yet</p>
                <p className="text-xs text-white/20 mt-1">Logs will appear here once messages are delivered</p>
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {logs.map((l) => (
                  <div key={l.id} className="flex items-center justify-between px-5 py-3 gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-white/85 truncate">{l.member_name || l.membership_id}</p>
                      <p className="text-[11px] text-white/40 mt-0.5">
                        {l.phone}
                        {" · "}
                        <span className="capitalize">{l.reminder_type}</span>
                        {l.days_before ? ` · ${l.days_before}d before` : ""}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                        l.status === "sent"
                          ? "bg-green-500/15 text-green-300 border-green-500/25"
                          : "bg-red-500/15 text-red-300 border-red-500/25"
                      }`}>
                        {l.status}
                      </span>
                      <p className="text-[10px] text-white/25 mt-1">
                        {new Date(l.sent_at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════
          TEST SEND TAB
      ════════════════════════════════════════════════════════════════════ */}
      {tab === "test" && <WhatsAppTestSend />}

      <Response
        open={Boolean(feedback.message)}
        type={feedback.type}
        message={feedback.message}
        errorDetails={feedback.errorDetails}
        onClose={() => setFeedback({ type: "", message: "", errorDetails: null })}
      />
    </section>
  );
}
