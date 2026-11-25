"use client";

import { useEffect, useMemo, useState } from "react";
import { FiCreditCard, FiDollarSign, FiSend, FiArrowUpRight, FiEdit, FiAlertTriangle } from "react-icons/fi";
import { SiGooglepay } from "react-icons/si";
import EditRecentTransactions from "./EditRecentTransactions";

const methodIcon = {
  card: FiCreditCard,
  upi: SiGooglepay,
  cash: FiDollarSign,
  bank_transfer: FiSend,
  write_off: FiAlertTriangle,
};

const methodLabel = {
  card: "Card",
  upi: "UPI",
  cash: "Cash",
  bank_transfer: "Bank Transfer",
  write_off: "Write Off",
};

const currencyFormatter = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

const formatDate = (dateStr) => {
  if (!dateStr) return "--";
  const parts = String(dateStr).split("-");
  if (parts.length === 3) {
    const [y, m, d] = parts.map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }
  return dateStr;
};

function normalizeMethod(value) {
  const method = String(value || "").trim().toLowerCase();
  if (method === "upi" || method === "gpay" || method === "google_pay") return "upi";
  if (method === "cash") return "cash";
  if (method === "bank_transfer" || method === "bank transfer" || method === "bank") return "bank_transfer";
  if (method === "card" || method === "credit" || method === "debit") return "card";
  if (method === "write_off" || method === "write off") return "write_off";
  return "card";
}

function formatAmount(amount) {
  const value = Number(amount || 0);
  if (Number.isNaN(value)) return "0";
  return currencyFormatter.format(value);
}

function TransactionRow({ tx, onEdit, showEdit }) {
  const method = normalizeMethod(tx.method);
  const Icon = methodIcon[method] || FiCreditCard;
  const label = methodLabel[method] || "Payment";
  const formattedDate = formatDate(tx.date);
  const isWriteOff = method === "write_off" || Number(tx.amount) === 0;
  const previousBalance = Number(tx.previous_balance || tx.previousBalance || 0);

  return (
    <div className="glass flex items-stretch rounded-2xl border border-white/10 px-4 py-3 shadow-lg gap-3">

      {/* LEFT: icon + plan name + date */}
      <div className="flex flex-1 items-center gap-3 min-w-0">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/5 text-white">
          <Icon size={20} />
        </span>
        <div className="flex flex-col text-white min-w-0">
          <span className="text-sm font-semibold truncate">{tx.plan || "Plan"}</span>
          <span className="text-xs text-white/60">{formattedDate}</span>
        </div>
      </div>

      {/* RIGHT: amount + method */}
      <div className="flex flex-col items-end justify-center gap-0.5 pr-2 text-sm text-white">
        <div className={`text-lg font-bold ${isWriteOff ? "text-red-400" : ""}`}>
          ₹ {formatAmount(tx.amount)}
        </div>
        {isWriteOff && previousBalance > 0 && (
          <div className="text-xs font-semibold text-orange-300">Prev balance ₹ {formatAmount(previousBalance)}</div>
        )}
        {tx.balance > 0 && (
          <div className="text-sm font-semibold text-amber-400">Pending ₹ {formatAmount(tx.balance)}</div>
        )}
        <div className={`flex items-center gap-1 text-xs ${isWriteOff ? "text-red-400" : "text-white/60"}`}>
          <Icon size={12} /> {isWriteOff ? "Write Off" : label}
        </div>
      </div>

      {/* EDIT ICON: only visible for latest tx per membership_plan_id */}
      {showEdit ? (
        <div className="flex items-center justify-center self-stretch pl-2 border-l border-white/10">
          <button
            type="button"
            aria-label="Edit transaction"
            onClick={() => onEdit && onEdit(tx)}
            className={`flex items-center justify-center w-8 h-8 rounded-lg transition-colors ${
              tx.edited ? "text-amber-400 hover:bg-white/10" : "text-white/50 hover:text-white hover:bg-white/10"
            }`}
          >
            <FiEdit size={20} />
          </button>
        </div>
      ) : null}

    </div>
  );
}

export default function ProfileRecentTransactions({ membershipId, refreshKey }) {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [viewAll, setViewAll] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editInitialData, setEditInitialData] = useState(null);

  const fetchTransactions = async () => {
    const res = await fetch("/api/member_profile_recent_transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ membershipId, viewAll }),
    });

    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(body.error || "Unable to load transactions");
    }

    return body.transactions || [];
  };

  useEffect(() => {
    if (!membershipId) {
      setError("Missing member id");
      setTransactions([]);
      return undefined;
    }

    let active = true;
    setLoading(true);
    setError("");

    fetchTransactions()
      .then((data) => {
        if (!active) return;
        setTransactions(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || "Unable to load transactions");
        setTransactions([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [membershipId, viewAll, refreshKey]);

  const displayed = useMemo(() => {
    if (!Array.isArray(transactions)) return [];
    if (viewAll) return transactions;
    return transactions.slice(0, 3);
  }, [transactions, viewAll]);

  // compute latest transaction identifier per membership_plan_id (transactions are returned ordered by time_stamp desc)
  const latestMap = useMemo(() => {
    const m = new Map();
    if (!Array.isArray(transactions)) return m;
    for (const r of transactions) {
      const pid = r.membership_plan_id || null;
      if (!pid) continue;
      if (!m.has(pid)) {
        m.set(pid, `${r.transaction_id || ""}::${r.bill_no || ""}`);
      }
    }
    return m;
  }, [transactions]);

  return (
    <div className="glass rounded-3xl border border-white/10 p-5 shadow-2xl">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-white/40">Transactions</p>
          <h3 className="text-lg font-semibold text-white">Recent Transactions</h3>
        </div>
        <button
          type="button"
          aria-pressed={viewAll}
          onClick={() => setViewAll((prev) => !prev)}
          className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${
            viewAll
              ? "border border-white/30 bg-white/10 text-white"
              : "text-white/70 hover:text-white"
          }`}
        >
          {viewAll ? "View recent transactions" : "View all transactions"} <FiArrowUpRight />
        </button>
      </div>

      <div className={`flex flex-col gap-3 ${viewAll ? "max-h-80 overflow-y-auto pr-1" : ""}`}>
        {loading && (
          <div className="glass rounded-2xl border border-white/5 px-4 py-3 text-center text-white/70">Loading transactions...</div>
        )}

        {!loading && error && (
          <div className="glass rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-center text-red-100">{error}</div>
        )}

        {!loading && !error && displayed.length === 0 && (
          <div className="glass rounded-2xl border border-white/10 px-4 py-3 text-center text-white/60">No transactions found.</div>
        )}

        {!loading && !error && displayed.map((tx, idx) => {
          const id = `${tx.transaction_id || ""}::${tx.bill_no || ""}`;
          const showEdit = tx.membership_plan_id ? latestMap.get(tx.membership_plan_id) === id : true;
          return (
            <TransactionRow
              key={`${tx.plan || "tx"}-${idx}`}
              tx={tx}
              showEdit={showEdit}
              onEdit={(t) => {
                setEditInitialData(t);
                setEditOpen(true);
              }}
            />
          );
        })}
      </div>

      <EditRecentTransactions
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSave={async () => {
          setEditOpen(false);
          try {
            setLoading(true);
            const data = await fetchTransactions();
            setTransactions(data);
          } catch (e) {
            // ignore
          } finally {
            setLoading(false);
          }
        }}
        initialData={editInitialData}
        isEdit={true}
        membershipId={membershipId}
      />
    </div>
  );
}
