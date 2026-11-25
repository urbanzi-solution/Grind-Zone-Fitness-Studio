// src\components\ReportGraph.jsx
"use client";
import React, { useMemo, useState } from 'react';
import { FiFilter, FiSearch } from 'react-icons/fi';

const ranges = [
  { key: "all", label: "All Data" },
  { key: "7", label: "7 Days" },
  { key: "30", label: "30 Days" },
  { key: "60", label: "60 Days" },
  { key: "90", label: "90 Days" },
  { key: "year", label: "This Year" }
];

const dataSets = {
  all: [
    { label: "Jan", value: 40 },
    { label: "Feb", value: 55 },
    { label: "Mar", value: 70 },
    { label: "Apr", value: 85 },
    { label: "May", value: 95 },
    { label: "Jun", value: 110 },
    { label: "Jul", value: 125 },
    { label: "Aug", value: 130 },
    { label: "Sep", value: 140 },
    { label: "Oct", value: 150 },
    { label: "Nov", value: 160 },
    { label: "Dec", value: 180 }
  ],
  "7": [
    { label: "Day -6", value: 78 },
    { label: "Day -5", value: 82 },
    { label: "Day -4", value: 85 },
    { label: "Day -3", value: 90 },
    { label: "Day -2", value: 96 },
    { label: "Day -1", value: 102 },
    { label: "Today", value: 110 }
  ],
  "30": [
    { label: "Nov 5", value: 82 },
    { label: "Nov 10", value: 88 },
    { label: "Nov 15", value: 95 },
    { label: "Nov 20", value: 104 },
    { label: "Nov 25", value: 110 },
    { label: "Nov 30", value: 135 }
  ],
  "60": [
    { label: "Oct 1", value: 60 },
    { label: "Oct 15", value: 78 },
    { label: "Nov 1", value: 90 },
    { label: "Nov 15", value: 106 },
    { label: "Nov 30", value: 135 }
  ],
  "90": [
    { label: "Sep", value: 48 },
    { label: "Oct", value: 72 },
    { label: "Nov", value: 95 },
    { label: "Dec", value: 140 }
  ],
  year: [
    { label: "Q1", value: 210 },
    { label: "Q2", value: 240 },
    { label: "Q3", value: 280 },
    { label: "Q4", value: 360 }
  ]
};

function buildPath(points, viewWidth, viewHeight, padX, padY) {
  const values = points.map((p) => p.value);
  const maxVal = Math.max(...values, 1);
  const plotWidth = viewWidth - padX * 2;
  const plotHeight = viewHeight - padY * 2;

  const coords = points.map((p, idx) => {
    const x = padX + (idx / Math.max(points.length - 1, 1)) * plotWidth;
    const y = viewHeight - padY - (p.value / maxVal) * plotHeight;
    return { x, y };
  });

  if (!coords.length) return '';
  const start = coords[0];
  const segments = coords.slice(1).map((pt) => `L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`);
  return [`M ${start.x.toFixed(1)} ${start.y.toFixed(1)}`, ...segments].join(' ');
}

const ReportGraph = ({ onDateSearch, onFilterChange, initialFilter }) => {
  const [range, setRange] = useState(initialFilter?.range || ranges[0].key);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [fromDate, setFromDate] = useState(initialFilter?.fromDate || "");
  const [toDate, setToDate] = useState(initialFilter?.toDate || "");
  const viewWidth = 620;
  const viewHeight = 280;
  const padX = 32;
  const padY = 28;

  const handleDateSearch = () => {
    const payload = { range, fromDate, toDate };
    onDateSearch?.(payload);
    onFilterChange?.(payload);
  };

  const activePoints = dataSets[range] ?? [];

  const pathData = useMemo(
    () => buildPath(activePoints, viewWidth, viewHeight, padX, padY),
    [activePoints, viewWidth, viewHeight, padX, padY]
  );

  const gradientId = `report-graph-gradient-${range}`;

  return (
    <div className="mt-8 rounded-3xl border border-white/10 bg-white/[0.02] backdrop-blur-2xl shadow-[0_0_20px_rgba(124,58,237,0.12)] p-5">
      <div className="mb-4">
        <div className="text-sm text-white/70">Revenue Trends</div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="flex-1 overflow-x-auto hide-scrollbar">
            <div className="flex items-center gap-2 min-w-max pr-2">
              {ranges.map((r) => {
                const isActive = r.key === range;
                return (
                  <button
                    key={r.key}
                    onClick={() => {
                      setRange(r.key);
                      onFilterChange?.({ range: r.key });
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors border ${isActive
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-[0_10px_30px_-12px_rgba(124,58,237,0.8)]'
                      : 'bg-white/5 text-white/70 border-white/10 hover:bg-white/8'
                      }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setFiltersExpanded((p) => !p)}
              className={`h-9 w-9 rounded-2xl bg-white/5 border border-white/10 text-white/80 hover:text-white hover:bg-white/10 transition-colors flex items-center justify-center`}
              aria-expanded={filtersExpanded}
              aria-label="Expand filters"
            >
              <FiFilter size={16} />
            </button>

            <div
              className={`absolute right-0 mt-2 w-[320px] origin-top transition-all duration-200 ${filtersExpanded ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none'
                }`}
            >
              <div className="glass rounded-2xl border border-white/10 p-3 backdrop-blur-xl shadow-[0_20px_60px_-25px_rgba(0,0,0,0.7)]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="text-[11px] text-white/60 font-semibold space-y-2">
                    <span>Date From</span>
                    <input
                      type="date"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-white text-sm focus:outline-none focus:border-[var(--primary)]"
                    />
                  </label>
                  <label className="text-[11px] text-white/60 font-semibold space-y-2">
                    <span>Date To</span>
                    <input
                      type="date"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-white text-sm focus:outline-none focus:border-[var(--primary)]"
                    />
                  </label>
                </div>
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={handleDateSearch}
                    className="w-full rounded-xl bg-[var(--primary)]/80 hover:bg-[var(--primary)] text-white text-sm font-semibold px-4 py-2 border border-[var(--primary)]/40 transition-colors shadow-[0_10px_30px_-18px_rgba(124,58,237,0.8)]"
                    aria-label="Search by date"
                  >
                    <div className="flex items-center justify-center gap-2">
                      <FiSearch size={16} />
                      <span>Search</span>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          </div>


        </div>
      </div>

      <div className="rounded-2xl bg-white/[0.01] border border-white/10 overflow-hidden px-4 py-4">
        <svg
          viewBox={`0 0 ${viewWidth} ${viewHeight}`}
          role="img"
          aria-label={`Revenue graph for ${range}`}
          className="w-full h-64"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.45" />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="report-graph-bg" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="rgba(255,255,255,0.06)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.01)" />
            </linearGradient>
          </defs>

          <rect x="0" y="0" width="100%" height="100%" fill="url(#report-graph-bg)" opacity="0.65" />

          {pathData && (
            <>
              <path
                d={`${pathData} V ${viewHeight - padY} H ${padX} Z`}
                fill={`url(#${gradientId})`}
                className="transition-opacity duration-300"
              />
              <path
                d={pathData}
                fill="none"
                stroke="var(--primary-light)"
                strokeWidth="4"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </>
          )}
        </svg>

        <div className="mt-3 flex justify-between text-[11px] text-white/60 gap-2">
          {activePoints.map((p) => (
            <span key={p.label} className="truncate">
              {p.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ReportGraph;
