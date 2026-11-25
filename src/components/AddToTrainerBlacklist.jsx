"use client";

import { useEffect, useRef, useState } from "react";
import { useNotification } from "@/context/NotificationContext";
import { FiAlertTriangle, FiShieldOff, FiXCircle } from "react-icons/fi";

export default function AddToTrainerBlacklist({
  open,
  onClose,
  trainerId = "",
  trainerName = "",
  defaultRemark = "",
  isBlacklisted = false,
  onSave,
}) {
  const [remark, setRemark] = useState(defaultRemark || "");
  const [enabled, setEnabled] = useState(Boolean(isBlacklisted));
  const [submitting, setSubmitting] = useState(false);
  const [savedData, setSavedData] = useState(null);
  const closeTimeoutRef = useRef(null);
  const notify = useNotification();

  useEffect(() => {
    if (open) {
      setRemark(defaultRemark || "");
      setEnabled(Boolean(isBlacklisted));
      setSavedData(null);
      if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    }
    return () => {
      if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    };
  }, [open, defaultRemark, isBlacklisted]);

  if (!open) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);

    if (!trainerId) {
      notify("error", "Missing trainer ID.");
      return;
    }

    if (enabled && !remark.trim()) {
      notify("error", "Remark is required when blacklisting.");
      return;
    }

    const payload = {
      trainerId,
      remark: remark.trim(),
      enable: enabled,
    };

    try {
      setSubmitting(true);
      const response = await fetch("/api/add_to_trainer_blacklist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "Unable to update trainer blacklist." );
      }

      const successMessage = data.message || (enabled ? "Trainer blacklisted" : "Trainer removed from blacklist");
      const blacklistData = { blacklisted: enabled, remark: enabled ? payload.remark : "" };
      setSavedData(blacklistData);
      notify("success", successMessage);
      if (onSave) onSave(blacklistData);
      if (onClose) onClose();
    } catch (error) {
      notify("error", error.message || "Unable to update trainer blacklist.", {
        frontendError: error.stack || error.toString(),
        backendError: error.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/70" aria-hidden />

      <div className="relative z-10 w-full max-w-lg rounded-3xl bg-[var(--custom-primary)] border border-white/10 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 pt-6 pb-3">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-white/40">Trainer</p>
            <h2 className="text-xl font-semibold text-white">Blacklist Status</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white rounded-full p-2 transition-colors"
            aria-label="Close blacklist dialog"
          >
            <span className="text-xl">×</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 pb-6 space-y-4">


          <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/80">
            <div className="flex justify-between py-1">
              <span className="text-white/60">Trainer ID</span>
              <span className="font-semibold text-white">{trainerId || "--"}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-white/60">Trainer Name</span>
              <span className="font-semibold text-white">{trainerName || "--"}</span>
            </div>
          </div>

          <label className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/80">
            <div className="flex items-center gap-2">
              {enabled ? <FiXCircle className="text-rose-300" size={18} /> : <FiShieldOff className="text-white/60" size={18} />}
              <div className="flex flex-col">
                <span className="text-xs uppercase tracking-wide text-white/50">Blacklist</span>
                <span className="text-white font-semibold">{enabled ? "Enabled" : "Disabled"}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEnabled((prev) => !prev)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
                enabled ? "bg-rose-500" : "bg-white/20"
              }`}
              aria-pressed={enabled}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white transition ${
                  enabled ? "translate-x-5" : "translate-x-1"
                }`}
              />
            </button>
          </label>

          <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
            <label htmlFor="remark" className="text-xs uppercase tracking-wide text-white/50">
              Remark
            </label>
            <textarea
              id="remark"
              name="remark"
              rows={3}
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              className="mt-2 w-full rounded-xl bg-black/20 border border-white/10 px-3 py-2 text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-white/30"
              placeholder="Add a brief note"
              maxLength={100}
            />
            <p className="mt-1 text-right text-xs text-white/50">{remark.length}/100</p>
          </div>

          <div className="flex flex-col md:flex-row md:justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full md:w-auto rounded-xl border border-white/20 px-5 py-3 text-white hover:bg-white/10 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="w-full md:w-auto rounded-xl bg-rose-500 text-white px-6 py-3 font-semibold hover:brightness-95 transition disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {submitting ? "Saving..." : enabled ? "Blacklist Trainer" : "Remove Blacklist"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
