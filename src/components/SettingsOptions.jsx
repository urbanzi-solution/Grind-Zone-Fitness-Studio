"use client";

import {
  FiUser, FiUserCheck, FiFileText, FiMessageSquare, FiChevronRight, FiCpu, FiLayers,
} from "react-icons/fi";

const NAV_GROUPS = [
  {
    label: "ID & Numbering",
    items: [
      {
        id: "Member Id Customisation",
        title: "Member ID",
        desc: "Auto-generate member IDs",
        Icon: FiUser,
        iconBg: "bg-blue-500/15 border-blue-500/20",
        iconColor: "text-blue-400",
      },
      {
        id: "Trainer Id Customisation",
        title: "Trainer ID",
        desc: "Auto-generate trainer IDs",
        Icon: FiUserCheck,
        iconBg: "bg-purple-500/15 border-purple-500/20",
        iconColor: "text-purple-400",
      },
      {
        id: "Bill No Customisation",
        title: "Bill Number",
        desc: "Auto-generate bill numbers",
        Icon: FiFileText,
        iconBg: "bg-amber-500/15 border-amber-500/20",
        iconColor: "text-amber-400",
      },
    ],
  },
  {
    label: "Notifications",
    items: [
      {
        id: "WhatsApp Reminders",
        title: "WhatsApp Reminders",
        desc: "Automated expiry messages",
        Icon: FiMessageSquare,
        iconBg: "bg-green-500/15 border-green-500/20",
        iconColor: "text-green-400",
      },
    ],
  },
  {
    label: "Hardware",
    items: [
      {
        id: "Biometric Devices",
        title: "Biometric Devices",
        desc: "Fingerprint reader status",
        Icon: FiCpu,
        iconBg: "bg-purple-500/15 border-purple-500/20",
        iconColor: "text-purple-400",
      },
    ],
  },
  {
    label: "Gym Management",
    items: [
      {
        id: "Manage Category",
        title: "Manage Category",
        desc: "Add and view categories",
        Icon: FiLayers,
        iconBg: "bg-pink-500/15 border-pink-500/20",
        iconColor: "text-pink-400",
      },
    ],
  },
];

export default function SetttingsOptions({ selectedOption, onSelect = () => { } }) {
  return (
    <>
      {/* ── Desktop sidebar (lg+) ─────────────────────────────────────────── */}
      <nav className="hidden lg:flex flex-col gap-1" aria-label="Settings navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/25 px-3 mb-1.5">
              {group.label}
            </p>
            {group.items.map(({ id, title, desc, Icon, iconBg, iconColor }) => {
              const active = selectedOption === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelect(id)}
                  aria-pressed={active}
                  className={`w-full flex items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-all group ${active
                    ? "bg-[var(--primary,#7c3aed)]/15 border border-[var(--primary,#7c3aed)]/30"
                    : "border border-transparent hover:bg-white/5 hover:border-white/10"
                    }`}
                >
                  <span className={`h-8 w-8 rounded-xl border flex items-center justify-center shrink-0 ${iconBg}`}>
                    <Icon size={14} className={iconColor} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`text-[13px] font-semibold truncate ${active ? "text-white" : "text-white/75 group-hover:text-white/90"}`}>
                      {title}
                    </p>
                    <p className="text-[11px] text-white/35 truncate">{desc}</p>
                  </div>
                  {active && <FiChevronRight size={13} className="text-[var(--primary,#7c3aed)]/70 shrink-0" />}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* ── Mobile pill row (< lg) ────────────────────────────────────────── */}
      <div className="lg:hidden overflow-x-auto hide-scrollbar pb-1">
        <div className="flex gap-2 min-w-max">
          {NAV_GROUPS.flatMap((g) => g.items).map(({ id, title, Icon, iconColor }) => {
            const active = selectedOption === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelect(id)}
                aria-pressed={active}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl text-[13px] font-semibold border transition-all whitespace-nowrap ${active
                  ? "bg-[var(--primary,#7c3aed)]/90 border-[var(--primary,#7c3aed)] text-white shadow-[0_6px_20px_-8px_rgba(124,58,237,0.8)]"
                  : "bg-white/5 border-white/10 text-white/65 hover:bg-white/10 hover:text-white/90"
                  }`}
              >
                <Icon size={13} className={active ? "text-white" : iconColor} />
                {title}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
