import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Droplets,
  FileText,
  Layers,
  Loader2,
  MapPin,
  Phone,
  Plus,
  Ruler,
  Save,
  ShieldCheck,
  Sprout,
  User,
  X,
} from "lucide-react";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";
import MatrixScene from "../components/MatrixScene";
import Navbar from "../components/Navbar";

const LAND_UNITS = ["Acres", "Hectares", "Bigha", "Sq. Meters"];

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

const QUICK_CROPS = [
  "Tomato",
  "Potato",
  "Grape",
  "Apple",
  "Corn (Maize)",
  "Bell Pepper",
  "Peach",
  "Strawberry",
  "Squash",
  "Orange",
  "Cherry",
  "Blueberry",
  "Raspberry",
  "Soybean",
];

const EMPTY_PROFILE = {
  full_name: "",
  phone: "",
  farm_location: "",
  land_area: "",
  land_unit: "Acres",
  soil_type: "Loamy",
  irrigation_type: "Drip Irrigation",
  survey_number: "",
  primary_crops: "",
  secondary_crops: "",
  land_notes: "",
};

export default function ProfilePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [customCrop, setCustomCrop] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      if (!user || !isSupabaseConfigured) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      const { data, error: fetchError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (!active) return;

      if (fetchError) {
        setError(
          `Could not load profile: ${fetchError.message}. Verify your Supabase profiles table schema.`,
        );
      } else if (data) {
        setProfile({
          full_name: data.full_name || "",
          phone: data.phone || "",
          farm_location: data.farm_location || "",
          land_area:
            data.land_area !== null && data.land_area !== undefined
              ? String(data.land_area)
              : "",
          land_unit: data.land_unit || "Acres",
          soil_type: data.soil_type || "Loamy",
          irrigation_type: data.irrigation_type || "Drip Irrigation",
          survey_number: data.survey_number || "",
          primary_crops: data.primary_crops || "",
          secondary_crops: data.secondary_crops || "",
          land_notes: data.land_notes || "",
        });
        setUpdatedAt(data.updated_at || null);
      }
      setLoading(false);
    }

    loadProfile();
    return () => {
      active = false;
    };
  }, [user]);

  const handleChange = (field) => (event) => {
    setSuccess("");
    setProfile((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const cropList = profile.primary_crops
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);

  const toggleCropChip = (crop) => {
    setSuccess("");
    const exists = cropList.some(
      (item) => item.toLowerCase() === crop.toLowerCase(),
    );
    const next = exists
      ? cropList.filter((item) => item.toLowerCase() !== crop.toLowerCase())
      : [...cropList, crop];
    setProfile((prev) => ({ ...prev, primary_crops: next.join(", ") }));
  };

  const addCustomCrop = () => {
    const trimmed = customCrop.trim();
    if (!trimmed) return;
    if (!cropList.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      setProfile((prev) => ({
        ...prev,
        primary_crops: [...cropList, trimmed].join(", "),
      }));
      setSuccess("");
    }
    setCustomCrop("");
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!user || !isSupabaseConfigured) {
      setError("Supabase is not configured. Update frontend/.env.local first.");
      return;
    }

    const landAreaNum =
      profile.land_area.trim() === "" ? null : Number(profile.land_area);
    if (landAreaNum !== null && (Number.isNaN(landAreaNum) || landAreaNum < 0)) {
      setError("Land area must be a valid non-negative number.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    const farmSizeFormatted =
      landAreaNum !== null ? `${landAreaNum} ${profile.land_unit}` : "";

    const payload = {
      id: user.id,
      full_name: profile.full_name.trim(),
      phone: profile.phone.trim(),
      farm_location: profile.farm_location.trim(),
      land_area: landAreaNum,
      land_unit: profile.land_unit,
      farm_size: farmSizeFormatted,
      soil_type: profile.soil_type,
      irrigation_type: profile.irrigation_type,
      survey_number: profile.survey_number.trim(),
      primary_crops: profile.primary_crops.trim(),
      secondary_crops: profile.secondary_crops.trim(),
      land_notes: profile.land_notes.trim(),
      updated_at: new Date().toISOString(),
    };

    const { error: saveError } = await supabase
      .from("profiles")
      .upsert(payload, { onConflict: "id" });

    setSaving(false);

    if (saveError) {
      setError(`Failed to save profile: ${saveError.message}`);
      return;
    }

    setUpdatedAt(payload.updated_at);
    setSuccess("Grower profile, land details, and crop records saved!");
  };

  const completionChecks = [
    Boolean(profile.full_name.trim()),
    Boolean(profile.farm_location.trim()),
    Boolean(profile.land_area.trim()),
    cropList.length > 0,
    Boolean(profile.soil_type),
  ];
  const completionPct = Math.round(
    (completionChecks.filter(Boolean).length / completionChecks.length) * 100,
  );

  return (
    <div className="relative min-h-screen bg-[#03060a] text-slate-100">
      <MatrixScene veilClassName="bg-[#03060a]/62" interactive />

      <div className="pointer-events-none relative z-10 flex min-h-screen flex-col">
        <Navbar />

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
          <div className="pointer-events-auto mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <button
                type="button"
                onClick={() => navigate("/dashboard")}
                className="mb-2 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-slate-400 transition hover:text-emerald-300"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Dashboard
              </button>
              <h1 className="font-display text-3xl font-bold tracking-tight text-white">
                Grower Profile &amp; Land Details
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                Manage your identity, farmland specifications, soil profile, and registered crop names.
              </p>
            </div>

            <div className="glass-panel-subtle rounded-2xl px-4 py-3 text-right">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Profile Completeness
              </div>
              <div className="mt-1 flex items-center gap-3">
                <div className="h-2 w-28 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-300 transition-all duration-500"
                    style={{ width: `${completionPct}%` }}
                  />
                </div>
                <span className="font-mono text-sm font-bold text-emerald-300">
                  {completionPct}%
                </span>
              </div>
            </div>
          </div>

          <div className="pointer-events-auto grid gap-6 lg:grid-cols-[0.82fr_1.48fr]">
            {/* Left Summary Card */}
            <aside
              style={{ "--ad": "0.92s", "--at": "0.10s", "--as": "2.2s" }}
              className="aurora-slide-l aurora-sheen glass-panel flex h-fit flex-col rounded-3xl p-6 lg:sticky lg:top-24"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
                  <User className="h-7 w-7" />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-display text-xl font-bold text-white">
                    {profile.full_name || "AgriShield Grower"}
                  </h2>
                  <p className="truncate font-mono text-xs text-slate-400">
                    {user?.email}
                  </p>
                  {user?.email_confirmed_at && (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                      <ShieldCheck className="h-3 w-3" />
                      Email Verified
                    </span>
                  )}
                </div>
              </div>

              {/* Structured Land Card */}
              <div className="mt-6 rounded-2xl border border-white/10 bg-black/35 p-4">
                <div className="mb-3 font-mono text-[10px] uppercase tracking-widest text-slate-400">
                  Land Summary
                </div>
                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-slate-400">
                      <MapPin className="h-4 w-4 text-emerald-400" />
                      Location
                    </span>
                    <span className="truncate font-medium text-slate-100">
                      {profile.farm_location || "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-slate-400">
                      <Ruler className="h-4 w-4 text-sky-400" />
                      Land Area
                    </span>
                    <span className="font-mono font-semibold text-white">
                      {profile.land_area
                        ? `${profile.land_area} ${profile.land_unit}`
                        : "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-slate-400">
                      <Layers className="h-4 w-4 text-amber-300" />
                      Soil Type
                    </span>
                    <span className="font-medium text-slate-100">
                      {profile.soil_type || "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-slate-400">
                      <Droplets className="h-4 w-4 text-cyan-300" />
                      Irrigation
                    </span>
                    <span className="truncate font-medium text-slate-100">
                      {profile.irrigation_type || "—"}
                    </span>
                  </div>
                  {profile.survey_number && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-slate-400">
                        <FileText className="h-4 w-4 text-slate-400" />
                        Survey No.
                      </span>
                      <span className="font-mono text-xs text-slate-200">
                        {profile.survey_number}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Active Crops */}
              <div className="mt-5">
                <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-slate-400">
                  Registered Crop Names ({cropList.length})
                </p>
                {cropList.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {cropList.map((crop) => (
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
                    Select crops on the right to tag your land profile.
                  </p>
                )}
              </div>

              <div className="mt-6 border-t border-white/10 pt-4 font-mono text-[11px] text-slate-500">
                {updatedAt
                  ? `Last saved: ${new Date(updatedAt).toLocaleString()}`
                  : "Not saved yet"}
              </div>
            </aside>

            {/* Right Structured Form */}
            <form onSubmit={handleSave} className="space-y-5">
              {loading ? (
                <div className="glass-panel flex items-center justify-center gap-2.5 rounded-3xl py-24 text-sm text-slate-400">
                  <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
                  Loading profile &amp; land details…
                </div>
              ) : (
                <>
                  {error && (
                    <div className="flex items-start gap-2.5 rounded-2xl border border-rose-400/35 bg-rose-500/10 p-3.5 text-xs text-rose-200">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                      <span>{error}</span>
                    </div>
                  )}

                  {success && (
                    <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                      <span>{success}</span>
                    </div>
                  )}

                  {/* Section 1: Grower Identity */}
                  <section
                    style={{ "--ad": "0.95s", "--at": "0.22s", "--as": "2.35s" }}
                    className="aurora-slide-r aurora-sheen glass-panel rounded-3xl p-6"
                  >
                    <div className="mb-4 flex items-center gap-2.5 border-b border-white/10 pb-3">
                      <User className="h-5 w-5 text-emerald-400" />
                      <div>
                        <h3 className="font-display text-lg font-semibold text-white">
                          Grower Identity
                        </h3>
                        <p className="text-xs text-slate-400">
                          Personal contact details for reports &amp; expert reviews.
                        </p>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="pf-name"
                          className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-300"
                        >
                          Full Name
                        </label>
                        <input
                          id="pf-name"
                          type="text"
                          value={profile.full_name}
                          onChange={handleChange("full_name")}
                          placeholder="e.g. Priya Sharma"
                          className="glass-input w-full rounded-xl px-4 py-2.5 text-sm placeholder:text-slate-500"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="pf-phone"
                          className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-300"
                        >
                          Phone Number
                        </label>
                        <div className="relative">
                          <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                          <input
                            id="pf-phone"
                            type="tel"
                            value={profile.phone}
                            onChange={handleChange("phone")}
                            placeholder="+91 98765 43210"
                            className="glass-input w-full rounded-xl py-2.5 pl-10 pr-4 text-sm placeholder:text-slate-500"
                          />
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* Section 2: Land Details */}
                  <section
                    style={{ "--ad": "0.95s", "--at": "0.34s", "--as": "2.48s" }}
                    className="aurora-slide-r aurora-sheen glass-panel rounded-3xl p-6"
                  >
                    <div className="mb-4 flex items-center gap-2.5 border-b border-white/10 pb-3">
                      <MapPin className="h-5 w-5 text-sky-400" />
                      <div>
                        <h3 className="font-display text-lg font-semibold text-white">
                          Land Details
                        </h3>
                        <p className="text-xs text-slate-400">
                          Farmland location, acreage, soil composition, and irrigation setup.
                        </p>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label
                          htmlFor="pf-location"
                          className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-300"
                        >
                          Farm / Village Location
                        </label>
                        <input
                          id="pf-location"
                          type="text"
                          value={profile.farm_location}
                          onChange={handleChange("farm_location")}
                          placeholder="e.g. Nashik, Maharashtra"
                          className="glass-input w-full rounded-xl px-4 py-2.5 text-sm placeholder:text-slate-500"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="pf-area"
                          className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-300"
                        >
                          Land Area
                        </label>
                        <div className="flex gap-2">
                          <input
                            id="pf-area"
                            type="number"
                            step="0.1"
                            min="0"
                            value={profile.land_area}
                            onChange={handleChange("land_area")}
                            placeholder="e.g. 12.5"
                            className="glass-input flex-1 rounded-xl px-4 py-2.5 font-mono text-sm placeholder:text-slate-500"
                          />
                          <select
                            value={profile.land_unit}
                            onChange={handleChange("land_unit")}
                            aria-label="Land area unit"
                            className="glass-input rounded-xl px-3 py-2.5 text-sm"
                          >
                            {LAND_UNITS.map((unit) => (
                              <option key={unit} value={unit}>
                                {unit}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="pf-survey"
                          className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-300"
                        >
                          Land / Survey Number
                        </label>
                        <input
                          id="pf-survey"
                          type="text"
                          value={profile.survey_number}
                          onChange={handleChange("survey_number")}
                          placeholder="e.g. Plot 42 / Survey 118-A"
                          className="glass-input w-full rounded-xl px-4 py-2.5 font-mono text-sm placeholder:text-slate-500"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="pf-soil"
                          className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-300"
                        >
                          Soil Type
                        </label>
                        <select
                          id="pf-soil"
                          value={profile.soil_type}
                          onChange={handleChange("soil_type")}
                          className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                        >
                          {SOIL_OPTIONS.map((soil) => (
                            <option key={soil} value={soil}>
                              {soil}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="pf-irrigation"
                          className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-300"
                        >
                          Irrigation System
                        </label>
                        <select
                          id="pf-irrigation"
                          value={profile.irrigation_type}
                          onChange={handleChange("irrigation_type")}
                          className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                        >
                          {IRRIGATION_OPTIONS.map((irr) => (
                            <option key={irr} value={irr}>
                              {irr}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="pf-notes"
                          className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-300"
                        >
                          Land &amp; Drainage Notes
                        </label>
                        <textarea
                          id="pf-notes"
                          rows={2}
                          value={profile.land_notes}
                          onChange={handleChange("land_notes")}
                          placeholder="Slope, waterlogging history, nearby orchards, shade netting…"
                          className="glass-input w-full rounded-xl px-4 py-2.5 text-sm placeholder:text-slate-500"
                        />
                      </div>
                    </div>
                  </section>

                  {/* Section 3: Crop Names */}
                  <section
                    style={{ "--ad": "0.95s", "--at": "0.46s", "--as": "2.60s" }}
                    className="aurora-slide-r aurora-sheen glass-panel rounded-3xl p-6"
                  >
                    <div className="mb-4 flex items-center gap-2.5 border-b border-white/10 pb-3">
                      <Sprout className="h-5 w-5 text-emerald-400" />
                      <div>
                        <h3 className="font-display text-lg font-semibold text-white">
                          Crop Name Registry
                        </h3>
                        <p className="text-xs text-slate-400">
                          Click quick chips or add custom crop names grown on this land.
                        </p>
                      </div>
                    </div>

                    <div className="space-y-4">
                      {/* Quick-select chips */}
                      <div className="flex flex-wrap gap-2">
                        {QUICK_CROPS.map((crop) => {
                          const active = cropList.some(
                            (c) => c.toLowerCase() === crop.toLowerCase(),
                          );
                          return (
                            <button
                              key={crop}
                              type="button"
                              onClick={() => toggleCropChip(crop)}
                              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                                active
                                  ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                                  : "border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/25 hover:text-white"
                              }`}
                            >
                              {active ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                              {crop}
                            </button>
                          );
                        })}
                      </div>

                      {/* Add custom crop */}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={customCrop}
                          onChange={(e) => setCustomCrop(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addCustomCrop();
                            }
                          }}
                          placeholder="Add another crop name (e.g. Chilli, Cotton, Wheat)…"
                          className="glass-input flex-1 rounded-xl px-4 py-2.5 text-sm placeholder:text-slate-500"
                        />
                        <button
                          type="button"
                          onClick={addCustomCrop}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
                        >
                          <Plus className="h-4 w-4" />
                          Add
                        </button>
                      </div>

                      <div>
                        <label
                          htmlFor="pf-secondary"
                          className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-slate-300"
                        >
                          Secondary / Rotational Crops
                        </label>
                        <input
                          id="pf-secondary"
                          type="text"
                          value={profile.secondary_crops}
                          onChange={handleChange("secondary_crops")}
                          placeholder="e.g. Onion, Marigold border crop, Pulses"
                          className="glass-input w-full rounded-xl px-4 py-2.5 text-sm placeholder:text-slate-500"
                        />
                      </div>
                    </div>
                  </section>

                  {/* Save CTA */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <p className="font-mono text-[11px] text-slate-400">
                      Synced securely to your Supabase <code className="text-emerald-300">profiles</code> table.
                    </p>
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 px-6 py-3 text-sm font-bold text-slate-950 shadow-glow transition hover:brightness-110 disabled:opacity-55"
                    >
                      {saving ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Saving Changes…
                        </>
                      ) : (
                        <>
                          <Save className="h-4 w-4" />
                          Save Profile &amp; Land Details
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        </main>
      </div>
    </div>
  );
}
