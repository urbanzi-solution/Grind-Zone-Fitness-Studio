"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FiAlertTriangle, FiTrash2 } from "react-icons/fi";
import { useNotification } from "@/context/NotificationContext";

export default function DeleteTrainerConfirmation({
  open,
  onClose,
  trainerId = "",
  trainerName = "",
  onDeleted,
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const redirectTimeoutRef = useRef(null);
  const notify = useNotification();

  useEffect(() => {
    if (open) {
      if (redirectTimeoutRef.current) {
        clearTimeout(redirectTimeoutRef.current);
      }
    }
    return () => {
      if (redirectTimeoutRef.current) {
        clearTimeout(redirectTimeoutRef.current);
      }
    };
  }, [open]);

  if (!open) return null;

  const handleDelete = async () => {
    if (!trainerId) {
      notify("error", "Missing trainer ID.");
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/delete_trainer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ trainerId }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.error || "Unable to delete trainer." );
      }

      notify("success", "Trainer deleted.");
      if (onDeleted) onDeleted();
      if (onClose) onClose();
      router.push("/Trainers");
    } catch (error) {
      notify("error", error.message || "Unable to delete trainer.", {
        frontendError: error.stack || error.toString(),
        backendError: error.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/70" aria-hidden onClick={onClose} />

      <div className="relative z-10 w-full max-w-lg rounded-3xl bg-[var(--custom-primary)] border border-white/10 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 pt-6 pb-3">
          <div className="flex items-center gap-2 text-red-200">
            <FiAlertTriangle size={18} />
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-red-200/70">Delete Trainer</p>
              <h2 className="text-xl font-semibold text-white">This action cannot be undone</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white rounded-full p-2 transition-colors"
            aria-label="Close delete confirmation"
          >
            <span className="text-xl">×</span>
          </button>
        </div>

        <div className="px-6 pb-6 space-y-4">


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

          <p className="text-sm text-white/70">
            Deleting this trainer will remove their record from the system. This cannot be undone. Continue?
          </p>

          <div className="flex flex-col md:flex-row md:justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full md:w-auto rounded-xl border border-white/20 px-5 py-3 text-white hover:bg-white/10 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={submitting}
              className="w-full md:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 text-white px-6 py-3 font-semibold hover:brightness-95 transition disabled:opacity-70 disabled:cursor-not-allowed"
            >
              <FiTrash2 size={16} />
              {submitting ? "Deleting..." : "Delete"}
            </button>
          </div>
        </div>
      </div>

    </div>
  );
}
