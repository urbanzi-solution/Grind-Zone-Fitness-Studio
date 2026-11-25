"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FiUser } from "react-icons/fi";

export default function DashboardRecentTrainers({ trainers = [], loading = false }) {
  const router = useRouter();
  const [localTrainers, setLocalTrainers] = useState(Array.isArray(trainers) ? trainers : []);
  const [animateList, setAnimateList] = useState(false);

  useEffect(() => {
    setLocalTrainers(Array.isArray(trainers) ? trainers : []);
  }, [trainers]);

  useEffect(() => {
    if (localTrainers.length > 0 && !loading) {
      setAnimateList(false);
      const t = setTimeout(() => setAnimateList(true), 20);
      return () => clearTimeout(t);
    }
    setAnimateList(false);
  }, [localTrainers, loading]);

  useEffect(() => {
    const handler = (e) => {
      const detail = (e && e.detail) || {};
      const dId = detail.trainerId || detail.trainer_id || detail.id;
      if (!dId) return;
      setLocalTrainers((prev) =>
        prev.map((t) => {
          const tId = t.trainerId || t.id || t.trainer_id;
          if (tId && String(tId) === String(dId)) {
            return {
              ...t,
              avatar: detail.avatar || t.avatar,
              trainerName: detail.trainerName || detail.trainer_name || t.trainerName || t.name,
            };
          }
          return t;
        })
      );
    };

    window.addEventListener("trainer-updated", handler);
    return () => window.removeEventListener("trainer-updated", handler);
  }, []);
  const formatDate = (value) => {
    if (!value) return "-";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return String(value);
    return parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  };

  const getInitials = (name) => {
    if (!name) return "-";
    return name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  };

  const badgeBase = "text-[11px] px-3 py-1 rounded-full font-semibold border";
  const genderClasses = {
    Male: "bg-blue-500/15 text-blue-300 border-blue-400/30",
    Female: "bg-pink-500/15 text-pink-300 border-pink-400/30",
  };

  const avatarFor = (name = "") =>
    `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=7c3aed&color=fff`;

  return (
    <section className="mt-10">
      <h3 className="text-[13px] font-medium text-white/40 mb-4 px-1">
        Recently Added Trainers
      </h3>

      {loading ? (
        <div className="glass rounded-3xl p-5 text-sm text-white/60">Loading trainers…</div>
      ) : localTrainers.length === 0 ? (
        <div className="glass rounded-3xl p-5 text-sm text-white/60">No trainers found.</div>
      ) : (
        <div className="space-y-5">
          {localTrainers.map((trainer, index) => {
            const trainerId = trainer.trainerId || trainer.id;
            const name = trainer.trainerName || trainer.name;

            const handleNavigate = () => {
              if (!trainerId) return;
              router.push(`/TrainerProfile?trainerId=${encodeURIComponent(trainerId)}`);
            };

            return (
              <button
                key={trainerId || trainer.trainerId}
                type="button"
                onClick={handleNavigate}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === " ") && trainerId) {
                    e.preventDefault();
                    handleNavigate();
                  }
                }}
                className={`glass w-full rounded-3xl p-5 text-left cursor-pointer transform transition-all duration-300 hover:border-white/20 hover:bg-white/5 focus:outline-none focus:ring-2 focus:ring-white/30 ${
                  animateList ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-4 scale-95"
                }`}
                style={{ transitionDelay: `${index * 30}ms` }}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={trainer.avatar || avatarFor(name)}
                      alt={name}
                      className="w-11 h-11 rounded-full object-cover border border-white/20"
                      onError={(e) => {
                        e.currentTarget.src = avatarFor(name);
                      }}
                    />
                    <div>
                      <h4 className="text-[15px] font-semibold text-white">{name}</h4>
                      <p className="text-[10px] text-white/40 font-medium tracking-wide">{trainerId}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span
                      className={`${badgeBase} ${genderClasses[trainer.gender] || "bg-white/10 text-white/70 border-white/20"}`}
                    >
                      {trainer.gender || "Gender"}
                    </span>
                    <p className="text-[9px] text-white/30 mt-1.5 font-medium">
                      JD: {formatDate(trainer.joiningDate)}
                    </p>
                  </div>
                </div>
                <div className="h-px bg-white/5 w-full mb-1"></div>
                <div className="flex items-center gap-2 text-white/80 text-xs font-medium">
                  <FiUser className="text-white/60" />
                  <span>{Number(trainer.activeClients || 0)} Clients</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}