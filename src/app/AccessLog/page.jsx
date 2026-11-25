"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import NavBar from "@/components/NavBar";
import { FiArrowLeft, FiCheckCircle, FiXCircle, FiRefreshCw, FiFilter } from "react-icons/fi";

const LIMIT = 20;

// Must match DEVICE_ONLINE_THRESHOLD_MS in fetch_registered_devices/route.js.
const DEVICE_POLL_INTERVAL_MS = 30_000; // 30 seconds

const DENIAL_LABELS = {
  NOT_FOUND:   { text: "Unknown ID",  className: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20" },
  BLACKLISTED: { text: "Blacklisted", className: "text-red-400 bg-red-500/10 border-red-500/20" },
  EXPIRED:     { text: "Expired",     className: "text-orange-400 bg-orange-500/10 border-orange-500/20" },
};

function formatDateTime(value) {
  if (!value) return "--";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const date = d.toLocaleDateString("en-GB");
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  return `${date} ${time}`;
}

// ── Device status banner ──────────────────────────────────────────────────────
function DeviceStatusBanner() {
  const [devices, setDevices] = useState([]);
  const intervalRef = useRef(null);

  const fetchDevices = useCallback(async () => {
    try {
      const res = await fetch("/api/fetch_registered_devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({}),
      });
      if (!res.ok) return;
      const data = await res.json();
      setDevices(Array.isArray(data.devices) ? data.devices : []);
    } catch {
      // Silently ignore — banner is informational, don't block the log page
    }
  }, []);

  useEffect(() => {
    fetchDevices();
    intervalRef.current = setInterval(fetchDevices, DEVICE_POLL_INTERVAL_MS);
    return () => clearInterval(intervalRef.current);
  }, [fetchDevices]);

  if (devices.length === 0) return null;

  return (
    <div className="mb-5 flex flex-wrap gap-2">
      {devices.map((device) => {
        const isOnline  = device.status === "online";
        const isNever   = device.status === "never_connected";
        const dot       = isOnline ? "🟢" : isNever ? "⚫" : "🔴";
        const label     = device.deviceLabel || device.deviceSn;
        const statusText = isOnline ? "Online" : isNever ? "Never connected" : "Offline";

        return (
          <div
            key={device.objId}
            className={`flex items-center gap-2 rounded-2xl border px-4 py-2 text-xs
              ${isOnline
                ? "border-green-500/20 bg-green-500/5 text-green-300"
                : isNever
                  ? "border-white/10 bg-white/[0.03] text-white/35"
                  : "border-red-500/20 bg-red-500/5 text-red-300"
              }`}
          >
            <span>{dot}</span>
            <span className="font-semibold">{label}</span>
            <span className="text-[10px] opacity-70">—</span>
            <span>{statusText}</span>
            <span className="text-[10px] opacity-60">({device.lastSeenLabel})</span>
          </div>
        );
      })}
    </div>
  );
}
// ─────────────────────────────────────────────────────────────────────────────

export default function AccessLog() {
  const router = useRouter();

  const [logs, setLogs]               = useState([]);
  const [loading, setLoading]         = useState(false);
  const [appending, setAppending]     = useState(false);
  const [error, setError]             = useState("");
  const [hasMore, setHasMore]         = useState(true);
  const [showFilters, setShowFilters] = useState(false);

  const [membershipId, setMembershipId] = useState("");
  const [dateFrom, setDateFrom]         = useState("");
  const [dateTo, setDateTo]             = useState("");
  const [accessFilter, setAccessFilter] = useState("all"); // "all" | "granted" | "denied"

  const sentinelRef  = useRef(null);
  const isLoadingRef = useRef(false);
  const hasMoreRef   = useRef(true);
  const offsetRef    = useRef(0);

  const buildPayload = useCallback(
    (overrideOffset = 0) => ({
      membershipId: membershipId.trim(),
      dateFrom,
      dateTo,
      accessGranted:
        accessFilter === "granted" ? 1
        : accessFilter === "denied" ? 0
        : null,
      limit: LIMIT,
      offset: overrideOffset,
    }),
    [membershipId, dateFrom, dateTo, accessFilter]
  );

  const fetchLogs = useCallback(
    async (append = false) => {
      if (isLoadingRef.current) return;

      const currentOffset = append ? offsetRef.current : 0;
      isLoadingRef.current = true;

      if (append) setAppending(true);
      else        setLoading(true);
      setError("");

      try {
        const res = await fetch("/api/fetch_access_log", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(buildPayload(currentOffset)),
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || "Unable to load access log");
        }

        const data = await res.json();
        const rows = Array.isArray(data.logs) ? data.logs : [];

        setLogs((prev) => (append ? [...prev, ...rows] : rows));

        const more = rows.length >= LIMIT;
        hasMoreRef.current = more;
        setHasMore(more);

        const next = currentOffset + rows.length;
        offsetRef.current = next;
      } catch (err) {
        setError(err.message || "Unable to load access log right now.");
        if (!append) setLogs([]);
      } finally {
        isLoadingRef.current = false;
        setLoading(false);
        setAppending(false);
      }
    },
    [buildPayload]
  );

  // Initial load + re-fetch when filters change
  useEffect(() => {
    offsetRef.current = 0;
    hasMoreRef.current = true;
    setHasMore(true);
    fetchLogs(false);
  }, [fetchLogs]);

  // Infinite scroll via IntersectionObserver
  useEffect(() => {
    if (!sentinelRef.current) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !isLoadingRef.current && hasMoreRef.current) {
          fetchLogs(true);
        }
      },
      { root: null, rootMargin: "200px", threshold: 0 }
    );
    obs.observe(sentinelRef.current);
    return () => obs.disconnect();
  }, [fetchLogs]);

  const handleApplyFilters = () => {
    offsetRef.current = 0;
    hasMoreRef.current = true;
    setHasMore(true);
    fetchLogs(false);
    setShowFilters(false);
  };

  const handleClearFilters = () => {
    setMembershipId("");
    setDateFrom("");
    setDateTo("");
    setAccessFilter("all");
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0b0b0e]">
      <div className="header-glow" />
      <div className="relative z-50">
        <NavBar />
      </div>

      <div className="relative z-10 mx-auto max-w-3xl px-5 pb-28 pt-8 md:px-0">
        {/* Page header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.back()}
              className="glass flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 text-white transition hover:border-white/30 hover:bg-white/10"
              aria-label="Go back"
            >
              <FiArrowLeft size={20} />
            </button>
            <div>
              <h1 className="text-lg font-bold text-white">Access Log</h1>
              <p className="text-xs text-white/40">Fingerprint device scan history</p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setShowFilters((v) => !v)}
              className={`glass flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm transition
                ${showFilters
                  ? "border-purple-500/50 bg-purple-500/10 text-purple-300"
                  : "border-white/10 text-white/70 hover:bg-white/5"}`}
            >
              <FiFilter size={15} />
              Filter
            </button>
            <button
              onClick={() => fetchLogs(false)}
              disabled={loading}
              className="glass flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 text-white/70 transition hover:bg-white/5 disabled:opacity-40"
              aria-label="Refresh"
            >
              <FiRefreshCw size={16} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {/* ── Device status banner — polls every 30 s ── */}
        <DeviceStatusBanner />

        {/* Filter panel */}
        {showFilters && (
          <div className="glass mb-5 rounded-3xl border border-white/10 p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-white/40 mb-1 block">Member ID</label>
                <input
                  type="text"
                  value={membershipId}
                  onChange={(e) => setMembershipId(e.target.value)}
                  placeholder="e.g. GM-001"
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-white placeholder:text-white/20 focus:border-purple-500/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs text-white/40 mb-1 block">Status</label>
                <select
                  value={accessFilter}
                  onChange={(e) => setAccessFilter(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3 py-2.5 text-sm text-white focus:border-purple-500/50 focus:outline-none"
                >
                  <option value="all">All</option>
                  <option value="granted">Granted</option>
                  <option value="denied">Denied</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-white/40 mb-1 block">From date</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3 py-2.5 text-sm text-white focus:border-purple-500/50 focus:outline-none [color-scheme:dark]"
                />
              </div>
              <div>
                <label className="text-xs text-white/40 mb-1 block">To date</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] px-3 py-2.5 text-sm text-white focus:border-purple-500/50 focus:outline-none [color-scheme:dark]"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleApplyFilters}
                className="flex-1 rounded-xl bg-[var(--primary)] py-2.5 text-sm font-semibold text-white transition hover:bg-purple-700"
              >
                Apply
              </button>
              <button
                onClick={handleClearFilters}
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white/60 transition hover:bg-white/10"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="glass mb-5 rounded-2xl border border-red-500/30 bg-red-500/5 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {/* Log rows */}
        <div className="space-y-3">
          {loading && logs.length === 0 &&
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="glass h-20 animate-pulse rounded-2xl border border-white/5" />
            ))
          }

          {!loading && logs.length === 0 && !error && (
            <div className="glass rounded-3xl border border-white/10 py-14 text-center text-white/30">
              No access log entries found.
            </div>
          )}

          {logs.map((log) => {
            const denial = log.denialReason ? DENIAL_LABELS[log.denialReason] : null;
            return (
              <div
                key={log.objId}
                className="glass flex items-center gap-4 rounded-2xl border border-white/10 px-5 py-4"
              >
                <div className="shrink-0">
                  {log.accessGranted ? (
                    <FiCheckCircle size={24} className="text-green-400" />
                  ) : (
                    <FiXCircle size={24} className="text-red-400" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-white truncate">
                      {log.memberName || log.membershipId || (
                        <span className="text-white/30 italic">Unknown member</span>
                      )}
                    </span>
                    {log.membershipId && (
                      <span className="text-xs text-white/30 font-mono">{log.membershipId}</span>
                    )}
                    {denial && (
                      <span className={`rounded-lg border px-2 py-0.5 text-xs font-medium ${denial.className}`}>
                        {denial.text}
                      </span>
                    )}
                    {log.accessGranted && (
                      <span className="rounded-lg border border-green-500/20 bg-green-500/10 px-2 py-0.5 text-xs font-medium text-green-400">
                        Granted
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-3 flex-wrap">
                    <span className="text-xs text-white/40">{formatDateTime(log.loggedAt)}</span>
                    <span className="text-xs text-white/25">Device ID: {log.deviceUserId}</span>
                    {log.deviceSn && (
                      <span className="text-xs text-white/20">SN: {log.deviceSn}</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {appending &&
            Array.from({ length: 3 }).map((_, i) => (
              <div key={`append-${i}`} className="glass h-20 animate-pulse rounded-2xl border border-white/5" />
            ))
          }
        </div>

        <div ref={sentinelRef} />
      </div>
    </div>
  );
}
