"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function DashboardRecentMembers({ members = [], loading = false }) {
  const router = useRouter();
  const [localMembers, setLocalMembers] = useState(Array.isArray(members) ? members : []);
  const [animateList, setAnimateList] = useState(false);

  useEffect(() => {
    setLocalMembers(Array.isArray(members) ? members : []);
  }, [members]);

  useEffect(() => {
    if (localMembers.length > 0 && !loading) {
      setAnimateList(false);
      const t = setTimeout(() => setAnimateList(true), 20);
      return () => clearTimeout(t);
    }
    setAnimateList(false);
  }, [localMembers, loading]);

  useEffect(() => {
    const handler = (e) => {
      const detail = (e && e.detail) || {};
      const dId = detail.membershipId || detail.membership_id || detail.id;
      if (!dId) return;
      setLocalMembers((prev) =>
        prev.map((m) => {
          const mId = m.membershipId || m.membership_id || m.membershipId || m.id;
          if (mId && String(mId) === String(dId)) {
            return {
              ...m,
              avatar: detail.avatar || m.avatar,
              memberName: detail.memberName || detail.member_name || m.memberName || m.name,
            };
          }
          return m;
        })
      );
    };

    window.addEventListener("member-updated", handler);
    return () => window.removeEventListener("member-updated", handler);
  }, []);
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

  const getInitials = (name) => {
    if (!name) return "-";
    return name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  };

  const avatarFor = (name = "") =>
    `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=7c3aed&color=fff`;

  return (
    <section className="mt-10">
      <h3 className="text-[13px] font-medium text-white/40 mb-4 px-1">
        Recently Added Members
      </h3>

      {loading ? (
        <div className="glass rounded-3xl p-5 text-sm text-white/60">Loading recent members…</div>
      ) : localMembers.length === 0 ? (
        <div className="glass rounded-3xl p-5 text-sm text-white/60">No members found.</div>
      ) : (
        <div className="space-y-5">
          {localMembers.map((member, index) => {
            const noPlans = !member.latestPlan;
            const planName = member.latestPlan?.planName || "No plan assigned";
            const durationLabel = member.latestPlan
              ? `${member.latestPlan.duration} ${member.latestPlan.durationCategory}`
              : "-";
            const balanceLabel = formatCurrency(member.totalBalance || 0);
            const avatar = member.avatar || avatarFor(member.name);
            const membershipId = member.membershipId || member.membership_id;
            const isBlacklisted = Boolean(member.isBlacklisted || member.blacklisted || member.status === "Blacklisted");
            const badgeClass = noPlans || isBlacklisted
              ? "bg-red-500/15 text-red-300 border-red-400/30"
              : "bg-green-500/15 text-green-400 border-green-400/30";
            const badgeLabel = noPlans ? "Inactive" : isBlacklisted ? "Blacklisted" : "Active";
            const dotClass = noPlans || isBlacklisted ? "bg-red-400" : "bg-green-500";

            return (
              <button
                key={membershipId || member.membershipId}
                type="button"
                onClick={() => {
                  if (!membershipId) return;
                  router.push(`/MemberProfile?membershipId=${encodeURIComponent(membershipId)}`);
                }}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === " ") && membershipId) {
                    e.preventDefault();
                    router.push(`/MemberProfile?membershipId=${encodeURIComponent(membershipId)}`);
                  }
                }}
                className={`glass w-full rounded-3xl p-5 text-left transform transition-all duration-300 hover:border-white/20 hover:bg-white/5 focus:outline-none focus:ring-2 focus:ring-white/30 cursor-pointer ${
                  animateList ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-4 scale-95"
                }`}
                style={{ transitionDelay: `${index * 30}ms` }}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={avatar}
                      alt={member.name}
                      className="w-11 h-11 rounded-full object-cover border border-white/20"
                      onError={(e) => {
                        e.currentTarget.src = avatarFor(member.name);
                      }}
                    />
                    <div>
                      <h4 className="text-[15px] font-semibold text-white">
                        {member.name}
                      </h4>
                      <p className="text-[10px] text-white/40 font-medium tracking-wide">
                        {member.membershipId}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={`${badgeClass} text-[11px] px-3 py-1 rounded-full font-semibold border`}>
                      {badgeLabel}
                    </span>
                    <p className="text-[9px] text-white/30 mt-1.5 font-medium">
                      JD: {formatDate(member.joiningDate)}
                    </p>
                  </div>
                </div>

                <div className="h-px bg-white/5 w-full mb-4"></div>

                <div className="flex items-center justify-between text-[11px] font-medium">
                  <span className="text-white/50">{planName}</span>
                  <div className={`flex items-center gap-1.5 ${noPlans ? "text-red-300" : "text-white/70"}`}>
                    <span className={`w-1.5 h-1.5 ${dotClass} rounded-full ${noPlans ? "shadow-[0_0_8px_rgba(244,63,94,0.6)]" : "shadow-[0_0_8px_rgba(34,197,94,0.6)]"}`}></span>
                    <span>{noPlans ? "Inactive" : durationLabel}</span>
                  </div>
                  <span className="text-white/30">Total balance: {balanceLabel}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}