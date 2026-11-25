//src\app\Trainers\page.jsx
"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import NavBar from "@/components/NavBar";
import TrainerListFilters from "@/components/TrainerListFilters";
import TrainersList from "@/components/TrainersList";
import AddTrainerForm from "@/components/AddTrainerForm";

export default function Trainers() {
  return (
    <Suspense fallback={null}>
      <TrainersContent />
    </Suspense>
  );
}

function TrainersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const lastScrollY = useRef(0);

  const [selectedFilter, setSelectedFilter] = useState(searchParams.get( "filter" ) || "All Trainers");
  const [searchTerm, setSearchTerm] = useState("");
  const [joiningFrom, setJoiningFrom] = useState(searchParams.get( "joiningFrom" ) || "");
  const [joiningTo,setJoiningTo] =useState(searchParams.get( "joiningTo" ) || "");
  const [sortOrder, setSortOrder] = useState("desc");

  const [trainers, setTrainers] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isAppending, setIsAppending] = useState(false);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const sentinelRef = useRef(null);
  const [error, setError] = useState("");

  const updateURL = (updates={})=>{

    const params =
    new URLSearchParams();
    const filter = updates.filter ?? selectedFilter;

    const allowed = ["Male", "Female", "Blacklisted"];
    if(allowed.includes(filter)){
      params.set( "filter", filter );
    }

    const jf = updates.joiningFrom ?? joiningFrom;

    const jt = updates.joiningTo ?? joiningTo;

    if(jf){
      params.set( "joiningFrom", jf );
    }

    if(jt){
      params.set(  "joiningTo", jt);
    }
    router.replace( `/Trainers?${ params.toString() }`, {scroll:false} );
  };

  const normalizeTrainer = (trainer) => ({
    id: trainer?.id || trainer?.trainerId || trainer?.trainer_id || trainer?.memberId || "",
    trainerId: trainer?.trainerId || trainer?.trainer_id || trainer?.memberId || trainer?.id || "",
    trainerName: trainer?.trainerName || trainer?.trainer_name || trainer?.name || "",
    joiningDate: trainer?.joiningDate || trainer?.joinDate || trainer?.joining_date || "",
    gender: trainer?.gender || "",
    activeClients: trainer?.activeClients || trainer?.clientCount || trainer?.clients || 0,
    avatar: trainer?.avatar,
  });

  const fetchTrainers = async (overrides = {}) => {
    const payload = {
      filter: overrides.filter ?? selectedFilter,
      searchTerm: overrides.searchTerm ?? searchTerm,
      joiningFrom: overrides.joiningFrom ?? joiningFrom,
      joiningTo: overrides.joiningTo ?? joiningTo,
      sortOrder: overrides.sortOrder ?? sortOrder,
      limit: overrides.limit ?? 10,
      offset: overrides.offset ?? 0,
    };

    const append = Boolean(overrides.append);

    setIsLoading(!append);
    setIsAppending(append);
    setError("");

    try {
      const res = await fetch("/api/trainer_list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const msg = await res.json().catch(() => ({}));
        throw new Error(msg?.error || "Unable to fetch trainers");
      }

      const data = await res.json();
      const rows = Array.isArray(data?.trainers) ? data.trainers : [];
      setTrainers((prev) => {
        if (!append) return rows;

        const merged = [...prev, ...rows];
        const seen = new Set();

        return merged.filter((trainer) => {
          const key = String(trainer?.trainerId || trainer?.id || "");
          if (!key) return true;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      });
      if (rows.length < (payload.limit || 10)) setHasMore(false);
      else setHasMore(true);
    } catch (err) {
      console.error("trainer fetch failed", err);
      setError(err.message || "Unable to fetch trainers");
    } finally {
      setIsLoading(false);
      setIsAppending(false);
    }
  };

  useEffect(() => {
    // initial load
    setOffset(0);
    setHasMore(true);
    fetchTrainers({ limit: 10, offset: 0, sortOrder });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // intersection observer to load more trainers when reaching bottom
  useEffect(() => {
    if (!sentinelRef.current) return;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !isLoading && hasMore) {
            const next = offset + 10;
            setOffset(next);
            fetchTrainers({ limit: 10, offset: next, append: true, sortOrder });
          }
        });
      },
      { root: null, rootMargin: "200px", threshold: 0 }
    );

    obs.observe(sentinelRef.current);
    return () => obs.disconnect();
  }, [sentinelRef.current, isLoading, hasMore, offset]);

  const handleSaveTrainer = (payload) => {
    const normalized = normalizeTrainer(payload);
    setTrainers((prev) => {
      const filtered = prev.filter(
        (t) => (t.trainerId || t.id || "") !== (normalized.trainerId || normalized.id || "")
      );
      return [normalized, ...filtered];
    });
    fetchTrainers();
    setIsFormOpen(false);
  };

  const handleFilterSelect = (filterValue)=>{

    setSelectedFilter(filterValue);
    updateURL({filter:filterValue});
    setOffset(0);
    setHasMore(true);
    fetchTrainers({ filter:filterValue, limit:10, offset:0, sortOrder});

  };

  const handleDateChange = (field, value) => {
    if (field === "joiningFrom") setJoiningFrom(value);
    if (field === "joiningTo") setJoiningTo(value);
  };

  const handleSearch = () => {
    updateURL({joiningFrom, joiningTo});
    setOffset(0);
    setHasMore(true);
    fetchTrainers({ joiningFrom, joiningTo, limit: 10, offset: 0, sortOrder });
  };

  const handleReset = () => {
    router.replace("/Trainers", {scroll:false});
    setSelectedFilter("All Trainers");
    setSearchTerm("");
    setJoiningFrom("");
    setJoiningTo("");
    setOffset(0);
    setHasMore(true);
    fetchTrainers({ filter: "All Trainers", searchTerm: "", joiningFrom: "", joiningTo: "", limit: 10, offset: 0, sortOrder });
  };

  const handleSortChange = (nextOrder) => {
    setSortOrder(nextOrder || "desc");
    // reload from start with new order
    setOffset(0);
    setHasMore(true);
    fetchTrainers({ limit: 10, offset: 0, sortOrder: nextOrder });
  };

  return (
    <div className="relative min-h-screen">
      <div className="header-glow" />

      <NavBar />

      {/* <div className="md:ml-64 md:mr-64 pb-32 px-6"> */}
      <div className="md:ml-10 md:mr-10 lg:ml-25 lg:mr-25 xl:ml-64 xl:mr-64 pb-32 px-6">
        <div className="pt-3 md:pt-10 lg:pt-10">
          <TrainerListFilters
            selectedFilter={selectedFilter}
            onFilterSelect={handleFilterSelect}
            searchTerm={searchTerm}
            onSearchTermChange={setSearchTerm}
            onSearch={handleSearch}
            onResetFilters={handleReset}
            joiningFrom={joiningFrom}
            joiningTo={joiningTo}
            onDateChange={handleDateChange}
            onSortChange={handleSortChange}
            sortOrder={sortOrder}
          />
        </div>

        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-[99998]">
          <button
            className=" bg-[var(--primary)] hover:bg-purple-700 px-8 py-4 rounded-2xl font-bold shadow-[0_10px_40px_-5px_rgba(124,58,237,0.7)]"
            onClick={() => setIsFormOpen(true)}
          >
            + Add Trainer
          </button>
        </div>

        <div className="relative z-50">
          <TrainersList trainers={trainers} isLoading={isLoading} isAppending={isAppending} error={error} sortOrder={sortOrder} />
          <div ref={sentinelRef} />
        </div>
      </div>
      <AddTrainerForm
        open={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSave={handleSaveTrainer}
      />
    </div>
  );
}