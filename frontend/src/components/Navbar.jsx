import { useCallback, useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  Activity,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  UserCircle2,
  WifiOff,
} from "lucide-react";
import { API_BASE_URL } from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";
import BrandMark from "./BrandMark";

export default function Navbar() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const [health, setHealth] = useState({
    state: "checking", // checking | online | degraded | offline
    modelName: "",
    modelLoaded: false,
    checkedAt: null,
  });

  const checkHealth = useCallback(async () => {
    setHealth((prev) => ({
      ...prev,
      state: prev.state === "online" ? "online" : "checking",
    }));
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 6000);

    try {
      const response = await fetch(`${API_BASE_URL}/api/health`, {
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      setHealth({
        state: data?.status === "ok" && data?.model_loaded ? "online" : "degraded",
        modelName: data?.model_name || "",
        modelLoaded: Boolean(data?.model_loaded),
        checkedAt: new Date(),
      });
    } catch {
      setHealth({
        state: "offline",
        modelName: "",
        modelLoaded: false,
        checkedAt: new Date(),
      });
    } finally {
      window.clearTimeout(timeout);
    }
  }, []);

  useEffect(() => {
    checkHealth();
    const interval = window.setInterval(checkHealth, 30000);
    return () => window.clearInterval(interval);
  }, [checkHealth]);

  const handleLogout = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  const navLinkClass = ({ isActive }) =>
    `aurora-nav-item inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-all ${
      isActive
        ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/35"
        : "text-slate-300 hover:bg-white/5 hover:text-white"
    }`;

  const statusMeta = {
    checking: {
      dot: "bg-sky-400 animate-pulse",
      ring: "border-sky-400/25 bg-sky-500/10 text-sky-200",
      label: "Checking AI",
      icon: Activity,
    },
    online: {
      dot: "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]",
      ring: "border-emerald-400/30 bg-emerald-500/10 text-emerald-200",
      label: "API Online",
      icon: Activity,
    },
    degraded: {
      dot: "bg-amber-400 animate-pulse",
      ring: "border-amber-400/30 bg-amber-500/10 text-amber-200",
      label: "Model Loading",
      icon: Activity,
    },
    offline: {
      dot: "bg-rose-400",
      ring: "border-rose-400/30 bg-rose-500/10 text-rose-200",
      label: "API Offline",
      icon: WifiOff,
    },
  }[health.state];

  const StatusIcon = statusMeta.icon;

  return (
    <header className="no-print pointer-events-auto sticky top-0 z-40 border-b border-white/10 bg-[#04090f]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="aurora-pop text-left focus:outline-none"
            style={{ "--ad": "0.70s", "--at": "0.18s" }}
          >
            <BrandMark />
          </button>

          <nav className="hidden items-center gap-1.5 sm:flex" aria-label="Primary">
            <span className="aurora-rise" style={{ "--ad": "0.60s", "--at": "0.26s" }}>
              <NavLink to="/dashboard" className={navLinkClass}>
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </NavLink>
            </span>
            <span className="aurora-rise" style={{ "--ad": "0.60s", "--at": "0.32s" }}>
              <NavLink to="/profile" className={navLinkClass}>
                <UserCircle2 className="h-4 w-4" />
                Profile
              </NavLink>
            </span>
          </nav>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Live Backend Status */}
          <button
            type="button"
            onClick={checkHealth}
            title={
              health.modelName
                ? `Backend: ${API_BASE_URL}\nModel: ${health.modelName}\nClick to refresh`
                : `Backend: ${API_BASE_URL}\nClick to retry health check`
            }
            style={{ "--ad": "0.58s", "--at": "0.30s" }}
            className={`aurora-pop aurora-nav-item group inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[11px] font-medium transition hover:brightness-110 ${statusMeta.ring}`}
          >
            <span className={`h-2 w-2 rounded-full ${statusMeta.dot}`} />
            <StatusIcon className="h-3.5 w-3.5 opacity-80" />
            <span>{statusMeta.label}</span>
            <RefreshCw className="h-3 w-3 opacity-60 transition-transform group-hover:rotate-180" />
          </button>

          {user?.email && (
            <span
              title={user.email}
              style={{ "--ad": "0.58s", "--at": "0.365s" }}
              className="aurora-pop hidden max-w-[180px] truncate rounded-full border border-white/10 bg-white/5 px-3 py-1.5 font-mono text-[11px] text-slate-300 lg:inline-block"
            >
              {user.email}
            </span>
          )}

          <button
            type="button"
            onClick={handleLogout}
            style={{ "--ad": "0.58s", "--at": "0.43s" }}
            className="aurora-pop aurora-nav-item inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-rose-400/35 hover:bg-rose-500/15 hover:text-rose-200 sm:text-sm"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>

      {/* Mobile Navigation */}
      <nav
        className="flex items-center gap-2 border-t border-white/5 px-4 py-2 sm:hidden"
        aria-label="Mobile"
      >
        <NavLink to="/dashboard" className={navLinkClass}>
          <LayoutDashboard className="h-4 w-4" />
          Dashboard
        </NavLink>
        <NavLink to="/profile" className={navLinkClass}>
          <UserCircle2 className="h-4 w-4" />
          Profile
        </NavLink>
      </nav>
    </header>
  );
}
