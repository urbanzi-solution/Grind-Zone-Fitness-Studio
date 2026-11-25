// src\components\DashboardExpiringSoon.jsx
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function DashboardExpiringSoon() {
  const router = useRouter();
  const [counts, setCounts] = useState({ alreadyExpired: 0, expiredToday: 0, in1Day: 0, in2Days: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const ac = new AbortController();

    async function load() {
      setLoading(true);
      try {
        const res = await fetch('/api/dashboard_expire_soon_data', { signal: ac.signal });
        if (!res.ok) {
          setCounts({ alreadyExpired: 0, expiredToday: 0, in1Day: 0, in2Days: 0 });
          return;
        }
        const data = await res.json();
        if (!mounted) return;
        setCounts({
          alreadyExpired: Number(data.alreadyExpired || 0),
          expiredToday: Number(data.expiredToday || 0),
          in1Day: Number(data.in1Day || 0),
          in2Days: Number(data.in2Days || 0),
        });
      } catch (err) {
        if (err.name !== 'AbortError') console.error('Failed to load expire soon data', err);
        setCounts({ alreadyExpired: 0, expiredToday: 0, in1Day: 0, in2Days: 0 });
      } finally {
        if (mounted) setLoading(false);
      }
    }

    load();
    return () => {
      mounted = false;
      ac.abort();
    };
  }, []);

  const boxes = [
    { key: 'alreadyExpired', label: 'Already Expired', filter: 'Expired Members' },
    { key: 'expiredToday', label: 'Expired Today', filter: 'Expire Today' },
    { key: 'in1Day', label: '1 Day Left', filter: 'Expire Tomorrow' },
    { key: 'in2Days', label: '2 Days Left', filter: 'Expire in 2 days' },
  ];

  const handleClick = (filter) => {
    const routes = { 
      "Expired Members":"/Members?filter=Expired+Members&sort=desc",
      "Expire Today":"/Members?filter=Expire+Today&sort=desc",
      "Expire Tomorrow":"/Members?filter=Expire+Tomorrow&sort=desc",
      "Expire in 2 days":"/Members?filter=Expire+in+2+days&sort=desc"
    };
    router.push( routes[filter] || "/Members" );
  };

  return (
    <section className="mt-10">
      <h3 className="text-sm text-white/40 mb-4">Expiring Soon</h3>

      <div className="flex gap-4 overflow-x-auto hide-scrollbar">
        {boxes.map((b) => (
          <button
            key={b.key}
            onClick={() => handleClick(b.filter)}
            className="glass rounded-3xl px-6 py-5 min-w-[160px] text-left hover:border-white/20 transition"
          >
            <p className="text-xs text-white/40">{b.label}</p>
            <p className="text-xl font-bold mt-1">{loading ? '—' : counts[b.key]}</p>
          </button>
        ))}
      </div>
    </section>
  );
}
