export default function BrandMark({ compact = false }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/10 shadow-[0_0_24px_-6px_rgba(16,185,129,0.55)]">
        <svg
          viewBox="0 0 32 32"
          className="h-6 w-6"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M16 3.5L26 7.8V15.5C26 21.8 21.7 27.3 16 29C10.3 27.3 6 21.8 6 15.5V7.8L16 3.5Z"
            fill="rgba(16,185,129,0.16)"
            stroke="#34d399"
            strokeWidth="1.75"
          />
          <path
            d="M11.2 19.6C11.2 14.8 14.8 11.4 20.8 11.4C20.2 16.9 16.5 20.2 11.2 19.6Z"
            fill="#34d399"
          />
          <path
            d="M11.5 20.5C13.6 18.2 16.2 15.9 19.5 13.2"
            stroke="#04130d"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="flex items-center gap-2">
            <span className="font-display text-base font-bold tracking-tight text-white">
              AgriShield
            </span>
            <span className="rounded border border-emerald-400/25 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-emerald-300">
              CropGuard AI
            </span>
          </div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-400">
            Precision Crop Diagnostics
          </p>
        </div>
      )}
    </div>
  );
}
