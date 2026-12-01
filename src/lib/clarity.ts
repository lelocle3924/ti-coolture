declare global {
  interface Window {
    clarity?: (...args: unknown[]) => void;
  }
}

const EXCLUDED_ROUTE_PREFIXES = [
  "/portal",
  "/admin",
  "/auth",
  "/auth-gateway",
  "/shop-dashboard",
  "/lab",
];

const BOT_UA_REGEX =
  /bot|crawler|spider|facebookexternalhit|facebot|zalo|telegrambot|whatsapp|slackbot|twitterbot|applebot|bingpreview|slurp|duckduckbot|yandex|baiduspider|semrush|ahrefs|mj12bot|headlesschrome|playwright|puppeteer|lighthouse|vercel-screenshot/i;

let clarityInjected = false;
let currentSurfaceExcluded = false;

export function isExcludedAnalyticsPath(pathname: string): boolean {
  const normalized = (pathname || "/").toLowerCase();
  return EXCLUDED_ROUTE_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

export function isLikelyBotClient(): boolean {
  if (typeof navigator === "undefined") return false;
  if (navigator.webdriver) return true;
  return BOT_UA_REGEX.test(navigator.userAgent || "");
}

function isLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host.endsWith(".local")
  );
}

/**
 * Conditionally bootstraps Microsoft Clarity on public production routes only.
 * Never loads on /portal, /admin, /auth, /lab, bots, or local dev.
 */
export function initClarityIfAllowed(pathname: string): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const excluded = isExcludedAnalyticsPath(pathname);
  currentSurfaceExcluded = excluded;

  if (excluded) {
    if (clarityInjected) {
      clarityTag("surface", "excluded");
    }
    return;
  }

  const projectId = (import.meta.env.VITE_CLARITY_PROJECT_ID || "").trim();
  if (!import.meta.env.PROD || !projectId) return;
  if (isLocalHostname(window.location.hostname)) return;
  if (isLikelyBotClient()) return;

  if (clarityInjected) {
    clarityTag("surface", "public");
    return;
  }

  try {
    clarityInjected = true;
    const w = window as unknown as Record<string, unknown>;
    if (typeof w.clarity !== "function") {
      const queueFn = function (...args: unknown[]) {
        const q = (queueFn as unknown as { q?: unknown[][] }).q || [];
        q.push(args);
        (queueFn as unknown as { q?: unknown[][] }).q = q;
      };
      w.clarity = queueFn;
    }

    const scriptId = "ti-clarity-loader";
    if (!document.getElementById(scriptId)) {
      const script = document.createElement("script");
      script.id = scriptId;
      script.async = true;
      script.src = `https://www.clarity.ms/tag/${encodeURIComponent(projectId)}`;
      const firstScript = document.getElementsByTagName("script")[0];
      if (firstScript && firstScript.parentNode) {
        firstScript.parentNode.insertBefore(script, firstScript);
      } else {
        document.head.appendChild(script);
      }
    }

    clarityTag("surface", "public");
  } catch {
    // Never let UX telemetry script failures impact rendering
  }
}

export function clarityEvent(eventName: string): void {
  if (typeof window === "undefined" || currentSurfaceExcluded) return;
  try {
    if (typeof window.clarity === "function") {
      window.clarity("event", eventName);
    }
  } catch {
    // Fail silently if blocked by client content blocker
  }
}

export function clarityTag(key: string, value: string | string[]): void {
  if (typeof window === "undefined") return;
  try {
    if (typeof window.clarity === "function") {
      window.clarity("set", key, value);
    }
  } catch {
    // Fail silently if blocked by client content blocker
  }
}
