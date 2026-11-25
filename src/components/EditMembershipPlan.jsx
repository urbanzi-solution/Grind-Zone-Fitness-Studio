"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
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

const initialPlanValues = {
  id: null,
  planId: "",
  planName: "",
  trainerId: "",
  billNo: "Bill-2026-",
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

const toISODate = (value) => {
  if (!value) return "";
  if (value instanceof Date) return value.toISOString().split("T")[0];
  const s = String(value).trim();
  // already ISO-like
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  // dd-mm-yyyy -> convert
  if (/^\d{2}-\d{2}-\d{4}$/.test(s)) {
    const [d, m, y] = s.split("-");
    return `${y}-${m}-${d}`;
  }
  // fallback: try Date parse
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return d.toISOString().split("T")[0];
  return "";
};

const toDDMMYYYY = (iso) => {
  if (!iso) return "";
  const s = String(iso).slice(0, 10);
  const parts = s.split("-");
  if (parts.length === 3) return `${parts[2]}-${parts[1]}-${parts[0]}`;
  return s;
};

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

export default function EditMembershipPlan({
  open,
  onClose,
  onSave,
  initialData = null,
  isEdit = false,
  membershipId,
}) {
  const [mounted, setMounted] = useState(false);
  const [planValues, setPlanValues] = useState(getDefaultPlanValues());
  const [plans, setPlans] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [lookupError, setLookupError] = useState("");
  const [loadingLookup, setLoadingLookup] = useState(false);
  const notify = useNotification();
  const [savedData, setSavedData] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;

    const defaultValues = getDefaultPlanValues();
    if (initialData) {
      const renewISO = toISODate(initialData.date || initialData.renewDate || initialData.startDate || defaultValues.renewDate);
      const expiryISO = toISODate(initialData.exp_date || initialData.expiryDate || "");

      const mapped = {
        ...defaultValues,
        id: initialData.membership_plan_id || initialData.id || defaultValues.id,
        planId: initialData.plan_id || initialData.planId || defaultValues.planId,
        planName: initialData.plan_name || initialData.planName || defaultValues.planName,
        trainerId: initialData.trainer_id || initialData.trainerId || defaultValues.trainerId,
        billNo: initialData.bill_no || initialData.billNo || defaultValues.billNo,

        durationValue: String(initialData.duration ?? initialData.durationValue ?? defaultValues.durationValue),
        durationUnit: normalizeDurationUnit(initialData.duration_category || initialData.durationUnit || defaultValues.durationUnit),

        // use ISO strings for the date inputs
        renewDate: renewISO,
        expiryDate: expiryISO || calculateExpiryDate(renewISO, initialData.duration ?? defaultValues.durationValue, initialData.duration_category || defaultValues.durationUnit),

        // amounts
        totalAmount: String(initialData.total_amount ?? initialData.totalAmount ?? ""),
        discountAmount: String(initialData.discount ?? initialData.discountAmount ?? "0"),
        amountPaidNow: String(initialData.amount_paid ?? initialData.amountPaidNow ?? ""),
        pendingAmount: String(
          initialData.transaction_balance ?? initialData.balance ?? initialData.pendingBalance ?? initialData.pendingAmount ?? defaultValues.pendingAmount
        ),
        // ids and transaction
        membershipId: initialData.membership_id || initialData.membershipId || defaultValues.membershipId,
        transactionId: initialData.transaction_id || initialData.transactionId || null,
        paymentMethod: initialData.payment_method || initialData.paymentMethod || defaultValues.paymentMethod,
        checksum: !!initialData.checksum,
        // human-friendly display
        renewDateDisplay: toDDMMYYYY(renewISO),
        expiryDateDisplay: toDDMMYYYY(expiryISO || (mapped && mapped.expiryDate)),
      };

      setPlanValues(mapped);
    } else {
      setPlanValues(defaultValues);
    }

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

  // After lookups load, try to auto-select the matching plan in the plans select
  useEffect(() => {
    if (!open || !initialData) return;
    if (!plans || !plans.length) return;
    setPlanValues((prev) => {
      if (prev.planId) return prev;
      const name = initialData.plan_name || initialData.planName;
      if (!name) return prev;
      const match = plans.find((p) => {
        const pn = p.planName || p.plan_name || p.name || "";
        return String(pn).trim() === String(name).trim();
      });
      if (match) {
        return { ...prev, planId: match.planId || match.objId || prev.planId };
      }
      return prev;
    });
  }, [plans, open, initialData]);

  if (!open || !mounted) return null;

  const setWithExpiry = (updater) => {
    setPlanValues((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      const expiryDate = calculateExpiryDate(next.renewDate, next.durationValue, next.durationUnit);
      return {
        ...next,
        expiryDate,
        renewDateDisplay: toDDMMYYYY(next.renewDate),
        expiryDateDisplay: toDDMMYYYY(expiryDate),
      };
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

    // build payload matching DB column names expected by the API
    const payload = {
      membership_plan_id: planValues.id || null,
      date: planValues.renewDate || null,
      membership_id: planValues.membershipId || membershipId || null,
      transaction_id: planValues.transactionId || null,
      bill_no: planValues.billNo,
      plan_name: planValues.planName,
      trainer_id: planValues.trainerId || null,
      duration: planValues.durationValue,
      duration_category: planValues.durationUnit,
      exp_date: planValues.expiryDate || null,
      total_amount: planValues.totalAmount || 0,
      discount: planValues.discountAmount || 0,
      amount_paid: planValues.amountPaidNow || 0,
      payment_method: planValues.paymentMethod || null,
      balance: planValues.pendingAmount || 0,
      // extras for auditing
      checksum: !!planValues.checksum,
    };

    setSubmitting(true);
    try {
      const res = await fetch("/api/edit_membership_plan", {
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
      const updatedPlan = (data && data.plan) ? data.plan : { ...payload, ...data };
      setSavedData(updatedPlan);
      notify("success", "Plan changes saved successfully.");
      if (onSave && updatedPlan) {
        onSave(updatedPlan);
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
  };

  const inputClasses =
    "w-full bg-transparent outline-none text-white placeholder:text-white/60 [&>option]:bg-black [&>option]:text-white";

  return createPortal(
    <div className="fixed inset-0 z-[100000] flex items-center justify-center px-4">
      <div
        className="absolute inset-0 bg-black/70"
        aria-hidden
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-3xl rounded-3xl bg-[var(--custom-primary)] shadow-2xl border border-white/10 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 pt-6 pb-2 gap-3">
          <div>
            <p className="text-sm text-white/70 uppercase tracking-wide">Plans</p>
            <h2 className="text-2xl font-semibold text-white">Change Plan Datas</h2>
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
          {lookupError && (
            <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {lookupError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField label="Bill No (Cannot edit) " htmlFor="billNo" required>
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
                  readOnly 
                />
              </div>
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
                <input
                  id="renewDate"
                  name="renewDate"
                  type="date"
                  value={planValues.renewDate}
                  onChange={handleFieldChange}
                  className={`${inputClasses}`}
                  required
                />
              </div>
              {planValues.renewDateDisplay && (
                <div className="mt-1 text-xs text-white/60">{planValues.renewDateDisplay}</div>
              )}
            </FormField>

            <FormField label="Expiry Date" htmlFor="expiryDate">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                <FiCalendar className="text-white/70" />
                <input
                  id="expiryDate"
                  name="expiryDate"
                  type="date"
                  value={planValues.expiryDate}
                  readOnly
                  className={`${inputClasses} cursor-not-allowed`}
                />
              </div>
              {planValues.expiryDateDisplay && (
                <div className="mt-1 text-xs text-white/60">{planValues.expiryDateDisplay}</div>
              )}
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
                    // type="number"
                    min="0"
                    step="0.01"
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
                    // type="number"
                    min="0"
                    step="0.01"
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
                    // type="number"
                    min="0"
                    step="0.01"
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
                    // type="number"
                    min="0"
                    step="0.01"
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

          



          <div className="rounded-2xl border border-[#d32a2a]/40 bg-[#271d38] px-4 py-3 text-sm text-[#d32a2a] flex items-start gap-3 mt-5 mb-5">
            <div className="mt-1 text-[#d32a2a]">
              <FiInfo />
            </div>
            <p>Change in the data after "Add balance" to the corresponding added membership plans and additional transaction will affect the amount correction. In such cases it will be your own responsibility</p>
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
    </div>,
    document.body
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
