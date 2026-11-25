import React from 'react';
import { FaMoneyBillWave, FaWallet, FaUserCheck, FaUserTimes } from 'react-icons/fa';
import { MdSubscriptions } from "react-icons/md";
import { FaUsers } from "react-icons/fa";
import { FaUserShield } from "react-icons/fa6";
import { TbDiscount } from 'react-icons/tb';

const ReportStatCard = ({ title, value, icon: Icon, variant = 'slate' }) => {
  const glassBase = {
    background: 'linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.02) 45%, rgba(255,255,255,0.04) 100%)',
    borderColor: 'var(--glass-border)',
    boxShadow: 'inset 1px 1px 0 rgba(255,255,255,0.05), 0 0 20px var(--glass-shadow)'
  };

  const variants = {
    indigo: {
      container: 'bg-transparent border backdrop-blur-2xl',
      iconBg: 'bg-white/6 backdrop-blur-sm',
      iconColor: 'text-indigo-100',
      textColor: 'text-indigo-100/60',
      valueColor: 'text-white',
      waveColor: '#7c3aed',
      waveOpacity: '0.12',
      wavePath: 'M0,160L48,176C96,192,192,224,288,213.3C384,203,480,149,576,149.3C672,149,768,203,864,224C960,245,1056,235,1152,208C1248,181,1344,139,1392,117.3L1440,96L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z',
      glassStyle: {
        ...glassBase,
        background: 'linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.02) 45%, rgba(255,255,255,0.04) 100%), radial-gradient(120% 120% at 10% 10%, rgba(124,58,237,0.18), transparent 60%)'
      }
    },
    emerald: {
      container: 'bg-transparent border backdrop-blur-2xl',
      iconBg: 'bg-white/6 backdrop-blur-sm',
      iconColor: 'text-emerald-100',
      textColor: 'text-emerald-100/60',
      valueColor: 'text-white',
      waveColor: '#22c55e',
      waveOpacity: '0.12',
      wavePath: 'M0,192L48,197.3C96,203,192,213,288,192C384,171,480,117,576,128C672,139,768,213,864,229.3C960,245,1056,203,1152,186.7C1248,171,1344,181,1392,186.7L1440,192L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z',
      glassStyle: {
        ...glassBase,
        background: 'linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.02) 45%, rgba(255,255,255,0.04) 100%), radial-gradient(120% 120% at 12% 12%, rgba(34,197,94,0.16), transparent 58%)'
      }
    },
    amber: {
      container: 'bg-transparent border backdrop-blur-2xl',
      iconBg: 'bg-white/6 backdrop-blur-sm',
      iconColor: 'text-amber-50',
      textColor: 'text-amber-50/60',
      valueColor: 'text-white',
      waveColor: '#fb923c',
      waveOpacity: '0.12',
      wavePath: 'M0,224L48,213.3C96,203,192,181,288,181.3C384,181,480,203,576,218.7C672,235,768,245,864,224C960,203,1056,149,1152,128C1248,107,1344,117,1392,122.7L1440,128L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z',
      glassStyle: {
        ...glassBase,
        background: 'linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.02) 45%, rgba(255,255,255,0.04) 100%), radial-gradient(120% 120% at 14% 14%, rgba(251,146,60,0.16), transparent 58%)'
      }
    },
    cyan: {
      container: 'bg-transparent border backdrop-blur-2xl',
      iconBg: 'bg-white/6 backdrop-blur-sm',
      iconColor: 'text-cyan-50',
      textColor: 'text-cyan-50/60',
      valueColor: 'text-white',
      waveColor: '#22d3ee',
      waveOpacity: '0.12',
      wavePath: 'M0,210L48,202.7C96,195,192,181,288,170.7C384,160,480,154,576,154.7C672,155,768,161,864,149.3C960,139,1056,117,1152,122.7C1248,128,1344,160,1392,176L1440,192L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z',
      glassStyle: {
        ...glassBase,
        background: 'linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.02) 45%, rgba(255,255,255,0.04) 100%), radial-gradient(120% 120% at 16% 16%, rgba(34,211,238,0.16), transparent 58%)'
      }
    },
    purple: {
      container: 'bg-transparent border backdrop-blur-2xl',
      iconBg: 'bg-white/6 backdrop-blur-sm',
      iconColor: 'text-purple-50',
      textColor: 'text-purple-50/60',
      valueColor: 'text-white',
      waveColor: '#a855f7',
      waveOpacity: '0.12',
      wavePath: 'M0,176L48,181.3C96,187,192,197,288,181.3C384,165,480,123,576,122.7C672,123,768,165,864,192C960,219,1056,229,1152,218.7C1248,208,1344,176,1392,160L1440,144L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z',
      glassStyle: {
        ...glassBase,
        background: 'linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.02) 45%, rgba(255,255,255,0.04) 100%), radial-gradient(120% 120% at 18% 18%, rgba(168,85,247,0.16), transparent 58%)'
      }
    },
    rose: {
      container: 'bg-transparent border backdrop-blur-2xl',
      iconBg: 'bg-white/6 backdrop-blur-sm',
      iconColor: 'text-rose-50',
      textColor: 'text-rose-50/60',
      valueColor: 'text-white',
      waveColor: '#f43f5e',
      waveOpacity: '0.12',
      wavePath: 'M0,224L48,213.3C96,203,192,181,288,181.3C384,181,480,203,576,218.7C672,235,768,245,864,224C960,203,1056,149,1152,128C1248,107,1344,117,1392,122.7L1440,128L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z',
      glassStyle: {
        ...glassBase,
        background: 'linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.02) 45%, rgba(255,255,255,0.04) 100%), radial-gradient(120% 120% at 20% 20%, rgba(244,63,94,0.16), transparent 58%)'
      }
    },
    slate: {
      container: 'bg-transparent border backdrop-blur-2xl',
      iconBg: 'bg-white/6 backdrop-blur-sm',
      iconColor: 'text-slate-100',
      textColor: 'text-slate-100/55',
      valueColor: 'text-white',
      waveColor: '#94a3b8',
      waveOpacity: '0.1',
      wavePath: 'M0,256L48,250.7C96,245,192,235,288,240C384,245,480,267,576,272C672,277,768,267,864,245.3C960,224,1056,192,1152,186.7C1248,181,1344,203,1392,213.3L1440,224L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z',
      glassStyle: {
        ...glassBase,
        background: 'linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.02) 45%, rgba(255,255,255,0.04) 100%)'
      }
    }
  };

  const style = variants[variant] || variants.slate;

  return (
    <div 
      style={style.glassStyle}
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
          {Icon ? <Icon className={`text-xl ${style.iconColor}`} /> : null}
        </div>
      </div>
      <div className={`text-3xl font-bold ${style.valueColor} tracking-tight relative z-10`}>
        {value}
      </div>
    </div>
  );
};

const stats = [
  // default placeholders (used when no data passed)
  { title: "Total Paid Amount", key: 'totalPaidAmount', value: '0', icon: FaMoneyBillWave, variant: 'rose' },
  { title: 'Total Discount', key: 'totalDiscount', value: '0', icon: TbDiscount, variant: 'emerald' },
  { title: 'Total Pending Balance', key: 'totalPendingBalance', value: '0', icon: FaWallet, variant: 'amber' },
  { title: 'Total Plan Sales', key: 'totalPlanSales', value: '0', icon: MdSubscriptions, variant: 'indigo' },
  { title: 'Total Memebers', key: 'totalMembers', value: '0', icon: FaUsers, variant: 'cyan' },
  { title: 'Total Trainers', key: 'totalTrainers', value: '0', icon: FaUserShield, variant: 'purple' },
];

const ReportStatCards = () => {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
      {stats.map((stat) => (
        <ReportStatCard key={stat.title} {...stat} />
      ))}
    </div>
  );
};

const DynamicReportStatCards = ({ data }) => {
  // data expected shape:
  // { totalPaidAmount, totalDiscount, totalPendingBalance, totalPlanSales, totalMembers, totalTrainers }
  const mapped = [
    { title: "Total Paid Amount", value: data?.totalPaidAmount ?? 0, icon: FaMoneyBillWave, variant: 'rose' },
    { title: 'Total Discount', value: data?.totalDiscount ?? 0, icon: TbDiscount, variant: 'emerald' },
    { title: 'Total Pending Balance', value: data?.totalPendingBalance ?? 0, icon: FaWallet, variant: 'amber' },
    { title: 'Total Plan Sales', value: data?.totalPlanSales ?? 0, icon: MdSubscriptions, variant: 'indigo' },
    { title: 'Total Memebers', value: data?.totalMembers ?? 0, icon: FaUsers, variant: 'cyan' },
    { title: 'Total Trainers', value: data?.totalTrainers ?? 0, icon: FaUserShield, variant: 'purple' },
  ];

  const formatVal = (v) => {
    if (typeof v === 'number') return v.toLocaleString();
    // try parse
    const n = Number(v);
    if (!Number.isNaN(n)) return n.toLocaleString();
    return String(v ?? '0');
  };

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
      {mapped.map((stat) => (
        <ReportStatCard key={stat.title} title={stat.title} value={formatVal(stat.value)} icon={stat.icon} variant={stat.variant} />
      ))}
    </div>
  );
};

export { ReportStatCard };
export default DynamicReportStatCards;