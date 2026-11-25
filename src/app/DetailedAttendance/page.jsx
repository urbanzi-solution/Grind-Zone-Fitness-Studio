"use client";
import { useState } from "react";
import NavBar from "@/components/NavBar";
import DetailedAttendanceTable from "@/components/DetailedAttendanceTable";
import DetailedAttendanceTableFilter from "@/components/DetailedAttendanceTableFilter";

export default function DetailedAttendance() {
  const [activeTab, setActiveTab] = useState("general");
  const [fromDate, setFromDate] = useState("2024-05-10");
  const [toDate, setToDate] = useState("2024-05-15");
  const [selectedTrainer, setSelectedTrainer] = useState("all");
  const [timeFrom, setTimeFrom] = useState("");
  const [timeTo, setTimeTo] = useState("");
  const [statusFilters, setStatusFilters] = useState([]);

  const handleDownload = () => {
    // Replace with real export logic when available.
    console.log("Download attendance clicked");
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0b0b0e]">
      <div className="header-glow" />
      < NavBar />

      <div className="relative mx-auto max-w-2xl px-5 pb-28 pt-5 lg:pt-30 md:px-0">
        <div className="space-y-4">
          <DetailedAttendanceTableFilter
            activeTab={activeTab}
            onTabChange={setActiveTab}
            fromDate={fromDate}
            toDate={toDate}
            onFromDateChange={setFromDate}
            onToDateChange={setToDate}
            timeFrom={timeFrom}
            timeTo={timeTo}
            onTimeFromChange={setTimeFrom}
            onTimeToChange={setTimeTo}
            statusFilters={statusFilters}
            onStatusFiltersChange={setStatusFilters}
            selectedTrainer={selectedTrainer}
            onTrainerChange={setSelectedTrainer}
            onDownload={handleDownload}
          />
          <DetailedAttendanceTable
            activeTab={activeTab}
            fromDate={fromDate}
            toDate={toDate}
            timeFrom={timeFrom}
            timeTo={timeTo}
            selectedTrainer={selectedTrainer}
            statusFilters={statusFilters}
          />
        </div>
      </div>
    </div>
  );
}