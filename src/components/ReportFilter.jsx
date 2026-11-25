// src\components\ReportFilter.jsx
"use client";
import { useMemo, useState, useRef, useEffect } from "react";
import { FiDownload, FiFilter, FiSearch, FiRefreshCw } from "react-icons/fi";
import { LuArrowUpDown } from "react-icons/lu";
import Response from "./Response";

// export default function ReportFilter({ onSearch }) {
export default function ReportFilter({ onSearch, onFilterChange, onSortChange, sortOrder = "desc", reportGraphFilter = null, initialFilter }) {
  const [feedback, setFeedback] = useState({ type: "", message: "", errorDetails: null });
  const filterOptions = useMemo(
    () => ["All Transactions", "Pending Balance", "UPI", "Card", "Cash", "Bank Transfer"],
    []
  );

  // Derive the initial selected filter pill from URL state
  const deriveSelectedFilter = (filter) => {
    if (!filter) return filterOptions[0];
    if (filter.type === "all" || !filter.type) return filterOptions[0];
    if (filter.type === "pending") return "Pending Balance";
    if (filter.type === "payment_method" && filter.payment_method) return filter.payment_method;
    return filterOptions[0];
  };

  const [selectedFilter, setSelectedFilter] = useState(() => deriveSelectedFilter(initialFilter));
  const [searchOpen, setSearchOpen] = useState(false);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [searchTerm, setSearchTerm] = useState(initialFilter?.searchTerm || "");
  const [fromDate, setFromDate] = useState(initialFilter?.fromDate || "");
  const [toDate, setToDate] = useState(initialFilter?.toDate || "");
  const [sortAsc, setSortAsc] = useState(sortOrder === "asc");

  const searchRef = useRef(null);
  const searchToggleRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (!searchOpen) return;
      const target = e.target;
      if (searchRef.current?.contains(target) || searchToggleRef.current?.contains(target)) return;
      setSearchOpen(false);
    }
    document.addEventListener("pointerdown", handleOutside);
    return () => document.removeEventListener("pointerdown", handleOutside);
  }, [searchOpen]);

  const handleSearch = () => {
    // Header / inline search: only searchTerm when using quick search
    onSearch?.({ searchTerm, fromDate, toDate });
    // Emit a search-only filter to parent when header search is used
    onFilterChange?.({ type: "search", searchTerm });
  };

  const handleResetFilters = () => {
    setSelectedFilter(filterOptions[0]);
    setSearchTerm("");
    setFromDate("");
    setToDate("");
    setSearchOpen(false);
    setFiltersExpanded(false);
    onFilterChange?.({ type: "all", fromDate: null, toDate: null, searchTerm: null });
  };

  const applyExpandedFilters = () => {
    const common = (() => {
      if (selectedFilter === filterOptions[0]) return { type: "all" };
      if (selectedFilter === "Pending Balance") return { type: "pending" };
      return { type: "payment_method", payment_method: selectedFilter };
    })();

    onFilterChange?.({ ...common, fromDate: fromDate || null, toDate: toDate || null, searchTerm: searchTerm || null });
  };

  const handleCommonFilterClick = (option) => {
    setSelectedFilter(option);
    const common = (() => {
      if (option === filterOptions[0]) return { type: "all" };
      if (option === "Pending Balance") return { type: "pending" };
      return { type: "payment_method", payment_method: option };
    })();

    // Emit only the common filter when a common filter option is clicked
    onFilterChange?.(common);
  };

  const [isDownloading, setIsDownloading] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const handler = (e) => setIsMobile(Boolean(e.matches));
    setIsMobile(Boolean(mq.matches));
    if (mq.addEventListener) mq.addEventListener("change", handler);
    else mq.addListener(handler);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener("change", handler);
      else mq.removeListener(handler);
    };
  }, []);

  const handleDownload = async () => {
    try {
      setIsDownloading(true);

      const common = (() => {
        if (selectedFilter === filterOptions[0]) return { type: "all" };
        if (selectedFilter === "Pending Balance") return { type: "pending" };
        return { type: "payment_method", payment_method: selectedFilter };
      })();

      const payload = {
        ...common,
        fromDate: fromDate || null,
        toDate: toDate || null,
        searchTerm: searchTerm || null,
        sortOrder: sortAsc ? "asc" : "desc",
      };

      // fetch current stat totals to include in PDF (prefer reportGraphFilter when available)
      const statsFilter =
        reportGraphFilter || { range: "all", fromDate: payload.fromDate, toDate: payload.toDate };

      const statsResp = await fetch(`/api/fetch_report_stat_card`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(statsFilter),
      });
      const statsJson = await statsResp.json().catch(() => ({}));
      payload.stats = statsJson;
      // include the graph/filter info so the download endpoint can re-use it if needed
      payload.reportGraphFilter = statsFilter;

      const res = await fetch(`/api/download_report_transactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.text().catch(() => "Unable to download report");
        throw new Error(err || "Unable to download report");
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const now = new Date();
      const filename = `transactions-report-${now.toISOString().slice(0,10)}.pdf`;
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("download report error", err);
      setFeedback({
        type: "error",
        message: err.message || "Unable to download report right now.",
        errorDetails: {
          frontendError: err.stack || err.toString(),
          backendError: err.message,
        }
      });
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <section className="glass rounded-3xl p-4 md:p-5 border border-white/10 shadow-[0_20px_60px_-30px_rgba(0,0,0,0.6)] relative overflow-visible">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="space-y-1">
          <p className="text-[13px] font-medium text-white/60">Report</p>
          <p className="text-[11px] text-white/40">Search, filter, and export the roster</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetFilters}
              className="h-11 w-11 rounded-2xl bg-white/5 border border-white/10 text-white/80 hover:text-white hover:bg-white/10 transition-colors shadow-[0_10px_30px_-15px_rgba(124,58,237,0.6)]"
              aria-label="Reset filters"
            >
              <FiRefreshCw size={18} className="mx-auto" />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setSearchOpen((prev) => !prev)}
                ref={searchToggleRef}
                className="h-11 w-11 rounded-2xl bg-white/5 border border-white/10 text-white/80 hover:text-white hover:bg-white/10 transition-colors shadow-[0_10px_30px_-15px_rgba(124,58,237,0.6)]"
                aria-label="Toggle search"
              >
                <FiSearch size={18} className="mx-auto" />
              </button>

              <div
                ref={searchRef}
                className={`absolute right-0 mt-2 w-[260px] origin-top transition-all duration-200 z-30 ${
                  searchOpen ? "opacity-100 scale-100" : "opacity-0 scale-95 pointer-events-none"
                }`}
              >
                <div className="glass rounded-2xl border border-white/10 p-3 backdrop-blur-xl shadow-[0_20px_60px_-25px_rgba(0,0,0,0.7)]">
                  <div className="text-[11px] text-white/50 mb-2">Search members</div>
                  <div className="flex items-center gap-2">
                    <FiSearch size={16} className="text-white/50" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Type a name or ID"
                      className="bg-transparent flex-1 text-sm text-white placeholder:text-white/40 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSearch}
                    className="mt-3 w-full rounded-xl bg-white/10 border border-white/15 text-white text-sm font-semibold px-4 py-2 hover:bg-white/15 transition-colors shadow-[0_10px_30px_-18px_rgba(124,58,237,0.8)]"
                    aria-label="Search members"
                  >
                    Search
                  </button>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownload}
            disabled={isDownloading}
            className="h-11 px-3 md:px-4 rounded-2xl bg-[var(--primary)]/80 hover:bg-[var(--primary)] text-white font-semibold border border-white/10 transition-colors shadow-[0_10px_35px_-12px_rgba(124,58,237,0.8)] flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            aria-label="Download members"
          >
            {isMobile && isDownloading ? (
              <FiRefreshCw size={18} className="animate-spin" />
            ) : (
              <FiDownload size={18} />
            )}
            <span className="hidden md:inline text-sm">{isDownloading ? "Preparing..." : "Download"}</span>
          </button>
        </div>
      </div>

      <div className="mt-4 md:mt-5 space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex-1 overflow-x-auto hide-scrollbar">
            <div className="flex items-center gap-2 min-w-max pr-2">
              {filterOptions.map((option) => {
                const isSelected = selectedFilter === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => handleCommonFilterClick(option)}
                    className={`px-4 py-2 rounded-2xl text-sm font-semibold transition-all border ${
                      isSelected
                        ? "bg-[var(--primary)]/90 border-[var(--primary)] text-white shadow-[0_10px_30px_-15px_rgba(124,58,237,0.9)]"
                        : "bg-white/5 border-white/10 text-white/70 hover:bg-white/10"
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !sortAsc;
              setSortAsc(next);
              onSortChange?.(next ? "asc" : "desc");
            }}
            aria-pressed={sortAsc}
            className={`h-11 w-11 rounded-2xl flex items-center justify-center transition-colors border text-white/80 ${
              sortAsc
                ? "bg-[var(--primary)]/90 border-[var(--primary)] text-white shadow-[0_10px_30px_-15px_rgba(124,58,237,0.9)]"
                : "bg-white/5 border-white/10 hover:text-white hover:bg-white/10"
            }`}
            aria-label="Toggle sort order"
          >
            <LuArrowUpDown size={18} />
          </button>

          <button
            type="button"
            onClick={() => setFiltersExpanded((prev) => !prev)}
            className={`h-11 w-11 rounded-2xl border text-white/80 flex items-center justify-center transition-all ${
              filtersExpanded
                ? "bg-[var(--primary)]/20 border-[var(--primary)] text-white shadow-[0_10px_30px_-15px_rgba(124,58,237,0.9)]"
                : "bg-white/5 border-white/10 hover:bg-white/10"
            }`}
            aria-expanded={filtersExpanded}
            aria-label="Expand filters"
          >
            <FiFilter size={18} />
          </button>
        </div>

        <div
          className={`transition-all duration-200 ease-out ${
            filtersExpanded ? "max-h-80 opacity-100" : "max-h-0 opacity-0"
          } overflow-hidden`}
        >
          <div className="glass rounded-2xl border border-white/10 p-3 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="text-[11px] text-white/60 font-semibold space-y-2">
                <span>Date From</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-white text-sm focus:outline-none focus:border-[var(--primary)]"
                />
              </label>
              <label className="text-[11px] text-white/60 font-semibold space-y-2">
                <span>Date To</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-white text-sm focus:outline-none focus:border-[var(--primary)]"
                />
              </label>
              <div className="flex items-end">
                <button
                  type="button"
                  className="w-full rounded-xl bg-[var(--primary)]/80 hover:bg-[var(--primary)] text-white text-sm font-semibold px-4 py-3 border border-[var(--primary)]/40 transition-colors shadow-[0_10px_35px_-12px_rgba(124,58,237,0.8)]"
                  aria-label="Apply filters"
                  onClick={() => {
                    applyExpandedFilters();
                    setFiltersExpanded(false);
                  }}
                >
                  <div className="flex items-center justify-center gap-2">
                    <FiSearch size={16} />
                    <span>Search</span>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <Response
        open={Boolean(feedback.message)}
        type={feedback.type}
        message={feedback.message}
        errorDetails={feedback.errorDetails}
        onClose={() => setFeedback({ type: "", message: "", errorDetails: null })}
      />
    </section>
  );
}
