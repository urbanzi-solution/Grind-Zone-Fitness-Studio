"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import NavBar from "@/components/NavBar";
import MemberAttendanceFilter from "@/components/MemberAttendanceFilter";
import MembersAttendanceLog from "@/components/MembersAttendanceLog";
import { useNotification } from "@/context/NotificationContext";

export default function MembersAttendanceLogPage() {
  const [logs, setLogs] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isAppending, setIsAppending] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const offsetRef = useRef(0);
  const isLoadingRef = useRef(false);
  const hasMoreRef = useRef(true);
  const notify = useNotification();

  // Filters state
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedPlan, setSelectedPlan] = useState("");
  const [selectedSession, setSelectedSession] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [logDateFrom, setLogDateFrom] = useState("");
  const [logDateTo, setLogDateTo] = useState("");
  const [expiryFrom, setExpiryFrom] = useState("");
  const [expiryTo, setExpiryTo] = useState("");
  const [sortOrder, setSortOrder] = useState("desc");

  const [isDownloading, setIsDownloading] = useState(false);

  const fetchLogs = useCallback(async (overrides = {}) => {
    const append = Boolean(overrides.append);
    const targetOffset = overrides.offset !== undefined ? overrides.offset : (append ? offsetRef.current : 0);

    if (append && isLoadingRef.current) return;
    if (append && !hasMoreRef.current) return;

    isLoadingRef.current = true;
    if (!append) {
      setLoading(true);
      offsetRef.current = 0;
    } else {
      setIsAppending(true);
    }

    try {
      const params = new URLSearchParams();
      if (searchTerm.trim()) params.append("searchTerm", searchTerm.trim());
      if (selectedPlan) params.append("selectedPlan", selectedPlan);
      if (selectedCategory) params.append("selectedCategory", selectedCategory);
      if (selectedSession) params.append("selectedSession", selectedSession);
      if (selectedFilter) params.append("filter", selectedFilter);
      if (selectedStatus) params.append("status", selectedStatus);
      if (dateFrom) params.append("joiningFrom", dateFrom);
      if (dateTo) params.append("joiningTo", dateTo);
      if (logDateFrom) params.append("logDateFrom", logDateFrom);
      if (logDateTo) params.append("logDateTo", logDateTo);
      if (expiryFrom) params.append("expiryFrom", expiryFrom);
      if (expiryTo) params.append("expiryTo", expiryTo);
      params.append("sortOrder", sortOrder);
      params.append("limit", "25");
      params.append("offset", String(targetOffset));

      const res = await fetch(`/api/member_attendance_log?${params.toString()}`);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to fetch attendance logs");
      }

      const rows = Array.isArray(data.logs) ? data.logs : [];
      if (append) {
        setLogs((prev) => {
          const combined = [...prev, ...rows];
          const seen = new Set();
          return combined.filter((r) => {
            const key = r.obj_id || `${r.membership_id}-${r.date}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });
        });
      } else {
        setLogs(rows);
      }

      if (data.totalCount !== undefined) {
        setTotalCount(data.totalCount);
      }

      const more = rows.length === 25;
      hasMoreRef.current = more;
      setHasMore(more);
      offsetRef.current = targetOffset + rows.length;
    } catch (err) {
      console.error(err);
      notify("error", "Failed to load attendance logs");
    } finally {
      isLoadingRef.current = false;
      setLoading(false);
      setIsAppending(false);
    }
  }, [
    searchTerm,
    selectedPlan,
    selectedCategory,
    selectedSession,
    selectedFilter,
    selectedStatus,
    dateFrom,
    dateTo,
    logDateFrom,
    logDateTo,
    expiryFrom,
    expiryTo,
    sortOrder,
    notify,
  ]);

  const handleLoadMore = useCallback(() => {
    if (isLoadingRef.current || !hasMoreRef.current) return;
    fetchLogs({ append: true });
  }, [fetchLogs]);

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const payload = {
        searchTerm,
        selectedPlan,
        selectedCategory,
        selectedSession,
        session: selectedSession,
        filter: selectedFilter,
        status: selectedStatus,
        joiningFrom: dateFrom,
        joiningTo: dateTo,
        logDateFrom,
        logDateTo,
        expiryFrom,
        expiryTo,
        sortOrder,
      };

      const res = await fetch("/api/download_members_attendance_log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to download PDF");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "members-attendance-report.pdf";
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      notify("success", "Report downloaded successfully");
    } catch (err) {
      console.error(err);
      notify("error", err.message || "Failed to download report");
    } finally {
      setIsDownloading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleDateChange = (field, value) => {
    if (field === "joiningFrom") setDateFrom(value);
    if (field === "joiningTo") setDateTo(value);
    if (field === "logDateFrom") setLogDateFrom(value);
    if (field === "logDateTo") setLogDateTo(value);
    if (field === "expiryFrom") setExpiryFrom(value);
    if (field === "expiryTo") setExpiryTo(value);
  };

  const handleResetFilters = () => {
    setSearchTerm("");
    setSelectedPlan("");
    setSelectedSession("");
    setDateFrom("");
    setDateTo("");
    setLogDateFrom("");
    setLogDateTo("");
    setExpiryFrom("");
    setExpiryTo("");
    setSelectedFilter("");
    setSelectedCategory("");
    setSelectedStatus("");
    setSortOrder("desc");
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-dark)] font-sans relative overflow-hidden">
      {/* Background glow effects */}
      <div className="absolute top-0 left-0 w-full h-[500px] bg-gradient-to-b from-[var(--primary)]/20 to-transparent pointer-events-none -z-10 blur-3xl"></div>
      <div className="absolute top-[20%] right-[-10%] w-[500px] h-[500px] rounded-full bg-[var(--primary-light)]/10 pointer-events-none -z-10 blur-3xl"></div>

      <NavBar />

      <main className="flex-1 w-full max-w-[1400px] mx-auto p-4 md:p-6 lg:p-8 pt-[100px] z-10">
        <div className="space-y-6">
          <MemberAttendanceFilter
            totalCount={totalCount}
            searchTerm={searchTerm}
            onSearchTermChange={setSearchTerm}
            onSearch={setSearchTerm}
            selectedPlan={selectedPlan}
            onPlanSelect={setSelectedPlan}
            selectedCategory={selectedCategory}
            onCategorySelect={setSelectedCategory}
            selectedStatus={selectedStatus}
            onStatusSelect={setSelectedStatus}
            selectedSession={selectedSession}
            onSessionSelect={setSelectedSession}
            selectedFilter={selectedFilter}
            onFilterSelect={setSelectedFilter}
            joiningFrom={dateFrom}
            joiningTo={dateTo}
            logDateFrom={logDateFrom}
            logDateTo={logDateTo}
            expiryFrom={expiryFrom}
            expiryTo={expiryTo}
            onDateChange={handleDateChange}
            sortOrder={sortOrder}
            onSortChange={setSortOrder}
            onResetFilters={handleResetFilters}
            onDownload={handleDownload}
            isDownloading={isDownloading}
          />

          <MembersAttendanceLog
            logs={logs}
            loading={loading}
            isAppending={isAppending}
            hasMore={hasMore}
            onLoadMore={handleLoadMore}
            onRefresh={() => fetchLogs({ offset: 0, append: false })}
          />
        </div>
      </main>
    </div>
  );
}
