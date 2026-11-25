// src\components\AddPlanForm.jsx

"use client";

import { useEffect, useRef, useState } from "react";
import { useNotification } from "@/context/NotificationContext";
import { FiCalendar, FiMessageCircle, FiUser, FiAlertCircle, FiHeart } from "react-icons/fi";

const initialFormState = {
  id: null,
  planName: "",
  durationValue: "",
  durationCategory: "month",
  amount: "",
  description: "",
  status: "active",
};

export default function AddPlanForm({ open, onClose, onSave, initialData = null, isEdit = false }) {
  const [formData, setFormData] = useState(initialFormState);
  const [submitting, setSubmitting] = useState(false);
  const [savedData, setSavedData] = useState(null);
  const notify = useNotification();
  const [originalPlanName, setOriginalPlanName] = useState("");
  const closeTimeoutRef = useRef(null);

  useEffect(() => {
    if (open) {
      if (initialData) {
        const { durationValue, durationCategory } = parseDuration(initialData);
        const amountValue = sanitizeAmount(initialData.amount);
        setFormData({
          ...initialFormState,
          ...initialData,
          planName: initialData.planName ?? initialData.plan_name ?? initialData.name ?? "",
          durationValue,
          durationCategory,
          amount: amountValue,
          description: initialData.description ?? "",
          status: initialData.status?.toLowerCase() === "inactive" ? "inactive" : "active",
        });
        setOriginalPlanName(initialData.planName ?? initialData.plan_name ?? initialData.name ?? "");
      } else {
        setFormData(initialFormState);
        setOriginalPlanName("");
      }
    }

    return () => {
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current);
      }
    };
  }, [open, initialData]);

  if (!open) return null;

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
    }

    const payload = {
      planName: formData.planName.trim(),
      duration: Number(formData.durationValue),
      durationCategory: formData.durationCategory,
      amount: Number(formData.amount),
      description: formData.description.trim(),
      status: formData.status,
    };

    if (!payload.planName || !payload.duration || !payload.durationCategory || !payload.description) {
      notify("error", "Please fill in all required fields. Try again.");
      return;
    }

    if (!Number.isFinite(payload.duration) || payload.duration <= 0) {
      notify("error", "Duration must be a positive number. Try again.");
      return;
    }

    if (!Number.isFinite(payload.amount) || payload.amount < 0) {
      notify("error", "Amount must be zero or greater. Try again.");
      return;
    }

    try {
      setSubmitting(true);
      const endpoint = isEdit ? "/api/edit_plan" : "/api/add_plan";
      const body = isEdit ? { originalPlanName, ...payload } : payload;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "Unable to save plan right now.");
      }

      const planPayload = {
        planName: payload.planName,
        duration: payload.duration,
        durationValue: formData.durationValue,
        durationCategory: payload.durationCategory,
        amount: payload.amount,
        description: payload.description,
        status: payload.status,
        timeStamp: new Date().toISOString(),
      };
      setSavedData({ type: "save", payload: planPayload });
      notify("success", data.message || "Plan saved successfully.");
      if (onSave) onSave(planPayload);
      setFormData(initialFormState);
      setSavedData(null);
      if (onClose) onClose();
    } catch (error) {
      notify("error", `${error.message || "Unable to save plan right now."} Refresh the page and Try again.`, {
        frontendError: error.stack || error.toString(),
        backendError: error.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!originalPlanName) return;
    const ok = window.confirm(`Delete plan "${originalPlanName}"? This cannot be undone.`);
    if (!ok) return;
    setSavedData(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/delete_plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planName: originalPlanName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Unable to delete plan");
      const deletePayload = { deleted: true, planName: originalPlanName };
      setSavedData({ type: "delete", payload: deletePayload });
      notify("success", data.message || "Plan deleted.");
      if (onSave) onSave(deletePayload);
      setFormData(initialFormState);
      setSavedData(null);
      if (onClose) onClose();
    } catch (err) {
      notify("error", err.message || "Unable to delete plan", {
        frontendError: err.stack || err.toString(),
        backendError: err.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setFormData(initialFormState);
    setSavedData(null);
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
            <p className="text-sm text-white/70 uppercase tracking-wide">Plans</p>
            <h2 className="text-2xl font-semibold text-white">Add New Plan</h2>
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
            <FormField label="Plan Name" htmlFor="planName" className="md:col-span-2" required>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiUser className="text-white/70" />
                <input
                  id="planName"
                  name="planName"
                  value={formData.planName}
                  onChange={handleChange}
                  placeholder="e.g. Premium Plus"
                  className={inputClasses}
                  required
                  disabled={isEdit}
                />
              </div>
            </FormField>

            <FormField label="Duration" htmlFor="durationValue" required>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiCalendar className="text-white/70" />
                <input
                  id="durationValue"
                  name="durationValue"
                  type="number"
                  min="1"
                  value={formData.durationValue}
                  onChange={handleChange}
                  placeholder="e.g. 6"
                  className={`${inputClasses} max-w-[140px]`}
                  required
                />
                <select
                  name="durationCategory"
                  value={formData.durationCategory}
                  onChange={handleChange}
                  className="bg-transparent text-white outline-none border-l border-white/10 pl-3 min-w-[120px]"
                >
                  {[
                    { value: "day", label: "Days" },
                    { value: "week", label: "Weeks" },
                    { value: "month", label: "Months" },
                    { value: "year", label: "Years" },
                  ].map((option) => (
                    <option key={option.value} value={option.value} className="text-black">
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </FormField>

            <FormField label="Amount" htmlFor="amount" required>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiAlertCircle className="text-white/70" />
                <input
                  id="amount"
                  name="amount"
                  type="number"
                  min="0"
                  step="1"
                  value={formData.amount}
                  onChange={handleChange}
                  placeholder="e.g. 199"
                  className={inputClasses}
                  required
                />
              </div>
            </FormField>

            <FormField label="Description" htmlFor="description" className="md:col-span-2" required>
              <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiMessageCircle className="mt-1 text-white/70" />
                <textarea
                  id="description"
                  name="description"
                  rows={3}
                  value={formData.description}
                  onChange={handleChange}
                  placeholder="Plan highlights, perks, limits"
                  className={`${inputClasses} resize-none`}
                  required
                />
              </div>
            </FormField>

            <FormField label="Status" htmlFor="status" className="md:col-span-2">
              <div className="flex rounded-xl border border-white/10 bg-[#2d0f62] text-white text-sm overflow-hidden">
                {[
                  { key: "active", label: "Active", icon: FiHeart },
                  { key: "inactive", label: "Inactive", icon: FiAlertCircle },
                ].map(({ key, label, icon: Icon }) => {
                  const isActive = formData.status === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, status: key }))}
                      className={`flex-1 px-3 py-2 flex items-center justify-center gap-2 transition-colors ${isActive
                          ? "bg-[var(--primary)] text-white"
                          : "bg-transparent text-white/80 hover:bg-white/10"
                        }`}
                      aria-pressed={isActive}
                    >
                      <Icon size={14} />
                      {label}
                    </button>
                  );
                })}
              </div>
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
            {isEdit && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={submitting}
                className="w-full md:w-auto rounded-xl bg-red-600 text-white px-5 py-3 font-semibold hover:brightness-95 transition disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {submitting ? "Deleting..." : "Delete"}
              </button>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="w-full md:w-auto rounded-xl bg-[var(--primary)] text-[var(--custom-primary)] px-6 py-3 font-semibold hover:bg-violet-800 bg-violet-600 transition disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {submitting ? "Saving..." : isEdit ? "Save Changes" : "Add Plan"}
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
        {label}{required && <span className="text-red-400 ml-0.5">*</span>}
      </span>
      {children}
    </label>
  );
}

function parseDuration(initialData) {
  const valueFromString = (rawDuration) => {
    if (!rawDuration) return { durationValue: "", durationCategory: "month" };
    const match = String(rawDuration).trim().split(" ");
    const numeric = Number(match[0]);
    const category = match[1]?.toLowerCase();
    const allowed = ["day", "days", "week", "weeks", "month", "months", "year", "years"];
    if (!Number.isFinite(numeric)) return { durationValue: "", durationCategory: "month" };
    if (!allowed.includes(category)) return { durationValue: numeric.toString(), durationCategory: "month" };
    return {
      durationValue: numeric.toString(),
      durationCategory:
        category.startsWith("day") ? "day" : category.startsWith("week") ? "week" : category.startsWith("year") ? "year" : "month",
    };
  };

  if (initialData?.durationValue && initialData?.durationCategory) {
    return {
      durationValue: String(initialData.durationValue),
      durationCategory: initialData.durationCategory,
    };
  }

  if (initialData?.duration_category) {
    return {
      durationValue: String(initialData.duration ?? initialData.durationValue ?? ""),
      durationCategory: initialData.duration_category,
    };
  }

  return valueFromString(initialData?.duration);
}

function sanitizeAmount(value) {
  if (value === 0) return "0";
  if (!value) return "";
  const numericString = String(value).replace(/[^0-9.-]/g, "");
  return numericString;
}
