import { useState } from "react";
import { FiCalendar, FiDownload, FiFilter, FiUser } from "react-icons/fi";

const trainerOptions = [
  { value: "all", label: "All Trainers" },
  { value: "alex-johnson", label: "Alex Johnson" },
  { value: "maria-lee", label: "Maria Lee" },
  { value: "sam-patel", label: "Sam Patel" },
  { value: "nina-roy", label: "Nina Roy" },
];

const STATUS_OPTIONS = ["On Time", "Late Entry", "Absent"];

export default function DetailedAttendanceTableFilter({
  activeTab,
  onTabChange,
  fromDate,
  toDate,
  onFromDateChange,
  onToDateChange,
  timeFrom,
  timeTo,
  onTimeFromChange,
  onTimeToChange,
  statusFilters = [],
  onStatusFiltersChange,
  selectedTrainer,
  onTrainerChange,
  onDownload,
}) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const handleStatusToggle = (status) => {
    if (!onStatusFiltersChange) return;
    const isActive = statusFilters.includes(status);
    const next = isActive ? statusFilters.filter((s) => s !== status) : [...statusFilters, status];
    onStatusFiltersChange(next);
  };

  return (
    <div className="glass rounded-3xl border border-white/10 p-3 shadow-2xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 p-1 text-sm text-white/70">
          <button
            className={`rounded-full px-4 py-2 font-semibold transition ${
              activeTab === "general" ? "bg-white/15 text-white" : "text-white/60"
            }`}
            onClick={() => onTabChange?.("general")}
            type="button"
          >
            General Attendance
          </button>
          <button
            className={`rounded-full px-4 py-2 font-semibold transition ${
              activeTab === "pt" ? "bg-white/15 text-white" : "text-white/60"
            }`}
            onClick={() => onTabChange?.("pt")}
            type="button"
          >
            PT Sessions
          </button>
        </div>

        <div className="flex w-full items-center justify-between gap-2 md:w-auto md:justify-start">
          <button
            className={`flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm font-semibold text-white transition ${
              showAdvanced
                ? "border-white/30 bg-white/15"
                : "border-white/10 bg-white/5 hover:border-white/20 hover:bg-white/10"
            }`}
            onClick={() => setShowAdvanced((prev) => !prev)}
            type="button"
            title="Toggle advanced filters"
          >
            <FiFilter size={16} />
            Filters
          </button>
          <button
            className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold text-white transition hover:border-white/20 hover:bg-white/10"
            onClick={onDownload}
            type="button"
          >
            <FiDownload size={16} />
            Download
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex flex-1 min-w-[220px] items-center gap-2 rounded-2xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white/80 backdrop-blur">
          <FiUser className="text-white/60" size={16} />
          <select
            value={selectedTrainer}
            onChange={(e) => onTrainerChange?.(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-white/10 px-2 py-1 text-white backdrop-blur focus:outline-none"
          >
            {trainerOptions.map((trainer) => (
              <option
                key={trainer.value}
                value={trainer.value}
                className="bg-[#0b0b0e] text-white"
              >
                {trainer.label}
              </option>
            ))}
          </select>
        </label>

        <div className="flex flex-wrap gap-2">
          {STATUS_OPTIONS.map((status) => {
            const isActive = statusFilters.includes(status);
            return (
              <button
                key={status}
                type="button"
                onClick={() => handleStatusToggle(status)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  isActive
                    ? "border-white/30 bg-white/20 text-white"
                    : "border-white/10 bg-white/5 text-white/70 hover:border-white/20 hover:text-white"
                }`}
              >
                {status}
              </button>
            );
          })}
        </div>
      </div>

      {showAdvanced && (
        <div className="mt-4 space-y-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-white/80">
          <div className="grid gap-3 md:grid-cols-2">
            <label className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
              <FiCalendar className="text-white/60" size={16} />
              <div className="flex flex-col text-xs text-white/60">
                <span>Date From</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => onFromDateChange?.(e.target.value)}
                  className="bg-transparent text-white focus:outline-none"
                />
              </div>
            </label>

            <label className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
              <FiCalendar className="text-white/60" size={16} />
              <div className="flex flex-col text-xs text-white/60">
                <span>Date To</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => onToDateChange?.(e.target.value)}
                  className="bg-transparent text-white focus:outline-none"
                />
              </div>
            </label>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <label className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
              <FiCalendar className="text-white/60" size={16} />
              <div className="flex flex-col text-xs text-white/60">
                <span>Time From</span>
                <input
                  type="time"
                  value={timeFrom}
                  onChange={(e) => onTimeFromChange?.(e.target.value)}
                  className="bg-transparent text-white focus:outline-none"
                />
              </div>
            </label>

            <label className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
              <FiCalendar className="text-white/60" size={16} />
              <div className="flex flex-col text-xs text-white/60">
                <span>Time To</span>
                <input
                  type="time"
                  value={timeTo}
                  onChange={(e) => onTimeToChange?.(e.target.value)}
                  className="bg-transparent text-white focus:outline-none"
                />
              </div>
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
