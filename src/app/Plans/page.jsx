// src\app\Plans\page.jsx
"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import NavBar from "@/components/NavBar";
import PlanFilters from "@/components/PlanFilters";
import PlanList from "@/components/PlanList";
import AddPlanForm from "@/components/AddPlanForm";

export default function Plans() {
  return (
    <Suspense fallback={null}>
      <PlansContent />
    </Suspense>
  );
}

function PlansContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const lastScrollY = useRef(0);

  const [editingPlan, setEditingPlan] = useState(null);

  const [selectedFilter, setSelectedFilter] = useState(searchParams.get("filter") || "All Plans");
  const [searchTerm, setSearchTerm] = useState(searchParams.get("search") || "");
  const [sortOrder, setSortOrder] = useState(searchParams.get("sort") || "desc");

  const [plans, setPlans] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isAppending, setIsAppending] = useState(false);
  const [error, setError] = useState("");

  const updateURL = (updates = {}) => {
    const params =
      new URLSearchParams();
    const filter = updates.filter ?? selectedFilter;
    const allowed = ["Active Plans", "Inactive Plans"];
    if (allowed.includes(filter)) {

      params.set("filter", filter);
    }
    const search = updates.search ?? searchTerm;
    if (search) {
      params.set("search", search);
    }
    const sort = updates.sort ?? sortOrder;
    if (sort) {
      params.set("sort", sort);
    }
    router.replace(`/Plans?${params.toString()}`, { scroll: false });
  };

  const fetchPlans = async (overrides = {}) => {
    const append = Boolean(overrides.append);
    const payload = {
      filter: selectedFilter,
      searchTerm,
      sortOrder: overrides.sortOrder ?? sortOrder,
      ...overrides,
    };

    setIsLoading(!append);
    setIsAppending(append);
    setError("");

    try {
      const res = await fetch("/api/plan_list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const msg = await res.json().catch(() => ({}));
        throw new Error(msg?.error || "Unable to fetch plans");
      }

      const data = await res.json();
      setPlans(Array.isArray(data?.plans) ? data.plans : []);
    } catch (err) {
      console.error("plan fetch failed", err);
      setError(err.message || "Unable to fetch plans");
    } finally {
      setIsLoading(false);
      setIsAppending(false);
    }
  };

  useEffect(() => {
    fetchPlans({ sortOrder });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSavePlan = (payload) => {
    // TODO: replace with real submission logic or API call
    console.log("Plan saved", payload);
    setIsFormOpen(false);
    setEditingPlan(null);
    fetchPlans();
  };

  const handleFilterSelect = (filterValue) => {
    setSelectedFilter(filterValue);
    updateURL({ filter: filterValue });
    fetchPlans({ filter: filterValue, sortOrder });
  };

  const handleSearch = () => {
    updateURL({ search: searchTerm });
    fetchPlans({ searchTerm, sortOrder });
  };

  const handleReset = () => {
    router.replace("/Plans", { scroll: false });
    setSelectedFilter("All Plans");
    setSearchTerm("");
    fetchPlans({ filter: "All Plans", searchTerm: "", sortOrder });
  };

  const handleSortChange = (nextOrder) => {
    const order = nextOrder || "desc";
    setSortOrder(order);
    updateURL({ sort: order });
    fetchPlans({ sortOrder: order });
  };

  const handleEditPlan = (plan) => {
    setEditingPlan(plan);
    setIsFormOpen(true);
  };

  return (
    <div className="relative min-h-screen">
      <div className="header-glow" />

      <NavBar />

      {/* <div className="md:ml-64 md:mr-64 pb-32 px-6"> */}
      <div className="md:ml-10 md:mr-10 lg:ml-25 lg:mr-25 xl:ml-64 xl:mr-64 pb-32 px-6">

        <div className="pt-3 md:pt-10 lg:pt-10">
          <PlanFilters
            selectedFilter={selectedFilter}
            onFilterSelect={handleFilterSelect}
            searchTerm={searchTerm}
            onSearchTermChange={setSearchTerm}
            onSearch={handleSearch}
            onResetFilters={handleReset}
            onSortChange={handleSortChange}
            sortOrder={sortOrder}
          />
        </div>

        {/* Add Plan Button */}
        <div className="fixed z-[99999] bottom-28 md:bottom-28 left-1/2 -translate-x-1/2 z-50">
          <button
            className=" bg-[var(--primary)] hover:bg-purple-700 px-8 py-4 rounded-2xl font-bold shadow-[0_10px_40px_-5px_rgba(124,58,237,0.7)]"
            onClick={() => setIsFormOpen(true)}
          >
            + Add Plan
          </button>
        </div>

        <div className="relative z-50">
          <PlanList plans={plans} isLoading={isLoading} isAppending={isAppending} error={error} onEdit={handleEditPlan} sortOrder={sortOrder} />
        </div>
      </div>

      <AddPlanForm
        open={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingPlan(null);
        }}
        onSave={(payload) => {
          handleSavePlan(payload);
        }}
        initialData={editingPlan}
        isEdit={Boolean(editingPlan)}
      />

    </div>
  );
}