import { LaserCollection } from "../shaders/laser/LaserCollection";
import "../shaders/threeui.css";

/**
 * Exact configured ThreeUI <LaserCollection /> Matrix Junction canvas layer.
 * Uses the registered source files under src/shaders/ without modification.
 */
export default function MatrixScene({
  veilClassName = "bg-[#03060a]/30",
  interactive = true,
}) {
  return (
    <div
      className={`matrix-scene-layer fixed inset-0 z-0 overflow-hidden bg-black ${
        interactive ? "pointer-events-auto" : "pointer-events-none"
      }`}
      aria-hidden="true"
    >
      <div className="shader-frame">
        <LaserCollection
          speed={1.0}
          size={1.0}
          length={1.0}
          density={1.0}
          opacity={1.0}
          hue={0}
          saturation={1.0}
          brightness={1.0}
        />
      </div>

      {/* Subtle agritech emerald-obsidian atmospheric vignette for contrast */}
      <div
        className={`pointer-events-none absolute inset-0 ${veilClassName}`}
        style={{
          backgroundImage:
            "radial-gradient(circle at 78% 18%, rgba(16, 185, 129, 0.14), transparent 44%), radial-gradient(circle at 18% 82%, rgba(56, 189, 248, 0.08), transparent 42%)",
        }}
      />
    </div>
  );
}
