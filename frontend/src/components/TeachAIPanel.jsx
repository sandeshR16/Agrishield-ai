import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  Database,
  Loader2,
  Send,
  Sparkles,
  Upload,
} from "lucide-react";
import { API_BASE_URL } from "../lib/supabaseClient";

export default function TeachAIPanel({
  sourceFile = null,
  predictedLabel = "",
  title = "Wrong Plant? Teach AI",
  subtitle = "Submit single or batch local crop photos to build your real-field dataset and fine-tune MobileNetV2.",
}) {
  const [labelInput, setLabelInput] = useState("");
  const [batchFiles, setBatchFiles] = useState([]);
  const [knownLabels, setKnownLabels] = useState([]);
  const [datasetStats, setDatasetStats] = useState({
    total_classes: 0,
    total_images: 0,
    classes: [],
  });
  const [retrainState, setRetrainState] = useState({
    status: "idle",
    current_epoch: 0,
    total_epochs: 0,
    train_accuracy: null,
    val_accuracy: null,
    message: "",
    active_model: null,
  });

  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ done: 0, total: 0 });
  const [triggeringRetrain, setTriggeringRetrain] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const activeFiles =
    batchFiles.length > 0 ? batchFiles : sourceFile ? [sourceFile] : [];

  const fetchMeta = useCallback(async () => {
    try {
      const [labelsRes, statsRes, statusRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/labels`),
        fetch(`${API_BASE_URL}/api/dataset/stats`),
        fetch(`${API_BASE_URL}/api/retrain/status`),
      ]);
      if (labelsRes.ok) {
        const d = await labelsRes.json();
        setKnownLabels(Array.isArray(d.labels) ? d.labels : []);
      }
      if (statsRes.ok) {
        const s = await statsRes.json();
        setDatasetStats(s);
      }
      if (statusRes.ok) {
        const r = await statusRes.json();
        setRetrainState(r);
      }
    } catch {
      // Backend status badge handles offline display cleanly.
    }
  }, []);

  useEffect(() => {
    fetchMeta();
  }, [fetchMeta]);

  useEffect(() => {
    if (retrainState.status !== "running") return undefined;

    const timer = window.setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/retrain/status`);
        if (!res.ok) return;
        const data = await res.json();
        setRetrainState(data);
        if (data.status === "completed") {
          setSuccess(
            data.message ||
              "Fine-tuned model trained and reloaded successfully!",
          );
          fetchMeta();
        } else if (data.status === "failed") {
          setError(data.error || data.message || "Retraining failed.");
        }
      } catch {
        // Transient reload tolerance.
      }
    }, 2000);

    return () => window.clearInterval(timer);
  }, [retrainState.status, fetchMeta]);

  const handleSubmitCorrection = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (activeFiles.length === 0) {
      setError(
        "Attach one or more crop leaf photos first (or use the image from your current scan).",
      );
      return;
    }
    if (!labelInput.trim()) {
      setError(
        "Enter or select the correct plant/disease label (e.g., Tomato___Early_blight).",
      );
      return;
    }

    setSubmitting(true);
    setUploadProgress({ done: 0, total: activeFiles.length });
    try {
      let lastData = null;
      for (let i = 0; i < activeFiles.length; i += 1) {
        const formData = new FormData();
        formData.append("file", activeFiles[i]);
        formData.append("correct_label", labelInput.trim());

        const res = await fetch(`${API_BASE_URL}/api/feedback`, {
          method: "POST",
          body: formData,
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(
            data?.detail ||
              `Failed on image ${i + 1} (${activeFiles[i].name}): HTTP ${res.status}`,
          );
        }
        lastData = data;
        setUploadProgress({ done: i + 1, total: activeFiles.length });
      }

      if (lastData?.dataset_stats) {
        setDatasetStats(lastData.dataset_stats);
      }
      setSuccess(
        `Saved ${activeFiles.length} image${activeFiles.length === 1 ? "" : "s"} under '${lastData?.label || labelInput.trim()}'. Dataset now has ${lastData?.dataset_stats?.total_images ?? 0} image(s) across ${lastData?.dataset_stats?.total_classes ?? 0} class(es).`,
      );
      setLabelInput("");
      setBatchFiles([]);
      fetchMeta();
    } catch (err) {
      setError(err?.message || "Could not submit correction.");
    } finally {
      setSubmitting(false);
      setUploadProgress({ done: 0, total: 0 });
    }
  };

  const handleRetrain = async () => {
    setError("");
    setSuccess("");
    setTriggeringRetrain(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/retrain`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          epochs: 8,
          batch_size: 8,
          learning_rate: 0.0003,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.detail || `Retrain failed (${res.status})`);
      }
      setRetrainState(data);
      setSuccess(
        "Two-stage fine-tuning started on your local crop dataset! Live progress below.",
      );
    } catch (err) {
      setError(err?.message || "Unable to start model retraining.");
    } finally {
      setTriggeringRetrain(false);
    }
  };

  const progressPct =
    retrainState.total_epochs > 0
      ? Math.round(
          (retrainState.current_epoch / retrainState.total_epochs) * 100,
        )
      : 0;

  return (
    <section className="no-print glass-panel rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/15 text-sky-300">
            <BrainCircuit className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-semibold text-white">
              {title}
            </h3>
            <p className="text-xs text-slate-400">{subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-[11px] text-slate-300">
            <Database className="h-3.5 w-3.5 text-emerald-400" />
            {datasetStats.total_images} img · {datasetStats.total_classes} cls
          </span>
          {retrainState.active_model?.is_fine_tuned && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 font-mono text-[11px] text-emerald-200">
              <Sparkles className="h-3 w-3" />
              Fine-Tuned Active
            </span>
          )}
        </div>
      </div>

      {/* Live per-class dataset breakdown */}
      {datasetStats.classes?.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {datasetStats.classes.map((cls) => (
            <span
              key={cls.label}
              className="rounded-full border border-sky-400/25 bg-sky-500/10 px-2.5 py-0.5 font-mono text-[11px] text-sky-200"
            >
              {cls.label}: <strong>{cls.count}</strong>
            </span>
          ))}
        </div>
      )}

      {error && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-3 text-xs text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
          <span>{success}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmitCorrection}
        className="mt-4 flex flex-col gap-3 md:flex-row md:items-end"
      >
        <div className="flex-1">
          <label
            htmlFor="teach-ai-label"
            className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-slate-400"
          >
            Correct Plant / Disease Label
            {predictedLabel ? (
              <span className="ml-2 text-slate-500">
                (Current: {predictedLabel})
              </span>
            ) : null}
          </label>
          <input
            id="teach-ai-label"
            list="cropguard-known-labels"
            type="text"
            value={labelInput}
            onChange={(e) => setLabelInput(e.target.value)}
            placeholder="Type or pick (e.g., Tomato___Early_blight or Mango Leaf Blight)"
            className="glass-input w-full rounded-xl px-4 py-2.5 text-sm placeholder:text-slate-500"
          />
          <datalist id="cropguard-known-labels">
            {knownLabels.map((lbl) => (
              <option key={lbl} value={lbl} />
            ))}
          </datalist>
        </div>

        <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-slate-200 transition hover:bg-white/10">
          <Upload className="h-4 w-4 text-sky-300" />
          {batchFiles.length > 0
            ? `${batchFiles.length} photo${batchFiles.length === 1 ? "" : "s"} selected`
            : sourceFile
              ? "Add Batch Photos"
              : "Choose Photos"}
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => setBatchFiles(Array.from(e.target.files || []))}
          />
        </label>

        <button
          type="submit"
          disabled={submitting || !labelInput.trim() || activeFiles.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/20 px-4 py-2.5 text-xs font-bold text-sky-100 transition hover:bg-sky-500/30 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {uploadProgress.total > 1
                ? `${uploadProgress.done}/${uploadProgress.total}`
                : "Saving…"}
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              Submit{activeFiles.length > 1 ? ` (${activeFiles.length})` : " Correction"}
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleRetrain}
          disabled={
            triggeringRetrain ||
            retrainState.status === "running" ||
            datasetStats.total_images === 0
          }
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-glow transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {retrainState.status === "running" || triggeringRetrain ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Retraining…
            </>
          ) : (
            <>
              <BrainCircuit className="h-4 w-4" />
              Retrain Model
            </>
          )}
        </button>
      </form>

      {/* Live Training Progress */}
      {retrainState.status === "running" && (
        <div className="mt-4 rounded-2xl border border-emerald-400/25 bg-black/40 p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-emerald-300">
              Epoch {retrainState.current_epoch}/{retrainState.total_epochs}
            </span>
            <span className="font-mono text-slate-300">
              {retrainState.train_accuracy != null
                ? `Train ${retrainState.train_accuracy}%`
                : "Warming up…"}
              {retrainState.val_accuracy != null
                ? ` · Val ${retrainState.val_accuracy}%`
                : ""}
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-400 transition-all duration-500"
              style={{ width: `${Math.max(4, progressPct)}%` }}
            />
          </div>
          {retrainState.message && (
            <p className="mt-2 text-xs text-slate-400">{retrainState.message}</p>
          )}
        </div>
      )}
    </section>
  );
}
