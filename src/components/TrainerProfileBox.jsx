import { FiAlertCircle, FiCheckCircle } from "react-icons/fi";
import { FaPlus } from "react-icons/fa6";

export default function TrainerProfileBox({
  name,
  trainerId,
  status,
}) {
  const isActive = status?.toLowerCase() === "active";

  return (
    <div className="glass relative overflow-hidden rounded-3xl border border-white/10 px-5 py-6 shadow-2xl">
      <div className="absolute inset-0 bg-gradient-to-br from-white/5 via-white/0 to-white/0 pointer-events-none" />

      <div className="relative flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          {trainerId && (
            <p className="text-xs text-white/50">ID: {trainerId}</p>
          )}
          <h2 className="text-xl font-semibold tracking-tight text-white">
            {name}
          </h2>
          <p>Trainer</p>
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
            {status} Employee
          </span>
        </div>
      </div>


    </div>
  );
}
