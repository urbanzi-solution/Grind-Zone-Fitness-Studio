"use client";
import React, { useEffect, useState } from "react";

export default function ReportTransactions({ filter }) {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isAppending, setIsAppending] = useState(false);
  const [animateList, setAnimateList] = useState(false);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const sentinelRef = React.useRef(null);

  const formatDate = (value) => {
    if (!value) return "-";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return String(value);
    return parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  };

  useEffect(() => {
      // reset when filter changes
      setTransactions([]);
      setOffset(0);
      setHasMore(true);
      setIsAppending(false);
      setAnimateList(false);
    }, [filter]);

    useEffect(() => {
      const controller = new AbortController();
      let cancelled = false;

      async function load() {
        if (!hasMore) return;
        const append = offset > 0;
        setLoading(!append);
        setIsAppending(append);
        try {
          const payload = { ...(filter || { type: "all" }), limit: 5, offset };
          const res = await fetch("/api/fetch_report_transactions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(payload),
            signal: controller.signal,
          });
          

          if (!res.ok) {
            const json = await res.json().catch(() => ({}));
            console.error("fetch transactions error", json);
            if (!cancelled) setHasMore(false);
            return;
          }

          const json = await res.json();
          const rows = Array.isArray(json.transactions) ? json.transactions : [];
          console.log("Transactions:", rows);

          if (!cancelled) {
            setTransactions((prev) => [...prev, ...rows]);
            // if fewer than limit returned, no more data
            if (rows.length < 5) setHasMore(false);
          }
        } catch (error) {
          if (error.name !== "AbortError") console.error("fetch transactions error", error);
        } finally {
          if (!cancelled) {
            setLoading(false);
            setIsAppending(false);
          }
        }
      }

      load();

      return () => {
        cancelled = true;
        controller.abort();
      };
    }, [filter, offset]);

    // intersection observer for infinite scroll
    useEffect(() => {
      if (!sentinelRef.current) return;
      const obs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting && !loading && hasMore) {
              setOffset((o) => o + 5);
            }
          });
        },
        { root: null, rootMargin: "200px", threshold: 0 }
      );

      obs.observe(sentinelRef.current);
      return () => obs.disconnect();
    }, [loading, hasMore]);

    // trigger list entrance animation when transactions update and not loading
    useEffect(() => {
      if (transactions.length > 0 && !loading) {
        setAnimateList(false);
        const t = setTimeout(() => setAnimateList(true), 20);
        return () => clearTimeout(t);
      }
      setAnimateList(false);
    }, [transactions, loading]);

  return (
    <section className="mt-5">
      <div className="flex items-center justify-between mb-4 px-1 gap-3">
        <h3 className="text-[13px] font-medium text-white/40">Recent Transactions</h3>
        {/* <a
          href="/DetailedReport"
          className="text-[12px] font-semibold px-3 py-1.5 rounded-xl border border-white/10 bg-white/5 text-white/70 hover:bg-white/10 transition"
        >
          View All
        </a> */}
      </div>

      <div className="space-y-5">
        {loading && transactions.length === 0 && (
          <div className="text-white/60">Loading transactions...</div>
        )}

        {!loading && transactions.length === 0 && (
          <div className="text-white/60">No transactions found.</div>
        )}

        {transactions.map((tx, i) => (
          <div
            key={i}
            className={`glass rounded-3xl p-5 transform transition-all duration-300 ${
              animateList ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-4 scale-95"
            }`}
            style={{ transitionDelay: `${i * 30}ms` }}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-white/5 flex items-center justify-center text-sm font-semibold text-white/80 border border-white/20">
                  {tx.member_name ? tx.member_name.charAt(0) : "U"}
                </div>
                <div>
                  <h4 className="text-[15px] font-semibold text-white">{tx.member_name || tx.membership_id || "Unknown"}</h4>
                  <p className="text-[10px] text-white/40 font-medium tracking-wide">{tx.membership_id || "-"}</p>
                  {tx.isEdited && (
                    <div className="mt-1">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-orange-500 border border-white/10 text-[11px] font-semibold text-white">E D</span>
                    </div>
                  )}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-white/50">{formatDate(tx.date)}</div>
                <p className="text-[13px] font-semibold text-white">Bill No: {tx.bill_no || tx.transaction_id || "-"}</p>
                {(tx.isWriteOff || (Number(tx.amount_paid) === 0 && Number(tx.balance) === 0)) && (
                  <div className="mt-1">
                    <span className="inline-block px-2 py-0.5 rounded-md bg-red-600 text-white text-xs font-semibold">W O</span>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px] font-semibold text-white/70 mb-4">
              <div className="bg-white/5 border border-white/10 rounded-2xl px-3 py-2 flex justify-between items-center">
                <span className="text-white/50">{tx.writeOffAmount !== null && tx.writeOffAmount !== undefined && Number(tx.writeOffAmount) > 0 ? "Write Off Amount" : "Paid"}</span>
                <span className="text-white">
                  {tx.writeOffAmount !== null && tx.writeOffAmount !== undefined && Number(tx.writeOffAmount) > 0
                    ? `Rs ${tx.writeOffAmount}`
                    : (tx.amount_paid !== null && tx.amount_paid !== undefined ? `Rs ${tx.amount_paid}` : "-")}
                </span>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-2xl px-3 py-2 flex justify-between items-center">
                <span className="text-white/50">Plan</span>
                <span className="text-white">{tx.plan_name || "-"}</span>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-2xl px-3 py-2 flex justify-between items-center">
                <span className="text-white/50">Balance</span>
                <span className={tx.balance && Number(tx.balance) > 0 ? "text-orange-300" : "text-green-300"}>{tx.balance ? `Rs ${tx.balance}` : "Rs 0"}</span>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-2xl px-3 py-2 flex justify-between items-center">
                <span className="text-white/50">Type</span>
                <span className="text-white">{tx.payment_method || "-"}</span>
              </div>
            </div>

            <div className="h-px bg-white/5 w-full mb-4"></div>

            <div className="flex items-center justify-between text-[11px] font-medium">
              <span className="text-white/50">{tx.plan_name || "-"}</span>
              <div className="flex items-center gap-1.5">
                <span
                  className={
                    tx.isWriteOff
                      ? "w-1.5 h-1.5 bg-red-600 rounded-full shadow-[0_0_8px_rgba(220,38,38,0.45)]"
                      : tx.balance && Number(tx.balance) > 0
                      ? "w-1.5 h-1.5 bg-orange-300 rounded-full shadow-[0_0_8px_rgba(249,115,22,0.35)]"
                      : "w-1.5 h-1.5 bg-green-500 rounded-full shadow-[0_0_8px_rgba(34,197,94,0.6)]"
                  }
                ></span>
                <span className="text-white/70">
                  {tx.isWriteOff
                    ? "Write Off"
                    : tx.payment_status || (tx.balance && Number(tx.balance) > 0 ? "Partially Paid" : "Fully Paid")}
                </span>
              </div>
              <span className={tx.balance && String(tx.balance).includes("Pending") ? "text-orange-300" : "text-white/30"}>{tx.dues || (tx.balance && Number(tx.balance) > 0 ? `Pending Rs ${tx.balance}` : "No Pending Dues")}</span>
            </div>
          </div>
        ))}

        {isAppending && (
          <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
            <div className="flex flex-col items-center justify-center gap-4 px-10 py-7 rounded-3xl bg-gray-950/85 border border-white/15 backdrop-blur-xl shadow-2xl">
              <span className="inline-block h-11 w-11 border-[3px] border-white/15 border-t-purple-400 rounded-full animate-spin" aria-hidden />
              <span className="text-[15px] font-semibold text-white/80 tracking-wide">Loading more transactions...</span>
            </div>
          </div>
        )}

        <div ref={sentinelRef} />

        {/* <div className="flex justify-center items-center gap-3 mt-6 px-1">
          <button type="button" className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/80 hover:bg-white/10 transition-colors px-4 py-2 text-xs font-semibold md:px-5 md:py-2.5 md:text-sm">
            <span className="md:hidden">Prev</span>
            <span className="hidden md:inline">Previous</span>
          </button>

          <div className="inline-flex items-center gap-2 px-1">
            {[1, 2, 5].map((n) => (
              <button key={n} type="button" className="inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/80 hover:bg-white/10 transition-colors px-3 py-1 text-xs font-semibold">{n}</button>
            ))}
          </div>

          <button type="button" className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-[var(--primary)] text-white hover:bg-purple-700 transition-colors px-4 py-2 text-xs font-semibold md:px-5 md:py-2.5 md:text-sm shadow-[0_10px_30px_-10px_rgba(124,58,237,0.7)]">
            <span className="md:hidden">Next</span>
            <span className="hidden md:inline">Next</span>
          </button>
        </div> */}
      </div>
    </section>
  );
}