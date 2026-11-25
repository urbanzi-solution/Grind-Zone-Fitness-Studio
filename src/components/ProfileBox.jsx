import { FiAlertCircle, FiCheckCircle } from "react-icons/fi";

export default function ProfileBox({
  name,
  memberId,
  status,
  balanceDue,
  onAddBalance,
  onAddPlan,
  onRenewPlan,
}) {
  const isActive = status?.toLowerCase() === "active";
  const hasBalanceDue = typeof balanceDue === "number" && balanceDue > 0;

  return (
    <div className="glass relative overflow-hidden rounded-3xl border border-white/10 px-5 py-6 shadow-2xl">
      <div className="absolute inset-0 bg-gradient-to-br from-white/5 via-white/0 to-white/0 pointer-events-none" />

      <div className="relative flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-xs text-white/50">{memberId}</p>
          <h2 className="text-xl font-semibold tracking-tight text-white">
            {name}
          </h2>
          <div className="flex items-center gap-2 text-xs text-white/60">
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${
              isActive
                ? "bg-green-500/15 text-green-300 border border-green-500/30"
                : "bg-rose-500/10 text-rose-200 border border-rose-500/30"
            }`}
          >
            {isActive ? <FiCheckCircle /> : <FiAlertCircle />}
            {status} Member
          </span>
          {hasBalanceDue && (
            <span className="rounded-full bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-200 border border-rose-500/30">
              Balance Due: ₹{balanceDue}
            </span>
          )}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3 text-sm">
        <button
          type="button"
          onClick={onAddBalance}
          className="rounded-2xl border border-white/15 bg-white/5 px-4 py-3 font-semibold text-white shadow-[0_10px_40px_-20px_rgba(124,58,237,0.7)] transition hover:border-white/30 hover:bg-white/10"
        >
          Add Balance
        </button>
        <button
          type="button"
          onClick={onRenewPlan}
          className="rounded-2xl bg-gradient-to-r from-[#7c3aed] to-[#a855f7] px-4 py-3 font-semibold text-white shadow-[0_10px_50px_-15px_rgba(124,58,237,0.9)] transition hover:brightness-110"
        >
          Renew Plan
        </button>
        <button
          type="button"
          onClick={onAddPlan}
          className="flex items-center justify-center rounded-2xl border font-semibold border-white/15 bg-white/5 p-3 text-white shadow-[0_10px_40px_-20px_rgba(124,58,237,0.7)] transition hover:border-white/30 hover:bg-white/10"
          aria-label="Add new plan"
        >
          Add New Plan
        </button>

      </div>
    </div>
  );
}
