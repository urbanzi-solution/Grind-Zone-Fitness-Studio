"use client";
import { useState } from "react";
import { FiSettings } from "react-icons/fi";
import SetttingsOptions from "@/components/SettingsOptions";
import MemberIdCustomisation from "@/components/MemberIdCustomisation";
import TrainerIdCustomisation from "@/components/TrainerIdCustomisation";
import BillCustomisation from "@/components/BillCustomisation";
import WhatsAppSettings from "@/components/WhatsAppSettings";
import BiometricDevices from "@/components/BiometricDevices";
import NavBar from "@/components/NavBar";
import ManageCategory from "@/components/ManageCategory";

const PANEL_META = {
  "Member Id Customisation": { title: "Member ID Format", subtitle: "Control how member IDs are auto-generated" },
  "Trainer Id Customisation": { title: "Trainer ID Format", subtitle: "Control how trainer IDs are auto-generated" },
  "Bill No Customisation": { title: "Bill Number Format", subtitle: "Control how bill numbers are auto-generated" },
  "WhatsApp Reminders": { title: "WhatsApp Reminders", subtitle: "Automated and manual expiry reminder messages" },
  "Biometric Devices": { title: "Biometric Devices", subtitle: "Connection status of registered fingerprint readers" },
  "Manage Category": { title: "Manage Category", subtitle: "Add and view member categories" },
};

export default function SettingsPage() {
  const [selectedOption, setSelectedOption] = useState("Member Id Customisation");

  const meta = PANEL_META[selectedOption] ?? { title: selectedOption, subtitle: "" };

  return (
    <div className="relative min-h-screen">
      <div className="header-glow" />
      <NavBar />

      <div className="md:ml-10 md:mr-10 lg:ml-25 lg:mr-25 xl:ml-64 xl:mr-64 pb-32 px-6">
        <div className="pt-3 md:pt-10 lg:pt-10">

          {/* ── Page header ─────────────────────────────────────────────── */}
          <div className="flex items-center gap-3 mb-6 md:mb-8">
            <div className="h-10 w-10 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
              <FiSettings size={18} className="text-white/60" />
            </div>
            <div>
              <h1 className="text-[18px] font-bold text-white leading-tight">Settings</h1>
              <p className="text-[12px] text-white/40 mt-0.5">Manage your gym preferences and automations</p>
            </div>
          </div>

          {/* ── Two-column layout on lg+, stacked on mobile ─────────────── */}
          <div className="lg:flex lg:gap-6 lg:items-start">

            {/* Sidebar ─────────────────────────────────────────────────── */}
            <aside className="lg:w-52 lg:shrink-0 mb-5 lg:mb-0 lg:sticky lg:top-6">
              <div className="lg:rounded-2xl lg:border lg:border-white/10 lg:bg-white/[0.03] lg:p-2">
                <SetttingsOptions
                  selectedOption={selectedOption}
                  onSelect={setSelectedOption}
                />
              </div>
            </aside>

            {/* Content panel ───────────────────────────────────────────── */}
            <div className="flex-1 min-w-0">
              {/* Panel heading (mobile: shown above; desktop: inside the 2nd col) */}
              <div className="mb-4 lg:mb-5">
                <h2 className="text-[16px] font-bold text-white">{meta.title}</h2>
                {meta.subtitle && (
                  <p className="text-[12px] text-white/40 mt-0.5">{meta.subtitle}</p>
                )}
              </div>

              {selectedOption === "Member Id Customisation" && <MemberIdCustomisation />}
              {selectedOption === "Trainer Id Customisation" && <TrainerIdCustomisation />}
              {selectedOption === "Bill No Customisation" && <BillCustomisation />}
              {selectedOption === "WhatsApp Reminders" && <WhatsAppSettings />}
              {selectedOption === "Biometric Devices" && <BiometricDevices />}
              {selectedOption === "Manage Category" && <ManageCategory />}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
