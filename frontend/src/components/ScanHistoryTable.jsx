import { useMemo, useState } from "react";
import {
  Eye,
  Loader2,
  Search,
  ShieldAlert,
  Sprout,
  Trash2,
} from "lucide-react";

function badgeClass(value) {
  const v = String(value || "").toLowerCase();
  if (v === "high") return "border-rose-400/35 bg-rose-500/15 text-rose-200";
  if (v === "medium" || v === "moderate")
    return "border-amber-400/35 bg-amber-500/15 text-amber-200";
  if (v === "low") return "border-sky-400/35 bg-sky-500/15 text-sky-200";
  return "border-emerald-400/35 bg-emerald-500/15 text-emerald-200";
}

export default function ScanHistoryTable({
  scans,
  loading,
  deletingId,
  activeScanId,
  onView,
  onDelete,
  isSupabaseConfigured,
  dbWarning,
}) {
  const [query, setQuery] = useState("");
  const [severityFilter, setSeverityFilter] = useState("ALL");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scans.filter((scan) => {
      const matchesSeverity =
        severityFilter === "ALL" ||
        String(scan.severity || "None").toUpperCase() === severityFilter;
      if (!matchesSeverity) return false;
      if (!q) return true;
      return (
        String(scan.crop || "").toLowerCase().includes(q) ||
        String(scan.condition || "").toLowerCase().includes(q) ||
        String(scan.filename || "").toLowerCase().includes(q)
      );
    });
  }, [scans, query, severityFilter]);

  return (
    <section className="no-print glass-panel rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            Personal Scan History
          </h2>
          <p className="text-xs text-slate-400">
            Stored securely in your Supabase <code className="font-mono text-emerald-300/90">scans</code> table.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search crop or condition…"
              className="glass-input w-52 rounded-xl py-2 pl-9 pr-3 text-xs placeholder:text-slate-500"
            />
          </div>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="glass-input rounded-xl px-3 py-2 text-xs"
            aria-label="Filter by severity"
          >
            <option value="ALL">All Severity</option>
            <option value="NONE">None (Healthy)</option>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
          </select>
        </div>
      </div>

      {dbWarning && (
        <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          {dbWarning}
        </div>
      )}

      {!isSupabaseConfigured ? (
        <div className="mt-5 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-8 text-center text-sm text-slate-400">
          Configure <code className="font-mono text-emerald-300">frontend/.env.local</code> with your Supabase project credentials to save and browse your scan history.
        </div>
      ) : loading ? (
        <div className="flex items-center justify-center gap-2.5 py-14 text-sm text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
          Loading your scan history…
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-slate-500">
            <Sprout className="h-6 w-6" />
          </div>
          <p className="text-sm font-medium text-slate-300">
            {scans.length === 0 ? "No saved scans yet" : "No matching scans"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {scans.length === 0
              ? "Analyze a leaf photo above and it will automatically appear here."
              : "Try clearing your search or severity filter."}
          </p>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                <th className="py-3 pr-3">Date</th>
                <th className="py-3 pr-3">Crop / Condition</th>
                <th className="py-3 pr-3">Confidence</th>
                <th className="py-3 pr-3">Affected</th>
                <th className="py-3 pr-3">Severity</th>
                <th className="py-3 pr-3">Env Risk</th>
                <th className="py-3 pr-3">Review</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filtered.map((scan) => {
                const isSelected = activeScanId && activeScanId === scan.id;
                const created = scan.created_at
                  ? new Date(scan.created_at).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "—";
                return (
                  <tr
                    key={scan.id}
                    className={`transition hover:bg-white/[0.03] ${
                      isSelected ? "bg-emerald-500/[0.07]" : ""
                    }`}
                  >
                    <td className="whitespace-nowrap py-3 pr-3 font-mono text-xs text-slate-400">
                      {created}
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-slate-100">
                        {scan.crop}
                      </div>
                      <div className="text-xs text-slate-400">
                        {scan.condition}
                        {scan.filename ? (
                          <span className="ml-1.5 font-mono text-[10px] text-slate-500">
                            · {scan.filename}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="py-3 pr-3 font-mono text-xs text-slate-200">
                      {Number(scan.confidence ?? 0).toFixed(1)}%
                    </td>
                    <td className="py-3 pr-3 font-mono text-xs text-slate-200">
                      {Number(scan.affected_area_percent ?? 0).toFixed(1)}%
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${badgeClass(
                          scan.severity,
                        )}`}
                      >
                        {scan.severity || "None"}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${badgeClass(
                          scan.environmental_risk,
                        )}`}
                      >
                        {scan.environmental_risk || "Normal"}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      {scan.flag_for_expert_review ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/35 bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] font-medium text-rose-200">
                          <ShieldAlert className="h-3 w-3" />
                          Flagged
                        </span>
                      ) : (
                        <span className="font-mono text-[11px] text-slate-500">
                          —
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onView(scan)}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-400/35 hover:bg-emerald-500/15 hover:text-emerald-200"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === scan.id}
                          onClick={() => onDelete(scan)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-400/20 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-50"
                        >
                          {deletingId === scan.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
