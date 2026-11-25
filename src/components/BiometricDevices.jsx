"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FiCpu, FiRefreshCw, FiWifi, FiWifiOff } from "react-icons/fi";

// Must match DEVICE_ONLINE_THRESHOLD_MS in fetch_registered_devices/route.js.
const POLL_INTERVAL_MS = 30_000; // 30 seconds

const STATUS_PILL = {
  online:          { label: "Online",          className: "border-green-500/30 bg-green-500/10 text-green-400" },
  offline:         { label: "Offline",         className: "border-red-500/30 bg-red-500/10 text-red-400" },
  never_connected: { label: "Never Connected", className: "border-white/15 bg-white/5 text-white/40" },
};

export default function BiometricDevices() {
  const [devices, setDevices]   = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState("");
  const [lastRefresh, setLastRefresh] = useState(null);
  const intervalRef = useRef(null);

  const fetchDevices = useCallback(async () => {
    try {
      const res = await fetch("/api/fetch_registered_devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({}),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Unable to load devices");
      }

      const data = await res.json();
      setDevices(Array.isArray(data.devices) ? data.devices : []);
      setError("");
      setLastRefresh(new Date());
    } catch (err) {
      setError(err.message || "Unable to load devices right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial fetch + 30-second polling
  useEffect(() => {
    fetchDevices();
    intervalRef.current = setInterval(fetchDevices, POLL_INTERVAL_MS);
    return () => clearInterval(intervalRef.current);
  }, [fetchDevices]);

  const handleManualRefresh = () => {
    setLoading(true);
    fetchDevices();
  };

  return (
    <div className="space-y-4">
      {/* Section header row */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-white/35">
          Auto-refreshes every 30 seconds.
          {lastRefresh && (
            <span className="ml-1">
              Last refreshed at{" "}
              {lastRefresh.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}.
            </span>
          )}
        </p>
        <button
          onClick={handleManualRefresh}
          disabled={loading}
          className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-white/60 transition hover:bg-white/10 disabled:opacity-40"
        >
          <FiRefreshCw size={12} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Loading skeletons */}
      {loading && devices.length === 0 && (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl border border-white/5 bg-white/[0.03]" />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && devices.length === 0 && !error && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] py-10 text-center">
          <FiCpu size={28} className="mx-auto mb-3 text-white/20" />
          <p className="text-sm text-white/30">No devices registered yet.</p>
          <p className="mt-1 text-xs text-white/20">
            Register a device via the Admin API to see it here.
          </p>
        </div>
      )}

      {/* Device cards */}
      {devices.map((device) => {
        const pill = STATUS_PILL[device.status] ?? STATUS_PILL.never_connected;
        const StatusIcon = device.status === "online" ? FiWifi : FiWifiOff;

        return (
          <div
            key={device.objId}
            className="rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4"
          >
            <div className="flex items-start justify-between gap-4">
              {/* Icon + info */}
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5">
                  <FiCpu size={16} className="text-purple-400" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white leading-tight truncate">
                    {device.deviceLabel || device.deviceSn}
                  </p>
                  {device.deviceLabel && (
                    <p className="mt-0.5 text-xs font-mono text-white/35 truncate">
                      SN: {device.deviceSn}
                    </p>
                  )}
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-white/40">
                    <StatusIcon size={11} className={
                      device.status === "online" ? "text-green-400" : "text-white/30"
                    } />
                    {device.lastSeenLabel}
                  </p>
                </div>
              </div>

              {/* Status pill + active badge */}
              <div className="flex flex-col items-end gap-1.5 shrink-0">
                <span className={`rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${pill.className}`}>
                  {pill.label}
                </span>
                {!device.isActive && (
                  <span className="rounded-lg border border-white/10 bg-white/5 px-2 py-0.5 text-xs text-white/30">
                    Inactive
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
