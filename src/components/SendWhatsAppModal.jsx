"use client";
import { useEffect, useState } from "react";
import {
  FiMessageSquare, FiX, FiCheck, FiChevronDown,
  FiAlertCircle, FiRefreshCw, FiSend, FiUsers,
} from "react-icons/fi";
import Response from "./Response";

/**
 * SendWhatsAppModal
 *
 * Props:
 *   isOpen   – boolean
 *   onClose  – () => void
 *   members  – Array<{ memberId: string, name: string }>
 */
export default function SendWhatsAppModal({ isOpen, onClose, members = [] }) {
  const [templates,           setTemplates]           = useState([]);
  const [selectedTemplateId,  setSelectedTemplateId]  = useState("");
  const [loadingTemplates,    setLoadingTemplates]     = useState(false);
  const [sending,             setSending]              = useState(false);
  const [result,              setResult]               = useState(null);
  const [feedback,            setFeedback]             = useState({ type: "", message: "", errorDetails: null });

  useEffect(() => {
    if (!isOpen) { setResult(null); setFeedback({ type: "", message: "", errorDetails: null }); return; }

    setResult(null);
    setFeedback({ type: "", message: "", errorDetails: null });
    setLoadingTemplates(true);

    fetch("/api/whatsapp/templates")
      .then((r) => r.json())
      .then((d) => {
        const list = d.templates || [];
        setTemplates(list);
        const def = list.find((t) => t.is_default);
        setSelectedTemplateId(def ? String(def.id) : (list[0] ? String(list[0].id) : ""));
      })
      .catch(() => {})
      .finally(() => setLoadingTemplates(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const selectedTemplate = templates.find((t) => String(t.id) === selectedTemplateId);
  const isSingle = members.length === 1;

  const handleSend = async () => {
    if (!members.length) return;
    setSending(true);
    setFeedback({ type: "", message: "", errorDetails: null });
    setResult(null);
    try {
      const res  = await fetch("/api/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          membershipIds: members.map((m) => m.memberId || m.id),
          templateId: selectedTemplateId ? Number(selectedTemplateId) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error || "Failed to queue messages.",
          errorDetails: {
            backendError: data.error,
          }
        });
        return;
      }
      setResult(data);
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.message || "Network error. Please try again.",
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
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/65 backdrop-blur-md" onClick={onClose} />

      <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/15 bg-[#13111a] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] overflow-hidden">

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-green-500/15 border border-green-500/25 flex items-center justify-center shrink-0">
              <FiMessageSquare size={18} className="text-green-400" />
            </div>
            <div>
              <h3 className="text-[15px] font-semibold text-white">Send WhatsApp Reminder</h3>
              <p className="text-[11px] text-white/40 mt-0.5 flex items-center gap-1">
                {isSingle
                  ? <><span className="h-1.5 w-1.5 rounded-full bg-green-400/60 inline-block" />{members[0].name}</>
                  : <><FiUsers size={10} />{members.length} members selected</>}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 border border-white/10 text-white/45 hover:text-white hover:bg-white/10 transition"
          >
            <FiX size={15} />
          </button>
        </div>

        {!result ? (
          <div className="px-6 py-5 space-y-4">

            {/* Template selector */}
            {loadingTemplates ? (
              <div className="flex items-center gap-2 py-2">
                <FiRefreshCw size={13} className="text-white/40 animate-spin" />
                <span className="text-sm text-white/40">Loading templates…</span>
              </div>
            ) : templates.length === 0 ? (
              <div className="flex items-start gap-3 rounded-2xl border border-yellow-400/20 bg-yellow-500/5 px-4 py-3.5">
                <FiAlertCircle size={15} className="text-yellow-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm text-yellow-200 font-semibold">No templates found</p>
                  <p className="text-xs text-white/40 mt-0.5">Create a template in <strong className="text-white/60">Settings → WhatsApp Reminders → Templates</strong> first.</p>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-semibold text-white/55 mb-2">Select Message Template</label>
                  <div className="relative">
                    <select
                      value={selectedTemplateId}
                      onChange={(e) => setSelectedTemplateId(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[var(--primary,#7c3aed)]/40 appearance-none transition pr-9"
                    >
                      {templates.map((t) => (
                        <option key={t.id} value={String(t.id)} className="bg-gray-900">
                          {t.name}{t.is_default ? "  (default)" : ""}
                        </option>
                      ))}
                    </select>
                    <FiChevronDown size={14} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none" />
                  </div>
                </div>

                {/* Message preview bubble */}
                {selectedTemplate && (
                  <div className="rounded-2xl bg-[#075e54]/20 border border-[#075e54]/35 p-3.5">
                    <div className="flex items-center gap-1.5 mb-2.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-green-400/60" />
                      <span className="text-[10px] text-white/30 font-semibold uppercase tracking-wide">Message preview</span>
                    </div>
                    <div className="bg-[#1a2e28] rounded-xl rounded-tl-none px-3.5 py-2.5">
                      <p className="text-[12px] text-white/70 whitespace-pre-wrap leading-relaxed line-clamp-4">
                        {selectedTemplate.body}
                      </p>
                      <p className="text-[10px] text-white/25 text-right mt-1.5">will be personalised per member ✓✓</p>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Members preview (bulk) */}
            {members.length > 1 && (
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
                <p className="text-xs font-semibold text-white/50 mb-2">Recipients ({members.length})</p>
                <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                  {members.slice(0, 12).map((m) => (
                    <span key={m.memberId || m.id} className="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[11px] text-white/60">
                      {m.name}
                    </span>
                  ))}
                  {members.length > 12 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[11px] text-white/40">
                      +{members.length - 12} more
                    </span>
                  )}
                </div>
              </div>
            )}


            {/* Action buttons */}
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/15 px-5 py-2.5 text-sm text-white/65 hover:bg-white/10 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSend}
                disabled={sending || !templates.length}
                className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-[#25d366]/80 border border-[#25d366]/40 text-white text-sm font-semibold hover:bg-[#25d366]/90 transition disabled:opacity-50 disabled:cursor-not-allowed py-2.5"
              >
                {sending
                  ? <><FiRefreshCw size={14} className="animate-spin" /> Queuing…</>
                  : <><FiSend size={14} /> Send to {members.length} member{members.length !== 1 ? "s" : ""}</>}
              </button>
            </div>
          </div>
        ) : (
          /* ── Result screen ──────────────────────────────────────────────── */
          <div className="px-6 py-8 text-center">
            <div className="h-16 w-16 rounded-full bg-green-500/15 border border-green-400/25 flex items-center justify-center mx-auto mb-5">
              <FiCheck size={26} className="text-green-400" />
            </div>
            <h4 className="text-[16px] font-semibold text-white mb-1.5">Messages Queued!</h4>
            <p className="text-[13px] text-white/45 mb-6">Your messages are queued and will be delivered within 2 minutes.</p>

            <div className="flex justify-center gap-2.5 mb-6 flex-wrap">
              {result.queued?.length > 0 && (
                <span className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-green-500/15 border border-green-400/25 text-green-300 text-[12px] font-semibold">
                  <FiCheck size={11} /> {result.queued.length} queued
                </span>
              )}
              {result.skipped?.length > 0 && (
                <span className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-yellow-500/15 border border-yellow-400/25 text-yellow-300 text-[12px] font-semibold">
                  {result.skipped.length} already sent today
                </span>
              )}
              {result.errors?.length > 0 && (
                <span className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-red-500/15 border border-red-400/25 text-red-300 text-[12px] font-semibold">
                  <FiAlertCircle size={11} /> {result.errors.length} errors
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/15 px-8 py-2.5 text-sm text-white/70 hover:bg-white/10 transition"
            >
              Done
            </button>
          </div>
        )}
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
