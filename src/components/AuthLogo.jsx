export default function AuthLogo() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[var(--orange)] to-[var(--primary)] text-lg font-semibold text-white shadow-lg shadow-[rgba(124,58,237,0.4)]">
        GZF
      </div>
      <div className="leading-tight">
        <p className="text-lg font-semibold tracking-wide text-white">Grind Zone Fitness Studio</p>
        <p className="text-xs text-white/60">Premium Fitness Experience</p>
      </div>
    </div>
  );
}
