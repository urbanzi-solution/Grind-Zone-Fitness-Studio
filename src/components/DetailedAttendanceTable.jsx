import { useMemo } from "react";

const STATUS_STYLES = {
  "On Time": "text-green-200",
  "Late Entry": "text-yellow-200",
  Absent: "text-orange-200",
};

const defaultAttendance = {
  general: [
    { trainer: "Alex Johnson", date: "May 15, 2024", in: "05:45 AM", out: "02:15 PM", duration: "8h 30m", status: "On Time" },
    { trainer: "Nina Roy", date: "May 14, 2024", in: "06:02 AM", out: "02:05 PM", duration: "8h 03m", status: "Late Entry" },
    { trainer: "Sam Patel", date: "May 13, 2024", in: "05:50 AM", out: "02:00 PM", duration: "8h 10m", status: "On Time" },
    { trainer: "Maria Lee", date: "May 12, 2024", in: "05:40 AM", out: "02:00 PM", duration: "8h 20m", status: "On Time" },
    { trainer: "Alex Johnson", date: "May 11, 2024", in: "05:50 AM", out: "02:00 PM", duration: "8h 10m", status: "On Time" },
    { trainer: "Alex Johnson", date: "May 10, 2024", in: "-", out: "-", duration: "-", status: "Absent" },
  ],
  pt: [
    { trainer: "Sam Patel", date: "May 15, 2024", in: "06:30 AM", out: "11:30 AM", duration: "5h 00m", status: "On Time" },
    { trainer: "Alex Johnson", date: "May 14, 2024", in: "06:45 AM", out: "11:20 AM", duration: "4h 35m", status: "Late Entry" },
    { trainer: "Maria Lee", date: "May 13, 2024", in: "06:20 AM", out: "11:15 AM", duration: "4h 55m", status: "On Time" },
    { trainer: "Nina Roy", date: "May 12, 2024", in: "-", out: "-", duration: "-", status: "Absent" },
    { trainer: "Alex Johnson", date: "May 11, 2024", in: "06:15 AM", out: "11:45 AM", duration: "5h 30m", status: "On Time" },
    { trainer: "Sam Patel", date: "May 10, 2024", in: "06:10 AM", out: "11:10 AM", duration: "5h 00m", status: "On Time" },
  ],
};

function StatusDot({ status }) {
  const color =
    status === "On Time" ? "bg-green-400" : status === "Late Entry" ? "bg-yellow-300" : "bg-orange-400";
  return <span className={`inline-block h-2.5 w-2.5 rounded-full ${color}`} />;
}

function AttendanceRow({ row }) {
  return (
    <div className="grid grid-cols-6 items-center rounded-xl px-3 py-2 text-sm text-white/80 hover:bg-white/5">
      <span className="text-white/70">{row.trainer || "-"}</span>
      <span>{row.date}</span>
      <span className="text-white/70">{row.in}</span>
      <span className="text-white/70">{row.out}</span>
      <span className="text-white font-semibold">{row.duration}</span>
      <div className="flex items-center gap-2 text-white/80">
        <StatusDot status={row.status} />
        <span className={`text-xs font-semibold ${STATUS_STYLES[row.status] || "text-white/70"}`}>
          {row.status}
        </span>
      </div>
    </div>
  );
}

function parseDate(value) {
  if (!value || value === "-") return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseTimeToMinutes(value) {
  if (!value || value === "-") return null;
  const normalized = value.trim().toLowerCase();
  const match = normalized.match(/^(\d{1,2}):(\d{2})\s*(am|pm)?$/);
  if (!match) return null;
  let [_, hoursStr, minutesStr, meridian] = match;
  let hours = Number(hoursStr);
  const minutes = Number(minutesStr);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  if (meridian) {
    const isPM = meridian === "pm";
    if (hours === 12) {
      hours = isPM ? 12 : 0;
    } else if (isPM) {
      hours += 12;
    }
  }
  return hours * 60 + minutes;
}

export default function DetailedAttendanceTable({
  attendance,
  activeTab = "general",
  fromDate,
  toDate,
  timeFrom,
  timeTo,
  selectedTrainer = "all",
  statusFilters = [],
}) {
  const data = attendance || defaultAttendance;

  const parsedFrom = useMemo(() => parseDate(fromDate), [fromDate]);
  const parsedTo = useMemo(() => parseDate(toDate), [toDate]);
  const parsedTimeFrom = useMemo(() => parseTimeToMinutes(timeFrom), [timeFrom]);
  const parsedTimeTo = useMemo(() => parseTimeToMinutes(timeTo), [timeTo]);

  const rows = useMemo(() => {
    const sourceRows = data[activeTab] || [];

    return sourceRows.filter((row) => {
      const dateValue = parseDate(row.date);
      const inMinutes = parseTimeToMinutes(row.in);

      if (parsedFrom && (!dateValue || dateValue < parsedFrom)) return false;
      if (parsedTo && (!dateValue || dateValue > parsedTo)) return false;

      if (parsedTimeFrom !== null || parsedTimeTo !== null) {
        if (inMinutes === null) return false;
        if (parsedTimeFrom !== null && inMinutes < parsedTimeFrom) return false;
        if (parsedTimeTo !== null && inMinutes > parsedTimeTo) return false;
      }

      if (selectedTrainer !== "all" && row.trainer !== selectedTrainer) return false;

      if (statusFilters.length > 0 && !statusFilters.includes(row.status)) return false;

      return true;
    });
  }, [data, activeTab, parsedFrom, parsedTo, parsedTimeFrom, parsedTimeTo, selectedTrainer, statusFilters]);

  return (
    <div className="glass mx-auto w-full max-w-5xl rounded-3xl border border-white/10 p-3 shadow-2xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-white/50">Logs synced from bio-metric device (Read-only)</p>
        <div className="flex items-center gap-2 text-xs text-white/60">
          <StatusDot status="On Time" /> On Time
          <StatusDot status="Late Entry" /> Late Entry
          <StatusDot status="Absent" /> Absent
        </div>
      </div>

      <div className="hide-scrollbar overflow-x-auto">
        <div className="w-full min-w-[540px] rounded-2xl border border-white/10 bg-black/40">
          <div className="grid grid-cols-6 items-center rounded-t-2xl border-b border-white/10 px-3 py-2 text-xs uppercase tracking-wide text-white/50">
            <span>Trainer</span>
            <span>Date</span>
            <span>Punch In</span>
            <span>Punch Out</span>
            <span>Duration</span>
            <span>Status</span>
          </div>
          <div className="divide-y divide-white/5">
            {rows.length === 0 ? (
              <div className="px-3 py-6 text-center text-sm text-white/60">No attendance records in this range.</div>
            ) : (
              rows.map((row) => <AttendanceRow key={`${row.date}-${row.status}-${row.in}-${row.trainer || ""}`} row={row} />)
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
