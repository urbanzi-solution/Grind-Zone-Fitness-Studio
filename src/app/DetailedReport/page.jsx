import NavBar from "@/components/NavBar";
import ReportFilter from "@/components/ReportFilter";
import DetailedTransactions from "@/components/DetailedTransactions";

export default function Report() {
  return (
    <div className="relative min-h-screen">
      <div className="header-glow" />

      <NavBar />

      <div className="md:ml-64 md:mr-64 pb-32 px-6">

        <div className="pt-3 lg:pt-30">
          <ReportFilter />
        </div>

        <DetailedTransactions />

        {/* Add Member Button */}
        <div className="fixed md:absolute bottom-24 md:bottom-10 left-1/2 -translate-x-1/2 ">
          <button className=" bg-[var(--primary)] hover:bg-purple-700 px-8 py-4 rounded-2xl font-bold shadow-[0_10px_40px_-5px_rgba(124,58,237,0.7)]">
            + Add Transaction
          </button>
        </div>
      </div>
    </div>
  );
}