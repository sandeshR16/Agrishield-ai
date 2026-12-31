import { Link } from "react-router-dom";
import {
  BarChart3,
  Camera,
  CheckCircle2,
  ChevronRight,
  Droplets,
  FileSearch2,
  LayoutDashboard,
  MapPin,
  Sprout,
  UserCircle2,
} from "lucide-react";

export const DASHBOARD_STEPS = [
  {
    id: "overview",
    number: "01",
    label: "Dashboard",
    sub: "Farm overview & KPIs",
    icon: LayoutDashboard,
  },
  {
    id: "scanner",
    number: "02",
    label: "Scanner",
    sub: "Upload or live camera",
    icon: Camera,
  },
  {
    id: "results",
    number: "03",
    label: "Results",
    sub: "Lesion map & treatment",
    icon: FileSearch2,
  },
  {
    id: "analytics",
    number: "04",
    label: "Graphs & History",
    sub: "Charts & saved scans",
    icon: BarChart3,
  },
  {
    id: "moisture",
    number: "05",
    label: "Soil & Moisture",
    sub: "Climate & risk sensors",
    icon: Droplets,
  },
];

export default function DashboardRightSidebar({
  activeStep,
  onSelectStep,
  scanCount,
  hasFile,
  hasResult,
  temperature,
  humidity,
  soilMoisture,
  profile,
  userEmail,
}) {
  const activeIdx = DASHBOARD_STEPS.findIndex((s) => s.id === activeStep);
  const hasSensors =
    temperature !== "" || humidity !== "" || soilMoisture !== "";

  const getBadge = (id) => {
    if (id === "scanner" && hasFile) {
      return { text: "Ready", tone: "bg-emerald-500/20 text-emerald-300" };
    }
    if (id === "results" && hasResult) {
      return { text: "Loaded", tone: "bg-sky-500/20 text-sky-300" };
    }
    if (id === "analytics" && scanCount > 0) {
      return { text: `${scanCount}`, tone: "bg-white/10 text-slate-200" };
    }
    if (id === "moisture" && hasSensors) {
      return { text: "Live", tone: "bg-amber-500/20 text-amber-200" };
    }
    return null;
  };

  return (
    <>
      {/* Mobile / Tablet Compact Horizontal Stepper */}
      <nav
        aria-label="Dashboard Steps Mobile"
        className="no-print pointer-events-auto mb-5 flex gap-2 overflow-x-auto pb-1 lg:hidden"
      >
        {DASHBOARD_STEPS.map((step) => {
          const Icon = step.icon;
          const isActive = step.id === activeStep;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => onSelectStep(step.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                isActive
                  ? "border-emerald-400/45 bg-emerald-500/18 text-emerald-200"
                  : "border-white/10 bg-[#060c14]/75 text-slate-400 hover:text-white"
              }`}
            >
              <span className="font-mono text-[10px] opacity-70">
                {step.number}
              </span>
              <Icon className="h-3.5 w-3.5" />
              {step.label}
            </button>
          );
        })}
      </nav>

      {/* Desktop Left-Side Sticky Step Navigation Bar */}
      <aside
        aria-label="Dashboard Step Navigation"
        style={{ "--ad": "0.92s", "--at": "0.05s" }}
        className="aurora-slide-l no-print pointer-events-auto hidden w-72 shrink-0 flex-col gap-4 lg:sticky lg:top-24 lg:flex lg:self-start"
      >
        <div className="aurora-sheen glass-panel rounded-3xl p-4" style={{ "--as": "2.4s" }}>
          <div className="mb-3 flex items-center justify-between px-1">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-300">
                Workflow Steps
              </div>
              <div className="text-xs text-slate-400">
                Step {activeIdx + 1} of {DASHBOARD_STEPS.length}
              </div>
            </div>
            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-slate-300">
              {Math.round(((activeIdx + 1) / DASHBOARD_STEPS.length) * 100)}%
            </span>
          </div>

          {/* Step progress rail */}
          <div className="mb-4 h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-400 transition-all duration-300"
              style={{
                width: `${((activeIdx + 1) / DASHBOARD_STEPS.length) * 100}%`,
              }}
            />
          </div>

          <div className="space-y-1.5">
            {DASHBOARD_STEPS.map((step, index) => {
              const Icon = step.icon;
              const isActive = step.id === activeStep;
              const badge = getBadge(step.id);
              const isCompleted =
                (step.id === "scanner" && hasResult) ||
                (step.id === "results" && hasResult && index < activeIdx);

              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => onSelectStep(step.id)}
                  style={{ "--ad": "0.60s", "--at": `${0.36 + index * 0.05}s` }}
                  className={`aurora-rise aurora-nav-item relative group flex w-full items-center gap-3 rounded-2xl border px-3 py-3 text-left transition-all ${
                    isActive
                      ? "border-emerald-400/45 bg-gradient-to-r from-emerald-500/20 to-teal-500/10 shadow-[0_0_24px_-10px_rgba(16,185,129,0.55)]"
                      : "border-transparent bg-white/[0.02] hover:border-white/10 hover:bg-white/[0.05]"
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      style={{ "--ad": "0.50s", "--at": "0.68s" }}
                      className="aurora-grow-y absolute left-0 top-1/2 h-7 w-1 -translate-y-1/2 rounded-full bg-emerald-300 shadow-[0_0_10px_rgba(110,231,183,0.75)]"
                    />
                  )}
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition ${
                      isActive
                        ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-300"
                        : "border-white/10 bg-black/40 text-slate-400 group-hover:text-white"
                    }`}
                  >
                    {isCompleted && !isActive ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Icon className="h-4 w-4" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`font-mono text-[10px] ${
                          isActive ? "text-emerald-300" : "text-slate-500"
                        }`}
                      >
                        {step.number}
                      </span>
                      <span
                        className={`truncate text-sm font-semibold ${
                          isActive ? "text-white" : "text-slate-200"
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                    <p className="truncate text-[11px] text-slate-400">
                      {step.sub}
                    </p>
                  </div>

                  {badge ? (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${badge.tone}`}
                    >
                      {badge.text}
                    </span>
                  ) : (
                    <ChevronRight
                      className={`h-4 w-4 shrink-0 transition ${
                        isActive
                          ? "translate-x-0.5 text-emerald-300"
                          : "text-slate-600 group-hover:text-slate-300"
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Grower & Land Quick Card linking to /profile */}
        <Link
          to="/profile"
          style={{ "--ad": "0.65s", "--at": "0.70s", "--as": "2.6s" }}
          className="aurora-rise aurora-sheen aurora-nav-item glass-panel-subtle group rounded-3xl p-4 transition hover:border-emerald-400/35"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-500/10 text-emerald-300">
              <UserCircle2 className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-white">
                {profile?.full_name || "Set Up Farm Profile"}
              </div>
              <div className="truncate font-mono text-[10px] text-slate-400">
                {userEmail || "View Profile & Land"}
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-emerald-300" />
          </div>

          <div className="mt-3 space-y-1.5 border-t border-white/10 pt-3 text-[11px] text-slate-300">
            <div className="flex items-center gap-2 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-sky-400" />
              <span className="truncate">
                {profile?.farm_location || "Add land location"}
                {profile?.land_area
                  ? ` · ${profile.land_area} ${profile.land_unit || "Acres"}`
                  : profile?.farm_size
                    ? ` · ${profile.farm_size}`
                    : ""}
              </span>
            </div>
            <div className="flex items-center gap-2 truncate">
              <Sprout className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span className="truncate">
                {profile?.primary_crops || "Add registered crop names"}
              </span>
            </div>
          </div>
        </Link>
      </aside>
    </>
  );
}
