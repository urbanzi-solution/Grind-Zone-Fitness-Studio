//src\components\Response.jsx

"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Response – reusable popup notification component.
 *
 * Props:
 *   open            {boolean}   – whether the popup is visible
 *   type            {string}    – "success" | "error"
 *   message         {string}    – primary user-facing message
 *   errorDetails    {object?}   – { frontendError?, backendError?, requestInfo? }
 *   onClose         {function}  – called when the popup should be dismissed
 *   autoCloseDelay  {number?}   – ms before auto-closing on success (default 3000)
 *
 * Behaviour:
 *   - Success: auto-closes after autoCloseDelay ms with a countdown progress bar.
 *              No backdrop — the content behind stays interactive.
 *   - Error:   never auto-closes. A semi-transparent backdrop blocks the content
 *              behind until the user manually closes the popup.
 *              An expandable "Technical Details" section shows frontendError,
 *              backendError, and requestInfo for the support team.
 *   - Copy:    copies a formatted support report (includes all error details
 *              when available) to the clipboard.
 */

export default function Response({
  open,
  type,
  message,
  errorDetails,
  onClose,
  autoCloseDelay,
}) {
  const delay =
    typeof autoCloseDelay === "number" && autoCloseDelay > 0
      ? autoCloseDelay
      : 3000;

  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [progress, setProgress] = useState(100);

  const autoCloseTimerRef = useRef(null);
  const progressIntervalRef = useRef(null);
  const startTimeRef = useRef(null);
  const copyTimeoutRef = useRef(null);

  // Auto-close for success only
  useEffect(() => {
    if (!open || type !== "success") {
      clearTimeout(autoCloseTimerRef.current);
      clearInterval(progressIntervalRef.current);
      return;
    }

    setProgress(100);
    startTimeRef.current = Date.now();

    progressIntervalRef.current = setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      const pct = Math.max(0, 100 - (elapsed / delay) * 100);
      setProgress(pct);
      if (pct <= 0) clearInterval(progressIntervalRef.current);
    }, 40);

    autoCloseTimerRef.current = setTimeout(() => {
      clearInterval(progressIntervalRef.current);
      if (onClose) onClose();
    }, delay);

    return () => {
      clearTimeout(autoCloseTimerRef.current);
      clearInterval(progressIntervalRef.current);
    };
  }, [open, type, message, delay]);

  // Reset transient UI state whenever the popup is (re)opened
  useEffect(() => {
    if (open) {
      setCopied(false);
      setExpanded(false);
      setProgress(100);
    }
  }, [open, message]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearTimeout(autoCloseTimerRef.current);
      clearInterval(progressIntervalRef.current);
      clearTimeout(copyTimeoutRef.current);
    };
  }, []);

  if (!open || !message) return null;

  const isSuccess = type === "success";

  const hasDetails =
    !isSuccess &&
    !!errorDetails &&
    (!!errorDetails.frontendError ||
      !!errorDetails.backendError ||
      !!errorDetails.requestInfo);

  const buildCopyText = () => {
    const ts = new Date().toISOString();
    const lines = [
      "━━━━━━━━━━ Support Report ━━━━━━━━━━",
      `Type     : ${isSuccess ? "Success" : "Error"}`,
      `Message  : ${message || "(no message)"}`,
      `Timestamp: ${ts}`,
    ];

    if (!isSuccess && errorDetails) {
      if (errorDetails.requestInfo) {
        lines.push(
          "",
          "━━━━ Request Info ━━━━",
          String(errorDetails.requestInfo)
        );
      }
      if (errorDetails.frontendError) {
        lines.push(
          "",
          "━━━━ Frontend Error ━━━━",
          String(errorDetails.frontendError)
        );
      }
      if (errorDetails.backendError) {
        lines.push(
          "",
          "━━━━ Backend Error ━━━━",
          String(errorDetails.backendError)
        );
      }
    }

    return lines.join("\n");
  };

  const handleCopy = async () => {
    const text = buildCopyText();
    let didCopy = false;
    try {
      await navigator.clipboard.writeText(text);
      didCopy = true;
    } catch {
      try {
        const el = document.createElement("textarea");
        el.value = text;
        el.style.cssText =
          "position:fixed;top:0;left:0;opacity:0;pointer-events:none;";
        document.body.appendChild(el);
        el.focus();
        el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
        didCopy = true;
      } catch {
        // copy unavailable — silently ignore
      }
    }
    if (didCopy) {
      setCopied(true);
      clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleClose = () => {
    clearTimeout(autoCloseTimerRef.current);
    clearInterval(progressIntervalRef.current);
    if (onClose) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[999999] flex items-start justify-end p-4"
      style={{ pointerEvents: "none" }}
    >
      {/* Backdrop – error only, blocks interaction with content behind */}
      {!isSuccess && (
        <div
          className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          style={{ pointerEvents: "auto" }}
          onClick={handleClose}
          aria-hidden
        />
      )}

      {/* Card */}
      <div
        className="relative z-10 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden"
        style={{
          pointerEvents: "auto",
          background: isSuccess
            ? "linear-gradient(135deg, rgba(10,55,28,0.98), rgba(5,38,18,0.98))"
            : "linear-gradient(135deg, rgba(65,10,10,0.98), rgba(45,5,5,0.98))",
          border: isSuccess
            ? "1px solid rgba(74,222,128,0.3)"
            : "1px solid rgba(248,113,113,0.3)",
          backdropFilter: "blur(24px)",
        }}
      >
        {/* Countdown progress bar (success only) */}
        {isSuccess && (
          <div
            className="h-[3px] w-full"
            style={{ background: "rgba(255,255,255,0.07)" }}
          >
            <div
              style={{
                height: "100%",
                width: `${progress}%`,
                background: "linear-gradient(90deg, #16a34a, #4ade80)",
                transition: "none",
              }}
            />
          </div>
        )}

        <div className="p-5">
          {/* Header row */}
          <div className="flex items-start gap-3">
            <span className="text-2xl shrink-0 mt-0.5 select-none" aria-hidden>
              {isSuccess ? "✅" : "❌"}
            </span>

            <div className="flex-1 min-w-0">
              <p
                className="text-xs font-bold uppercase tracking-widest mb-1"
                style={{ color: isSuccess ? "#4ade80" : "#f87171" }}
              >
                {isSuccess ? "Success" : "Error"}
              </p>
              <p className="text-sm text-white/90 leading-snug break-words">
                {message}
              </p>
            </div>

            {/* Copy + Close buttons */}
            <div className="flex items-center gap-1.5 shrink-0 ml-1">
              <button
                type="button"
                onClick={handleCopy}
                title={
                  !isSuccess
                    ? "Copy error details for support team"
                    : "Copy message"
                }
                className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all duration-150 select-none"
                style={{
                  background: copied
                    ? "rgba(74,222,128,0.18)"
                    : "rgba(255,255,255,0.08)",
                  color: copied ? "#4ade80" : "rgba(255,255,255,0.6)",
                  border: `1px solid ${copied
                    ? "rgba(74,222,128,0.35)"
                    : "rgba(255,255,255,0.12)"
                    }`,
                }}
              >
                {copied ? <CheckIcon /> : <CopyIcon />}
                {copied ? "Copied" : "Copy"}
              </button>

              <button
                type="button"
                onClick={handleClose}
                title="Close"
                aria-label="Close notification"
                className="w-7 h-7 flex items-center justify-center rounded-full text-lg leading-none transition-all select-none"
                style={{
                  background: "rgba(255,255,255,0.08)",
                  color: "rgba(255,255,255,0.5)",
                  border: "1px solid rgba(255,255,255,0.1)",
                }}
              >
                ×
              </button>
            </div>
          </div>

          {/* Expandable technical details – errors only */}
          {hasDetails && (
            <div
              className="mt-4 pt-3"
              style={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}
            >
              <button
                type="button"
                onClick={() => setExpanded((p) => !p)}
                className="flex items-center gap-2 text-xs font-medium w-full text-left select-none"
                style={{ color: "rgba(252,165,165,0.8)" }}
              >
                <ChevronIcon expanded={expanded} />
                <span>{expanded ? "Hide" : "Show"} technical details</span>
                <span
                  className="ml-auto text-[10px] font-normal"
                  style={{ color: "rgba(255,255,255,0.3)" }}
                >
                  for support team
                </span>
              </button>

              {expanded && (
                <div className="mt-3 space-y-3">
                  {errorDetails.requestInfo && (
                    <DetailBlock
                      label="Request"
                      borderColor="rgba(255,255,255,0.15)"
                      textColor="rgba(255,255,255,0.5)"
                    >
                      {String(errorDetails.requestInfo)}
                    </DetailBlock>
                  )}

                  {errorDetails.frontendError && (
                    <DetailBlock
                      label="Frontend Error"
                      borderColor="rgba(251,146,60,0.3)"
                      textColor="rgba(251,146,60,0.85)"
                    >
                      {String(errorDetails.frontendError)}
                    </DetailBlock>
                  )}

                  {errorDetails.backendError && (
                    <DetailBlock
                      label="Backend Error"
                      borderColor="rgba(248,113,113,0.3)"
                      textColor="rgba(248,113,113,0.85)"
                    >
                      {String(errorDetails.backendError)}
                    </DetailBlock>
                  )}

                  <button
                    type="button"
                    onClick={handleCopy}
                    className="w-full text-xs font-medium rounded-lg py-2 mt-1 transition-all select-none"
                    style={{
                      background: copied
                        ? "rgba(74,222,128,0.1)"
                        : "rgba(248,113,113,0.07)",
                      color: copied ? "#4ade80" : "#fca5a5",
                      border: `1px solid ${copied
                        ? "rgba(74,222,128,0.25)"
                        : "rgba(248,113,113,0.2)"
                        }`,
                    }}
                  >
                    {copied
                      ? "✓ Copied to clipboard"
                      : "📋 Copy full error report for support"}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Icon helpers ──────────────────────────────────────────────────────────────

function CopyIcon() {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function ChevronIcon({ expanded }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{
        transform: expanded ? "rotate(90deg)" : "rotate(0deg)",
        transition: "transform 0.2s ease",
      }}
      aria-hidden
    >
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

function DetailBlock({ label, borderColor, textColor, children }) {
  return (
    <div>
      <p
        className="text-[10px] font-semibold uppercase tracking-widest mb-1.5"
        style={{ color: textColor, opacity: 0.85 }}
      >
        {label}
      </p>
      <div
        className="rounded-lg px-3 py-2 text-xs font-mono whitespace-pre-wrap break-all max-h-28 overflow-y-auto leading-relaxed"
        style={{
          background: "rgba(0,0,0,0.35)",
          color: textColor,
          border: `1px solid ${borderColor}`,
        }}
      >
        {children}
      </div>
    </div>
  );
}
