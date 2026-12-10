import { useEffect, useRef } from "react";
import { useReducedMotion } from "../lib/useAutoHideChrome";
import type { SurfaceTone } from "../lib/useSurfaceTone";

/* ═══════════════════════════════════════════════════════════════════════════
   Seasonal Snowfall — Tí Coolture (finalized 08/12 from /lab/snow)

   Hard-locked seasonal window: active automatically from Nov 1 (01/11)
   through Jan 15 (15/01) every year. No visitor toggle UI.

   Visual specification (100% brand tokens):
     · Contrast : brand-teal (white + --color-wave on dark/violet surfaces;
                  --color-wave + --color-wave-ink on white paper surfaces,
                  sampled per-flake via [data-surface="light|dark"])
     · Anchor   : viewport bottom-edge organic wavy snow drift (max 13px)
     · Style    : frost-crystal (crisp dots + delicate 6-point crystal flakes)
     · Density  : balanced (65 base flakes, scaled to viewport width)
     · Frost    : off
     · Motion   : automatically disabled when prefers-reduced-motion is on,
                  and paused when the browser tab is hidden.
   ═══════════════════════════════════════════════════════════════════════════ */

/** Active every year from November 1 through January 15 (inclusive). */
export function isSnowSeason(date: Date = new Date()): boolean {
  const month = date.getMonth() + 1; // 1–12
  const day = date.getDate(); // 1–31
  return month === 11 || month === 12 || (month === 1 && day <= 15);
}

interface SurfaceBand {
  top: number;
  bottom: number;
  tone: SurfaceTone;
}

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  driftPhase: number;
  alpha: number;
  accent: boolean;
  crystal: boolean;
  rotation: number;
  vRot: number;
}

interface TonePalette {
  flakePrimary: (alpha: number) => string;
  flakeAccent: (alpha: number) => string;
  pileTop: string;
  pileBottom: string;
  pileRim: string;
}

const PALETTE: Record<SurfaceTone, TonePalette> = {
  light: {
    flakePrimary: (a) => `rgba(57, 214, 207, ${Math.min(1, a * 0.95)})`,
    flakeAccent: (a) => `rgba(11, 124, 119, ${a * 0.62})`,
    pileTop: "rgba(57, 214, 207, 0.24)",
    pileBottom: "rgba(238, 252, 251, 0.94)",
    pileRim: "rgba(11, 124, 119, 0.48)",
  },
  dark: {
    flakePrimary: (a) => `rgba(240, 254, 253, ${a})`,
    flakeAccent: (a) => `rgba(57, 214, 207, ${a * 0.95})`,
    pileTop: "rgba(224, 252, 250, 0.92)",
    pileBottom: "rgba(196, 246, 243, 0.82)",
    pileRim: "rgba(57, 214, 207, 0.85)",
  },
};

const PILE_STEP = 2;
const PILE_MAX_HEIGHT = 13;
const BASE_FLAKE_COUNT = 65;

function collectSurfaceBands(): SurfaceBand[] {
  const bands: SurfaceBand[] = [];
  const nodes = document.querySelectorAll<HTMLElement>("[data-surface]");
  for (const el of nodes) {
    const val = el.dataset.surface;
    if (val !== "light" && val !== "dark") continue;
    const rect = el.getBoundingClientRect();
    if (rect.height <= 0 || rect.bottom < -40 || rect.top > window.innerHeight + 40) continue;
    bands.push({ top: rect.top, bottom: rect.bottom, tone: val });
  }
  return bands;
}

function toneAtY(y: number, bands: SurfaceBand[]): SurfaceTone {
  let found: SurfaceTone | null = null;
  for (let i = 0; i < bands.length; i++) {
    const b = bands[i];
    if (y >= b.top && y < b.bottom) {
      found = b.tone;
    }
  }
  return found ?? "dark";
}

function createFlake(w: number, h: number, randomY: boolean): Flake {
  const isCrystal = Math.random() < 0.26;
  const r = isCrystal ? 2.2 + Math.random() * 1.8 : 0.7 + Math.random() * 1.6;
  return {
    x: Math.random() * Math.max(1, w),
    y: randomY ? Math.random() * Math.max(1, h) : -4 - Math.random() * 16,
    r,
    vy: (0.34 + Math.random() * 0.74) * 0.85 * (0.7 + r * 0.2),
    driftPhase: Math.random() * Math.PI * 2,
    alpha: 0.32 + Math.random() * 0.62,
    accent: Math.random() < 0.24,
    crystal: isCrystal,
    rotation: Math.random() * Math.PI,
    vRot: (Math.random() - 0.5) * 0.015,
  };
}

function createSeededPile(width: number): Float32Array {
  const cols = Math.max(2, Math.ceil(width / PILE_STEP) + 1);
  const heights = new Float32Array(cols);
  const target = PILE_MAX_HEIGHT * 0.28;
  for (let i = 0; i < cols; i++) {
    const t = i / Math.max(1, cols - 1);
    const edgeFade = Math.min(1, i / 10, (cols - 1 - i) / 10);
    const wave =
      0.58 +
      0.24 * Math.sin(t * Math.PI * 9 + 0.6) +
      0.14 * Math.sin(t * Math.PI * 23 + 1.9) +
      0.08 * Math.cos(t * Math.PI * 41);
    heights[i] = Math.max(0, Math.min(PILE_MAX_HEIGHT, target * wave) * edgeFade);
  }
  return heights;
}

function depositSnow(heights: Float32Array, x: number, amount: number): void {
  const idx = Math.floor(x / PILE_STEP);
  const spread = 6;
  const n = heights.length;
  for (let i = -spread; i <= spread; i++) {
    const k = idx + i;
    if (k < 0 || k >= n) continue;
    const edgeFade = Math.min(1, k / 10, (n - 1 - k) / 10);
    const weight = Math.exp(-(i * i) / 10);
    heights[k] = Math.min(PILE_MAX_HEIGHT * edgeFade, heights[k] + amount * weight);
  }
}

export default function SeasonalSnowfall() {
  const reduced = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const active = !reduced && isSnowSeason();

  useEffect(() => {
    if (!active) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let w = window.innerWidth;
    let h = window.innerHeight;
    let flakes: Flake[] = [];
    let pile = new Float32Array(2);
    let bands: SurfaceBand[] = [];
    let bandsDirty = true;

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      pile = createSeededPile(w);
      const areaScale = Math.max(0.65, Math.min(1.35, w / 1280));
      const count = Math.max(24, Math.round(BASE_FLAKE_COUNT * areaScale));
      flakes = Array.from({ length: count }, () => createFlake(w, h, true));
      bandsDirty = true;
    };

    const markBandsDirty = () => {
      bandsDirty = true;
    };

    resize();
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("scroll", markBandsDirty, { passive: true });
    const observer = new MutationObserver(markBandsDirty);
    observer.observe(document.body, { childList: true, subtree: true });

    const tick = (t: number) => {
      if (document.hidden) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (bandsDirty) {
        bands = collectSurfaceBands();
        bandsDirty = false;
      }

      ctx.clearRect(0, 0, w, h);

      // 1. Update & render flakes with per-Y [data-surface] contrast
      for (const f of flakes) {
        f.y += f.vy;
        f.x += Math.sin(t * 0.0011 + f.driftPhase) * 0.28;
        f.rotation += f.vRot;

        if (f.x < -6) f.x = w + 6;
        if (f.x > w + 6) f.x = -6;

        const col = Math.min(pile.length - 1, Math.max(0, Math.floor(f.x / PILE_STEP)));
        const groundY = h - pile[col];
        if (f.y >= groundY) {
          depositSnow(pile, f.x, f.r * 0.22);
          f.y = -4;
          f.x = Math.random() * w;
          continue;
        }

        const topFade = Math.min(1, Math.max(0, f.y / 64));
        if (topFade <= 0.01) continue;

        const pal = PALETTE[toneAtY(f.y, bands)];
        const alpha = f.alpha * topFade;
        const color = f.accent ? pal.flakeAccent(alpha) : pal.flakePrimary(alpha);

        if (f.crystal) {
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rotation);
          ctx.strokeStyle = color;
          ctx.lineWidth = 1;
          for (let a = 0; a < 3; a++) {
            ctx.beginPath();
            ctx.moveTo(-f.r, 0);
            ctx.lineTo(f.r, 0);
            ctx.stroke();
            ctx.rotate(Math.PI / 3);
          }
          ctx.restore();
        } else {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. Relax snow pile + subtle peak equilibrium so contour stays wavy
      for (let i = 1; i < pile.length - 1; i++) {
        const smoothed = pile[i] * 0.976 + (pile[i - 1] + pile[i + 1]) * 0.012;
        pile[i] = smoothed > PILE_MAX_HEIGHT * 0.88 ? smoothed * 0.9994 : smoothed;
      }

      // 3. Draw bottom-edge snowbank adapting to surface tone at bottom edge
      const bottomPal = PALETTE[toneAtY(h - 14, bands)];
      const grad = ctx.createLinearGradient(0, h - PILE_MAX_HEIGHT - 1, 0, h + 1);
      grad.addColorStop(0, bottomPal.pileTop);
      grad.addColorStop(1, bottomPal.pileBottom);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, h + 1);
      for (let i = 0; i < pile.length; i++) {
        ctx.lineTo(Math.min(w, i * PILE_STEP), h - pile[i]);
      }
      ctx.lineTo(w, h + 1);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = bottomPal.pileRim;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let i = 0; i < pile.length; i++) {
        const x = Math.min(w, i * PILE_STEP);
        const y = h - pile[i];
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", markBandsDirty);
      observer.disconnect();
    };
  }, [active]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[45] block"
    />
  );
}
