"use client";

import { useState, useEffect, useRef } from "react";
import { FiEdit2, FiTrash2, FiClock } from "react-icons/fi";
import AddMemberLogModal from "./AddMemberLogModal";
import EditMemberLogModal from "./EditMemberLogModal";
import DeleteMemberLogModal from "./DeleteMemberLogModal";

const STATUS_STYLES = {
  "On Time": "text-green-400 bg-green-400/10 border-green-400/20",
  "Late Entry": "text-yellow-400 bg-yellow-400/10 border-yellow-400/20",
  Absent: "text-red-400 bg-red-400/10 border-red-400/20",
};

function StatusDot({ status }) {
  const color =
    status === "On Time" ? "bg-green-400" : status === "Late Entry" ? "bg-yellow-400" : "bg-red-400";
  return <span className={`inline-block h-2 w-2 rounded-full ${color} shadow-[0_0_8px_${color}]`} />;
}

export default function MembersAttendanceLog({
  logs = [],
  loading = false,
  isAppending = false,
  hasMore = false,
  onLoadMore,
  onRefresh,
}) {
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editLog, setEditLog] = useState(null);
  const [deleteLog, setDeleteLog] = useState(null);
  const sentinelRef = useRef(null);
  const scrollContainerRef = useRef(null);

  const handleContainerScroll = (e) => {
    if (!onLoadMore || loading || isAppending || !hasMore) return;
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    if (scrollTop + clientHeight >= scrollHeight - 150) {
      onLoadMore();
    }
  };

  useEffect(() => {
    if (!sentinelRef.current || !onLoadMore) return;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !loading && !isAppending && hasMore) {
            onLoadMore();
          }
        });
      },
      { root: scrollContainerRef.current, rootMargin: "150px", threshold: 0 }
    );

    obs.observe(sentinelRef.current);
    return () => obs.disconnect();
  }, [onLoadMore, loading, isAppending, hasMore]);

  useEffect(() => {
    if (!onLoadMore) return;
    const handleScroll = () => {
      if (loading || isAppending || !hasMore) return;
      const scrollHeight = document.documentElement.scrollHeight;
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const clientHeight = window.innerHeight || document.documentElement.clientHeight;
      if (scrollTop + clientHeight >= scrollHeight - 250) {
        onLoadMore();
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [onLoadMore, loading, isAppending, hasMore]);

  // Compute duration helper
  const computeDuration = (inTime, outTime) => {
    if (!inTime || !outTime || inTime === "-" || outTime === "-") return "-";

    // Parse time strings (assuming HH:MM format)
    const parseTime = (t) => {
      const match = String(t).match(/^(\d{1,2}):(\d{2})/);
      if (!match) return null;
      let h = parseInt(match[1], 10);
      let m = parseInt(match[2], 10);
      if (t.toLowerCase().includes('pm') && h < 12) h += 12;
      if (t.toLowerCase().includes('am') && h === 12) h = 0;
      return h * 60 + m;
    };

    const inMin = parseTime(inTime);
    const outMin = parseTime(outTime);

    if (inMin === null || outMin === null) return "-";

    let diff = outMin - inMin;
    if (diff < 0) diff += 24 * 60; // overnight

    const h = Math.floor(diff / 60);
    const m = Math.round(diff % 60);
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
  };

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-white">Member Attendance Logs</h2>
          <p className="text-sm text-white/50">Manage daily attendance records</p>
        </div>
        <button
          onClick={() => setAddModalOpen(true)}
          className="rounded-xl bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_20px_-10px_rgba(124,58,237,0.8)] hover:bg-[var(--primary-light)] transition-all flex items-center gap-2"
        >
          <span className="text-lg leading-none">+</span> Add Record
        </button>
      </div>

      <div className="glass rounded-3xl border border-white/10 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.6)] overflow-hidden">
        <div className="overflow-x-auto hide-scrollbar" style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}>
          <div className="min-w-[800px] lg:min-w-[1000px]">
            {/* Table Header */}
            <div className="grid grid-cols-8 gap-4 items-center border-b border-white/10 bg-black/40 px-3 md:px-6 py-3 md:py-4 text-[10px] md:text-xs font-semibold uppercase tracking-wider text-white/50">
              <div className="truncate">Member</div>
              <div className="truncate">Date</div>
              <div className="truncate">Session</div>
              <div className="truncate">Punch In</div>
              <div className="truncate">Punch Out</div>
              <div className="truncate text-center">Duration</div>
              <div className="truncate">Status</div>
              <div className="truncate text-right">Actions</div>
            </div>

            {/* Table Body */}
            <div
              ref={scrollContainerRef}
              onScroll={handleContainerScroll}
              className="divide-y divide-white/5 bg-[#16161a]/40 max-h-[600px] overflow-y-auto hide-scrollbar [&::-webkit-scrollbar]:hidden"
              style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
            >
              {loading ? (
                <div className="flex flex-col items-center justify-center py-16 text-white/60">
                  <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-white/10 border-t-[var(--primary)] mb-4 shadow-[0_0_15px_rgba(124,58,237,0.3)]"></div>
                  <p className="text-sm font-medium animate-pulse tracking-wide">Loading Members Log...</p>
                </div>
              ) : logs.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-white/40">
                  <FiClock className="text-4xl mb-3 opacity-20" />
                  <p>No attendance records found.</p>
                </div>
              ) : (
                logs.map((log) => {
                  const numericStatus = Number(log.status);
                  const statusLabel =
                    log.statusStr ||
                    (numericStatus === 1 ? "On Time" : numericStatus === 2 ? "Late Entry" : "Absent");

                  return (
                    <div
                      key={log.obj_id}
                      className="grid grid-cols-8 gap-4 items-center px-3 md:px-6 py-3 md:py-4 text-xs md:text-sm transition-colors hover:bg-white/5"
                    >
                      <div className="flex flex-col truncate">
                        <span className="font-semibold text-white/90 truncate">{log.client || "Unknown"}</span>
                        <span className="text-xs text-white/40 truncate">{log.membership_id}</span>
                      </div>
                      <div className="text-white/70 truncate">
                        {log.formattedDate || log.date}
                      </div>
                      <div className="text-white/70 truncate">
                        {log.shift || log.session || "-"}
                      </div>
                      <div className="text-white/70 flex items-center truncate">
                        <span className="text-[10px] text-green-400/70 uppercase w-5 hidden lg:inline shrink-0">In:</span>
                        <span className="truncate">{log.punch_in || "-"}</span>
                      </div>
                      <div className="text-white/70 flex items-center truncate">
                        <span className="text-[10px] text-orange-400/70 uppercase w-6 hidden lg:inline shrink-0">Out:</span>
                        <span className="truncate">{log.punch_out || "-"}</span>
                      </div>
                      <div className="text-center font-medium text-white/90 truncate">
                        {computeDuration(log.punch_in, log.punch_out)}
                      </div>
                      <div className="flex items-center truncate">
                        <div className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs font-semibold truncate ${STATUS_STYLES[statusLabel] || "text-white/60 bg-white/5 border-white/10"}`}>
                          <div className="shrink-0"><StatusDot status={statusLabel} /></div>
                          <span className="truncate">{statusLabel || "Unknown"}</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setEditLog(log)}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5 text-white/60 transition-all hover:bg-[var(--primary)] hover:text-white"
                          title="Edit Record"
                        >
                          <FiEdit2 className="text-sm" />
                        </button>
                        <button
                          onClick={() => setDeleteLog(log)}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5 text-white/60 transition-all hover:bg-red-500 hover:text-white"
                          title="Delete Record"
                        >
                          <FiTrash2 className="text-sm" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={sentinelRef} className="h-1 w-full" />
            </div>
          </div>
        </div>
      </div>

      {isAppending && (
        <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
          <div className="flex flex-col items-center justify-center gap-4 px-10 py-7 rounded-3xl bg-gray-950/85 border border-white/15 backdrop-blur-xl shadow-2xl">
            <span className="inline-block h-11 w-11 border-[3px] border-white/15 border-t-purple-400 rounded-full animate-spin" aria-hidden />
            <span className="text-[15px] font-semibold text-white/80 tracking-wide">Loading more data...</span>
          </div>
        </div>
      )}

      {addModalOpen && (
        <AddMemberLogModal
          onClose={() => setAddModalOpen(false)}
          onSaved={onRefresh}
        />
      )}
      {editLog && (
        <EditMemberLogModal
          log={editLog}
          onClose={() => setEditLog(null)}
          onSaved={onRefresh}
        />
      )}
      {deleteLog && (
        <DeleteMemberLogModal
          log={deleteLog}
          onClose={() => setDeleteLog(null)}
          onDeleted={onRefresh}
        />
      )}
    </div>
  );
}
