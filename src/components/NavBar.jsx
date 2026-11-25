"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { FiHome, FiFileText, FiUsers, FiClipboard, FiUser, FiSettings } from "react-icons/fi";



const items = [
  { label: "Home", icon: FiHome, href: "/Dashboard" },
  { label: "Members", icon: FiUsers, href: "/Members" },
  { label: "Staffs", icon: FiUser, href: "/Trainers" },
  { label: "Plans", icon: FiClipboard, href: "/Plans" },
  { label: "Report", icon: FiFileText, href: "/Report" },
];

export default function NavBar() {
  const pathname = usePathname();
  const [userRole, setUserRole] = useState(null);

  useEffect(() => {
    const fetchUserRole = async () => {
      try {
        const res = await fetch('/api/auth/me');
        if (res.ok) {
          const data = await res.json();
          setUserRole(data.user_role);
        }
      } catch (error) {
        console.error("Error fetching user role:", error);
      }
    };
    fetchUserRole();
  }, []);

  const visibleItems = items.filter((item) => {
    if (item.label === "Report" && userRole === "user") {
      return false;
    }
    return true;
  });

  return (
    // <div className="pointer-events-none fixed inset-x-0 bottom-4 md:top-4 md:bottom-auto flex justify-center z-10">
    // <div
    //   className={`
    //     pointer-events-none fixed inset-x-0 bottom-4 z-10 flex justify-center
    //     transition-transform duration-300 ease-out
    //     md:top-4 md:bottom-auto md:translate-y-0
    //     ${hidden ? "translate-y-32 md:translate-y-0" : "translate-y-0"}
    //   `}
    // > 
    <div
      className={`
        pointer-events-none fixed inset-x-0 z-[99999] flex justify-center
        bottom-4
        transition-transform duration-300 ease-out will-change-transform
        translate-y-0
      `}
    >
      <nav className="glass-navbar pointer-events-auto flex items-center gap-6 rounded-2xl px-6 py-3 shadow-2xl border border-white/10 bg-black/50">
        {visibleItems.map((item) => (
          <NavItem key={item.label} {...item} pathname={pathname} />
        ))}
      </nav>
    </div>
  );
}

function NavItem({ icon: Icon, label, href, pathname, active }) {
  const normalizedPath = pathname?.toLowerCase() || "";
  const normalizedHref = href?.toLowerCase() || "";
  const isActive = normalizedHref
    ? normalizedPath === normalizedHref || normalizedPath.startsWith(`${normalizedHref}/`)
    : Boolean(active);

  const className = `group relative flex flex-col items-center gap-1 text-[11px] font-medium transition-colors duration-150 ${isActive ? "text-[#7c3aed]" : "text-white/45 hover:text-white/80"
    }`;

  const inner = (
    <>
      <span
        className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors duration-150 ${isActive
          ? "bg-gradient-to-b from-white/10 to-white/5 shadow-[0_8px_30px_-12px_rgba(124,58,237,0.8)]"
          : "group-hover:bg-white/5"
          }`}
      >
        <Icon size={22} />
      </span>
      {label}
    </>
  );

  return href ? (
    <Link href={href} className={className}>
      {inner}
    </Link>
  ) : (
    <button type="button" className={className}>
      {inner}
    </button>
  );
}
