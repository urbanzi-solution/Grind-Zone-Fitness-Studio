"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Response from "./Response";
import {
  FiToggleLeft,
  FiToggleRight,
  FiSave,
  FiRefreshCw,
  FiInfo,
  FiHash,
  FiSliders,
  FiAlertCircle,
  FiCheckCircle,
} from "react-icons/fi";

// Variable tokens available for insertion into the format template
const FORMAT_VARS = [
  { token: "{YEAR}", desc: "4-digit year (e.g. 2026)" },
  { token: "{YY}", desc: "2-digit year (e.g. 26)" },
  { token: "{MONTH}", desc: "Month 01–12" },
  { token: "{DAY}", desc: "Day 01–31" },
  { token: "{SEQ}", desc: "Auto sequence number (required)" },
];

const DEFAULTS = {
  isEnabled: false,
  formatTemplate: "TRN-{YEAR}-{SEQ}",
  seqPadding: 1,
  limitType: "never",
  limitValue: "",
  resetSeqYearly: true,
};

/** Build a live preview of what the next trainer ID would look like */
function buildPreview(template, seqPadding, currentSeq) {
  const now = new Date();
  const year = String(now.getFullYear());
  const yy = year.slice(2);
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const nextSeq = Number(currentSeq || 0) + 1;
  const padding = Math.max(0, Math.min(10, Number(seqPadding) || 1));
  const seqStr = padding > 0 ? String(nextSeq).padStart(padding, "0") : String(nextSeq);

  return (template || "")
    .replace(/{YEAR}/g, year)
    .replace(/{YY}/g, yy)
    .replace(/{MONTH}/g, month)
    .replace(/{DAY}/g, day)
    .replace(/{SEQ}/g, seqStr);
}

export default function TrainerIdCustomisation() {
  const router = useRouter();
  const templateInputRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "", errorDetails: null });

  const [settings, setSettings] = useState(DEFAULTS);
  const [currentSeq, setCurrentSeq] = useState(0);
  const [lastSeqYear, setLastSeqYear] = useState(null);

  // Derived preview
  const preview = buildPreview(
    settings.formatTemplate,
    settings.seqPadding,
    currentSeq
  );
  const hasSeqToken = (settings.formatTemplate || "").includes("{SEQ}");

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    setFeedback({ type: "", message: "", errorDetails: null });
    try {
      const res = await fetch("/api/fetch_trainer_id_format", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      if (res.status === 401) { router.push("/Login"); return; }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to load settings.");

      setSettings({
        isEnabled: Boolean(data.isEnabled),
        formatTemplate: data.formatTemplate || DEFAULTS.formatTemplate,
        seqPadding: data.seqPadding ?? DEFAULTS.seqPadding,
        limitType: data.limitType || DEFAULTS.limitType,
        limitValue: data.limitValue !== null && data.limitValue !== undefined ? String(data.limitValue) : "",
        resetSeqYearly: data.resetSeqYearly !== undefined ? Boolean(data.resetSeqYearly) : DEFAULTS.resetSeqYearly,
      });
      setCurrentSeq(Number(data.currentSeq || 0));
      setLastSeqYear(data.lastSeqYear || null);
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.message || "Unable to load settings.",
        errorDetails: {
          frontendError: err.stack || err.toString(),
          backendError: err.message,
        }
      });
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const clearFeedback = () => setFeedback({ type: "", message: "", errorDetails: null });

  const handleSave = async () => {
    clearFeedback();
    if (settings.isEnabled && !hasSeqToken) {
      setFeedback({ type: "error", message: 'Format template must include {SEQ} to ensure unique IDs.', errorDetails: null });
      return;
    }
    if (settings.isEnabled && settings.limitType === "number") {
      const lv = Number(settings.limitValue);
      if (!Number.isFinite(lv) || lv <= 0) {
        setFeedback({ type: "error", message: "Please enter a valid positive number for the limit.", errorDetails: null });
        return;
      }
    }
    try {
      setSaving(true);
      const res = await fetch("/api/save_trainer_id_format", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          isEnabled: settings.isEnabled,
          formatTemplate: settings.formatTemplate,
          seqPadding: settings.seqPadding,
          limitType: settings.limitType,
          limitValue: settings.limitType === "number" ? Number(settings.limitValue) : null,
          resetSeqYearly: settings.resetSeqYearly,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to save settings.");
      setFeedback({ type: "success", message: data.message || "Settings saved successfully." });
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.message || "Unable to save settings.",
        errorDetails: {
          frontendError: err.stack || err.toString(),
          backendError: err.message,
        }
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetSeq = async () => {
    if (!window.confirm("Reset the sequence counter to 0? The next auto-fill will generate sequence #1.")) return;
    clearFeedback();
    try {
      setResetting(true);
      const res = await fetch("/api/save_trainer_id_format", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          isEnabled: settings.isEnabled,
          formatTemplate: settings.formatTemplate,
          seqPadding: settings.seqPadding,
          limitType: settings.limitType,
          limitValue: settings.limitType === "number" ? Number(settings.limitValue) : null,
          resetSeqYearly: settings.resetSeqYearly,
        }),
      });
      if (res.ok) {
        await fetch("/api/reset_trainer_id_seq", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
        }).catch(() => {});
      }
      setCurrentSeq(0);
      setLastSeqYear(null);
      setFeedback({ type: "success", message: "Sequence counter has been reset to 0." });
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.message || "Unable to reset sequence.",
        errorDetails: {
          frontendError: err.stack || err.toString(),
          backendError: err.message,
        }
      });
    } finally {
      setResetting(false);
    }
  };

  const insertToken = (token) => {
    const el = templateInputRef.current;
    if (!el) {
      setSettings((prev) => ({ ...prev, formatTemplate: (prev.formatTemplate || "") + token }));
      return;
    }
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const current = el.value;
    const next = current.slice(0, start) + token + current.slice(end);
    setSettings((prev) => ({ ...prev, formatTemplate: next }));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const toggleEnabled = () =>
    setSettings((prev) => ({ ...prev, isEnabled: !prev.isEnabled }));

  const inputCls =
    "w-full bg-transparent outline-none text-white placeholder:text-white/50";

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10">
        <div className="flex flex-col items-center gap-3">
          <div className="h-6 w-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          <p className="text-white/60 text-sm">Loading trainer ID settings…</p>
        </div>
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
      {/* Card Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <FiHash size={18} className="text-white/70" />
          <div>
            <h2 className="text-base font-semibold text-white">Trainer ID Format</h2>
            <p className="text-xs text-white/50 mt-0.5">
              Auto-generate trainer IDs from a custom template
            </p>
          </div>
        </div>
        {/* Master toggle */}
        <button
          type="button"
          onClick={toggleEnabled}
          aria-label={settings.isEnabled ? "Disable format" : "Enable format"}
          className="transition-colors"
        >
          {settings.isEnabled ? (
            <FiToggleRight size={36} className="text-[#7c3aed]" />
          ) : (
            <FiToggleLeft size={36} className="text-white/30" />
          )}
        </button>
      </div>



      <div className="px-5 py-4 space-y-5">
        {/* Status badge */}
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
              settings.isEnabled
                ? "bg-green-500/15 text-green-300 border border-green-400/25"
                : "bg-white/5 text-white/40 border border-white/10"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                settings.isEnabled ? "bg-green-400" : "bg-white/30"
              }`}
            />
            {settings.isEnabled ? "Enabled" : "Disabled"}
          </span>
          {!settings.isEnabled && (
            <span className="text-xs text-white/40">
              Trainer IDs will be entered manually
            </span>
          )}
        </div>

        {/* ── Format Template ── */}
        <div>
          <label className="block text-sm font-medium text-white/80 mb-2">
            Format Template <span className="text-red-400">*</span>
          </label>
          <div
            className={`flex items-center gap-2 rounded-xl border bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30 transition ${
              !hasSeqToken && settings.isEnabled
                ? "border-red-400/50"
                : "border-white/10"
            }`}
          >
            <FiSliders size={16} className="text-white/50 shrink-0" />
            <input
              ref={templateInputRef}
              type="text"
              maxLength={100}
              value={settings.formatTemplate}
              onChange={(e) =>
                setSettings((prev) => ({ ...prev, formatTemplate: e.target.value }))
              }
              placeholder="e.g. TRN-{YEAR}-{SEQ}"
              className={inputCls}
              disabled={!settings.isEnabled}
            />
          </div>
          {settings.isEnabled && !hasSeqToken && (
            <p className="mt-1.5 text-xs text-red-400 flex items-center gap-1">
              <FiAlertCircle size={12} /> Template must include {"{SEQ}"}
            </p>
          )}

          {/* Variable tokens */}
          <div className="mt-3">
            <p className="text-xs text-white/50 mb-2 flex items-center gap-1">
              <FiInfo size={11} /> Click a variable to insert it at the cursor:
            </p>
            <div className="flex flex-wrap gap-2">
              {FORMAT_VARS.map(({ token, desc }) => (
                <button
                  key={token}
                  type="button"
                  title={desc}
                  onClick={() => insertToken(token)}
                  disabled={!settings.isEnabled}
                  className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-mono text-white/80 hover:bg-white/15 hover:text-white transition disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  {token}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ── Live Preview ── */}
        {settings.isEnabled && hasSeqToken && (
          <div className="rounded-xl border border-[#4da3ff]/25 bg-[#0f1b2e] px-4 py-3">
            <p className="text-xs text-white/50 mb-1">Next ID preview</p>
            <p className="text-lg font-mono font-bold text-[#7c9fff]">{preview}</p>
            {currentSeq > 0 && (
              <p className="text-xs text-white/35 mt-1">
                Current sequence: {currentSeq}
                {lastSeqYear ? ` (year ${lastSeqYear})` : ""}
              </p>
            )}
          </div>
        )}

        {/* ── Sequence Padding ── */}
        <div>
          <label
            htmlFor="trainerSeqPadding"
            className="block text-sm font-medium text-white/80 mb-2"
          >
            Sequence Zero-Padding
          </label>
          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
            <FiHash size={16} className="text-white/50 shrink-0" />
            <input
              id="trainerSeqPadding"
              type="number"
              min={0}
              max={10}
              value={settings.seqPadding}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  seqPadding: Math.max(0, Math.min(10, parseInt(e.target.value, 10) || 0)),
                }))
              }
              className={`${inputCls} max-w-[80px]`}
              disabled={!settings.isEnabled}
            />
            <span className="text-xs text-white/40">
              digits &nbsp;·&nbsp;{" "}
              {settings.seqPadding > 0
                ? `e.g. seq 5 → ${String(5).padStart(settings.seqPadding, "0")}`
                : "no padding (e.g. 5 → 5)"}
            </span>
          </div>
        </div>

        {/* ── Reset Seq Yearly ── */}
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3">
          <div>
            <p className="text-sm font-medium text-white/80">Reset sequence each year</p>
            <p className="text-xs text-white/40 mt-0.5">
              Sequence restarts at 1 on January 1st every year
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setSettings((prev) => ({ ...prev, resetSeqYearly: !prev.resetSeqYearly }))
            }
            disabled={!settings.isEnabled}
            aria-label="Toggle yearly reset"
          >
            {settings.resetSeqYearly ? (
              <FiToggleRight size={30} className={settings.isEnabled ? "text-[#7c3aed]" : "text-white/20"} />
            ) : (
              <FiToggleLeft size={30} className="text-white/30" />
            )}
          </button>
        </div>

        {/* ── Trainer Limit ── */}
        <div>
          <label className="block text-sm font-medium text-white/80 mb-3">
            Trainer Limit
          </label>
          <div className="space-y-2">
            {/* Option: Never */}
            <label className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 cursor-pointer">
              <input
                type="radio"
                name="trainerLimitType"
                value="never"
                checked={settings.limitType === "never"}
                onChange={() =>
                  setSettings((prev) => ({ ...prev, limitType: "never", limitValue: "" }))
                }
                disabled={!settings.isEnabled}
                className="accent-[#7c3aed]"
              />
              <div>
                <p className="text-sm text-white/90 font-medium">Never set a limit</p>
                <p className="text-xs text-white/40">Unlimited trainers can be added</p>
              </div>
            </label>

            {/* Option: Number */}
            <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 cursor-pointer">
              <input
                type="radio"
                name="trainerLimitType"
                value="number"
                checked={settings.limitType === "number"}
                onChange={() =>
                  setSettings((prev) => ({ ...prev, limitType: "number" }))
                }
                disabled={!settings.isEnabled}
                className="accent-[#7c3aed] mt-0.5"
              />
              <div className="flex-1">
                <p className="text-sm text-white/90 font-medium">Set a limit</p>
                <p className="text-xs text-white/40 mb-2">
                  Auto-fill stops when this many trainers have been added
                </p>
                {settings.limitType === "number" && (
                  <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#2d1f50] px-3 py-2 focus-within:ring-2 focus-within:ring-white/30">
                    <input
                      type="number"
                      min={1}
                      value={settings.limitValue}
                      onChange={(e) =>
                        setSettings((prev) => ({ ...prev, limitValue: e.target.value }))
                      }
                      placeholder="e.g. 50"
                      className="bg-transparent outline-none text-white placeholder:text-white/40 w-full text-sm"
                      disabled={!settings.isEnabled}
                    />
                    <span className="text-xs text-white/40 shrink-0">trainers</span>
                  </div>
                )}
              </div>
            </label>
          </div>
        </div>

        {/* ── Reset Sequence Counter ── */}
        <div className="flex items-center justify-between rounded-xl border border-orange-400/20 bg-orange-500/5 px-4 py-3">
          <div>
            <p className="text-sm font-medium text-orange-200">Reset Sequence Counter</p>
            <p className="text-xs text-white/40 mt-0.5">
              Sets current sequence back to 0. Next auto-fill will start at 1.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetSeq}
            disabled={resetting || !settings.isEnabled}
            className="flex items-center gap-1.5 rounded-lg border border-orange-400/30 px-3 py-1.5 text-xs text-orange-300 hover:bg-orange-500/10 transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <FiRefreshCw size={13} className={resetting ? "animate-spin" : ""} />
            {resetting ? "Resetting…" : "Reset"}
          </button>
        </div>
      </div>

      {/* Card Footer / Save */}
      <div className="flex justify-end gap-3 px-5 py-4 border-t border-white/10">
        <button
          type="button"
          onClick={fetchSettings}
          className="rounded-xl border border-white/20 px-4 py-2.5 text-sm text-white/80 hover:bg-white/10 transition"
        >
          Discard
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 rounded-xl bg-[var(--primary,#7c3aed)] text-white px-5 py-2.5 text-sm font-semibold hover:brightness-95 transition disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <FiSave size={15} />
          {saving ? "Saving…" : "Save Settings"}
        </button>
      </div>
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
