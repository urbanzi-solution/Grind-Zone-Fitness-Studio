"use client";

import { useEffect, useRef, useState } from "react";
import { useNotification } from "@/context/NotificationContext";
import {
  FiCalendar,
  FiMapPin,
  FiPhoneCall,
  FiMessageCircle,
  FiUser,
  FiShieldOff,
  FiTrendingUp,
  FiDroplet,
} from "react-icons/fi";
import { FaWeight, FaBirthdayCake } from "react-icons/fa";
import CustomDatePicker from "./CustomDatePicker";

const initialFormState = {
  id: null,
  name: "",
  trainerId: "",
  joinDate: "",
  gender: "Male",
  dob: "",
  weight: "",
  height: "",
  bloodGroup: "",
  phoneNo: "",
  whatsappNo: "",
  address: "",
};

export default function AddTrainerForm({ open, onClose, onSave, onUploaded, initialData = null, isEdit = false }) {
  const [formData, setFormData] = useState(initialFormState);
  const [submitting, setSubmitting] = useState(false);
  const notify = useNotification();
  const [savedTrainerData, setSavedTrainerData] = useState(null);
  const [nameError, setNameError] = useState("");
  const [dateError, setDateError] = useState("");
  const [fieldWarnings, setFieldWarnings] = useState({ phoneNo: "", whatsappNo: "", weight: "", height: "" });
  const [autoFilling, setAutoFilling] = useState(false);
  const [autoFillError, setAutoFillError] = useState("");
  const [profileFile, setProfileFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [uploadProgress, setUploadProgress] = useState(null);
  const closeTimeoutRef = useRef(null);

  // camera state
  const [picMode, setPicMode] = useState("upload"); // "upload" | "camera"
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [captured, setCaptured] = useState(false);
  const [facingMode, setFacingMode] = useState("user");
  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const handleAutoFill = async () => {
    setAutoFillError("");
    try {
      setAutoFilling(true);
      const res = await fetch("/api/trainer_id_auto_fill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAutoFillError(data.error || "Could not auto-fill trainer ID.");
        return;
      }
      setFormData((prev) => ({ ...prev, trainerId: data.trainerId || prev.trainerId }));
    } catch {
      setAutoFillError("Network error. Could not auto-fill trainer ID.");
    } finally {
      setAutoFilling(false);
    }
  };

  const normalizeDate = (value) => {
    if (!value) return "";
    const stringValue = String(value);
    return stringValue.length > 10 ? stringValue.slice(0, 10) : stringValue;
  };

  const buildInitialState = (data) => {
    if (!data) return initialFormState;

    const rawTrainerId = data.trainerId || data.memberId || data.trainer_id || initialFormState.trainerId || "";
    const trainerId = String(rawTrainerId || "").toUpperCase();

    return {
      ...initialFormState,
      ...data,
      name: data.name || data.trainer_name || initialFormState.name || "",
      trainerId,
      joinDate: normalizeDate(data.joinDate || data.joining_date),
      gender: data.gender !== undefined && data.gender !== null ? data.gender : initialFormState.gender,
      dob: normalizeDate(data.dob),
      bloodGroup: data.bloodGroup || data.blood_group || initialFormState.bloodGroup || "",
      phoneNo: data.phoneNo || data.phone_no || initialFormState.phoneNo || "",
      whatsappNo: data.whatsappNo || data.whatsup_no || initialFormState.whatsappNo || "",
      address: data.address || initialFormState.address || "",
      weight: data.weight !== undefined && data.weight !== null ? String(data.weight) : "",
      height: data.height !== undefined && data.height !== null ? String(data.height) : "",
    };
  };

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async (facing) => {
    const useFacing = facing || "user";
    setCameraError("");
    setCaptured(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: useFacing, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      setCameraError("Camera access denied or not available.");
    }
  };

  const switchPicMode = (newMode) => {
    if (newMode === picMode) return;
    if (newMode === "camera") {
      stopStream();
      setPicMode("camera");
      setTimeout(() => startCamera(facingMode), 100);
    } else {
      stopStream();
      setPicMode("upload");
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;

    // Compute centered square from video dimensions
    const vw = video.videoWidth || video.clientWidth || 640;
    const vh = video.videoHeight || video.clientHeight || 480;
    const size = Math.min(vw, vh) || 640;
    const sx = Math.max(0, Math.floor((vw - size) / 2));
    const sy = Math.max(0, Math.floor((vh - size) / 2));

    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, sx, sy, size, size, 0, 0, size, size);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          alert("Error: Could not capture image from camera feed.");
          return;
        }
        const capturedFile = new File([blob], "camera-capture.jpg", { type: "image/jpeg" });
        stopStream();
        setCaptured(true);
        setProfileFile(capturedFile);
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(URL.createObjectURL(capturedFile));
      },
      "image/jpeg",
      0.92
    );
  };

  const retakePhoto = () => {
    setProfileFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl("");
    setCaptured(false);
    const currentFacing = facingMode;
    setTimeout(() => startCamera(currentFacing), 100);
  };

  const flipCamera = () => {
    const newFacing = facingMode === "user" ? "environment" : "user";
    setFacingMode(newFacing);
    stopStream();
    setTimeout(() => startCamera(newFacing), 100);
  };

  useEffect(() => {
    if (open) {
      setFormData(buildInitialState(initialData));
      setSavedTrainerData(null);
      setNameError("");
      setFieldWarnings({ phoneNo: "", whatsappNo: "", weight: "", height: "" });
      setDateError("");
      setAutoFilling(false);
      setAutoFillError("");
      setProfileFile(null);
      setPreviewUrl("");
      setUploadProgress(null);
      setPicMode("upload");
      setCameraActive(false);
      setCameraError("");
      setCaptured(false);
      setFacingMode("user");
      stopStream();
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current);
      }
    }
    return () => {
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current);
      }
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      stopStream();
    };
  }, [open, initialData]);

  if (!open) return null;

  const handleChange = (event) => {
    const { name, value } = event.target;
    // Prevent symbols in full name field: allow only letters and spaces
    if (name === "name") {
      const allowed = /^[\p{L}\s]*$/u;
      if (!allowed.test(value)) {
        setNameError("symbols not allowed");
        return;
      }
      setNameError("");
    }
    // Phone / WhatsApp: digits only, max 15 characters
    if (name === "phoneNo" || name === "whatsappNo") {
      const digits = value.replace(/\D/g, "").slice(0, 15);
      setFieldWarnings((prev) => ({
        ...prev,
        [name]: digits.length >= 15 ? "Maximum 15 digits reached" : "",
      }));
      setFormData((prev) => ({ ...prev, [name]: digits }));
      return;
    }
    // Weight: cap at 200 kg
    if (name === "weight") {
      const num = parseFloat(value);
      const exceeds = !isNaN(num) && num > 200;
      const clamped = exceeds ? "200" : value;
      setFieldWarnings((prev) => ({ ...prev, weight: exceeds ? "Weight cannot exceed 200 kg" : "" }));
      setFormData((prev) => ({ ...prev, [name]: clamped }));
      return;
    }
    // Height: cap at 220 cm
    if (name === "height") {
      const num = parseFloat(value);
      const exceeds = !isNaN(num) && num > 220;
      const clamped = exceeds ? "220" : value;
      setFieldWarnings((prev) => ({ ...prev, height: exceeds ? "Height cannot exceed 220 cm" : "" }));
      setFormData((prev) => ({ ...prev, [name]: clamped }));
      return;
    }
    // Uppercase trainerId automatically
    let newValue = value;
    if (name === "trainerId") newValue = String(value || "").toUpperCase();
    setFormData((prev) => ({ ...prev, [name]: newValue }));

    // Date cross-validation: joining date should not be before date of birth
    if (name === "joinDate" || name === "dob") {
      const newJoinDate = name === "joinDate" ? value : formData.joinDate;
      const newDob = name === "dob" ? value : formData.dob;
      if (newJoinDate && newDob && newJoinDate < newDob) {
        setDateError("Joining date cannot be before date of birth.");
      } else {
        setDateError("");
      }
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
    }

    const payload = {
      name: formData.name.trim(),
      trainerId: formData.trainerId.trim(),
      joinDate: formData.joinDate ? formData.joinDate.trim() : null,
      gender: formData.gender ? formData.gender.trim() : null,
      dob: formData.dob ? formData.dob.trim() : null,
      weight: formData.weight !== "" && formData.weight !== null && !isNaN(Number(formData.weight)) ? Number(formData.weight) : null,
      height: formData.height !== "" && formData.height !== null && !isNaN(Number(formData.height)) ? Number(formData.height) : null,
      bloodGroup: formData.bloodGroup ? formData.bloodGroup.trim() : null,
      phoneNo: formData.phoneNo ? formData.phoneNo.trim() : null,
      whatsappNo: formData.whatsappNo ? formData.whatsappNo.trim() : null,
      address: formData.address ? formData.address.trim() : null,
    };

    // Final validation: ensure name contains no symbols
    const nameAllowed = /^[\p{L}\s]+$/u;
    if (!nameAllowed.test(payload.name)) {
      notify("error", "symbols not allowed");
      return;
    }

    if (!payload.name || !payload.trainerId) {
      notify("error", "Please fill in all required fields. Try again.");
      return;
    }

    if (
      (payload.weight !== null && (!Number.isFinite(payload.weight) || payload.weight < 0)) ||
      (payload.height !== null && (!Number.isFinite(payload.height) || payload.height < 0))
    ) {
      notify("error", "Height and weight must be positive numbers. Try again.");
      return;
    }

    if (dateError) {
      notify("error", dateError);
      return;
    }

    if (payload.joinDate && payload.dob && payload.joinDate < payload.dob) {
      notify("error", "Joining date cannot be before date of birth.");
      return;
    }

    if (payload.dob) {
      const birthDate = new Date(payload.dob);
      const today = new Date();
      let age = today.getFullYear() - birthDate.getFullYear();
      const monthDiff = today.getMonth() - birthDate.getMonth();
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        age--;
      }
      if (age < 10) {
        notify("error", "Minimum age must be 10 years.");
        return;
      }
    }

    try {
      setSubmitting(true);
      const endpoint = isEdit ? "/api/edit_trainer_data" : "/api/add_trainers";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "Unable to save trainer right now.");
      }

      const successMessage = data.message || (isEdit ? "Profile edited" : "Trainer saved successfully.");

      const updatedTrainer = data.trainer || {
        trainer_id: payload.trainerId,
        trainer_name: payload.name,
        joining_date: payload.joinDate,
        gender: payload.gender,
        dob: payload.dob,
        weight: payload.weight !== null ? String(payload.weight) : null,
        height: payload.height !== null ? String(payload.height) : null,
        blood_group: payload.bloodGroup,
        phone_no: payload.phoneNo,
        whatsup_no: payload.whatsappNo,
        address: payload.address,
      };

      setSavedTrainerData(updatedTrainer);
      notify("success", successMessage);
      if (onSave) onSave(updatedTrainer);
      if (onClose) onClose();

      const nextState = isEdit ? buildInitialState(updatedTrainer) : initialFormState;
      setFormData(nextState);

      // notify listeners about updated trainer data (without/with avatar later)
      try {
        const trainerUniqueId = updatedTrainer.trainerId || updatedTrainer.trainer_id || updatedTrainer.id || payload.trainerId;
        const name = updatedTrainer.trainerName || updatedTrainer.trainer_name || updatedTrainer.name || payload.name;
        window.dispatchEvent(
          new CustomEvent("trainer-updated", {
            detail: {
              trainerId: trainerUniqueId,
              trainer_id: trainerUniqueId,
              id: trainerUniqueId,
              trainerName: name,
              trainer_name: name,
            },
          })
        );
      } catch (err) {
        // noop
      }

      // upload trainer profile picture if selected
      if (profileFile) {
        const trainerId = updatedTrainer.trainer_id || updatedTrainer.trainerId || updatedTrainer.id || payload.trainerId;
        const name = updatedTrainer.trainer_name || updatedTrainer.trainerName || updatedTrainer.name || payload.name;

        // optimistic update: notify listeners to update avatar to previewUrl immediately
        try {
          if (previewUrl) {
            window.dispatchEvent(
              new CustomEvent("trainer-updated", {
                detail: {
                  trainerId: trainerId,
                  trainer_id: trainerId,
                  id: trainerId,
                  trainerName: name,
                  trainer_name: name,
                  avatar: previewUrl,
                },
              })
            );
          }

          const uploadResult = await uploadTrainerProPic(profileFile, trainerId);
          const finalUrl = (uploadResult && (uploadResult.pro_pic || uploadResult.avatar || uploadResult.url)) || previewUrl;
          if (finalUrl) {
            window.dispatchEvent(
              new CustomEvent("trainer-updated", {
                detail: {
                  trainerId: trainerId,
                  trainer_id: trainerId,
                  id: trainerId,
                  trainerName: name,
                  trainer_name: name,
                  avatar: finalUrl,
                },
              })
            );
          }
          if (onUploaded) {
            onUploaded({ trainerId });
          }
        } catch (err) {
          notify("error", (err && err.message) || "Profile image upload failed.", { frontendError: err.stack || err.toString(), backendError: err.message });
        }
      }
    } catch (error) {
      notify("error", `${error.message || "Unable to save trainer right now."} Try again.`, { frontendError: error.stack || error.toString(), backendError: error.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setFormData(buildInitialState(initialData));
    setSavedTrainerData(null);
    setDateError("");
    setAutoFillError("");
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
    }
    setProfileFile(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl("");
    }
    setUploadProgress(null);
  };

  const uploadTrainerProPic = (file, trainerId) => {
    return new Promise((resolve, reject) => {
      if (!file || !trainerId) return resolve();
      const fd = new FormData();
      fd.append("trainer_id", trainerId);
      fd.append("pro_pic", file, file.name);

      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/add_trainer_pro_pic");

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const percent = Math.round((e.loaded / e.total) * 100);
          setUploadProgress(percent);
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const res = JSON.parse(xhr.responseText || '{}');
            setUploadProgress(100);
            resolve(res);
          } catch (err) {
            resolve({});
          }
        } else {
          reject(new Error('Image upload failed.'));
        }
      };

      xhr.onerror = () => reject(new Error('Image upload failed.'));
      xhr.send(fd);
    });
  };

  const inputClasses =
    "w-full bg-transparent outline-none text-white placeholder:text-white/60";

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center px-4">
      <div
        className="absolute inset-0 bg-black/70"
        aria-hidden
      />

      <div className="relative z-10 w-full max-w-3xl rounded-3xl bg-[var(--custom-primary)] shadow-2xl border border-white/10 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 pt-6 pb-2 gap-3">
          <div>
            <p className="text-sm text-white/70 uppercase tracking-wide">Trainer</p>
            <h2 className="text-2xl font-semibold text-white">{isEdit ? "Edit Trainer" : "Add New Trainer"}</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="rounded-full border border-white/20 px-3 py-2 text-sm text-white/90 hover:bg-white/10 transition-colors"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-white/80 hover:text-white rounded-full p-2 transition-colors"
              aria-label="Close add member form"
            >
              <span className="text-xl">×</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="px-6 pb-6">


          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField label="Full Name" htmlFor="name">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiUser className="text-white/70" />
                <input
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="e.g. John Doe"
                  className={inputClasses}
                  required
                />
              </div>
              {nameError && (
                <div className="mt-2 text-sm text-red-400">{nameError}</div>
              )}
            </FormField>

            <FormField label="Trainer ID" htmlFor="trainerId">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiShieldOff className="text-white/70" />
                <input
                  id="trainerId"
                  name="trainerId"
                  value={formData.trainerId}
                  onChange={handleChange}
                  placeholder="TRN-2023-8492"
                  className={`${inputClasses} pr-6 ${isEdit ? "cursor-not-allowed opacity-70" : ""}`}
                  required
                  disabled={isEdit}
                />
                {!isEdit && (
                  <button
                    type="button"
                    onClick={handleAutoFill}
                    disabled={autoFilling}
                    title="Auto-fill Trainer ID from format settings"
                    className="shrink-0 rounded-lg border border-white/20 px-2 py-1 text-[11px] font-medium text-white/70 hover:bg-white/10 hover:text-white transition disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    {autoFilling ? "…" : "Auto Fill"}
                  </button>
                )}
                {!isEdit && formData.trainerId && (
                  <button
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, trainerId: "" }))}
                    className="text-white/60 hover:text-white text-lg"
                    aria-label="Clear trainer ID"
                  >
                    ×
                  </button>
                )}
              </div>
              {autoFillError && (
                <div className="mt-1.5 text-xs text-red-400">{autoFillError}</div>
              )}
            </FormField>

            <FormField label="Gender" htmlFor="gender" optional>
              <div className="flex rounded-xl border border-white/10 bg-[#2d0f62] text-white text-sm overflow-hidden">
                {[
                  { key: "Male", label: "Male" },
                  { key: "Female", label: "Female" },
                  { key: "Other", label: "Other" },
                ].map((option) => {
                  const isActive = formData.gender === option.key;
                  return (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          gender: prev.gender === option.key ? "" : option.key,
                        }))
                      }
                      className={`flex-1 px-3 py-2 transition-colors ${isActive
                        ? "bg-[var(--primary)] text-white"
                        : "bg-transparent text-white/80 hover:bg-white/10"
                        }`}
                      aria-pressed={isActive}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </FormField>

            <FormField label="Joining Date" htmlFor="joinDate" optional>
              {dateError && (
                <p className="mb-1 text-xs font-medium text-red-400">⚠ {dateError}</p>
              )}
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiCalendar className="text-white/70" />
                <CustomDatePicker
                  id="joinDate"
                  name="joinDate"
                  value={formData.joinDate}
                  onChange={handleChange}
                  className={inputClasses}
                />
              </div>
            </FormField>

            <FormField label="Date of Birth" htmlFor="dob" optional>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FaBirthdayCake className="text-white/70" />
                <CustomDatePicker
                  id="dob"
                  name="dob"
                  value={formData.dob}
                  onChange={handleChange}
                  className={inputClasses}
                  maxDate={(() => { const d = new Date(); d.setFullYear(d.getFullYear() - 10); return d; })()}
                />
              </div>
            </FormField>

            <FormField label="Weight (kg)" htmlFor="weight" optional>
              {fieldWarnings.weight && (
                <p className="mb-1 text-xs font-medium text-red-400">⚠ {fieldWarnings.weight}</p>
              )}
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FaWeight className="text-white/70" />
                <input
                  id="weight"
                  name="weight"
                  type="number"
                  min="0"
                  max="200"
                  value={formData.weight}
                  onChange={handleChange}
                  placeholder="0.0 (max 200 kg)"
                  className={inputClasses}
                />
              </div>
            </FormField>

            <FormField label="Height (cm)" htmlFor="height" optional>
              {fieldWarnings.height && (
                <p className="mb-1 text-xs font-medium text-red-400">⚠ {fieldWarnings.height}</p>
              )}
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiTrendingUp className="text-white/70" />
                <input
                  id="height"
                  name="height"
                  type="number"
                  min="0"
                  max="220"
                  value={formData.height}
                  onChange={handleChange}
                  placeholder="0.0 (max 220 cm)"
                  className={inputClasses}
                />
              </div>
            </FormField>

            <FormField label="Blood Group" htmlFor="bloodGroup" optional>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiDroplet className="text-white/70" />
                <select
                  id="bloodGroup"
                  name="bloodGroup"
                  value={formData.bloodGroup}
                  onChange={handleChange}
                  className={`${inputClasses} bg-transparent [&>option]:bg-[#2d1a4a] [&>option]:text-white`}
                >
                  <option value="">Select blood group...</option>
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                </select>
              </div>
            </FormField>

            <FormField label="Phone Number" htmlFor="phoneNo" optional>
              {fieldWarnings.phoneNo && (
                <p className="mb-1 text-xs font-medium text-red-400">⚠ {fieldWarnings.phoneNo}</p>
              )}
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiPhoneCall className="text-white/70" />
                <input
                  id="phoneNo"
                  name="phoneNo"
                  type="tel"
                  inputMode="numeric"
                  maxLength={15}
                  pattern="[0-9]{1,15}"
                  value={formData.phoneNo}
                  onChange={handleChange}
                  placeholder="Up to 15 digits"
                  className={inputClasses}
                />
              </div>
            </FormField>

            <FormField label="WhatsApp Number" htmlFor="whatsappNo" optional>
              {fieldWarnings.whatsappNo && (
                <p className="mb-1 text-xs font-medium text-red-400">⚠ {fieldWarnings.whatsappNo}</p>
              )}
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiMessageCircle className="text-white/70" />
                <input
                  id="whatsappNo"
                  name="whatsappNo"
                  type="tel"
                  inputMode="numeric"
                  maxLength={15}
                  pattern="[0-9]{1,15}"
                  value={formData.whatsappNo}
                  onChange={handleChange}
                  placeholder="Up to 15 digits"
                  className={inputClasses}
                />
              </div>
            </FormField>

            <FormField label="Address" htmlFor="address" className="md:col-span-2" optional>
              <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiMapPin className="mt-1 text-white/70" />
                <textarea
                  id="address"
                  name="address"
                  rows={3}
                  value={formData.address}
                  onChange={handleChange}
                  placeholder="Enter full residential address"
                  className={`${inputClasses} resize-none`}
                />
              </div>
            </FormField>

            <FormField label="Profile Picture (optional)" htmlFor="trainerProPic" className="md:col-span-2" optional>
              {/* Mode switcher tabs */}
              <div
                className="flex rounded-xl overflow-hidden mb-3"
                style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)" }}
              >
                {[
                  { key: "upload", label: "📁 Upload File" },
                  { key: "camera", label: "📷 Use Camera" },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => switchPicMode(tab.key)}
                    className="flex-1 py-2 text-sm font-medium transition-all duration-200"
                    style={{
                      background:
                        picMode === tab.key
                          ? "linear-gradient(135deg, rgba(255,255,255,0.25), rgba(255,255,255,0.12))"
                          : "transparent",
                      color: picMode === tab.key ? "white" : "rgba(255,255,255,0.55)",
                      borderRight: tab.key === "upload" ? "1px solid rgba(255,255,255,0.12)" : "none",
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* UPLOAD MODE */}
              {picMode === "upload" && (
                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                  <div className="flex-1">
                    <input
                      ref={fileInputRef}
                      id="trainerProPic"
                      name="trainerProPic"
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files && e.target.files[0];
                        if (file) {
                          setProfileFile(file);
                          if (previewUrl) URL.revokeObjectURL(previewUrl);
                          setPreviewUrl(URL.createObjectURL(file));
                          setUploadProgress(null);
                        } else {
                          setProfileFile(null);
                          if (previewUrl) {
                            URL.revokeObjectURL(previewUrl);
                            setPreviewUrl("");
                          }
                        }
                      }}
                      className="w-full text-white"
                    />

                    {previewUrl && (
                      <div className="mt-3 flex items-center gap-3">
                        <img src={previewUrl} alt="preview" className="h-20 w-20 rounded-md object-cover border" />
                        <button
                          type="button"
                          onClick={() => {
                            setProfileFile(null);
                            if (previewUrl) {
                              URL.revokeObjectURL(previewUrl);
                              setPreviewUrl("");
                            }
                            setUploadProgress(null);
                          }}
                          className="text-white/80 hover:text-white rounded-full p-2"
                        >
                          Remove
                        </button>
                      </div>
                    )}

                    {uploadProgress !== null && (
                      <div className="mt-3 w-full">
                        <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-green-500"
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                        <div className="text-sm text-green-300 mt-1">{uploadProgress}%</div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* CAMERA MODE */}
              {picMode === "camera" && (
                <div className="space-y-3">
                  {cameraError && (
                    <div
                      className="rounded-xl px-4 py-3 text-sm text-red-200"
                      style={{ background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)" }}
                    >
                      ⚠️ {cameraError}
                    </div>
                  )}

                  {/* Live preview or captured preview */}
                  {!captured && (
                    <div
                      className="relative rounded-2xl overflow-hidden"
                      style={{
                        border: "2px solid rgba(255,255,255,0.2)",
                        background: "rgba(0,0,0,0.4)",
                        width: "100%",
                        maxWidth: "520px",
                        aspectRatio: "1/1",
                        position: "relative",
                        margin: "0 auto",
                        maxHeight: "320px",
                      }}
                    >
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="rounded-2xl object-cover"
                        style={{
                          position: "absolute",
                          top: 0,
                          left: 0,
                          width: "100%",
                          height: "100%",
                          display: cameraActive ? "block" : "none",
                          objectFit: "cover",
                        }}
                      />
                      {!cameraActive && !cameraError && (
                        <div style={{ position: "absolute", inset: 0 }} className="flex flex-col items-center justify-center py-12 gap-3">
                          <span className="text-4xl animate-pulse">📷</span>
                          <p className="text-sm opacity-60">Starting camera…</p>
                        </div>
                      )}
                      {cameraActive && (
                        <div className="absolute inset-0 pointer-events-none">
                          <div className="absolute top-3 left-3 w-8 h-8 border-t-2 border-l-2 border-white/50 rounded-tl-lg" />
                          <div className="absolute top-3 right-3 w-8 h-8 border-t-2 border-r-2 border-white/50 rounded-tr-lg" />
                          <div className="absolute bottom-3 left-3 w-8 h-8 border-b-2 border-l-2 border-white/50 rounded-bl-lg" />
                          <div className="absolute bottom-3 right-3 w-8 h-8 border-b-2 border-r-2 border-white/50 rounded-br-lg" />
                        </div>
                      )}
                    </div>
                  )}

                  {captured && previewUrl && (
                    <div className="relative rounded-2xl overflow-hidden" style={{ border: "2px solid rgba(255,255,255,0.2)", width: "100%", maxWidth: "520px", aspectRatio: "1/1", position: "relative", margin: "0 auto", maxHeight: "320px" }}>
                      <img src={previewUrl} alt="captured" style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", objectFit: "cover" }} />
                      <div className="absolute top-2 right-2">
                        <span
                          className="text-xs font-medium px-2 py-1 rounded-full"
                          style={{ background: "rgba(34,197,94,0.25)", color: "#4ade80", border: "1px solid rgba(34,197,94,0.4)" }}
                        >
                          ✓ Captured
                        </span>
                      </div>
                    </div>
                  )}

                  <canvas ref={canvasRef} className="hidden" />

                  {/* Camera action buttons */}
                  <div className="flex gap-3">
                    {!captured ? (
                      <>
                        <button
                          type="button"
                          onClick={flipCamera}
                          disabled={!cameraActive}
                          title={facingMode === "user" ? "Switch to back camera" : "Switch to front camera"}
                          className="flex items-center justify-center rounded-xl px-3 py-2.5 transition disabled:opacity-40 disabled:cursor-not-allowed"
                          style={{ border: "1px solid rgba(255,255,255,0.2)", color: "white" }}
                        >
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M1 4v6h6" />
                            <path d="M23 20v-6h-6" />
                            <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10" />
                            <path d="M20.49 15a9 9 0 0 1-14.85 3.36L1 14" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={capturePhoto}
                          disabled={!cameraActive}
                          className="flex-1 flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
                          style={{
                            background: cameraActive
                              ? "linear-gradient(135deg, rgba(255,255,255,0.85), rgba(255,255,255,0.65))"
                              : "rgba(255,255,255,0.15)",
                            color: "var(--custom-primary, #1e1b4b)",
                          }}
                        >
                          <span>⚡</span> Capture Photo
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={retakePhoto}
                        className="flex-1 flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition"
                        style={{ border: "1px solid rgba(255,255,255,0.2)", color: "white" }}
                      >
                        🔄 Retake
                      </button>
                    )}
                  </div>

                  {profileFile && (
                    <div className="flex items-center gap-2 text-sm text-white/70">
                      <span>📷</span>
                      <span className="truncate">{profileFile.name}</span>
                      <span className="ml-auto text-xs">
                        {(profileFile.size / 1024).toFixed(1)} KB
                      </span>
                    </div>
                  )}

                  {uploadProgress !== null && (
                    <div className="mt-3 w-full">
                      <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-green-500"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                      <div className="text-sm text-green-300 mt-1">{uploadProgress}%</div>
                    </div>
                  )}
                </div>
              )}
            </FormField>
          </div>

          <div className="mt-6 flex flex-col md:flex-row md:justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="w-full md:w-auto rounded-xl border border-white/20 px-5 py-3 text-white hover:bg-white/10 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="w-full md:w-auto rounded-xl bg-[var(--primary)] text-[var(--custom-primary)] px-6 py-3 font-semibold hover:brightness-95 transition disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {submitting ? "Saving..." : isEdit ? "Save Changes" : "Add Trainer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function FormField({ label, htmlFor, children, className = "", optional = false }) {
  return (
    <label className={`flex flex-col gap-2 text-white ${className}`}>
      <span className="text-sm font-medium text-white/90">
        {label}
        {!optional && <span className="text-rose-400 ml-1">*</span>}
      </span>
      {children}
    </label>
  );
}
