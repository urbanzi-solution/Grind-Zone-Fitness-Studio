"use client";

import { useEffect, useState } from "react";
import { useNotification } from "@/context/NotificationContext";
import {
  FiCalendar,
  FiUser,
  FiDollarSign,
  FiPercent,
  FiCreditCard,
  FiLayers,
  FiInfo,
  FiClock,
} from "react-icons/fi";
import CustomDatePicker from "./CustomDatePicker";

const initialPlanValues = {
  id: null,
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
  checksum: false,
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
    case "Days":
      expiry.setDate(expiry.getDate() + durationNumber);
      break;
    case "Weeks":
      expiry.setDate(expiry.getDate() + durationNumber * 7);
      break;
    case "Years":
      expiry.setFullYear(expiry.getFullYear() + durationNumber);
      break;
    case "Months":
    default:
      expiry.setMonth(expiry.getMonth() + durationNumber);
      break;
  }

  return expiry.toISOString().split("T")[0];
};

const getDefaultPlanValues = () => {
  const renewDate = todayISO();
  return {
    ...initialPlanValues,
    renewDate,
    expiryDate: calculateExpiryDate(renewDate, initialPlanValues.durationValue, initialPlanValues.durationUnit),
  };
};

const parseNumber = (value) => {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
};

const normalizeDurationUnit = (value) => {
  const normalized = String(value || "Months").trim().toLowerCase();
  if (normalized.startsWith("day")) return "Days";
  if (normalized.startsWith("week")) return "Weeks";
  if (normalized.startsWith("year")) return "Years";
  return "Months";
};

export default function AddMembersPlan({
  open,
  onClose,
  onSave,
  initialData = null,
  isEdit = false,
  membershipId,
}) {
  const [planValues, setPlanValues] = useState(getDefaultPlanValues());
  const [plans, setPlans] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [lookupError, setLookupError] = useState("");
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [savedData, setSavedData] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [billAutoFilling, setBillAutoFilling] = useState(false);
  const [billAutoFillError, setBillAutoFillError] = useState("");
  const notify = useNotification();

  useEffect(() => {
    if (!open) return;

    const defaultValues = getDefaultPlanValues();
    if (initialData) {
      const merged = {
        ...defaultValues,
        ...initialData,
        renewDate: initialData.renewDate || initialData.startDate || defaultValues.renewDate,
      };
      merged.expiryDate = calculateExpiryDate(
        merged.renewDate,
        merged.durationValue || defaultValues.durationValue,
        merged.durationUnit || defaultValues.durationUnit,
      );
      setPlanValues(merged);
    } else {
      setPlanValues(defaultValues);
    }
    setBillAutoFillError("");

    const fetchLookups = async () => {
      setLookupError("");
      setLoadingLookup(true);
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
  }, [open, initialData]);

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

  if (!open) return null;

  const setWithExpiry = (updater) => {
    setPlanValues((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      const expiryDate = calculateExpiryDate(next.renewDate, next.durationValue, next.durationUnit);
      return { ...next, expiryDate };
    });
  };

  const handlePlanSelection = (planId) => {
    const selected = plans.find((plan) => String(plan.planId || plan.objId) === planId);
    setWithExpiry((prev) => {
      const totalAmount = selected ? String(selected.amount ?? "") : prev.totalAmount;
      const durationValue = selected ? String(selected.duration ?? prev.durationValue) : prev.durationValue;
      const durationUnit = normalizeDurationUnit(selected ? selected.durationCategory : prev.durationUnit);
      const netAmount = Math.max(parseNumber(totalAmount), 0);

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

  const handleFieldChange = (event) => {
    const { name, value, type, checked } = event.target;

    if (name === "planId") {
      handlePlanSelection(value);
      return;
    }

    if (name === "renewDate" || name === "durationValue" || name === "durationUnit") {
      setWithExpiry((prev) => ({ ...prev, [name]: value }));
      return;
    }

    if (name === "discountAmount") {
      setWithExpiry((prev) => {
        const total = parseNumber(prev.totalAmount);
        const discount = Math.max(parseNumber(value), 0);
        const net = Math.max(total - discount, 0);
        return {
          ...prev,
          discountAmount: value,
          amountPaidNow: net ? String(net) : "",
          pendingAmount: "0",
        };
      });
      return;
    }

    if (name === "amountPaidNow") {
      setWithExpiry((prev) => {
        const total = parseNumber(prev.totalAmount);
        const discount = Math.max(parseNumber(prev.discountAmount), 0);
        const net = Math.max(total - discount, 0);
        const paid = Math.min(parseNumber(value), net);
        const pending = Math.max(net - paid, 0);
        return {
          ...prev,
          amountPaidNow: paid ? String(paid) : "",
          pendingAmount: pending ? String(pending) : "0",
        };
      });
      return;
    }

    if (name === "totalAmount") {
      setWithExpiry((prev) => {
        const total = parseNumber(value);
        const discount = Math.max(parseNumber(prev.discountAmount), 0);
        const net = Math.max(total - discount, 0);
        const paid = Math.min(parseNumber(prev.amountPaidNow || net), net);
        const pending = Math.max(net - paid, 0);
        return {
          ...prev,
          totalAmount: value,
          amountPaidNow: net ? String(paid || net) : "",
          pendingAmount: pending ? String(pending) : "0",
        };
      });
      return;
    }

    // support checkbox for checksum and normal inputs like billNo
    if (type === "checkbox") {
      setWithExpiry((prev) => ({ ...prev, [name]: checked }));
      return;
    }

    setWithExpiry((prev) => ({ ...prev, [name]: value }));
  };

  const handlePlanSubmit = async (event) => {
    event.preventDefault();
    setSavedData(null);

    if (!membershipId) {
      notify("error", "Missing membership id. Please reload the profile page.");
      return;
    }

    const payload = {
      membershipId,
      planId: planValues.planId,
      planName: planValues.planName,
      trainerId: planValues.trainerId,
      renewDate: planValues.renewDate,
      expiryDate: planValues.expiryDate,
      durationValue: planValues.durationValue,
      durationUnit: planValues.durationUnit,
      totalAmount: planValues.totalAmount,
      discountAmount: planValues.discountAmount,
      amountPaidNow: planValues.amountPaidNow,
      pendingAmount: planValues.pendingAmount,
      paymentMethod: planValues.paymentMethod,
      billNo: planValues.billNo,
      checksum: !!planValues.checksum,
    };

    setSubmitting(true);
    try {
      const res = await fetch("/api/add_membership_plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Unable to save membership plan.");
      }

      const data = await res.json();
      const saved = { ...payload, ...data };
      setSavedData(saved);
      notify("success", "Membership plan added successfully.");
      if (onSave && saved) {
        onSave(saved);
      }
      setPlanValues(getDefaultPlanValues());
      if (onClose) onClose();
    } catch (error) {
      notify("error", error.message || "Unable to save membership plan.", {
        frontendError: error.stack || error.toString(),
        backendError: error.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setPlanValues(getDefaultPlanValues());
    setSavedData(null);
    setBillAutoFillError("");
  };

  const inputClasses =
    "w-full bg-transparent outline-none text-white placeholder:text-white/60 [&>option]:bg-black [&>option]:text-white";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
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

        <form onSubmit={handlePlanSubmit} className="px-6 pb-6">
          <div className="rounded-2xl border border-[#4da3ff]/40 bg-[#0f1b2e] px-4 py-3 text-sm text-[#9fc8ff] flex items-start gap-3 mb-5">
            <div className="mt-1 text-[#4da3ff]">
              <FiInfo />
            </div>
            <p>This will create a new plan that can run alongside existing plans. It creates a separate billing cycle and does not extend any currently active plan.</p>
          </div>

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
                  onChange={handleFieldChange}
                  placeholder="Enter bill number"
                  className={inputClasses}
                  required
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

            <FormField label="Select plan" htmlFor="planId" required>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiLayers className="text-white/70" />
                <select
                  id="planId"
                  name="planId"
                  value={planValues.planId}
                  onChange={handleFieldChange}
                  className={`${inputClasses} bg-transparent`}
                  required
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

            <FormField label="" htmlFor="checksum" className="md:col-span-2">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                <label className="flex items-center gap-3 text-white w-full">
                  <input
                    id="checksum"
                    name="checksum"
                    type="checkbox"
                    checked={!!planValues.checksum}
                    onChange={handleFieldChange}
                    className="w-4 h-4"
                  />
                  <span className="text-sm">Add This Membership Plan to PT Plan</span>
                </label>
              </div>
            </FormField>

            <FormField label="Trainer (optional)" htmlFor="trainerId">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiUser className="text-white/70" />
                <select
                  id="trainerId"
                  name="trainerId"
                  value={planValues.trainerId}
                  onChange={handleFieldChange}
                  className={`${inputClasses} bg-transparent`}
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

            <FormField label="Duration" htmlFor="durationValue" required>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiClock className="text-white/70" />
                <input
                  id="durationValue"
                  name="durationValue"
                  type="number"
                  min="1"
                  value={planValues.durationValue}
                  onChange={handleFieldChange}
                  className={`${inputClasses} max-w-[80px]`}
                  required
                />
                <div className="flex items-center gap-2">
                  <select
                    id="durationUnit"
                    name="durationUnit"
                    value={planValues.durationUnit}
                    onChange={handleFieldChange}
                    className={`${inputClasses} w-28 bg-transparent`}
                  >
                    <option value="Days">Days</option>
                    <option value="Weeks">Weeks</option>
                    <option value="Months">Months</option>
                    <option value="Years">Years</option>
                  </select>
                </div>
              </div>
            </FormField>

            <FormField label="Renew Date" htmlFor="renewDate" required>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiCalendar className="text-white/70" />
                <CustomDatePicker
                  id="renewDate"
                  name="renewDate"
                  value={planValues.renewDate}
                  onChange={handleFieldChange}
                  className={`${inputClasses}`}
                  required
                />
              </div>
            </FormField>

            <FormField label="Expiry Date" htmlFor="expiryDate">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                <FiCalendar className="text-white/70" />
                <CustomDatePicker
                  id="expiryDate"
                  name="expiryDate"
                  value={planValues.expiryDate}
                  readOnly
                  className={`${inputClasses} cursor-not-allowed`}
                />
              </div>
            </FormField>
          </div>

          <div className="mt-6">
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
                    onChange={handleFieldChange}
                    placeholder="₹ 0.00"
                    className={inputClasses}
                    required
                  />
                </div>
              </FormField>

              <FormField label="Discount" htmlFor="discountAmount" required>
                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                  <FiPercent className="text-white/70" />
                  <input
                    id="discountAmount"
                    name="discountAmount"
                    type="number"
                    min="0"
                    value={planValues.discountAmount}
                    onChange={handleFieldChange}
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
                    onChange={handleFieldChange}
                    placeholder="₹ 0.00"
                    className={inputClasses}
                  />
                </div>
              </FormField>

              <FormField label="Pending Balance Amount" htmlFor="pendingAmount" required>
                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                  <FiDollarSign className="text-white/70" />
                  <input
                    id="pendingAmount"
                    name="pendingAmount"
                    type="number"
                    min="0"
                    value={planValues.pendingAmount}
                    onChange={handleFieldChange}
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
                    onChange={handleFieldChange}
                    className={`${inputClasses} bg-transparent`}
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





          <div className="mt-6 flex flex-col md:flex-row md:justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="w-full md:w-auto rounded-xl border border-white/20 px-5 py-3 text-white hover:bg-white/10 transition-colors"
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="w-full md:w-auto rounded-xl bg-[var(--primary)] text-[var(--custom-primary)] px-6 py-3 font-semibold hover:brightness-95 transition disabled:opacity-70"
              disabled={submitting}
            >
              {submitting ? "Saving..." : isEdit ? "Save Changes" : "Confirm & Add Plan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function FormField({ label, htmlFor, children, className = "", required = false }) {
  return (
    <label className={`flex flex-col gap-2 text-white ${className}`} htmlFor={htmlFor}>
      <span className="text-sm font-medium text-white/90">
        {label}{required && <span className="text-red-400 ml-0.5">*</span>}
      </span>
      {children}
    </label>
  );
}
