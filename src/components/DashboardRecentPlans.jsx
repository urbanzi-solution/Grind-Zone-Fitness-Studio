"use client";

import { useEffect, useState } from "react";

export default function DashboardRecentPlans({ plans = [], loading = false }) {
  const [localPlans, setLocalPlans] = useState(Array.isArray(plans) ? plans : []);
  const [animateList, setAnimateList] = useState(false);

  useEffect(() => {
    setLocalPlans(Array.isArray(plans) ? plans : []);
  }, [plans]);

  useEffect(() => {
    if (localPlans.length > 0 && !loading) {
      setAnimateList(false);
      const t = setTimeout(() => setAnimateList(true), 20);
      return () => clearTimeout(t);
    }
    setAnimateList(false);
  }, [localPlans, loading]);

  const formatDate = (value) => {
    if (!value) return "-";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return String(value);
    return parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  };

  const formatCurrency = (value) => {
    const number = Number(value || 0);
    return `₹ ${number.toLocaleString("en-IN")}`;
  };

  return (
    <section className="mt-10">
      <h3 className="text-[13px] font-medium text-white/40 mb-4 px-1">
        Recent Added Plans
      </h3>

      {loading ? (
        <div className="glass rounded-3xl p-5 text-sm text-white/60">Loading plans…</div>
      ) : plans.length === 0 ? (
        <div className="glass rounded-3xl p-5 text-sm text-white/60">No plans found.</div>
      ) : (
        <div className="space-y-4">
          {localPlans.map((plan, index) => {
            const normalizedStatus = (plan.status || "").toLowerCase();
            const isActive = normalizedStatus === "active";
            const statusLabel = isActive ? "Active" : normalizedStatus === "inactive" ? "Inactive" : plan.status || "-";
            const durationLabel = `${plan.duration} ${plan.durationCategory}`;

            return (
              <div
                key={`${plan.planName}-${plan.timeStamp}`}
                className={`glass rounded-3xl p-5 transform transition-all duration-300 ${
                  animateList ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-4 scale-95"
                }`}
                style={{ transitionDelay: `${index * 30}ms` }}
              >
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 text-white">
                      <h4 className="text-[15px] font-semibold">
                        {plan.planName}
                      </h4>
                      <span className="text-[12px] text-white/60">• {durationLabel}</span>
                    </div>
                    <p className="text-[12px] text-white/60 mt-2 leading-relaxed">
                      {plan.description}
                    </p>
                    <p className="text-[11px] text-white/40 mt-2">Updated: {formatDate(plan.timeStamp)}</p>
                  </div>

                  <div className="flex items-center gap-3 flex-shrink-0 self-start">
                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={`text-[11px] px-3 py-1 rounded-full font-semibold border ${
                          isActive
                            ? "bg-green-500/15 text-green-400 border-green-400/30"
                            : "bg-white/5 text-white/50 border-white/15"
                        }`}
                      >
                        {statusLabel}
                      </span>
                      <div className="text-right">
                        <p className="text-[11px] text-white/50">Amount</p>
                        <p className="text-lg font-bold text-white">{formatCurrency(plan.amount)}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}