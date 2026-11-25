"use client";

import { useMemo, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FiUser } from "react-icons/fi";

/**
 * LazyAvatar — shows the alphabetic fallback avatar immediately,
 * preloads the real image in the background, then swaps it in once ready.
 */
function LazyAvatar({ src, fallbackSrc, alt, className }) {
  const [displaySrc, setDisplaySrc] = useState(fallbackSrc);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    // Reset when the source changes
    setDisplaySrc(fallbackSrc);
    setLoaded(false);

    if (!src || src === fallbackSrc) return;

    const img = new window.Image();
    img.src = src;
    img.onload = () => {
      setDisplaySrc(src);
      setLoaded(true);
    };
    img.onerror = () => {
      // Keep showing the fallback
      setDisplaySrc(fallbackSrc);
    };

    return () => {
      img.onload = null;
      img.onerror = null;
    };
  }, [src, fallbackSrc]);

  return (
    <img
      src={displaySrc}
      alt={alt}
      className={className}
      loading="lazy"
      style={{
        transition: "opacity 0.3s ease",
        opacity: loaded || displaySrc === fallbackSrc ? 1 : 0.7,
      }}
      onError={(e) => {
        e.currentTarget.src = fallbackSrc;
      }}
    />
  );
}

export default function TrainersList({ trainers = [], isLoading = false, isAppending = false, error = "", sortOrder = "desc" }) {
  const router = useRouter();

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

  const avatarFor = (name = "") =>
    `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=7c3aed&color=fff`;

  const statusClasses = useMemo(
    () => ({
      Male: "bg-blue-500/15 text-blue-300 border-blue-400/30",
      Female: "bg-pink-500/15 text-pink-300 border-pink-400/30",
    }),
    []
  );

  const badgeBase = "text-[11px] px-3 py-1 rounded-full font-semibold border";

  const renderSkeletons = () => (
    <div className="space-y-5">
      {Array.from({ length: 3 }).map((_, idx) => (
        <div
          key={`skeleton-${idx}`}
          className="glass rounded-3xl p-5 border border-white/10 animate-pulse"
        >
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-full bg-white/10" />
              <div className="space-y-2">
                <span className="block w-24 h-3 bg-white/10 rounded" />
                <span className="block w-14 h-2 bg-white/5 rounded" />
              </div>
            </div>
            <span className="w-16 h-5 bg-white/10 rounded-full" />
          </div>
          <div className="h-px bg-white/5 w-full mb-4" />
          <div className="flex items-center gap-2 text-white/50 text-xs font-medium">
            <span className="w-20 h-3 bg-white/10 rounded" />
          </div>
        </div>
      ))}
    </div>
  );

  const renderEmpty = () => (
    <div className="glass rounded-3xl p-6 text-center text-white/60 border border-white/10">
      No trainers found for the selected filters.
    </div>
  );

  const renderError = () => (
    <div className="glass rounded-3xl p-6 text-center text-red-300 border border-red-500/30 bg-red-500/5">
      {error}
    </div>
  );

  const safeTrainers = Array.isArray(trainers) ? trainers : [];
  const [localTrainers, setLocalTrainers] = useState(safeTrainers);
  const [animateList, setAnimateList] = useState(false);

  useEffect(() => {
    setLocalTrainers(safeTrainers);
  }, [trainers]);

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

  // Trigger list entrance animation when trainers update and loading finishes
  useEffect(() => {
    if (localTrainers.length > 0 && !isLoading) {
      setAnimateList(false);
      const t = setTimeout(() => setAnimateList(true), 20);
      return () => clearTimeout(t);
    }
    setAnimateList(false);
  }, [localTrainers, isLoading]);

  const showSkeletons = isLoading && localTrainers.length === 0;

  return (
    <section className="mt-10">
      <h3 className="text-[13px] font-medium text-white/40 mb-4 px-1">{sortOrder === "asc" ? "Trainers (Oldest first)" : "Latest Trainers"}</h3>

      {showSkeletons && renderSkeletons()}
      {!showSkeletons && error && renderError()}
      {!showSkeletons && !error && localTrainers.length === 0 && renderEmpty()}

      {!showSkeletons && !error && localTrainers.length > 0 && (
        <div className="space-y-5">
          {localTrainers.map((trainer, index) => {
            const name = trainer.trainerName || trainer.name || "Unknown";
            const id = trainer.trainerId || trainer.id;
            const gender = trainer.gender || "";
            const activeClients = Number(trainer.activeClients || trainer.clientCount || 0);
            const joinLabel = trainer.joiningDate ? `JD: ${formatDate(trainer.joiningDate)}` : "JD: --";
            const badgeClass = statusClasses[gender] || "bg-white/10 text-white/70 border-white/20";
            const avatar = trainer.avatar || avatarFor(name);

            return (
              <div
                key={id || name}
                className={`glass rounded-3xl p-5 cursor-pointer transform transition-all duration-300 hover:border-white/15 ${animateList ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-4 scale-95"
                  }`}
                style={{ transitionDelay: `${index * 30}ms` }}
                onClick={() => {
                  const target = id ? `/TrainerProfile?trainerId=${encodeURIComponent(id)}` : "/TrainerProfile";
                  router.push(target);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    const target = id ? `/TrainerProfile?trainerId=${encodeURIComponent(id)}` : "/TrainerProfile";
                    router.push(target);
                  }
                }}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <LazyAvatar
                      src={avatar}
                      fallbackSrc={avatarFor(name)}
                      alt={name}
                      className="w-11 h-11 rounded-full object-cover border border-white/20"
                    />
                    <div>
                      <h4 className="text-[15px] font-semibold text-white">{name}</h4>
                      <p className="text-[10px] text-white/40 font-medium tracking-wide">{id || "--"}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={`${badgeBase} ${badgeClass}`}>
                      {gender || "Trainer"}
                    </span>
                    <p className="text-[9px] text-white/30 mt-1.5 font-medium">{joinLabel}</p>
                  </div>
                </div>

                <div className="h-px bg-white/5 w-full mb-4"></div>

                <div className="flex items-center justify-between gap-2 text-white/80 text-xs font-medium">
                  <div className="flex items-center gap-2">
                    <FiUser className="text-white/60" />
                    <span>{activeClients} Clients</span>
                  </div>
                  {trainer.isBlacklisted && (
                    <span className={`${badgeBase} bg-red-500/15 text-red-300 border-red-400/30`}>
                      Blacklisted
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {isAppending && (
            <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
              <div className="flex flex-col items-center justify-center gap-4 px-10 py-7 rounded-3xl bg-gray-950/85 border border-white/15 backdrop-blur-xl shadow-2xl">
                <span className="inline-block h-11 w-11 border-[3px] border-white/15 border-t-purple-400 rounded-full animate-spin" aria-hidden />
                <span className="text-[15px] font-semibold text-white/80 tracking-wide">Loading more trainers...</span>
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