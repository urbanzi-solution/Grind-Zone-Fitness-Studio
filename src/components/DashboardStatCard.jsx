//src\components\DashboardStatCard.jsx
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { MdPeople, MdAccountBalanceWallet, MdAttachMoney, MdMonetizationOn } from 'react-icons/md';

const StatCard = ({ title, value, icon: Icon, variant = 'default' }) => {
  const variants = {
    primary: {
      container: 'bg-gradient-to-br from-[#3b177d]/90 to-[#1e1b4b]/90 border-white/15 shadow-[0_0_20px_rgba(124,58,237,0.15)]',
      iconBg: 'bg-white/10 backdrop-blur-sm',
      iconColor: 'text-white/80',
      textColor: 'text-white/60',
      valueColor: 'text-white',
      waveColor: '#7C3AED',
      waveOpacity: '0.25',
      wavePath: 'M0,160L48,176C96,192,192,224,288,213.3C384,203,480,149,576,149.3C672,149,768,203,864,224C960,245,1056,235,1152,208C1248,181,1344,139,1392,117.3L1440,96L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z'
    },
    secondary: {
      container: 'bg-white/[0.01] backdrop-blur-2xl border-white/10 shadow-[0_0_20px_rgba(124,58,237,0.1)]',
      iconBg: 'bg-white/5',
      iconColor: 'text-white/40',
      textColor: 'text-white/40',
      valueColor: 'text-white',
      waveColor: '#7C3AED',
      waveOpacity: '0.25',
      wavePath: 'M0,160L48,176C96,192,192,224,288,213.3C384,203,480,149,576,149.3C672,149,768,203,864,224C960,245,1056,235,1152,208C1248,181,1344,139,1392,117.3L1440,96L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z'
    },
    orange: {
      container: 'bg-orange-500/[0.01] backdrop-blur-2xl border-orange-500/20 shadow-[0_0_20px_rgba(251,146,60,0.12)]',
      iconBg: 'bg-orange-500/10',
      iconColor: 'text-orange-400',
      textColor: 'text-orange-400/60',
      valueColor: 'text-white',
      waveColor: '#fb923c',
      waveOpacity: '0.3',
      wavePath: 'M0,192L48,197.3C96,203,192,213,288,192C384,171,480,117,576,128C672,139,768,213,864,229.3C960,245,1056,203,1152,186.7C1248,171,1344,181,1392,186.7L1440,192L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z'
    },
    rose: {
      container: 'bg-rose-500/[0.01] backdrop-blur-2xl border-rose-500/20 shadow-[0_0_20px_rgba(244,63,94,0.12)]',
      iconBg: 'bg-rose-500/10',
      iconColor: 'text-rose-400',
      textColor: 'text-rose-400/60',
      valueColor: 'text-white',
      waveColor: '#f43f5e',
      waveOpacity: '0.3',
      wavePath: 'M0,224L48,213.3C96,203,192,181,288,181.3C384,181,480,203,576,218.7C672,235,768,245,864,224C960,203,1056,149,1152,128C1248,107,1344,117,1392,122.7L1440,128L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z'
    }
  };

  const style = variants[variant];

  return (
    <div
      className={`relative p-5 rounded-3xl flex flex-col justify-between h-32 border overflow-hidden ${style.container}`}
    >
      {/* Wave Background SVG */}
      <div className="absolute bottom-0 left-0 w-full h-full pointer-events-none">
        <svg
          className="absolute bottom-0 left-0 w-full h-full"
          viewBox="0 0 1440 320"
          preserveAspectRatio="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            fill={style.waveColor}
            fillOpacity={style.waveOpacity}
            d={style.wavePath}
          />
        </svg>
      </div>

      {/* Content */}
      <div className="flex justify-between items-start relative z-10">
        <span className={`text-[11px] font-medium ${style.textColor}`}>
          {title}
        </span>
        <div className={`w-8 h-8 ${style.iconBg} rounded-xl flex items-center justify-center`}>
          {Icon ? <Icon size={18} className={`${style.iconColor}`} /> : null}
        </div>
      </div>
      <div className={`text-3xl font-bold ${style.valueColor} tracking-tight relative z-10`}>
        {value}
      </div>
    </div>
  );
};

const DashboardStats = ({ stats = {}, loading = false, error = '' }) => {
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

  const formatNumber = (value) => Number(value || 0).toLocaleString('en-IN');
  
  let cards = [
    { title: 'Members', value: formatNumber(stats.totalMembers), icon: MdPeople, variant: 'primary' },
    { title: 'Pending Balance', value: formatNumber(stats.pendingBalance), icon: MdAccountBalanceWallet, variant: 'orange' },
    { title: 'Total Monthly Revenue', value: formatNumber(stats.totalMonthlyRevenue), icon: MdAttachMoney, variant: 'rose' },
    { title: 'Total Revenue', value: formatNumber(stats.totalRevenue), icon: MdMonetizationOn, variant: 'secondary' },
  ];

  if (userRole === "user") {
    cards = cards.filter(card => card.title !== 'Total Monthly Revenue' && card.title !== 'Total Revenue');
  }

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        {cards.map((card) => {
          if (card.title === 'Members') {
            return (
              <Link key={card.title} href="/Members" className="block" aria-label="Open Members">
                <StatCard
                  title={card.title}
                  value={loading ? '…' : card.value}
                  icon={card.icon}
                  variant={card.variant}
                />
              </Link>
            );
          }

          return (
            <StatCard
              key={card.title}
              title={card.title}
              value={loading ? '…' : card.value}
              icon={card.icon}
              variant={card.variant}
            />
          );
        })}
      </div>
      {error && (
        <p className="text-xs text-red-300 mt-3 px-1">{error}</p>
      )}
    </>
  );
};

export default DashboardStats;