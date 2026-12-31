import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowRight,
  Bug,
  CloudSun,
  Droplets,
  Loader2,
  MapPin,
  RotateCcw,
  Thermometer,
  Waves,
  Wind,
} from "lucide-react";
import {
  fetchWeatherByCity,
  fetchWeatherByGPS,
} from "../lib/weatherService";

function evalStatus(kind, rawValue) {
  if (rawValue === "" || rawValue === null || rawValue === undefined) {
    return {
      label: "Not Set",
      tone: "border-white/10 bg-white/5 text-slate-400",
      note: "Adjust slider or enter reading to evaluate risk.",
    };
  }
  const v = Number(rawValue);
  if (kind === "temp") {
    if (v >= 32 || v <= 10) {
      return {
        label: "Stress Zone",
        tone: "border-rose-400/35 bg-rose-500/15 text-rose-200",
        note: "Extreme temperature stresses foliage and increases pest/heat susceptibility.",
      };
    }
    if (v >= 24 && v <= 31) {
      return {
        label: "Watch (Warm)",
        tone: "border-amber-400/35 bg-amber-500/15 text-amber-200",
        note: "Favorable for bacterial spot, spider mites, and insect vectors.",
      };
    }
    return {
      label: "Optimal",
      tone: "border-emerald-400/35 bg-emerald-500/15 text-emerald-200",
      note: "Comfortable crop range (monitor late blight if humidity > 80%).",
    };
  }
  if (kind === "humidity") {
    if (v >= 80) {
      return {
        label: "High Risk",
        tone: "border-rose-400/35 bg-rose-500/15 text-rose-200",
        note: "Prolonged leaf wetness strongly accelerates fungal & bacterial outbreaks.",
      };
    }
    if (v >= 65) {
      return {
        label: "Moderate Watch",
        tone: "border-amber-400/35 bg-amber-500/15 text-amber-200",
        note: "Elevated moisture — improve canopy airflow and avoid evening watering.",
      };
    }
    if (v <= 40) {
      return {
        label: "Dry (Mite Risk)",
        tone: "border-amber-400/35 bg-amber-500/15 text-amber-200",
        note: "Low humidity encourages two-spotted spider mite & whitefly buildup.",
      };
    }
    return {
      label: "Balanced",
      tone: "border-emerald-400/35 bg-emerald-500/15 text-emerald-200",
      note: "Healthy humidity window limiting most foliar pathogens.",
    };
  }
  // soil moisture
  if (v >= 75) {
    return {
      label: "Waterlogged Risk",
      tone: "border-rose-400/35 bg-rose-500/15 text-rose-200",
      note: "High saturation fosters root/stem rots and lower-leaf splash infection.",
    };
  }
  if (v <= 28) {
    return {
      label: "Dry / Drought Stress",
      tone: "border-amber-400/35 bg-amber-500/15 text-amber-200",
      note: "Low moisture weakens immunity and amplifies mite/blight stress.",
    };
  }
  if (v >= 60) {
    return {
      label: "Moist (Watch)",
      tone: "border-sky-400/35 bg-sky-500/15 text-sky-200",
      note: "Slightly elevated canopy microclimate humidity — schedule drip carefully.",
    };
  }
  return {
    label: "Optimal Moisture",
    tone: "border-emerald-400/35 bg-emerald-500/15 text-emerald-200",
    note: "Well-balanced root zone moisture for healthy transpiration.",
  };
}

function previewPathogenRisks(tempRaw, humRaw, moistRaw) {
  const t = tempRaw === "" ? null : Number(tempRaw);
  const h = humRaw === "" ? null : Number(humRaw);
  const m = moistRaw === "" ? null : Number(moistRaw);

  const scoreToLevel = (pts) => (pts >= 4 ? "High" : pts >= 2 ? "Moderate" : "Normal");

  let fungal = 0;
  if (t !== null && t >= 15 && t <= 28) fungal += 2;
  if (h !== null) fungal += h >= 80 ? 2 : h >= 65 ? 1 : 0;
  if (m !== null) fungal += m >= 75 ? 2 : m >= 60 || m <= 25 ? 1 : 0;

  let bacterial = 0;
  if (t !== null) bacterial += t >= 24 && t <= 35 ? 2 : t >= 20 ? 1 : 0;
  if (h !== null) bacterial += h >= 80 ? 2 : h >= 65 ? 1 : 0;
  if (m !== null) bacterial += m >= 75 ? 2 : m >= 60 ? 1 : 0;

  let mites = 0;
  if (t !== null) mites += t >= 28 ? 2 : t >= 24 ? 1 : 0;
  if (h !== null) mites += h <= 40 ? 2 : h <= 55 ? 1 : 0;
  if (m !== null) mites += m <= 30 ? 2 : m <= 40 ? 1 : 0;

  let viral = 0;
  if (t !== null) viral += t >= 28 ? 2 : t >= 24 ? 1 : 0;
  if (h !== null) viral += h <= 45 ? 2 : h >= 85 ? 1 : 0;
  if (m !== null && (m <= 30 || m >= 80)) viral += 1;

  const hasAny = t !== null || h !== null || m !== null;
  const resolve = (pts) => (hasAny ? scoreToLevel(pts) : "Normal");

  return [
    {
      name: "Fungal / Oomycete",
      level: resolve(fungal),
      desc: "Blights, powdery mildew, scab, rust, leaf spots",
    },
    {
      name: "Bacterial Diseases",
      level: resolve(bacterial),
      desc: "Bacterial spot, citrus greening vectors",
    },
    {
      name: "Spider Mites & Pests",
      level: resolve(mites),
      desc: "Thrives in hot, dry, drought-stressed foliage",
    },
    {
      name: "Viral / Vector Spread",
      level: resolve(viral),
      desc: "Whitefly & aphid movement (TYLCV, ToMV)",
    },
  ];
}

function pillClass(level) {
  if (level === "High") return "border-rose-400/40 bg-rose-500/15 text-rose-200";
  if (level === "Moderate") return "border-amber-400/40 bg-amber-500/15 text-amber-200";
  return "border-emerald-400/40 bg-emerald-500/15 text-emerald-200";
}

export default function MoistureEnvironmentPanel({
  temperature,
  humidity,
  soilMoisture,
  onChangeTemp,
  onChangeHumidity,
  onChangeSoilMoisture,
  onReset,
  onGoToScanner,
  scans,
  defaultLocation = "",
}) {
  const [cityQuery, setCityQuery] = useState(defaultLocation || "");
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState("");
  const [liveWeather, setLiveWeather] = useState(null);

  useEffect(() => {
    if (!cityQuery && defaultLocation) {
      setCityQuery(defaultLocation);
    }
  }, [defaultLocation, cityQuery]);

  const applyWeatherData = (data) => {
    setLiveWeather(data);
    if (data.temperature !== null) onChangeTemp(String(data.temperature));
    if (data.humidity !== null) onChangeHumidity(String(data.humidity));
    if (data.soilMoisture !== null)
      onChangeSoilMoisture(String(data.soilMoisture));
  };

  const handleCityWeather = async (event) => {
    event?.preventDefault();
    setWeatherError("");
    setWeatherLoading(true);
    try {
      const data = await fetchWeatherByCity(cityQuery);
      applyWeatherData(data);
    } catch (err) {
      setWeatherError(err?.message || "Failed to fetch live weather.");
    } finally {
      setWeatherLoading(false);
    }
  };

  const handleGpsWeather = async () => {
    setWeatherError("");
    setWeatherLoading(true);
    try {
      const data = await fetchWeatherByGPS();
      applyWeatherData(data);
    } catch (err) {
      setWeatherError(err?.message || "Failed to fetch GPS weather.");
    } finally {
      setWeatherLoading(false);
    }
  };

  const tempStatus = evalStatus("temp", temperature);
  const humStatus = evalStatus("humidity", humidity);
  const moistStatus = evalStatus("soil", soilMoisture);

  const pathogenRisks = useMemo(
    () => previewPathogenRisks(temperature, humidity, soilMoisture),
    [temperature, humidity, soilMoisture],
  );

  const sensorHistory = useMemo(() => {
    return [...scans]
      .reverse()
      .filter(
        (s) =>
          s.temperature !== null ||
          s.humidity !== null ||
          s.soil_moisture !== null,
      )
      .slice(-14)
      .map((s, idx) => ({
        name: s.created_at
          ? new Date(s.created_at).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
            })
          : `#${idx + 1}`,
        Temp: s.temperature !== null ? Number(s.temperature) : null,
        Humidity: s.humidity !== null ? Number(s.humidity) : null,
        Moisture: s.soil_moisture !== null ? Number(s.soil_moisture) : null,
      }));
  }, [scans]);

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 sm:p-6">
        <div>
          <h2 className="font-display text-xl font-bold text-white">
            Soil Moisture &amp; Field Microclimate
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Configure your current plot conditions — values automatically feed into every leaf scan sent to <code className="font-mono text-emerald-300">POST /api/predict</code>.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear Values
          </button>
          <button
            type="button"
            onClick={onGoToScanner}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-4 py-2 text-xs font-bold text-slate-950 shadow-glow transition hover:brightness-110"
          >
            Apply &amp; Scan Leaf
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Live Weather API Auto-Fill (Open-Meteo — Keyless) */}
      <div className="glass-panel rounded-3xl border border-sky-400/20 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/15 text-sky-300">
              <CloudSun className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Live Weather Auto-Fill
              </h3>
              <p className="text-xs text-slate-400">
                Fetch real-time temperature, humidity &amp; estimated soil moisture via Open-Meteo (no API key needed).
              </p>
            </div>
          </div>

          {liveWeather && (
            <span className="rounded-full border border-emerald-400/35 bg-emerald-500/10 px-3 py-1 font-mono text-[11px] text-emerald-200">
              {liveWeather.conditionText} · Wind {liveWeather.windSpeedKmh} km/h · Precip {liveWeather.precipitationMm} mm
            </span>
          )}
        </div>

        <form
          onSubmit={handleCityWeather}
          className="mt-4 flex flex-col gap-2.5 sm:flex-row"
        >
          <div className="relative flex-1">
            <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              placeholder="Enter city or farm location (e.g., Nashik, Bengaluru)…"
              className="glass-input w-full rounded-xl py-2.5 pl-10 pr-4 text-sm placeholder:text-slate-500"
            />
          </div>
          <button
            type="submit"
            disabled={weatherLoading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/20 px-4 py-2.5 text-xs font-bold text-sky-100 transition hover:bg-sky-500/30 disabled:opacity-50"
          >
            {weatherLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CloudSun className="h-4 w-4" />
            )}
            Auto-Fill Weather
          </button>
          <button
            type="button"
            disabled={weatherLoading}
            onClick={handleGpsWeather}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10 disabled:opacity-50"
          >
            <MapPin className="h-4 w-4 text-emerald-400" />
            Use GPS
          </button>
        </form>

        {weatherError && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300" />
            <span>{weatherError}</span>
          </div>
        )}

        {liveWeather && (
          <p className="mt-2.5 font-mono text-[10px] text-slate-400">
            Loaded from <span className="text-sky-300">{liveWeather.locationName}</span> · Updated{" "}
            {new Date(liveWeather.fetchedAt).toLocaleTimeString()} · Soil moisture is a satellite/model surface estimate (0–1 cm).
          </p>
        )}
      </div>

      {/* 3 Large Interactive Gauge Control Cards */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Temperature */}
        <div className="glass-panel flex flex-col justify-between rounded-3xl p-5">
          <div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-slate-300">
                <Thermometer className="h-4 w-4 text-amber-300" />
                Temperature
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${tempStatus.tone}`}
              >
                {tempStatus.label}
              </span>
            </div>

            <div className="my-5 flex items-baseline gap-1.5">
              <span className="font-display text-4xl font-bold text-white">
                {temperature === "" ? "—" : temperature}
              </span>
              <span className="font-mono text-sm text-amber-300">°C</span>
            </div>

            <input
              type="range"
              min="0"
              max="50"
              step="0.5"
              value={temperature === "" ? 24 : temperature}
              onChange={(e) => onChangeTemp(e.target.value)}
              aria-label="Temperature slider"
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-gradient-to-r from-sky-500/40 via-emerald-400/50 to-rose-500/50 accent-amber-300"
            />
            <div className="mt-1.5 flex justify-between font-mono text-[10px] text-slate-500">
              <span>0°C</span>
              <span>25°C</span>
              <span>50°C</span>
            </div>

            <input
              type="number"
              step="0.1"
              value={temperature}
              onChange={(e) => onChangeTemp(e.target.value)}
              placeholder="Enter exact °C"
              className="glass-input mt-4 w-full rounded-xl px-3.5 py-2 font-mono text-sm placeholder:text-slate-600"
            />
          </div>
          <p className="mt-4 text-xs leading-relaxed text-slate-400">
            {tempStatus.note}
          </p>
        </div>

        {/* Humidity */}
        <div className="glass-panel flex flex-col justify-between rounded-3xl p-5">
          <div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-slate-300">
                <Droplets className="h-4 w-4 text-sky-300" />
                Air Humidity
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${humStatus.tone}`}
              >
                {humStatus.label}
              </span>
            </div>

            <div className="my-5 flex items-baseline gap-1.5">
              <span className="font-display text-4xl font-bold text-white">
                {humidity === "" ? "—" : humidity}
              </span>
              <span className="font-mono text-sm text-sky-300">%</span>
            </div>

            <input
              type="range"
              min="0"
              max="100"
              step="1"
              value={humidity === "" ? 55 : humidity}
              onChange={(e) => onChangeHumidity(e.target.value)}
              aria-label="Humidity slider"
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-gradient-to-r from-amber-500/40 via-emerald-400/50 to-sky-500/60 accent-sky-300"
            />
            <div className="mt-1.5 flex justify-between font-mono text-[10px] text-slate-500">
              <span>0%</span>
              <span>50%</span>
              <span>100%</span>
            </div>

            <input
              type="number"
              min="0"
              max="100"
              step="1"
              value={humidity}
              onChange={(e) => onChangeHumidity(e.target.value)}
              placeholder="Enter exact %"
              className="glass-input mt-4 w-full rounded-xl px-3.5 py-2 font-mono text-sm placeholder:text-slate-600"
            />
          </div>
          <p className="mt-4 text-xs leading-relaxed text-slate-400">
            {humStatus.note}
          </p>
        </div>

        {/* Soil Moisture */}
        <div className="glass-panel flex flex-col justify-between rounded-3xl p-5">
          <div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-slate-300">
                <Waves className="h-4 w-4 text-emerald-300" />
                Soil Moisture
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${moistStatus.tone}`}
              >
                {moistStatus.label}
              </span>
            </div>

            <div className="my-5 flex items-baseline gap-1.5">
              <span className="font-display text-4xl font-bold text-white">
                {soilMoisture === "" ? "—" : soilMoisture}
              </span>
              <span className="font-mono text-sm text-emerald-300">%</span>
            </div>

            <input
              type="range"
              min="0"
              max="100"
              step="1"
              value={soilMoisture === "" ? 48 : soilMoisture}
              onChange={(e) => onChangeSoilMoisture(e.target.value)}
              aria-label="Soil moisture slider"
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-gradient-to-r from-amber-500/40 via-emerald-400/60 to-cyan-500/60 accent-emerald-400"
            />
            <div className="mt-1.5 flex justify-between font-mono text-[10px] text-slate-500">
              <span>Dry</span>
              <span>Balanced</span>
              <span>Saturated</span>
            </div>

            <input
              type="number"
              min="0"
              max="100"
              step="1"
              value={soilMoisture}
              onChange={(e) => onChangeSoilMoisture(e.target.value)}
              placeholder="Enter exact %"
              className="glass-input mt-4 w-full rounded-xl px-3.5 py-2 font-mono text-sm placeholder:text-slate-600"
            />
          </div>
          <p className="mt-4 text-xs leading-relaxed text-slate-400">
            {moistStatus.note}
          </p>
        </div>
      </div>

      {/* Live Pathogen Risk Simulator */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Live Pathogen Outbreak Simulator
            </h3>
            <p className="text-xs text-slate-400">
              Real-time preview using the same agronomic thresholds as the backend risk engine.
            </p>
          </div>
          <Bug className="h-4 w-4 text-amber-300" />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {pathogenRisks.map((risk) => (
            <div
              key={risk.name}
              className="rounded-2xl border border-white/10 bg-[#04090f]/70 p-4"
            >
              <span
                className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${pillClass(
                  risk.level,
                )}`}
              >
                {risk.level} Risk
              </span>
              <h4 className="mt-2.5 font-display text-sm font-semibold text-white">
                {risk.name}
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                {risk.desc}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Historical Environmental Trend Chart */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Recorded Moisture &amp; Climate History
            </h3>
            <p className="text-xs text-slate-400">
              Logged readings from your past Supabase crop scans
            </p>
          </div>
          <Wind className="h-4 w-4 text-cyan-300" />
        </div>

        {sensorHistory.length > 0 ? (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sensorHistory}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(5,11,19,0.95)",
                    borderColor: "rgba(255,255,255,0.15)",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Line
                  type="monotone"
                  dataKey="Temp"
                  name="Temp (°C)"
                  stroke="#fbbf24"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="Humidity"
                  name="Humidity (%)"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="Moisture"
                  name="Soil Moisture (%)"
                  stroke="#34d399"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] py-10 text-center text-xs text-slate-400">
            Scan a leaf with Temperature, Humidity, or Soil Moisture filled in to plot your field climate trend here.
          </div>
        )}
      </div>
    </div>
  );
}
