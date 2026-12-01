import { TrackingPayload, OutboundPlatform } from "../types";
import { clarityEvent, clarityTag, isExcludedAnalyticsPath, isLikelyBotClient } from "./clarity";

const PULSE_ENDPOINT = "/api/pulse?op=sync";
const VISITED_EVER_KEY = "ti_visitor_ever";
const LEGACY_VISITED_KEY = "ti_visited_before";
const SESSION_STATE_KEY = "ti_session_state";
const QUEUE_KEY = "ti_pulse_queue_v1";

const SESSION_TIMEOUT_MS = 30 * 60 * 1000;
const MAX_QUEUE_ITEMS = 100;
const QUEUE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ACTIVE_BATCH_SIZE = 25;
const BACKOFF_MS = [2000, 5000, 15000, 30000];

const memoryLocalFallback = new Map<string, string>();
const memorySessionFallback = new Map<string, string>();

interface SessionState {
  id: string;
  isNewVisitor: boolean;
  lastActivityAt: number;
  dateVn: string;
}

interface QueuedEvent {
  payload: TrackingPayload;
  enqueuedAt: number;
}

const vnDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function getVietnamDateString(date: Date = new Date()): string {
  return vnDateFormatter.format(date);
}

function generateUuidV4(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function safeLocalGet(key: string): string | null {
  try {
    return localStorage.getItem(key) ?? memoryLocalFallback.get(key) ?? null;
  } catch {
    return memoryLocalFallback.get(key) ?? null;
  }
}

function safeLocalSet(key: string, value: string): void {
  memoryLocalFallback.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private mode / restricted WebView storage quota fallback
  }
}

function safeSessionGet(key: string): string | null {
  try {
    return sessionStorage.getItem(key) ?? memorySessionFallback.get(key) ?? null;
  } catch {
    return memorySessionFallback.get(key) ?? null;
  }
}

function safeSessionSet(key: string, value: string): void {
  memorySessionFallback.set(key, value);
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // Private mode fallback
  }
}

export function getDeviceType(): "mobile" | "desktop" | "tablet" {
  if (typeof window === "undefined") return "desktop";
  const width = window.innerWidth;
  if (width < 768) return "mobile";
  if (width <= 1024) return "tablet";
  return "desktop";
}

export function getReferrerSource(): "organic" | "social" | "direct" | "referral" | "other" {
  if (typeof window === "undefined" || !document.referrer) return "direct";

  try {
    const refUrl = new URL(document.referrer);
    const host = refUrl.hostname.toLowerCase();
    const curHost = window.location.hostname.toLowerCase();

    if (host === curHost) return "direct";

    if (
      host.includes("google") ||
      host.includes("bing") ||
      host.includes("yahoo") ||
      host.includes("duckduckgo") ||
      host.includes("coccoc")
    ) {
      return "organic";
    }

    if (
      host.includes("facebook") ||
      host.includes("instagram") ||
      host.includes("tiktok") ||
      host.includes("threads") ||
      host.includes("twitter") ||
      host.includes("x.com") ||
      host.includes("t.co") ||
      host.includes("zalo") ||
      host.includes("youtube")
    ) {
      return "social";
    }

    return "referral";
  } catch {
    return "other";
  }
}

function readQueue(): QueuedEvent[] {
  const raw = safeLocalGet(QUEUE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cutoff = Date.now() - QUEUE_TTL_MS;
    return parsed.filter(
      (item): item is QueuedEvent =>
        Boolean(item && typeof item === "object" && item.payload?.eventId && item.enqueuedAt >= cutoff)
    );
  } catch {
    return [];
  }
}

function writeQueue(items: QueuedEvent[]): void {
  const bounded = items.slice(-MAX_QUEUE_ITEMS);
  safeLocalSet(QUEUE_KEY, JSON.stringify(bounded));
}

function appendToQueue(payload: TrackingPayload): void {
  const current = readQueue();
  current.push({ payload, enqueuedAt: Date.now() });
  writeQueue(current);
}

function removeIdsFromQueue(confirmedIds: Set<string>): void {
  if (confirmedIds.size === 0) return;
  const remaining = readQueue().filter((item) => {
    const id = item.payload.eventId;
    return !id || !confirmedIds.has(id);
  });
  writeQueue(remaining);
}

function ensureSession(): SessionState {
  const now = Date.now();
  const todayVn = getVietnamDateString();
  const raw = safeSessionGet(SESSION_STATE_KEY);

  let parsed: SessionState | null = null;
  if (raw) {
    try {
      const candidate = JSON.parse(raw) as SessionState;
      if (
        candidate &&
        candidate.id &&
        candidate.dateVn === todayVn &&
        now - candidate.lastActivityAt <= SESSION_TIMEOUT_MS
      ) {
        parsed = { ...candidate, lastActivityAt: now };
        safeSessionSet(SESSION_STATE_KEY, JSON.stringify(parsed));
        return parsed;
      }
    } catch {
      // Recreate invalid session state
    }
  }

  // New session boundary: read lifetime marker once before mutating it
  const seenBefore = Boolean(safeLocalGet(VISITED_EVER_KEY) || safeLocalGet(LEGACY_VISITED_KEY));
  const isNewVisitor = !seenBefore;
  safeLocalSet(VISITED_EVER_KEY, "1");

  const nextSession: SessionState = {
    id: generateUuidV4(),
    isNewVisitor,
    lastActivityAt: now,
    dateVn: todayVn,
  };
  safeSessionSet(SESSION_STATE_KEY, JSON.stringify(nextSession));

  // Queue explicit session_start directly without recursing into ensureSession()
  appendToQueue({
    eventId: generateUuidV4(),
    sessionId: nextSession.id,
    occurredAt: new Date(now).toISOString(),
    metricDateVn: todayVn,
    type: "session_start",
    isNewVisitor,
    deviceType: getDeviceType(),
    referrerSource: getReferrerSource(),
  });

  return nextSession;
}

let flushTimer: ReturnType<typeof setTimeout> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let flushInFlight = false;
let retryAttempt = 0;

function scheduleRetry(): void {
  if (typeof window === "undefined" || retryTimer !== null) return;
  const delayMs = BACKOFF_MS[Math.min(retryAttempt, BACKOFF_MS.length - 1)];
  retryAttempt += 1;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void flushQueue(false);
  }, delayMs);
}

function scheduleDebouncedFlush(immediate = false): void {
  if (typeof window === "undefined") return;
  if (flushTimer !== null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (immediate) {
    void flushQueue(false);
    return;
  }
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushQueue(false);
  }, 350);
}

export async function flushQueue(useBeacon = false): Promise<void> {
  if (typeof window === "undefined") return;

  const queue = readQueue();
  if (queue.length === 0) return;

  const batchItems = queue.slice(0, ACTIVE_BATCH_SIZE).map((q) => q.payload);

  // Teardown path (pagehide / hidden tab): send plain-text sendBeacon (iOS Safari safe)
  // Keep events in local queue until confirmed on next active flush; server deduplicates via eventId.
  if (useBeacon && typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    try {
      navigator.sendBeacon(PULSE_ENDPOINT, JSON.stringify(batchItems));
    } catch {
      // Remain safely buffered in queue for next load
    }
    return;
  }

  if (flushInFlight) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    scheduleRetry();
    return;
  }

  flushInFlight = true;
  try {
    const res = await fetch(PULSE_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(batchItems),
      keepalive: true,
    });

    if (!res.ok) {
      scheduleRetry();
      return;
    }

    const json = (await res.json().catch(() => null)) as {
      ok?: boolean;
      acceptedIds?: string[];
      deduplicatedIds?: string[];
    } | null;

    if (!json || json.ok === false) {
      scheduleRetry();
      return;
    }

    const confirmed = new Set<string>([
      ...(Array.isArray(json.acceptedIds) ? json.acceptedIds : []),
      ...(Array.isArray(json.deduplicatedIds) ? json.deduplicatedIds : []),
    ]);

    // If legacy endpoint didn't echo IDs but returned ok:true, confirm the batch
    if (confirmed.size === 0) {
      batchItems.forEach((b) => {
        if (b.eventId) confirmed.add(b.eventId);
      });
    }

    removeIdsFromQueue(confirmed);
    retryAttempt = 0;

    if (readQueue().length > 0) {
      scheduleDebouncedFlush(false);
    }
  } catch {
    scheduleRetry();
  } finally {
    flushInFlight = false;
  }
}

let lastTrackedPath = "";

// Register resilient lifecycle listeners once in browser
if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    retryAttempt = 0;
    void flushQueue(false);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      void flushQueue(true);
    } else {
      void flushQueue(false);
    }
  });

  window.addEventListener("pagehide", () => {
    void flushQueue(true);
  });

  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      lastTrackedPath = "";
    }
    void flushQueue(false);
  });

  setTimeout(() => {
    void flushQueue(false);
  }, 150);
}

function shouldSkipTracking(): boolean {
  if (typeof window === "undefined") return true;
  if (isLikelyBotClient()) return true;
  if (isExcludedAnalyticsPath(window.location.pathname)) return true;
  return false;
}

/**
 * Enqueues a resilient first-party tracking event and triggers reliable delivery.
 */
export function sendTrackingEvent(
  event: Partial<TrackingPayload> & { type: TrackingPayload["type"] },
  options: { immediate?: boolean } = {}
): void {
  if (shouldSkipTracking()) return;

  try {
    const session = ensureSession();
    const payload: TrackingPayload = {
      eventId: event.eventId || generateUuidV4(),
      sessionId: session.id,
      occurredAt: new Date().toISOString(),
      metricDateVn: getVietnamDateString(),
      deviceType: getDeviceType(),
      referrerSource: getReferrerSource(),
      isNewVisitor: session.isNewVisitor,
      ...event,
    };

    appendToQueue(payload);
    scheduleDebouncedFlush(Boolean(options.immediate));
  } catch {
    // Never degrade UI interaction
  }
}

// ============ CONVENIENCE HELPERS ============

const recentEntityViews = new Map<string, number>();

function isDuplicateRecentView(key: string, windowMs = 2000): boolean {
  const now = Date.now();
  const prev = recentEntityViews.get(key) || 0;
  if (now - prev < windowMs) return true;
  recentEntityViews.set(key, now);
  return false;
}

export function trackPageView(targetUrl?: string): void {
  if (shouldSkipTracking()) return;
  const currentPath = targetUrl || (typeof window !== "undefined" ? window.location.pathname : "");
  if (currentPath && currentPath === lastTrackedPath) return;
  lastTrackedPath = currentPath;

  clarityTag("device_type", getDeviceType());
  sendTrackingEvent({
    type: "page_view",
    targetUrl: currentPath,
  });
}

export function trackProductView(productId: string, shopId?: string): void {
  if (!productId || shouldSkipTracking()) return;
  if (isDuplicateRecentView(`prod:${productId}`)) return;

  sendTrackingEvent({
    type: "product_view",
    productId,
    shopId,
  });
}

export function trackShopView(shopId: string): void {
  if (!shopId || shouldSkipTracking()) return;
  if (isDuplicateRecentView(`shop:${shopId}`)) return;

  sendTrackingEvent({
    type: "shop_view",
    shopId,
  });
}

export function trackWishlistToggle(productId: string, delta: 1 | -1): void {
  if (!productId || shouldSkipTracking()) return;
  clarityEvent(delta > 0 ? "wishlist_add" : "wishlist_remove");
  sendTrackingEvent({
    type: "wishlist_toggle",
    productId,
    favoriteDelta: delta,
  });
}

export function trackShopSaveToggle(shopId: string, delta: 1 | -1): void {
  if (!shopId || shouldSkipTracking()) return;
  clarityEvent(delta > 0 ? "shop_save" : "shop_unsave");
  sendTrackingEvent({
    type: "shop_save_toggle",
    shopId,
    favoriteDelta: delta,
  });
}

export function trackOutboundClick(
  shopId: string,
  platform: OutboundPlatform,
  targetUrl?: string,
  productId?: string
): void {
  if (!shopId || shouldSkipTracking()) return;
  clarityEvent(`outbound_${platform}`);
  sendTrackingEvent(
    {
      type: "outbound_click",
      shopId,
      platform,
      targetUrl,
      productId,
    },
    { immediate: true }
  );
}

export function trackSearchQuery(searchQuery: string): void {
  if (shouldSkipTracking()) return;
  const cleaned = searchQuery.trim();
  if (!cleaned || cleaned.length < 2) return;
  sendTrackingEvent({
    type: "search_query",
    searchQuery: cleaned,
  });
}
