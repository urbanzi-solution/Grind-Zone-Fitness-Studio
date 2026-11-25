"use client";

import { useMemo, useState, useEffect, useRef } from "react";
import { FiDownload, FiFilter, FiRefreshCw, FiSearch } from "react-icons/fi";
import { LuArrowUpDown } from "react-icons/lu";

export default function MemberAttendanceFilter({
    totalCount = 0,
    selectedFilter,
    onFilterSelect,
    selectedPlan,
    onPlanSelect,
    selectedCategory,
    onCategorySelect,
    selectedStatus,
    onStatusSelect,
    selectedSession,
    onSessionSelect,
    onSearch,
    searchTerm = "",
    onSearchTermChange,
    onResetFilters,
    onDownload,
    isDownloading = false,
    joiningFrom,
    joiningTo,
    logDateFrom,
    logDateTo,
    expiryFrom,
    expiryTo,
    onDateChange,
    onSortChange,
    sortOrder = "desc",
}) {
    const filterOptions = useMemo(
        () => [
            "All Members",
            "Select Plan",
            "Select Category",
            "Select Status",
            "Select Session",
            "Pending Balance",
            "Active Members",
            "Inactive Members",
            "Expired Members",
            "Expire Today",
            "Expire Tomorrow",
            "Expire in 2 days",
            "Expired Plans",
            "Black Listed",
        ],
        []
    );

    const statusOptions = useMemo(() => ["On Time", "Late Entry", "Absent"], []);
    const sessionOptions = useMemo(() => ["Morning", "Evening"], []);

    const [searchOpen, setSearchOpen] = useState(false);
    const [filtersExpanded, setFiltersExpanded] = useState(false);
    const [sortAsc, setSortAsc] = useState(sortOrder === "asc");

    useEffect(() => {
        setSortAsc(sortOrder === "asc");
    }, [sortOrder]);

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

    const [plans, setPlans] = useState([]);
    const [plansLoading, setPlansLoading] = useState(false);

    const [categories, setCategories] = useState([]);
    const [categoriesLoading, setCategoriesLoading] = useState(false);

    // detect mobile layout (Tailwind `md` breakpoint)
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

    useEffect(() => {
        const ac = new AbortController();
        async function loadPlans() {
            setPlansLoading(true);
            try {
                const res = await fetch('/api/plan_list', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({}),
                    credentials: 'include',
                    signal: ac.signal,
                });

                if (!res.ok) {
                    setPlans([]);
                    return;
                }

                const data = await res.json();
                const list = Array.isArray(data.plans) ? data.plans : [];
                setPlans(list);
            } catch (err) {
                if (err.name !== 'AbortError') console.error('Failed to load plans', err);
                setPlans([]);
            } finally {
                setPlansLoading(false);
            }
        }

        loadPlans();
        return () => ac.abort();
    }, []);

    useEffect(() => {
        const ac = new AbortController();
        async function loadCategories() {
            setCategoriesLoading(true);
            try {
                const res = await fetch('/api/fetch_category', { signal: ac.signal });
                if (!res.ok) {
                    setCategories([]);
                    return;
                }
                const data = await res.json();
                const list = Array.isArray(data.categories) ? data.categories : [];
                setCategories(list);
            } catch (err) {
                if (err.name !== 'AbortError') console.error('Failed to load categories', err);
                setCategories([]);
            } finally {
                setCategoriesLoading(false);
            }
        }
        loadCategories();
        return () => ac.abort();
    }, []);

    const handleDateChange = (field, value) => {
        if (onDateChange) {
            onDateChange(field, value);
        }
    };

    const formatPlanLabel = (p) => {
        if (!p) return "";
        const dur = p.duration ?? "";
        const cat = p.durationCategory ?? p.duration_category ?? "";
        const parts = [];
        if (dur !== null && dur !== undefined && String(dur).trim() !== "") parts.push(dur);
        if (cat) parts.push(cat);
        const bracket = parts.length ? ` (${parts.join(" ")})` : "";
        return `${p.planName || p.plan_name || ""}${bracket}`;
    };

    const handleSearch = () => {
        if (onSearch) {
            onSearch(searchTerm);
        }
    };

    return (
        <section className="glass rounded-3xl p-4 md:p-5 border border-white/10 shadow-[0_20px_60px_-30px_rgba(0,0,0,0.6)] relative overflow-visible">
            <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <p className="text-[13px] font-medium text-white/60">Members List</p>
                        <span className="px-2 py-0.5 rounded-full bg-[var(--primary)]/30 border border-[var(--primary)]/50 text-[11px] font-semibold text-white/90 shadow-[0_2px_10px_-2px_rgba(124,58,237,0.4)]">
                            Total: {totalCount}
                        </span>
                    </div>
                    <p className="text-[11px] text-white/40">Search, filter, and export</p>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => {
                            onResetFilters?.();
                            // also reset the selected plan, category, session, and filter
                            onPlanSelect?.("");
                            onCategorySelect?.("");
                            onStatusSelect?.("");
                            onSessionSelect?.("");
                            onFilterSelect?.("");
                            setSearchOpen(false);
                        }}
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
                            className={`absolute right-0 mt-2 w-[260px] origin-top transition-all duration-200 z-30 ${searchOpen ? "opacity-100 scale-100" : "opacity-0 scale-95 pointer-events-none"
                                }`}
                        >
                            <div className="glass rounded-2xl border border-white/10 p-3 backdrop-blur-xl shadow-[0_20px_60px_-25px_rgba(0,0,0,0.7)]">
                                <div className="text-[11px] text-white/50 mb-2">Search members</div>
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

                    <button
                        type="button"
                        onClick={onDownload}
                        className="h-11 px-3 md:px-4 rounded-2xl bg-[var(--primary)]/80 hover:bg-[var(--primary)] text-white font-semibold border border-white/10 transition-colors shadow-[0_10px_35px_-12px_rgba(124,58,237,0.8)] flex items-center gap-2"
                        aria-label="Download members"
                        disabled={isDownloading}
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
                                if (option === "Select Plan") {
                                    return (
                                        <div key={option} className="px-4 py-2 rounded-2xl text-sm font-semibold transition-all border bg-white/5 border-white/10 text-white/70">
                                            <select
                                                value={selectedPlan ?? ""}
                                                onChange={(e) => {
                                                    const planName = e.target.value || "";
                                                    onPlanSelect?.(planName);
                                                }}
                                                className={`bg-transparent text-white text-sm outline-none ${selectedPlan ? "w-56 md:w-44" : "w-20 md:w-20"} appearance-none [&>option]:bg-[var(--custom-primary,#2d1a4a)] [&>option]:text-white`}
                                                aria-label="Select plan"
                                            >
                                                <option value="">{plansLoading ? "Loading plans..." : "Select Plan"}</option>
                                                {plans.map((p) => {
                                                    const label = formatPlanLabel(p);
                                                    const value = p.planName ?? p.plan_name ?? "";
                                                    return (
                                                        <option key={value || p.objId || p.obj_id || label} value={value}>
                                                            {label}
                                                        </option>
                                                    );
                                                })}
                                            </select>
                                        </div>
                                    );
                                }

                                if (option === "Select Category") {
                                    return (
                                        <div key={option} className="px-4 py-2 rounded-2xl text-sm font-semibold transition-all border bg-white/5 border-white/10 text-white/70">
                                            <select
                                                value={selectedCategory ?? ""}
                                                onChange={(e) => {
                                                    const catName = e.target.value || "";
                                                    onCategorySelect?.(catName);
                                                }}
                                                className={`bg-transparent text-white text-sm outline-none ${selectedCategory ? "w-44 md:w-32" : "w-28 md:w-28"} appearance-none [&>option]:bg-[var(--custom-primary,#2d1a4a)] [&>option]:text-white`}
                                                aria-label="Select category"
                                            >
                                                <option value="">{categoriesLoading ? "Loading..." : "Select Category"}</option>
                                                {categories.map((c) => (
                                                    <option key={c.obj_id} value={c.category}>
                                                        {c.category}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    );
                                }

                                if (option === "Select Status") {
                                    return (
                                        <div key={option} className="px-4 py-2 rounded-2xl text-sm font-semibold transition-all border bg-white/5 border-white/10 text-white/70">
                                            <select
                                                value={selectedStatus ?? ""}
                                                onChange={(e) => {
                                                    const statusValue = e.target.value || "";
                                                    onStatusSelect?.(statusValue);
                                                }}
                                                className={`bg-transparent text-white text-sm outline-none ${selectedStatus ? "w-36 md:w-32" : "w-28 md:w-28"} appearance-none [&>option]:bg-[var(--custom-primary,#2d1a4a)] [&>option]:text-white`}
                                                aria-label="Select status"
                                            >
                                                <option value="">Select Status</option>
                                                {statusOptions.map((statusOption) => (
                                                    <option key={statusOption} value={statusOption}>
                                                        {statusOption}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    );
                                }

                                if (option === "Select Session") {
                                    return (
                                        <div key={option} className="px-4 py-2 rounded-2xl text-sm font-semibold transition-all border bg-white/5 border-white/10 text-white/70">
                                            <select
                                                value={selectedSession ?? ""}
                                                onChange={(e) => {
                                                    const sessionValue = e.target.value || "";
                                                    onSessionSelect?.(sessionValue);
                                                }}
                                                className={`bg-transparent text-white text-sm outline-none ${selectedSession ? "w-36 md:w-32" : "w-28 md:w-28"} appearance-none [&>option]:bg-[var(--custom-primary,#2d1a4a)] [&>option]:text-white`}
                                                aria-label="Select session"
                                            >
                                                <option value="">Select Session</option>
                                                {sessionOptions.map((sessionOption) => (
                                                    <option key={sessionOption} value={sessionOption}>
                                                        {sessionOption}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    );
                                }

                                const isSelected = selectedFilter === option;
                                return (
                                    <button
                                        key={option}
                                        type="button"
                                        onClick={() => handleFilterClick(option)}
                                        className={`px-4 py-2 rounded-2xl text-sm font-semibold transition-all border ${isSelected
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
                        className={`h-11 w-11 rounded-2xl flex items-center justify-center transition-colors border text-white/80 ${sortAsc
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
                        className={`h-11 w-11 rounded-2xl border text-white/80 flex items-center justify-center transition-all ${filtersExpanded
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
                    className={`transition-all duration-200 ease-out ${filtersExpanded ? "max-h-90 opacity-100" : "max-h-0 opacity-0"
                        } overflow-hidden`}
                >
                    <div className="glass rounded-2xl border border-white/10 p-3 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
                            <label className="text-[11px] text-white/60 font-semibold space-y-2">
                                <span>Joining From</span>
                                <input
                                    type="date"
                                    value={joiningFrom}
                                    onChange={(e) => handleDateChange("joiningFrom", e.target.value)}
                                    className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-white text-sm focus:outline-none focus:border-[var(--primary)]"
                                />
                            </label>
                            <label className="text-[11px] text-white/60 font-semibold space-y-2">
                                <span>Joining To</span>
                                <input
                                    type="date"
                                    value={joiningTo}
                                    onChange={(e) => handleDateChange("joiningTo", e.target.value)}
                                    className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-white text-sm focus:outline-none focus:border-[var(--primary)]"
                                />
                            </label>
                            <label className="text-[11px] text-white/60 font-semibold space-y-2">
                                <span>Log Date From</span>
                                <input
                                    type="date"
                                    value={logDateFrom}
                                    onChange={(e) => handleDateChange("logDateFrom", e.target.value)}
                                    className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-white text-sm focus:outline-none focus:border-[var(--primary)]"
                                />
                            </label>
                            <label className="text-[11px] text-white/60 font-semibold space-y-2">
                                <span>Log Date To</span>
                                <input
                                    type="date"
                                    value={logDateTo}
                                    onChange={(e) => handleDateChange("logDateTo", e.target.value)}
                                    className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-white text-sm focus:outline-none focus:border-[var(--primary)]"
                                />
                            </label>
                            <label className="text-[11px] text-white/60 font-semibold space-y-2">
                                <span>Expiry From</span>
                                <input
                                    type="date"
                                    value={expiryFrom}
                                    onChange={(e) => handleDateChange("expiryFrom", e.target.value)}
                                    className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-white text-sm focus:outline-none focus:border-[var(--primary)]"
                                />
                            </label>
                            <label className="text-[11px] text-white/60 font-semibold space-y-2">
                                <span>Expiry To</span>
                                <input
                                    type="date"
                                    value={expiryTo}
                                    onChange={(e) => handleDateChange("expiryTo", e.target.value)}
                                    className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-white text-sm focus:outline-none focus:border-[var(--primary)]"
                                />
                            </label>
                            <div className="flex items-end">
                                <button
                                    type="button"
                                    className="w-full rounded-xl bg-[var(--primary)]/80 hover:bg-[var(--primary)] text-white text-sm font-semibold px-4 py-3 border border-[var(--primary)]/40 transition-colors shadow-[0_10px_35px_-12px_rgba(124,58,237,0.8)]"
                                    aria-label="Apply filters"
                                    onClick={() => {
                                        handleSearch();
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
        </section>
    );
}
