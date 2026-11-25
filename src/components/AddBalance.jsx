"use client";

import { useEffect, useMemo, useState } from "react";
import { FiCalendar, FiDollarSign, FiCreditCard, FiInfo, FiFileText } from "react-icons/fi";
import WriteOff from "./WriteOff";
import CustomDatePicker from "./CustomDatePicker";
import { useNotification } from "@/context/NotificationContext";

const initialPaymentValues = {
  membershipPlanId: "",
  planName: "",
  pendingBalance: "0",
  billNo: "",
  amountPaying: "",
  paymentMethod: "Cash",
  paymentDate: "",
};

const todayISO = () => new Date().toISOString().split("T")[0];

const getDefaultPaymentValues = () => ({
  ...initialPaymentValues,
  paymentDate: todayISO(),
});

const parseNumber = (value) => {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
};

export default function AddBalance({
  open,
  onClose,
  onSave,
  initialData = null,
  isEdit = false,
  membershipId,
  onWriteOff,
}) {
  const [paymentValues, setPaymentValues] = useState(getDefaultPaymentValues());
  const [plans, setPlans] = useState([]);
  const [totalPending, setTotalPending] = useState(0);
  const [lookupError, setLookupError] = useState("");
  const [loadingLookup, setLoadingLookup] = useState(false);
  const [savedData, setSavedData] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [showWriteOff, setShowWriteOff] = useState(false);
  const notify = useNotification();

  useEffect(() => {
    if (!open) return;

    const defaults = getDefaultPaymentValues();
    setPaymentValues(initialData ? { ...defaults, ...initialData } : defaults);

    const fetchBalances = async () => {
      if (!membershipId) {
        setLookupError("Missing membership id");
        setPlans([]);
        setTotalPending(0);
        return;
      }

      setLookupError("");
      setLoadingLookup(true);
      try {
        const res = await fetch("/api/fetch_balance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ membershipId }),
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || "Unable to load balances.");
        }

        const data = await res.json();
        console.log("fetch balance data :", data)
        setPlans(Array.isArray(data.plans) ? data.plans : []);
        setTotalPending(Number(data.totalBalance || 0));
      } catch (error) {
        setLookupError(error.message || "Unable to load balances.");
        setPlans([]);
        setTotalPending(0);
      } finally {
        setLoadingLookup(false);
      }
    };

    fetchBalances();
  }, [open, initialData, membershipId]);

  const selectedPending = useMemo(() => parseNumber(paymentValues.pendingBalance), [paymentValues.pendingBalance]);
  const payingAmount = useMemo(() => parseNumber(paymentValues.amountPaying), [paymentValues.amountPaying]);
  const pendingAfterPayment = Math.max(selectedPending - payingAmount, 0);

  if (!open) return null;

  const handlePlanSelect = (event) => {
    const membershipPlanId = event.target.value;
    const selected = plans.find((p) => p.membershipPlanId === membershipPlanId);
    const pendingBalance = selected ? Number(selected.balance || 0) : 0;

    setPaymentValues((prev) => ({
      ...prev,
      membershipPlanId,
      planName: selected?.planName || "",
      pendingBalance: String(pendingBalance),
      billNo: selected?.billNo || "",
      amountPaying: pendingBalance ? String(pendingBalance) : "",
    }));
  };

  const handleFieldChange = (event) => {
    const { name, value } = event.target;

    if (name === "amountPaying") {
      const capped = Math.min(Math.max(parseNumber(value), 0), selectedPending || 0);
      setPaymentValues((prev) => ({ ...prev, amountPaying: capped ? String(capped) : value }));
      return;
    }

    setPaymentValues((prev) => ({ ...prev, [name]: value }));
  };

  const handlePaymentSubmit = async (event) => {
    event.preventDefault();
    setSavedData(null);

    if (!membershipId) {
      notify("error", "Missing membership id. Please reload the profile page.");
      return;
    }

    const amountPaid = parseNumber(paymentValues.amountPaying);
    if (amountPaid <= 0) {
      notify("error", "Amount must be greater than zero.");
      return;
    }

    if (!paymentValues.membershipPlanId) {
      notify("error", "Select a plan to pay.");
      return;
    }

    const payload = {
      membershipId,
      membershipPlanId: paymentValues.membershipPlanId,
      planName: paymentValues.planName,
      billNo: paymentValues.billNo,
      amountPaid,
      paymentMethod: paymentValues.paymentMethod,
      paymentDate: paymentValues.paymentDate,
    };

    setSubmitting(true);
    try {
      const res = await fetch("/api/add_balance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Unable to save payment.");
      }

      const data = await res.json();
      const paymentData = { ...payload, ...data };
      setSavedData(paymentData);
      notify("success", "Payment added successfully.");
      if (onSave) onSave(paymentData);
      setPaymentValues(getDefaultPaymentValues());
      setShowWriteOff(false);
      if (onClose) onClose();
    } catch (error) {
      notify("error", error.message || "Unable to save payment.", {
        frontendError: error.stack || error.toString(),
        backendError: error.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setPaymentValues(getDefaultPaymentValues());
    setSavedData(null);
  };

  const handleWriteOff = () => {
    setSavedData(null);
    if (!membershipId) {
      notify("error", "Missing membership id. Please reload the profile page.");
      return;
    }
    if (!paymentValues.membershipPlanId) {
      notify("error", "Select a plan to write off.");
      return;
    }

    setShowWriteOff(true);
  };

  const handleConfirmWriteOff = async () => {
    setSavedData(null);
    setSubmitting(true);
    try {
      const payload = {
        membershipId,
        membershipPlanId: paymentValues.membershipPlanId,
        planName: paymentValues.planName,
        billNo: paymentValues.billNo,
        paymentMethod: paymentValues.paymentMethod,
        paymentDate: paymentValues.paymentDate,
      };

      let writeOffData = null;

      // If a custom handler is provided by parent, call it first
      if (typeof onWriteOff === "function") {
        await onWriteOff(payload);
      } else {
        const res = await fetch("/api/write_off", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || "Unable to write off.");
        }

        const data = await res.json();
        writeOffData = { ...payload, ...data };
        setSavedData(writeOffData);
      }

      notify("success", "Write off completed successfully.");
      if (onSave && writeOffData) onSave(writeOffData);
      setPaymentValues(getDefaultPaymentValues());
      setShowWriteOff(false);
      if (onClose) onClose();
    } catch (error) {
      notify("error", error?.message || "Unable to write off.", {
        frontendError: error.stack || error.toString(),
        backendError: error.message,
      });
      setPaymentValues(getDefaultPaymentValues());
      setShowWriteOff(false);
      if (onClose) onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const inputClasses =
    "w-full bg-transparent outline-none text-white placeholder:text-white/60 [&>option]:bg-black [&>option]:text-white";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/70" aria-hidden />

      <div className="relative z-10 w-full max-w-3xl rounded-3xl bg-[var(--custom-primary)] shadow-2xl border border-white/10 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 pt-6 pb-2 gap-3">
          <div>
            <p className="text-sm text-white/70 uppercase tracking-wide">Payments</p>
            <h2 className="text-2xl font-semibold text-white">Add Balance Payment</h2>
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
              aria-label="Close add balance form"
            >
              <span className="text-xl">×</span>
            </button>
          </div>
        </div>

        <form onSubmit={handlePaymentSubmit} className="px-6 pb-6 space-y-5">
          <div className="rounded-2xl border border-amber-400/60 bg-amber-500/10 px-4 py-3 text-sm text-amber-100 flex items-start gap-3">
            <div className="mt-1 text-amber-300">
              <FiInfo />
            </div>
            <p>This payment updates the outstanding balance for the selected plan. Membership validity will not change.</p>
          </div>

          {lookupError && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {lookupError}
            </div>
          )}

          <div className="mb-2 rounded-2xl border border-white/10 bg-[#1b0f1f] p-4 text-white">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs text-white/60">Total Pending Balance</p>
                <p className="text-2xl font-semibold text-rose-100">₹ {totalPending}</p>
              </div>
              {paymentValues.membershipPlanId ? (
                <span className="rounded-xl border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/80">
                  {paymentValues.planName || paymentValues.membershipPlanId}
                </span>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField label="Select Plan" htmlFor="membershipPlanId" className="md:col-span-2" required>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiFileText className="text-white/70" />
                <select
                  id="membershipPlanId"
                  name="membershipPlanId"
                  value={paymentValues.membershipPlanId}
                  onChange={handlePlanSelect}
                  className={`${inputClasses} bg-transparent`}
                  disabled={loadingLookup || !plans.length}
                  required
                >
                  <option value="">{loadingLookup ? "Loading plans..." : "Select plan"}</option>
                  {plans.map((plan) => (
                    <option key={plan.membershipPlanId} value={plan.membershipPlanId}>
                      {plan.planName} - {plan.billNo || ""} - ₹{plan.balance}
                    </option>
                  ))}
                </select>
              </div>
            </FormField>

            <FormField label="Amount Paying Now" htmlFor="amountPaying" className="md:col-span-2" required>
              <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <div className="flex items-center gap-3">
                  <FiDollarSign className="text-white/70" />
                  <input
                    id="amountPaying"
                    name="amountPaying"
                    // type="number"
                    min="0"
                    value={paymentValues.amountPaying}
                    onChange={handleFieldChange}
                    placeholder="₹ 0.00"
                    className={inputClasses}
                    required
                    disabled={!paymentValues.membershipPlanId}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-white/70">
                  <span>Pending: ₹ {selectedPending}</span>
                  <span>After payment: ₹ {pendingAfterPayment}</span>
                </div>
              </div>
            </FormField>

            <FormField label="Payment Method" htmlFor="paymentMethod" required>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiCreditCard className="text-white/70" />
                <select
                  id="paymentMethod"
                  name="paymentMethod"
                  value={paymentValues.paymentMethod}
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

            <FormField label="Payment Date" htmlFor="paymentDate" required>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <FiCalendar className="text-white/70" />
                <CustomDatePicker
                  id="paymentDate"
                  name="paymentDate"
                  value={paymentValues.paymentDate}
                  onChange={handleFieldChange}
                  className={`${inputClasses}`}
                  required
                />
              </div>
            </FormField>
          </div>

          <div className="mt-6 flex flex-col md:flex-row md:justify-between items-center gap-3">
            <button
              type="button"
              onClick={handleWriteOff}
              className="w-full md:w-auto rounded-xl border border-red-500/40 bg-red-700/90 px-5 py-3 text-white hover:bg-red-500 transition-colors"
              disabled={submitting}
            >
              Write Off
            </button>

            <div className="flex w-full md:w-auto gap-3">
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
                {submitting ? "Saving..." : isEdit ? "Save Changes" : "Confirm Payment"}
              </button>
            </div>
          </div>
          <WriteOff
            open={showWriteOff}
            onClose={() => setShowWriteOff(false)}
            onConfirm={handleConfirmWriteOff}
            planName={paymentValues.planName}
            submitting={submitting}
          />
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
