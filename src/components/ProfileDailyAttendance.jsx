import { useEffect, useMemo, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { FiCalendar, FiDownload, FiEdit, FiPlus, FiTrash2, FiX } from "react-icons/fi";

const AddAttendance = dynamic(() => import("./AddAttendance"), { ssr: false });
const StaffAtteDelWarn = dynamic(() => import("./StaffAtteDelWarn"), { ssr: false });

const STATUS_STYLES = {
  "On Time": "text-green-200",
  "Late Entry": "text-yellow-200",
  Absent: "text-orange-200",
};

function StatusDot({ status }) {
  const color =
    status === "On Time" ? "bg-green-400" : status === "Late Entry" ? "bg-yellow-300" : "bg-orange-400";
  return <span className={`inline-block h-2.5 w-2.5 rounded-full shrink-0 ${color}`} />;
}

function parseTimeToMinutes(t) {
  if (!t) return null;
  const s = String(t).trim();
  if (!s || s === "-") return null;
  const parts = s.split(":");
  const hh = parseInt(parts[0], 10);
  const mm = parts[1] ? parseInt(parts[1], 10) : 0;
  if (Number.isNaN(hh) || Number.isNaN(mm)) return null;
  return hh * 60 + mm;
}

function formatDurationFromMinutes(minutes) {
  if (minutes == null) return null;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

function computeDurationHours(inTime, outTime, durationHours, durationFormatted) {
  if (durationFormatted && durationFormatted !== "-") return durationFormatted;
  if (typeof durationHours === "number" && !Number.isNaN(durationHours)) {
    const minutes = Math.round(durationHours * 60);
    return formatDurationFromMinutes(minutes) || "-";
  }
  const inMin = parseTimeToMinutes(inTime);
  const outMin = parseTimeToMinutes(outTime);
  if (inMin == null || outMin == null) return "-";
  let diff = outMin - inMin;
  if (diff < 0) diff += 24 * 60; // assume overnight
  return formatDurationFromMinutes(diff) || "-";
}

function AttendanceRow({ row, onEdit, onDelete }) {
  return (
    <div className="grid grid-cols-7 text-center items-center rounded-xl px-3 py-2.5 text-xs sm:text-sm text-white/80 hover:bg-white/5 transition">
      <span className="text-left truncate px-1">{row.date}</span>
      <span className="text-white/70 truncate px-1">{row.session || "-"}</span>
      <span className="text-white/70 truncate px-1">{row.in || "-"}</span>
      <span className="text-white/70 truncate px-1">{row.out || "-"}</span>
      <span className="text-white font-semibold truncate px-1">
        {computeDurationHours(row.in, row.out, row.duration_hours, row.duration)}
      </span>
      <div className="flex items-center justify-center gap-1.5 text-white/80 px-1">
        <StatusDot status={row.status} />
        <span className={`text-[11px] sm:text-xs font-semibold ${STATUS_STYLES[row.status] || "text-white/70"}`}>
          {row.status}
        </span>
      </div>
      <div className="flex items-center justify-center gap-1.5 px-1">
        <button
          type="button"
          aria-label="Edit attendance"
          className="rounded-full p-1.5 text-white/70 hover:text-white hover:bg-white/10 transition active:scale-90"
          onClick={() => onEdit(row)}
        >
          <FiEdit size={15} />
        </button>
        <button
          type="button"
          aria-label="Delete attendance"
          className="rounded-full p-1.5 text-red-400 hover:text-red-300 hover:bg-red-500/10 transition active:scale-90"
          title="Delete attendance"
          onClick={() => onDelete(row)}
        >
          <FiTrash2 size={15} />
        </button>
      </div>
    </div>
  );
}

export default function ProfileDailyAttendance({ membershipId = "", memberName = "" }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [openAdd, setOpenAdd] = useState(false);
  const [initialData, setInitialData] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");

  // Delete modal state
  const [deletingRow, setDeletingRow] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);

  const fetchAttendance = useCallback(async () => {
    if (!membershipId) return;
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/fetch_member_attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ membership_id: membershipId, month: selectedMonth }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Unable to fetch attendance");
      setRows(body.rows || []);
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to load");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [membershipId, selectedMonth]);

  useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  const parseRowToISO = (r) => {
    const d = String(r.date || "");
    const isoMatch = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    const dm = d.match(/^(\d{2})-(\d{2})-(\d{4})/);
    if (dm) return `${dm[3]}-${dm[2]}-${dm[1]}`;
    try {
      return new Date(d).toISOString().slice(0, 10);
    } catch (e) {
      return d;
    }
  };

  const filteredRows = useMemo(() => {
    if (!rows || rows.length === 0) return [];

    const result = rows.filter((r) => {
      if (selectedDate) {
        const rd = parseRowToISO(r);
        if (rd !== selectedDate) return false;
      }
      return true;
    });

    result.sort((a, b) => {
      const da = Date.parse(parseRowToISO(a)) || 0;
      const db = Date.parse(parseRowToISO(b)) || 0;
      return db - da;
    });

    return result;
  }, [rows, selectedDate]);

  const handleEdit = (row) => {
    setInitialData({
      obj_id: row.obj_id || null,
      membership_id: membershipId || row.membership_id,
      membership_plan_id: row.membership_plan_id || "",
      plan_name: row.plan_name || "",
      client: memberName || row.client || "",
      date: row.date,
      session: row.session === "-" ? "" : row.session,
      in: row.in === "-" ? "" : row.in,
      out: row.out === "-" ? "" : row.out,
      status: row.status,
      isEdit: true,
    });
    setOpenAdd(true);
  };

  const handleDelete = (row) => {
    setDeletingRow(row);
    setShowDeleteModal(true);
  };

  const handleAddNew = () => {
    setInitialData({
      membership_id: membershipId,
      client: memberName || "",
      date: "",
      session: "",
      in: "",
      out: "",
      status: "On Time",
      isEdit: false,
    });
    setOpenAdd(true);
  };

  const handleSaved = async (savedDate) => {
    if (!membershipId) return;
    let targetMonth = selectedMonth;
    if (savedDate) {
      const savedMonth = savedDate.slice(0, 7);
      if (savedMonth && savedMonth !== selectedMonth) {
        setSelectedMonth(savedMonth);
        targetMonth = savedMonth;
      }
      if (selectedDate && savedDate !== selectedDate) {
        setSelectedDate("");
      }
    }
    setLoading(true);
    try {
      const res = await fetch("/api/fetch_member_attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ membership_id: membershipId, month: targetMonth }),
      });
      const body = await res.json();
      if (res.ok) setRows(body.rows || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setOpenAdd(false);
      setInitialData(null);
    }
  };

  const handleDownload = async () => {
    if (!membershipId) return;
    try {
      setDownloading(true);
      const res = await fetch("/api/download_member_attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ membership_id: membershipId, month: selectedMonth }),
      });

      if (!res.ok) {
        const b = await res.text();
        throw new Error(b || "Failed to download");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${membershipId}-${selectedMonth}-attendance.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      console.error(e);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="glass rounded-3xl border border-white/10 p-4 sm:p-5 shadow-2xl">
      {/* Top Header: Overview & Status Legend */}
      <div className="mb-4 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="text-left w-full sm:w-auto">
          <p className="text-xs uppercase tracking-wider text-white/50">Overview</p>
          <h3 className="text-lg sm:text-xl font-semibold text-white">Attendance Logs</h3>
        </div>

        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2.5 sm:gap-3 text-xs text-white/60 w-full sm:w-auto">
          <span className="flex items-center gap-1.5"><StatusDot status="On Time" /> On Time</span>
          <span className="flex items-center gap-1.5"><StatusDot status="Late Entry" /> Late Entry</span>
          <span className="flex items-center gap-1.5"><StatusDot status="Absent" /> Absent</span>
        </div>
      </div>

      <p className="mb-3 text-xs text-left text-white/50">Logs synced from bio-metric device (Not Activated)</p>

      {/* Attendance Header & Filter / Action Controls */}
      <div className="mb-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="text-left">
            <p className="text-xs sm:text-sm text-white/70 uppercase tracking-wide font-medium">
              Attendance Records {filteredRows.length > 0 && <span className="text-white/40 normal-case ml-1">({filteredRows.length})</span>}
            </p>
          </div>
        </div>

        {/* Filter controls on first line, Add and Download buttons on the next line on mobile */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5">
          {/* Filters Group */}
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            {/* Month Select */}
            <select
              id="member-attendance-month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="flex-1 sm:flex-initial rounded-2xl border border-white/10 bg-white/5 text-white px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-white/30 cursor-pointer min-w-[110px]"
              aria-label="Select month"
            >
              {Array.from({ length: now.getMonth() + 1 }).map((_, i) => {
                const d = new Date(now.getFullYear(), i, 1);
                const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
                const label = d.toLocaleString("default", { month: "long" });
                return (
                  <option key={val} value={val} className="bg-neutral-900 text-white">
                    {label}
                  </option>
                );
              })}
            </select>

            {/* Date Filter */}
            <label
              className="flex flex-1 sm:flex-initial items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs sm:text-sm text-white/80 min-w-[130px] cursor-pointer"
              htmlFor="member-attendance-date-picker"
            >
              <FiCalendar className="text-white/60 shrink-0" size={15} />
              <input
                id="member-attendance-date-picker"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-white focus:outline-none w-full sm:w-32 text-xs sm:text-sm [color-scheme:dark]"
              />
              {selectedDate && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setSelectedDate("");
                  }}
                  className="text-white/40 hover:text-white transition p-0.5 shrink-0"
                  title="Clear date filter"
                  aria-label="Clear date filter"
                >
                  <FiX size={14} />
                </button>
              )}
            </label>
          </div>

          {/* Action Buttons: on the next line in mobile view, responsive & touch-friendly */}
          <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
            <button
              type="button"
              onClick={handleAddNew}
              className="flex-1 md:flex-initial flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 md:py-2 text-xs sm:text-sm font-semibold text-white transition hover:border-white/20 hover:bg-white/10 active:scale-95"
              aria-label="Add attendance"
              title="Add Attendance"
            >
              <FiPlus size={16} className="shrink-0 text-emerald-400" />
              <span>Add</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="flex-1 md:flex-initial flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 md:py-2 text-xs sm:text-sm font-semibold text-white transition hover:border-white/20 hover:bg-white/10 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
              aria-label="Download attendance PDF"
              title="Download Attendance PDF"
            >
              <FiDownload size={16} className="shrink-0 text-cyan-400" />
              <span>{downloading ? "Preparing..." : "Download"}</span>
            </button>
          </div>
        </div>
      </div>

      <p className="mb-3 text-xs text-left text-white/50">Logs synced from bio-metric device (Not Activated)</p>

      {loading && <p className="py-6 text-white/70 text-sm">Loading attendance records...</p>}
      {!loading && error && <p className="py-6 text-red-400 text-sm">{error}</p>}

      {!loading && !error && (
        <>
          {/* Mobile Card List View (< sm screens) */}
          <div className="sm:hidden space-y-2.5 max-h-96 overflow-y-auto hide-scrollbar text-left">
            {filteredRows.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-black/40 py-8 text-center text-xs text-white/50">
                No attendance records found for this period
              </div>
            ) : (
              filteredRows.map((row, idx) => (
                <div
                  key={`${row.date}-${row.status}-${row.in}-${row.session || ""}-${idx}`}
                  className="rounded-2xl border border-white/10 bg-black/40 p-3 text-left transition hover:border-white/20"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-white/5 pb-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white text-sm">{row.date}</span>
                      {row.session && row.session !== "-" && (
                        <span className="rounded-lg bg-white/10 px-2 py-0.5 text-[11px] text-white/70">
                          {row.session}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2 py-0.5">
                        <StatusDot status={row.status} />
                        <span className={`text-[11px] font-semibold ${STATUS_STYLES[row.status] || "text-white/70"}`}>
                          {row.status}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label="Edit attendance"
                        className="rounded-lg p-1.5 text-white/70 hover:text-white hover:bg-white/10 transition active:scale-90"
                        onClick={() => handleEdit(row)}
                      >
                        <FiEdit size={14} />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete attendance"
                        className="rounded-lg p-1.5 text-red-400 hover:text-red-300 hover:bg-red-500/10 transition active:scale-90"
                        title="Delete attendance"
                        onClick={() => handleDelete(row)}
                      >
                        <FiTrash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-white/[0.03] p-2 text-center text-xs">
                    <div>
                      <span className="block text-[10px] uppercase text-white/40 font-medium">Punch In</span>
                      <span className="font-medium text-white/90">{row.in || "-"}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase text-white/40 font-medium">Punch Out</span>
                      <span className="font-medium text-white/90">{row.out || "-"}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase text-white/40 font-medium">Duration</span>
                      <span className="font-semibold text-emerald-300">
                        {computeDurationHours(row.in, row.out, row.duration_hours, row.duration)}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop / Tablet Table View (>= sm screens) */}
          <div className="hidden sm:block hide-scrollbar overflow-x-auto">
            <div className="min-w-[646px] rounded-2xl border border-white/10 bg-black/40">
              <div className="grid grid-cols-7 text-center items-center rounded-t-2xl border-b border-white/10 px-3 py-2 text-xs uppercase tracking-wide text-white/50">
                <span className="text-left">Date</span>
                <span>Session</span>
                <span>Punch In</span>
                <span>Punch Out</span>
                <span>Duration</span>
                <span>Status</span>
                <span>Action</span>
              </div>
              <div className="divide-y divide-white/5 max-h-80 overflow-y-auto hide-scrollbar">
                {filteredRows.length === 0 ? (
                  <div className="py-10 text-center text-white/50 text-sm">
                    No attendance records found for this period
                  </div>
                ) : (
                  filteredRows.map((row, idx) => (
                    <AttendanceRow
                      key={`${row.date}-${row.status}-${row.in}-${row.session || ""}-${idx}`}
                      row={row}
                      onEdit={handleEdit}
                      onDelete={handleDelete}
                    />
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {openAdd && (
        <AddAttendance
          mode="client"
          membershipId={membershipId}
          memberName={memberName}
          initialData={initialData}
          isEdit={Boolean(initialData && initialData.isEdit === true)}
          onClose={() => {
            setOpenAdd(false);
            setInitialData(null);
          }}
          onSaved={handleSaved}
        />
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && deletingRow && (
        <StaffAtteDelWarn
          open={showDeleteModal}
          row={deletingRow}
          membershipId={membershipId}
          memberName={memberName}
          onClose={() => {
            setShowDeleteModal(false);
            setDeletingRow(null);
          }}
          onDeleted={() => {
            setShowDeleteModal(false);
            setDeletingRow(null);
            fetchAttendance();
          }}
        />
      )}
    </div>
  );
}
