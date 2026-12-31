import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Camera,
  CheckCircle2,
  CloudSun,
  Droplets,
  FileSearch2,
  Layers,
  Loader2,
  MapPin,
  Ruler,
  ScanSearch,
  ShieldAlert,
  Sparkles,
  Sprout,
  Thermometer,
  Waves,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  API_BASE_URL,
  isSupabaseConfigured,
  supabase,
} from "../lib/supabaseClient";
import {
  fetchWeatherByCity,
  fetchWeatherByGPS,
} from "../lib/weatherService";
import { useAuth } from "../context/AuthContext";
import MatrixScene from "../components/MatrixScene";
import Navbar from "../components/Navbar";
import DualImageInput from "../components/DualImageInput";
import ScanReport from "../components/ScanReport";
import TeachAIPanel from "../components/TeachAIPanel";
import ScanHistoryTable from "../components/ScanHistoryTable";
import AnalyticsCharts from "../components/AnalyticsCharts";
import MoistureEnvironmentPanel from "../components/MoistureEnvironmentPanel";
import DashboardRightSidebar, {
  DASHBOARD_STEPS,
} from "../components/DashboardRightSidebar";

export default function DashboardPage() {
  const { user } = useAuth();

  // Active step page controlled by the Right Sidebar
  const [activeStep, setActiveStep] = useState("overview");

  // User profile & land details
  const [profile, setProfile] = useState(null);

  // Image input state (Step 02)
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");

  // Shared Environmental & Moisture telemetry (Step 05 <-> Step 02)
  const [temperature, setTemperature] = useState("");
  const [humidity, setHumidity] = useState("");
  const [soilMoisture, setSoilMoisture] = useState("");
  const [weatherQuickLoading, setWeatherQuickLoading] = useState(false);
  const [weatherQuickNote, setWeatherQuickNote] = useState("");

  // Analysis & active report state (Step 03)
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeStage, setAnalyzeStage] = useState(0);
  const [analysisError, setAnalysisError] = useState("");
  const [invalidImageNotice, setInvalidImageNotice] = useState(false);
  const [activeReport, setActiveReport] = useState(null);
  const [activeReportOriginalUrl, setActiveReportOriginalUrl] = useState("");
  const [activeHistoryId, setActiveHistoryId] = useState(null);

  // Supabase history state (Step 04)
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [dbWarning, setDbWarning] = useState("");

  const previewCacheRef = useRef(new Map());

  const fetchProfileAndHistory = useCallback(async () => {
    if (!user || !isSupabaseConfigured) {
      setHistoryLoading(false);
      return;
    }

    setHistoryLoading(true);
    setDbWarning("");

    const [profileRes, scansRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase
        .from("scans")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    if (!profileRes.error && profileRes.data) {
      setProfile(profileRes.data);
    }

    if (scansRes.error) {
      setDbWarning(
        `Could not load scan history from Supabase: ${scansRes.error.message}.`,
      );
      setHistory([]);
    } else {
      setHistory(scansRes.data || []);
    }
    setHistoryLoading(false);
  }, [user]);

  useEffect(() => {
    fetchProfileAndHistory();
  }, [fetchProfileAndHistory]);

  const goToStep = useCallback((stepId) => {
    setActiveStep(stepId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleSelectFile = (file) => {
    setAnalysisError("");
    setInvalidImageNotice(false);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleClearFile = () => {
    setAnalysisError("");
    setInvalidImageNotice(false);
    setSelectedFile(null);
    setPreviewUrl("");
  };

  const clearSensors = () => {
    setTemperature("");
    setHumidity("");
    setSoilMoisture("");
    setWeatherQuickNote("");
  };

  const handleQuickWeatherFill = async () => {
    setWeatherQuickNote("");
    setWeatherQuickLoading(true);
    try {
      const data = profile?.farm_location
        ? await fetchWeatherByCity(profile.farm_location)
        : await fetchWeatherByGPS();
      if (data.temperature !== null) setTemperature(String(data.temperature));
      if (data.humidity !== null) setHumidity(String(data.humidity));
      if (data.soilMoisture !== null) setSoilMoisture(String(data.soilMoisture));
      setWeatherQuickNote(`${data.conditionText} · ${data.locationName}`);
    } catch (err) {
      setWeatherQuickNote(
        err?.message || "Set your city in Step 05 Soil & Moisture to auto-fill.",
      );
    } finally {
      setWeatherQuickLoading(false);
    }
  };

  const handleAnalyze = async (event) => {
    event.preventDefault();
    setAnalysisError("");

    if (!selectedFile) {
      setAnalysisError(
        "Please upload a crop leaf photo or capture one with the Live Camera Scanner first.",
      );
      return;
    }

    const parsedTemp = temperature === "" ? null : Number(temperature);
    const parsedHumidity = humidity === "" ? null : Number(humidity);
    const parsedMoisture = soilMoisture === "" ? null : Number(soilMoisture);

    if (parsedTemp !== null && Number.isNaN(parsedTemp)) {
      setAnalysisError("Temperature must be a valid number (°C).");
      return;
    }
    if (
      parsedHumidity !== null &&
      (Number.isNaN(parsedHumidity) || parsedHumidity < 0 || parsedHumidity > 100)
    ) {
      setAnalysisError("Humidity must be between 0 and 100%.");
      return;
    }
    if (
      parsedMoisture !== null &&
      (Number.isNaN(parsedMoisture) || parsedMoisture < 0 || parsedMoisture > 100)
    ) {
      setAnalysisError("Soil moisture must be between 0 and 100%.");
      return;
    }

    const formData = new FormData();
    formData.append("file", selectedFile);
    if (parsedTemp !== null) formData.append("temperature", String(parsedTemp));
    if (parsedHumidity !== null)
      formData.append("humidity", String(parsedHumidity));
    if (parsedMoisture !== null)
      formData.append("soil_moisture", String(parsedMoisture));

    setAnalyzing(true);
    setAnalyzeStage(0);
    const stageTimer1 = window.setTimeout(() => setAnalyzeStage(1), 650);
    const stageTimer2 = window.setTimeout(() => setAnalyzeStage(2), 1600);
    try {
      const response = await fetch(`${API_BASE_URL}/api/predict`, {
        method: "POST",
        body: formData,
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        if (payload?.error_code === "INVALID_LEAF_IMAGE") {
          setInvalidImageNotice(true);
          setActiveReport(null);
          setAnalysisError(
            payload?.detail ||
              "Invalid picture: please upload or capture a clear picture of a crop leaf.",
          );
          return;
        }
        setInvalidImageNotice(false);
        const message =
          payload?.detail || `Analysis failed with status ${response.status}.`;
        throw new Error(message);
      }

      setInvalidImageNotice(false);

      const currentOriginalUrl = previewUrl;
      setActiveReport(payload);
      setActiveReportOriginalUrl(currentOriginalUrl);
      setActiveHistoryId(null);

      // Persist completed scan into live public.scans (uses `full_report` jsonb)
      if (user && isSupabaseConfigured) {
        setDbWarning("");
        const scanRow = {
          user_id: user.id,
          backend_scan_id: payload.scan_id ?? null,
          filename: payload.filename || selectedFile.name,
          crop: payload.management?.crop || "Unknown",
          condition: payload.management?.condition || "Unknown",
          predicted_label: payload.prediction?.predicted_label || null,
          pathogen_type: payload.management?.pathogen_type || null,
          confidence: Number(payload.prediction?.confidence ?? 0),
          affected_area_percent: Number(
            payload.cv_analysis?.affected_area_percent ?? 0,
          ),
          healthy_area_percent: Number(
            payload.cv_analysis?.healthy_area_percent ?? 0,
          ),
          lesion_count: Number(payload.cv_analysis?.lesion_count ?? 0),
          severity: payload.cv_analysis?.severity || "None",
          environmental_risk: payload.environmental_risk || "Normal",
          temperature: payload.environment?.temperature ?? parsedTemp,
          humidity: payload.environment?.humidity ?? parsedHumidity,
          soil_moisture: payload.environment?.soil_moisture ?? parsedMoisture,
          flag_for_expert_review: Boolean(payload.flag_for_expert_review),
          low_confidence_warning: Boolean(
            payload.prediction?.low_confidence_warning,
          ),
          full_report: payload,
        };

        const { data: inserted, error: insertError } = await supabase
          .from("scans")
          .insert(scanRow)
          .select("*")
          .single();

        if (insertError) {
          setDbWarning(
            `Scan completed, but saving to Supabase failed: ${insertError.message}.`,
          );
        } else if (inserted) {
          if (currentOriginalUrl) {
            previewCacheRef.current.set(inserted.id, currentOriginalUrl);
          }
          setActiveHistoryId(inserted.id);
          setHistory((prev) => [inserted, ...prev]);
        }
      }

      // Immediately advance to Step 03 · Results
      goToStep("results");
    } catch (err) {
      const isNetworkErr = err instanceof TypeError;
      setAnalysisError(
        isNetworkErr
          ? `Cannot reach backend at ${API_BASE_URL}. Make sure FastAPI is running (backend/start.bat).`
          : err?.message || "Failed to analyze crop health.",
      );
    } finally {
      window.clearTimeout(stageTimer1);
      window.clearTimeout(stageTimer2);
      setAnalyzing(false);
    }
  };

  const handleViewScan = (scan) => {
    const savedReport = scan.full_report || scan.report_json;
    if (savedReport) {
      setActiveReport(savedReport);
    } else {
      setActiveReport({
        scan_id: scan.backend_scan_id ?? scan.id,
        timestamp: scan.created_at,
        filename: scan.filename,
        prediction: {
          predicted_label: scan.predicted_label || scan.condition,
          confidence: Number(scan.confidence ?? 0),
          top_predictions: [
            {
              label: scan.predicted_label || scan.condition,
              score: Number(scan.confidence ?? 0),
            },
          ],
          low_confidence_warning: Boolean(scan.low_confidence_warning),
        },
        cv_analysis: {
          affected_area_percent: Number(scan.affected_area_percent ?? 0),
          healthy_area_percent: Number(scan.healthy_area_percent ?? 0),
          severity: scan.severity || "None",
          lesion_count: Number(scan.lesion_count ?? 0),
          annotated_image_base64: "",
        },
        management: {
          crop: scan.crop,
          condition: scan.condition,
          pathogen_type: scan.pathogen_type || "Unknown",
          symptoms: [],
          organic_controls: [],
          chemical_controls: [],
          field_care: [],
        },
        environment: {
          temperature: scan.temperature,
          humidity: scan.humidity,
          soil_moisture: scan.soil_moisture,
        },
        environmental_risk: scan.environmental_risk || "Normal",
        risk_notes: [],
        flag_for_expert_review: Boolean(scan.flag_for_expert_review),
      });
    }

    setActiveReportOriginalUrl(previewCacheRef.current.get(scan.id) || "");
    setActiveHistoryId(scan.id);
    goToStep("results");
  };

  const handleDeleteScan = async (scan) => {
    if (!user || !isSupabaseConfigured) return;

    setDeletingId(scan.id);
    setDbWarning("");

    const { error } = await supabase
      .from("scans")
      .delete()
      .eq("id", scan.id)
      .eq("user_id", user.id);

    setDeletingId(null);

    if (error) {
      setDbWarning(`Failed to delete scan: ${error.message}`);
      return;
    }

    previewCacheRef.current.delete(scan.id);
    setHistory((prev) => prev.filter((item) => item.id !== scan.id));
    if (activeHistoryId === scan.id) {
      setActiveHistoryId(null);
    }
  };

  const kpis = useMemo(() => {
    const total = history.length;
    if (total === 0) {
      return { total: 0, flagged: 0, avgConfidence: 0, healthyRate: 0 };
    }
    const flagged = history.filter((s) => s.flag_for_expert_review).length;
    const avgConfidence =
      history.reduce((sum, s) => sum + Number(s.confidence ?? 0), 0) / total;
    const healthyCount = history.filter(
      (s) => String(s.severity || "").toLowerCase() === "none",
    ).length;
    return {
      total,
      flagged,
      avgConfidence,
      healthyRate: (healthyCount / total) * 100,
    };
  }, [history]);

  const latestScan = history[0] || null;
  const overviewTrend = useMemo(() => {
    return [...history]
      .reverse()
      .slice(-8)
      .map((s, idx) => ({
        label: s.created_at
          ? new Date(s.created_at).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
            })
          : `#${idx + 1}`,
        Confidence: Number(s.confidence ?? 0),
        Affected: Number(s.affected_area_percent ?? 0),
      }));
  }, [history]);
  const cropTags = (profile?.primary_crops || "")
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);

  const stepIndex = DASHBOARD_STEPS.findIndex((s) => s.id === activeStep);
  const prevStep = stepIndex > 0 ? DASHBOARD_STEPS[stepIndex - 1] : null;
  const nextStep =
    stepIndex < DASHBOARD_STEPS.length - 1
      ? DASHBOARD_STEPS[stepIndex + 1]
      : null;

  return (
    <div className="relative min-h-screen bg-[#03060a] text-slate-100">
      {/* Exact ThreeUI Matrix Junction Background */}
      <MatrixScene veilClassName="bg-[#03060a]/58" interactive />

      <div className="pointer-events-none relative z-10 flex min-h-screen flex-col">
        <Navbar />

        <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-start lg:gap-6">
            {/* LEFT SIDEBAR (Desktop) / Horizontal Stepper (Mobile) */}
            <DashboardRightSidebar
              activeStep={activeStep}
              onSelectStep={goToStep}
              scanCount={history.length}
              hasFile={Boolean(selectedFile)}
              hasResult={Boolean(activeReport)}
              temperature={temperature}
              humidity={humidity}
              soilMoisture={soilMoisture}
              profile={profile}
              userEmail={user?.email}
            />

            {/* MAIN CONTENT STAGE (changes per step clicked in left bar) */}
            <main className="pointer-events-auto min-w-0 flex-1 space-y-6">
              {/* STEP 01: DASHBOARD / OVERVIEW */}
              {activeStep === "overview" && (
                <div className="animate-fade-up space-y-6">
                  {/* Hero Welcome Card */}
                  <section
                    className="aurora-slide-r aurora-sheen glass-panel rounded-3xl p-6 sm:p-8"
                    style={{ "--ad": "0.95s", "--at": "0.14s", "--as": "2.35s" }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-6">
                      <div className="space-y-2.5">
                        <div
                          className="aurora-wipe-right aurora-sheen inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-300"
                          style={{ "--ad": "0.80s", "--at": "0.34s", "--as": "2.55s" }}
                        >
                          <Sparkles className="h-3 w-3" />
                          Step 01 · Executive Field Overview
                        </div>
                        <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                          <span className="aurora-ln">
                            <span style={{ "--ad": "1.0s", "--at": "0.46s" }}>
                              Welcome{profile?.full_name ? `, ${profile.full_name}` : ""}
                            </span>
                          </span>
                        </h1>
                        <p
                          className="aurora-wipe-down max-w-xl text-sm leading-relaxed text-slate-400"
                          style={{ "--ad": "0.90s", "--at": "0.72s" }}
                        >
                          Use the left navigation bar to move cleanly through{" "}
                          <strong className="text-slate-200">Scanner</strong> →{" "}
                          <strong className="text-slate-200">Results</strong> →{" "}
                          <strong className="text-slate-200">Graphs &amp; History</strong> →{" "}
                          <strong className="text-slate-200">Soil &amp; Moisture</strong>.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => goToStep("scanner")}
                        style={{ "--ad": "0.60s", "--at": "0.62s" }}
                        className="aurora-pop aurora-nav-item inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-300 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-glow transition hover:brightness-110"
                      >
                        <Camera className="h-5 w-5" />
                        Start Leaf Scan
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>

                    {/* KPI Metrics Strip */}
                    <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
                      {[
                        {
                          label: "Total Scans",
                          value: String(kpis.total),
                          icon: BarChart3,
                          color: "text-sky-300",
                        },
                        {
                          label: "Avg Confidence",
                          value: `${kpis.avgConfidence.toFixed(0)}%`,
                          icon: ScanSearch,
                          color: "text-emerald-300",
                        },
                        {
                          label: "Healthy Ratio",
                          value: `${kpis.healthyRate.toFixed(0)}%`,
                          icon: CheckCircle2,
                          color: "text-teal-300",
                        },
                        {
                          label: "Expert Flags",
                          value: String(kpis.flagged),
                          icon: ShieldAlert,
                          color:
                            kpis.flagged > 0 ? "text-rose-300" : "text-slate-200",
                        },
                      ].map((stat, idx) => {
                        const Icon = stat.icon;
                        return (
                          <div
                            key={stat.label}
                            style={{ "--ad": "0.65s", "--at": `${0.74 + idx * 0.07}s`, "--as": `${2.45 + idx * 0.08}s` }}
                            className="aurora-rise aurora-sheen rounded-2xl border border-white/10 bg-[#04090f]/65 p-4"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                                {stat.label}
                              </span>
                              <Icon className={`h-4 w-4 ${stat.color}`} />
                            </div>
                            <div
                              className={`mt-2 font-display text-3xl font-bold ${stat.color}`}
                            >
                              {stat.value}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  {/* Farm/Land Details + Current Moisture Quick Summary */}
                  <div className="grid gap-5 lg:grid-cols-2">
                    <div className="glass-panel rounded-3xl p-6">
                      <div className="mb-4 flex items-center justify-between">
                        <div>
                          <h2 className="font-display text-lg font-semibold text-white">
                            Registered Land &amp; Crops
                          </h2>
                          <p className="text-xs text-slate-400">
                            Synced from your AgriShield profile
                          </p>
                        </div>
                        <Link
                          to="/profile"
                          className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/15"
                        >
                          Edit Profile
                        </Link>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="rounded-xl border border-white/8 bg-black/35 p-3">
                          <div className="flex items-center gap-1.5 text-slate-400">
                            <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                            Location
                          </div>
                          <div className="mt-1 truncate font-semibold text-white">
                            {profile?.farm_location || "Not configured"}
                          </div>
                        </div>
                        <div className="rounded-xl border border-white/8 bg-black/35 p-3">
                          <div className="flex items-center gap-1.5 text-slate-400">
                            <Ruler className="h-3.5 w-3.5 text-sky-400" />
                            Land Size
                          </div>
                          <div className="mt-1 font-mono font-semibold text-white">
                            {profile?.land_area
                              ? `${profile.land_area} ${profile.land_unit || "Acres"}`
                              : profile?.farm_size || "Not configured"}
                          </div>
                        </div>
                        <div className="rounded-xl border border-white/8 bg-black/35 p-3">
                          <div className="flex items-center gap-1.5 text-slate-400">
                            <Layers className="h-3.5 w-3.5 text-amber-300" />
                            Soil Type
                          </div>
                          <div className="mt-1 font-semibold text-white">
                            {profile?.soil_type || "—"}
                          </div>
                        </div>
                        <div className="rounded-xl border border-white/8 bg-black/35 p-3">
                          <div className="flex items-center gap-1.5 text-slate-400">
                            <Droplets className="h-3.5 w-3.5 text-cyan-300" />
                            Irrigation
                          </div>
                          <div className="mt-1 truncate font-semibold text-white">
                            {profile?.irrigation_type || "—"}
                          </div>
                        </div>
                      </div>

                      <div className="mt-4">
                        <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                          <Sprout className="h-3.5 w-3.5 text-emerald-400" />
                          Crop Names
                        </div>
                        {cropTags.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {cropTags.map((crop) => (
                              <span
                                key={crop}
                                className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-200"
                              >
                                {crop}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500">
                            No crop names registered yet — click Edit Profile to add them.
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Latest Scan & Quick Moisture Snapshot */}
                    <div className="glass-panel flex flex-col justify-between rounded-3xl p-6">
                      <div>
                        <div className="mb-4 flex items-center justify-between">
                          <div>
                            <h2 className="font-display text-lg font-semibold text-white">
                              Latest Field Activity
                            </h2>
                            <p className="text-xs text-slate-400">
                              Recent diagnosis &amp; sensor snapshot
                            </p>
                          </div>
                          {latestScan && (
                            <button
                              type="button"
                              onClick={() => handleViewScan(latestScan)}
                              className="rounded-xl border border-sky-400/30 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/20"
                            >
                              Open Result
                            </button>
                          )}
                        </div>

                        {latestScan ? (
                          <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="font-display text-lg font-bold text-white">
                                  {latestScan.crop} — {latestScan.condition}
                                </div>
                                <div className="mt-1 font-mono text-xs text-slate-400">
                                  Confidence:{" "}
                                  <span className="text-emerald-300">
                                    {Number(latestScan.confidence ?? 0).toFixed(1)}%
                                  </span>{" "}
                                  · Affected:{" "}
                                  <span className="text-rose-300">
                                    {Number(latestScan.affected_area_percent ?? 0).toFixed(1)}%
                                  </span>
                                </div>
                              </div>
                              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] text-slate-200">
                                {latestScan.severity || "None"}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-5 text-center text-xs text-slate-400">
                            No scans recorded yet. Start in Step 02 · Scanner.
                          </div>
                        )}
                      </div>

                      {/* Sensor preview bar */}
                      <div className="mt-5 grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => goToStep("moisture")}
                          className="rounded-xl border border-white/10 bg-black/35 p-3 text-center transition hover:border-amber-400/35"
                        >
                          <Thermometer className="mx-auto h-4 w-4 text-amber-300" />
                          <div className="mt-1 font-mono text-sm font-semibold text-white">
                            {temperature !== "" ? `${temperature}°C` : "—"}
                          </div>
                          <div className="text-[10px] text-slate-500">Temp</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => goToStep("moisture")}
                          className="rounded-xl border border-white/10 bg-black/35 p-3 text-center transition hover:border-sky-400/35"
                        >
                          <Droplets className="mx-auto h-4 w-4 text-sky-300" />
                          <div className="mt-1 font-mono text-sm font-semibold text-white">
                            {humidity !== "" ? `${humidity}%` : "—"}
                          </div>
                          <div className="text-[10px] text-slate-500">Humidity</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => goToStep("moisture")}
                          className="rounded-xl border border-white/10 bg-black/35 p-3 text-center transition hover:border-emerald-400/35"
                        >
                          <Waves className="mx-auto h-4 w-4 text-emerald-300" />
                          <div className="mt-1 font-mono text-sm font-semibold text-white">
                            {soilMoisture !== "" ? `${soilMoisture}%` : "—"}
                          </div>
                          <div className="text-[10px] text-slate-500">Moisture</div>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Overview Live Analytics Preview */}
                  {overviewTrend.length > 0 && (
                    <div className="glass-panel rounded-3xl p-6">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="font-display text-lg font-semibold text-white">
                            Recent Health &amp; Confidence Trend
                          </h2>
                          <p className="text-xs text-slate-400">
                            Quick snapshot across your latest {overviewTrend.length} scans
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => goToStep("analytics")}
                          className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/15"
                        >
                          Full Analytics →
                        </button>
                      </div>
                      <div
                        className="aurora-chart-reveal h-44 w-full"
                        style={{ "--ad": "1.42s", "--at": "0.85s" }}
                      >
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={overviewTrend}>
                            <defs>
                              <linearGradient id="ovConf" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#34d399" stopOpacity={0.35} />
                                <stop offset="95%" stopColor="#34d399" stopOpacity={0.02} />
                              </linearGradient>
                              <linearGradient id="ovAff" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#fb7185" stopOpacity={0.35} />
                                <stop offset="95%" stopColor="#fb7185" stopOpacity={0.02} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
                            <XAxis dataKey="label" stroke="#64748b" fontSize={11} />
                            <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} unit="%" />
                            <RechartsTooltip
                              contentStyle={{
                                backgroundColor: "rgba(5,11,19,0.95)",
                                borderColor: "rgba(255,255,255,0.15)",
                                borderRadius: "12px",
                                fontSize: "12px",
                              }}
                            />
                            <Area
                              type="monotone"
                              dataKey="Confidence"
                              stroke="#34d399"
                              strokeWidth={2}
                              fill="url(#ovConf)"
                            />
                            <Area
                              type="monotone"
                              dataKey="Affected"
                              stroke="#fb7185"
                              strokeWidth={2}
                              fill="url(#ovAff)"
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  {/* Quick-Launch Step Cards */}
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {DASHBOARD_STEPS.slice(1).map((step, idx) => {
                      const Icon = step.icon;
                      return (
                        <button
                          key={step.id}
                          type="button"
                          onClick={() => goToStep(step.id)}
                          style={{ "--ad": "0.65s", "--at": `${0.92 + idx * 0.06}s`, "--as": `${2.6 + idx * 0.08}s` }}
                          className="aurora-rise aurora-sheen aurora-nav-item glass-panel-subtle group flex flex-col justify-between rounded-2xl p-4 text-left transition hover:border-emerald-400/40 hover:bg-white/[0.06]"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[10px] text-emerald-300">
                              STEP {step.number}
                            </span>
                            <Icon className="h-4 w-4 text-slate-400 group-hover:text-emerald-300" />
                          </div>
                          <div className="mt-3">
                            <div className="font-display text-base font-semibold text-white">
                              {step.label}
                            </div>
                            <div className="text-xs text-slate-400">{step.sub}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* STEP 02: SCANNER */}
              {activeStep === "scanner" && (
                <form onSubmit={handleAnalyze} className="animate-fade-up space-y-5">
                  <div className="glass-panel rounded-3xl p-5 sm:p-7">
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-300">
                          Step 02 · Scanning Studio
                        </span>
                        <h1 className="mt-0.5 font-display text-2xl font-bold text-white sm:text-3xl">
                          Capture or Upload Leaf Image
                        </h1>
                      </div>
                      <button
                        type="button"
                        onClick={() => goToStep("moisture")}
                        className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-emerald-400/35 hover:text-emerald-200"
                      >
                        <Droplets className="h-3.5 w-3.5 text-sky-300" />
                        {temperature !== "" ||
                        humidity !== "" ||
                        soilMoisture !== ""
                          ? `Sensors: ${temperature || "—"}°C · ${humidity || "—"}% · ${soilMoisture || "—"}%`
                          : "Add Soil & Moisture"}
                      </button>
                    </div>

                    <div className="relative">
                      <DualImageInput
                        selectedFile={selectedFile}
                        previewUrl={previewUrl}
                        onSelectFile={handleSelectFile}
                        onClear={handleClearFile}
                        disabled={analyzing}
                      />
                      {analyzing && (
                        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-emerald-400/50 bg-[#03080d]/82 p-6 text-center backdrop-blur-sm">
                          <div className="animate-scan-line pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_24px_rgba(52,211,153,0.95)]" />
                          <Loader2 className="mb-3 h-10 w-10 animate-spin text-emerald-400" />
                          <h3 className="font-display text-lg font-bold text-white">
                            {analyzeStage === 0
                              ? "Validating crop leaf image…"
                              : analyzeStage === 1
                                ? "Running 4-View Leaf-ROI TTA…"
                                : "Segmenting HSV lesions & risk…"}
                          </h3>
                          <p className="mt-1 font-mono text-[11px] uppercase tracking-widest text-emerald-300/90">
                            Stage {analyzeStage + 1} of 3 · MobileNetV2 + OpenCV
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Inline quick sensor override row + one-click Weather Auto-Fill */}
                    <div className="mt-6 rounded-2xl border border-white/10 bg-black/35 p-4">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                          Environmental Readings (Optional)
                        </span>
                        <button
                          type="button"
                          disabled={weatherQuickLoading}
                          onClick={handleQuickWeatherFill}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/15 px-3 py-1 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/25 disabled:opacity-50"
                        >
                          {weatherQuickLoading ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CloudSun className="h-3.5 w-3.5" />
                          )}
                          Auto-Fill Live Weather
                        </button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label
                          htmlFor="scan-temp"
                          className="mb-1 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400"
                        >
                          <Thermometer className="h-3.5 w-3.5 text-amber-300" />
                          Temp (°C)
                        </label>
                        <input
                          id="scan-temp"
                          type="number"
                          step="0.1"
                          value={temperature}
                          onChange={(e) => setTemperature(e.target.value)}
                          placeholder="Optional"
                          className="glass-input w-full rounded-xl px-3 py-2 font-mono text-sm placeholder:text-slate-600"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="scan-hum"
                          className="mb-1 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400"
                        >
                          <Droplets className="h-3.5 w-3.5 text-sky-300" />
                          Humidity (%)
                        </label>
                        <input
                          id="scan-hum"
                          type="number"
                          min="0"
                          max="100"
                          step="1"
                          value={humidity}
                          onChange={(e) => setHumidity(e.target.value)}
                          placeholder="0–100"
                          className="glass-input w-full rounded-xl px-3 py-2 font-mono text-sm placeholder:text-slate-600"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="scan-moist"
                          className="mb-1 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400"
                        >
                          <Waves className="h-3.5 w-3.5 text-emerald-300" />
                          Soil Moisture (%)
                        </label>
                        <input
                          id="scan-moist"
                          type="number"
                          min="0"
                          max="100"
                          step="1"
                          value={soilMoisture}
                          onChange={(e) => setSoilMoisture(e.target.value)}
                          placeholder="0–100"
                          className="glass-input w-full rounded-xl px-3 py-2 font-mono text-sm placeholder:text-slate-600"
                        />
                      </div>
                      </div>
                      {weatherQuickNote && (
                        <p className="mt-2 font-mono text-[10px] text-sky-300/90">
                          {weatherQuickNote}
                        </p>
                      )}
                    </div>

                    {analysisError && (
                      <div
                        role="alert"
                        className="mt-4 flex flex-col gap-3 rounded-2xl border border-rose-400/45 bg-rose-500/12 p-4 text-rose-100 sm:flex-row sm:items-start sm:justify-between"
                      >
                        <div className="flex items-start gap-3">
                          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" />
                          <div>
                            <h3 className="text-sm font-bold text-rose-200">
                              {invalidImageNotice
                                ? "Invalid Picture — Not a Crop Leaf"
                                : "Scan Error"}
                            </h3>
                            <p className="mt-1 text-xs leading-relaxed text-rose-100/90">
                              {analysisError}
                            </p>
                            {invalidImageNotice && (
                              <p className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-rose-200/80">
                                Do not upload screenshots, text pages, or documents — capture a clear close-up of a plant leaf.
                              </p>
                            )}
                          </div>
                        </div>
                        {invalidImageNotice && (
                          <button
                            type="button"
                            onClick={handleClearFile}
                            className="shrink-0 rounded-xl border border-rose-300/40 bg-rose-500/20 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-500/35"
                          >
                            Upload Correct Photo
                          </button>
                        )}
                      </div>
                    )}

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                      <p className="font-mono text-[11px] text-slate-500">
                        POST /api/predict · Automatically opens Step 03 Results &amp; saves to Supabase
                      </p>
                      <button
                        type="submit"
                        disabled={analyzing || !selectedFile}
                        className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-300 px-7 py-3.5 text-sm font-bold text-slate-950 shadow-glow transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {analyzing ? (
                          <>
                            <Loader2 className="h-5 w-5 animate-spin" />
                            Analyzing Crop Health…
                          </>
                        ) : (
                          <>
                            <ScanSearch className="h-5 w-5" />
                            Analyze Crop Health
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {/* STEP 03: RESULTS */}
              {activeStep === "results" && (
                <div className="animate-fade-up space-y-4">
                  <div className="no-print flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-sky-300">
                        Step 03 · Diagnostic Report &amp; Treatment Plan
                      </span>
                      <h1 className="mt-0.5 font-display text-2xl font-bold text-white sm:text-3xl">
                        Scan Results
                      </h1>
                    </div>
                    <button
                      type="button"
                      onClick={() => goToStep("scanner")}
                      className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
                    >
                      <Camera className="h-4 w-4" />
                      New Scan
                    </button>
                  </div>

                  {dbWarning && (
                    <div className="no-print rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                      {dbWarning}
                    </div>
                  )}

                  {activeReport ? (
                    <>
                      <ScanReport
                        report={activeReport}
                        originalImageUrl={activeReportOriginalUrl}
                        profile={profile}
                      />
                      <TeachAIPanel
                        sourceFile={
                          activeReportOriginalUrl === previewUrl
                            ? selectedFile
                            : null
                        }
                        predictedLabel={
                          activeReport?.prediction?.predicted_label || ""
                        }
                      />
                    </>
                  ) : (
                    <div className="glass-panel rounded-3xl p-12 text-center">
                      <FileSearch2 className="mx-auto mb-3 h-11 w-11 text-slate-500" />
                      <h2 className="font-display text-xl font-bold text-white">
                        No report open yet
                      </h2>
                      <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
                        Scan a crop leaf in Step 02, or click <strong className="text-slate-200">View</strong> on any saved scan in Step 04 · Graphs &amp; History.
                      </p>
                      <div className="mt-6 flex flex-wrap justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => goToStep("scanner")}
                          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400"
                        >
                          <Camera className="h-4 w-4" />
                          Go to Scanner
                        </button>
                        <button
                          type="button"
                          onClick={() => goToStep("analytics")}
                          className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
                        >
                          <BarChart3 className="h-4 w-4" />
                          Browse History
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* STEP 04: ANALYTICS GRAPHS & SCAN HISTORY */}
              {activeStep === "analytics" && (
                <div className="animate-fade-up space-y-6">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-300">
                      Step 04 · Analytics &amp; Archive
                    </span>
                    <h1 className="mt-0.5 font-display text-2xl font-bold text-white sm:text-3xl">
                      Graphs &amp; Scan History
                    </h1>
                    <p className="mt-1 text-sm text-slate-400">
                      Interactive trends computed live from your saved Supabase scan records.
                    </p>
                  </div>

                  <AnalyticsCharts scans={history} />

                  <TeachAIPanel
                    title="Local Crop Training Lab"
                    subtitle="Upload multiple photos of your exact local crops/diseases at once, inspect class counts, and run two-stage fine-tuning."
                  />

                  <ScanHistoryTable
                    scans={history}
                    loading={historyLoading}
                    deletingId={deletingId}
                    activeScanId={activeHistoryId}
                    onView={handleViewScan}
                    onDelete={handleDeleteScan}
                    isSupabaseConfigured={isSupabaseConfigured}
                    dbWarning={dbWarning}
                  />
                </div>
              )}

              {/* STEP 05: SOIL MOISTURE & CLIMATE */}
              {activeStep === "moisture" && (
                <div className="animate-fade-up space-y-5">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-cyan-300">
                      Step 05 · Environmental Telemetry
                    </span>
                    <h1 className="mt-0.5 font-display text-2xl font-bold text-white sm:text-3xl">
                      Condition of Moisture &amp; Field Climate
                    </h1>
                  </div>

                  <MoistureEnvironmentPanel
                    temperature={temperature}
                    humidity={humidity}
                    soilMoisture={soilMoisture}
                    onChangeTemp={setTemperature}
                    onChangeHumidity={setHumidity}
                    onChangeSoilMoisture={setSoilMoisture}
                    onReset={clearSensors}
                    onGoToScanner={() => goToStep("scanner")}
                    scans={history}
                    defaultLocation={profile?.farm_location || ""}
                  />
                </div>
              )}

              {/* Step-by-step Previous / Next Navigation Footer */}
              <div className="no-print flex items-center justify-between gap-3 border-t border-white/10 pt-4">
                {prevStep ? (
                  <button
                    type="button"
                    onClick={() => goToStep(prevStep.id)}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    {prevStep.number} · {prevStep.label}
                  </button>
                ) : (
                  <span />
                )}

                {nextStep && (
                  <button
                    type="button"
                    onClick={() => goToStep(nextStep.id)}
                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
                  >
                    Next: {nextStep.number} · {nextStep.label}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}
