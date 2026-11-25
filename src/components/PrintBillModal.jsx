"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FiPrinter, FiX, FiDownload } from "react-icons/fi";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  PDFDownloadLink,
  BlobProvider,
  Font,
} from "@react-pdf/renderer";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatDate = (dateStr) => {
  if (!dateStr) return "--";
  const parts = String(dateStr).split("-");
  if (parts.length === 3) {
    const [y, m, d] = parts.map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }
  return dateStr;
};

function formatCurrency(value) {
  const amount = Number(value || 0);
  if (Number.isNaN(amount)) return "0";
  return amount.toLocaleString("en-IN");
}

// ─── PDF Styles ───────────────────────────────────────────────────────────────

const pdfStyles = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    backgroundColor: "#ffffff",
    paddingVertical: 28,
    paddingHorizontal: 32,
    fontSize: 10,
    color: "#1a1a1a",
  },

  // ── Header ──
  headerWrapper: {
    borderBottomWidth: 2,
    borderBottomColor: "#1a1a1a",
    paddingBottom: 10,
    marginBottom: 14,
    alignItems: "center",
  },
  gymName: {
    fontSize: 17,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
  gymSub: {
    fontSize: 9,
    color: "#555555",
    marginTop: 2,
    letterSpacing: 0.5,
  },
  billTitle: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    marginTop: 5,
    letterSpacing: 1,
  },
  receiptLabel: {
    fontSize: 9,
    color: "#888888",
    marginTop: 1,
  },

  // ── Meta row ──
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomStyle: "dashed",
    borderBottomColor: "#cccccc",
    paddingBottom: 10,
    marginBottom: 14,
  },
  metaCol: {
    flexDirection: "column",
    gap: 3,
  },
  metaColRight: {
    flexDirection: "column",
    alignItems: "flex-end",
    gap: 3,
  },
  metaLine: {
    flexDirection: "row",
    gap: 4,
  },
  metaLabel: {
    fontFamily: "Helvetica-Bold",
    color: "#333333",
    fontSize: 10,
  },
  metaValue: {
    color: "#1a1a1a",
    fontSize: 10,
  },

  // ── Table ──
  table: {
    width: "100%",
    marginBottom: 14,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f5f5f5",
    borderBottomWidth: 2,
    borderBottomColor: "#dddddd",
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#eeeeee",
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  tableColLeft: {
    flex: 1,
    fontFamily: "Helvetica",
    color: "#444444",
  },
  tableColRight: {
    flex: 1,
    textAlign: "right",
    fontFamily: "Helvetica",
    color: "#1a1a1a",
  },
  tableHeaderText: {
    fontFamily: "Helvetica-Bold",
    color: "#444444",
    fontSize: 10,
  },

  // ── Totals ──
  totalsSection: {
    borderTopWidth: 2,
    borderTopColor: "#1a1a1a",
    paddingTop: 8,
    marginTop: 4,
  },
  totalsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 3,
    paddingHorizontal: 8,
    fontSize: 10,
  },
  totalsLabel: {
    color: "#333333",
  },
  totalsValue: {
    color: "#1a1a1a",
  },
  grandRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#cccccc",
    paddingTop: 6,
    marginTop: 3,
    paddingHorizontal: 8,
    paddingBottom: 3,
  },
  grandLabel: {
    fontFamily: "Helvetica-Bold",
    fontSize: 12,
    color: "#1a1a1a",
  },
  grandValue: {
    fontFamily: "Helvetica-Bold",
    fontSize: 12,
    color: "#1a1a1a",
  },
  pendingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  pendingLabel: {
    fontFamily: "Helvetica-Bold",
    color: "#d97706",
    fontSize: 10,
  },
  pendingValue: {
    fontFamily: "Helvetica-Bold",
    color: "#d97706",
    fontSize: 10,
  },

  // ── Footer ──
  footer: {
    marginTop: 24,
    borderTopWidth: 1,
    borderTopStyle: "dashed",
    borderTopColor: "#cccccc",
    paddingTop: 10,
    alignItems: "center",
  },
  footerText: {
    fontSize: 9,
    color: "#999999",
    marginBottom: 2,
  },
});

// ─── PDF Document Component ───────────────────────────────────────────────────

function BillPDF({ plan, memberName, membershipId, trainerName }) {
  const raw = plan.raw || plan;

  const billNo = raw.bill_no || "--";
  const planName = raw.plan_name || plan.name || "--";
  const duration =
    `${raw.duration || ""} ${raw.duration_category || ""}`.trim() ||
    plan.duration ||
    "--";
  const renewDate = formatDate(raw.date || plan.activated);
  const expiryDate = formatDate(raw.exp_date || plan.expiry);
  const totalAmount = formatCurrency(raw.total_amount ?? plan.amount);
  const discount = formatCurrency(raw.discount || 0);
  const amountPaid = formatCurrency(raw.amount_paid || 0);
  const pendingBalance = formatCurrency(
    raw.transaction_balance ?? raw.balance ?? plan.pendingBalance ?? 0
  );
  const paymentMethod = raw.payment_method || "--";
  const isPT = raw.checksum ? "Yes" : "No";
  const generatedOn = new Date().toLocaleString("en-IN");

  return (
    <Document>
      <Page size="A5" style={pdfStyles.page}>

        {/* ── GYM HEADER ── */}
        <View style={pdfStyles.headerWrapper}>
          <Text style={pdfStyles.gymName}>Grind Zone Fitness Studio</Text>
          <Text style={pdfStyles.gymSub}>Venjaramood</Text>
          <Text style={pdfStyles.billTitle}>MEMBERSHIP BILL</Text>
          <Text style={pdfStyles.receiptLabel}>Invoice / Receipt</Text>
        </View>

        {/* ── META ROW ── */}
        <View style={pdfStyles.metaRow}>
          <View style={pdfStyles.metaCol}>
            <View style={pdfStyles.metaLine}>
              <Text style={pdfStyles.metaLabel}>Bill No:</Text>
              <Text style={pdfStyles.metaValue}>{billNo}</Text>
            </View>
            <View style={pdfStyles.metaLine}>
              <Text style={pdfStyles.metaLabel}>Date:</Text>
              <Text style={pdfStyles.metaValue}>{renewDate}</Text>
            </View>
            <View style={pdfStyles.metaLine}>
              <Text style={pdfStyles.metaLabel}>Payment:</Text>
              <Text style={pdfStyles.metaValue}>{paymentMethod}</Text>
            </View>
          </View>

          <View style={pdfStyles.metaColRight}>
            <View style={pdfStyles.metaLine}>
              <Text style={pdfStyles.metaLabel}>Member ID:</Text>
              <Text style={pdfStyles.metaValue}>{membershipId || "--"}</Text>
            </View>
            <View style={pdfStyles.metaLine}>
              <Text style={pdfStyles.metaLabel}>Member:</Text>
              <Text style={pdfStyles.metaValue}>{memberName || "--"}</Text>
            </View>
            <View style={pdfStyles.metaLine}>
              <Text style={pdfStyles.metaLabel}>Trainer:</Text>
              <Text style={pdfStyles.metaValue}>{trainerName || "N/A"}</Text>
            </View>
          </View>
        </View>

        {/* ── DETAILS TABLE ── */}
        <View style={pdfStyles.table}>
          {/* Table Header */}
          <View style={pdfStyles.tableHeader}>
            <Text style={[pdfStyles.tableColLeft, pdfStyles.tableHeaderText]}>
              Description
            </Text>
            <Text style={[pdfStyles.tableColRight, pdfStyles.tableHeaderText]}>
              Details
            </Text>
          </View>

          {/* Rows */}
          {[
            ["Plan Name", planName],
            ["Duration", duration],
            ["Start Date", renewDate],
            ["Expiry Date", expiryDate],
            ["PT Plan", isPT],
          ].map(([label, value], i) => (
            <View style={pdfStyles.tableRow} key={i}>
              <Text style={pdfStyles.tableColLeft}>{label}</Text>
              <Text style={pdfStyles.tableColRight}>{value}</Text>
            </View>
          ))}
        </View>

        {/* ── TOTALS ── */}
        <View style={pdfStyles.totalsSection}>
          <View style={pdfStyles.totalsRow}>
            <Text style={pdfStyles.totalsLabel}>Total Amount</Text>
            <Text style={pdfStyles.totalsValue}>Rs. {totalAmount}</Text>
          </View>
          <View style={pdfStyles.totalsRow}>
            <Text style={pdfStyles.totalsLabel}>Discount</Text>
            <Text style={pdfStyles.totalsValue}>- Rs. {discount}</Text>
          </View>
          <View style={pdfStyles.grandRow}>
            <Text style={pdfStyles.grandLabel}>Amount Paid</Text>
            <Text style={pdfStyles.grandValue}>Rs. {amountPaid}</Text>
          </View>
          <View style={pdfStyles.pendingRow}>
            <Text style={pdfStyles.pendingLabel}>Pending Balance</Text>
            <Text style={pdfStyles.pendingValue}>Rs. {pendingBalance}</Text>
          </View>
        </View>

        {/* ── FOOTER ── */}
        <View style={pdfStyles.footer}>
          <Text style={pdfStyles.footerText}>Generated on: {generatedOn}</Text>
          <Text style={pdfStyles.footerText}>
            Thank you for your membership!
          </Text>
        </View>
      </Page>
    </Document>
  );
}

// ─── Modal Component ──────────────────────────────────────────────────────────

export default function PrintBillModal({
  open,
  onClose,
  plan,
  memberName,
  membershipId,
}) {
  const [mounted, setMounted] = useState(false);
  const [trainerName, setTrainerName] = useState("N/A");

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open || !plan) return;
    const raw = plan.raw || plan;
    const trainerId = raw.trainer_id;
    if (!trainerId) {
      setTrainerName("N/A");
      return;
    }
    fetch("/api/fetch_trainer_name", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trainerId }),
    })
      .then((res) => res.json())
      .then((data) => setTrainerName(data.trainer_name || "N/A"))
      .catch(() => setTrainerName("N/A"));
  }, [open, plan]);

  if (!open || !mounted || !plan) return null;

  const raw = plan.raw || plan;

  const fileName = `bill-${raw.bill_no || "membership"}-${membershipId || "member"}.pdf`;

  return createPortal(
    <div className="fixed inset-0 z-[100000] flex items-center justify-center px-4">
      <div
        className="absolute inset-0 bg-black/70"
        aria-hidden
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-lg rounded-3xl bg-[var(--custom-primary)] shadow-2xl border border-white/10 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-2">
          <div>
            <p className="text-sm text-white/70 uppercase tracking-wide">
              Bill Preview
            </p>
            <h2 className="text-2xl font-semibold text-white">
              Membership Bill
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white rounded-full p-2 transition-colors"
            aria-label="Close print preview"
          >
            <FiX size={20} />
          </button>
        </div>

        {/* Bill Data Grid */}
        <div className="px-6 pb-4">
          <div className="rounded-2xl border border-white/10 bg-[#1a1030] overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-2">

              <div className="px-4 py-3 text-sm border-b border-white/5">
                <div className="text-white/60">Member ID</div>
                <div className="text-white font-medium mt-1">
                  {membershipId || "--"}
                </div>
              </div>

              <div className="px-4 py-3 text-sm border-b border-white/5">
                <div className="text-white/60">Member Name</div>
                <div className="text-white font-medium mt-1">
                  {memberName || "--"}
                </div>
              </div>

              <div className="px-4 py-3 text-sm border-b border-white/5">
                <div className="text-white/60">Bill No</div>
                <div className="text-white font-medium mt-1">
                  {raw.bill_no || "--"}
                </div>
              </div>

              <div className="px-4 py-3 text-sm border-b border-white/5">
                <div className="text-white/60">Plan Name</div>
                <div className="text-white font-medium mt-1">
                  {raw.plan_name || plan.name || "--"}
                </div>
              </div>

              <div className="px-4 py-3 text-sm border-b border-white/5 md:col-span-2">
                <div className="text-white/60">PT Plan</div>
                <div className="text-white font-medium mt-1">
                  {raw.checksum ? "Yes" : "No"}
                </div>
              </div>

              <div className="px-4 py-3 text-sm border-b border-white/5">
                <div className="text-white/60">Trainer</div>
                <div className="text-white font-medium mt-1">
                  {trainerName}
                </div>
              </div>

              <div className="px-4 py-3 text-sm border-b border-white/5">
                <div className="text-white/60">Duration</div>
                <div className="text-white font-medium mt-1">
                  {`${raw.duration || ""} ${raw.duration_category || ""}`.trim() ||
                    plan.duration ||
                    "--"}
                </div>
              </div>

              <div className="px-4 py-3 text-sm border-b border-white/5">
                <div className="text-white/60">Start Date</div>
                <div className="text-white font-medium mt-1">
                  {formatDate(raw.date || plan.activated)}
                </div>
              </div>

              <div className="px-4 py-3 text-sm border-b border-white/5">
                <div className="text-white/60">Expiry Date</div>
                <div className="text-white font-medium mt-1">
                  {formatDate(raw.exp_date || plan.expiry)}
                </div>
              </div>

              <div className="px-4 py-3 text-sm border-b border-white/5">
                <div className="text-white/60">Total Amount</div>
                <div className="text-white font-medium mt-1">
                  ₹ {formatCurrency(raw.total_amount ?? plan.amount)}
                </div>
              </div>

              <div className="px-4 py-3 text-sm border-b border-white/5">
                <div className="text-white/60">Discount</div>
                <div className="text-white font-medium mt-1">
                  ₹ {formatCurrency(raw.discount || 0)}
                </div>
              </div>

              <div className="px-4 py-3 text-sm border-b border-white/5">
                <div className="text-white/60">Amount Paid</div>
                <div className="text-white font-medium mt-1">
                  ₹ {formatCurrency(raw.amount_paid || 0)}
                </div>
              </div>

              <div className="px-4 py-3 text-sm border-b border-white/5">
                <div className="text-white/60">Pending Balance</div>
                <div className="text-white font-medium mt-1">
                  ₹{" "}
                  {formatCurrency(
                    raw.transaction_balance ??
                    raw.balance ??
                    plan.pendingBalance ??
                    0
                  )}
                </div>
              </div>

              <div className="px-4 py-3 text-sm border-b border-white/5 md:col-span-2">
                <div className="text-white/60">Payment Method</div>
                <div className="text-white font-medium mt-1">
                  {raw.payment_method || "--"}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="px-6 pb-6 flex flex-col md:flex-row md:justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full md:w-auto rounded-xl border border-white/20 px-5 py-3 text-white hover:bg-white/10 transition-colors"
          >
            Cancel
          </button>

          {/* Print button — opens PDF in new tab then triggers browser print */}
          <BlobProvider
            document={
              <BillPDF
                plan={plan}
                memberName={memberName}
                membershipId={membershipId}
                trainerName={trainerName}
              />
            }
          >
            {({ url, loading }) => (
              <button
                type="button"
                disabled={loading || !url}
                onClick={() => {
                  if (!url) return;
                  const printWindow = window.open(url, "_blank");
                  if (printWindow) {
                    printWindow.addEventListener("load", () => {
                      printWindow.focus();
                      printWindow.print();
                    });
                  }
                }}
                className="w-full md:w-auto rounded-xl bg-[var(--primary)] text-[var(--custom-primary)] px-6 py-3 font-semibold hover:brightness-95 transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <FiPrinter size={18} />
                {loading ? "Preparing..." : "Print Bill"}
              </button>
            )}
          </BlobProvider>

          {/* Download PDF button */}
          <PDFDownloadLink
            document={
              <BillPDF
                plan={plan}
                memberName={memberName}
                membershipId={membershipId}
                trainerName={trainerName}
              />
            }
            fileName={fileName}
            className="w-full md:w-auto"
          >
            {({ loading }) => (
              <button
                type="button"
                disabled={loading}
                className="w-full rounded-xl border border-white/20 px-5 py-3 text-white hover:bg-white/10 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <FiDownload size={18} />
                {loading ? "Building PDF..." : "Download PDF"}
              </button>
            )}
          </PDFDownloadLink>
        </div>
      </div>
    </div>,
    document.body
  );
}