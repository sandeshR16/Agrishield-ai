import { useMemo } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, BarChart3, PieChart as PieIcon, ShieldAlert } from "lucide-react";

const SEVERITY_COLORS = {
  None: "#34d399",
  Low: "#38bdf8",
  Medium: "#fbbf24",
  High: "#fb7185",
};

const RISK_COLORS = {
  Normal: "#34d399",
  Moderate: "#fbbf24",
  High: "#fb7185",
};

function DarkTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-white/15 bg-[#050b13]/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      {label && (
        <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
          {label}
        </div>
      )}
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-300">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: entry.color || entry.fill }}
            />
            {entry.name}
          </span>
          <span className="font-mono font-semibold text-white">
            {typeof entry.value === "number" ? entry.value.toFixed(1) : entry.value}
            {entry.unit || ""}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function AnalyticsCharts({ scans }) {
  const { trendData, severityData, riskData, cropData } = useMemo(() => {
    const ordered = [...scans].reverse();
    const trend = ordered.slice(-14).map((s, idx) => ({
      name: s.created_at
        ? new Date(s.created_at).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          })
        : `#${idx + 1}`,
      Confidence: Number(s.confidence ?? 0),
      Affected: Number(s.affected_area_percent ?? 0),
    }));

    const sevCounts = { None: 0, Low: 0, Medium: 0, High: 0 };
    const riskCounts = { Normal: 0, Moderate: 0, High: 0 };
    const cropMap = new Map();

    scans.forEach((s) => {
      const sev = s.severity && sevCounts[s.severity] !== undefined ? s.severity : "None";
      sevCounts[sev] += 1;

      const rsk =
        s.environmental_risk && riskCounts[s.environmental_risk] !== undefined
          ? s.environmental_risk
          : "Normal";
      riskCounts[rsk] += 1;

      const cropKey = s.crop || "Unknown";
      cropMap.set(cropKey, (cropMap.get(cropKey) || 0) + 1);
    });

    const sevArr = Object.entries(sevCounts)
      .map(([name, value]) => ({ name, value }))
      .filter((item) => item.value > 0);

    const riskArr = Object.entries(riskCounts).map(([name, count]) => ({
      name,
      Scans: count,
      fill: RISK_COLORS[name],
    }));

    const cropArr = Array.from(cropMap.entries())
      .map(([crop, count]) => ({ crop, Scans: count }))
      .sort((a, b) => b.Scans - a.Scans)
      .slice(0, 6);

    return {
      trendData: trend,
      severityData: sevArr,
      riskData: riskArr,
      cropData: cropArr,
    };
  }, [scans]);

  if (scans.length === 0) {
    return (
      <div className="glass-panel rounded-3xl p-10 text-center">
        <BarChart3 className="mx-auto mb-3 h-10 w-10 text-slate-500" />
        <h3 className="font-display text-lg font-semibold text-white">
          No analytics data yet
        </h3>
        <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
          Complete your first crop leaf scan in Step 02 to unlock live confidence trends, severity distribution, crop breakdown, and environmental risk charts.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* 1. Confidence & Affected Area Trend */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Confidence vs. Affected Leaf Area
            </h3>
            <p className="text-xs text-slate-400">
              Latest {trendData.length} scans across time
            </p>
          </div>
          <Activity className="h-4 w-4 text-emerald-400" />
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trendData}>
              <defs>
                <linearGradient id="gradConf" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#34d399" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#34d399" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="gradAff" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#fb7185" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#fb7185" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
              <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
              <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} unit="%" />
              <Tooltip content={<DarkTooltip />} />
              <Legend wrapperStyle={{ fontSize: "11px" }} />
              <Area
                type="monotone"
                dataKey="Confidence"
                stroke="#34d399"
                strokeWidth={2}
                fill="url(#gradConf)"
                unit="%"
              />
              <Area
                type="monotone"
                dataKey="Affected"
                stroke="#fb7185"
                strokeWidth={2}
                fill="url(#gradAff)"
                unit="%"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 2. Severity Distribution Donut */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Severity Distribution
            </h3>
            <p className="text-xs text-slate-400">
              Breakdown across {scans.length} saved scan{scans.length === 1 ? "" : "s"}
            </p>
          </div>
          <PieIcon className="h-4 w-4 text-sky-400" />
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={severityData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={86}
                paddingAngle={4}
              >
                {severityData.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={SEVERITY_COLORS[entry.name] || "#64748b"}
                    stroke="rgba(3,6,10,0.8)"
                    strokeWidth={2}
                  />
                ))}
              </Pie>
              <Tooltip content={<DarkTooltip />} />
              <Legend wrapperStyle={{ fontSize: "11px" }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 3. Environmental Risk Split */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Environmental Risk Alerts
            </h3>
            <p className="text-xs text-slate-400">
              Count of scans by weather/moisture risk level
            </p>
          </div>
          <ShieldAlert className="h-4 w-4 text-amber-300" />
        </div>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={riskData}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
              <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
              <YAxis allowDecimals={false} stroke="#64748b" fontSize={11} />
              <Tooltip content={<DarkTooltip />} />
              <Bar dataKey="Scans" radius={[8, 8, 0, 0]}>
                {riskData.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 4. Top Scanned Crops */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Most Scanned Crops
            </h3>
            <p className="text-xs text-slate-400">
              Activity volume across your registered crops
            </p>
          </div>
          <BarChart3 className="h-4 w-4 text-cyan-300" />
        </div>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={cropData} layout="vertical" margin={{ left: 10 }}>
              <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
              <XAxis type="number" allowDecimals={false} stroke="#64748b" fontSize={11} />
              <YAxis
                type="category"
                dataKey="crop"
                width={96}
                stroke="#94a3b8"
                fontSize={11}
              />
              <Tooltip content={<DarkTooltip />} />
              <Bar dataKey="Scans" fill="#38bdf8" radius={[0, 8, 8, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
