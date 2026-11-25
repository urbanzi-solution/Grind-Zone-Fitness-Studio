export default function AuthInput({ label, type = "text", placeholder, name, value, onChange, suffix }) {
  return (
    <div className="space-y-2">
      {label ? (
        <label className="block text-sm font-medium text-white/80" htmlFor={name}>
          {label}
        </label>
      ) : null}
      <div className={suffix ? "relative" : undefined}>
        <input
          id={name}
          name={name}
          type={type}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          className={`glass w-full rounded-2xl border border-white/10 bg-white/5 py-3 text-sm text-white placeholder-white/35 shadow-[0_12px_30px_rgba(0,0,0,0.25)] transition focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/50 ${suffix ? "pl-4 pr-12" : "px-4"}`}
        />
        {suffix ? (
          <span className="absolute inset-y-0 right-0 flex items-center pr-4">
            {suffix}
          </span>
        ) : null}
      </div>
    </div>
  );
}
