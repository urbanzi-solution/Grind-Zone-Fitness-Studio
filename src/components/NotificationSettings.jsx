"use client";
import { useState } from "react";

export default function NotificationSettings({ className = "" }) {
  const defaultSettings = [
    { id: "plan_expiry", label: "Plan Expiry Notification Before", enabled: true, days: 2 },
    { id: "enable_finger_print_auth", label: "Enable Finger Print Authentication", enabled: false, days: 2 },
    { id: "login_otp", label: "Login OTP Verification", enabled: true },
    
  ];

  const [settings, setSettings] = useState(defaultSettings);

  const toggle = (id) => {
    setSettings((prev) => prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)));
  };

  const setDays = (id, val) => {
    setSettings((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, days: Math.max(0, Number.isNaN(Number(val)) ? 0 : Number(val)) } : s
      )
    );
  };

  return (
    <section className={`mt-10 ${className}`}>
      <div className="flex items-center justify-between mb-4 px-1 gap-3">
        <h3 className="text-[13px] font-medium text-white/40">Notification Settings</h3>
        <p className="text-[11px] text-white/60">Manage notification types and timing</p>
      </div>

      <div className="space-y-5">
        {settings.map((s) => (
          <div
            key={s.id}
            className="glass rounded-3xl p-5 border border-white/10 flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div>
                <h4 className="text-[15px] font-semibold text-white truncate">{s.label}</h4>
                <p className="text-[11px] text-white/40">{s.enabled ? "Enabled" : "Disabled"}</p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none text-[12px] font-semibold text-white/70">
              {s.days !== undefined && (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    value={s.days}
                    onChange={(e) => setDays(s.id, e.target.value)}
                    className="w-20 rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-sm text-white/80 focus:outline-none"
                    aria-label={`Days before for ${s.label}`}
                  />
                  <span className="text-[12px] text-white/60">days</span>
                </div>
              )}
                <span className="mr-2">Notify</span>
                <span
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
                    s.enabled ? "bg-green-500/70" : "bg-white/10"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={s.enabled}
                    onChange={() => toggle(s.id)}
                    aria-label={`Toggle ${s.label}`}
                  />
                  <span
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow transform transition ${
                      s.enabled ? "translate-x-5" : "translate-x-1"
                    }`}
                  ></span>
                </span>
              </label>

              
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
