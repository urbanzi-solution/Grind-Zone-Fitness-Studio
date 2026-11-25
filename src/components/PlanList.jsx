import { useMemo, useState, useEffect } from "react";
import { FiEdit } from "react-icons/fi";
export default function PlanList({ plans = [], isLoading = false, isAppending = false, error = "", onEdit = null, sortOrder = "desc" }) {
  const safePlans = useMemo(() => (Array.isArray(plans) ? plans : []), [plans]);
  const [localPlans, setLocalPlans] = useState(safePlans);
  const [animateList, setAnimateList] = useState(false);

  useEffect(() => {
    setLocalPlans(safePlans);
  }, [safePlans]);

  // Trigger entrance animation when plans update and not loading
  useEffect(() => {
    if (localPlans.length > 0 && !isLoading) {
      setAnimateList(false);
      const t = setTimeout(() => setAnimateList(true), 20);
      return () => clearTimeout(t);
    }
    setAnimateList(false);
  }, [localPlans, isLoading]);

  const showSkeletons = isLoading && localPlans.length === 0;

  const renderSkeletons = () => (
    <div className="space-y-4">
      {Array.from({ length: 3 }).map((_, idx) => (
        <div key={`skeleton-${idx}`} className="glass rounded-3xl p-5 border border-white/10 animate-pulse">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex-1 space-y-3">
              <div className="w-32 h-4 bg-white/10 rounded" />
              <div className="w-24 h-3 bg-white/10 rounded" />
              <div className="w-full h-3 bg-white/5 rounded" />
            </div>
            <div className="w-24 h-6 bg-white/10 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );

  const renderEmpty = () => (
    <div className="glass rounded-3xl p-6 text-center text-white/60 border border-white/10">
      No plans found for the selected filters.
    </div>
  );

  const renderError = () => (
    <div className="glass rounded-3xl p-6 text-center text-red-300 border border-red-500/30 bg-red-500/5">
      {error}
    </div>
  );

  const formatAmount = (value) => {
    if (value === null || value === undefined) return "--";
    const num = Number(value);
    if (Number.isNaN(num)) return String(value);
    return `₹ ${num.toLocaleString("en-IN")}`;
  };

  const formatDate = (value) => {
    if (!value) return "--";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return String(value);
    return parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  };

  const formatDuration = (duration, category) => {
    if (!duration || !category) return "--";
    return `${duration} ${category}`;
  };

  return (
    <section className="mt-10">
      <h3 className="text-[13px] font-medium text-white/40 mb-4 px-1">{sortOrder === "asc" ? "Plans (Oldest first)" : "Plans"}</h3>

      {showSkeletons && renderSkeletons()}
      {!showSkeletons && error && renderError()}
      {!showSkeletons && !error && localPlans.length === 0 && renderEmpty()}

      {!showSkeletons && !error && localPlans.length > 0 && (
        <div className="space-y-4">
          {localPlans.map((plan, index) => {
            const status = (plan.status || "").toLowerCase();
            const isActive = status === "active";
            const planName = plan.planName || plan.name || "Untitled";
            const durationLabel = formatDuration(plan.duration, plan.durationCategory || plan.duration_category);
            const amountLabel = formatAmount(plan.amount);
            const description = plan.description || "";
            const updatedLabel = formatDate(plan.timeStamp || plan.createdAt || plan.updatedAt);

            return (
              <div
                key={plan.objId || plan.id || plan.planId || planName}
                className={`glass rounded-3xl p-5 transform transition-all duration-300 ${
                  animateList ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-4 scale-95"
                }`}
                style={{ transitionDelay: `${index * 30}ms` }}
              >
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 text-white">
                      <h4 className="text-[15px] font-semibold">{planName}</h4>
                      <span className="text-[12px] text-white/60">• {durationLabel}</span>
                    </div>
                    {description && (
                      <p className="text-[12px] text-white/60 mt-2 leading-relaxed">
                        {description}
                      </p>
                    )}
                    <p className="text-[11px] text-white/40 mt-2">Updated: {updatedLabel}</p>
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
                        {isActive ? "Active" : "Inactive"}
                      </span>
                      <div className="text-right">
                        <p className="text-[11px] text-white/50">Amount</p>
                        <p className="text-lg font-bold text-white">{amountLabel}</p>
                      </div>
                    </div>
                    <div className="flex flex-col items-center justify-start gap-2">
                      <button
                        type="button"
                        onClick={() => onEdit && onEdit(plan)}
                        aria-label={`Edit ${planName}`}
                        className="p-2 rounded-md text-white/80 hover:text-white hover:bg-white/5 transition-colors"
                      >
                        <FiEdit />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {isAppending && (
            <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
              <div className="flex flex-col items-center justify-center gap-4 px-10 py-7 rounded-3xl bg-gray-950/85 border border-white/15 backdrop-blur-xl shadow-2xl">
                <span className="inline-block h-11 w-11 border-[3px] border-white/15 border-t-purple-400 rounded-full animate-spin" aria-hidden />
                <span className="text-[15px] font-semibold text-white/80 tracking-wide">Loading more plans...</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* <div className="flex justify-center gap-3 mt-6 px-1">
        <button
          type="button"
          className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/80 hover:bg-white/10 transition-colors px-4 py-2 text-xs font-semibold md:px-5 md:py-2.5 md:text-sm"
        >
          <span className="md:hidden">Prev</span>
          <span className="hidden md:inline">Previouse</span>
        </button>
        <button
          type="button"
          className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-[var(--primary)] text-white hover:bg-purple-700 transition-colors px-4 py-2 text-xs font-semibold md:px-5 md:py-2.5 md:text-sm shadow-[0_10px_30px_-10px_rgba(124,58,237,0.7)]"
        >
          <span className="md:hidden">Next</span>
          <span className="hidden md:inline">Next</span>
        </button>
      </div> */}
    </section>
  );
}