// src\app\Members\page.jsx
"use client";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import NavBar from "@/components/NavBar";
import MemberListFilters from "@/components/MemberListFilters";
import MembersList from "@/components/MembersList";
import AddMemberForm from "@/components/AddMemberForm";
import { useRouter, useSearchParams } from "next/navigation";

export default function Members() {
  return (
    <Suspense fallback={null}>
      <MembersContent />
    </Suspense>
  );
}

function MembersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [members, setMembers] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isAppending, setIsAppending] = useState(false);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const sentinelRef = useRef(null);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState(searchParams.get("search") || "");
  const [isDownloading, setIsDownloading] = useState(false);
  const [selectedFilter,
    setSelectedFilter] = useState(
      searchParams.get("filter")
      || "All Members"
    );
  const [selectedPlan, setSelectedPlan] = useState(
    searchParams.get("plan")
    || ""
  );

  const [selectedCategory, setSelectedCategory] = useState(
    searchParams.get("category")
    || ""
  );

  const [sortOrder,
    setSortOrder] = useState(
      searchParams.get("sort")
      || "desc"
    );

  const [dateFilters,
    setDateFilters] = useState({

      joiningFrom:
        searchParams.get(
          "joiningFrom"
        ) || "",

      joiningTo:
        searchParams.get(
          "joiningTo"
        ) || "",

      expiryFrom:
        searchParams.get(
          "expiryFrom"
        ) || "",

      expiryTo:
        searchParams.get(
          "expiryTo"
        ) || ""
    });

  const lastScrollY = useRef(0);
  const searchTermRef = useRef("");
  const isLoadingRef = useRef(false);
  const hasMoreRef = useRef(true);
  const offsetRef = useRef(0);
  const sortOrderRef = useRef("desc");

  const updateURL =
    (updates = {}) => {

      const params =
        new URLSearchParams();

      const state = {

        filter:
          updates.filter ??
          selectedFilter,

        plan:
          updates.plan ??
          selectedPlan,

        category:
          updates.category ??
          selectedCategory,

        search:
          updates.search ??
          searchTerm,

        sort:
          updates.sort ??
          sortOrder,

        joiningFrom:
          updates.joiningFrom ??
          dateFilters.joiningFrom,

        joiningTo:
          updates.joiningTo ??
          dateFilters.joiningTo,

        expiryFrom:
          updates.expiryFrom ??
          dateFilters.expiryFrom,

        expiryTo:
          updates.expiryTo ??
          dateFilters.expiryTo
      };

      Object.entries(state)
        .forEach(([k, v]) => {

          if (v)
            params.set(k, v);

        });

      router.replace(
        `/Members?${params.toString()
        }`,
        { scroll: false }
      );
    };

  const normalizeMember = (member) => ({
    id: member?.id || member?.memberId || member?.membershipId || member?.membership_id || "",
    memberId: member?.memberId || member?.membershipId || member?.membership_id || member?.id || "",
    name: member?.name || member?.member_name || member?.memberName || "",
    joiningDate: member?.joiningDate || member?.joinDate || member?.joining_date || "",
    status: member?.status || member?.membershipStatus || "Active",
    plans: Array.isArray(member?.plans) ? member.plans : [],
    primaryPlan: member?.primaryPlan,
    totalBalance: Number(member?.totalBalance ?? member?.balance ?? member?.pendingBalance ?? 0),
    avatar: member?.avatar,
  });

  // console.log("members data :", members)

  useEffect(() => {
    searchTermRef.current = searchTerm;
  }, [searchTerm]);

  const fetchMembers = useCallback(
    async (override = {}) => {
      const payload = {
        filter: override.filter ?? selectedFilter,
        selectedPlan: override.selectedPlan ?? selectedPlan,
        selectedCategory: override.selectedCategory ?? selectedCategory,
        joiningFrom: override.joiningFrom ?? dateFilters.joiningFrom,
        joiningTo: override.joiningTo ?? dateFilters.joiningTo,
        expiryFrom: override.expiryFrom ?? dateFilters.expiryFrom,
        expiryTo: override.expiryTo ?? dateFilters.expiryTo,
        searchTerm: override.searchTerm ?? searchTermRef.current,
        sortOrder: override.sortOrder ?? sortOrder,
        limit: override.limit ?? 10,
        offset: override.offset ?? 0,
      };

      const append = Boolean(override.append);

      // Guard: skip append if a fetch is already in progress
      if (append && isLoadingRef.current) return;

      isLoadingRef.current = true;
      setIsLoading(!append);
      setIsAppending(append);
      setError("");

      try {
        const response = await fetch("/api/member_list", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          const errorBody = await response.json().catch(() => ({}));
          throw new Error(errorBody.error || "Unable to load members");
        }

        const data = await response.json();
        const rows = Array.isArray(data.members) ? data.members : [];
        setMembers((prev) => (append ? [...prev, ...rows] : rows));
        if (data.totalCount !== undefined) {
          setTotalCount(data.totalCount);
        }
        if (rows.length < (payload.limit || 10)) {
          hasMoreRef.current = false;
          setHasMore(false);
        } else {
          hasMoreRef.current = true;
          setHasMore(true);
        }
      } catch (err) {
        setError(err.message || "Unable to load members right now.");
        if (!append) setMembers([]);
      } finally {
        isLoadingRef.current = false;
        setIsLoading(false);
        setIsAppending(false);
      }
    },
    [dateFilters.expiryFrom, dateFilters.expiryTo, dateFilters.joiningFrom, dateFilters.joiningTo, selectedFilter, selectedPlan, selectedCategory]
  );

  useEffect(() => {
    // If a dashboard requested a filter, apply it once via sessionStorage
    const stored = (() => {
      try {
        return sessionStorage.getItem("membersInitialFilter");
      } catch (e) {
        return null;
      }
    })();

    // reset pagination
    offsetRef.current = 0;
    setOffset(0);
    hasMoreRef.current = true;
    setHasMore(true);

    if (stored) {
      try {
        sessionStorage.removeItem("membersInitialFilter");
      } catch (e) {
        /* ignore */
      }
      setSelectedFilter(stored);
      fetchMembers({ filter: stored, selectedPlan, selectedCategory, limit: 10, offset: 0, sortOrder });
      return;
    }

    fetchMembers({ limit: 10, offset: 0, sortOrder });
  }, [fetchMembers]);

  // intersection observer to load more when sentinel is visible
  useEffect(() => {
    if (!sentinelRef.current) return;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !isLoadingRef.current && hasMoreRef.current) {
            const next = offsetRef.current + 10;
            offsetRef.current = next;
            setOffset(next);
            fetchMembers({ limit: 10, offset: next, append: true, sortOrder: sortOrderRef.current });
          }
        });
      },
      { root: null, rootMargin: "200px", threshold: 0 }
    );

    obs.observe(sentinelRef.current);
    return () => obs.disconnect();
  }, [fetchMembers]);

  const handleSaveMember = (payload) => {
    const normalized = normalizeMember(payload);
    setMembers((prev) => {
      const filtered = prev.filter(
        (m) => (m.memberId || m.id || "") !== (normalized.memberId || normalized.id || "")
      );
      return [normalized, ...filtered];
    });
    fetchMembers();
    setIsFormOpen(false);
  };

  const handleFilterChange =
    (filter) => {

      setSelectedFilter(
        filter
      );

      updateURL({
        filter
      });

      fetchMembers({
        filter,
        selectedPlan
      });

    };

  const handlePlanSelect = (planName) => {
    updateURL({
      filter: "Select Plan",
      plan: planName
    });
    setSelectedPlan(planName || "");
    setSelectedFilter(planName ? "Select Plan" : "All Members");
    fetchMembers({ filter: planName ? "Select Plan" : "All Members", selectedPlan: planName, sortOrder });
  };

  const handleCategorySelect = (categoryName) => {
    updateURL({
      filter: "Select Category",
      category: categoryName
    });
    setSelectedCategory(categoryName || "");
    setSelectedFilter(categoryName ? "Select Category" : "All Members");
    fetchMembers({ filter: categoryName ? "Select Category" : "All Members", selectedCategory: categoryName, sortOrder });
  };

  const handleResetFilters = () => {
    router.replace(
      "/Members"
    );
    const clearedDates = { joiningFrom: "", joiningTo: "", expiryFrom: "", expiryTo: "" };
    setSelectedFilter("All Members");
    setSelectedPlan("");
    setSelectedCategory("");
    setDateFilters(clearedDates);
    setSearchTerm("");
    searchTermRef.current = "";
    fetchMembers({
      filter: "All Members",
      ...clearedDates,
      searchTerm: "",
      sortOrder,
    });
  };

  const handleDateChange = (field, value) => {
    setDateFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleSearch = () => {

    searchTermRef.current =
      searchTerm;

    updateURL({

      search:
        searchTerm,

      joiningFrom:
        dateFilters.joiningFrom,

      joiningTo:
        dateFilters.joiningTo,

      expiryFrom:
        dateFilters.expiryFrom,

      expiryTo:
        dateFilters.expiryTo

    });

    fetchMembers({

      searchTerm,

      joiningFrom:
        dateFilters.joiningFrom,

      joiningTo:
        dateFilters.joiningTo,

      expiryFrom:
        dateFilters.expiryFrom,

      expiryTo:
        dateFilters.expiryTo,

      sortOrder

    });

  };

  const handleSortChange = (nextOrder) => {
    const order = nextOrder || "desc";
    updateURL({
      sort: order
    });
    setSortOrder(order);
    sortOrderRef.current = order;
    // reload from start with new order
    offsetRef.current = 0;
    setOffset(0);
    hasMoreRef.current = true;
    setHasMore(true);
    fetchMembers({ limit: 10, offset: 0, sortOrder: order });
  };

  const handleDownload = async () => {
    try {
      setIsDownloading(true);
      setError("");

      const payload = {
        filter: selectedFilter,
        selectedPlan: selectedPlan,
        selectedCategory: selectedCategory,
        joiningFrom: dateFilters.joiningFrom,
        joiningTo: dateFilters.joiningTo,
        expiryFrom: dateFilters.expiryFrom,
        expiryTo: dateFilters.expiryTo,
        searchTerm: searchTermRef.current,
      };

      const response = await fetch("/api/download_member_list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        throw new Error(errorBody.error || "Unable to download members");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "members-report.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || "Unable to download members");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="relative min-h-screen">
      <div className="header-glow" />

      <NavBar />

      {/* <div className="md:ml-64 md:mr-64 pb-32 px-6"> */}
      <div className="md:ml-10 md:mr-10 lg:ml-25 lg:mr-25 xl:ml-64 xl:mr-64 pb-32 px-6">

        <div className="pt-3 md:pt-10 lg:pt-10">
          <MemberListFilters
            totalCount={totalCount}
            selectedFilter={selectedFilter}
            selectedPlan={selectedPlan}
            onPlanSelect={handlePlanSelect}
            selectedCategory={selectedCategory}
            onCategorySelect={handleCategorySelect}
            onFilterSelect={handleFilterChange}
            onSearch={(term) => {

              const nextTerm =
                term ?? "";

              setSearchTerm(
                nextTerm
              );

              searchTermRef.current =
                nextTerm;

              handleSearch();

            }}
            searchTerm={searchTerm}
            onSearchTermChange={setSearchTerm}
            onResetFilters={handleResetFilters}
            onDownload={handleDownload}
            isDownloading={isDownloading}
            joiningFrom={dateFilters.joiningFrom}
            joiningTo={dateFilters.joiningTo}
            expiryFrom={dateFilters.expiryFrom}
            expiryTo={dateFilters.expiryTo}
            onDateChange={handleDateChange}
            onSortChange={handleSortChange}
            sortOrder={sortOrder}
          />
        </div>

        {/* Add Member Button */}
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-[99998]">
          <button
            className="bg-[var(--primary)] hover:bg-purple-700 px-8 py-4 rounded-2xl font-bold shadow-[0_10px_40px_-5px_rgba(124,58,237,0.7)]"
            onClick={() => setIsFormOpen(true)}
          >
            + Add Member
          </button>
        </div>

        <div className="relative z-50">
          <MembersList
            members={members}
            isLoading={isLoading && members.length === 0}
            isRefreshing={isLoading && members.length > 0}
            isAppending={isAppending}
            error={error}
            sortOrder={sortOrder}
          />
          <div ref={sentinelRef} />
        </div>
      </div>

      <AddMemberForm
        open={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSave={handleSaveMember}
      />
    </div>
  );
}