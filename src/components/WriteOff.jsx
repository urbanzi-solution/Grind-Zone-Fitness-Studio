"use client";

import React from "react";

export default function WriteOff({ open, onClose, onConfirm, planName = "" , submitting = false }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/60" aria-hidden onClick={onClose} />

      <div className="relative z-10 w-full max-w-lg rounded-2xl bg-[var(--custom-primary)] p-6 text-white border border-white/10">
        <h3 className="text-lg font-semibold">Confirm Write Off</h3>
        <p className="mt-3 text-sm text-white/80">Are you sure you want to write off the outstanding amount for <strong>{planName}</strong>? This action cannot be undone.</p>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/20 px-4 py-2 text-white hover:bg-white/5"
            disabled={submitting}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-xl bg-red-600 px-4 py-2 text-white font-semibold hover:brightness-95"
            disabled={submitting}
          >
            {submitting ? "Processing..." : "Confirm Write Off"}
          </button>
        </div>
      </div>
    </div>
  );
}
