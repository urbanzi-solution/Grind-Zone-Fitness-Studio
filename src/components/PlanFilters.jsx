// src\components\PlanFilters.jsx
"use client";
import { useMemo, useState, useRef, useEffect } from "react";
import { FiDownload, FiRefreshCw, FiSearch } from "react-icons/fi";
import { LuArrowUpDown } from "react-icons/lu";

export default function PlanFilters({
  selectedFilter = "All Plans",
  onFilterSelect,
  searchTerm = "",
  onSearchTermChange,
  onSearch,
  onResetFilters,
  onDownload,
  isDownloading = false,
  onSortChange,
  sortOrder = "desc",
}) {
  const filterOptions = useMemo(
    () => ["All Plans", "Active Plans", "Inactive Plans"],
    []
  );

  const [searchOpen, setSearchOpen] = useState(false);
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

  const handleFilterClick = (option) => {
    if (onFilterSelect) {
      onFilterSelect(option);
    }
  };

  const handleSearch = () => {
    onSearch?.();
  };

  const handleReset = () => {
    onResetFilters?.();
    setSearchOpen(false);
  };

  const [downloading, setDownloading] = useState(false);

  // detect mobile layout (Tailwind `md` breakpoint: <768px)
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
    if (onDownload) {
      onDownload();
      return;
    }

    try {
      setDownloading(true);
      const res = await fetch("/api/download_plan_list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filter: selectedFilter }),
      });

      if (!res.ok) throw new Error("Failed to download PDF");

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `plans.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section className="glass rounded-3xl p-4 md:p-5 border border-white/10 shadow-[0_20px_60px_-30px_rgba(0,0,0,0.6)] relative overflow-visible">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="space-y-1">
          <p className="text-[13px] font-medium text-white/60">Plan List</p>
          <p className="text-[11px] text-white/40">Search, filter, and export the roster</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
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
                <div className="text-[11px] text-white/50 mb-2">Search plans</div>
                <div className="flex items-center gap-2">
                  <FiSearch size={16} className="text-white/50" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => onSearchTermChange?.(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSearch();
                      }
                    }}
                    placeholder="Name, amount, duration"
                    className="bg-transparent flex-1 text-sm text-white placeholder:text-white/40 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSearch}
                  className="mt-3 w-full rounded-xl bg-white/10 border border-white/15 text-white text-sm font-semibold px-4 py-2 hover:bg-white/15 transition-colors shadow-[0_10px_30px_-18px_rgba(124,58,237,0.8)]"
                  aria-label="Search plans"
                >
                  Search
                </button>
              </div>
            </div>
          </div>

          {/* sort toggle moved into the left filter row */}

          <button
            type="button"
            onClick={handleDownload}
            className="h-11 px-3 md:px-4 rounded-2xl bg-[var(--primary)]/80 hover:bg-[var(--primary)] text-white font-semibold border border-white/10 transition-colors shadow-[0_10px_35px_-12px_rgba(124,58,237,0.8)] flex items-center gap-2"
            aria-label="Download plans"
            disabled={isDownloading || downloading}
          >
            {isMobile && (isDownloading || downloading) ? (
              <FiRefreshCw size={18} className="animate-spin" />
            ) : (
              <FiDownload size={18} />
            )}
            <span className="hidden md:inline text-sm">{isDownloading || downloading ? "Preparing..." : "Download"}</span>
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
                    onClick={() => handleFilterClick(option)}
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
        </div>
      </div>
    </section>
  );
}
