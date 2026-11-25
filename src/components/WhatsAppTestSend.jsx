"use client";
import { useEffect, useState } from "react";
import {
  FiSend, FiPhone, FiRefreshCw, FiCheckCircle,
  FiAlertCircle, FiX, FiCloud, FiClock, FiInfo,
} from "react-icons/fi";
import Response from "./Response";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function parseParams(bodyText) {
  const matches = [...(bodyText || "").matchAll(/\{\{(\d+)\}\}/g)];
  const indices = [...new Set(matches.map(m => Number(m[1])))].sort((a, b) => a - b);
  return indices;
}

function renderPreview(bodyText, values) {
  return (bodyText || "").replace(/\{\{(\d+)\}\}/g, (_, n) => values[Number(n)] ?? `{{${n}}}`);
}

const inputCls = "w-full rounded-xl border border-white/10 bg-[#4c405fce] px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:outline-none focus:ring-2 focus:ring-[var(--primary,#7c3aed)]/40 transition";

const STATUS_CFG = {
  APPROVED:         { cls: "bg-green-500/15  border-green-500/25  text-green-300",  Icon: FiCheckCircle },
  PENDING:          { cls: "bg-yellow-500/15 border-yellow-500/25 text-yellow-300", Icon: FiClock       },
  PENDING_DELETION: { cls: "bg-yellow-500/15 border-yellow-500/25 text-yellow-300", Icon: FiClock       },
  REJECTED:         { cls: "bg-red-500/15    border-red-500/25    text-red-300",    Icon: FiAlertCircle },
  PAUSED:           { cls: "bg-orange-500/15 border-orange-500/25 text-orange-300", Icon: FiAlertCircle },
  DISABLED:         { cls: "bg-white/5       border-white/10      text-white/35",   Icon: FiX           },
  IN_APPEAL:        { cls: "bg-blue-500/15   border-blue-500/25   text-blue-300",   Icon: FiInfo        },
};

// ─── Component ───────────────────────────────────────────────────────────────

export default function WhatsAppTestSend() {
  const [templates,        setTemplates]        = useState(null);  // null = not fetched
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [selectedName,     setSelectedName]     = useState("");
  const [paramValues,      setParamValues]      = useState({});    // { 1: "val", 2: "val" }
  const [testPhone,        setTestPhone]        = useState("");
  const [sending,          setSending]          = useState(false);
  const [feedback,         setFeedback]         = useState({ type: "", message: "", errorDetails: null });

  const fetchTemplates = async () => {
    setLoadingTemplates(true);
    setFeedback({ type: "", message: "", errorDetails: null });
    try {
      const res  = await fetch("/api/whatsapp/meta-templates");
      const data = await res.json();
      if (res.ok) {
        setTemplates(data.templates || []);
        setFeedback({ type: "success", message: `Synced ${data.total ?? 0} template${data.total !== 1 ? "s" : ""} from Meta.`, errorDetails: null });
      } else {
        setFeedback({
          type: "error",
          message: data.error || "Sync failed.",
          errorDetails: {
            backendError: data.error,
          }
        });
        setTemplates([]);
      }
    } catch (err) {
      setFeedback({
        type: "error",
        message: "Network error — check your connection.",
        errorDetails: {
          frontendError: err.stack || err.toString(),
          backendError: err.message,
        }
      });
      setTemplates([]);
    } finally {
      setLoadingTemplates(false);
    }
  };

  const selectedTemplate = (templates || []).find(t => t.name === selectedName);
  const bodyComp = selectedTemplate?.components?.find(c => c.type === "BODY");
  const bodyText = bodyComp?.text || "";
  const paramIndices = parseParams(bodyText);
  const preview = renderPreview(bodyText, paramValues);

  const selectTemplate = (name) => {
    setSelectedName(name);
    setParamValues({});
  };

  const send = async () => {
    const phone = testPhone.replace(/\D/g, "");
    if (!phone || phone.length < 10) {
      setFeedback({
        type: "error",
        message: "Enter a valid phone number — digits only, with country code, no + (e.g. 919876543210).",
        errorDetails: null
      });
      return;
    }
    if (!selectedName) {
      setFeedback({
        type: "error",
        message: "Select a template first.",
        errorDetails: null
      });
      return;
    }
    if (!selectedTemplate) {
      setFeedback({
        type: "error",
        message: "Selected template not found — re-sync from Meta.",
        errorDetails: null
      });
      return;
    }
    if (selectedTemplate.status !== "APPROVED") {
      setFeedback({
        type: "error",
        message: `Template is ${selectedTemplate.status} — only APPROVED templates can be sent.`,
        errorDetails: null
      });
      return;
    }

    const parameters = paramIndices.map(i => String(paramValues[i] ?? ""));

    setSending(true);
    setFeedback({ type: "", message: "", errorDetails: null });
    try {
      const res  = await fetch("/api/whatsapp/send-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          templateName: selectedTemplate.name,
          languageCode: selectedTemplate.language,
          parameters,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setFeedback({
          type: "success",
          message: "Message sent! Check the test phone for the WhatsApp message.",
          errorDetails: null
        });
      } else {
        setFeedback({
          type: "error",
          message: data.error || "Send failed. Check your Meta credentials in .env.",
          errorDetails: {
            backendError: data.error,
          }
        });
      }
    } catch (err) {
      setFeedback({
        type: "error",
        message: "Network error — check your connection and try again.",
        errorDetails: {
          frontendError: err.stack || err.toString(),
          backendError: err.message,
        }
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">

      {/* ── Meta template list ───────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/10 flex-wrap">
          <div className="flex items-center gap-3">
            <FiCloud size={15} className="text-blue-400 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-white">Select Template</p>
              <p className="text-xs text-white/40 mt-0.5">Sync your Meta-approved templates to test send</p>
            </div>
          </div>
          <button
            type="button"
            onClick={fetchTemplates}
            disabled={loadingTemplates}
            className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 px-4 py-2 text-xs font-semibold text-white/70 hover:text-white transition disabled:opacity-50 shrink-0"
          >
            <FiRefreshCw size={12} className={loadingTemplates ? "animate-spin" : ""} />
            {loadingTemplates ? "Syncing…" : "Sync from Meta"}
          </button>
        </div>

        <div className="px-5 py-4 space-y-3">

          {templates === null && !loadingTemplates && (
            <p className="text-xs text-white/35 py-1">
              Click <span className="font-semibold text-white/55">Sync from Meta</span> to load your templates.
              Requires <code className="font-mono text-white/45 bg-white/5 px-1 rounded">META_WABA_ID</code> in <code className="font-mono text-white/45 bg-white/5 px-1 rounded">.env</code>.
            </p>
          )}

          {loadingTemplates && (
            <div className="flex items-center gap-2 text-sm text-white/40 py-1">
              <FiRefreshCw size={13} className="animate-spin" /> Fetching from Meta…
            </div>
          )}

          {templates !== null && !loadingTemplates && templates.length === 0 && (
            <p className="text-xs text-white/40 py-1">No templates found on this WhatsApp Business Account.</p>
          )}

          {templates !== null && templates.length > 0 && (
            <div className="space-y-2">
              {templates.map(t => {
                const sc = STATUS_CFG[t.status] || STATUS_CFG.PENDING;
                const SIcon = sc.Icon;
                const tBody = t.components?.find(c => c.type === "BODY");
                const isSelected = t.name === selectedName;
                const canSend = t.status === "APPROVED";
                return (
                  <label
                    key={t.id}
                    className={`flex items-start gap-3 rounded-xl border px-4 py-3 transition-all ${
                      canSend ? "cursor-pointer" : "cursor-not-allowed opacity-55"
                    } ${
                      isSelected
                        ? "border-[var(--primary,#7c3aed)]/50 bg-[var(--primary,#7c3aed)]/10"
                        : "border-white/10 bg-[#4c405fce] hover:border-white/20"
                    }`}
                  >
                    <input
                      type="radio"
                      name="wa-test-template"
                      value={t.name}
                      checked={isSelected}
                      onChange={() => canSend && selectTemplate(t.name)}
                      disabled={!canSend}
                      className="accent-[#7c3aed] mt-0.5 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <code className="text-[13px] font-mono font-semibold text-white/90">{t.name}</code>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${sc.cls}`}>
                          <SIcon size={9} />
                          {t.status.replace(/_/g, " ")}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap text-[11px] text-white/40 mb-1">
                        <span>{t.language}</span>
                        <span>·</span>
                        <span>{t.category}</span>
                      </div>
                      {tBody?.text && (
                        <p className="text-[11px] text-white/45 leading-relaxed line-clamp-2 italic">{tBody.text}</p>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Parameter inputs ─────────────────────────────────────────────────── */}
      {paramIndices.length > 0 && (
        <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
          <div className="flex items-center gap-3 px-5 py-4 border-b border-white/10">
            <div className="h-5 w-5 rounded-md bg-[var(--primary,#7c3aed)]/20 border border-[var(--primary,#7c3aed)]/30 flex items-center justify-center shrink-0">
              <span className="text-[9px] font-bold text-[var(--primary,#7c3aed)]">{"{}"}</span>
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Template Parameters</p>
              <p className="text-xs text-white/40 mt-0.5">Fill in the values for each {`{{N}}`} placeholder</p>
            </div>
          </div>
          <div className="px-5 py-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {paramIndices.map(i => (
                <div key={i}>
                  <label className="block text-xs font-semibold text-white/55 mb-1.5">
                    <code className="font-mono text-[var(--primary,#7c3aed)]/80 bg-[var(--primary,#7c3aed)]/10 px-1.5 py-0.5 rounded-md">{`{{${i}}}`}</code>
                    <span className="ml-2 font-normal text-white/35">Parameter {i}</span>
                  </label>
                  <input
                    type="text"
                    value={paramValues[i] ?? ""}
                    onChange={e => setParamValues(p => ({ ...p, [i]: e.target.value }))}
                    className={inputCls}
                    placeholder={`Value for {{${i}}}`}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Live preview ─────────────────────────────────────────────────────── */}
      {bodyText && (
        <div className="rounded-2xl border border-[#075e54]/40 bg-[#075e54]/10 overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-3.5 border-b border-[#075e54]/30">
            <span className="h-2 w-2 rounded-full bg-green-400/70" />
            <p className="text-xs font-semibold text-white/50 uppercase tracking-wide">WhatsApp Preview</p>
          </div>
          <div className="px-5 py-4">
            <div className="bg-[#1a2e28] rounded-xl rounded-tl-none px-4 py-3 max-w-sm">
              <p className="text-[13px] text-white/85 whitespace-pre-wrap leading-relaxed">{preview || "—"}</p>
              <p className="text-[10px] text-white/30 text-right mt-2">9:41 AM ✓✓</p>
            </div>
          </div>
        </div>
      )}

      {/* ── Send row ─────────────────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-white/10">
          <FiPhone size={15} className="text-white/50" />
          <div>
            <p className="text-sm font-semibold text-white">Send To</p>
            <p className="text-xs text-white/40 mt-0.5">Digits only, with country code, no + (e.g. 919876543210)</p>
          </div>
        </div>
        <div className="px-5 py-4 flex gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-1 min-w-[200px] rounded-xl border border-white/10 bg-[#4c405fce] px-3.5 py-2.5 focus-within:ring-2 focus-within:ring-[var(--primary,#7c3aed)]/40 transition">
            <FiPhone size={14} className="text-white/40 shrink-0" />
            <input
              type="text"
              value={testPhone}
              onChange={e => setTestPhone(e.target.value)}
              onKeyDown={e => e.key === "Enter" && send()}
              className="bg-transparent outline-none text-sm text-white placeholder:text-white/35 flex-1"
              placeholder="919876543210"
            />
          </div>
          <button
            type="button"
            onClick={send}
            disabled={sending || !selectedName || !testPhone.trim()}
            className="flex items-center gap-2 rounded-xl bg-[var(--primary,#7c3aed)] text-white px-6 py-2.5 text-sm font-semibold hover:brightness-95 transition disabled:opacity-50 shrink-0"
          >
            {sending
              ? <><FiRefreshCw size={13} className="animate-spin" /> Sending…</>
              : <><FiSend size={13} /> Send Test Message</>}
          </button>
        </div>
      </div>
      <Response
        open={Boolean(feedback.message)}
        type={feedback.type}
        message={feedback.message}
        errorDetails={feedback.errorDetails}
        onClose={() => setFeedback({ type: "", message: "", errorDetails: null })}
      />
    </div>
  );
}
