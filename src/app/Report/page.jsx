// src\app\Report\page.jsx
"use client";
import React, { useEffect, useState, useCallback, Suspense } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import NavBar from "@/components/NavBar";
import ReportStatCard from "@/components/ReportStatCards";
import ReportGraph from "@/components/ReportGraph";
import ReportFilter from "@/components/ReportFilter";
import ReportTransactions from "@/components/ReportTransactions";

// ---------- URL ↔ state helpers ----------

function buildParams(graphFilter, listFilter, sortOrder) {
  const p = new URLSearchParams();
  // graph (ReportGraph) params — namespaced to avoid collisions with list dates
  if (graphFilter?.range && graphFilter.range !== "all") p.set("range", graphFilter.range);
  if (graphFilter?.fromDate) p.set("gFrom", graphFilter.fromDate);
  if (graphFilter?.toDate) p.set("gTo", graphFilter.toDate);
  // list (ReportFilter) params
  if (listFilter?.type && listFilter.type !== "all") p.set("type", listFilter.type);
  if (listFilter?.payment_method) p.set("pm", listFilter.payment_method);
  if (listFilter?.fromDate) p.set("from", listFilter.fromDate);
  if (listFilter?.toDate) p.set("to", listFilter.toDate);
  if (listFilter?.searchTerm) p.set("q", listFilter.searchTerm);
  // shared
  if (sortOrder && sortOrder !== "desc") p.set("sort", sortOrder);
  return p.toString();
}

function parseParams(searchParams) {
  const graphFilter = {
    range: searchParams.get("range") || "all",
    fromDate: searchParams.get("gFrom") || null,
    toDate: searchParams.get("gTo") || null,
  };
  const listFilter = {
    type: searchParams.get("type") || "all",
    payment_method: searchParams.get("pm") || null,
    fromDate: searchParams.get("from") || null,
    toDate: searchParams.get("to") || null,
    searchTerm: searchParams.get("q") || null,
  };
  const sortOrder = searchParams.get("sort") || "desc";
  return { graphFilter, listFilter, sortOrder };
}

// Produces the single merged object consumed by ReportTransactions, ReportFilter & fetchStats
function mergeFilters(graphFilter, listFilter, sortOrder) {
  return {
    ...listFilter,
    range: graphFilter.range,
    gFromDate: graphFilter.fromDate,
    gToDate: graphFilter.toDate,
    sortOrder,
  };
}

// ---------- Inner page (useSearchParams requires Suspense boundary) ----------

function ReportPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const { graphFilter: initGraph, listFilter: initList, sortOrder: initSort } =
    parseParams(searchParams);

  const [graphFilter, setGraphFilter] = useState(initGraph);
  const [listFilter, setListFilter] = useState(initList);
  const [sortOrder, setSortOrder] = useState(initSort);
  const [stats, setStats] = useState(null);

  // Derived — recomputed every render (cheap)
  const reportFilter = mergeFilters(graphFilter, listFilter, sortOrder);

  const pushUrl = useCallback(
    (graph, list, sort) => {
      const qs = buildParams(graph, list, sort);
      router.push(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
    },
    [router, pathname]
  );

  const fetchStats = useCallback(async (filter = { range: "all" }) => {
    try {
      const res = await fetch("/api/fetch_report_stat_card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(filter),
      });
      const json = await res.json();
      if (res.ok) setStats(json);
      else console.error("fetch stats error", json);
    } catch (err) {
      console.error("fetch stats error", err);
    }
  }, []);

  // Honour any filter already baked into the URL on first load
  useEffect(() => {
    fetchStats({ range: initGraph.range, fromDate: initGraph.fromDate, toDate: initGraph.toDate });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Detect source by payload shape:
  //   ReportGraph  → always carries "range"
  //   ReportFilter → always carries "type"
  const handleFilter = useCallback(
    (payload) => {
      if (!payload) return;

      if ("range" in payload) {
        // ── ReportGraph fired ──────────────────────────────────────────
        const nextGraph = {
          range: payload.range ?? "all",
          fromDate: payload.fromDate ?? null,
          toDate: payload.toDate ?? null,
        };
        setGraphFilter(nextGraph);
        fetchStats({ range: nextGraph.range, fromDate: nextGraph.fromDate, toDate: nextGraph.toDate });
        pushUrl(nextGraph, listFilter, sortOrder);   // keep listFilter intact
      } else {
        // ── ReportFilter fired ────────────────────────────────────────
        const nextList = {
          type: payload.type ?? "all",
          payment_method: payload.payment_method ?? null,
          fromDate: payload.fromDate ?? null,
          toDate: payload.toDate ?? null,
          searchTerm: payload.searchTerm ?? null,
        };
        setListFilter(nextList);
        pushUrl(graphFilter, nextList, sortOrder);   // keep graphFilter intact
      }
    },
    [graphFilter, listFilter, sortOrder, fetchStats, pushUrl]
  );

  const handleSortChange = useCallback(
    (nextOrder) => {
      const order = nextOrder || "desc";
      setSortOrder(order);
      pushUrl(graphFilter, listFilter, order);
    },
    [graphFilter, listFilter, pushUrl]
  );

  return (
    <div className="relative min-h-screen">
      <div className="header-glow" />
      <NavBar />
      <div className="md:ml-10 md:mr-10 lg:ml-25 lg:mr-25 xl:ml-64 xl:mr-64 pb-32 px-6">
        <div className="pt-3 md:pt-10 lg:pt-10">
          <ReportStatCard data={stats} />
        </div>
        <ReportGraph onFilterChange={handleFilter} onDateSearch={handleFilter} initialFilter={graphFilter} />
        <div className="pt-3">
          <ReportFilter
            reportGraphFilter={reportFilter}
            onFilterChange={handleFilter}
            onSearch={handleFilter}
            onSortChange={handleSortChange}
            sortOrder={sortOrder}
            initialFilter={listFilter}
          />
        </div>
        <ReportTransactions filter={reportFilter} />
      </div>
    </div>
  );
}

// ---------- Export ----------

export default function Report() {
  return (
    <Suspense>
      <ReportPage />
    </Suspense>
  );
}