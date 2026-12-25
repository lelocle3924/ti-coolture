import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { RibbonLoop } from "../components/BrandShapes";
import ChristmasSleigh from "../components/ChristmasSleigh";
import { isSnowSeason } from "../components/SeasonalSnowfall";
import { useReducedMotion } from "../lib/useAutoHideChrome";
import "../home/home.css";

/* ═══════════════════════════════════════════════════════════════════════════
   TỤI MÌNH — the About page

   Built on the "MỘT NÉT" (one stroke) mechanic explored as homepage direction
   C4 and chosen 26/08 for this page instead. src/lab/DirectionC4.tsx is gone;
   the road machinery lives here now.

   The idea: no sections, no bands, no grid. One continuous line is drawn
   across a space much larger than the screen, and everything the page has to
   say is pinned to a point on that line. Scrolling does not move the page
   down — it moves *you* along the line while the world slides under a fixed
   viewfinder. The line behind you is drawn; the line ahead is faint.

   Waves and loops do the structural work: the wave is the road, and the
   ribbon's knot marks each place worth stopping.

   Motion follows the fluid-interface rules — the camera is a critically
   damped follow rather than a hard bind to scrollTop, so travel is smooth,
   arrives without a snap, and reverses without a jump.

   ⚠ COPY IS NOT WRITTEN YET. Every chapter title and passage below is a
   labelled placeholder the team will replace. They are deliberately short and
   obviously provisional rather than invented history — nothing here claims
   anything about Tí that has not been agreed. The blog listing that used to
   sit on this page is gone, as asked; blog posts have no home in the nav for
   now.
   ═══════════════════════════════════════════════════════════════════════════ */

/* ── the road ──────────────────────────────────────────────────────────── */

export type AboutSpeedMode = "wheel-clamp" | "camera-cap" | "off";
export type AboutFooterExit = "pull" | "fade";

export interface AboutRoadTuning {
  /** Horizontal swing as a fraction of world width (was 0.30). */
  amplitudeRatio: number;
  /** Road vertical length as a multiple of viewport height (was 6). */
  lengthMultiplier: number;
  /** Maximum travel speed along the road in progress/sec (e.g. 0.16 = 16%/s). */
  maxSpeed: number;
  /** Critically-damped spring response time in seconds (was 0.5). */
  responseTime: number;
  /** How fast scrolling is controlled: clamp wheel + cap camera, cap camera only, or legacy off. */
  speedMode: AboutSpeedMode;
  /**
   * Horizontal camera frame shift at curve bends as a fraction of viewport width.
   * Positive: frame shifts toward the bend direction (left bend → frame shifts left).
   * Negative: frame shifts opposite to the bend direction (left bend → frame shifts right).
   * Zero: sleigh stays centered.
   */
  curvePan: number;
  /**
   * How the road/sleigh exits when RevealFooter uncovers underneath:
   * - "pull": sticky 100dvh stage scrolls up with the purple sheet (no fade/ghosting)
   * - "fade": legacy fixed viewfinder fades opacity out in place
   */
  footerExit: AboutFooterExit;
}

/** Exact 3.5 sine cycles = 7 clean alternating bends, finishing centered. */
export const ABOUT_ROAD_CYCLES = 3.5;

/** Base scroll height (vh) at lengthMultiplier = 6. */
export const ABOUT_BASE_SCROLL_VH = 522;

/** Original curve & uncapped spring before the 25/12 pass. */
export const ABOUT_ROAD_LEGACY: AboutRoadTuning = {
  amplitudeRatio: 0.3,
  lengthMultiplier: 6,
  maxSpeed: 0.5,
  responseTime: 0.5,
  speedMode: "off",
  curvePan: 0,
  footerExit: "fade",
};

/** Default curve & controlled scroll pace on /about (locked 25/12). */
export const ABOUT_ROAD_DEFAULTS: AboutRoadTuning = {
  amplitudeRatio: 0.08,
  lengthMultiplier: 8,
  maxSpeed: 0.27,
  responseTime: 0.8,
  speedMode: "wheel-clamp",
  curvePan: 0.2,
  footerExit: "pull",
};

/** Null on the site; populated only by /lab/about-road for live slider tuning. */
export const AboutRoadOverride = createContext<AboutRoadTuning | null>(null);

/**
 * A descending wave, sampled and then smoothed through the midpoints so the
 * curve has no corners. Generated rather than hand-drawn so the amplitude can
 * follow the viewport instead of fighting it.
 */
function buildRoad(
  width: number,
  height: number,
  cycles: number,
  amplitudeRatio: number
): string {
  const cx = width / 2;
  const amplitude = width * amplitudeRatio;
  const steps = Math.max(24, Math.ceil(cycles * 16));

  const pts = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return { x: cx + Math.sin(t * cycles * Math.PI * 2) * amplitude, y: t * height };
  });

  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  });

  let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const m = mid(pts[i], pts[i + 1]);
    d += ` Q${pts[i].x.toFixed(1)},${pts[i].y.toFixed(1)} ${m.x.toFixed(1)},${m.y.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L${last.x.toFixed(1)},${last.y.toFixed(1)}`;
  return d;
}

/* ── what is pinned to the road ────────────────────────────────────────── */

interface BendStopData {
  index: number;
  at: number;
  label: string;
  title: string;
  body: string;
}

interface Stop {
  /** Position along the road, 0 → 1. */
  at: number;
  kind: "bend" | "end";
  payload?: BendStopData;
}

interface Placed extends Stop {
  x: number;
  y: number;
  /** +1 when the bend crests right of centre, -1 when it crests left. */
  bendSign: 1 | -1;
}

function getRoadHeading(path: SVGPathElement, distance: number, length: number, reverse: boolean) {
  const sample = Math.min(20, length / 2);
  const before = path.getPointAtLength(Math.max(0, distance - sample));
  const after = path.getPointAtLength(Math.min(length, distance + sample));
  const tangent = (Math.atan2(after.y - before.y, after.x - before.x) * 180) / Math.PI;
  return tangent + (reverse ? 180 : 0);
}

/**
 * ⚠ PLACEHOLDER — 7 alternating bend stories using Genesis 1:1–1:7 until final copy is ready.
 * For 3.5 sine cycles, the 7 curve peaks sit at exact arc-length fractions (2k + 1) / 14.
 */
const BEND_STOPS: BendStopData[] = [
  {
    index: 1,
    at: 1 / (4 * ABOUT_ROAD_CYCLES),
    label: "KHÚC CUA 01",
    title: "1. Genesis 1:1",
    body: "In the beginning God created the heaven and the earth.",
  },
  {
    index: 2,
    at: 3 / (4 * ABOUT_ROAD_CYCLES),
    label: "KHÚC CUA 02",
    title: "2. Genesis 1:2",
    body: "And the earth was without form, and void; and darkness was upon the face of the deep. And the Spirit of God moved upon the face of the waters.",
  },
  {
    index: 3,
    at: 5 / (4 * ABOUT_ROAD_CYCLES),
    label: "KHÚC CUA 03",
    title: "3. Genesis 1:3",
    body: "And God said, Let there be light: and there was light.",
  },
  {
    index: 4,
    at: 7 / (4 * ABOUT_ROAD_CYCLES),
    label: "KHÚC CUA 04",
    title: "4. Genesis 1:4",
    body: "And God saw the light, that it was good: and God divided the light from the darkness.",
  },
  {
    index: 5,
    at: 9 / (4 * ABOUT_ROAD_CYCLES),
    label: "KHÚC CUA 05",
    title: "5. Genesis 1:5",
    body: "And God called the light Day, and the darkness he called Night. And the evening and the morning were the first day.",
  },
  {
    index: 6,
    at: 11 / (4 * ABOUT_ROAD_CYCLES),
    label: "KHÚC CUA 06",
    title: "6. Genesis 1:6",
    body: "And God said, Let there be a firmament in the midst of the waters, and let it divide the waters from the waters.",
  },
  {
    index: 7,
    at: 13 / (4 * ABOUT_ROAD_CYCLES),
    label: "KHÚC CUA 07",
    title: "7. Genesis 1:7",
    body: "And God made the firmament, and divided the waters which were under the firmament from the waters which were above the firmament: and it was so.",
  },
];

export default function About() {
  const reduced = useReducedMotion();
  const roadOverride = useContext(AboutRoadOverride);
  const roadTuning = roadOverride ?? ABOUT_ROAD_DEFAULTS;

  const pathRef = useRef<SVGPathElement>(null);

  const [size, setSize] = useState({ w: 1440, h: 900 });
  const [progress, setProgress] = useState(0);
  const [placed, setPlaced] = useState<Placed[]>([]);
  const [roadLength, setRoadLength] = useState(1);
  const [cameraProgress, setCameraProgress] = useState(0);
  const [roadAngle, setRoadAngle] = useState(90);
  const [footerRevealProgress, setFooterRevealProgress] = useState(0);
  const cameraTarget = useRef(0);
  const cameraProgressRef = useRef(0);
  const roadAngleRef = useRef(90);
  const tuningRef = useRef(roadTuning);
  tuningRef.current = roadTuning;
  const pageRef = useRef<HTMLDivElement>(null);
  const travelDirection = useRef<1 | -1>(1);
  const previousProgress = useRef(0);
  const snowSeason = isSnowSeason();

  /* world is a tall canvas; the viewport is a window onto it */
  const world = useMemo(
    () => ({
      w: Math.max(720, size.w * 1.9),
      h: Math.max(
        Math.round(roadTuning.lengthMultiplier * 600),
        Math.round(size.h * roadTuning.lengthMultiplier)
      ),
    }),
    [size, roadTuning.lengthMultiplier]
  );
  const road = useMemo(
    () => buildRoad(world.w, world.h, ABOUT_ROAD_CYCLES, roadTuning.amplitudeRatio),
    [world, roadTuning.amplitudeRatio]
  );

  useEffect(() => {
    const measure = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    let frame = 0;
    const updateFooterReveal = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const pageBottom = pageRef.current?.getBoundingClientRect().bottom;
        if (pageBottom === undefined) return;
        const viewportHeight = window.innerHeight || 1;
        setFooterRevealProgress(
          Math.min(1, Math.max(0, 1 - pageBottom / viewportHeight))
        );
      });
    };

    updateFooterReveal();
    window.addEventListener("scroll", updateFooterReveal, { passive: true });
    window.addEventListener("resize", updateFooterReveal);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", updateFooterReveal);
      window.removeEventListener("resize", updateFooterReveal);
    };
  }, []);

  const stops = useMemo<Stop[]>(
    () => [
      ...BEND_STOPS.map((b) => ({ at: b.at, kind: "bend" as const, payload: b })),
      { at: 0.995, kind: "end" as const },
    ],
    []
  );

  /* place every stop on the road once the path exists */
  useEffect(() => {
    const path = pathRef.current;
    if (!path) return;
    let total = 0;
    try {
      total = path.getTotalLength();
    } catch {
      return;
    }
    if (!total) return;
    setRoadLength(total);

    setPlaced(
      stops.map((s) => {
        const pt = path.getPointAtLength(s.at * total);
        const bendSign: 1 | -1 = pt.x >= world.w / 2 ? 1 : -1;
        return { ...s, x: pt.x, y: pt.y, bendSign };
      })
    );
  }, [stops, road, world]);

  const lengthScale = roadTuning.lengthMultiplier / ABOUT_ROAD_LEGACY.lengthMultiplier;
  const scrollerHeightVh = Math.max(
    Math.round(420 * lengthScale),
    Math.round(ABOUT_BASE_SCROLL_VH * lengthScale)
  );

  /* Always begin at the top of the road on initial load / reload so neither
     browser scroll restoration nor history POP jumps the sleigh mid-journey. */
  useLayoutEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
    window.scrollTo(0, 0);
    cameraTarget.current = 0;
    cameraProgressRef.current = 0;
    previousProgress.current = 0;
    setProgress(0);
    setCameraProgress(0);
  }, []);

  /* ── travel: scroll drives a target, a spring follows it ─────────────── */
  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const el = pageRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const max = rect.height - window.innerHeight;
        const next = max > 0 ? Math.min(1, Math.max(0, -rect.top / max)) : 0;
        if (Math.abs(next - previousProgress.current) > 0.00005) {
          travelDirection.current = next > previousProgress.current ? 1 : -1;
          previousProgress.current = next;
        }
        cameraTarget.current = next;
        setProgress(next);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, [scrollerHeightVh]);

  /* Clamp aggressive wheel flicks so the target stays within a short lead
     buffer ahead of the camera — scrolling fast cruises smoothly at maxSpeed
     and releasing the wheel settles right where the reader stopped. */
  useEffect(() => {
    if (reduced || roadTuning.speedMode !== "wheel-clamp") return;

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return;
      const targetEl = e.target as HTMLElement | null;
      if (targetEl?.closest("[data-lab-panel]")) return;

      const el = pageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const max = rect.height - window.innerHeight;
      if (max <= 0) return;

      const dy =
        e.deltaMode === 1
          ? e.deltaY * 32
          : e.deltaMode === 2
          ? e.deltaY * window.innerHeight
          : e.deltaY;
      if (dy === 0) return;

      const startY = window.scrollY + rect.top;
      const endY = startY + max;

      if (dy > 0 && window.scrollY >= endY - 1 && cameraProgressRef.current >= 0.98) return;
      if (dy < 0 && window.scrollY <= startY) return;
      if (window.scrollY > endY + 2) return;

      e.preventDefault();

      const { maxSpeed, responseTime } = tuningRef.current;
      const maxStepPx = Math.max(18, max * maxSpeed * 0.14);
      const clampedDy = Math.max(-maxStepPx, Math.min(maxStepPx, dy));
      const leadPx = max * maxSpeed * Math.min(0.65, Math.max(0.25, responseTime * 0.55));
      const camY = startY + cameraProgressRef.current * max;

      const rawNextY = window.scrollY + clampedDy;
      const nextY = Math.max(
        startY,
        Math.min(endY, Math.max(camY - leadPx, Math.min(camY + leadPx, rawNextY)))
      );

      window.scrollTo(0, nextY);
      const next = Math.min(1, Math.max(0, (nextY - startY) / max));
      if (Math.abs(next - previousProgress.current) > 0.00005) {
        travelDirection.current = next > previousProgress.current ? 1 : -1;
        previousProgress.current = next;
      }
      cameraTarget.current = next;
      setProgress(next);
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    return () => window.removeEventListener("wheel", onWheel);
  }, [reduced, roadTuning.speedMode]);

  /* Follow distance along the path, not separate X/Y coordinates. This keeps
     the camera on the road even when a fast scroll sends it through a bend. */
  useEffect(() => {
    const path = pathRef.current;
    if (reduced) {
      cameraProgressRef.current = cameraTarget.current;
      setCameraProgress(cameraTarget.current);
      if (path && roadLength) {
        const nextAngle = getRoadHeading(
          path,
          cameraTarget.current * roadLength,
          roadLength,
          travelDirection.current < 0 || cameraTarget.current >= 0.9995
        );
        roadAngleRef.current = nextAngle;
        setRoadAngle(nextAngle);
      }
      return;
    }
    if (!path) return;
    const length = path.getTotalLength();
    let frame = 0;
    let velocity = 0;
    let position = cameraProgressRef.current;
    let heading = roadAngleRef.current;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const { maxSpeed, responseTime, speedMode } = tuningRef.current;
      const omega = (2 * Math.PI) / Math.max(0.2, responseTime);
      const acceleration =
        -2 * omega * velocity - omega * omega * (position - cameraTarget.current);
      velocity += acceleration * dt;
      if (speedMode !== "off" && maxSpeed > 0) {
        velocity = Math.max(-maxSpeed, Math.min(maxSpeed, velocity));
      }
      position = Math.min(1, Math.max(0, position + velocity * dt));
      if (Math.abs(velocity) > 0.0005) {
        travelDirection.current = velocity > 0 ? 1 : -1;
      }
      const desiredHeading = getRoadHeading(
        path,
        position * length,
        length,
        travelDirection.current < 0 || position >= 0.9995
      );
      const angleDelta = ((((desiredHeading - heading) % 360) + 540) % 360) - 180;
      heading += angleDelta * (1 - Math.exp(-8 * dt));
      cameraProgressRef.current = position;
      roadAngleRef.current = heading;
      setCameraProgress(position);
      setRoadAngle(heading);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reduced, road]);

  useEffect(() => {
    if (!reduced) return;
    cameraProgressRef.current = progress;
    setCameraProgress(progress);
    const path = pathRef.current;
    if (path && roadLength) {
      const nextAngle = getRoadHeading(
        path,
        progress * roadLength,
        roadLength,
        travelDirection.current < 0 || progress >= 0.9995
      );
      roadAngleRef.current = nextAngle;
      setRoadAngle(nextAngle);
    }
  }, [progress, reduced, roadLength]);

  const camera = useMemo(() => {
    const path = pathRef.current;
    if (!path || !roadLength) return { x: 0, y: 0 };
    const len = path.getTotalLength() || roadLength;
    const point = path.getPointAtLength(cameraProgress * len);
    return { x: point.x, y: point.y };
  }, [cameraProgress, roadLength, road]);

  /* A phone has no room to hang a card beside the road: at 390px a card
     offset sideways from the centre runs straight off the edge. There the
     card centres on the road instead and sits below the bead, which keeps the
     traveller visible and the text on screen. */
  const narrow = size.w < 768;

  /* the viewfinder sits a little above centre, so what is ahead has room */
  const roadAmplitude = world.w * roadTuning.amplitudeRatio;
  const bend =
    roadAmplitude > 1
      ? Math.max(-1, Math.min(1, (camera.x - world.w / 2) / roadAmplitude))
      : 0;
  /* Positive curvePan shifts the camera frame toward the bend direction
     (left bend -> bend < 0 -> frameOffsetX < 0 -> frame moves left). */
  const frameOffsetX = bend * size.w * roadTuning.curvePan;
  const frameCenterX = camera.x + frameOffsetX;
  const anchorX = size.w / 2 - frameOffsetX;
  const anchorY = size.h * (narrow ? 0.32 : 0.52);
  const drawn = cameraProgress * roadLength;

  const activeBend =
    [...BEND_STOPS].reverse().find((b) => cameraProgress >= b.at - 0.05) ?? BEND_STOPS[0];
  const pullWithCurtain = roadTuning.footerExit === "pull";
  const journeyOpacity = pullWithCurtain ? 1 : 1 - footerRevealProgress;

  return (
    <div
      ref={pageRef}
      id="about-road-stage"
      className="relative bg-brand text-paper"
      style={{ fontFamily: "var(--font-sans)", height: `${scrollerHeightVh}vh` }}
    >
      {/* ── the viewfinder ─────────────────────────────────────────────── */}
      <div
        data-camera-window
        className={
          pullWithCurtain
            ? "pointer-events-none sticky top-0 z-10 h-[100dvh] w-full overflow-hidden bg-brand"
            : "pointer-events-none fixed inset-0 z-10 overflow-hidden"
        }
        style={{ opacity: journeyOpacity }}
      >
        <div
          className="absolute left-0 top-0"
          style={{
            width: world.w,
            height: world.h,
            transform: `translate3d(${anchorX - camera.x}px, ${anchorY - camera.y}px, 0)`,
            willChange: "transform",
          }}
        >
          {/* the road */}
          <svg
            width={world.w}
            height={world.h}
            viewBox={`0 0 ${world.w} ${world.h}`}
            className="absolute inset-0 overflow-visible"
            aria-hidden="true"
          >
            {/* ahead: faint */}
            <path
              ref={pathRef}
              d={road}
              fill="none"
              stroke="var(--color-paper)"
              strokeOpacity="0.3"
              strokeWidth="4"
              strokeLinecap="round"
            />
            {/* behind: drawn */}
            <path
              d={road}
              fill="none"
              stroke={snowSeason ? "var(--color-paper)" : "var(--color-wave)"}
              strokeWidth="6"
              strokeLinecap="round"
              style={{
                strokeDasharray: roadLength,
                strokeDashoffset: roadLength - drawn,
              }}
            />
          </svg>

          {snowSeason && (
            <ChristmasSleigh
              angle={roadAngle}
              left={camera.x}
              top={camera.y}
            />
          )}

          {/* the knots — the ribbon marks each bend */}
          {placed
            .filter((s) => s.kind === "bend")
            .map((s, i) => (
              <RibbonLoop
                key={`knot-${i}`}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: s.x,
                  top: s.y,
                  width: "clamp(7rem, 12vw, 13rem)",
                  opacity: 0.3,
                  transform: `translate(${s.bendSign > 0 ? "-118%" : "18%"}, -62%) rotate(${i * 24}deg)`,
                }}
                ribbon="var(--color-wave)"
                dot="var(--color-paper)"
              />
            ))}

          {/* ── the stops ───────────────────────────────────────────────── */}
          {placed.map((s, i) => {
            const fadeWindow = s.kind === "end" ? 0.055 : 0.068;
            const near = Math.abs(s.at - cameraProgress);
            const shown = near < fadeWindow;
            const t = Math.max(0, 1 - near / fadeWindow);

            /* Place each bend's copy inside the wide open canvas opposite the
               shifted sleigh: odd bends put the sleigh on the left (open right),
               even bends put the sleigh on the right (open left) when curvePan >= 0. */
            const openSide: 1 | -1 =
              s.kind === "end"
                ? 1
                : roadTuning.curvePan < 0
                ? (-s.bendSign as 1 | -1)
                : s.bendSign;

            const viewportLeftWorld = frameCenterX - size.w / 2;
            const gutter = Math.max(100, size.w * 0.08);
            const edgePad = Math.max(32, size.w * 0.06);
            const zoneLeft = openSide > 0 ? anchorX + gutter : edgePad;
            const zoneRight = openSide > 0 ? size.w - edgePad : anchorX - gutter;
            const availableW = Math.max(240, zoneRight - zoneLeft);
            const desktopCardW = Math.min(availableW, 600);
            const zoneCenterScreenX = (zoneLeft + zoneRight) / 2;
            const cardX = narrow ? frameCenterX : viewportLeftWorld + zoneCenterScreenX;

            const style = {
              left: cardX,
              top: s.y,
              width: narrow ? "min(84vw, 30rem)" : `${Math.round(desktopCardW)}px`,
              opacity: reduced ? 1 : t,
              transform: `translate(-50%, calc(-50% + ${narrow ? 18 : 0}vh + ${(1 - t) * 26}px))`,
              transition: reduced ? "none" : "opacity 220ms linear",
            } as const;

            if (s.kind === "bend" && s.payload) {
              const b = s.payload;
              return (
                <div key={`b-${i}`} className="absolute z-[2]" style={style}>
                  <p className="text-[11px] tracking-[0.28em] text-wave">{b.label}</p>
                  <h2 className="display mt-3 text-[clamp(2rem,4.8vw,3.75rem)] normal-case leading-[1.06]">
                    {b.title}
                  </h2>
                  <p className="mt-5 max-w-[46ch] text-base leading-relaxed text-paper/85 md:text-xl md:leading-relaxed">
                    {b.body}
                  </p>
                </div>
              );
            }

            return (
              <div key={`e-${i}`} className="absolute z-[2]" style={style}>
                <h2 className="display text-[clamp(1.8rem,4.4vw,3rem)] normal-case leading-[1.05]">
                  Bạn làm đồ đẹp? Kể Tí nghe
                </h2>
                <Link
                  to="/open-shop"
                  className={`mt-5 inline-flex items-center gap-3 rounded-full bg-paper py-2 pl-6 pr-2 text-sm font-semibold text-ink ${
                    shown ? "pointer-events-auto" : "pointer-events-none"
                  }`}
                >
                  Mở shop trên Tí
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-brand text-paper">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </Link>
              </div>
            );
          })}
        </div>

        {!snowSeason && (
          <span
            aria-hidden="true"
            className="absolute h-4 w-4 rounded-full bg-paper ring-4 ring-wave"
            style={{ left: anchorX, top: anchorY, transform: "translate(-50%, -50%)" }}
          />
        )}

        {pullWithCurtain && (
          <div className="pointer-events-none absolute right-5 top-28 z-20 text-right md:right-8 md:top-28">
            <p className="text-[11px] tracking-[0.28em] text-wave">{activeBend.label}</p>
            <p className="mt-1 text-[11px] tabular-nums tracking-[0.2em] text-white/55">
              {String(Math.round(cameraProgress * 100)).padStart(3, "0")} / 100
            </p>
          </div>
        )}
      </div>

      {!pullWithCurtain && (
        <div
          className="pointer-events-none fixed right-5 top-28 z-20 text-right md:right-8 md:top-28"
          style={{ opacity: journeyOpacity }}
        >
          <p className="text-[11px] tracking-[0.28em] text-wave">{activeBend.label}</p>
          <p className="mt-1 text-[11px] tabular-nums tracking-[0.2em] text-white/55">
            {String(Math.round(cameraProgress * 100)).padStart(3, "0")} / 100
          </p>
        </div>
      )}
    </div>
  );
}
