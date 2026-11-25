//src\components\AddRenewal.jsx

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useNotification } from "@/context/NotificationContext";
import {
  FiCalendar,
  FiDollarSign,
  FiCreditCard,
  FiInfo,
  FiUser,
  FiClock,
  FiRefreshCw,
} from "react-icons/fi";
import CustomDatePicker from "./CustomDatePicker";

const initialRenewalValues = {
  id: null,
  planId: "",
  planName: "",
  previousExpiryDate: "",
  renewalDate: "",
  durationValue: "",
  durationUnit: "",
  expDate: "",
  trainerId: "",
  billNo: "",
  totalAmount: "",
  discountFlat: "0.00",
  amountPaidNow: "",
  pendingAmount: "0",
  paymentMethod: "Cash",
  checksum: false,
};

const todayISO = () => new Date().toISOString().split("T")[0];

const getDefaultRenewalValues = () => ({
  ...initialRenewalValues,
  renewalDate: todayISO(),
});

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

const addDurationToDate = (startDate, value, unit) => {
  if (!startDate || !value) return "";
  const base = new Date(startDate);
  const amount = Number(value) || 0;
  if (Number.isNaN(amount)) return "";

  const safeUnit = normalizeDurationUnit(unit || "Months");
  const date = new Date(base.getTime());

  switch (safeUnit) {
    case "Days":
      date.setDate(date.getDate() + amount);
      break;
    case "Weeks":
      date.setDate(date.getDate() + amount * 7);
      break;
    case "Years":
      date.setFullYear(date.getFullYear() + amount);
      break;
    case "Months":
    default:
      date.setMonth(date.getMonth() + amount);
      break;
  }

  return date.toISOString().split("T")[0];
};

export default function AddRenewal({
  open,
  onClose,
  onSave,
  initialData = null,
  isEdit = false,
  membershipId,
}) {
  const [renewalValues, setRenewalValues] = useState(getDefaultRenewalValues());
  const [plans, setPlans] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [membershipPlans, setMembershipPlans] = useState([]);
  const [lookupError, setLookupError] = useState("");

  const [savedData, setSavedData] = useState(null);
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [billAutoFilling, setBillAutoFilling] = useState(false);
  const [billAutoFillError, setBillAutoFillError] = useState("");
  const renewalDateRef = useRef(null);
  const notify = useNotification();

  useEffect(() => {
    if (!open) return;

    const defaults = getDefaultRenewalValues();
    if (initialData) {
      const normalized = { ...initialData };
      if (normalized.previousEndDate && !normalized.previousExpiryDate) {
        normalized.previousExpiryDate = normalized.previousEndDate;
      }
      if (normalized.newStartDate && !normalized.renewalDate) {
        normalized.renewalDate = normalized.newStartDate;
      }
      if (normalized.newEndDate && !normalized.expDate) {
        normalized.expDate = normalized.newEndDate;
      }
      setRenewalValues({ ...defaults, ...normalized });
    } else {
      setRenewalValues(defaults);
    }

    const fetchLookups = async () => {
      setLookupError("");
      setLoadingLookup(true);
      try {
        const res = await fetch("/api/fetch_plan_trainer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ membershipId }),
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || "Unable to load plans and trainers.");
        }

        const data = await res.json();

        // All active plans from add_plan table — used to populate the plan dropdown
        const allPlans = Array.isArray(data.plans)
          ? data.plans.map((p) => ({
            planId: p.planId || p.objId,
            planName: p.planName,
            duration: p.duration,
            durationCategory: p.durationCategory,
            amount: p.amount,
            description: p.description,
            status: p.status,
          }))
          : [];

        // Member's previously enrolled plans — used to look up previous expiry dates
        const enrolledPlans = Array.isArray(data.membershipPlans)
          ? data.membershipPlans.map((mp) => ({
            ...mp,
            planId: mp.planId || mp.membershipPlanId || mp.objId,
            duration: mp.duration,
            durationCategory: mp.durationCategory,
            amount: mp.totalAmount,
          }))
          : [];

        // Show only plans the member has already taken, but with data from add_plan
        const enrolledPlanNames = new Set(enrolledPlans.map((mp) => mp.planName));
        const filteredPlans = allPlans.filter((p) => enrolledPlanNames.has(p.planName));

        setPlans(filteredPlans);
        setMembershipPlans(enrolledPlans);
        setTrainers(Array.isArray(data.trainers) ? data.trainers : []);
      } catch (error) {
        setLookupError(error.message || "Unable to load plans and trainers.");
      } finally {
        setLoadingLookup(false);
      }
    };

    fetchLookups();
  }, [open, initialData, membershipId]);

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
      setRenewalValues((prev) => ({ ...prev, billNo: data.billNo || prev.billNo }));
    } catch {
      setBillAutoFillError("Network error. Could not auto-fill Bill No.");
    } finally {
      setBillAutoFilling(false);
    }
  };

  const computedExpDate = useMemo(
    () =>
      addDurationToDate(
        renewalValues.renewalDate,
        renewalValues.durationValue,
        renewalValues.durationUnit
      ),
    [renewalValues.renewalDate, renewalValues.durationValue, renewalValues.durationUnit]
  );

  useEffect(() => {
    setRenewalValues((prev) => ({ ...prev, expDate: computedExpDate }));
  }, [computedExpDate]);

  if (!open) return null;

  const setWithExpiry = (updater) => {
    setRenewalValues((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      const expDate = addDurationToDate(next.renewalDate, next.durationValue, next.durationUnit);
      return { ...next, expDate };
    });
  };

  const handlePlanSelection = (planId) => {
    const selectedPlan = plans.find((plan) => String(plan.planId || plan.objId) === planId);
    const planName = selectedPlan?.planName || "";
    const previousPlan = planName ? membershipPlans.find((mp) => mp.planName === planName) : null;
    const previousExpiry = previousPlan?.expDate || "";
    const nextRenewal = previousExpiry ? addDurationToDate(previousExpiry, 1, "Days") : todayISO();

    setWithExpiry((prev) => {
      const durationValue = selectedPlan ? String(selectedPlan.duration ?? prev.durationValue) : prev.durationValue;
      const durationUnit = normalizeDurationUnit(selectedPlan ? selectedPlan.durationCategory : prev.durationUnit);
      const totalAmount = selectedPlan ? String(selectedPlan.amount ?? prev.totalAmount) : prev.totalAmount;
      const net = Math.max(parseNumber(totalAmount), 0);

      return {
        ...prev,
        planId,
        planName,
        previousExpiryDate: previousExpiry,
        renewalDate: nextRenewal,
        durationValue,
        durationUnit,
        totalAmount,
        discountFlat: "0.00",
        amountPaidNow: net ? String(net) : "",
        pendingAmount: "0",
        trainerId: previousPlan?.trainerId || prev.trainerId,
      };
    });
  };

  const handleFieldChange = (event) => {
    const { name, value, type, checked } = event.target;

    if (name === "planId") {
      handlePlanSelection(value);
      return;
    }
    if (name === "renewalDate" || name === "durationValue" || name === "durationUnit") {
      setWithExpiry((prev) => ({ ...prev, [name]: value }));
      return;
    }

    // checkbox support (checksum)
    if (type === "checkbox") {
      setWithExpiry((prev) => ({ ...prev, [name]: checked }));
      return;
    }

    if (name === "discountFlat") {
      setWithExpiry((prev) => {
        const total = parseNumber(prev.totalAmount);
        const discount = Math.max(parseNumber(value), 0);
        const net = Math.max(total - discount, 0);
        return {
          ...prev,
          discountFlat: value,
          amountPaidNow: net ? String(net) : "",
          pendingAmount: "0",
        };
      });
      return;
    }

    if (name === "amountPaidNow") {
      setWithExpiry((prev) => {
        const total = parseNumber(prev.totalAmount);
        const discount = Math.max(parseNumber(prev.discountFlat), 0);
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
        const discount = Math.max(parseNumber(prev.discountFlat), 0);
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

    setWithExpiry((prev) => ({ ...prev, [name]: value }));
  };

  const handleRenewalSubmit = async (event) => {
    event.preventDefault();
    setSavedData(null);

    if (!membershipId) {
      notify("error", "Missing membership id. Please reload the profile page.");
      return;
    }

    const payload = {
      membershipId,
      planId: renewalValues.planId,
      planName: renewalValues.planName,
      trainerId: renewalValues.trainerId,
      renewDate: renewalValues.renewalDate,
      expiryDate: renewalValues.expDate || computedExpDate,
      durationValue: renewalValues.durationValue,
      durationUnit: renewalValues.durationUnit,
      totalAmount: renewalValues.totalAmount,
      discountAmount: renewalValues.discountFlat,
      amountPaidNow: renewalValues.amountPaidNow,
      pendingAmount: renewalValues.pendingAmount,
      paymentMethod: renewalValues.paymentMethod,
      billNo: renewalValues.billNo,
      checksum: !!renewalValues.checksum,
    };

    setSubmitting(true);
    try {
      const res = await fetch("/api/renew_membership_plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Unable to save renewal.");
      }

      const data = await res.json();
      const renewalData = { ...payload, ...data };
      setSavedData(renewalData);
      notify("success", "Membership renewed successfully.");
      if (onSave) onSave(renewalData);
      setRenewalValues(getDefaultRenewalValues());
      if (onClose) onClose();
    } catch (error) {
      notify("error", error.message || "Unable to save renewal.", {
        frontendError: error.stack || error.toString(),
        backendError: error.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setRenewalValues(getDefaultRenewalValues());
    setSavedData(null);
  };

  const inputClasses =
    "w-full bg-transparent outline-none text-white placeholder:text-white/60 selection:bg-black selection:text-white [&>option]:bg-black [&>option]:text-white";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/70" aria-hidden />

      <div className="relative z-10 w-full max-w-3xl rounded-3xl bg-[var(--custom-primary)] shadow-2xl border border-white/10 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 pt-6 pb-2 gap-3">
          <div>
            <p className="text-sm text-white/70 uppercase tracking-wide flex items-center gap-2">
              <FiRefreshCw className="text-white/70" />
              Renew
            </p>
            <h2 className="text-2xl font-semibold text-white">Renew Existing Plan</h2>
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
              aria-label="Close add renewal form"
            >
              <span className="text-xl">×</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleRenewalSubmit} className="px-6 pb-6 space-y-5">
          <div className="rounded-2xl border border-amber-400/60 bg-amber-500/10 px-4 py-3 text-sm text-amber-100 flex items-start gap-3">
            <div className="mt-1 text-amber-300">
              <FiInfo />
            </div>
            <p>This will extend the selected plan from its expiry date. Previous plans and balances will not be modified.</p>
          </div>

          {lookupError && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {lookupError}
            </div>
          )}


          <p className="text-sm font-semibold text-white/80">Plan Details</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField label="Bill No" htmlFor="billNo" required>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiInfo className="text-white/70" />
                <input
                  id="billNo"
                  name="billNo"
                  type="text"
                  maxLength={15}
                  value={renewalValues.billNo}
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
                {renewalValues.billNo && (
                  <button
                    type="button"
                    onClick={() => setRenewalValues((prev) => ({ ...prev, billNo: "" }))}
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

            <FormField label="Plan Name" htmlFor="planId" required>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-transparent px-4 py-3">
                <FiRefreshCw className="text-white/70" />
                <select
                  id="planId"
                  name="planId"
                  value={renewalValues.planId}
                  onChange={handleFieldChange}
                  className={`${inputClasses} bg-transparent text-white`}
                  disabled={loadingLookup}
                  required
                >
                  <option value="">{loadingLookup ? "Loading plans..." : "Select a plan"}</option>
                  {plans.length === 0 && !loadingLookup && (
                    <option value="" disabled>
                      No active plans found
                    </option>
                  )}
                  {plans.map((plan) => {
                    const prev = membershipPlans.find((mp) => mp.planName === plan.planName);
                    const prevExp = prev?.expDate ? ` • Prev expiry: ${prev.expDate}` : "";
                    return (
                      <option key={plan.planId || plan.objId} value={plan.planId || plan.objId}>
                        {plan.planName} • {plan.duration} {plan.durationCategory} • ₹{plan.amount}
                        {prevExp}
                      </option>
                    );
                  })}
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
                    checked={!!renewalValues.checksum}
                    onChange={handleFieldChange}
                    className="w-4 h-4"
                  />
                  <span className="text-sm">Add This Membership Plan to PT Plan</span>
                </label>
              </div>
            </FormField>

            <FormField label="Trainer (Optional)" htmlFor="trainerId">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                <FiUser className="text-white/70" />
                <select
                  id="trainerId"
                  name="trainerId"
                  value={renewalValues.trainerId}
                  onChange={handleFieldChange}
                  className={`${inputClasses} bg-transparent`}
                  disabled={loadingLookup}
                >
                  <option value="">Personal Trainer</option>
                  {trainers.map((trainer) => (
                    <option key={trainer.trainerId || trainer.objId} value={trainer.trainerId || trainer.objId}>
                      {trainer.trainerName} ({trainer.trainerId || trainer.objId})
                    </option>
                  ))}
                </select>
              </div>
            </FormField>

          </div>

          <p className="text-sm font-semibold text-white/80">Dates</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField label="Previous Expiry Date" htmlFor="previousExpiryDate">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                <FiCalendar className="text-white/70" />
                <CustomDatePicker
                  id="previousExpiryDate"
                  name="previousExpiryDate"
                  value={renewalValues.previousExpiryDate}
                  onChange={handleFieldChange}
                  className={`${inputClasses} cursor-not-allowed text-white/70`}
                  readOnly
                />
              </div>
            </FormField>

            <FormField label="Renewal Date" htmlFor="renewalDate" required>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                <FiCalendar className="text-white/70" />
                <CustomDatePicker
                  id="renewalDate"
                  name="renewalDate"
                  value={renewalValues.renewalDate}
                  onChange={handleFieldChange}
                  className={`${inputClasses} text-white/80`}
                  required
                />
              </div>
              <p className="text-xs text-white/50 mt-1">Starts the day after previous plan expires.</p>
            </FormField>

            <FormField label="Duration" htmlFor="durationValue" required>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                <FiClock className="text-white/70" />
                <input
                  id="durationValue"
                  name="durationValue"
                  type="number"
                  min="1"
                  value={renewalValues.durationValue}
                  onChange={handleFieldChange}
                  className={`${inputClasses} max-w-[80px]`}
                  required
                />
                <div className="flex items-center gap-2">
                  <select
                    id="durationUnit"
                    name="durationUnit"
                    value={renewalValues.durationUnit}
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

            <FormField label="Expiry Date" htmlFor="expDate">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                <FiCalendar className="text-white/70" />
                <CustomDatePicker
                  id="expDate"
                  name="expDate"
                  value={renewalValues.expDate || computedExpDate}
                  onChange={handleFieldChange}
                  className={`${inputClasses} cursor-not-allowed text-white/80`}
                  readOnly
                />
              </div>
            </FormField>
          </div>

          <p className="text-sm font-semibold text-white/80">Payment</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField label="Total Plan Amount ₹" htmlFor="totalAmount" required>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                <FiDollarSign className="text-white/70" />
                <input
                  id="totalAmount"
                  name="totalAmount"
                  type="number"
                  min="0"
                  value={renewalValues.totalAmount}
                  onChange={handleFieldChange}
                  placeholder="₹ 0.00"
                  className={`${inputClasses} cursor-not-allowed text-white/70`}
                  readOnly
                />
              </div>
            </FormField>

            <FormField label="Discount (Flat ₹)" htmlFor="discountFlat" required>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                <FiDollarSign className="text-white/70" />
                <input
                  id="discountFlat"
                  name="discountFlat"
                  type="number"
                  min="0"
                  value={renewalValues.discountFlat}
                  onChange={handleFieldChange}
                  placeholder="0.00"
                  className={inputClasses}
                />
              </div>
            </FormField>

            <FormField label="Amount Paid Now" htmlFor="amountPaidNow" required>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                <FiDollarSign className="text-white/70" />
                <input
                  id="amountPaidNow"
                  name="amountPaidNow"
                  type="number"
                  min="0"
                  value={renewalValues.amountPaidNow}
                  onChange={handleFieldChange}
                  placeholder="₹ 0.00"
                  className={inputClasses}
                />
              </div>
            </FormField>

            <FormField label="Pending Balance Amount" htmlFor="pendingAmount" required>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                <FiDollarSign className="text-white/70" />
                <input
                  id="pendingAmount"
                  name="pendingAmount"
                  type="number"
                  min="0"
                  value={renewalValues.pendingAmount}
                  onChange={handleFieldChange}
                  placeholder="₹ 0.00"
                  className={inputClasses}
                />
              </div>
            </FormField>

            <FormField label="Payment Method" htmlFor="paymentMethod" required>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                <FiCreditCard className="text-white/70" />
                <select
                  id="paymentMethod"
                  name="paymentMethod"
                  value={renewalValues.paymentMethod}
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

          <div className="flex flex-col md:flex-row md:justify-end gap-3 pt-2">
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
              {submitting ? "Saving..." : isEdit ? "Save Changes" : "Confirm Renewal"}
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
