"use client";

// import { FiMenu, FiBell } from "react-icons/fi";

export default function Header() {
  return (
    <header className="relative z-10 pt-10 px-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-4">
          {/* <button className="w-10 h-10 rounded-xl glass flex items-center justify-center">
            <FiMenu size={20} />
          </button> */}

          <div>
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 bg-orange-500 rounded-full flex items-center justify-center text-[9px] font-bold">
                GSH
              </div>
              <span className="font-bold text-lg">Grind Zone Fitness Studio</span>
            </div>
            <p className="text-xs text-white/40">
              Trivandrum
            </p>
          </div>
        </div>

        {/* <div className="relative">
          <FiBell size={22} />
          <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full border border-black"></span>
        </div> */}
      </div>
    </header>
  );
}
