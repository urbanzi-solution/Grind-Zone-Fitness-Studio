"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FiMoreVertical, FiUserPlus, FiUsers, FiLayers } from "react-icons/fi";
import { TfiCalendar } from "react-icons/tfi";
import { IoSettingsSharp } from "react-icons/io5";
import { RiLogoutBoxRLine } from "react-icons/ri";
import Header from "@/components/Header";
import NavBar from "@/components/NavBar";
import DashboardStats from "@/components/DashboardStatCard";
import DashboardExpiringSoon from "@/components/DashboardExpiringSoon";
import DashboardRecentMembers from "@/components/DashboardRecentMembers";
import DashboardRecentTrainers from "@/components/DashboardRecentTrainers";
import DashboardRecentPlans from '@/components/DashboardRecentPlans';
import AddMemberForm from "@/components/AddMemberForm";
import AddTrainerForm from "@/components/AddTrainerForm";
import AddPlanForm from "@/components/AddPlanForm";
import { useNotification } from "@/context/NotificationContext";

export default function DashboardPage() {
  const router = useRouter();
  const notify = useNotification();
  const menuRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showMemberForm, setShowMemberForm] = useState(false);
  const [showTrainerForm, setShowTrainerForm] = useState(false);
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [members, setMembers] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stats, setStats] = useState({ totalMembers: 0, pendingBalance: 0, totalMonthlyRevenue: 0, totalRevenue: 0 });
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState("");

  const normalizeMember = (member) => {
    const membershipId =
      member?.membershipId || member?.membership_id || member?.memberId || member?.id || "";

    const latestPlan = member?.latestPlan
      || (member?.planName
        ? {
          planName: member.planName,
          duration: member.duration || member.durationValue,
          durationCategory: member.durationCategory,
        }
        : null);

    return {
      membershipId,
      memberId: membershipId,
      name: member?.name || member?.member_name || member?.memberName || "",
      joiningDate: member?.joiningDate || member?.joinDate || member?.joining_date || "",
      latestPlan,
      totalBalance: Number(member?.totalBalance ?? member?.balance ?? member?.pendingBalance ?? 0),
      isBlacklisted: Boolean(member?.isBlacklisted || member?.blacklisted),
      status: member?.status || (member?.isBlacklisted ? "Blacklisted" : "Active"),
      avatar: member?.avatar,
    };
  };

  const normalizeTrainer = (trainer) => ({
    trainerId: trainer?.trainerId || trainer?.trainer_id || trainer?.memberId || trainer?.id || "",
    trainerName: trainer?.trainerName || trainer?.trainer_name || trainer?.name || "",
    joiningDate: trainer?.joiningDate || trainer?.joinDate || trainer?.joining_date || "",
    gender: trainer?.gender || "",
    activeClients: trainer?.activeClients || trainer?.clientCount || trainer?.clients || 0,
    avatar: trainer?.avatar,
  });

  const normalizePlan = (plan) => {
    const durationCategory = plan?.durationCategory || plan?.duration_category || "month";
    const durationValue = plan?.durationValue ?? plan?.duration ?? "";

    return {
      planName: plan?.planName || plan?.plan_name || plan?.name || "",
      duration: durationValue,
      durationCategory,
      description: plan?.description || "",
      amount: Number(plan?.amount ?? 0),
      status: (plan?.status || "active").toLowerCase(),
      timeStamp: plan?.timeStamp || plan?.timestamp || new Date().toISOString(),
    };
  };

  const handleSignOut = useCallback(async () => {
    try {
      setMenuOpen(false);
      await fetch("/api/logout", { method: "POST", credentials: "include" });
      document.cookie = "access_token=; Max-Age=0; path=/;";
      document.cookie = "refresh_token=; Max-Age=0; path=/;";
    } catch {
      // logout best-effort
    } finally {
      notify("success", "Logged out successfully.");
      router.replace("/Login");
      router.refresh();
    }
  }, [router, notify]);

  const menuOptions = [
    {
      label: "Add Member",
      icon: FiUserPlus,
      onClick: () => {
        setShowMemberForm(true);
        setMenuOpen(false);
      },
    },
    {
      label: "Add Trainer",
      icon: FiUsers,
      onClick: () => {
        setShowTrainerForm(true);
        setMenuOpen(false);
      },
    },
    {
      label: "Add Plan",
      icon: FiLayers,
      onClick: () => {
        setShowPlanForm(true);
        setMenuOpen(false);
      },
    },
    {
      label: "Attendance Ledger",
      icon: TfiCalendar,
      onClick: () => {
        router.push("/MembersAttendanceLog");
        setMenuOpen(false);
      },
    },
    {
      label: "Settings",
      icon: IoSettingsSharp,
      onClick: () => {
        router.push("/Settings");
        setMenuOpen(false);
      },
    },
    {
      label: "Sign Out",
      icon: RiLogoutBoxRLine,
      onClick: handleSignOut,
      variant: "danger",
    },

    // {
    //   label: "Trainers Attendance Ledger",
    //   icon: FiCalendar,
    //   onClick: () => {
    //     router.push("/DetailedAttendance");
    //     setMenuOpen(false);
    //   },
    // },
  ];

  const fetchDashboardData = useCallback(async (signal) => {
    try {
      setLoading(true);
      const response = await fetch("/api/dashboard_data", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        signal,
      });

      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error || "Unable to load dashboard data.");
      }

      setMembers(Array.isArray(payload.members) ? payload.members.map(normalizeMember) : []);
      setTrainers(Array.isArray(payload.trainers) ? payload.trainers.map(normalizeTrainer) : []);
      setPlans(Array.isArray(payload.plans) ? payload.plans.map(normalizePlan) : []);
      setError("");
    } catch (err) {
      if (err?.name === "AbortError") return;
      setError(err?.message || "Unable to load dashboard data.");
      setMembers([]);
      setTrainers([]);
      setPlans([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchStats = useCallback(async () => {
    try {
      setStatsLoading(true);
      const res = await fetch("/api/dashboard_stat", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to load stats");
      setStats({
        totalMembers: Number(data.totalMembers) || 0,
        pendingBalance: Number(data.pendingBalance) || 0,
        totalMonthlyRevenue: Number(data.totalMonthlyRevenue) || 0,
        totalRevenue: Number(data.totalRevenue) || 0,
      });
      setStatsError("");
    } catch (err) {
      setStatsError(err?.message || "Unable to load stats");
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchDashboardData(controller.signal);
    return () => controller.abort();
  }, [fetchDashboardData]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleMemberSaved = (payload) => {
    const normalized = normalizeMember(payload);
    setMembers((prev) => {
      const filtered = prev.filter(
        (m) => (m.membershipId || m.memberId || m.id || "") !== (normalized.membershipId || normalized.memberId || normalized.id || "")
      );
      return [normalized, ...filtered];
    });
    // Instant stats update; fetchStats will replace with accurate API data
    const pendingDelta = Number(payload.planPendingAmount ?? 0);
    setStats((prev) => ({
      ...prev,
      totalMembers: prev.totalMembers + 1,
      pendingBalance: prev.pendingBalance + pendingDelta,
    }));
    fetchDashboardData();
    fetchStats();
    setShowMemberForm(false);
  };

  const handleTrainerSaved = (payload) => {
    const normalized = normalizeTrainer(payload);
    setTrainers((prev) => {
      const filtered = prev.filter(
        (t) => (t.trainerId || t.id || "") !== (normalized.trainerId || normalized.id || "")
      );
      return [normalized, ...filtered];
    });
    fetchDashboardData();
    setShowTrainerForm(false);
  };

  const handlePlanSaved = (payload) => {
    const normalized = normalizePlan(payload);
    setPlans((prev) => {
      const filtered = prev.filter((p) => (p.planName || "") !== (normalized.planName || ""));
      return [normalized, ...filtered];
    });
    fetchDashboardData();
    setShowPlanForm(false);
  };

  return (
    <div className="relative min-h-screen">
      <div className="header-glow" />

      <NavBar />

      {/* <div className="md:ml-64 md:mr-64 pb-32 px-6"> */}
      <div className="md:ml-10 md:mr-10 lg:ml-25 lg:mr-25 xl:ml-64 xl:mr-64 pb-32 px-6">
        <Header />

        {error && (
          <div className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-100">
            {error}
          </div>
        )}

        <div className="mt-10 flex items-center justify-between gap-4">
          <h1 className="text-4xl font-serif">Good Morning</h1>
          <div ref={menuRef} className="relative">
            <button
              onClick={() => setMenuOpen((prev) => !prev)}
              className="glass flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 text-white transition hover:border-white/30 hover:bg-white/10"
              aria-label="More actions"
            >
              <FiMoreVertical size={20} />
            </button>

            {menuOpen && (
              <div className="glass absolute right-0 top-12 z-50 w-52 origin-top-right rounded-2xl border border-white/10 p-2 shadow-2xl backdrop-blur-2xl transition duration-150 ease-out">
                {menuOptions.map(({ label, icon: Icon, onClick, variant }) => {
                  const danger = variant === "danger";
                  const itemBase = danger
                    ? "border border-red-500/30 text-red-200 hover:bg-red-500/10"
                    : "text-white/80 hover:bg-white/10";
                  const iconBase = danger
                    ? "bg-red-500/10 text-red-200"
                    : "bg-white/5 text-white/70";

                  return (
                    <button
                      key={label}
                      onClick={onClick}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${itemBase}`}
                    >
                      <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${iconBase}`}>
                        <Icon size={16} />
                      </span>
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Stats */}
        <div className="mt-8">
          <DashboardStats stats={stats} loading={statsLoading} error={statsError} />
        </div>

        <DashboardExpiringSoon />

        <DashboardRecentMembers members={members} loading={loading} />

        <DashboardRecentTrainers trainers={trainers} loading={loading} />

        <DashboardRecentPlans plans={plans} loading={loading} />

      </div>

      <AddMemberForm
        open={showMemberForm}
        onClose={() => setShowMemberForm(false)}
        onSave={handleMemberSaved}
      />
      <AddTrainerForm
        open={showTrainerForm}
        onClose={() => setShowTrainerForm(false)}
        onSave={handleTrainerSaved}
      />
      <AddPlanForm
        open={showPlanForm}
        onClose={() => setShowPlanForm(false)}
        onSave={handlePlanSaved}
      />
    </div>
  );
}