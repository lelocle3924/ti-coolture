import type React from "react";
import { useEffect, useState } from "react";
import "./InitialLoadingPage.css";

export type InitialLoaderPhase = "loading" | "expanding" | "revealing";

type InitialLoadingPageProps = {
  phase: InitialLoaderPhase;
  progress: number;
};

/* Locked 25/12 from /lab/loading-liquid:
   initialLevel 14%, roughness "Vừa" (amp 11, rock 4.5deg), waveSpeed 1.0×. */
const INITIAL_LEVEL = 14;
const WAVE_AMP = 11;

function buildWavePath(amp: number, phaseShift = 0): string {
  const y0 = 22;
  if (phaseShift === 0) {
    return (
      `M0,${y0} ` +
      `C50,${y0 - amp} 50,${y0 - amp} 100,${y0} ` +
      `C150,${y0 + amp} 150,${y0 + amp} 200,${y0} ` +
      `C250,${y0 - amp} 250,${y0 - amp} 300,${y0} ` +
      `C350,${y0 + amp} 350,${y0 + amp} 400,${y0} ` +
      `L400,220 L0,220 Z`
    );
  }
  return (
    `M0,${y0} ` +
    `C50,${y0 + amp} 50,${y0 + amp} 100,${y0} ` +
    `C150,${y0 - amp} 150,${y0 - amp} 200,${y0} ` +
    `C250,${y0 + amp} 250,${y0 + amp} 300,${y0} ` +
    `C350,${y0 - amp} 350,${y0 - amp} 400,${y0} ` +
    `L400,220 L0,220 Z`
  );
}

const BACK_WAVE_PATH = buildWavePath(WAVE_AMP * 1.05, 1);
const MAIN_WAVE_PATH = buildWavePath(WAVE_AMP, 0);
const FRONT_WAVE_PATH = buildWavePath(WAVE_AMP * 0.78, 1);

export default function InitialLoadingPage({ phase, progress }: InitialLoadingPageProps) {
  const [expandScale, setExpandScale] = useState(8);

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

  const clampedProgress = Math.min(100, Math.max(0, progress));
  const t = clampedProgress / 100;
  const waterLevel = INITIAL_LEVEL + t * (112 - INITIAL_LEVEL);
  const boatBottomPct = Math.max(8, waterLevel - 6);
  const expandingOrAfter = phase !== "loading";

  const waveLayerTop = (levelPct: number) => `${(100 - levelPct - 12.5).toFixed(2)}%`;

  return (
    <div
      className="initial-loader"
      data-phase={phase}
      role="status"
      aria-label="chờ Tí xíu"
    >
      <main className="initial-loader__center">
        <div
          className="initial-loader__vessel"
          role="progressbar"
          aria-label="Tiến trình tải trang"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(clampedProgress)}
        >
          <div
            className="initial-loader__circle"
            style={{ "--initial-expand-scale": expandScale } as React.CSSProperties}
          >
            {/* Layer 1: Back translucent purple wave (behind boat) */}
            <div
              className="initial-loader__wave-layer initial-loader__wave-layer--back"
              style={{ top: waveLayerTop(waterLevel + 3) }}
              aria-hidden="true"
            >
              <div className="initial-loader__wave-track initial-loader__wave-track--back">
                <svg viewBox="0 0 400 220" preserveAspectRatio="none" className="initial-loader__wave-svg">
                  <path d={BACK_WAVE_PATH} fill="rgb(139 61 255 / 42%)" />
                </svg>
              </div>
            </div>

            {/* Layer 2: Main purple liquid body (behind boat) */}
            <div
              className="initial-loader__wave-layer initial-loader__wave-layer--main"
              style={{ top: waveLayerTop(waterLevel) }}
              aria-hidden="true"
            >
              <div className="initial-loader__wave-track initial-loader__wave-track--main">
                <svg viewBox="0 0 400 220" preserveAspectRatio="none" className="initial-loader__wave-svg">
                  <defs>
                    <linearGradient id="initial-loader-purple" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8433ff" />
                      <stop offset="42%" stopColor="#7520f7" />
                      <stop offset="100%" stopColor="#5a12c6" />
                    </linearGradient>
                  </defs>
                  <path d={MAIN_WAVE_PATH} fill="url(#initial-loader-purple)" />
                </svg>
              </div>
            </div>

            {/* Layer 3: Boat at 80% size, rising with waterline and rocking with waves */}
            <div
              className="initial-loader__boat-wrap"
              style={{ bottom: `${boatBottomPct.toFixed(2)}%` }}
            >
              <img
                className="initial-loader__boat-image"
                src="/boat-loader.png"
                alt=""
                aria-hidden="true"
                draggable={false}
              />
            </div>

            {/* Layer 4: Foreground translucent purple wave (3D depth in front of hull) */}
            <div
              className="initial-loader__wave-layer initial-loader__wave-layer--front"
              style={{ top: waveLayerTop(Math.max(0, waterLevel - 3.5)) }}
              aria-hidden="true"
            >
              <div className="initial-loader__wave-track initial-loader__wave-track--front">
                <svg viewBox="0 0 400 220" preserveAspectRatio="none" className="initial-loader__wave-svg">
                  <path d={FRONT_WAVE_PATH} fill="rgb(104 24 230 / 68%)" />
                </svg>
              </div>
            </div>

            {/* Solid brand purple veil during expansion */}
            <span
              aria-hidden="true"
              className="initial-loader__solid-veil"
              style={{ opacity: expandingOrAfter ? 1 : 0 }}
            />

            {/* Crisp porthole rim (hidden during expansion) */}
            <span
              aria-hidden="true"
              className="initial-loader__rim"
              style={{ opacity: expandingOrAfter ? 0 : 1 }}
            />
          </div>
        </div>

        <div className="initial-loader__meta" aria-hidden="true">
          <p className="initial-loader__label">chờ Tí xíu</p>
          <p className="initial-loader__percent">
            {String(Math.round(clampedProgress)).padStart(3, "0")}%
          </p>
        </div>
      </main>
    </div>
  );
}
