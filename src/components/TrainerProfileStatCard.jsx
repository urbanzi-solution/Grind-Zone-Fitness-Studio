"use client";

import { useEffect, useState } from "react";
import { FiUsers, FiUserCheck } from "react-icons/fi";

const variants = {
  purple: "from-[#7c3aed]/20 to-[#7c3aed]/5 border-[#7c3aed]/25 text-white",
  green: "from-[#22c55e]/20 to-[#22c55e]/5 border-[#22c55e]/25 text-white",
  orange: "from-[#fb923c]/20 to-[#fb923c]/5 border-[#fb923c]/25 text-white",
  blue: "from-[#38bdf8]/20 to-[#38bdf8]/5 border-[#38bdf8]/25 text-white",
  rose: "from-[#f43f5e]/20 to-[#f43f5e]/5 border-[#f43f5e]/25 text-white",
  yellow: "from-[#fbbf24]/20 to-[#fbbf24]/5 border-[#fbbf24]/25 text-white",
};

// Component now fetches stats from server using trainerId prop


function StatCard({ label, value, icon: Icon, variant = "purple" }) {
  const tone = variants[variant] || variants.purple;
  return (
    <div className={`relative overflow-hidden rounded-2xl border px-4 py-4 shadow-lg glass bg-gradient-to-br ${tone}`}>
      <div className="absolute inset-0 bg-white/5 pointer-events-none" />
      <div className="relative flex items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs uppercase tracking-[0.16em] text-white/60">{label}</span>
          <span className="text-2xl font-semibold text-white">{value}</span>
        </div>
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white/80">
          <Icon size={18} />
        </span>
      </div>
    </div>
  );
}
export default function TrainerProfileStatCard({ trainerId }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [counts, setCounts] = useState({ total: 0, pt: 0 });

  useEffect(() => {
    let active = true;
    if (!trainerId) return;

    const fetchStats = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch("/api/fetch_trainer_profile_stat_card", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ trainerId }),
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || "Unable to load stats");
        }

        const data = await res.json();
        if (!active) return;
        setCounts({ total: data.totalClientsUnderTraining ?? 0, pt: data.clientsUnderPT ?? 0 });
      } catch (err) {
        if (!active) return;
        setError(err.message || "Unable to load stats");
        setCounts({ total: 0, pt: 0 });
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchStats();

    return () => {
      active = false;
    };
  }, [trainerId]);

  const data = [
    { label: "Total Clients Under Training", value: loading ? "..." : String(counts.total), icon: FiUsers, variant: "purple" },
    { label: "Clients Under PT", value: loading ? "..." : String(counts.pt), icon: FiUserCheck, variant: "green" },
  ];

  return (
    <div className="glass rounded-3xl border border-white/10 p-5 shadow-2xl">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-white/40">Summary</p>
          <h3 className="text-lg font-semibold text-white">Trainer Snapshot</h3>
        </div>
      </div>

      {error ? (
        <div className="text-sm text-red-300">{error}</div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {data.map((item) => (
            <StatCard key={item.label} label={item.label} value={item.value} icon={item.icon} variant={item.variant} />
          ))}
        </div>
      )}
    </div>
  );
}
