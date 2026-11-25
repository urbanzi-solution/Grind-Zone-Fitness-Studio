import { useState } from "react";
import { FiAlertTriangle, FiTrash2 } from "react-icons/fi";
import { useNotification } from "@/context/NotificationContext";

export default function DeleteMemberLogModal({ log, onClose, onDeleted }) {
  const [loading, setLoading] = useState(false);
  const notify = useNotification();

  const handleDelete = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/member_attendance_log?obj_id=${log.obj_id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Failed to delete attendance log");

      notify("success", "Attendance log deleted successfully");
      onDeleted && onDeleted();
      onClose && onClose();
    } catch (error) {
      console.error(error);
      notify("error", error.message || "Failed to delete log");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden />

      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-[var(--card-dark)] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.8)] glass">
        
        {/* Glowing top accent */}
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-500/0 via-red-500/80 to-red-500/0"></div>

        <div className="p-6 md:p-8 flex flex-col items-center text-center">
          <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-red-500/10 border border-red-500/20 shadow-[0_0_30px_rgba(239,68,68,0.2)]">
            <FiAlertTriangle className="text-4xl text-red-400" />
          </div>

          <h3 className="mb-2 text-2xl font-bold text-white">Delete Log?</h3>
          <p className="mb-8 text-sm text-white/60">
            Are you sure you want to delete the attendance log for <span className="font-semibold text-white/80">{log.client || log.membership_id}</span> on <span className="font-semibold text-white/80">{log.formattedDate || log.date}</span>? This action cannot be undone.
          </p>

          <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <button
              onClick={onClose}
              disabled={loading}
              className="flex-1 rounded-xl border border-white/10 bg-white/5 py-3.5 text-sm font-semibold text-white/80 transition-all hover:bg-white/10 hover:text-white"
            >
              Cancel
            </button>
            <button
              onClick={handleDelete}
              disabled={loading}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-500 py-3.5 text-sm font-bold text-white shadow-[0_10px_20px_-10px_rgba(239,68,68,0.6)] transition-all hover:bg-red-400 active:scale-95 disabled:opacity-70"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"></div>
                  Deleting...
                </span>
              ) : (
                <>
                  <FiTrash2 className="text-lg" />
                  Delete
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
