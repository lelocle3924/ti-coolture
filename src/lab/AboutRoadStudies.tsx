import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { RotateCcw } from "lucide-react";
import Header from "../components/Header";
import About, {
  ABOUT_BASE_SCROLL_VH,
  ABOUT_ROAD_CYCLES,
  ABOUT_ROAD_DEFAULTS,
  ABOUT_ROAD_LEGACY,
  AboutRoadOverride,
  type AboutRoadTuning,
  type AboutSpeedMode,
} from "../views/About";
import { LabChoices, LabPanel } from "./labShared";

const AMP_MIN = 0.05;
const AMP_MAX = 0.35;
const AMP_STEP = 0.01;

const LEN_MIN = 4;
const LEN_MAX = 14;
const LEN_STEP = 0.2;

const SPEED_MIN = 0.05;
const SPEED_MAX = 0.5;
const SPEED_STEP = 0.01;

const SMOOTH_MIN = 0.3;
const SMOOTH_MAX = 1.8;
const SMOOTH_STEP = 0.05;

const PAN_MIN = -0.3;
const PAN_MAX = 0.3;
const PAN_STEP = 0.01;

const SPEED_MODES: ReadonlyArray<readonly [AboutSpeedMode, string]> = [
  ["wheel-clamp", "Ghìm chuột + chặn camera"],
  ["camera-cap", "Chỉ chặn camera"],
  ["off", "Tắt (bản cũ)"],
];

function parseClamped(raw: string | null, min: number, max: number, fallback: number): number {
  if (raw === null) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function parseMode(raw: string | null, fallback: AboutSpeedMode): AboutSpeedMode {
  return SPEED_MODES.some(([m]) => m === raw) ? (raw as AboutSpeedMode) : fallback;
}

export default function AboutRoadStudies() {
  const [params, setParams] = useSearchParams();

  const amplitudeRatio = parseClamped(
    params.get("amp"),
    AMP_MIN,
    AMP_MAX,
    ABOUT_ROAD_DEFAULTS.amplitudeRatio
  );
  const lengthMultiplier = parseClamped(
    params.get("len"),
    LEN_MIN,
    LEN_MAX,
    ABOUT_ROAD_DEFAULTS.lengthMultiplier
  );
  const maxSpeed = parseClamped(
    params.get("speed"),
    SPEED_MIN,
    SPEED_MAX,
    ABOUT_ROAD_DEFAULTS.maxSpeed
  );
  const responseTime = parseClamped(
    params.get("smooth"),
    SMOOTH_MIN,
    SMOOTH_MAX,
    ABOUT_ROAD_DEFAULTS.responseTime
  );
  const speedMode = parseMode(params.get("mode"), ABOUT_ROAD_DEFAULTS.speedMode);
  const curvePan = parseClamped(
    params.get("pan"),
    PAN_MIN,
    PAN_MAX,
    ABOUT_ROAD_DEFAULTS.curvePan
  );

  const tuning = useMemo<AboutRoadTuning>(
    () => ({ amplitudeRatio, lengthMultiplier, maxSpeed, responseTime, speedMode, curvePan }),
    [amplitudeRatio, lengthMultiplier, maxSpeed, responseTime, speedMode, curvePan]
  );

  const update = (next: Partial<AboutRoadTuning>) => {
    const amp = Number((next.amplitudeRatio ?? amplitudeRatio).toFixed(2));
    const len = Number((next.lengthMultiplier ?? lengthMultiplier).toFixed(1));
    const spd = Number((next.maxSpeed ?? maxSpeed).toFixed(2));
    const sm = Number((next.responseTime ?? responseTime).toFixed(2));
    const md = next.speedMode ?? speedMode;
    const pan = Number((next.curvePan ?? curvePan).toFixed(2));
    setParams(
      {
        amp: String(amp),
        len: String(len),
        speed: String(spd),
        smooth: String(sm),
        mode: md,
        pan: String(pan),
      },
      { replace: true }
    );
  };

  /* Approximate peak bend angle from vertical on a 1440×900 desktop canvas. */
  const maxAngleDeg = Math.round(
    (Math.atan(
      (1440 * 1.9 * amplitudeRatio * 2 * Math.PI * ABOUT_ROAD_CYCLES) / (900 * lengthMultiplier)
    ) *
      180) /
      Math.PI
  );
  const scrollVh = Math.round(
    (ABOUT_BASE_SCROLL_VH * lengthMultiplier) / ABOUT_ROAD_LEGACY.lengthMultiplier
  );
  const minTripSec = (1 / maxSpeed).toFixed(1);
  const speedDisabled = speedMode === "off";
  const panLabel =
    Math.abs(curvePan) < 0.005
      ? "0.00 · Giữa"
      : curvePan > 0
      ? `+${curvePan.toFixed(2)} · Theo cua`
      : `${curvePan.toFixed(2)} · Ngược cua`;

  return (
    <AboutRoadOverride.Provider value={tuning}>
      <Header />
      <About />
      <LabPanel
        label="Lab · Đường cong About"
        actions={
          <button
            type="button"
            onClick={() => update(ABOUT_ROAD_DEFAULTS)}
            title="Về mặc định mới"
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold text-paper/85 transition-colors hover:bg-white/10"
          >
            <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
            Mặc định
          </button>
        }
      >
        <div className="space-y-3.5">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="about-amp-slider"
                className="text-[11px] tracking-[0.12em] text-white/65 uppercase"
              >
                Độ cong (biên độ)
              </label>
              <span className="text-xs font-semibold tabular-nums text-wave">
                {amplitudeRatio.toFixed(2)} · ~{maxAngleDeg}°
              </span>
            </div>
            <input
              id="about-amp-slider"
              type="range"
              min={AMP_MIN}
              max={AMP_MAX}
              step={AMP_STEP}
              value={amplitudeRatio}
              onChange={(e) => update({ amplitudeRatio: Number(e.target.value) })}
              className="mt-2 h-1.5 w-full cursor-pointer rounded-full accent-wave"
            />
            <div className="mt-1 flex justify-between text-[10px] tabular-nums text-white/40">
              <span>Nhẹ ({AMP_MIN})</span>
              <span>Mới ({ABOUT_ROAD_DEFAULTS.amplitudeRatio})</span>
              <span>Cũ ({ABOUT_ROAD_LEGACY.amplitudeRatio})</span>
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="about-len-slider"
                className="text-[11px] tracking-[0.12em] text-white/65 uppercase"
              >
                Độ dài đường cong
              </label>
              <span className="text-xs font-semibold tabular-nums text-wave">
                {lengthMultiplier.toFixed(1)}× · {scrollVh}vh
              </span>
            </div>
            <input
              id="about-len-slider"
              type="range"
              min={LEN_MIN}
              max={LEN_MAX}
              step={LEN_STEP}
              value={lengthMultiplier}
              onChange={(e) => update({ lengthMultiplier: Number(e.target.value) })}
              className="mt-2 h-1.5 w-full cursor-pointer rounded-full accent-wave"
            />
            <div className="mt-1 flex justify-between text-[10px] tabular-nums text-white/40">
              <span>Ngắn ({LEN_MIN}×)</span>
              <span>Mới ({ABOUT_ROAD_DEFAULTS.lengthMultiplier}×)</span>
              <span>Dài ({LEN_MAX}×)</span>
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="about-pan-slider"
                className="text-[11px] tracking-[0.12em] text-white/65 uppercase"
              >
                Lệch khung hình ở khúc cua
              </label>
              <span className="text-xs font-semibold tabular-nums text-wave">{panLabel}</span>
            </div>
            <input
              id="about-pan-slider"
              type="range"
              min={PAN_MIN}
              max={PAN_MAX}
              step={PAN_STEP}
              value={curvePan}
              onChange={(e) => update({ curvePan: Number(e.target.value) })}
              className="mt-2 h-1.5 w-full cursor-pointer rounded-full accent-wave"
            />
            <div className="mt-1 flex justify-between text-[10px] tabular-nums text-white/40">
              <span>Ngược cua ({PAN_MIN})</span>
              <span>Giữa (0)</span>
              <span>Theo cua (+{PAN_MAX})</span>
            </div>
          </div>

          <div className="border-t border-white/10 pt-3">
            <LabChoices
              label="Chống trôi nhanh khi kéo"
              value={speedMode}
              choices={SPEED_MODES}
              onChange={(mode) => update({ speedMode: mode })}
            />
          </div>

          <div className={speedDisabled ? "opacity-40" : ""}>
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="about-speed-slider"
                className="text-[11px] tracking-[0.12em] text-white/65 uppercase"
              >
                Tốc độ tối đa khi kéo
              </label>
              <span className="text-xs font-semibold tabular-nums text-wave">
                {speedDisabled ? "Không chặn" : `${Math.round(maxSpeed * 100)}%/s · ≥${minTripSec}s`}
              </span>
            </div>
            <input
              id="about-speed-slider"
              type="range"
              min={SPEED_MIN}
              max={SPEED_MAX}
              step={SPEED_STEP}
              value={maxSpeed}
              disabled={speedDisabled}
              onChange={(e) => update({ maxSpeed: Number(e.target.value) })}
              className="mt-2 h-1.5 w-full cursor-pointer rounded-full accent-wave disabled:cursor-not-allowed"
            />
            <div className="mt-1 flex justify-between text-[10px] tabular-nums text-white/40">
              <span>Chậm ({Math.round(SPEED_MIN * 100)}%/s)</span>
              <span>Mới ({Math.round(ABOUT_ROAD_DEFAULTS.maxSpeed * 100)}%/s)</span>
              <span>Nhanh ({Math.round(SPEED_MAX * 100)}%/s)</span>
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="about-smooth-slider"
                className="text-[11px] tracking-[0.12em] text-white/65 uppercase"
              >
                Độ mượt quán tính
              </label>
              <span className="text-xs font-semibold tabular-nums text-wave">
                {responseTime.toFixed(2)}s
              </span>
            </div>
            <input
              id="about-smooth-slider"
              type="range"
              min={SMOOTH_MIN}
              max={SMOOTH_MAX}
              step={SMOOTH_STEP}
              value={responseTime}
              onChange={(e) => update({ responseTime: Number(e.target.value) })}
              className="mt-2 h-1.5 w-full cursor-pointer rounded-full accent-wave"
            />
            <div className="mt-1 flex justify-between text-[10px] tabular-nums text-white/40">
              <span>Gắt ({SMOOTH_MIN}s)</span>
              <span>Mới ({ABOUT_ROAD_DEFAULTS.responseTime}s)</span>
              <span>Trượt êm ({SMOOTH_MAX}s)</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => update(ABOUT_ROAD_DEFAULTS)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                amplitudeRatio === ABOUT_ROAD_DEFAULTS.amplitudeRatio &&
                lengthMultiplier === ABOUT_ROAD_DEFAULTS.lengthMultiplier &&
                maxSpeed === ABOUT_ROAD_DEFAULTS.maxSpeed &&
                responseTime === ABOUT_ROAD_DEFAULTS.responseTime &&
                speedMode === ABOUT_ROAD_DEFAULTS.speedMode &&
                curvePan === ABOUT_ROAD_DEFAULTS.curvePan
                  ? "bg-wave text-ink"
                  : "bg-white/10 text-paper/85 hover:bg-white/20"
              }`}
            >
              Mặc định mới
            </button>
            <button
              type="button"
              onClick={() => update(ABOUT_ROAD_LEGACY)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                amplitudeRatio === ABOUT_ROAD_LEGACY.amplitudeRatio &&
                lengthMultiplier === ABOUT_ROAD_LEGACY.lengthMultiplier &&
                speedMode === ABOUT_ROAD_LEGACY.speedMode &&
                curvePan === ABOUT_ROAD_LEGACY.curvePan
                  ? "bg-wave text-ink"
                  : "bg-white/10 text-paper/85 hover:bg-white/20"
              }`}
            >
              Bản cũ (không chặn)
            </button>
          </div>
        </div>
      </LabPanel>
    </AboutRoadOverride.Provider>
  );
}
