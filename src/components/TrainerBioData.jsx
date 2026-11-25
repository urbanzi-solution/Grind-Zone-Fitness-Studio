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
} from "react-icons/fi";
import { FaWeight } from "react-icons/fa";
import { FaBirthdayCake } from "react-icons/fa";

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

  const iconBg = isPhone ? "bg-blue-500/10 text-blue-200" : isWhatsApp ? "bg-[#25D366]/10 text-[#25D366]" : "bg-white/5 text-white/60";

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
      <span className={`${valueIsPrimitive ? "truncate" : "block"} text-sm font-medium ${valueTextClass}`}>{displayValue}</span>
    </>
  );

  if (href) {
    const anchorProps = isWhatsApp ? { target: "_blank", rel: "noopener noreferrer" } : {};
    return (
      <a
        href={href}
        aria-label={`${label}: ${displayValue}`}
        {...anchorProps}
        className={`${baseClass} ${tall ? 'items-start min-h-16' : 'items-center'} ${variantClass} hover:opacity-95`}
      >
        {content}
      </a>
    );
  }

  return (
    <div className={`${baseClass} ${tall ? 'items-start min-h-16' : 'items-center'} ${variantClass}`}>
      {content}
    </div>
  );
}

export default function TrainerBioData({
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
        <InfoRow label="Remark" value={remarks} icon={FiAlertCircle} />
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
        <InfoRow label="Address" value={address} icon={FiMapPin} />
        <div className="grid grid-cols-2 gap-3">
          <InfoRow label="Phone" value={phone} icon={FiPhoneCall} />
          <InfoRow label="WhatsApp" value={whatsapp} icon={FiMessageCircle} />
        </div>
      </div>
    </div>
  );
}
