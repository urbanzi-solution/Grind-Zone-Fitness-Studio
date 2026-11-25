// src\components\AddMemberForm.jsx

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
  FiDollarSign,
  FiPercent,
  FiCreditCard,
  FiLayers,
  FiInfo,
  FiClock,
} from "react-icons/fi";
import { FaWeight, FaBirthdayCake } from "react-icons/fa";
import CustomDatePicker from "./CustomDatePicker";

const initialFormState = {
  id: null,
  objId: null,
  name: "",
  memberId: "",
  category: "",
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

const initialPlanValues = {
  planId: "",
  planName: "",
  trainerId: "",
  billNo: "",
  durationValue: "1",
  durationUnit: "Months",
  renewDate: "",
  expiryDate: "",
  totalAmount: "",
  discountAmount: "0",
  amountPaidNow: "",
  pendingAmount: "",
  paymentMethod: "Cash",
  ptPlan: false,
};

const todayISO = () => new Date().toISOString().split("T")[0];

const calculateExpiryDate = (renewDate, durationValue, durationUnit) => {
  if (!renewDate) return "";
  const start = new Date(renewDate);
  if (Number.isNaN(start.getTime())) return "";
  const durationNumber = Number(durationValue);
  if (!Number.isFinite(durationNumber) || durationNumber <= 0) return "";
  const expiry = new Date(start);
  switch (durationUnit) {
    case "Days": expiry.setDate(expiry.getDate() + durationNumber); break;
    case "Weeks": expiry.setDate(expiry.getDate() + durationNumber * 7); break;
    case "Years": expiry.setFullYear(expiry.getFullYear() + durationNumber); break;
    case "Months":
    default: expiry.setMonth(expiry.getMonth() + durationNumber); break;
  }
  return expiry.toISOString().split("T")[0];
};

const getDefaultPlanValues = () => {
  const renewDate = todayISO();
  return { ...initialPlanValues, renewDate, expiryDate: calculateExpiryDate(renewDate, "1", "Months") };
};

const parsePlanNumber = (value) => { const num = Number(value); return Number.isFinite(num) ? num : 0; };

const normalizeDurationUnit = (value) => {
  const normalized = String(value || "Months").trim().toLowerCase();
  if (normalized.startsWith("day")) return "Days";
  if (normalized.startsWith("week")) return "Weeks";
  if (normalized.startsWith("year")) return "Years";
  return "Months";
};

export default function AddMemberForm({ open, onClose, onSave, onUploaded, initialData = null, isEdit = false }) {
  const [formData, setFormData] = useState(initialFormState);
  const [categories, setCategories] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const notify = useNotification();
  const [savedMemberData, setSavedMemberData] = useState(null);
  const [nameError, setNameError] = useState("");
  const [dateError, setDateError] = useState("");
  const [fieldWarnings, setFieldWarnings] = useState({ phoneNo: "", whatsappNo: "", weight: "", height: "" });
  const [autoFilling, setAutoFilling] = useState(false);
  const [autoFillError, setAutoFillError] = useState("");
  const [billAutoFilling, setBillAutoFilling] = useState(false);
  const [billAutoFillError, setBillAutoFillError] = useState("");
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

  // plan state
  const [addPlanChecked, setAddPlanChecked] = useState(false);
  const [planValues, setPlanValues] = useState(getDefaultPlanValues());
  const [plans, setPlans] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [lookupError, setLookupError] = useState("");
  const [loadingLookup, setLoadingLookup] = useState(false);

  const handleAutoFill = async () => {
    setAutoFillError("");
    try {
      setAutoFilling(true);
      const res = await fetch("/api/member_id_auto_fill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAutoFillError(data.error || "Could not auto-fill member ID.");
        return;
      }
      setFormData((prev) => ({ ...prev, memberId: data.memberId || prev.memberId }));
    } catch {
      setAutoFillError("Network error. Could not auto-fill member ID.");
    } finally {
      setAutoFilling(false);
    }
  };

  const handleBillAutoFill = async () => {
    setBillAutoFillError("");
    try {
      setBillAutoFilling(true);
      const res = await fetch("/api/bill_no_auto_fill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBillAutoFillError(data.error || "Could not auto-fill Bill No.");
        return;
      }
      setPlanValues((prev) => ({ ...prev, billNo: data.billNo || prev.billNo }));
    } catch {
      setBillAutoFillError("Network error. Could not auto-fill Bill No.");
    } finally {
      setBillAutoFilling(false);
    }
  };

  const normalizeDate = (value) => {
    if (!value) return "";
    const stringValue = String(value);
    return stringValue.length > 10 ? stringValue.slice(0, 10) : stringValue;
  };

  const buildInitialState = (data) => {
    if (!data) return initialFormState;

    const rawMemberId = data.memberId || data.membership_id || data.membershipId || data.id || initialFormState.memberId || "";
    const memberId = String(rawMemberId || "").toUpperCase();
    const objId = data.objId || data.obj_id || null;

    return {
      ...initialFormState,
      ...data,
      objId,
      memberId,
      category: data.category || "",
      joinDate: normalizeDate(data.joinDate || data.joining_date),
      dob: normalizeDate(data.dob),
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
    } catch {
      setCameraError("Camera access denied or not available.");
    }
  };

  const switchPicMode = (newMode) => {
    if (newMode === picMode) return;
    stopStream();
    setPicMode(newMode);
    if (newMode === "camera") {
      // slight delay so videoRef is mounted
      setTimeout(() => startCamera(facingMode), 100);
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
        setUploadProgress(null);
      },
      "image/jpeg",
      0.92
    );
  };

  const retakePhoto = () => {
    setProfileFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl("");
    setUploadProgress(null);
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

      setCategories([]);
      const fetchCategories = async () => {
        try {
          const res = await fetch("/api/fetch_category");
          if (res.ok) {
            const data = await res.json();
            setCategories(data.categories || []);
          }
        } catch (err) {
          console.error("Failed to fetch categories", err);
        }
      };
      fetchCategories();

      setSavedMemberData(null);
      setFieldWarnings({ phoneNo: "", whatsappNo: "", weight: "", height: "" });
      setDateError("");
      setAutoFillError("");
      setBillAutoFillError("");
      setProfileFile(null);
      setPreviewUrl("");
      setUploadProgress(null);
      setPicMode("upload");
      setCameraActive(false);
      setCameraError("");
      setCaptured(false);
      setFacingMode("user");
      stopStream();
      setAddPlanChecked(false);
      setPlanValues(getDefaultPlanValues());
      setPlans([]);
      setTrainers([]);
      setLookupError("");
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current);
      }
    }
    return () => {
      stopStream();
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current);
      }
    };
  }, [open, initialData]);

  useEffect(() => {
    if (!addPlanChecked) return;
    setLookupError("");
    setLoadingLookup(true);
    const fetchLookups = async () => {
      try {
        const res = await fetch("/api/fetch_plan_trainer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || "Unable to load plans and trainers.");
        }
        const data = await res.json();
        setPlans(Array.isArray(data.plans) ? data.plans : []);
        setTrainers(Array.isArray(data.trainers) ? data.trainers : []);
      } catch (error) {
        setLookupError(error.message || "Unable to load plans and trainers.");
      } finally {
        setLoadingLookup(false);
      }
    };
    fetchLookups();
  }, [addPlanChecked]);

  if (!open) return null;

  const handleChange = (event) => {
    const { name, value } = event.target;
    // Prevent symbols in full name field: allow only letters and spaces
    if (name === "name") {
      const allowed = /^[\p{L}\s]*$/u;
      if (!allowed.test(value)) {
        setNameError("symbols not allowed");
        // do not accept the invalid character(s) — keep previous value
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
    // Uppercase memberId automatically
    let newValue = value;
    if (name === "memberId") newValue = String(value || "").toUpperCase();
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
    setSavedMemberData(null);
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
    }

    const payload = {
      name: formData.name.trim(),
      memberId: formData.memberId.trim(),
      category: formData.category,
      ...(isEdit && formData.objId ? { objId: formData.objId } : {}),
      joinDate: formData.joinDate,
      gender: formData.gender,
      dob: formData.dob,
      weight: formData.weight ? Number(formData.weight) : null,
      height: formData.height ? Number(formData.height) : null,
      bloodGroup: formData.bloodGroup.trim(),
      phoneNo: formData.phoneNo.trim(),
      whatsappNo: formData.whatsappNo.trim(),
      address: formData.address.trim(),
    };

    // Final validation: ensure name contains no symbols
    const nameAllowed = /^[\p{L}\s]+$/u;
    if (!nameAllowed.test(payload.name)) {
      notify("error", "symbols not allowed");
      return;
    }

    if (!payload.name || !payload.memberId) {
      notify("error", "Name and Member ID are required. Try again.");
      return;
    }

    if ((payload.weight !== null && (!Number.isFinite(payload.weight) || payload.weight < 0)) ||
      (payload.height !== null && (!Number.isFinite(payload.height) || payload.height < 0))) {
      notify("error", "Height/Weight must be positive numbers. Try again.");
      return;
    }

    if (dateError) {
      notify("error", dateError);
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

    if (!isEdit && addPlanChecked) {
      if (!planValues.planName || !planValues.billNo || !planValues.renewDate || !planValues.totalAmount || !planValues.amountPaidNow) {
        notify("error", "Please fill in all required plan fields.");
        return;
      }
      payload.addPlan = true;
      payload.plan = {
        planId: planValues.planId,
        planName: planValues.planName,
        trainerId: planValues.trainerId,
        billNo: planValues.billNo,
        renewDate: planValues.renewDate,
        expiryDate: planValues.expiryDate,
        durationValue: planValues.durationValue,
        durationUnit: planValues.durationUnit,
        totalAmount: planValues.totalAmount,
        discountAmount: planValues.discountAmount,
        amountPaidNow: planValues.amountPaidNow,
        pendingAmount: planValues.pendingAmount,
        paymentMethod: planValues.paymentMethod,
        ptPlan: !!planValues.ptPlan,
      };
    }

    try {
      setSubmitting(true);
      const endpoint = isEdit ? "/api/edit_member_data" : "/api/add_members";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "Unable to save member right now.");
      }

      const successMessage = data.message || (isEdit ? "Profile edited" : "Member saved successfully.");

      const updatedMember = data.member || {
        membership_id: payload.memberId,
        member_name: payload.name,
        category: payload.category,
        joining_date: payload.joinDate,
        gender: payload.gender,
        dob: payload.dob,
        weight: payload.weight,
        height: payload.height,
        blood_group: payload.bloodGroup,
        phone_no: payload.phoneNo,
        whatsup_no: payload.whatsappNo,
        address: payload.address,
      };

      // Pass plan pending amount so the parent can do an instant stats update
      if (!isEdit && addPlanChecked) {
        updatedMember.planPendingAmount = Number(planValues.pendingAmount) || 0;
      }

      setSavedMemberData(updatedMember);
      notify("success", successMessage);
      if (onSave) onSave(updatedMember);
      if (onClose) onClose();

      // Update URL if membership_id changed after a successful edit
      if (isEdit) {
        const newMembershipId = updatedMember.membership_id || updatedMember.membershipId;
        if (newMembershipId) {
          try {
            const url = new URL(window.location.href);
            const currentId = url.searchParams.get("membershipId");
            if (currentId && currentId !== newMembershipId) {
              url.searchParams.set("membershipId", newMembershipId);
              window.history.replaceState({}, "", url.toString());
            }
          } catch {
            // noop — URL update is non-critical
          }
        }
      }

      const nextState = isEdit ? buildInitialState(updatedMember) : initialFormState;
      setFormData(nextState);

      // notify listeners about updated member data (without/with avatar later)
      try {
        const memberUniqueId = updatedMember.membershipId || updatedMember.membership_id || updatedMember.id || payload.memberId;
        const name = updatedMember.member_name || updatedMember.memberName || updatedMember.name || payload.name;
        window.dispatchEvent(
          new CustomEvent("member-updated", {
            detail: {
              membershipId: memberUniqueId,
              membership_id: memberUniqueId,
              id: memberUniqueId,
              memberName: name,
              member_name: name,
            },
          })
        );
      } catch (err) {
        // noop
      }

      // if a profile file was selected, upload it to /api/add_pro_pic and emit optimistic + final events
      if (profileFile) {
        const membershipId = updatedMember.membership_id || updatedMember.membershipId || updatedMember.id || payload.memberId;
        const name = updatedMember.member_name || updatedMember.memberName || updatedMember.name || payload.name;
        try {
          // optimistic update with preview
          if (previewUrl) {
            window.dispatchEvent(
              new CustomEvent("member-updated", {
                detail: {
                  membershipId,
                  membership_id: membershipId,
                  id: membershipId,
                  memberName: name,
                  member_name: name,
                  avatar: previewUrl,
                },
              })
            );
          }

          const uploadResult = await uploadProPic(profileFile, membershipId);
          const finalUrl = (uploadResult && (uploadResult.pro_pic || uploadResult.avatar || uploadResult.url)) || previewUrl;
          if (finalUrl) {
            window.dispatchEvent(
              new CustomEvent("member-updated", {
                detail: {
                  membershipId,
                  membership_id: membershipId,
                  id: membershipId,
                  memberName: name,
                  member_name: name,
                  avatar: finalUrl,
                },
              })
            );
          }
          if (onUploaded) {
            onUploaded({ membershipId });
          }
        } catch (err) {
          // show upload error but don't block closing
          notify("error", (err && err.message) || "Profile image upload failed.");
        }
      }

    } catch (error) {
      notify("error", `${error.message || "Unable to save member right now."} Try again.`, {
        frontendError: error.stack || error.toString(),
        backendError: error.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setFormData(buildInitialState(initialData));
    setSavedMemberData(null);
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
    stopStream();
    setPicMode("upload");
    setCameraActive(false);
    setCameraError("");
    setCaptured(false);
    setAddPlanChecked(false);
    setPlanValues(getDefaultPlanValues());
  };

  const uploadProPic = (file, membershipId) => {
    return new Promise((resolve, reject) => {
      if (!file || !membershipId) return resolve();
      const fd = new FormData();
      fd.append("membership_id", membershipId);
      fd.append("pro_pic", file, file.name);

      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/add_pro_pic");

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
          let errMsg = xhr.statusText || "Image upload failed.";
          try {
            const res = JSON.parse(xhr.responseText);
            if (res.error) errMsg = res.error;
          } catch (e) { }
          reject(new Error(`Server error: ${errMsg}`));
        }
      };

      xhr.onerror = () => reject(new Error('Image upload network error.'));
      xhr.send(fd);
    });
  };

  const setWithPlanExpiry = (updater) => {
    setPlanValues((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      return { ...next, expiryDate: calculateExpiryDate(next.renewDate, next.durationValue, next.durationUnit) };
    });
  };

  const handlePlanSelection = (planId) => {
    const selected = plans.find((p) => String(p.planId || p.objId) === planId);
    setWithPlanExpiry((prev) => {
      const totalAmount = selected ? String(selected.amount ?? "") : prev.totalAmount;
      const durationValue = selected ? String(selected.duration ?? prev.durationValue) : prev.durationValue;
      const durationUnit = normalizeDurationUnit(selected ? selected.durationCategory : prev.durationUnit);
      const netAmount = Math.max(parsePlanNumber(totalAmount), 0);
      return {
        ...prev,
        planId,
        planName: selected?.planName || prev.planName,
        durationValue,
        durationUnit,
        totalAmount,
        discountAmount: "0",
        amountPaidNow: netAmount ? String(netAmount) : "",
        pendingAmount: "0",
      };
    });
  };

  const handlePlanFieldChange = (event) => {
    const { name, value, type, checked } = event.target;
    if (name === "planId") { handlePlanSelection(value); return; }
    // ensure trainer id in plan fields is uppercase
    if (name === "trainerId") { setWithPlanExpiry((prev) => ({ ...prev, [name]: String(value || "").toUpperCase() })); return; }
    if (["renewDate", "durationValue", "durationUnit"].includes(name)) {
      setWithPlanExpiry((prev) => ({ ...prev, [name]: value }));
      return;
    }
    if (name === "discountAmount") {
      setWithPlanExpiry((prev) => {
        const total = parsePlanNumber(prev.totalAmount);
        const discount = Math.max(parsePlanNumber(value), 0);
        const net = Math.max(total - discount, 0);
        return { ...prev, discountAmount: value, amountPaidNow: net ? String(net) : "", pendingAmount: "0" };
      });
      return;
    }
    if (name === "amountPaidNow") {
      setWithPlanExpiry((prev) => {
        const total = parsePlanNumber(prev.totalAmount);
        const discount = Math.max(parsePlanNumber(prev.discountAmount), 0);
        const net = Math.max(total - discount, 0);
        const paid = Math.min(parsePlanNumber(value), net);
        return { ...prev, amountPaidNow: paid ? String(paid) : "", pendingAmount: String(Math.max(net - paid, 0)) };
      });
      return;
    }
    if (name === "totalAmount") {
      setWithPlanExpiry((prev) => {
        const total = parsePlanNumber(value);
        const discount = Math.max(parsePlanNumber(prev.discountAmount), 0);
        const net = Math.max(total - discount, 0);
        const paid = Math.min(parsePlanNumber(prev.amountPaidNow || net), net);
        return { ...prev, totalAmount: value, amountPaidNow: net ? String(paid || net) : "", pendingAmount: String(Math.max(net - paid, 0)) };
      });
      return;
    }
    if (type === "checkbox") { setWithPlanExpiry((prev) => ({ ...prev, [name]: checked })); return; }
    setWithPlanExpiry((prev) => ({ ...prev, [name]: value }));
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
            <p className="text-sm text-white/70 uppercase tracking-wide">Member</p>
            <h2 className="text-2xl font-semibold text-white">{isEdit ? "Edit Member" : "Add New Member"}</h2>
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
            <FormField label="Full Name" htmlFor="name" required>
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

            <FormField label="Member ID" htmlFor="memberId" required>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiShieldOff className="text-white/70" />
                <input
                  id="memberId"
                  name="memberId"
                  value={formData.memberId}
                  onChange={handleChange}
                  placeholder="MEM-2026-"
                  className={`${inputClasses} pr-6`}
                  required
                />
                <button
                  type="button"
                  onClick={handleAutoFill}
                  disabled={autoFilling}
                  title="Auto-fill Member ID from format settings"
                  className="shrink-0 rounded-lg border border-white/20 px-2 py-1 text-[11px] font-medium text-white/70 hover:bg-white/10 hover:text-white transition disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  {autoFilling ? "…" : "Auto Fill"}
                </button>
                {formData.memberId && (
                  <button
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, memberId: "" }))}
                    className="text-white/60 hover:text-white text-lg"
                    aria-label="Clear member ID"
                  >
                    ×
                  </button>
                )}
              </div>
              {autoFillError && (
                <div className="mt-1.5 text-xs text-red-400">{autoFillError}</div>
              )}
            </FormField>

            <FormField label="Category" htmlFor="category">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiLayers className="text-white/70" />
                <select
                  id="category"
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  className={`${inputClasses} bg-transparent [&>option]:bg-[#2d1a4a] [&>option]:text-white`}
                >
                  <option value="">Select category...</option>
                  {categories.map((cat) => (
                    <option key={cat.obj_id} value={cat.category}>
                      {cat.category}
                    </option>
                  ))}
                </select>
              </div>
            </FormField>
            <div className="hidden md:block"></div>

            <FormField label="Gender" htmlFor="gender">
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
                        setFormData((prev) => ({ ...prev, gender: option.key }))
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

            <FormField label="Joining Date" htmlFor="joinDate">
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

            <FormField label="Date of Birth" htmlFor="dob" >
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FaBirthdayCake className="text-white/70" />
                <CustomDatePicker
                  id="dob"
                  name="dob"
                  value={formData.dob}
                  onChange={handleChange}
                  className={inputClasses}

                  maxDate={(() => { const d = new Date(); d.setFullYear(d.getFullYear() - 1); return d; })()}
                />
              </div>
            </FormField>

            <FormField label="Weight (kg)" htmlFor="weight" >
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

            <FormField label="Height (cm)" htmlFor="height" >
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

            <FormField label="Blood Group" htmlFor="bloodGroup" >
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

            <FormField label="Phone Number" htmlFor="phoneNo" >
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

            <FormField label="WhatsApp Number" htmlFor="whatsappNo" >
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

            <FormField label="Address" htmlFor="address" className="md:col-span-2" >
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

            <FormField label="Profile Picture (optional)" htmlFor="proPic" className="md:col-span-2">
              {/* Mode Tabs */}
              <div
                className="flex rounded-xl overflow-hidden mb-3"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)" }}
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
                          ? "linear-gradient(135deg, rgba(255,255,255,0.22), rgba(255,255,255,0.10))"
                          : "transparent",
                      color: picMode === tab.key ? "white" : "rgba(255,255,255,0.50)",
                      borderRight: tab.key === "upload" ? "1px solid rgba(255,255,255,0.10)" : "none",
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* ─── UPLOAD MODE ─── */}
              {picMode === "upload" && (
                <div
                  className="rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 cursor-pointer hover:bg-[#4c405fee] transition"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {previewUrl ? (
                    <div className="flex items-center gap-3">
                      <img src={previewUrl} alt="preview" className="h-20 w-20 rounded-xl object-cover border border-white/20" />
                      <div className="flex flex-col gap-2">
                        <p className="text-sm text-white/80">{profileFile?.name}</p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setProfileFile(null);
                            if (previewUrl) { URL.revokeObjectURL(previewUrl); setPreviewUrl(""); }
                            setUploadProgress(null);
                          }}
                          className="text-xs text-red-400 hover:text-red-300"
                        >
                          ✕ Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2 py-4 text-center">
                      <span className="text-3xl">📁</span>
                      <p className="text-sm text-white/70">Click to select an image</p>
                      <p className="text-xs text-white/40">PNG, JPG, WEBP — any image</p>
                    </div>
                  )}
                  <input
                    ref={fileInputRef}
                    id="proPic"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setProfileFile(f);
                        if (previewUrl) URL.revokeObjectURL(previewUrl);
                        setPreviewUrl(URL.createObjectURL(f));
                        setUploadProgress(null);
                      }
                    }}
                  />
                </div>
              )}

              {/* ─── CAMERA MODE ─── */}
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

                  {/* Live viewfinder */}
                  {!captured && (
                    <div
                      className="relative rounded-xl overflow-hidden flex"
                      style={{
                        border: "2px solid rgba(255,255,255,0.15)",
                        background: "rgba(0,0,0,0.4)",
                        width: "100%",
                        aspectRatio: "1/1",
                        position: "relative",
                        margin: "0 auto",
                        maxWidth: "520px",
                        maxHeight: "320px",
                      }}
                    >
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="rounded-xl object-cover"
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
                        <div style={{ position: "absolute", inset: 0 }} className="flex flex-col items-center justify-center py-10 gap-2">
                          <span className="text-3xl animate-pulse">📷</span>
                          <p className="text-sm text-white/50">Starting camera…</p>
                        </div>
                      )}
                      {/* Viewfinder corners */}
                      {cameraActive && (
                        <div className="absolute inset-0 pointer-events-none">
                          <div className="absolute top-2 left-2 w-6 h-6 border-t-2 border-l-2 border-white/50 rounded-tl-lg" />
                          <div className="absolute top-2 right-2 w-6 h-6 border-t-2 border-r-2 border-white/50 rounded-tr-lg" />
                          <div className="absolute bottom-2 left-2 w-6 h-6 border-b-2 border-l-2 border-white/50 rounded-bl-lg" />
                          <div className="absolute bottom-2 right-2 w-6 h-6 border-b-2 border-r-2 border-white/50 rounded-br-lg" />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Captured preview */}
                  {captured && previewUrl && (
                    <div
                      className="relative rounded-xl overflow-hidden"
                      style={{ border: "2px solid rgba(255,255,255,0.15)", width: "100%", maxWidth: "520px", aspectRatio: "1/1", position: "relative", margin: "0 auto", maxHeight: "320px" }}
                    >
                      <img
                        src={previewUrl}
                        alt="captured"
                        style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", objectFit: "cover" }}
                      />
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

                  {/* Hidden canvas */}
                  <canvas ref={canvasRef} className="hidden" />

                  {/* Camera buttons */}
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
                          className="flex-1 flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed"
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
                        style={{ border: "1px solid rgba(255,255,255,0.2)" }}
                      >
                        🔄 Retake
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Upload progress */}
              {uploadProgress !== null && (
                <div className="mt-3 space-y-1">
                  <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-green-500 transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <div className="text-sm text-green-300">{uploadProgress}%</div>
                </div>
              )}
            </FormField>
          </div>

          {!isEdit && (
            <div className="mt-6">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3">
                <label className="flex items-center gap-3 text-white w-full cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={addPlanChecked}
                    onChange={(e) => {
                      setAddPlanChecked(e.target.checked);
                      if (!e.target.checked) setPlanValues(getDefaultPlanValues());
                    }}
                    className="w-4 h-4 accent-[var(--primary)]"
                  />
                  <span className="text-sm font-medium">Add plan to the member</span>
                </label>
              </div>

              {addPlanChecked && (
                <div className="mt-4 rounded-2xl border border-[#4da3ff]/30 bg-[#0f1b2e] p-4">
                  <p className="text-sm font-semibold text-white/80 mb-4">Plan Details</p>

                  {lookupError && (
                    <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                      {lookupError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField label="Bill No" htmlFor="billNo" required>
                      <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                        <FiInfo className="text-white/70" />
                        <input
                          id="billNo"
                          name="billNo"
                          type="text"
                          maxLength={15}
                          value={planValues.billNo}
                          onChange={handlePlanFieldChange}
                          placeholder="Enter bill number"
                          className={inputClasses}
                          required={addPlanChecked}
                        />
                        <button
                          type="button"
                          onClick={handleBillAutoFill}
                          disabled={billAutoFilling}
                          title="Auto-fill Bill No from format settings"
                          className="shrink-0 rounded-lg border border-white/20 px-2 py-1 text-[11px] font-medium text-white/70 hover:bg-white/10 hover:text-white transition disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                        >
                          {billAutoFilling ? "…" : "Auto Fill"}
                        </button>
                        {planValues.billNo && (
                          <button
                            type="button"
                            onClick={() => setPlanValues((prev) => ({ ...prev, billNo: "" }))}
                            className="shrink-0 text-white/40 hover:text-white transition text-base leading-none"
                            title="Clear bill number"
                          >
                            ×
                          </button>
                        )}
                      </div>
                      {billAutoFillError && (
                        <div className="mt-1.5 text-xs text-red-400">{billAutoFillError}</div>
                      )}
                    </FormField>

                    <FormField label="Select Plan" htmlFor="planId" required>
                      <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                        <FiLayers className="text-white/70" />
                        <select
                          id="planId"
                          name="planId"
                          value={planValues.planId}
                          onChange={handlePlanFieldChange}
                          className={`${inputClasses} bg-transparent [&>option]:bg-black [&>option]:text-white`}
                          required={addPlanChecked}
                          disabled={loadingLookup}
                        >
                          <option value="">{loadingLookup ? "Loading plans..." : "Choose a plan..."}</option>
                          {plans.map((plan) => (
                            <option key={plan.planId || plan.objId} value={plan.planId || plan.objId}>
                              {plan.planName} • {plan.duration} {plan.durationCategory} • ₹{plan.amount}
                            </option>
                          ))}
                        </select>
                      </div>
                    </FormField>

                    <FormField label="Trainer (optional)" htmlFor="planTrainerId">
                      <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                        <FiUser className="text-white/70" />
                        <select
                          id="planTrainerId"
                          name="trainerId"
                          value={planValues.trainerId}
                          onChange={handlePlanFieldChange}
                          className={`${inputClasses} bg-transparent [&>option]:bg-black [&>option]:text-white`}
                          disabled={loadingLookup}
                        >
                          <option value="">Assign Trainer</option>
                          {trainers.map((trainer) => (
                            <option key={trainer.trainerId || trainer.objId} value={trainer.trainerId || trainer.objId}>
                              {trainer.trainerName} ({trainer.trainerId || trainer.objId})
                            </option>
                          ))}
                        </select>
                      </div>
                    </FormField>

                    <FormField label="Duration" htmlFor="planDurationValue" required>
                      <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                        <FiClock className="text-white/70" />
                        <input
                          id="planDurationValue"
                          name="durationValue"
                          type="number"
                          min="1"
                          value={planValues.durationValue}
                          onChange={handlePlanFieldChange}
                          className={`${inputClasses} max-w-[80px]`}
                          required={addPlanChecked}
                        />
                        <select
                          name="durationUnit"
                          value={planValues.durationUnit}
                          onChange={handlePlanFieldChange}
                          className={`${inputClasses} w-28 bg-transparent [&>option]:bg-black [&>option]:text-white`}
                        >
                          <option value="Days">Days</option>
                          <option value="Weeks">Weeks</option>
                          <option value="Months">Months</option>
                          <option value="Years">Years</option>
                        </select>
                      </div>
                    </FormField>

                    <FormField label="Renew Date" htmlFor="planRenewDate" required>
                      <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                        <FiCalendar className="text-white/70" />
                        <CustomDatePicker
                          id="planRenewDate"
                          name="renewDate"
                          value={planValues.renewDate}
                          onChange={handlePlanFieldChange}
                          className={inputClasses}
                          required={addPlanChecked}
                        />
                      </div>
                    </FormField>

                    <FormField label="Expiry Date" htmlFor="planExpiryDate">
                      <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                        <FiCalendar className="text-white/70" />
                        <CustomDatePicker
                          id="planExpiryDate"
                          name="expiryDate"
                          value={planValues.expiryDate}
                          readOnly
                          className={`${inputClasses} cursor-not-allowed`}
                        />
                      </div>
                    </FormField>

                    <FormField label="" htmlFor="ptPlan" className="md:col-span-2">
                      <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                        <label className="flex items-center gap-3 text-white w-full cursor-pointer select-none">
                          <input
                            id="ptPlan"
                            name="ptPlan"
                            type="checkbox"
                            checked={!!planValues.ptPlan}
                            onChange={handlePlanFieldChange}
                            className="w-4 h-4"
                          />
                          <span className="text-sm">Add This Membership Plan to PT Plan</span>
                        </label>
                      </div>
                    </FormField>
                  </div>

                  <div className="mt-4">
                    <p className="text-sm font-semibold text-white/80 mb-3">Financial Details</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField label="Total Amount" htmlFor="totalAmount" required>
                        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                          <FiDollarSign className="text-white/70" />
                          <input
                            id="totalAmount"
                            name="totalAmount"
                            type="number"
                            min="0"
                            value={planValues.totalAmount}
                            onChange={handlePlanFieldChange}
                            placeholder="₹ 0.00"
                            className={inputClasses}
                            required={addPlanChecked}
                          />
                        </div>
                      </FormField>

                      <FormField label="Discount" htmlFor="discountAmount">
                        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                          <FiPercent className="text-white/70" />
                          <input
                            id="discountAmount"
                            name="discountAmount"
                            type="number"
                            min="0"
                            value={planValues.discountAmount}
                            onChange={handlePlanFieldChange}
                            placeholder="₹ 0.00"
                            className={inputClasses}
                          />
                        </div>
                      </FormField>

                      <FormField label="Amount Paid Now" htmlFor="amountPaidNow" required>
                        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                          <FiDollarSign className="text-white/70" />
                          <input
                            id="amountPaidNow"
                            name="amountPaidNow"
                            type="number"
                            min="0"
                            value={planValues.amountPaidNow}
                            onChange={handlePlanFieldChange}
                            placeholder="₹ 0.00"
                            className={inputClasses}
                          />
                        </div>
                      </FormField>

                      <FormField label="Pending Balance" htmlFor="pendingAmount" required>
                        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                          <FiDollarSign className="text-white/70" />
                          <input
                            id="pendingAmount"
                            name="pendingAmount"
                            type="number"
                            min="0"
                            value={planValues.pendingAmount}
                            onChange={handlePlanFieldChange}
                            placeholder="₹ 0.00"
                            className={inputClasses}
                          />
                        </div>
                      </FormField>

                      <FormField label="Payment Method" htmlFor="paymentMethod" required>
                        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                          <FiCreditCard className="text-white/70" />
                          <select
                            id="paymentMethod"
                            name="paymentMethod"
                            value={planValues.paymentMethod}
                            onChange={handlePlanFieldChange}
                            className={`${inputClasses} bg-transparent [&>option]:bg-black [&>option]:text-white`}
                          >
                            <option value="Cash">Cash</option>
                            <option value="Card">Card</option>
                            <option value="UPI">UPI</option>
                            <option value="Bank Transfer">Bank Transfer</option>
                          </select>
                        </div>
                      </FormField>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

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
              {submitting ? "Saving..." : isEdit ? "Save Changes" : "Add Member"}
            </button>
          </div>
        </form>
      </div>

    </div>
  );
}

function FormField({ label, htmlFor, children, className = "", required = false }) {
  return (
    <label className={`flex flex-col gap-2 text-white ${className}`}>
      <span className="text-sm font-medium text-white/90">
        {label}
        {required && <span className="ml-1 text-red-400">*</span>}
      </span>
      {children}
    </label>
  );
}
