// src\components\MembersList.jsx
"use client";

import { useMemo, useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { FiMessageSquare, FiX } from "react-icons/fi";
import SendWhatsAppModal from "@/components/SendWhatsAppModal";

/**
 * LazyAvatar — shows the alphabetic fallback avatar immediately,
 * preloads the real image in the background, then swaps it in once ready.
 */
function LazyAvatar({ src, fallbackSrc, alt, className, onClick }) {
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
      onClick={onClick}
    />
  );
}

export default function MembersList({
  members = [],
  isLoading = false,
  isRefreshing = false,
  isAppending = false,
  error = "",
  sortOrder = "desc",
}) {
  const router = useRouter();
  const [showPlans, setShowPlans] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const prevLengthRef = useRef(0);
  const batchStartRef = useRef(0);
  const [revealedCount, setRevealedCount] = useState(0);
  const [whatsappModalOpen, setWhatsappModalOpen] = useState(false);

  const toggleSelect = (e, memberId) => {
    e.stopPropagation();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(memberId)) next.delete(memberId);
      else next.add(memberId);
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const statusClasses = useMemo(
    () => ({
      Active: "bg-green-500/15 text-green-400 border-green-400/30",
      "Expire Today": "bg-amber-500/15 text-amber-300 border-amber-400/30",
      Expired: "bg-red-500/15 text-red-400 border-red-400/30",
      "Pending Balance": "bg-orange-500/15 text-orange-400 border-orange-400/30",
      Blacklisted: "bg-red-500/15 text-red-300 border-red-400/30",
      Inactive: "bg-zinc-500/15 text-zinc-400 border-zinc-400/30",
    }),
    []
  );

  const badgeBase = "text-[11px] px-3 py-1 rounded-full font-semibold border";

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

  const renderLoading = () => (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <span className="inline-block h-12 w-12 rounded-full border-4 border-white/10 border-t-purple-500 animate-spin" aria-hidden />
      <span className="text-[13px] font-semibold text-white/50 tracking-wide">Loading...</span>
    </div>
  );

  const renderEmpty = () => (
    <div className="glass rounded-3xl p-6 text-center text-white/60 border border-white/10">
      No members found for the selected filters.
    </div>
  );

  const renderError = () => (
    <div className="glass rounded-3xl p-6 text-center text-red-300 border border-red-500/30 bg-red-500/5">
      {error}
    </div>
  );

  const safeMembers = Array.isArray(members) ? members : [];
  const [localMembers, setLocalMembers] = useState(safeMembers);

  useEffect(() => {
    setLocalMembers(Array.isArray(members) ? members : []);
  }, [members]);

  useEffect(() => {
    const handler = (e) => {
      const detail = (e && e.detail) || {};
      const dId = detail.membershipId || detail.membership_id || detail.id;
      if (!dId) return;
      setLocalMembers((prev) =>
        prev.map((m) => {
          const mId = m.memberId || m.membershipId || m.id || m.membership_id;
          if (mId && String(mId) === String(dId)) {
            return {
              ...m,
              avatar: detail.avatar || m.avatar,
              member_name: detail.member_name || detail.memberName || m.member_name || m.name,
              name: detail.memberName || detail.member_name || m.name,
            };
          }
          return m;
        })
      );
    };

    window.addEventListener("member-updated", handler);
    return () => window.removeEventListener("member-updated", handler);
  }, []);

  // Only animate newly appended items; keep already-visible items stable
  useEffect(() => {
    const count = localMembers.length;
    if (count === 0 || (isLoading && !isAppending)) {
      prevLengthRef.current = 0;
      batchStartRef.current = 0;
      setRevealedCount(0);
      return;
    }
    const prev = prevLengthRef.current;
    batchStartRef.current = prev;
    prevLengthRef.current = count;
    // Existing items stay visible immediately; new items animate in
    setRevealedCount(prev);
    const t = setTimeout(() => setRevealedCount(count), 10);
    return () => clearTimeout(t);
  }, [localMembers.length, isLoading, isAppending]);

  const showLoading = isLoading && localMembers.length === 0;

  return (
    <section className="mt-10">
      <div className="flex items-center justify-between mb-4 px-1 gap-3">
        <h3 className="text-[13px] font-medium text-white/40">{sortOrder === "asc" ? "Members (Oldest first)" : "Latest Members"}</h3>
        <div className="flex items-center gap-4">
          {isRefreshing && localMembers.length > 0 && (
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold text-white/60">
              <span className="inline-block h-3.5 w-3.5 border-2 border-white/25 border-t-white/80 rounded-full animate-spin" aria-hidden />
              <span>Updating...</span>
            </div>
          )}
          <label className="inline-flex items-center gap-2 cursor-pointer select-none text-[12px] font-semibold text-white/70">
            <span>Show Plans</span>
            <span
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
                showPlans ? "bg-green-500/70" : "bg-white/10"
              }`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={showPlans}
                onChange={(e) => setShowPlans(e.target.checked)}
                aria-label="Toggle member plans visibility"
              />
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow transform transition ${
                  showPlans ? "translate-x-5" : "translate-x-1"
                }`}
              ></span>
            </span>
          </label>
        </div>
      </div>

      {showLoading && renderLoading()}
      {!showLoading && error && renderError()}
      {!showLoading && !error && localMembers.length === 0 && renderEmpty()}

      {localMembers.length > 0 && !error && (
        <div className="space-y-5">
          {localMembers.map((member, index) => {
            const id = member.memberId || member.id;
            const name = member.name || "Unknown";
            const plans = Array.isArray(member.plans) ? member.plans : [];

            // Deduplicate plans by name: keep only one entry per plan name
            // (prefer the active/latest one — plans are already sorted desc by date)
            const deduplicatedPlans = (() => {
              const seen = new Set();
              return plans.filter((p) => {
                if (seen.has(p.name)) return false;
                seen.add(p.name);
                return true;
              });
            })();

            const primaryPlan = member.primaryPlan || plans[0] || null;
            const joinLabel = member.joiningDate ? `JD: ${formatDate(member.joiningDate)}` : "JD: --";
            const membershipLabel = primaryPlan?.name || "No active membership";
            const totalBalance = Number(member.totalBalance || 0);
            const basePaymentStatus = totalBalance > 0 ? "Pending Balance" : "Fully Paid";
            const duesLabel = totalBalance > 0 ? `Pending: ₹${totalBalance}` : "No Pending Dues";

            // --- Status badge (fully driven by backend `status` field) ---
            // The backend already accounts for:
            //   "Expire Today"  → only when no other active plan exists beyond today
            //   "Inactive"      → no plans at all
            //   "Expired"       → all plans expired, none active
            //   "Active"        → at least one plan running beyond today
            const displayStatus = member.status || "Active";
            const displayBadgeClass =
              statusClasses[displayStatus] ||
              "bg-green-500/15 text-green-400 border-green-400/30";

            // Payment dot colour reflects the member's overall activity state
            const isFullyInactive = displayStatus === "Inactive";
            const isExpiredOrExpiring =
              displayStatus === "Expired" || displayStatus === "Expire Today";
            const paymentTextClass =
              isFullyInactive || isExpiredOrExpiring ? "text-red-300" : "text-white/70";
            const paymentDotClass =
              isFullyInactive || isExpiredOrExpiring
                ? "w-1.5 h-1.5 bg-red-500 rounded-full shadow-[0_0_8px_rgba(244,63,94,0.6)]"
                : "w-1.5 h-1.5 bg-green-500 rounded-full shadow-[0_0_8px_rgba(34,197,94,0.6)]";

            // Payment amount label
            const displayPaymentStatus =
              isFullyInactive && basePaymentStatus === "Fully Paid"
                ? "Inactive"
                : basePaymentStatus;

            const avatar = member.avatar || avatarFor(name);

            const handleNavigate = () => {
              const target = id ? `/MemberProfile?membershipId=${encodeURIComponent(id)}` : "/MemberProfile";
              router.push(target);
            };

            return (
              <div
                key={id || name}
                className={`glass rounded-3xl p-5 cursor-pointer transform transition-[opacity,transform] duration-150 hover:border-white/15 ${
                  index < revealedCount ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-2 scale-95"
                }`}
                style={{ transitionDelay: `${Math.max(0, index - batchStartRef.current) * 12}ms` }}
                onClick={handleNavigate}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleNavigate();
                  }
                }}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="relative" onClick={(e) => e.stopPropagation()}>
                      <LazyAvatar
                        src={avatar}
                        fallbackSrc={avatarFor(name)}
                        alt={name}
                        className={`w-11 h-11 rounded-full object-cover border transition ${selectedIds.has(id) ? "border-green-400/60 opacity-60" : "border-white/20"}`}
                        onClick={(e) => toggleSelect(e, id)}
                      />
                      {selectedIds.has(id) && (
                        <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-green-500 border border-black flex items-center justify-center">
                          <FiMessageSquare size={8} className="text-white" />
                        </span>
                      )}
                    </div>
                    <div>
                      <h4 className="text-[15px] font-semibold text-white">{name}</h4>
                      <p className="text-[10px] text-white/40 font-medium tracking-wide">{id || "--"}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={`${badgeBase} ${displayBadgeClass}`}>
                      {displayStatus}
                    </span>
                    <p className="text-[9px] text-white/30 mt-1.5 font-medium">{joinLabel}</p>
                  </div>
                </div>

                {showPlans && deduplicatedPlans.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px] font-semibold text-white/70 mb-4">
                    {deduplicatedPlans.map((plan) => (
                      <div
                        key={plan.membershipPlanId || plan.name}
                        className="bg-white/5 border border-white/10 rounded-2xl px-3 py-2 flex justify-between items-center"
                      >
                        <span className="text-white/50">{plan.name}</span>
                        {(() => {
                          const daysLeft = Number.isFinite(plan?.daysToExpire)
                            ? plan.daysToExpire
                            : null;
                          const clampedDays = daysLeft === null ? null : Math.max(daysLeft, 0);
                          const colorClass =
                            daysLeft === null
                              ? "text-white/50"
                              : daysLeft <= 3
                              ? "text-red-400"
                              : daysLeft <= 7
                              ? "text-orange-400"
                              : "text-white/70";

                          return (
                            <span className="text-right">
                              <span className="block text-white">
                                {plan.expDate ? `Exp: ${formatDate(plan.expDate)}` : "--"}
                              </span>
                              <span className={`block text-[10px] font-semibold ${colorClass}`}>
                                {clampedDays === null
                                  ? "Exp within: --"
                                  : `Exp within: ${clampedDays} days`}
                              </span>
                            </span>
                          );
                        })()}
                      </div>
                    ))}
                  </div>
                )}

                <div className="h-px bg-white/5 w-full mb-4"></div>

                <div className="flex items-center justify-between text-[11px] font-medium">
                  <span className="text-white/50">{membershipLabel}</span>
                  <div className="flex items-center gap-1.5">
                    <span className={paymentDotClass} aria-hidden></span>
                    <span className={paymentTextClass}>{displayPaymentStatus}</span>
                  </div>
                  <span className={totalBalance > 0 ? "text-orange-400" : "text-white/30"}>{duesLabel}</span>
                </div>
              </div>
            );
          })}

          {revealedCount < localMembers.length && !isAppending && (
            <div className="flex items-center justify-center gap-2 text-[12px] text-white/50 py-2">
              <span className="inline-block h-4 w-4 border-2 border-white/25 border-t-purple-400 rounded-full animate-spin" aria-hidden />
              <span>Loading more members...</span>
            </div>
          )}

          {isAppending && (
            <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
              <div className="flex flex-col items-center justify-center gap-4 px-10 py-7 rounded-3xl bg-gray-950/85 border border-white/15 backdrop-blur-xl shadow-2xl">
                <span className="inline-block h-11 w-11 border-[3px] border-white/15 border-t-purple-400 rounded-full animate-spin" aria-hidden />
                <span className="text-[15px] font-semibold text-white/80 tracking-wide">Loading more members...</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Floating WhatsApp bulk action bar */}
      {selectedIds.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[1000] flex items-center gap-3 px-5 py-3 rounded-2xl bg-gray-900/90 border border-white/20 shadow-2xl backdrop-blur-xl">
          <span className="text-[13px] font-semibold text-white/80">{selectedIds.size} selected</span>
          <button
            type="button"
            onClick={() => setWhatsappModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-green-600/80 border border-green-500/40 text-white text-[13px] font-semibold hover:bg-green-600 transition"
          >
            <FiMessageSquare size={14} /> Send WhatsApp
          </button>
          <button
            type="button"
            onClick={clearSelection}
            className="p-2 rounded-xl bg-white/5 border border-white/10 text-white/50 hover:text-white hover:bg-white/10 transition"
          >
            <FiX size={14} />
          </button>
        </div>
      )}

      <SendWhatsAppModal
        isOpen={whatsappModalOpen}
        onClose={() => { setWhatsappModalOpen(false); clearSelection(); }}
        members={localMembers
          .filter((m) => selectedIds.has(m.memberId || m.id))
          .map((m) => ({ memberId: m.memberId || m.id, name: m.name }))}
      />
    </section>
  );
}