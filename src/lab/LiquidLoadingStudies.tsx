import type React from "react";
import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import Header from "../components/Header";
import Homepage from "../views/Homepage";
import { LabChoices, LabPanel } from "./labShared";

type PlayMode = "loop" | "once" | "manual";
type WaveRoughness = "calm" | "medium" | "choppy";
type Stage = "loading" | "expanding" | "revealing" | "done";

const PLAY_MODES: ReadonlyArray<readonly [PlayMode, string]> = [
  ["loop", "Lặp toàn chu trình"],
  ["once", "Chạy 1 lần → vào trang"],
  ["manual", "Tự kéo %"],
];

const ROUGHNESS_MODES: ReadonlyArray<readonly [WaveRoughness, string]> = [
  ["calm", "Êm"],
  ["medium", "Vừa"],
  ["choppy", "Sóng mạnh"],
];

const ROUGHNESS_CONFIG: Record<
  WaveRoughness,
  { ampPx: number; rockDeg: number }
> = {
  calm: { ampPx: 6, rockDeg: 2.6 },
  medium: { ampPx: 11, rockDeg: 4.5 },
  choppy: { ampPx: 16, rockDeg: 7.0 },
};

/**
 * Generates a seamless 2-period horizontal wave sheet (viewBox 0 0 400 220):
 * crest oscillates around y = 22 with ±amp, filling down to y = 220.
 */
function buildWavePath(amp: number, phaseShift = 0): string {
  const y0 = 22;
  const a = amp;
  if (phaseShift === 0) {
    return (
      `M0,${y0} ` +
      `C50,${y0 - a} 50,${y0 - a} 100,${y0} ` +
      `C150,${y0 + a} 150,${y0 + a} 200,${y0} ` +
      `C250,${y0 - a} 250,${y0 - a} 300,${y0} ` +
      `C350,${y0 + a} 350,${y0 + a} 400,${y0} ` +
      `L400,220 L0,220 Z`
    );
  }
  return (
    `M0,${y0} ` +
    `C50,${y0 + a} 50,${y0 + a} 100,${y0} ` +
    `C150,${y0 - a} 150,${y0 - a} 200,${y0} ` +
    `C250,${y0 + a} 250,${y0 + a} 300,${y0} ` +
    `C350,${y0 - a} 350,${y0 - a} 400,${y0} ` +
    `L400,220 L0,220 Z`
  );
}

export default function LiquidLoadingStudies() {
  const [playMode, setPlayMode] = useState<PlayMode>("loop");
  const [roughness, setRoughness] = useState<WaveRoughness>("medium");
  const [initialLevel, setInitialLevel] = useState(14);
  const [waveSpeed, setWaveSpeed] = useState(1);
  const [manualProgress, setManualProgress] = useState(0);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<Stage>("loading");
  const [runId, setRunId] = useState(0);
  const [expandScale, setExpandScale] = useState(8);

  /* Compute exact scale needed to just cover the viewport corners (+8% margin)
     so expansion never wastes half its duration scaling off-screen. */
  useEffect(() => {
    const updateScale = () => {
      const circleDiameter = Math.min(window.innerWidth - 48, 304) * 0.9;
      const radius = Math.max(80, circleDiameter / 2);
      const halfDiag = Math.hypot(window.innerWidth, window.innerHeight) / 2;
      setExpandScale(Number(((halfDiag / radius) * 1.08).toFixed(2)));
    };
    updateScale();
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, []);

  useEffect(() => {
    if (playMode === "manual") {
      setStage("loading");
      setProgress(manualProgress);
      return;
    }

    let frame = 0;
    const startedAt = performance.now();

    if (playMode === "once") {
      const fillMs = 1500;
      /* Start fade-in at 580ms (just as the 780ms circle expansion kisses the
         viewport corners) so there is zero pause between expand and reveal. */
      const expandLeadMs = 580;
      const revealMs = 620;

      const tick = (now: number) => {
        const elapsed = now - startedAt;
        if (elapsed < fillMs) {
          const t = elapsed / fillMs;
          const eased = 1 - Math.pow(1 - t, 1.45);
          setStage("loading");
          setProgress(eased * 100);
          frame = requestAnimationFrame(tick);
        } else if (elapsed < fillMs + expandLeadMs) {
          setProgress(100);
          setStage("expanding");
          frame = requestAnimationFrame(tick);
        } else if (elapsed < fillMs + expandLeadMs + revealMs) {
          setProgress(100);
          setStage("revealing");
          frame = requestAnimationFrame(tick);
        } else {
          setProgress(100);
          setStage("done");
        }
      };

      setStage("loading");
      setProgress(0);
      frame = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(frame);
    }

    // Continuous loop: fill (2.2s) -> unhurried expand (580ms lead) -> overlapping fade (620ms) -> hold site (1.2s) -> repeat
    const fillMs = 2200;
    const expandLeadMs = 580;
    const revealMs = 620;
    const siteHoldMs = 1200;
    const cycleMs = fillMs + expandLeadMs + revealMs + siteHoldMs;

    const tick = (now: number) => {
      const elapsed = (now - startedAt) % cycleMs;
      if (elapsed < fillMs) {
        setStage("loading");
        setProgress((elapsed / fillMs) * 100);
      } else if (elapsed < fillMs + expandLeadMs) {
        setProgress(100);
        setStage("expanding");
      } else if (elapsed < fillMs + expandLeadMs + revealMs) {
        setProgress(100);
        setStage("revealing");
      } else {
        setProgress(100);
        setStage("done");
      }
      frame = requestAnimationFrame(tick);
    };
    setStage("loading");
    setProgress(0);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playMode, manualProgress, runId]);

  const { ampPx, rockDeg } = ROUGHNESS_CONFIG[roughness];
  const backPath = buildWavePath(ampPx * 1.05, 1);
  const mainPath = buildWavePath(ampPx, 0);
  const frontPath = buildWavePath(ampPx * 0.78, 1);

  const t = progress / 100;
  const waterLevel = initialLevel + t * (112 - initialLevel);
  const boatBottomPct = Math.max(8, waterLevel - 6);
  const liquidVisible = waterLevel > 0.5;
  const expandingOrAfter = stage !== "loading";

  const circleVars = {
    "--liquid-back-dur": `${(4.2 / waveSpeed).toFixed(2)}s`,
    "--liquid-main-dur": `${(3.1 / waveSpeed).toFixed(2)}s`,
    "--liquid-front-dur": `${(2.5 / waveSpeed).toFixed(2)}s`,
    "--liquid-rock-dur": `${(2.5 / waveSpeed).toFixed(2)}s`,
    "--liquid-rock-deg": `${rockDeg}deg`,
    "--liquid-expand-scale": expandScale,
  } as React.CSSProperties;

  const waveLayerTop = (levelPct: number) => `${(100 - levelPct - 12.5).toFixed(2)}%`;

  return (
    <>
      {/* Real homepage underneath so the fade-in transition is previewed 1:1 */}
      <Header />
      <Homepage />

      {/* Fullscreen white loading overlay with purple liquid circle expansion */}
      <div
        className="lab-liquid-overlay fixed inset-0 z-[55] flex items-center justify-center overflow-hidden bg-paper p-6 text-ink"
        data-stage={stage}
        aria-hidden={stage === "done"}
      >
        <div className="grid w-[min(100%,22rem)] justify-items-center text-center">
          <div
            className="relative grid aspect-square w-[min(100%,19rem)] place-items-center"
            role="progressbar"
            aria-label="Tiến trình tải trang"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress)}
          >
            {/* Circular porthole — clips water & boat, then scales to fill viewport in purple */}
            <div
              className="lab-liquid-circle absolute inset-[5%] z-[1]"
              style={circleVars}
            >
              {/* Layer 1: Back translucent purple wave (behind boat) */}
              {liquidVisible && (
                <div
                  className="pointer-events-none absolute inset-x-0 z-[1] h-[125%]"
                  style={{ top: waveLayerTop(waterLevel + 3) }}
                  aria-hidden="true"
                >
                  <div className="lab-liquid-wave-track lab-liquid-wave-track--back">
                    <svg
                      viewBox="0 0 400 220"
                      preserveAspectRatio="none"
                      className="block h-full w-full"
                    >
                      <path d={backPath} fill="rgb(139 61 255 / 42%)" />
                    </svg>
                  </div>
                </div>
              )}

              {/* Layer 2: Main purple liquid body (behind boat) */}
              {liquidVisible && (
                <div
                  className="pointer-events-none absolute inset-x-0 z-[2] h-[125%]"
                  style={{ top: waveLayerTop(waterLevel) }}
                  aria-hidden="true"
                >
                  <div className="lab-liquid-wave-track lab-liquid-wave-track--main">
                    <svg
                      viewBox="0 0 400 220"
                      preserveAspectRatio="none"
                      className="block h-full w-full"
                    >
                      <defs>
                        <linearGradient id="lab-liquid-purple" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#8433ff" />
                          <stop offset="42%" stopColor="#7520f7" />
                          <stop offset="100%" stopColor="#5a12c6" />
                        </linearGradient>
                      </defs>
                      <path d={mainPath} fill="url(#lab-liquid-purple)" />
                    </svg>
                  </div>
                </div>
              )}

              {/* Layer 3: Boat at 80% size, rising with waterline and rocking with waves */}
              <div
                className="pointer-events-none absolute left-1/2 z-[3] w-[78%] -translate-x-1/2 select-none"
                style={{ bottom: `${boatBottomPct.toFixed(2)}%` }}
              >
                <img
                  src="/boat-loader.png"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="lab-liquid-boat block h-auto w-full"
                />
              </div>

              {/* Layer 4: Foreground translucent purple wave lapping IN FRONT of the hull (3D depth) */}
              {liquidVisible && (
                <div
                  className="pointer-events-none absolute inset-x-0 z-[4] h-[125%]"
                  style={{ top: waveLayerTop(Math.max(0, waterLevel - 3.5)) }}
                  aria-hidden="true"
                >
                  <div className="lab-liquid-wave-track lab-liquid-wave-track--front">
                    <svg
                      viewBox="0 0 400 220"
                      preserveAspectRatio="none"
                      className="block h-full w-full"
                    >
                      <path d={frontPath} fill="rgb(104 24 230 / 68%)" />
                    </svg>
                  </div>
                </div>
              )}

              {/* Solid brand purple veil when expanding so full-screen color is uniform #7520f7 */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-[5] rounded-full bg-brand transition-opacity duration-200"
                style={{ opacity: expandingOrAfter ? 1 : 0 }}
              />

              {/* Crisp porthole rim (hidden during expansion) */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-[6] rounded-full transition-opacity duration-150"
                style={{
                  boxShadow: "inset 0 0 0 2px rgb(117 32 247 / 24%)",
                  opacity: expandingOrAfter ? 0 : 1,
                }}
              />
            </div>
          </div>

          <div className="lab-liquid-meta">
            <p className="mt-5 text-[11px] font-semibold tracking-[0.2em] text-ink/70">
              chờ Tí xíu
            </p>
            <p className="mt-1 text-[11px] tabular-nums tracking-[0.18em] text-brand/75">
              {String(Math.round(progress)).padStart(3, "0")}%
            </p>
          </div>
        </div>
      </div>

      <LabPanel
        label="Lab · Liquid loading"
        actions={
          <button
            type="button"
            onClick={() => setRunId((n) => n + 1)}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold text-paper/85 transition-colors hover:bg-white/10"
          >
            <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
            Phát lại
          </button>
        }
      >
        <LabChoices
          label="Chế độ chạy"
          value={playMode}
          choices={PLAY_MODES}
          onChange={(mode) => {
            setPlayMode(mode);
            if (mode !== "manual") setRunId((n) => n + 1);
          }}
        />

        {playMode === "manual" && (
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="liquid-progress-slider"
                className="text-[11px] tracking-[0.12em] text-white/65 uppercase"
              >
                Tiến trình load
              </label>
              <span className="text-xs font-semibold tabular-nums text-wave">
                {manualProgress}%
              </span>
            </div>
            <input
              id="liquid-progress-slider"
              type="range"
              min={0}
              max={100}
              step={1}
              value={manualProgress}
              onChange={(e) => setManualProgress(Number(e.target.value))}
              className="mt-2 h-1.5 w-full cursor-pointer rounded-full accent-wave"
            />
          </div>
        )}

        <div>
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="liquid-initial-slider"
              className="text-[11px] tracking-[0.12em] text-white/65 uppercase"
            >
              Mức nước mặc định ban đầu
            </label>
            <span className="text-xs font-semibold tabular-nums text-wave">
              {initialLevel}%
            </span>
          </div>
          <input
            id="liquid-initial-slider"
            type="range"
            min={0}
            max={35}
            step={1}
            value={initialLevel}
            onChange={(e) => setInitialLevel(Number(e.target.value))}
            className="mt-2 h-1.5 w-full cursor-pointer rounded-full accent-wave"
          />
          <div className="mt-1 flex justify-between text-[10px] tabular-nums text-white/40">
            <span>Cạn (0%)</span>
            <span>Mặc định (14%)</span>
            <span>Cao (35%)</span>
          </div>
        </div>

        <LabChoices
          label="Độ gợn sóng & độ lắc thuyền"
          value={roughness}
          choices={ROUGHNESS_MODES}
          onChange={setRoughness}
        />

        <div>
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="liquid-speed-slider"
              className="text-[11px] tracking-[0.12em] text-white/65 uppercase"
            >
              Tốc độ sóng
            </label>
            <span className="text-xs font-semibold tabular-nums text-wave">
              {waveSpeed.toFixed(1)}×
            </span>
          </div>
          <input
            id="liquid-speed-slider"
            type="range"
            min={0.5}
            max={2}
            step={0.1}
            value={waveSpeed}
            onChange={(e) => setWaveSpeed(Number(e.target.value))}
            className="mt-2 h-1.5 w-full cursor-pointer rounded-full accent-wave"
          />
        </div>
      </LabPanel>
    </>
  );
}
