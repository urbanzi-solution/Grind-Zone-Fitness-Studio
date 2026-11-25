import { useState, useEffect, useMemo, useCallback } from "react";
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

function AttendanceRow({ row, isPt, onEdit, onDelete }) {
  return (
    <div className={`grid ${isPt ? 'grid-cols-9' : 'grid-cols-7'} text-center items-center rounded-xl px-3 py-2.5 text-xs sm:text-sm text-white/80 hover:bg-white/5 transition`}>
      {isPt && <span className="text-white/80 font-medium truncate px-1">{row.client || '-'}</span>}
      {isPt && <span className="text-white/70 truncate px-1">{row.membership_id || '-'}</span>}
      <span className="truncate px-1">{row.date}</span>
      <span className="text-white/70 truncate px-1">{row.session || "-"}</span>
      <span className="text-white/70 truncate px-1">{row.in}</span>
      <span className="text-white/70 truncate px-1">{row.out}</span>
      <span className="text-white font-semibold truncate px-1">{computeDurationHours(row.in, row.out, row.duration_hours, row.duration)}</span>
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
          onClick={() => {
            if (typeof onEdit === 'function') onEdit(row);
          }}
        >
          <FiEdit size={15} />
        </button>
        {!isPt && (
          <button
            type="button"
            aria-label="Delete attendance"
            className="rounded-full p-1.5 text-red-400 hover:text-red-300 hover:bg-red-500/10 transition active:scale-90"
            title="Delete attendance"
            onClick={() => {
              if (typeof onDelete === 'function') onDelete(row);
            }}
          >
            <FiTrash2 size={15} />
          </button>
        )}
      </div>
    </div>
  );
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
  if (durationFormatted && durationFormatted !== '-') return durationFormatted;
  if (typeof durationHours === 'number' && !Number.isNaN(durationHours)) {
    const minutes = Math.round(durationHours * 60);
    return formatDurationFromMinutes(minutes) || '-';
  }
  const inMin = parseTimeToMinutes(inTime);
  const outMin = parseTimeToMinutes(outTime);
  if (inMin == null || outMin == null) return "-";
  let diff = outMin - inMin;
  if (diff < 0) diff += 24 * 60; // assume overnight
  return formatDurationFromMinutes(diff) || '-';
}

export default function TrainerProfileAttendance({ attendance, trainerId }) {
  const [activeTab, setActiveTab] = useState("trainer");
  // start with no date selected so table shows all logs
  const [selectedDate, setSelectedDate] = useState("");
  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);

  const [fetchedRows, setFetchedRows] = useState([]);
  const [members, setMembers] = useState([]); // for PT client select
  const [selectedClient, setSelectedClient] = useState("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [modalMode, setModalMode] = useState("trainer"); // 'trainer' or 'client'
  const [editingRow, setEditingRow] = useState(null);
  const [downloading, setDownloading] = useState(false);

  // Delete modal state
  const [deletingRow, setDeletingRow] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // component relies entirely on API responses; no static fallback data

  useEffect(() => {
    // fetch members list when PT tab activated
    const fetchMembers = async () => {
      if (!trainerId) return;
      try {
        const res = await fetch("/api/fetch_client_attendance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ trainerId, listMembers: true }),
        });
        if (res.ok) {
          const body = await res.json();
          setMembers(body.members || []);
        }
      } catch (e) {
        console.error(e);
      }
    };

    if (activeTab === "pt") fetchMembers();
  }, [activeTab, trainerId]);

  const fetchAttendance = useCallback(async () => {
    if (!trainerId) return;
    try {
      if (activeTab === "trainer") {
        const payload = { trainerId, month: selectedMonth };
        // prefer exact date if selected (still send month for server-side), otherwise send month
        if (selectedDate) payload.date = selectedDate;
        const res = await fetch("/api/fetch_trainer_attendance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const body = await res.json();
          setFetchedRows(body.rows || []);
          return;
        }
      } else {
        const payload = { trainerId, membership_id: selectedClient || "all", month: selectedMonth };
        if (selectedDate) payload.date = selectedDate;
        const res = await fetch("/api/fetch_client_attendance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const body = await res.json();
          setFetchedRows(body.rows || []);
          setMembers(body.members || []);
          return;
        }
      }
    } catch (e) {
      console.error(e);
    }
    // on error, clear rows to avoid showing stale static data
    setFetchedRows([]);
  }, [activeTab, selectedDate, selectedClient, trainerId, selectedMonth]);

  useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  // format for display in select
  const clientOptions = [{ membership_id: "all", member_name: "All Members" }, ...members];

  const filteredRows = useMemo(() => {
    if (!fetchedRows || fetchedRows.length === 0) return [];

    // parse row date into ISO yyyy-mm-dd for comparisons and sorting
    const parseRowToISO = (r) => {
      const d = String(r.date || "");
      // if already ISO-like YYYY-MM-DD
      const isoMatch = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
      // if dd-mm-yyyy
      const dm = d.match(/^(\d{2})-(\d{2})-(\d{4})/);
      if (dm) return `${dm[3]}-${dm[2]}-${dm[1]}`;
      // fallback try Date parse
      try {
        return new Date(d).toISOString().slice(0, 10);
      } catch (e) {
        return d;
      }
    };

    const result = fetchedRows.filter((r) => {
      // filter by selected date (if provided)
      if (selectedDate) {
        const rd = parseRowToISO(r);
        if (rd !== selectedDate) return false;
      }

      // when in PT tab, optionally filter by selected client
      if (activeTab === "pt" && selectedClient && selectedClient !== "all") {
        const matchMembership = String(r.membership_id || "") === String(selectedClient);
        const matchClient = String(r.client || "") === String(selectedClient);
        if (!matchMembership && !matchClient) return false;
      }

      return true;
    });

    // sort descending by date so latest records appear first
    result.sort((a, b) => {
      const da = Date.parse(parseRowToISO(a)) || 0;
      const db = Date.parse(parseRowToISO(b)) || 0;
      return db - da;
    });

    return result;
  }, [fetchedRows, selectedDate, selectedClient, activeTab]);

  const handleEdit = (row) => {
    // determine mode based on activeTab
    const mode = activeTab === 'pt' ? 'client' : 'trainer';
    setModalMode(mode);
    setEditingRow(row);
    setShowAddModal(true);
  };

  const handleDelete = (row) => {
    setDeletingRow(row);
    setShowDeleteModal(true);
  };

  const handleAddNew = (mode) => {
    const targetMode = mode || (activeTab === 'pt' ? 'client' : 'trainer');
    setModalMode(targetMode);
    setEditingRow(null);
    setShowAddModal(true);
  };

  const handleDownload = async () => {
    try {
      setDownloading(true);
      const payload = { mode: activeTab === 'pt' ? 'client' : 'trainer', trainerId, month: selectedMonth };
      if (selectedDate) payload.date = selectedDate;
      if (activeTab === 'pt' && selectedClient && selectedClient !== 'all') payload.membership_id = selectedClient;
      const res = await fetch('/api/download_trainer_client_atten', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const t = await res.text();
        throw new Error(t || 'Failed to download');
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const filename = `attendance-${payload.mode}-${trainerId}-${payload.month || payload.date}.pdf`;
      a.download = filename;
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
    <div className="glass rounded-2xl sm:rounded-3xl border text-center border-white/10 p-3 sm:p-5 shadow-2xl">
      {/* Top Header: Tab Switcher & Status Legend */}
      <div className="mb-4 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="w-full sm:w-auto flex items-center justify-center gap-1 rounded-full border border-white/10 bg-white/5 p-1 text-xs sm:text-sm text-white/70">
          <button
            type="button"
            className={`flex-1 sm:flex-initial rounded-full px-3.5 sm:px-4 py-2 font-semibold transition ${activeTab === "trainer" ? "bg-white/15 text-white shadow-sm" : "text-white/60 hover:text-white/80"
              }`}
            onClick={() => setActiveTab("trainer")}
          >
            Trainer Attendance
          </button>
          <button
            type="button"
            className={`flex-1 sm:flex-initial rounded-full px-3.5 sm:px-4 py-2 font-semibold transition ${activeTab === "pt" ? "bg-white/15 text-white shadow-sm" : "text-white/60 hover:text-white/80"
              }`}
            onClick={() => setActiveTab("pt")}
          >
            PT Sessions
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2.5 sm:gap-3 text-xs text-white/60 w-full sm:w-auto">
          <span className="flex items-center gap-1.5"><StatusDot status="On Time" /> On Time</span>
          <span className="flex items-center gap-1.5"><StatusDot status="Late Entry" /> Late Entry</span>
          <span className="flex items-center gap-1.5"><StatusDot status="Absent" /> Absent</span>
        </div>
      </div>

      <p className="mb-3 text-xs text-white/50 text-left">Logs synced from bio-metric device (Not Activated)</p>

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
            {/* Month Selector */}
            <select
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

            {/* Date Picker */}
            <label
              className="flex flex-1 sm:flex-initial items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs sm:text-sm text-white/80 min-w-[130px] cursor-pointer"
              htmlFor="attendance-date-picker"
            >
              <FiCalendar className="text-white/60 shrink-0" size={15} />
              <input
                id="attendance-date-picker"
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

            {/* PT Client Select */}
            {activeTab === "pt" && (
              <select
                id="attendance-client-select"
                name="client"
                value={selectedClient}
                onChange={(e) => setSelectedClient(e.target.value)}
                className="w-full sm:w-auto flex-1 sm:flex-initial rounded-2xl border border-white/10 bg-white/5 text-white px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-white/30 cursor-pointer min-w-[120px]"
                aria-label="Select client"
              >
                {clientOptions.map((c) => (
                  <option key={c.membership_id} className="bg-neutral-900 text-white" value={c.membership_id}>
                    {c.member_name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Action Buttons: on the next line in mobile view, responsive & touch-friendly */}
          <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
            <button
              type="button"
              onClick={() => handleAddNew()}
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

      {/* Mobile Card List View (< sm screens) */}
      <div className="sm:hidden space-y-2.5 max-h-96 overflow-y-auto hide-scrollbar text-left">
        {filteredRows.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-black/40 py-8 text-center text-xs text-white/50">
            No attendance records found for this period
          </div>
        ) : (
          filteredRows.map((row, idx) => (
            <div
              key={`${row.date}-${row.status}-${row.in}-${row.session || ""}-${row.membership_id || ""}-${idx}`}
              className="rounded-2xl border border-white/10 bg-black/40 p-3 text-left transition hover:border-white/20"
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/5 pb-2 mb-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white text-sm">{row.date}</span>
                  {row.session && (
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
                  {activeTab === "trainer" && (
                    <button
                      type="button"
                      aria-label="Delete attendance"
                      className="rounded-lg p-1.5 text-red-400 hover:text-red-300 hover:bg-red-500/10 transition active:scale-90"
                      title="Delete attendance"
                      onClick={() => handleDelete(row)}
                    >
                      <FiTrash2 size={14} />
                    </button>
                  )}
                </div>
              </div>

              {activeTab === "pt" && (
                <div className="mb-2 flex items-center justify-between text-xs text-white/80">
                  <span>Client: <span className="font-medium text-white">{row.client || "-"}</span></span>
                  <span className="text-white/60">ID: {row.membership_id || "-"}</span>
                </div>
              )}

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
        <div className={`${activeTab === 'pt' ? 'min-w-[980px]' : 'min-w-[646px]'} rounded-2xl border border-white/10 bg-black/40`}>
          <div className={`grid ${activeTab === 'pt' ? 'grid-cols-9' : 'grid-cols-7'} text-center items-center rounded-t-2xl border-b border-white/10 px-3 py-2 text-xs uppercase tracking-wide text-white/50`}>
            {activeTab === 'pt' && <span>Client</span>}
            {activeTab === 'pt' && <span>Membership ID</span>}
            <span>Date</span>
            <span>Session</span>
            <span>Punch In</span>
            <span>Punch Out</span>
            <span>Duration</span>
            <span>Status</span>
            <span>Action</span>
          </div>

          <div className="divide-y divide-white/5 max-h-72 overflow-y-auto hide-scrollbar">
            {filteredRows.length === 0 ? (
              <div className="py-10 text-center text-white/50 text-sm">
                No attendance records found for this period
              </div>
            ) : (
              filteredRows.map((row, idx) => (
                <AttendanceRow
                  key={`${row.date}-${row.status}-${row.in}-${row.session || ""}-${row.membership_id || ""}-${idx}`}
                  row={row}
                  isPt={activeTab === 'pt'}
                  onEdit={() => handleEdit(row)}
                  onDelete={() => handleDelete(row)}
                />
              ))
            )}
          </div>
        </div>
      </div>

      {showAddModal && (
        <AddAttendance
          mode={modalMode}
          trainerId={trainerId}
          initialData={editingRow}
          onClose={() => {
            setShowAddModal(false);
            setEditingRow(null);
          }}
          onSaved={(savedDate) => {
            setShowAddModal(false);
            setEditingRow(null);
            if (savedDate) {
              const savedMonth = savedDate.slice(0, 7);
              if (savedMonth && savedMonth !== selectedMonth) {
                setSelectedMonth(savedMonth);
              }
              if (selectedDate && savedDate !== selectedDate) {
                setSelectedDate("");
              }
            }
            // refresh rows after saving
            (async () => {
              try {
                const targetMonth = (savedDate && savedDate.slice(0, 7)) || selectedMonth;
                const payload = { trainerId, month: targetMonth };
                const url = modalMode === 'trainer' ? '/api/fetch_trainer_attendance' : '/api/fetch_client_attendance';
                const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
                if (res.ok) {
                  const body = await res.json();
                  setFetchedRows(body.rows || []);
                  if (body.members) setMembers(body.members || []);
                }
              } catch (e) {
                console.error(e);
              }
            })();
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && deletingRow && (
        <StaffAtteDelWarn
          open={showDeleteModal}
          row={deletingRow}
          trainerId={trainerId}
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
