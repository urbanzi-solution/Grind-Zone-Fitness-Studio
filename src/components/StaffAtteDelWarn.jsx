"use client";

import { useState } from "react";
import { FiAlertTriangle, FiTrash2 } from "react-icons/fi";
import { useNotification } from "@/context/NotificationContext";

export default function StaffAtteDelWarn({
  open = true,
  row,
  trainerId,
  membershipId,
  memberName,
  apiEndpoint,
  onClose,
  onDeleted,
}) {
  const [loading, setLoading] = useState(false);
  const notify = useNotification();

  if (open === false || !row) return null;

  const isMember = Boolean(membershipId || row?.membership_id || apiEndpoint?.includes("member"));
  const targetEndpoint =
    apiEndpoint || (isMember ? "/api/delete_member_attendance" : "/api/delete_staff_attendance");

  const handleDelete = async () => {
    setLoading(true);
    try {
      const payload = isMember
        ? {
            membership_id: membershipId || row.membership_id,
            obj_id: row.obj_id || null,
            date: row.raw_date || row.iso_date || row.date,
            shift: row.shift || (row.session && row.session !== "-" ? row.session : ""),
          }
        : {
            trainer_id: trainerId || row.trainer_id,
            obj_id: row.obj_id || null,
            date: row.raw_date || row.iso_date || row.date,
            shift: row.shift || (row.session && row.session !== "-" ? row.session : ""),
          };

      const res = await fetch(targetEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || "Failed to delete attendance record");
      }

      notify("success", body.message || "Attendance record deleted successfully");
      if (typeof onDeleted === "function") onDeleted(row);
      if (typeof onClose === "function") onClose();
    } catch (error) {
      console.error("StaffAtteDelWarn error:", error);
      notify("error", error.message || "Failed to delete attendance record");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/75 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Dialog */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-attendance-title"
        className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-[var(--card-dark,#121212)] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.8)] glass"
      >
        {/* Top red accent glow */}
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-500/0 via-red-500/80 to-red-500/0" />

        <div className="p-6 sm:p-8 flex flex-col items-center text-center">
          {/* Warning Icon Container */}
          <div className="mb-5 flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full bg-red-500/10 border border-red-500/20 shadow-[0_0_30px_rgba(239,68,68,0.2)]">
            <FiAlertTriangle className="text-3xl sm:text-4xl text-red-400" />
          </div>

          <h3 id="delete-attendance-title" className="mb-2 text-xl sm:text-2xl font-bold text-white">
            Delete {isMember ? "Member" : "Staff"} Attendance?
          </h3>
          <p className="mb-5 text-xs sm:text-sm text-white/60">
            Are you sure you want to delete this {isMember ? "member" : "staff"} attendance record? This action cannot be undone.
          </p>

          {/* Record Details Summary */}
          <div className="w-full mb-6 rounded-2xl border border-white/10 bg-white/5 p-3.5 sm:p-4 text-left text-xs sm:text-sm space-y-2">
            {isMember ? (
              <>
                <div className="flex justify-between items-center py-0.5 border-b border-white/5">
                  <span className="text-white/50">Membership ID</span>
                  <span className="font-semibold text-white">
                    {membershipId || row.membership_id || "-"}
                  </span>
                </div>
                {(memberName || row.client) && (
                  <div className="flex justify-between items-center py-0.5 border-b border-white/5">
                    <span className="text-white/50">Member Name</span>
                    <span className="font-semibold text-white">
                      {memberName || row.client}
                    </span>
                  </div>
                )}
              </>
            ) : (
              <div className="flex justify-between items-center py-0.5 border-b border-white/5">
                <span className="text-white/50">Staff ID</span>
                <span className="font-semibold text-white">{trainerId || row.trainer_id || "-"}</span>
              </div>
            )}

            <div className="flex justify-between items-center py-0.5 border-b border-white/5">
              <span className="text-white/50">Date</span>
              <span className="font-semibold text-white">{row.date || "-"}</span>
            </div>
            {row.session && row.session !== "-" && (
              <div className="flex justify-between items-center py-0.5 border-b border-white/5">
                <span className="text-white/50">Shift / Session</span>
                <span className="font-semibold text-white">{row.session}</span>
              </div>
            )}
            <div className="flex justify-between items-center py-0.5 border-b border-white/5">
              <span className="text-white/50">Punch In / Out</span>
              <span className="font-semibold text-white">
                {row.in || "-"} / {row.out || "-"}
              </span>
            </div>
            <div className="flex justify-between items-center py-0.5">
              <span className="text-white/50">Status</span>
              <span className="font-semibold text-white">{row.status || "-"}</span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex-1 rounded-xl border border-white/10 bg-white/5 py-3 text-xs sm:text-sm font-semibold text-white/80 transition-all hover:bg-white/10 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={loading}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-500 py-3 text-xs sm:text-sm font-bold text-white shadow-[0_10px_20px_-10px_rgba(239,68,68,0.6)] transition-all hover:bg-red-400 active:scale-95 disabled:opacity-70 cursor-pointer"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Deleting...
                </span>
              ) : (
                <>
                  <FiTrash2 className="text-base" />
                  Confirm Delete
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
