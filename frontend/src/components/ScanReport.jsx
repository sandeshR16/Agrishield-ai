import { useState } from "react";
import {
  AlertTriangle,
  Bug,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Droplets,
  FlaskConical,
  Leaf,
  Printer,
  ShieldAlert,
  Sprout,
  Stethoscope,
  Thermometer,
  Waves,
} from "lucide-react";

const TABS = [
  { key: "symptoms", label: "Symptoms", icon: Stethoscope, accent: "text-sky-300" },
  { key: "organic_controls", label: "Organic Controls", icon: Leaf, accent: "text-emerald-300" },
  { key: "chemical_controls", label: "Chemical Controls", icon: FlaskConical, accent: "text-amber-300" },
  { key: "field_care", label: "Field Care", icon: Sprout, accent: "text-cyan-300" },
];

function badgeStyles(value) {
  const normalized = String(value || "").toLowerCase();
  if (normalized === "high") {
    return "border-rose-400/40 bg-rose-500/15 text-rose-200";
  }
  if (normalized === "medium" || normalized === "moderate") {
    return "border-amber-400/40 bg-amber-500/15 text-amber-200";
  }
  if (normalized === "low") {
    return "border-sky-400/40 bg-sky-500/15 text-sky-200";
  }
  return "border-emerald-400/40 bg-emerald-500/15 text-emerald-200";
}

function severityStrokeColor(severity) {
  switch (String(severity || "").toLowerCase()) {
    case "high":
      return "#fb7185";
    case "medium":
      return "#fbbf24";
    case "low":
      return "#38bdf8";
    default:
      return "#34d399";
  }
}

export default function ScanReport({ report, originalImageUrl, profile = null }) {
  const [activeTab, setActiveTab] = useState("symptoms");
  const [copied, setCopied] = useState(false);

  if (!report) return null;

  const prediction = report.prediction || {};
  const cv = report.cv_analysis || {};
  const management = report.management || {};
  const env = report.environment || {};
  const riskNotes = Array.isArray(report.risk_notes) ? report.risk_notes : [];
  const topPredictions = Array.isArray(prediction.top_predictions)
    ? prediction.top_predictions
    : [];

  const confidence = Number(prediction.confidence ?? 0);
  const affectedPercent = Number(cv.affected_area_percent ?? 0);
  const healthyPercent = Number(
    cv.healthy_area_percent ?? Math.max(0, 100 - affectedPercent),
  );
  const lesionCount = Number(cv.lesion_count ?? 0);

  const annotatedDataUrl = cv.annotated_image_base64
    ? cv.annotated_image_base64.startsWith("data:")
      ? cv.annotated_image_base64
      : `data:image/png;base64,${cv.annotated_image_base64}`
    : null;

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const clampedAffected = Math.min(100, Math.max(0, affectedPercent));
  const dashOffset = circumference - (clampedAffected / 100) * circumference;

  const formattedTime = report.timestamp
    ? new Date(report.timestamp).toLocaleString()
    : "—";

  const isHealthy =
    String(management.pathogen_type || "").toLowerCase() === "healthy" ||
    String(management.condition || "").toLowerCase() === "healthy";

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadAnnotated = () => {
    if (!annotatedDataUrl) return;
    const link = document.createElement("a");
    link.href = annotatedDataUrl;
    link.download = `cropguard-lesion-scan-${report.scan_id ?? "report"}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleCopySummary = async () => {
    const lines = [
      `AgriShield / CropGuard AI Diagnostic Report (Scan #${report.scan_id ?? "—"})`,
      `Crop: ${management.crop || "Unknown"}`,
      `Condition: ${management.condition || prediction.predicted_label || "Unknown"}`,
      `Pathogen: ${management.pathogen_type || "Unknown"}`,
      `Confidence: ${confidence.toFixed(1)}% (${prediction.tta_views || 4}-view TTA)`,
      `Affected Area: ${affectedPercent.toFixed(1)}% | Severity: ${cv.severity || "None"}`,
      `Environmental Risk: ${report.environmental_risk || "Normal"}`,
      report.flag_for_expert_review ? "⚠️ FLAGGED FOR EXPERT AGRONOMIST REVIEW" : "",
      "",
      "Organic Controls:",
      ...(management.organic_controls || []).map((x) => `- ${x}`),
      "",
      "Chemical Controls:",
      ...(management.chemical_controls || []).map((x) => `- ${x}`),
      "",
      "Field Care:",
      ...(management.field_care || []).map((x) => `- ${x}`),
    ].filter((l) => l !== undefined);

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      id="printable-report"
      className="print-report-root glass-panel animate-fade-up rounded-3xl p-5 sm:p-7"
    >
      {/* Print-only Executive Branding & Farm Header */}
      <div className="mb-5 hidden border-b-2 border-emerald-600 pb-4 print:block">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-700">
              AgriShield · CropGuard AI Diagnostic Sheet
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">
              Crop Disease &amp; Risk Assessment Report
            </h1>
            <p className="text-xs text-slate-600">
              Early Detection, OpenCV HSV Lesion Analysis &amp; Pathogen-Aware Management Protocol
            </p>
          </div>
          <div className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-right font-mono text-[11px]">
            <div className="font-bold">Report #{report.scan_id ?? "—"}</div>
            <div>{formattedTime}</div>
          </div>
        </div>
        {profile && (profile.full_name || profile.farm_location || profile.primary_crops) && (
          <div className="mt-3 grid grid-cols-4 gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px]">
            <div>
              <div className="font-mono text-[9px] uppercase text-slate-500">Grower</div>
              <div className="font-semibold">{profile.full_name || "—"}</div>
            </div>
            <div>
              <div className="font-mono text-[9px] uppercase text-slate-500">Location</div>
              <div className="font-semibold">{profile.farm_location || "—"}</div>
            </div>
            <div>
              <div className="font-mono text-[9px] uppercase text-slate-500">Land / Soil</div>
              <div className="font-semibold">
                {profile.land_area ? `${profile.land_area} ${profile.land_unit || "Acres"}` : profile.farm_size || "—"}
                {profile.soil_type ? ` · ${profile.soil_type}` : ""}
              </div>
            </div>
            <div>
              <div className="font-mono text-[9px] uppercase text-slate-500">Registered Crops</div>
              <div className="font-semibold">{profile.primary_crops || "—"}</div>
            </div>
          </div>
        )}
      </div>

      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-slate-400">
            <span>Scan #{report.scan_id ?? "Saved"}</span>
            <span className="text-slate-600">•</span>
            <span className="truncate">{report.filename || "leaf-scan.jpg"}</span>
            <span className="text-slate-600">•</span>
            <span>{formattedTime}</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {management.crop || "Crop"} —{" "}
              <span className={isHealthy ? "text-emerald-400" : "text-sky-300"}>
                {management.condition || prediction.predicted_label || "Unknown"}
              </span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="print-badge inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-xs text-slate-200">
              {isHealthy ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Bug className="h-3.5 w-3.5 text-amber-300" />
              )}
              Pathogen: {management.pathogen_type || "Unknown"}
            </span>

            <span
              className={`print-badge inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-semibold ${badgeStyles(
                cv.severity,
              )}`}
            >
              Severity: {cv.severity || "None"}
            </span>

            <span
              className={`print-badge inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-semibold ${badgeStyles(
                report.environmental_risk,
              )}`}
            >
              Env Risk: {report.environmental_risk || "Normal"}
            </span>

            {prediction.tta_views > 1 && (
              <span className="print-badge inline-flex items-center gap-1 rounded-full border border-sky-400/25 bg-sky-500/10 px-2.5 py-1 font-mono text-[11px] text-sky-200">
                {prediction.tta_views}-View TTA ·{" "}
                {prediction.model_source === "fine_tuned" ? "Fine-Tuned" : "Base"}
              </span>
            )}
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-sky-400/40 hover:bg-sky-500/15 hover:text-sky-200 sm:text-sm"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-300" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copy Summary
              </>
            )}
          </button>

          {annotatedDataUrl && (
            <button
              type="button"
              onClick={handleDownloadAnnotated}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-emerald-400/40 hover:bg-emerald-500/15 hover:text-emerald-200 sm:text-sm"
            >
              <Download className="h-4 w-4" />
              Save Map PNG
            </button>
          )}

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-glow transition hover:brightness-110 sm:text-sm"
          >
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Alert Banners */}
      {(prediction.low_confidence_warning || report.flag_for_expert_review) && (
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {prediction.low_confidence_warning && (
            <div className="print-card flex items-start gap-3 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
              <div>
                <h3 className="text-sm font-semibold text-amber-200">
                  Low-Confidence Prediction Warning
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-amber-100/80">
                  {prediction.confidence_message ||
                    `Model confidence is ${confidence.toFixed(2)}% (below 65%). Retake the photo closer to the leaf with bright, even lighting and minimal background clutter before applying chemical controls.`}
                </p>
              </div>
            </div>
          )}

          {report.flag_for_expert_review && (
            <div className="print-card flex items-start gap-3 rounded-2xl border border-rose-400/40 bg-rose-500/10 p-4">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 animate-pulse text-rose-300" />
              <div>
                <h3 className="text-sm font-semibold text-rose-200">
                  Flagged for Expert Agronomist Review
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-rose-100/80">
                  Severity or environmental risk is rated <strong>High</strong>. Confirm diagnosis with a local agricultural extension officer and prioritize rapid containment.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Side-by-Side Image Comparison */}
      <div
        className={`mt-6 grid gap-4 ${
          originalImageUrl && annotatedDataUrl ? "md:grid-cols-2" : "grid-cols-1"
        }`}
      >
        {originalImageUrl && (
          <div className="print-card overflow-hidden rounded-2xl border border-white/10 bg-[#04090f]">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
              <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-slate-300">
                Original Leaf Photo
              </span>
              <span className="font-mono text-[10px] text-slate-500">
                Input Frame
              </span>
            </div>
            <div className="flex aspect-[4/3] w-full items-center justify-center bg-black/50 p-2">
              <img
                src={originalImageUrl}
                alt="Original uploaded crop leaf"
                className="h-full w-full rounded-lg object-contain"
              />
            </div>
          </div>
        )}

        {annotatedDataUrl && (
          <div className="print-card overflow-hidden rounded-2xl border border-emerald-400/25 bg-[#04090f]">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
              <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-emerald-300">
                AI-Annotated Lesion Map
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                {lesionCount} region{lesionCount === 1 ? "" : "s"} highlighted
              </span>
            </div>
            <div className="flex aspect-[4/3] w-full items-center justify-center bg-black/50 p-2">
              <img
                src={annotatedDataUrl}
                alt="OpenCV HSV annotated diseased lesions"
                className="h-full w-full rounded-lg object-contain"
              />
            </div>
          </div>
        )}
      </div>

      {/* Diagnostic Telemetry Grid */}
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {/* Confidence + Top 3 Predictions */}
        <div className="print-card glass-panel-subtle rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              AI Model Confidence
            </span>
            <span
              className={`font-mono text-lg font-bold ${
                prediction.low_confidence_warning
                  ? "text-amber-300"
                  : "text-emerald-300"
              }`}
            >
              {confidence.toFixed(1)}%
            </span>
          </div>

          <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className={`aurora-wipe-x h-full rounded-full transition-all duration-700 ${
                prediction.low_confidence_warning
                  ? "bg-gradient-to-r from-amber-500 to-yellow-300"
                  : "bg-gradient-to-r from-emerald-500 to-cyan-300"
              }`}
              style={{
                width: `${Math.min(100, Math.max(0, confidence))}%`,
                "--ad": "1.1s",
                "--at": "0.35s",
              }}
            />
          </div>

          <div className="mt-5">
            <p className="mb-2.5 font-mono text-[10px] uppercase tracking-widest text-slate-500">
              Top 3 Predictions
            </p>
            <div className="space-y-2.5">
              {topPredictions.map((item, idx) => (
                <div key={`${item.label}-${idx}`} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-slate-200">
                      {idx + 1}. {item.label}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-slate-400">
                      {Number(item.score ?? 0).toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full ${
                        idx === 0 ? "bg-emerald-400" : "bg-sky-400/60"
                      }`}
                      style={{
                        width: `${Math.min(100, Math.max(0, Number(item.score ?? 0)))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Visual Lesion Severity Ring */}
        <div className="print-card glass-panel-subtle flex flex-col justify-between rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              Leaf Lesion Severity
            </span>
            <span
              className={`print-badge rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${badgeStyles(
                cv.severity,
              )}`}
            >
              {cv.severity || "None"}
            </span>
          </div>

          <div className="my-4 flex items-center gap-5">
            <div className="relative h-28 w-28 shrink-0">
              <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
                <circle
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="10"
                />
                <circle
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke={severityStrokeColor(cv.severity)}
                  strokeWidth="10"
                  strokeLinecap="round"
                  pathLength="1"
                  strokeDasharray="1"
                  className="aurora-draw-ring"
                  style={{
                    opacity: clampedAffected > 0 ? 1 : 0.2,
                    "--dash-target": String(1 - clampedAffected / 100),
                  }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-lg font-bold text-white">
                  {affectedPercent.toFixed(1)}%
                </span>
                <span className="font-mono text-[9px] uppercase tracking-wider text-slate-400">
                  Affected
                </span>
              </div>
            </div>

            <div className="flex-1 space-y-2.5 text-xs">
              <div className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2">
                <span className="text-slate-400">Healthy Tissue</span>
                <span className="font-mono font-semibold text-emerald-300">
                  {healthyPercent.toFixed(1)}%
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2">
                <span className="text-slate-400">Diseased Area</span>
                <span className="font-mono font-semibold text-rose-300">
                  {affectedPercent.toFixed(1)}%
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2">
                <span className="text-slate-400">Lesion Contours</span>
                <span className="font-mono font-semibold text-sky-300">
                  {lesionCount}
                </span>
              </div>
            </div>
          </div>

          <p className="font-mono text-[10px] text-slate-500">
            HSV segmentation: None (Healthy) · Low &lt;15% · Medium 15–40% · High &gt;40%
          </p>
        </div>

        {/* Environmental Risk Engine */}
        <div className="print-card glass-panel-subtle flex flex-col rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              Environmental Risk
            </span>
            <span
              className={`print-badge rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${badgeStyles(
                report.environmental_risk,
              )}`}
            >
              {report.environmental_risk || "Normal"}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-white/5 bg-white/[0.03] p-2.5 text-center">
              <Thermometer className="mx-auto h-4 w-4 text-amber-300" />
              <div className="mt-1 font-mono text-xs font-semibold text-white">
                {env.temperature != null ? `${env.temperature}°C` : "—"}
              </div>
              <div className="text-[10px] text-slate-500">Temp</div>
            </div>
            <div className="rounded-xl border border-white/5 bg-white/[0.03] p-2.5 text-center">
              <Droplets className="mx-auto h-4 w-4 text-sky-300" />
              <div className="mt-1 font-mono text-xs font-semibold text-white">
                {env.humidity != null ? `${env.humidity}%` : "—"}
              </div>
              <div className="text-[10px] text-slate-500">Humidity</div>
            </div>
            <div className="rounded-xl border border-white/5 bg-white/[0.03] p-2.5 text-center">
              <Waves className="mx-auto h-4 w-4 text-emerald-300" />
              <div className="mt-1 font-mono text-xs font-semibold text-white">
                {env.soil_moisture != null ? `${env.soil_moisture}%` : "—"}
              </div>
              <div className="text-[10px] text-slate-500">Moisture</div>
            </div>
          </div>

          <div className="mt-4 flex-1 space-y-2 overflow-y-auto pr-1">
            <p className="font-mono text-[10px] uppercase tracking-widest text-slate-500">
              Risk Notes
            </p>
            {riskNotes.length > 0 ? (
              <ul className="space-y-1.5 text-xs leading-relaxed text-slate-300">
                {riskNotes.map((note, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">No risk alerts triggered.</p>
            )}
          </div>
        </div>
      </div>

      {/* Management Plan Tabs (Interactive on Screen, All 4 Shown on Print) */}
      <div className="mt-6 rounded-2xl border border-white/10 bg-[#04090f]/75 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-white">
              Recommended Management Plan
            </h3>
            <p className="text-xs text-slate-400">
              Tailored agronomic protocol for {management.crop || "crop"} ({management.condition || "condition"}).
            </p>
          </div>

          <div className="no-print flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-black/40 p-1">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    isActive
                      ? "bg-emerald-500/20 text-white ring-1 ring-emerald-400/40"
                      : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${isActive ? tab.accent : ""}`} />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive single-tab content on screen */}
        <div className="no-print pt-4">
          {(() => {
            const current = TABS.find((t) => t.key === activeTab) || TABS[0];
            const Icon = current.icon;
            const items = Array.isArray(management[current.key])
              ? management[current.key]
              : [];

            return items.length > 0 ? (
              <ul className="grid gap-3 md:grid-cols-2">
                {items.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 rounded-xl border border-white/8 bg-white/[0.03] p-3.5 text-sm leading-relaxed text-slate-200"
                  >
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5">
                      <Icon className={`h-3.5 w-3.5 ${current.accent}`} />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-400">
                No guidance entries available for this section.
              </p>
            );
          })()}
        </div>

        {/* Print-only view renders all 4 Management Plan sections */}
        <div className="print-show-all-tabs mt-4 hidden">
          {TABS.map((tab) => {
            const items = Array.isArray(management[tab.key])
              ? management[tab.key]
              : [];
            return (
              <div
                key={tab.key}
                className="print-card rounded-lg border border-slate-300 p-3"
              >
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wider">
                  {tab.label}
                </h4>
                <ul className="list-disc space-y-1 pl-4 text-xs">
                  {items.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      {/* Print-only Executive Footer */}
      <footer className="print-only-block mt-5 hidden border-t border-slate-300 pt-3 text-center text-[10px] text-slate-500">
        Generated by AgriShield / CropGuard AI (MobileNetV2 4-View TTA + OpenCV HSV Lesion Engine). Always verify severe cases and chemical treatments with a certified local agricultural extension officer.
      </footer>
    </section>
  );
}
