import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MailCheck,
  MapPin,
  Phone,
  Radar,
  RefreshCw,
  Ruler,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Sprout,
  User,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { API_BASE_URL } from "../lib/supabaseClient";
import BrandMark from "../components/BrandMark";
import MatrixScene from "../components/MatrixScene";

const SOIL_OPTIONS = [
  "Loamy",
  "Clay",
  "Sandy",
  "Silt",
  "Black Cotton",
  "Red Soil",
  "Alluvial",
  "Other",
];

const IRRIGATION_OPTIONS = [
  "Drip Irrigation",
  "Sprinkler",
  "Flood / Furrow",
  "Rainfed",
  "Greenhouse / Polyhouse",
];

const LAND_UNITS = ["Acres", "Hectares", "Bigha", "Sq. Meters"];

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const {
    user,
    signIn,
    signUp,
    signInWithGoogle,
    resendVerification,
    isSupabaseConfigured,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState("login"); // "login" | "signup" | "verify" | "verified_success"
  const [signupStep, setSignupStep] = useState(1); // 1 = Grower/Land Info, 2 = Credentials
  const [cameFromEmailVerification, setCameFromEmailVerification] =
    useState(false);
  const [redirectCountdown, setRedirectCountdown] = useState(3);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [apiOnline, setApiOnline] = useState(null);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE_URL}/api/health`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        setApiOnline(Boolean(data?.status === "ok" && data?.model_loaded));
      })
      .catch(() => {
        if (!active) return;
        setApiOnline(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Auth fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Additional Create-Account Info
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [farmLocation, setFarmLocation] = useState("");
  const [primaryCrops, setPrimaryCrops] = useState("");
  const [landArea, setLandArea] = useState("");
  const [landUnit, setLandUnit] = useState("Acres");
  const [soilType, setSoilType] = useState("Loamy");
  const [irrigationType, setIrrigationType] = useState("Drip Irrigation");

  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Detect email verification redirect callback (?verified=1, error query, or hash)
  useEffect(() => {
    const search = new URLSearchParams(location.search);
    const hashParams = new URLSearchParams(location.hash.replace(/^#/, ""));

    const errDesc =
      search.get("error_description") || hashParams.get("error_description");
    if (errDesc) {
      setError(decodeURIComponent(errDesc.replace(/\+/g, " ")));
      return;
    }

    if (
      search.get("verified") === "1" ||
      hashParams.get("type") === "signup" ||
      search.get("type") === "signup" ||
      hashParams.get("access_token")
    ) {
      setCameFromEmailVerification(true);
      setMode("verified_success");
      setNotice("");
      setError("");
    }
  }, [location.search, location.hash]);

  useEffect(() => {
    if (!user) return undefined;

    if (cameFromEmailVerification && mode === "verified_success") {
      setRedirectCountdown(3);
      const tick = window.setInterval(() => {
        setRedirectCountdown((prev) => (prev > 1 ? prev - 1 : 0));
      }, 1000);
      const timer = window.setTimeout(() => {
        navigate("/dashboard", { replace: true });
      }, 3000);
      return () => {
        window.clearInterval(tick);
        window.clearTimeout(timer);
      };
    }

    navigate("/dashboard", { replace: true });
    return undefined;
  }, [user, cameFromEmailVerification, mode, navigate]);

  const handleNextSignupStep = (event) => {
    event.preventDefault();
    setError("");

    if (!fullName.trim()) {
      setError("Please enter your full name to continue.");
      return;
    }
    if (!farmLocation.trim()) {
      setError("Please enter your farm or village location.");
      return;
    }
    if (!primaryCrops.trim()) {
      setError("Please enter at least one crop name you grow.");
      return;
    }
    setSignupStep(2);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!email.trim() || !password) {
      setError("Please enter both your email address and password.");
      return;
    }
    if (mode === "signup" && password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "login") {
        const { error: authError } = await signIn(email.trim(), password);
        if (authError) {
          setError(authError.message || "Invalid login credentials.");
          return;
        }
        navigate("/dashboard", { replace: true });
      } else {
        const trimmedArea = landArea.trim();
        const farmSize = trimmedArea ? `${trimmedArea} ${landUnit}` : "";
        const profileMeta = {
          full_name: fullName.trim(),
          phone: phone.trim(),
          farm_location: farmLocation.trim(),
          primary_crops: primaryCrops.trim(),
          land_area: trimmedArea,
          land_unit: landUnit,
          farm_size: farmSize,
          soil_type: soilType,
          irrigation_type: irrigationType,
        };

        const { data, error: authError } = await signUp(
          email.trim(),
          password,
          profileMeta,
        );
        if (authError) {
          setError(authError.message || "Unable to create account.");
          return;
        }

        if (data?.session) {
          navigate("/dashboard", { replace: true });
        } else {
          setPendingEmail(email.trim());
          setNotice(
            "Verification email sent! Please open the link in your inbox — it will redirect straight back to AgriShield.",
          );
          setMode("verify");
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError("");
    setNotice("");
    setGoogleLoading(true);
    try {
      const { error: oauthErr } = await signInWithGoogle();
      if (oauthErr) {
        const msg = oauthErr.message || "Google sign-in failed.";
        if (msg.toLowerCase().includes("provider is not enabled")) {
          setError(
            "Google sign-in is not enabled yet in Supabase. Go to Supabase Dashboard → Authentication → Providers → Google, toggle it ON with your Google OAuth Client ID & Secret, and try again.",
          );
        } else {
          setError(msg);
        }
        setGoogleLoading(false);
      }
      // On success, Supabase redirects the browser directly to Google OAuth consent.
    } catch (err) {
      setError(err?.message || "Unable to start Google sign-in.");
      setGoogleLoading(false);
    }
  };

  const handleResend = async () => {
    const target = pendingEmail || email.trim();
    if (!target) return;
    setResending(true);
    setError("");
    const { error: resendErr } = await resendVerification(target);
    setResending(false);
    if (resendErr) {
      setError(resendErr.message || "Could not resend verification email.");
    } else {
      setNotice(`Verification link re-sent to ${target}. Check spam/junk too.`);
    }
  };

  const switchMode = (next) => {
    setMode(next);
    setSignupStep(1);
    setError("");
    setNotice("");
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-black text-slate-100">
      {/* Live Pointer-Reactive ThreeUI Matrix Junction Background */}
      <MatrixScene veilClassName="bg-[#020509]/25" interactive />

      <div className="pointer-events-none relative z-10 flex min-h-screen flex-col justify-between px-5 py-6 sm:px-8 lg:px-14">
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <div className="aurora-pop pointer-events-auto" style={{ "--ad": "0.70s", "--at": "0.26s" }}>
            <BrandMark />
          </div>
          <div
            className="aurora-pop pointer-events-auto hidden items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3.5 py-1.5 font-mono text-[11px] text-slate-300 backdrop-blur-md sm:inline-flex"
            style={{ "--ad": "0.58s", "--at": "0.30s" }}
          >
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
            Move cursor across canvas · Matrix Junction Active
          </div>
        </div>

        {/* Center Split Layout */}
        <main className="mx-auto my-8 grid w-full max-w-6xl items-center gap-10 lg:grid-cols-[1.08fr_0.92fr]">
          {/* Left Hero */}
          <div className="space-y-6">
            <div
              className="aurora-wipe-right aurora-sheen inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-emerald-300 backdrop-blur-md"
              style={{ "--ad": "0.80s", "--at": "0.44s", "--as": "2.55s" }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              AI Vision · HSV Lesion Map · Moisture Telemetry
            </div>

            <h1 className="font-display text-4xl font-bold leading-[1.06] tracking-tight text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.8)] sm:text-5xl lg:text-6xl">
              <span className="aurora-ln">
                <span style={{ "--ad": "1.05s", "--at": "0.56s" }}>
                  Detect crop disease
                </span>
              </span>
              <br />
              <span className="aurora-ln">
                <span
                  className="bg-gradient-to-r from-emerald-300 via-teal-200 to-sky-300 bg-clip-text text-transparent"
                  style={{ "--ad": "1.05s", "--at": "0.67s" }}
                >
                  before the field turns.
                </span>
              </span>
            </h1>

            <p
              className="aurora-wipe-down max-w-xl text-base leading-relaxed text-slate-300/95 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]"
              style={{ "--ad": "0.90s", "--at": "0.90s" }}
            >
              Step-by-step precision diagnostics for your land: Overview → Live Scanner → Annotated Results → Analytics Graphs → Soil &amp; Moisture monitoring, all synced with your personal farm profile.
            </p>

            <div className="grid max-w-xl gap-3 sm:grid-cols-3">
              {[
                {
                  icon: ScanLine,
                  title: "38 Classes",
                  sub: "MobileNetV2 AI",
                },
                {
                  icon: Radar,
                  title: "HSV Severity",
                  sub: "Contour Lesion Map",
                },
                {
                  icon: ShieldCheck,
                  title: "Soil & Climate",
                  sub: "Live Risk Engine",
                },
              ].map((stat, idx) => {
                const Icon = stat.icon;
                return (
                  <div
                    key={stat.title}
                    style={{
                      "--ad": "0.95s",
                      "--at": `${0.92 + idx * 0.11}s`,
                      "--as": `${2.55 + idx * 0.1}s`,
                    }}
                    className="aurora-slide-r aurora-sheen aurora-nav-item pointer-events-auto rounded-2xl border border-white/10 bg-[#04090f]/60 p-4 backdrop-blur-md transition hover:border-emerald-400/35"
                  >
                    <Icon className="h-5 w-5 text-emerald-400" />
                    <div className="mt-2.5 font-display text-base font-semibold text-white">
                      {stat.title}
                    </div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                      {stat.sub}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Glassmorphic Auth Card */}
          <div className="pointer-events-auto w-full max-w-lg justify-self-center lg:justify-self-end">
            <div
              className="aurora-slide-r aurora-sheen glass-panel rounded-3xl p-6 sm:p-7"
              style={{ "--ad": "0.95s", "--at": "0.80s", "--as": "2.55s" }}
            >
              {mode !== "verify" && mode !== "verified_success" && (
                <div className="mb-5 grid grid-cols-2 rounded-2xl border border-white/10 bg-black/45 p-1">
                  <button
                    type="button"
                    onClick={() => switchMode("login")}
                    className={`rounded-xl py-2.5 text-sm font-semibold transition ${
                      mode === "login"
                        ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode("signup")}
                    className={`rounded-xl py-2.5 text-sm font-semibold transition ${
                      mode === "signup"
                        ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    Create Account
                  </button>
                </div>
              )}

              {!isSupabaseConfigured && (
                <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-100">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <span>
                    Supabase credentials are still placeholders. Update{" "}
                    <code className="font-mono text-amber-200">
                      frontend/.env.local
                    </code>{" "}
                    and restart Vite.
                  </span>
                </div>
              )}

              {error && (
                <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-500/10 p-3 text-xs text-rose-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                  <span>{error}</span>
                </div>
              )}

              {notice && (
                <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                  <span>{notice}</span>
                </div>
              )}

              {/* Email Verification Success Screen */}
              {mode === "verified_success" ? (
                <div className="space-y-4 py-4 text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-400/50 bg-emerald-500/20 text-emerald-300 shadow-[0_0_32px_-4px_rgba(16,185,129,0.7)]">
                    <CheckCircle2 className="h-9 w-9" />
                  </div>
                  <h2 className="font-display text-2xl font-bold text-white">
                    {user
                      ? "Your Login is Successful!"
                      : "Email Verified Successfully!"}
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-300">
                    {user
                      ? `Welcome to AgriShield / CropGuard AI${user.email ? `, ${user.email}` : ""}. Your email is confirmed and your farm details are syncing automatically.`
                      : "Your AgriShield / CropGuard AI email address has been verified! You can now sign in to access your farm dashboard and scanner."}
                  </p>

                  {user ? (
                    <div className="space-y-3 pt-2">
                      <p className="font-mono text-xs uppercase tracking-wider text-emerald-300">
                        Opening your dashboard in {redirectCountdown}s…
                      </p>
                      <button
                        type="button"
                        onClick={() => navigate("/dashboard", { replace: true })}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-5 py-3 text-sm font-bold text-slate-950 shadow-glow transition hover:brightness-110"
                      >
                        Continue to Dashboard
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCameFromEmailVerification(false);
                          switchMode("login");
                        }}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-5 py-3 text-sm font-bold text-slate-950 shadow-glow transition hover:brightness-110"
                      >
                        Sign In to Your Account
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              ) : mode === "verify" ? (
                <div className="space-y-4 py-2 text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
                    <MailCheck className="h-8 w-8" />
                  </div>
                  <h2 className="font-display text-2xl font-bold text-white">
                    Verify your email
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-300">
                    We sent a confirmation link to{" "}
                    <span className="font-mono font-semibold text-emerald-300">
                      {pendingEmail || email}
                    </span>
                    . Open it to activate your account — your farm details will automatically sync to your profile on first login.
                  </p>

                  <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5 text-left text-xs leading-relaxed text-slate-400">
                    <p className="font-semibold text-slate-200">
                      If the email link says &ldquo;This site can&rsquo;t be reached&rdquo;:
                    </p>
                    <p className="mt-1">
                      In Supabase Dashboard → <strong>Authentication → URL Configuration</strong>, set{" "}
                      <strong>Site URL</strong> to{" "}
                      <code className="font-mono text-emerald-300">
                        {window.location.origin}
                      </code>{" "}
                      and add{" "}
                      <code className="font-mono text-emerald-300">
                        {window.location.origin}/**
                      </code>{" "}
                      under <strong>Redirect URLs</strong>, then click Resend below.
                    </p>
                  </div>

                  <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
                    <button
                      type="button"
                      disabled={resending}
                      onClick={handleResend}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-4 py-2.5 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
                    >
                      {resending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="h-4 w-4" />
                      )}
                      Resend Link
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode("login")}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
                    >
                      Back to Sign In
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ) : mode === "login" ? (
                /* SIGN IN FORM */
                <>
                  <div className="mb-5">
                    <h2 className="font-display text-2xl font-bold text-white">
                      Welcome back
                    </h2>
                    <p className="mt-1 text-sm text-slate-400">
                      Sign in with your verified email to open the AgriShield dashboard.
                    </p>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <label
                        htmlFor="login-email"
                        className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-300"
                      >
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                        <input
                          id="login-email"
                          type="email"
                          autoComplete="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="agronomist@farm.com"
                          className="glass-input w-full rounded-xl py-3 pl-10 pr-4 text-sm placeholder:text-slate-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="login-password"
                        className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-300"
                      >
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                        <input
                          id="login-password"
                          type={showPassword ? "text" : "password"}
                          autoComplete="current-password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="glass-input w-full rounded-xl py-3 pl-10 pr-11 text-sm placeholder:text-slate-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={
                            showPassword ? "Hide password" : "Show password"
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-white"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting || googleLoading}
                      className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-4 py-3 text-sm font-bold text-slate-950 shadow-glow transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-55"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Signing in…
                        </>
                      ) : (
                        <>
                          Sign In to Dashboard
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </form>

                  <div className="my-5 flex items-center gap-3">
                    <span className="h-px flex-1 bg-white/10" />
                    <span className="font-mono text-[10px] uppercase tracking-widest text-slate-500">
                      or continue with
                    </span>
                    <span className="h-px flex-1 bg-white/10" />
                  </div>

                  <button
                    type="button"
                    disabled={googleLoading || submitting}
                    onClick={handleGoogleLogin}
                    className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-3 text-sm font-semibold text-white transition hover:border-white/30 hover:bg-white/[0.12] disabled:cursor-not-allowed disabled:opacity-55"
                  >
                    {googleLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin text-emerald-300" />
                        Connecting to Google…
                      </>
                    ) : (
                      <>
                        <GoogleIcon />
                        Continue with Google
                      </>
                    )}
                  </button>
                </>
              ) : signupStep === 1 ? (
                /* CREATE ACCOUNT — STEP 1: GROWER, LAND & CROP INFO */
                <>
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-300">
                        Step 1 of 2 · About You &amp; Your Land
                      </span>
                      <h2 className="mt-0.5 font-display text-2xl font-bold text-white">
                        Tell us about your farm
                      </h2>
                    </div>
                    <div className="flex gap-1.5">
                      <span className="h-1.5 w-6 rounded-full bg-emerald-400" />
                      <span className="h-1.5 w-6 rounded-full bg-white/15" />
                    </div>
                  </div>

                  <form onSubmit={handleNextSignupStep} className="space-y-3.5">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="su-name"
                          className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-slate-300"
                        >
                          Full Name *
                        </label>
                        <div className="relative">
                          <User className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                          <input
                            id="su-name"
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="e.g. Ramesh Patil"
                            className="glass-input w-full rounded-xl py-2.5 pl-9 pr-3 text-sm placeholder:text-slate-500"
                          />
                        </div>
                      </div>
                      <div>
                        <label
                          htmlFor="su-phone"
                          className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-slate-300"
                        >
                          Phone (Optional)
                        </label>
                        <div className="relative">
                          <Phone className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                          <input
                            id="su-phone"
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+91 98765 43210"
                            className="glass-input w-full rounded-xl py-2.5 pl-9 pr-3 text-sm placeholder:text-slate-500"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="su-location"
                        className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-slate-300"
                      >
                        Farm / Village Location *
                      </label>
                      <div className="relative">
                        <MapPin className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                        <input
                          id="su-location"
                          type="text"
                          required
                          value={farmLocation}
                          onChange={(e) => setFarmLocation(e.target.value)}
                          placeholder="e.g. Nashik, Maharashtra"
                          className="glass-input w-full rounded-xl py-2.5 pl-9 pr-3 text-sm placeholder:text-slate-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="su-crops"
                        className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-slate-300"
                      >
                        Crop Name(s) *
                      </label>
                      <div className="relative">
                        <Sprout className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                        <input
                          id="su-crops"
                          type="text"
                          required
                          value={primaryCrops}
                          onChange={(e) => setPrimaryCrops(e.target.value)}
                          placeholder="e.g. Tomato, Potato, Grape"
                          className="glass-input w-full rounded-xl py-2.5 pl-9 pr-3 text-sm placeholder:text-slate-500"
                        />
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="su-area"
                          className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-slate-300"
                        >
                          Land Size
                        </label>
                        <div className="flex gap-1.5">
                          <div className="relative flex-1">
                            <Ruler className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                            <input
                              id="su-area"
                              type="number"
                              step="0.1"
                              min="0"
                              value={landArea}
                              onChange={(e) => setLandArea(e.target.value)}
                              placeholder="e.g. 5"
                              className="glass-input w-full rounded-xl py-2.5 pl-8 pr-2 text-sm placeholder:text-slate-500"
                            />
                          </div>
                          <select
                            value={landUnit}
                            onChange={(e) => setLandUnit(e.target.value)}
                            aria-label="Land size unit"
                            className="glass-input rounded-xl px-2 py-2.5 text-xs"
                          >
                            {LAND_UNITS.map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="su-soil"
                          className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-slate-300"
                        >
                          Soil Type
                        </label>
                        <select
                          id="su-soil"
                          value={soilType}
                          onChange={(e) => setSoilType(e.target.value)}
                          className="glass-input w-full rounded-xl px-3 py-2.5 text-sm"
                        >
                          {SOIL_OPTIONS.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="su-irrigation"
                        className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-slate-300"
                      >
                        Irrigation Method
                      </label>
                      <select
                        id="su-irrigation"
                        value={irrigationType}
                        onChange={(e) => setIrrigationType(e.target.value)}
                        className="glass-input w-full rounded-xl px-3 py-2.5 text-sm"
                      >
                        {IRRIGATION_OPTIONS.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="submit"
                      className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-4 py-3 text-sm font-bold text-slate-950 shadow-glow transition hover:brightness-110"
                    >
                      Continue to Account Setup
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </form>

                  <div className="my-4 flex items-center gap-3">
                    <span className="h-px flex-1 bg-white/10" />
                    <span className="font-mono text-[10px] uppercase tracking-widest text-slate-500">
                      or quick signup
                    </span>
                    <span className="h-px flex-1 bg-white/10" />
                  </div>

                  <button
                    type="button"
                    disabled={googleLoading}
                    onClick={handleGoogleLogin}
                    className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-sm font-semibold text-white transition hover:border-white/30 hover:bg-white/[0.12] disabled:cursor-not-allowed disabled:opacity-55"
                  >
                    {googleLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin text-emerald-300" />
                        Connecting to Google…
                      </>
                    ) : (
                      <>
                        <GoogleIcon />
                        Sign up with Google
                      </>
                    )}
                  </button>
                </>
              ) : (
                /* CREATE ACCOUNT — STEP 2: EMAIL & PASSWORD */
                <>
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-300">
                        Step 2 of 2 · Login Credentials
                      </span>
                      <h2 className="mt-0.5 font-display text-2xl font-bold text-white">
                        Create your login
                      </h2>
                    </div>
                    <div className="flex gap-1.5">
                      <span className="h-1.5 w-6 rounded-full bg-emerald-400" />
                      <span className="h-1.5 w-6 rounded-full bg-emerald-400" />
                    </div>
                  </div>

                  {/* Quick Summary Pill */}
                  <div className="mb-4 rounded-xl border border-emerald-400/20 bg-emerald-500/[0.06] px-3.5 py-2.5 text-xs text-slate-300">
                    <span className="font-semibold text-white">{fullName}</span>
                    {" · "}
                    {farmLocation}
                    {" · "}
                    <span className="text-emerald-300">{primaryCrops}</span>
                    {landArea ? ` · ${landArea} ${landUnit}` : ""}
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <label
                        htmlFor="su-email"
                        className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-300"
                      >
                        Email Address *
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                        <input
                          id="su-email"
                          type="email"
                          autoComplete="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="farmer@example.com"
                          className="glass-input w-full rounded-xl py-3 pl-10 pr-4 text-sm placeholder:text-slate-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="su-password"
                        className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-300"
                      >
                        Password * (min 6 characters)
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                        <input
                          id="su-password"
                          type={showPassword ? "text" : "password"}
                          autoComplete="new-password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="glass-input w-full rounded-xl py-3 pl-10 pr-11 text-sm placeholder:text-slate-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={
                            showPassword ? "Hide password" : "Show password"
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-white"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setError("");
                          setSignupStep(1);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-slate-200 transition hover:bg-white/10"
                      >
                        <ArrowLeft className="h-4 w-4" />
                        Back
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-4 py-3 text-sm font-bold text-slate-950 shadow-glow transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-55"
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Creating Account…
                          </>
                        ) : (
                          <>
                            Create Account &amp; Verify
                            <ArrowRight className="h-4 w-4" />
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </>
              )}

              <p className="mt-5 text-center font-mono text-[10px] uppercase tracking-wider text-slate-500">
                Protected by Supabase Auth · Row Level Security Enabled
              </p>
            </div>
          </div>
        </main>

        {/* Bottom Status Strip */}
        <footer className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">
          <span>AgriShield / CropGuard AI · v2.5</span>
          <span className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-3 py-1 backdrop-blur">
            <span
              className={`h-2 w-2 rounded-full ${
                apiOnline === true
                  ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]"
                  : apiOnline === false
                    ? "bg-rose-400"
                    : "animate-pulse bg-sky-400"
              }`}
            />
            {apiOnline === true
              ? "AI Vision Backend Online"
              : apiOnline === false
                ? "AI Backend Offline"
                : "Checking AI Backend…"}
          </span>
          <span>Early Detection &amp; Management System</span>
        </footer>
      </div>
    </div>
  );
}
