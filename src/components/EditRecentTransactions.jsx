"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { FiCalendar, FiDollarSign, FiCreditCard, FiInfo, FiFileText } from "react-icons/fi";
import { useNotification } from "@/context/NotificationContext";

const initialPaymentValues = {
  membershipPlanId: "",
  planName: "",
  pendingBalance: "0",
  billNo: "",
  amountPaying: "",
  paymentMethod: "Cash",
  paymentDate: "",
  paymentDateDisplay: "",
};

const todayISO = () => new Date().toISOString().split("T")[0];

const getDefaultPaymentValues = () => ({
  ...initialPaymentValues,
  paymentDate: "",
  paymentDateDisplay: "",
});

const parseNumber = (value) => {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
};

function toISODate(value) {
  if (!value) return "";
  // if already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  // if value is a Date-like string or number
  const d = new Date(value);
  if (!isNaN(d)) {
    return d.toISOString().slice(0, 10);
  }
  return "";
}

function toDDMMYYYY(value) {
  if (!value) return "";
  // accept YYYY-MM-DD or Date
  let iso = value;
  if (value instanceof Date) iso = value.toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const d = new Date(value);
    if (!isNaN(d)) iso = d.toISOString().slice(0, 10);
    else return "";
  }
  const [y, m, d] = iso.split("-");
  return `${d}-${m}-${y}`;
}

export default function EditRecentTransactions({
  open,
  onClose,
  onSave,
  initialData = null,
  isEdit = false,
  membershipId,
}) {
  const [mounted, setMounted] = useState(false);
  const [paymentValues, setPaymentValues] = useState(getDefaultPaymentValues());
  const [totalPending, setTotalPending] = useState(0);
  const [savedData, setSavedData] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const notify = useNotification();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;

    const defaults = getDefaultPaymentValues();
    const init = initialData ? { ...defaults, ...initialData } : defaults;
    const initialPaid = parseNumber(init.amount ?? init.amount_paid ?? init.amountPaying ?? 0);
    const initialPending = parseNumber(init.balance ?? 0);
    const total = initialPaid + initialPending; // total amount = sum of paid amount and pending balance
    // map incoming transaction data to form fields
    const mapMethodToDisplay = (m) => {
      if (!m) return "Cash";
      const mm = String(m).toLowerCase();
      if (mm === "upi" || mm === "gpay" || mm === "google_pay") return "UPI";
      if (mm === "cash") return "Cash";
      if (mm === "card" || mm === "credit" || mm === "debit") return "Card";
      if (mm === "bank_transfer" || mm === "bank transfer" || mm === "bank") return "Bank Transfer";
      return "Cash";
    };

    const displayMethod = mapMethodToDisplay(init.method || init.payment_method || init.paymentMethod);

    // derive ISO date for the input and dd-mm-yyyy for display
    const isoDate = toISODate(init.date || init.paymentDate || (init.time_stamp ? String(init.time_stamp).slice(0, 10) : ""));
    const ddDate = toDDMMYYYY(isoDate);

    setPaymentValues((prev) => ({
      ...prev,
      planName: init.plan || init.planName || prev.planName,
      pendingBalance: String(initialPending),
      billNo: init.bill_no || init.billNo || prev.billNo,
      // Prefill Amount Paid preferentially from transaction amount fields, then from balance
      amountPaying: String(initialPaid),
      paymentMethod: displayMethod,
      paymentDate: isoDate,
      paymentDateDisplay: ddDate,
    }));
    setTotalPending(total);
  }, [open, initialData, membershipId]);

  const selectedPending = useMemo(() => parseNumber(paymentValues.pendingBalance), [paymentValues.pendingBalance]);
  const payingAmount = useMemo(() => parseNumber(paymentValues.amountPaying), [paymentValues.amountPaying]);
  const pendingAfterPayment = Math.max(totalPending - payingAmount, 0);

  if (!open || !mounted) return null;

  // Plan selection removed — we auto-fill plan from clicked transaction

  const handleFieldChange = (event) => {
    const { name, value } = event.target;
    const total = Number(totalPending) || 0;

    if (name === "amountPaying") {
      const amountPaid = Math.max(parseNumber(value), 0);
      const cappedAmount = Math.min(amountPaid, total);
      const newPending = Math.max(total - cappedAmount, 0);
      setPaymentValues((prev) => ({
        ...prev,
        amountPaying: String(cappedAmount),
        pendingBalance: String(newPending),
      }));
      return;
    }

    if (name === "pendingBalance") {
      const pending = Math.max(parseNumber(value), 0);
      const cappedPending = Math.min(pending, total);
      const newAmountPaid = Math.max(total - cappedPending, 0);
      setPaymentValues((prev) => ({
        ...prev,
        pendingBalance: String(cappedPending),
        amountPaying: String(newAmountPaid),
      }));
      return;
    }

    if (name === "paymentDate") {
      const iso = toISODate(value);
      const dd = toDDMMYYYY(iso);
      setPaymentValues((prev) => ({ ...prev, paymentDate: iso, paymentDateDisplay: dd }));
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

    if (!paymentValues.billNo && !initialData?.transaction_id) {
      notify("error", "Missing bill or transaction identifier.");
      return;
    }

    const amountPaid = parseNumber(paymentValues.amountPaying);
    if (amountPaid <= 0) {
      notify("error", "Amount must be greater than zero.");
      return;
    }

    const payload = {
      membershipId,
      billNo: paymentValues.billNo,
      transaction_id: initialData?.transaction_id || null,
      planName: paymentValues.planName,
      amountPaid,
      pendingBalance: parseNumber(paymentValues.pendingBalance),
      paymentMethod: paymentValues.paymentMethod,
      paymentDate: paymentValues.paymentDate,
    };

    setSubmitting(true);
    try {
      const res = await fetch("/api/edit_transactions", {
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
      const saved = { ...payload, ...data };
      setSavedData(saved);
      notify("success", "Transaction changes saved successfully.");
      if (onSave && saved) {
        onSave(saved);
      }
      setPaymentValues(getDefaultPaymentValues());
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

  const inputClasses =
    "w-full bg-transparent outline-none text-white placeholder:text-white/60 [&>option]:bg-black [&>option]:text-white";

  return createPortal(
    <div className="fixed inset-0 z-[100000] flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/70" aria-hidden onClick={onClose} />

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

          {/* lookup removed: balances supplied via initialData */}


          <div className="mb-2 rounded-2xl border border-white/10 bg-[#1b0f1f] p-4 text-white">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs text-white/60">Total Pending Balance</p>
                <p className="text-2xl font-semibold text-rose-100">₹ {totalPending}</p>
              </div>
              {paymentValues.planName ? (
                <span className="rounded-xl border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/80">
                  {paymentValues.planName}
                </span>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField label="Plan Name" htmlFor="planName" className="md:col-span-2" required>
                  <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                    <FiFileText className="text-white/70" />
                    <div className="text-white">{paymentValues.planName || "Plan"}</div>
                    <input type="hidden" name="billNo" value={paymentValues.billNo} />
                    <input type="hidden" name="transaction_id" value={initialData?.transaction_id || ""} />
                  </div>
                </FormField>

            <FormField label="Amount Paid" htmlFor="amountPaying" className="md:col-span-2" required>
              <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <div className="flex items-center gap-3">
                  <FiDollarSign className="text-white/70" />
                  <input
                    id="amountPaying"
                    name="amountPaying"
                    // type="number"
                    min="0"
                    step="0.01"
                    value={paymentValues.amountPaying}
                    onChange={handleFieldChange}
                    placeholder="₹ 0.00"
                    className={inputClasses}
                    required
                    disabled={!paymentValues.billNo && !initialData?.transaction_id}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-white/70">
                  <span>Pending: ₹ {selectedPending}</span>
                  <span>After payment: ₹ {pendingAfterPayment}</span>
                </div>
              </div>
            </FormField>

            <FormField label="Pending Balance" htmlFor="pendingBalance" className="md:col-span-2" required>
              <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3 focus-within:ring-2 focus-within:ring-white/30">
                <div className="flex items-center gap-3">
                  <FiDollarSign className="text-white/70" />
                  <input
                    id="pendingBalance"
                    name="pendingBalance"
                    // type="number"
                    min="0"
                    step="0.01"
                    value={paymentValues.pendingBalance}
                    onChange={handleFieldChange}
                    placeholder="₹ 0.00"
                    className={inputClasses}
                    required
                    disabled={!paymentValues.billNo && !initialData?.transaction_id}
                  />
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
                <input
                  id="paymentDate"
                  name="paymentDate"
                  type="date"
                  value={paymentValues.paymentDate}
                  onChange={handleFieldChange}
                  className={`${inputClasses}`}
                  required
                />
              </div>
            </FormField>
          </div>

          <div className="rounded-2xl border border-red-400/60 bg-red-500/10 px-4 py-3 text-sm text-red-300 flex items-start gap-3">
            <div className="mt-1 text-red-500">
              <FiInfo />
            </div>
            <p>Change in the data can cause inconsistencies ormismatches in the transaction and balance records. So edit the record wisely.</p>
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
              {submitting ? "Saving..." : isEdit ? "Save Changes" : "Confirm Payment"}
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
