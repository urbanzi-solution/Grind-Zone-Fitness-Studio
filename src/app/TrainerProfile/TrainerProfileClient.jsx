"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { FiArrowLeft, FiMoreVertical, FiEdit3, FiMessageSquare, FiAlertTriangle, FiTrash2, FiPlusCircle } from "react-icons/fi";
import { RxAvatar } from "react-icons/rx";
import Response from "@/components/Response";
import NavBar from "@/components/NavBar";
import TrainerProfileBox from "@/components/TrainerProfileBox";
import TrainerBioData from "@/components/TrainerBioData";
import TrainerProfileStatCard from "@/components/TrainerProfileStatCard";
import TrainerProfileAttendance from "@/components/TrainerProfileAttendance";
import AddTrainerForm from "@/components/AddTrainerForm";
import AddToTrainerBlacklist from "@/components/AddToTrainerBlacklist";
import DeleteTrainerConfirmation from "@/components/DeleteTrainerConfirmation";
import AddTrainerProPic from "@/components/AddTrainerProPic";

const menuOptions = [
  { label: "Edit Profile", icon: FiEdit3 },
  { label: "Add Profile Picture", icon: RxAvatar },
  { label: "Add to Black List", icon: FiAlertTriangle },
  { label: "Delete User", icon: FiTrash2, danger: true },
];

// Fetches trainer avatar as a fresh blob and returns an object URL (bypasses browser cache)
async function fetchTrainerAvatarAsObjectURL(trainerId, signal) {
  const timestamp = Date.now();
  const url = `/api/fetch_trainer_pro_pic?trainerId=${encodeURIComponent(trainerId)}&t=${timestamp}`;

  const res = await fetch(url, {
    method: "GET",
    cache: "no-store",
    headers: {
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Pragma": "no-cache",
    },
    signal,
  });

  if (!res.ok) return null;
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export default function TrainerProfileClient() {
  const searchParams = useSearchParams();
  const trainerId = searchParams.get("trainerId") || "";
  const router = useRouter();
  const menuRef = useRef(null);
  const [feedback, setFeedback] = useState({ type: "", message: "", errorDetails: null });
  const [menuOpen, setMenuOpen] = useState(false);
  const [trainerFormOpen, setTrainerFormOpen] = useState(false);
  const [addProPicOpen, setAddProPicOpen] = useState(false);
  const [trainerInitialData, setTrainerInitialData] = useState(null);
  const [trainerData, setTrainerData] = useState(null);
  const [trainerAvatar, setTrainerAvatar] = useState("");
  const [trainerAvatarLoading, setTrainerAvatarLoading] = useState(false);
  const [trainerRefresh, setTrainerRefresh] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [blacklistModalOpen, setBlacklistModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const openEditProfile = () => {
    if (!trainerData) return;
    setTrainerInitialData({
      name: trainerData.trainer_name || "",
      trainerId: trainerData.trainer_id || trainerId || "",
      joinDate: trainerData.joining_date || "",
      gender: trainerData.gender || "Male",
      dob: trainerData.dob || "",
      weight: trainerData.weight ?? "",
      height: trainerData.height ?? "",
      bloodGroup: trainerData.blood_group || "",
      phoneNo: trainerData.phone_no || "",
      whatsappNo: trainerData.whatsup_no || "",
      address: trainerData.address || "",
    });
    setTrainerFormOpen(true);
  };

  const handleTrainerSave = (updatedTrainer) => {
    if (updatedTrainer) {
      setTrainerData((prev) => {
        if (!prev) return { ...updatedTrainer };
        return {
          ...prev,
          ...updatedTrainer,
          trainer_id: updatedTrainer.trainer_id || prev.trainer_id,
          trainer_name: updatedTrainer.trainer_name ?? prev.trainer_name,
          joining_date: updatedTrainer.joining_date ?? prev.joining_date,
          gender: updatedTrainer.gender ?? prev.gender,
          dob: updatedTrainer.dob ?? prev.dob,
          weight: updatedTrainer.weight ?? prev.weight,
          height: updatedTrainer.height ?? prev.height,
          blood_group: updatedTrainer.blood_group ?? prev.blood_group,
          phone_no: updatedTrainer.phone_no ?? prev.phone_no,
          whatsup_no: updatedTrainer.whatsup_no ?? prev.whatsup_no,
          address: updatedTrainer.address ?? prev.address,
        };
      });
      setFeedback({ type: "success", message: "Profile updated successfully." });
    }

    setTrainerFormOpen(false);
    setTrainerInitialData(null);
  };

  const openBlacklistModal = () => {
    if (!trainerData) return;
    setBlacklistModalOpen(true);
  };

  const handleBlacklistSave = ({ blacklisted, remark }) => {
    setTrainerData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        blacklisted: Boolean(prev.blacklisted),
        remark: remark ?? prev.remark,
      };
    });
    setBlacklistModalOpen(false);
    setFeedback({
      type: "success",
      message: blacklisted ? "Trainer blacklisted successfully." : "Trainer removed from blacklist.",
    });
  };

  const openDeleteModal = () => {
    if (!trainerData) return;
    setDeleteModalOpen(true);
  };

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
    const ageDate = new Date(diff);
    return Math.abs(ageDate.getUTCFullYear() - 1970);
  };

  useEffect(() => {
    if (!trainerId) {
      setError("Missing trainer id");
      return;
    }

    let active = true;

    const fetchProfile = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch("/api/trainer_pfrofile_details", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ trainerId }),
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || "Unable to load trainer profile");
        }

        const data = await res.json();
        if (!active) return;
        const trainer = data.trainer || null;
        if (!trainer) throw new Error("No data found");
        setTrainerData(trainer);
      } catch (err) {
        if (!active) return;
        setError(err.message || "Unable to load trainer profile");
        setTrainerData(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchProfile();

    return () => {
      active = false;
    };
  }, [trainerId]);


  // ── Fetch trainer avatar independently as a fresh blob URL ───────────────
  useEffect(() => {
    if (!trainerId) return;

    const controller = new AbortController();
    setTrainerAvatarLoading(true);

    // clear immediately to avoid flashing old avatar
    setTrainerAvatar("");

    fetchTrainerAvatarAsObjectURL(trainerId, controller.signal)
      .then((objectURL) => {
        if (controller.signal.aborted) return;
        setTrainerAvatar(objectURL || "");
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setTrainerAvatar("");
      })
      .finally(() => {
        if (!controller.signal.aborted) setTrainerAvatarLoading(false);
      });

    return () => controller.abort();
  }, [trainerId, trainerRefresh]);

  // Revoke blob URL on unmount to avoid memory leak
  useEffect(() => {
    return () => {
      if (trainerAvatar && trainerAvatar.startsWith("blob:")) {
        try {
          URL.revokeObjectURL(trainerAvatar);
        } catch (e) {
          // ignore
        }
      }
    };
  }, [trainerAvatar]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const profileBoxData = useMemo(() => {
    if (!trainerData) return null;
    return {
      name: trainerData.trainer_name || "Trainer",
      trainerId: trainerData.trainer_id || trainerId || "--",
      status: "Active",
      balanceDue: 0,
    };
  }, [trainerData, trainerId]);

  const bioDataProps = useMemo(() => {
    if (!trainerData) return null;
    const age = calcAge(trainerData.dob);
    return {
      remarks: trainerData.remark || "No remarks",
      blacklisted: Boolean(trainerData.blacklisted),
      joiningDate: formatDate(trainerData.joining_date),
      dob: formatDate(trainerData.dob),
      age: age ?? "--",
      gender: trainerData.gender || "--",
      weight: trainerData.weight ? `${trainerData.weight} kg` : "--",
      height: trainerData.height ? `${trainerData.height} cm` : "--",
      bloodGroup: trainerData.blood_group || "--",
      address: trainerData.address || "--",
      phone: trainerData.phone_no || "--",
      whatsapp: trainerData.whatsup_no || trainerData.phone_no || "--",
    };
  }, [trainerData]);

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0b0b0e]">
      <div className="header-glow" />

      <NavBar />

      <div className="relative z-10 mx-auto max-w-2xl px-5 pb-28 pt-8 md:px-0">
        <div className="flex items-center justify-between">
          <button
            onClick={() => router.back()}
            className="glass flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 text-white transition hover:border-white/30 hover:bg-white/10"
            aria-label="Go back"
          >
            <FiArrowLeft size={20} />
          </button>

          <div ref={menuRef} className="relative">
            <button
              onClick={() => setMenuOpen((prev) => !prev)}
              className="glass flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 text-white transition hover:border-white/30 hover:bg-white/10"
              aria-label="More options"
            >
              <FiMoreVertical size={20} />
            </button>

            {menuOpen && (
              <div className="glass absolute right-0 top-12 z-50 w-52 origin-top-right rounded-2xl border border-white/10 p-2 shadow-2xl backdrop-blur-2xl transition duration-150 ease-out">
                {menuOptions.map(({ label, icon: Icon, danger }) => (
                  <button
                    key={label}
                    onClick={() => {
                      if (label === "Edit Profile") {
                        openEditProfile();
                      }
                      if (label === "Add Profile Picture") {
                        setAddProPicOpen(true);
                      }
                      if (label === "Add to Black List") {
                        openBlacklistModal();
                      }
                      if (label === "Delete User") {
                        openDeleteModal();
                      }
                      setMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm transition
                      ${danger
                        ? "text-red-400 hover:bg-red-500/10 hover:text-red-500"
                        : "text-white/80 hover:bg-white/10"
                      }
                    `}
                  >
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-xl
                        ${danger
                          ? "bg-red-500/10 text-red-400"
                          : "bg-white/5 text-white/60"
                        }
                      `}
                    >
                      <Icon size={16} />
                    </span>
                    {label}
                  </button>
                ))}

              </div>
            )}
          </div>
        </div>

        {loading && (
          <div className="glass rounded-3xl border border-white/10 p-6 text-center text-white/70">Loading trainer...</div>
        )}
        {!loading && error && (
          <div className="glass rounded-3xl border border-red-500/30 bg-red-500/5 p-6 text-center text-red-200">{error}</div>
        )}

        {!loading && !error && profileBoxData && (
          <div className="relative mt-8 flex flex-col items-center">
            <div className="relative z-0 flex h-36 w-36 items-center justify-center overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-white/10 to-white/0 shadow-2xl">
              {trainerAvatarLoading ? (
                <div className="h-full w-full animate-pulse bg-white/10" />
              ) : (
                <img
                  key={trainerAvatar || "fallback"}
                  src={trainerAvatar || trainerData?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(profileBoxData.name)}&background=7c3aed&color=fff`}
                  alt="Trainer avatar"
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(profileBoxData.name)}&background=7c3aed&color=fff`;
                  }}
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-black/10 to-transparent" />
            </div>

            <div className="relative -mt-10 w-full max-w-xl z-10">
              <TrainerProfileBox
                name={profileBoxData.name}
                trainerId={profileBoxData.trainerId}
                status={profileBoxData.status}
              />
            </div>
          </div>
        )}

        {(!loading && !error && bioDataProps) && (
          <div className="mt-6 space-y-5">
            <TrainerBioData
              remarks={bioDataProps.remarks}
              blacklisted={bioDataProps.blacklisted}
              joiningDate={bioDataProps.joiningDate}
              dob={bioDataProps.dob}
              age={bioDataProps.age}
              gender={bioDataProps.gender}
              weight={bioDataProps.weight}
              height={bioDataProps.height}
              bloodGroup={bioDataProps.bloodGroup}
              address={bioDataProps.address}
              phone={bioDataProps.phone}
              whatsapp={bioDataProps.whatsapp}
            />

            <TrainerProfileStatCard trainerId={trainerId} />

            <TrainerProfileAttendance trainerId={trainerId} />
          </div>
        )}
      </div>

      <AddTrainerForm
        open={trainerFormOpen}
        onClose={() => {
          setTrainerFormOpen(false);
          setTrainerInitialData(null);
        }}
        onSave={(data) => {
          handleTrainerSave(data);
        }}
        onUploaded={() => {
          setTrainerRefresh((n) => n + 1);
        }}
        initialData={trainerInitialData}
        isEdit={Boolean(trainerInitialData)}
      />

      <AddTrainerProPic
        open={addProPicOpen}
        onClose={() => setAddProPicOpen(false)}
        trainerId={trainerData?.trainer_id || trainerId || ""}
        onUploaded={() => {
          // trigger avatar re-fetch so UI instantly shows the new image
          setTrainerRefresh((n) => n + 1);
          setTrainerData((prev) => ({ ...(prev || {}), avatar: "" }));
          setAddProPicOpen(false);
        }}
      />

      <AddToTrainerBlacklist
        open={blacklistModalOpen}
        onClose={() => setBlacklistModalOpen(false)}
        trainerId={trainerData?.trainer_id || trainerId || ""}
        trainerName={trainerData?.trainer_name || ""}
        defaultRemark={trainerData?.remark || ""}
        isBlacklisted={Boolean(trainerData?.blacklisted)}
        onSave={handleBlacklistSave}
      />

      <DeleteTrainerConfirmation
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        trainerId={trainerData?.trainer_id || trainerId || ""}
        trainerName={trainerData?.trainer_name || ""}
        onDeleted={() => setFeedback({ type: "success", message: "Trainer deleted successfully." })}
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
