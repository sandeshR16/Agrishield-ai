import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  ImagePlus,
  RefreshCw,
  SwitchCamera,
  Trash2,
  UploadCloud,
} from "lucide-react";

function formatFileSize(bytes) {
  if (!bytes && bytes !== 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function DualImageInput({
  selectedFile,
  previewUrl,
  onSelectFile,
  onClear,
  disabled = false,
}) {
  const [mode, setMode] = useState("upload"); // "upload" | "camera"
  const [dragActive, setDragActive] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [facingMode, setFacingMode] = useState("environment");

  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(
    async (preferredFacing = facingMode) => {
      setCameraError("");
      stopCamera();

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          "Camera access is unavailable in this browser or requires HTTPS / localhost.",
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: preferredFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);
      } catch (err) {
        const message =
          err?.name === "NotAllowedError"
            ? "Camera permission denied. Allow camera access in your browser settings or upload a photo instead."
            : err?.name === "NotFoundError"
              ? "No camera device detected. Please use Upload Photo instead."
              : `Unable to start camera: ${err?.message || "Unknown error"}`;
        setCameraError(message);
      }
    },
    [facingMode, stopCamera],
  );

  useEffect(() => {
    if (mode === "camera" && !selectedFile) {
      startCamera(facingMode);
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [mode, selectedFile, facingMode, startCamera, stopCamera]);

  const acceptFile = (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setCameraError("Please select a valid image file (PNG, JPEG, or WebP).");
      return;
    }
    setCameraError("");
    onSelectFile(file);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
    if (disabled) return;
    const file = event.dataTransfer?.files?.[0];
    acceptFile(file);
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const stamp = new Date().toISOString().replace(/[:.]/g, "-");
        const captured = new File([blob], `camera-leaf-${stamp}.jpg`, {
          type: "image/jpeg",
        });
        stopCamera();
        onSelectFile(captured);
      },
      "image/jpeg",
      0.92,
    );
  };

  const toggleFacingMode = () => {
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
  };

  const handleRetake = () => {
    onClear();
    if (mode === "upload" && fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            Leaf Image Capture
          </h2>
          <p className="text-xs text-slate-400">
            Upload a clear close-up leaf photo or scan directly with your camera.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-white/10 bg-[#04090f]/80 p-1">
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setCameraError("");
              setMode("upload");
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              mode === "upload"
                ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/35"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <UploadCloud className="h-3.5 w-3.5" />
            Upload Photo
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setCameraError("");
              setMode("camera");
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              mode === "camera"
                ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/35"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            Live Camera
          </button>
        </div>
      </div>

      {/* Preview when image is already chosen or captured */}
      {selectedFile && previewUrl ? (
        <div className="relative overflow-hidden rounded-2xl border border-emerald-400/30 bg-[#04090f]">
          <div className="relative flex aspect-[16/10] w-full items-center justify-center bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.08),transparent_70%)]">
            <img
              src={previewUrl}
              alt="Selected crop leaf preview"
              className="h-full w-full object-contain"
            />
            <div className="pointer-events-none absolute inset-3 rounded-xl border border-emerald-400/20" />
            <div className="pointer-events-none absolute left-4 top-4 rounded-full border border-emerald-400/30 bg-[#04090f]/85 px-3 py-1 font-mono text-[11px] text-emerald-300 backdrop-blur">
              READY FOR ANALYSIS
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#060c14]/90 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate font-mono text-xs font-medium text-slate-200">
                {selectedFile.name}
              </p>
              <p className="font-mono text-[11px] text-slate-400">
                {selectedFile.type || "image"} · {formatFileSize(selectedFile.size)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {mode === "upload" ? (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Replace
                </button>
              ) : (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={handleRetake}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Retake
                </button>
              )}
              <button
                type="button"
                disabled={disabled}
                onClick={handleRetake}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/25 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => acceptFile(e.target.files?.[0])}
          />
        </div>
      ) : mode === "upload" ? (
        <div
          onDragEnter={(e) => {
            e.preventDefault();
            if (!disabled) setDragActive(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragActive(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragActive(false);
          }}
          onDrop={handleDrop}
          onClick={() => !disabled && fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !disabled) {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`group flex aspect-[16/10] w-full cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-all ${
            dragActive
              ? "border-emerald-400 bg-emerald-500/10 shadow-[0_0_40px_-10px_rgba(16,185,129,0.5)]"
              : "border-white/15 bg-[#04090f]/60 hover:border-emerald-400/50 hover:bg-emerald-500/[0.04]"
          }`}
        >
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/25 bg-emerald-500/10 text-emerald-300 transition-transform duration-300 group-hover:scale-105">
            <ImagePlus className="h-7 w-7" />
          </div>
          <p className="font-display text-base font-semibold text-white">
            Drop a crop leaf image here, or{" "}
            <span className="text-emerald-400 underline decoration-emerald-400/40 underline-offset-4">
              browse files
            </span>
          </p>
          <p className="mt-2 max-w-sm text-xs text-slate-400">
            Supports JPG, PNG, and WebP. For best accuracy, photograph a single leaf in even natural light against a neutral background.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
              38 PlantVillage Classes
            </span>
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
              HSV Lesion Mapping
            </span>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => acceptFile(e.target.files?.[0])}
          />
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#04090f]">
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-black">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`h-full w-full object-cover ${cameraActive ? "opacity-100" : "opacity-0"}`}
            />

            {/* Reticle overlay while streaming */}
            {cameraActive && (
              <div className="pointer-events-none absolute inset-0">
                <div className="absolute inset-8 rounded-2xl border border-emerald-400/35">
                  <span className="absolute -left-0.5 -top-0.5 h-5 w-5 rounded-tl-xl border-l-2 border-t-2 border-emerald-400" />
                  <span className="absolute -right-0.5 -top-0.5 h-5 w-5 rounded-tr-xl border-r-2 border-t-2 border-emerald-400" />
                  <span className="absolute -bottom-0.5 -left-0.5 h-5 w-5 rounded-bl-xl border-b-2 border-l-2 border-emerald-400" />
                  <span className="absolute -bottom-0.5 -right-0.5 h-5 w-5 rounded-br-xl border-b-2 border-r-2 border-emerald-400" />
                  <div className="animate-scan-line h-0.5 w-full bg-gradient-to-r from-transparent via-emerald-400/80 to-transparent shadow-[0_0_12px_rgba(52,211,153,0.9)]" />
                </div>
                <div className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-black/70 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-emerald-300 backdrop-blur">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                  Live Scanner · {facingMode === "environment" ? "Rear" : "Front"}
                </div>
              </div>
            )}

            {/* Camera Error / Loading Placeholder */}
            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
                {cameraError ? (
                  <>
                    <CameraOff className="mb-3 h-10 w-10 text-rose-400" />
                    <p className="max-w-sm text-sm text-rose-200">{cameraError}</p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => startCamera(facingMode)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Retry Camera
                      </button>
                      <button
                        type="button"
                        onClick={() => setMode("upload")}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                      >
                        <UploadCloud className="h-3.5 w-3.5" />
                        Upload Instead
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <Camera className="mb-3 h-9 w-9 animate-pulse text-emerald-400" />
                    <p className="font-mono text-xs uppercase tracking-widest text-slate-400">
                      Initializing Camera Feed…
                    </p>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#060c14]/90 px-4 py-3">
            <p className="text-xs text-slate-400">
              Center the affected leaf inside the targeting reticle.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleFacingMode}
                disabled={disabled}
                title="Switch front/rear camera"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10"
              >
                <SwitchCamera className="h-4 w-4" />
                Flip
              </button>
              <button
                type="button"
                onClick={handleCapturePhoto}
                disabled={!cameraActive || disabled}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-glow transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Camera className="h-4 w-4" />
                Capture Photo
              </button>
            </div>
          </div>
        </div>
      )}

      {cameraError && mode === "upload" && (
        <p className="text-xs text-rose-300">{cameraError}</p>
      )}
    </div>
  );
}
