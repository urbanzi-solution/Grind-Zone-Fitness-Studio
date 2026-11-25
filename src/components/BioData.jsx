import {
  FiAlertCircle,
  FiCalendar,
  FiMapPin,
  FiPhoneCall,
  FiMessageCircle,
  FiUser,
  FiHeart,
  FiTrendingUp,
  FiDroplet,
  FiXCircle,
  FiTag,
} from "react-icons/fi";
import { FaBirthdayCake, FaWeight } from "react-icons/fa";
import { GiBiceps } from "react-icons/gi";

function InfoRow({ label, value, icon: Icon, tall = false }) {
  const isPhone = typeof label === "string" && label.toLowerCase().includes("phone");
  const isWhatsApp = typeof label === "string" && label.toLowerCase().includes("whatsapp");

  const displayValue = value ?? "-";

  const phoneHref = isPhone && displayValue ? `tel:${String(displayValue).replace(/\s+/g, "")}` : null;
  const waNumber = isWhatsApp && displayValue ? String(displayValue).replace(/\D/g, "") : null;
  const waHref = waNumber ? `https://wa.me/${waNumber}` : null;
  const href = phoneHref || waHref;

  const baseClass = "flex justify-between rounded-2xl px-3 py-2 text-sm transition min-w-0";
  const variantClass = isPhone
    ? "border border-blue-500/30 bg-blue-500/10 text-blue-200"
    : isWhatsApp
    ? "border border-[#25D366]/40 bg-[#25D366]/10 text-[#25D366]"
    : "border border-white/5 bg-white/5 text-white/80";

  const iconBg = isPhone
    ? "bg-blue-500/10 text-blue-200"
    : isWhatsApp
    ? "bg-[#25D366]/10 text-[#25D366]"
    : "bg-white/5 text-white/60";

  const valueTextClass = isPhone ? "text-blue-100" : isWhatsApp ? "text-white" : "text-white";

  const valueIsPrimitive = typeof value === "string" || typeof value === "number";

  const content = (
    <>
      <div className="flex items-center gap-2 min-w-0">
        <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${iconBg}`}>
          <Icon size={16} />
        </span>
        <span className="hidden sm:inline text-xs uppercase tracking-wide text-white/40">{label}</span>
      </div>
      <span className={`${valueIsPrimitive ? "truncate" : "block w-full ml-3"} text-sm font-medium ${valueTextClass}`}>
        {displayValue}
      </span>
    </>
  );

  if (href) {
    const anchorProps = isWhatsApp ? { target: "_blank", rel: "noopener noreferrer" } : {};
    return (
      <a
        href={href}
        aria-label={`${label}: ${displayValue}`}
        {...anchorProps}
        className={`${baseClass} ${tall ? "items-start min-h-16" : "items-center"} ${variantClass} hover:opacity-95`}
      >
        {content}
      </a>
    );
  }

  return (
    <div className={`${baseClass} ${tall ? "items-start min-h-16" : "items-center"} ${variantClass}`}>
      {content}
    </div>
  );
}

const BMI_CATEGORIES = [
  { label: "Underweight", color: "#8B5E3C", max: 18.5 },
  { label: "Normal",      color: "#22c55e", max: 25   },
  { label: "Overweight",  color: "#eab308", max: 30   },
  { label: "Obesity",     color: "#f97316", max: 35   },
  { label: "High Obesity",color: "#ef4444", max: Infinity },
];

function calcBmi(weight, height) {
  const w = parseFloat(weight);
  const hStr = String(height ?? "");
  // Accept height as "170 cm", "170cm", or plain number (assumed cm)
  const hMatch = hStr.match(/([\d.]+)/);
  const hCm = hMatch ? parseFloat(hMatch[1]) : NaN;
  if (!w || !hCm || isNaN(w) || isNaN(hCm)) return null;
  const hM = hCm / 100;
  return w / (hM * hM);
}

function BmiBars({ bmi }) {
  if (bmi == null) return <span className="text-white/40 text-sm">—</span>;

  const idx = BMI_CATEGORIES.findIndex((c) => bmi < c.max);
  const cat = BMI_CATEGORIES[idx];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "5px", width: "100%", minWidth: 0 }}>
      {/* Value + badge */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: "13px", fontWeight: 600, color: cat.color }}>
          {bmi.toFixed(1)}
        </span>
        <span
          style={{
            fontSize: "11px",
            fontWeight: 500,
            padding: "2px 9px",
            borderRadius: "20px",
            background: cat.color + "22",
            color: cat.color,
            border: `1px solid ${cat.color}55`,
            whiteSpace: "nowrap",
          }}
        >
          {cat.label}
        </span>
      </div>

      {/* 5 bars */}
      <div style={{ display: "flex", gap: "3px", borderRadius: "6px", overflow: "hidden" }}>
        {BMI_CATEGORIES.map((c, i) => (
          <div
            key={i}
            style={{
              flex: 1,
              height: "8px",
              background: c.color,
              opacity: i <= idx ? 1 : 0.18,
              borderRadius:
                i === 0
                  ? "4px 0 0 4px"
                  : i === BMI_CATEGORIES.length - 1
                  ? "0 4px 4px 0"
                  : "0",
              transition: "opacity 0.2s",
            }}
          />
        ))}
      </div>

      {/* Scale labels */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: "10px",
          color: "rgba(255,255,255,0.3)",
        }}
      >
        {["<18.5", "25", "30", "35", "40+"].map((v) => (
          <span key={v}>{v}</span>
        ))}
      </div>
    </div>
  );
}

export default function BioData({
  category,
  remarks,
  blacklisted,
  joiningDate,
  dob,
  age,
  gender,
  weight,
  height,
  bloodGroup,
  address,
  phone,
  whatsapp,
}) {
  const bmi = calcBmi(weight, height);

  return (
    <div className="glass rounded-3xl border border-white/10 p-5 shadow-2xl">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-white/40">Profile</p>
          <h3 className="text-lg font-semibold text-white">Bio & Notes</h3>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${
            blacklisted
              ? "bg-rose-500/10 text-rose-200 border border-rose-500/30"
              : "bg-green-500/10 text-green-200 border border-green-500/30"
          }`}
        >
          {blacklisted ? <FiXCircle size={14} /> : <FiHeart size={14} />}
          {blacklisted ? "Blacklisted" : "Trusted"}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3">
        <div className="grid grid-cols-2 gap-3">
          <InfoRow label="Category" value={category} icon={FiTag} />
          <InfoRow label="Remark" value={remarks} icon={FiAlertCircle} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <InfoRow label="Joining Date" value={joiningDate} icon={FiCalendar} tall />
          <InfoRow
            label="DOB"
            value={
              <div className="flex flex-col">
                <span>{dob ?? "-"}</span>
                <span className="text-xs text-white/60 mt-1">{age ?? "-"} yrs</span>
              </div>
            }
            icon={FaBirthdayCake}
            tall
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <InfoRow label="Gender" value={gender} icon={FiUser} />
          <InfoRow label="Weight" value={weight} icon={FaWeight} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <InfoRow label="Height" value={height} icon={FiTrendingUp} />
          <InfoRow label="Blood Group" value={bloodGroup} icon={FiDroplet} />
        </div>

        <InfoRow
          label="BMI"
          value={<BmiBars bmi={bmi} />}
          icon={GiBiceps}
          tall
        />

        <InfoRow label="Address" value={address} icon={FiMapPin} />

        <div className="grid grid-cols-2 gap-3">
          <InfoRow label="Phone" value={phone} icon={FiPhoneCall} />
          <InfoRow label="WhatsApp" value={whatsapp} icon={FiMessageCircle} />
        </div>
      </div>
    </div>
  );
}