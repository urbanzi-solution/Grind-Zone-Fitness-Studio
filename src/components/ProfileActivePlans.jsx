import { useEffect, useMemo, useState } from "react";
import { FiArrowUpRight, FiEdit, FiPrinter } from "react-icons/fi";
import EditMembershipPlan from "./EditMembershipPlan";
import PrintBillModal from "./PrintBillModal";
import { useRouter } from "next/navigation";

const statusStyles = {
  Active: "bg-green-500/15 text-green-200 border border-green-500/25",
  Expired: "bg-amber-500/10 text-amber-200 border border-amber-500/25",
  Cancelled: "bg-rose-500/10 text-rose-200 border border-rose-500/25",
};

function formatCurrency(value) {
  const amount = Number(value || 0);
  if (Number.isNaN(amount)) return "--";
  return amount.toLocaleString("en-IN");
}

const formatDate = (dateStr) => {
  if (!dateStr) return "--";
  const parts = String(dateStr).split("-");
  if (parts.length === 3) {
    const [y, m, d] = parts.map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }
  return dateStr;
};

function PlanRow({ plan, onEdit, onPrint }) {
  const isEdited = !!(plan.edited || plan.raw?.edited);
  return (
    <div className="glass relative overflow-hidden rounded-2xl border border-white/10 px-4 py-3 shadow-lg">
      <div className="absolute inset-0 bg-gradient-to-br from-white/5 via-transparent to-transparent pointer-events-none" />

      {/* Three-column layout: left info | right details | edit icon */}
      <div className="flex items-stretch gap-2">

        {/* LEFT: Plan name, duration, activated */}
        <div className="flex flex-col justify-center gap-1 flex-1 min-w-0 text-sm text-white">
          <div className="text-base font-semibold truncate">{plan.name}</div>
          <span className="text-white/60">{plan.duration || "--"}</span>
          <span className="text-xs font-semibold text-green-500">Act: {formatDate(plan.activated)}</span>
        </div>

        {/* RIGHT DETAILS: status badge, amount, pending, expiry */}
        <div className="flex flex-col items-end justify-center gap-1 text-sm text-white pr-2">
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
              statusStyles[plan.status] || "bg-white/10 text-white/70 border border-white/15"
            }`}
          >
            {plan.status}
          </span>
          <span className="text-lg font-bold">₹ {formatCurrency(plan.amount)}</span>
          {plan.pendingBalance > 0 && (
            <span className="text-xs font-semibold text-amber-500">
              Pending ₹ {formatCurrency(plan.pendingBalance)}
            </span>
          )}
          <span className="text-xs font-semibold text-amber-500">Exp: {formatDate(plan.expiry)}</span>
        </div>

        {/* ACTIONS: print & edit icons, vertically centered */}
        <div className="flex items-center justify-center self-stretch pl-1 border-l border-white/10 gap-1">
          <button
            type="button"
            aria-label="Print bill"
            onClick={() => onPrint && onPrint(plan)}
            className="flex items-center justify-center w-8 h-8 rounded-lg transition-colors text-white/50 hover:text-white hover:bg-white/10"
          >
            <FiPrinter size={18} />
          </button>
          <button
            type="button"
            aria-label={isEdited ? "Edit plan (edited)" : "Edit plan"}
            onClick={() => onEdit && onEdit(plan)}
            className={`flex items-center justify-center w-8 h-8 rounded-lg transition-colors ${
              isEdited
                ? "text-amber-400 hover:text-amber-200 hover:bg-amber-500/10"
                : "text-white/50 hover:text-white hover:bg-white/10"
            }`}
          >
            <FiEdit size={20} />
          </button>
        </div>

      </div>
    </div>
  );
}

export default function ProfileActivePlans({ membershipId, refreshKey, onPlanUpdated, onPlansLoaded, memberName }) {
  const router = useRouter();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [viewAll, setViewAll] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editData, setEditData] = useState(null);
  const [printOpen, setPrintOpen] = useState(false);
  const [printData, setPrintData] = useState(null);

  useEffect(() => {
    if (!membershipId) {
      setPlans([]);
      return;
    }

    let cancelled = false;

    const fetchPlans = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch("/api/member_profile_recent_active_plans", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ membershipId, viewAll }),
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || "Unable to load plans");
        }

        const data = await res.json();

        // console.log("Full API response recent active plans:", data); // 👈 here

        if (!cancelled) {
          const loadedPlans = Array.isArray(data.plans) ? data.plans : [];
          setPlans(loadedPlans);
          if (onPlansLoaded) onPlansLoaded(loadedPlans);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load plans");
          setPlans([]);
          if (onPlansLoaded) onPlansLoaded([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchPlans();

    return () => {
      cancelled = true;
    };
  }, [membershipId, viewAll, refreshKey]);

  const visiblePlans = useMemo(() => {
    return viewAll ? plans : plans.slice(0, 3);
  }, [plans, viewAll]);

  const listClasses = viewAll ? "max-h-96 overflow-y-auto pr-1" : "";
  const toggleLabel = viewAll ? "View recent plans" : "View all plans";

  return (
    <div className="glass rounded-3xl border border-white/10 p-5 shadow-2xl">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-white/40">Plans</p>
          <h3 className="text-lg font-semibold text-white">Recent Active Plans</h3>
        </div>
        <button
          onClick={() => setViewAll((prev) => !prev)}
          className="inline-flex items-center gap-2 text-sm font-semibold text-white/70 hover:text-white"
        >
          {toggleLabel} <FiArrowUpRight />
        </button>
      </div>

      <div className={`flex flex-col gap-3 ${listClasses}`}>
        {loading && (
          <div className="glass rounded-2xl border border-white/10 px-4 py-3 text-sm text-white/70">
            Loading plans...
          </div>
        )}

        {!loading && error && (
          <div className="glass rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        )}

        {!loading && !error && visiblePlans.length === 0 && (
          <div className="glass rounded-2xl border border-white/10 px-4 py-3 text-sm text-white/60">
            No plans found.
          </div>
        )}

        {!loading &&
          !error &&
          visiblePlans.map((plan) => (
            <PlanRow
              key={plan.id || `${plan.name}-${plan.activated}`}
              plan={plan}
              onEdit={(p) => {
                setEditData(p.raw || p);
                setEditOpen(true);
              }}
              onPrint={(p) => {
                setPrintData(p);
                setPrintOpen(true);
              }}
            />
          ))}
      </div>

      <PrintBillModal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        plan={printData}
        memberName={memberName}
        membershipId={membershipId}
      />

      <EditMembershipPlan
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSave={(saved) => {
          setEditOpen(false);
          try {
            // saved is expected to be the server-formatted plan object
            const updatedId = saved?.membership_plan_id || saved?.id || saved?.membershipPlanId;
            if (!updatedId) return;
            setPlans((prev) =>
              prev.map((p) => {
                if (String(p.id) !== String(updatedId)) return p;
                // replace full plan display fields while preserving list order
                return {
                  ...p,
                  id: saved.id || p.id,
                  name: saved.name || p.name,
                  duration: saved.duration || p.duration,
                  activated: saved.activated || p.activated,
                  expiry: saved.expiry || p.expiry,
                  amount: typeof saved.amount !== "undefined" ? saved.amount : p.amount,
                  pendingBalance: typeof saved.pendingBalance !== "undefined" ? saved.pendingBalance : p.pendingBalance,
                  status: saved.status || p.status,
                  raw: { ...p.raw, ...(saved.raw || {}) },
                };
              })
            );
            // Trigger parent refresh to reload all data
            if (onPlanUpdated) {
              onPlanUpdated();
            }
          } catch (e) {
            // ignore
          }
        }}
        initialData={editData}
        isEdit={true}
        membershipId={membershipId}
      />
    </div>
  );
}