"use client";

import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { FiArrowLeft, FiMoreVertical, FiEdit3, FiAlertTriangle, FiTrash2, FiMessageSquare, FiCpu, FiLink, FiX } from "react-icons/fi";
import SendWhatsAppModal from "@/components/SendWhatsAppModal";
import Response from "@/components/Response";
import { RxAvatar } from "react-icons/rx";
import NavBar from "@/components/NavBar";
import ProfileBox from "@/components/ProfileBox";
import BioData from "@/components/BioData";
import ProfileDailyAttendance from "@/components/ProfileDailyAttendance";
import ProfileActivePlans from "@/components/ProfileActivePlans";
import ProfileRecentTransactions from "@/components/ProfileRecentTransactions";
import AddMemberForm from "@/components/AddMemberForm";
import AddProPic from "@/components/AddUserProPic";
import AddMembersPlan from "@/components/AddMembersPlan";
import AddBalance from "@/components/AddBalance";
import AddRenewal from "@/components/AddRenewal";
import AddToBlacklist from "@/components/AddToBlacklist";
import DeleteUserConfirmation from "@/components/DeleteUserConfirmation";

// ── Fingerprint device link section ──────────────────────────────────────────
function DeviceLinkSection({ membershipId, initialDeviceUserId, onLinked }) {
  const [deviceUserId, setDeviceUserId] = useState(initialDeviceUserId || "");
  const [editing, setEditing]           = useState(false);
  const [inputVal, setInputVal]         = useState("");
  const [saving, setSaving]             = useState(false);
  const [error, setError]               = useState("");
  const [success, setSuccess]           = useState("");

  // Keep local state in sync when parent memberData loads/changes
  useEffect(() => {
    setDeviceUserId(initialDeviceUserId || "");
  }, [initialDeviceUserId]);

  const openEdit = () => {
    setInputVal(deviceUserId);
    setEditing(true);
    setError("");
    setSuccess("");
  };

  const handleSave = async () => {
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const res = await fetch("/api/link_device_id", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ membershipId, deviceUserId: inputVal.trim() || null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Unable to save device ID.");
        return;
      }
      const saved = inputVal.trim() || "";
      setDeviceUserId(saved);
      onLinked(saved);
      setSuccess("Device ID saved.");
      setEditing(false);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleUnlink = async () => {
    setError("");
    setSuccess("");
    setSaving(true);
    try {
      const res = await fetch("/api/link_device_id", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ membershipId, deviceUserId: null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Unable to unlink device ID.");
        return;
      }
      setDeviceUserId("");
      onLinked("");
      setSuccess("Device ID removed.");
      setEditing(false);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="glass rounded-3xl border border-white/10 p-5">
      <div className="flex items-center gap-3 mb-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-purple-500/15 text-purple-400">
          <FiCpu size={17} />
        </span>
        <span className="text-sm font-semibold text-white/80">Fingerprint Device</span>
      </div>

      {!editing ? (
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-white/40 mb-1">Device User ID</p>
            {deviceUserId ? (
              <p className="text-sm font-mono text-purple-300">{deviceUserId}</p>
            ) : (
              <p className="text-sm text-white/30 italic">Not linked</p>
            )}
          </div>
          <div className="flex gap-2 shrink-0">
            <button
              onClick={openEdit}
              className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/70 transition hover:bg-white/10"
            >
              <FiLink size={13} />
              {deviceUserId ? "Edit" : "Link"}
            </button>
            {deviceUserId && (
              <button
                onClick={handleUnlink}
                disabled={saving}
                className="flex items-center gap-1.5 rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-400 transition hover:bg-red-500/20 disabled:opacity-50"
              >
                <FiX size={13} />
                Unlink
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div>
            <label className="text-xs text-white/40 mb-1 block">Device User ID</label>
            <input
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder="e.g. 42 (from device user list)"
              className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-white placeholder:text-white/20 focus:border-purple-500/50 focus:outline-none"
            />
          </div>
          {error   && <p className="text-xs text-red-400">{error}</p>}
          {success && <p className="text-xs text-green-400">{success}</p>}
          <div className="flex gap-2">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 rounded-xl bg-[var(--primary)] py-2.5 text-sm font-semibold text-white transition hover:bg-purple-700 disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save"}
            </button>
            <button
              onClick={() => { setEditing(false); setError(""); setSuccess(""); }}
              disabled={saving}
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white/60 transition hover:bg-white/10 disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
// ─────────────────────────────────────────────────────────────────────────────

const menuOptions = [
  { label: "Edit Profile", icon: FiEdit3 },
  { label: "Add Profile Picture", icon: RxAvatar },
  { label: "Add to Black List", icon: FiAlertTriangle },
  { label: "Delete User", icon: FiTrash2, danger: true },
];

// ─── Separated image fetcher ──────────────────────────────────────────────────
// Fetches the image as a blob → creates an object URL → bypasses browser cache
async function fetchAvatarAsObjectURL(membershipId, signal) {
  const timestamp = Date.now(); // always unique → never cached
  const url = `/api/fetch_user_pro_pic?membershipId=${encodeURIComponent(membershipId)}&t=${timestamp}`;

  const res = await fetch(url, {
    method: "GET",
    cache: "no-store",          // tells fetch NOT to use HTTP cache
    headers: {
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Pragma": "no-cache",
    },
    signal,
  });

  if (!res.ok) return null;     // 404 → no avatar

  const blob = await res.blob();
  return URL.createObjectURL(blob); // local blob URL, always fresh
}
// ─────────────────────────────────────────────────────────────────────────────

export default function MemberProfileClient() {
  const searchParams = useSearchParams();
  const membershipId = searchParams.get("membershipId") || "";
  const router = useRouter();
  const menuRef = useRef(null);

  const [feedback, setFeedback] = useState({ type: "", message: "", errorDetails: null });
  const [menuOpen, setMenuOpen] = useState(false);
  const [memberFormOpen, setMemberFormOpen] = useState(false);
  const [addProPicOpen, setAddProPicOpen] = useState(false);
  const [memberInitialData, setMemberInitialData] = useState(null);
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [planInitialData, setPlanInitialData] = useState(null);
  const [balanceModalOpen, setBalanceModalOpen] = useState(false);
  const [balanceInitialData, setBalanceInitialData] = useState(null);
  const [renewalModalOpen, setRenewalModalOpen] = useState(false);
  const [renewalInitialData, setRenewalInitialData] = useState(null);
  const [memberData, setMemberData] = useState(null);

  // Stores a blob object URL (or "" for no avatar)
  const [memberAvatar, setMemberAvatar] = useState("");
  // Tracks previous blob URL so we can revoke it (memory cleanup)
  const [prevAvatarURL, setPrevAvatarURL] = useState("");

  const [loading, setLoading] = useState(false);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [hasPlans, setHasPlans] = useState(null); // null = not yet loaded
  const [error, setError] = useState("");
  const [blacklistModalOpen, setBlacklistModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [profileRefresh, setProfileRefresh] = useState(0);
  const [whatsappModalOpen, setWhatsappModalOpen] = useState(false);
  const [avatarRefresh, setAvatarRefresh] = useState(0); // separate avatar refresh counter

  // Fullscreen avatar viewer state (open on touch/click)
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerScale, setViewerScale] = useState(1);
  const [viewerTranslate, setViewerTranslate] = useState({ x: 0, y: 0 });
  const [viewerMode, setViewerMode] = useState("contain"); // 'contain' or 'cover'
  const viewerRef = useRef(null);
  const panStartRef = useRef({ x: 0, y: 0 });
  const panActiveRef = useRef(false);

  // ── Revoke old blob URLs to prevent memory leaks ────────────────────────────
  useEffect(() => {
    return () => {
      if (memberAvatar && memberAvatar.startsWith("blob:")) {
        URL.revokeObjectURL(memberAvatar);
      }
    };
  }, [memberAvatar]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Keep viewer state reset when closed and prevent body scroll while open
  useEffect(() => {
    if (!viewerOpen) {
      setViewerScale(1);
      setViewerTranslate({ x: 0, y: 0 });
      setViewerMode("contain");
    }
    document.body.style.overflow = viewerOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [viewerOpen]);

  useEffect(() => {
    if (!viewerOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") setViewerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewerOpen]);

  // ── Fetch avatar independently ───────────────────────────────────────────────
  useEffect(() => {
    if (!membershipId) return;

    const controller = new AbortController();
    setAvatarLoading(true);

    // Clear current avatar immediately so old image doesn't flash
    setMemberAvatar("");

    fetchAvatarAsObjectURL(membershipId, controller.signal)
      .then((objectURL) => {
        if (controller.signal.aborted) return;
        setMemberAvatar(objectURL || ""); // null → ""
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        setMemberAvatar("");
      })
      .finally(() => {
        if (!controller.signal.aborted) setAvatarLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [membershipId, avatarRefresh]); // only re-runs when avatarRefresh increments

  // ── Fetch member profile data ────────────────────────────────────────────────
  useEffect(() => {
    if (!membershipId) {
      setError("Missing member id");
      return;
    }

    const controller = new AbortController();

    const fetchProfile = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch("/api/member_profile_details", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ membershipId }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || "Unable to load member profile");
        }

        const data = await res.json();
        const member = data.member || null;
        if (!member) throw new Error("No data found");
        setMemberData(member);
      } catch (err) {
        if (err.name === "AbortError") return;
        setError(err.message || "Unable to load member profile");
        setMemberData(null);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    fetchProfile();
    return () => controller.abort();
  }, [membershipId, profileRefresh]); // avatar no longer coupled here

  // Viewer handlers: wheel zoom + pointer drag for pan
  const handleViewerWheel = (e) => {
    e.preventDefault();
    const delta = -e.deltaY;
    setViewerScale((s) => {
      const factor = delta > 0 ? 1.12 : 0.88;
      let ns = s * factor;
      ns = Math.max(1, Math.min(ns, 5));
      return ns;
    });
  };

  const onViewerPointerDown = (e) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (err) {}
    panActiveRef.current = true;
    panStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const onViewerPointerMove = (e) => {
    if (!panActiveRef.current) return;
    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;
    setViewerTranslate((t) => ({ x: t.x + dx, y: t.y + dy }));
    panStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const onViewerPointerUp = (e) => {
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch (err) {}
    panActiveRef.current = false;
  };

  // ── Helpers ──────────────────────────────────────────────────────────────────
  const formatDate = (value) => {
    if (!value) return "--";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString("en-GB");
  };

  const calcAge = (value) => {
    if (!value) return null;
    const dob = new Date(value);
    if (Number.isNaN(dob.getTime())) return null;
    const diff = Date.now() - dob.getTime();
    return Math.abs(new Date(diff).getUTCFullYear() - 1970);
  };

  // ── Edit / Save handlers ─────────────────────────────────────────────────────
  const openEditProfile = () => {
    if (!memberData) return;
    setMemberInitialData({
      objId: memberData.obj_id || "",
      name: memberData.member_name || "",
      memberId: memberData.membership_id || membershipId || "",
      joinDate: memberData.joining_date || "",
      gender: memberData.gender || "Male",
      dob: memberData.dob || "",
      weight: memberData.weight ?? "",
      height: memberData.height ?? "",
      bloodGroup: memberData.blood_group || "",
      phoneNo: memberData.phone_no || "",
      whatsappNo: memberData.whatsup_no || "",
      address: memberData.address || "",
    });
    setMemberFormOpen(true);
  };

  const handleMemberSave = (updatedMember) => {
    if (updatedMember) {
      setMemberData((prev) => ({
        ...(prev || {}),
        ...updatedMember,
        membership_id: updatedMember.membership_id || prev?.membership_id,
        member_name: updatedMember.member_name ?? prev?.member_name,
        joining_date: updatedMember.joining_date ?? prev?.joining_date,
        gender: updatedMember.gender ?? prev?.gender,
        dob: updatedMember.dob ?? prev?.dob,
        weight: updatedMember.weight ?? prev?.weight,
        height: updatedMember.height ?? prev?.height,
        blood_group: updatedMember.blood_group ?? prev?.blood_group,
        phone_no: updatedMember.phone_no ?? prev?.phone_no,
        whatsup_no: updatedMember.whatsup_no ?? prev?.whatsup_no,
        address: updatedMember.address ?? prev?.address,
      }));
      setFeedback({ type: "success", message: "Profile updated successfully." });
    }
    setMemberFormOpen(false);
    setMemberInitialData(null);
  };

  const openBlacklistModal = () => memberData && setBlacklistModalOpen(true);

  const handleBlacklistSave = ({ blacklisted, remark }) => {
    setMemberData((prev) =>
      prev ? { ...prev, blacklisted: Boolean(blacklisted), remark: remark ?? prev.remark } : prev
    );
    setBlacklistModalOpen(false);
    setFeedback({
      type: "success",
      message: blacklisted ? "Member blacklisted successfully." : "Member removed from blacklist.",
    });
  };

  const openDeleteModal = () => memberData && setDeleteModalOpen(true);

  const handleMemberDeleted = () => {
    setMemberData(null);
    setDeleteModalOpen(false);
    setFeedback({ type: "success", message: "Member deleted successfully." });
  };

  // ── Memoised derived data ────────────────────────────────────────────────────
  const profileBoxData = useMemo(() => {
    if (!memberData) return null;
    return {
      name: memberData.member_name || "Member",
      memberId: memberData.membership_id || membershipId || "--",
      status: hasPlans === false ? "Inactive" : "Active",
      balanceDue: Number(memberData.totalBalance || 0),
    };
  }, [memberData, membershipId, hasPlans]);

  const bioDataProps = useMemo(() => {
    if (!memberData) return null;
    const age = calcAge(memberData.dob);
    return {
      category: memberData.category || "--",
      remarks: memberData.remark || "No remarks",
      blacklisted: Boolean(memberData.blacklisted),
      joiningDate: formatDate(memberData.joining_date),
      dob: formatDate(memberData.dob),
      age: age ?? "--",
      gender: memberData.gender || "--",
      weight: memberData.weight ? `${memberData.weight} kg` : "--",
      height: memberData.height ? `${memberData.height} cm` : "--",
      bloodGroup: memberData.blood_group || "--",
      address: memberData.address || "--",
      phone: memberData.phone_no || "--",
      whatsapp: memberData.whatsup_no || memberData.phone_no || "--",
    };
  }, [memberData]);

  // Builds a text-based avatar URL using the member name (matches trainer fallback color)
  const buildFallbackAvatar = (name) =>
    `https://ui-avatars.com/api/?name=${encodeURIComponent(name || "Member")}&background=7c3aed&color=fff&size=256&font-size=0.5`;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0b0b0e]">
      <div className="header-glow" />
      <div className="relative z-50">
        <NavBar />
      </div>

      <div className="relative z-10 mx-auto max-w-2xl px-5 pb-28 pt-8 md:px-0">
        {/* ── Top bar ── */}
        <div className="flex items-center justify-between">
          <button
            onClick={() => router.back()}
            className="glass flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 text-white transition hover:border-white/30 hover:bg-white/10"
            aria-label="Go back"
          >
            <FiArrowLeft size={20} />
          </button>

          <div className="flex items-center gap-2">
            {/* WhatsApp reminder button */}
            {memberData && (
              <button
                onClick={() => setWhatsappModalOpen(true)}
                className="glass flex h-11 w-11 items-center justify-center rounded-2xl border border-green-500/30 bg-green-500/10 text-green-400 transition hover:bg-green-500/20"
                aria-label="Send WhatsApp reminder"
                title="Send WhatsApp Reminder"
              >
                <FiMessageSquare size={18} />
              </button>
            )}

          <div ref={menuRef} className="relative">
            <button
              onClick={() => setMenuOpen((prev) => !prev)}
              className="glass flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 text-white transition hover:border-white/30 hover:bg-white/10"
              aria-label="More options"
            >
              <FiMoreVertical size={20} />
            </button>

            {menuOpen && (
              <div className="glass absolute right-0 top-12 z-50 w-52 origin-top-right rounded-2xl border border-white/10 p-2 shadow-2xl backdrop-blur-2xl">
                {menuOptions.map(({ label, icon: Icon, danger }) => (
                  <button
                    key={label}
                    onClick={() => {
                      if (label === "Edit Profile") openEditProfile();
                      if (label === "Add Profile Picture") setAddProPicOpen(true);
                      if (label === "Add to Black List") openBlacklistModal();
                      if (label === "Delete User") openDeleteModal();
                      setMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm transition
                      ${danger ? "text-red-400 hover:bg-red-500/10 hover:text-red-500" : "text-white/80 hover:bg-white/10"}`}
                  >
                    <span className={`flex h-8 w-8 items-center justify-center rounded-xl
                      ${danger ? "bg-red-500/10 text-red-400" : "bg-white/5 text-white/60"}`}>
                      <Icon size={16} />
                    </span>
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
          </div>
        </div>

        {/* ── Avatar ── */}
        <div className="relative mt-8 flex flex-col items-center">
          <div className="relative z-0 flex h-36 w-36 items-center justify-center overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-white/10 to-white/0 shadow-2xl">
            {avatarLoading ? (
              // Skeleton while fetching fresh avatar
              <div className="h-full w-full animate-pulse bg-white/10" />
            ) : (
              <img
                // key forces React to unmount/remount <img> → no stale cache
                key={memberAvatar || buildFallbackAvatar(profileBoxData?.name || memberData?.member_name || "Member")}
                src={memberAvatar || buildFallbackAvatar(profileBoxData?.name || memberData?.member_name || "Member")}
                alt="Member avatar"
                className="h-full w-full object-cover select-none"
                onError={(e) => {
                  e.currentTarget.src = buildFallbackAvatar(profileBoxData?.name || memberData?.member_name || "Member");
                }}
              />
            )}
            {/* Click avatar to open fullscreen viewer; small edit button to change photo */}
            <button
              onClick={() => setViewerOpen(true)}
              aria-label="View avatar"
              className="absolute inset-0 h-full w-full cursor-zoom-in bg-transparent z-10"
            />

            <button
              onClick={(e) => {
                e.stopPropagation();
                setAddProPicOpen(true);
              }}
              aria-label="Change photo"
              className="absolute right-2 bottom-2 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/80 transition hover:bg-white/10"
            >
              <FiEdit3 size={14} />
            </button>
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-black/10 to-transparent pointer-events-none" />
          </div>

          {/* ── Profile box ── */}
          <div className="relative -mt-10 w-full max-w-xl z-10">
            {loading && (
              <div className="glass rounded-3xl border border-white/10 p-6 text-center text-white/70">
                Loading member...
              </div>
            )}
            {!loading && error && (
              <div className="glass rounded-3xl border border-red-500/30 bg-red-500/5 p-6 text-center text-red-200">
                {error}
              </div>
            )}
            {!loading && !error && profileBoxData && (
              <ProfileBox
                name={profileBoxData.name}
                memberId={profileBoxData.memberId}
                status={profileBoxData.status}
                balanceDue={profileBoxData.balanceDue}
                onAddBalance={() => {
                  setBalanceInitialData({
                    pendingBalance: profileBoxData.balanceDue,
                    linkedBill: "",
                    amountPaying: String(profileBoxData.balanceDue || ""),
                  });
                  setBalanceModalOpen(true);
                }}
                onRenewPlan={() => { setRenewalInitialData(null); setRenewalModalOpen(true); }}
                onAddPlan={() => { setPlanInitialData(null); setPlanModalOpen(true); }}
              />
            )}
          </div>
        </div>

        {/* ── Bio + sub-sections ── */}
        {!loading && !error && bioDataProps && (
          <div className="mt-6 space-y-5">
            <BioData {...bioDataProps} />
            <DeviceLinkSection
              membershipId={membershipId}
              initialDeviceUserId={memberData?.device_user_id ?? ""}
              onLinked={(newId) =>
                setMemberData((prev) =>
                  prev ? { ...prev, device_user_id: newId } : prev
                )
              }
            />
            <ProfileDailyAttendance membershipId={membershipId} memberName={memberData?.member_name || ""} />
            <ProfileActivePlans 
              membershipId={membershipId} 
              refreshKey={profileRefresh} 
              onPlanUpdated={() => setProfileRefresh((p) => p + 1)}
              onPlansLoaded={(plans) => setHasPlans(plans.length > 0)}
              memberName={memberData?.member_name || ""}
            />
            <ProfileRecentTransactions membershipId={membershipId} refreshKey={profileRefresh} />
          </div>
        )}
      </div>

      {/* ── Modals ── */}
      {viewerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
          <div className="relative w-full h-full max-w-5xl max-h-[90vh]">
            <button
              onClick={() => setViewerOpen(false)}
              aria-label="Close avatar viewer"
              className="absolute right-3 top-3 z-30 rounded-full bg-white/5 p-2 text-white/80 hover:bg-white/10"
            >
              Close
            </button>

            <div
              ref={viewerRef}
              onWheel={handleViewerWheel}
              onPointerDown={onViewerPointerDown}
              onPointerMove={onViewerPointerMove}
              onPointerUp={onViewerPointerUp}
              onPointerCancel={onViewerPointerUp}
              onDoubleClick={() => setViewerMode((m) => (m === "contain" ? "cover" : "contain"))}
              className="h-full w-full overflow-hidden"
            >
              <img
                src={memberAvatar || buildFallbackAvatar(profileBoxData?.name || memberData?.member_name || "Member")}
                alt="Member avatar"
                style={{
                  transform: `translate(${viewerTranslate.x}px, ${viewerTranslate.y}px) scale(${viewerScale})`,
                  transition: panActiveRef.current ? "none" : "transform 0.08s",
                  objectFit: viewerMode === "cover" ? "cover" : "contain",
                  width: "100%",
                  height: "100%",
                }}
                className="select-none"
                draggable={false}
              />
            </div>

            <div className="absolute bottom-4 left-1/2 z-40 flex -translate-x-1/2 gap-2">
              <button
                onClick={() => setViewerScale((s) => Math.max(1, +(s / 1.2).toFixed(3)))}
                className="glass rounded-xl px-3 py-2 text-sm"
              >
                -
              </button>
              <button
                onClick={() => setViewerScale((s) => Math.min(5, +(s * 1.2).toFixed(3)))}
                className="glass rounded-xl px-3 py-2 text-sm"
              >
                +
              </button>
              <button
                onClick={() => {
                  setViewerScale(1);
                  setViewerTranslate({ x: 0, y: 0 });
                }}
                className="glass rounded-xl px-3 py-2 text-sm"
              >
                Reset
              </button>
              <button
                onClick={() => setViewerMode((m) => (m === "contain" ? "cover" : "contain"))}
                className="glass rounded-xl px-3 py-2 text-sm"
              >
                {viewerMode === "contain" ? "Fill" : "Fit"}
              </button>
              <button
                onClick={() => {
                  setAddProPicOpen(true);
                  setViewerOpen(false);
                }}
                className="glass rounded-xl px-3 py-2 text-sm"
              >
                Change
              </button>
            </div>
          </div>
        </div>
      )}
      <AddMemberForm
        open={memberFormOpen}
        onClose={() => { setMemberFormOpen(false); setMemberInitialData(null); }}
        onSave={handleMemberSave}
        onUploaded={() => {
          setAvatarRefresh((n) => n + 1);
        }}
        initialData={memberInitialData}
        isEdit={Boolean(memberInitialData)}
      />

      <AddProPic
        open={addProPicOpen}
        onClose={() => setAddProPicOpen(false)}
        membershipId={memberData?.membership_id || membershipId || ""}
        onUploaded={() => {
          // Increment ONLY the avatar counter → re-fetches image as fresh blob
          setAvatarRefresh((n) => n + 1);
          setAddProPicOpen(false);
        }}
      />

      <AddMembersPlan
        open={planModalOpen}
        onClose={() => { setPlanModalOpen(false); setPlanInitialData(null); }}
        onSave={(data) => {
          setPlanModalOpen(false);
          setPlanInitialData(null);
          setProfileRefresh((p) => p + 1);
        }}
        initialData={planInitialData}
        isEdit={Boolean(planInitialData)}
        membershipId={membershipId}
      />

      <AddBalance
        open={balanceModalOpen}
        onClose={() => { setBalanceModalOpen(false); setBalanceInitialData(null); }}
        onSave={(data) => {
          setBalanceModalOpen(false);
          setBalanceInitialData(null);
          setProfileRefresh((p) => p + 1);
          if (data && typeof data.totalBalance !== "undefined") {
            setMemberData((m) => ({ ...(m || {}), totalBalance: data.totalBalance }));
          }
        }}
        initialData={balanceInitialData}
        isEdit={Boolean(balanceInitialData)}
        membershipId={membershipId}
      />

      <AddRenewal
        open={renewalModalOpen}
        onClose={() => { setRenewalModalOpen(false); setRenewalInitialData(null); }}
        onSave={() => {
          setRenewalModalOpen(false);
          setRenewalInitialData(null);
          setProfileRefresh((p) => p + 1);
        }}
        initialData={renewalInitialData}
        isEdit={Boolean(renewalInitialData)}
        membershipId={membershipId}
      />

      <AddToBlacklist
        open={blacklistModalOpen}
        onClose={() => setBlacklistModalOpen(false)}
        membershipId={memberData?.membership_id || membershipId || ""}
        memberName={memberData?.member_name || ""}
        defaultRemark={memberData?.remark || ""}
        isBlacklisted={Boolean(memberData?.blacklisted)}
        onSave={handleBlacklistSave}
      />

      <DeleteUserConfirmation
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        membershipId={memberData?.membership_id || membershipId || ""}
        memberName={memberData?.member_name || ""}
        onDeleted={handleMemberDeleted}
      />

      <SendWhatsAppModal
        isOpen={whatsappModalOpen}
        onClose={() => setWhatsappModalOpen(false)}
        members={memberData ? [{ memberId: memberData.membership_id || membershipId, name: memberData.member_name || "Member" }] : []}
      />

      <Response
        open={Boolean(feedback.message)}
        type={feedback.type}
        message={feedback.message}
        errorDetails={feedback.errorDetails}
        onClose={() => setFeedback({ type: "", message: "", errorDetails: null })}
      />
    </div>
  );
}