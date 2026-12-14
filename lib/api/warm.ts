/** Shared wake-up for a sleeping Render (or similar) API. */

const READY_TTL_MS = 60_000;
const DEFAULT_TIMEOUT_MS = 90_000;

let readyAt = 0;
let inflight: Promise<boolean> | null = null;
const listeners = new Set<(busy: boolean) => void>();

function apiOrigin(): string {
  const raw = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '');
  if (!raw) return '';
  return raw.replace(/\/api$/, '');
}

export function getHealthUrl(): string {
  const origin = apiOrigin();
  return origin ? `${origin}/api/health` : '';
}

export function isApiRecentlyReady(): boolean {
  return Date.now() - readyAt < READY_TTL_MS;
}

/** Clear the ready cache so the next ensureApiReady re-pings (e.g. after a failed fetch). */
export function markApiUnreachable(): void {
  readyAt = 0;
}

export function subscribeApiWarming(listener: (busy: boolean) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function setWarming(busy: boolean) {
  listeners.forEach((fn) => {
    try {
      fn(busy);
    } catch {
      /* ignore */
    }
  });
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function pingHealth(url: string, timeoutMs: number): Promise<boolean> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: 'GET', cache: 'no-store', signal: ctrl.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Poll /api/health until the backend answers (or timeout).
 * Concurrent callers share one wake attempt.
 */
export async function ensureApiReady(timeoutMs = DEFAULT_TIMEOUT_MS): Promise<boolean> {
  if (typeof window === 'undefined') return true;
  if (isApiRecentlyReady()) return true;

  const url = getHealthUrl();
  if (!url) return true;

  if (inflight) return inflight;

  inflight = (async () => {
    setWarming(true);
    const deadline = Date.now() + timeoutMs;
    let delay = 1200;
    try {
      while (Date.now() < deadline) {
        if (await pingHealth(url, 8_000)) {
          readyAt = Date.now();
          return true;
        }
        await sleep(delay);
        delay = Math.min(Math.round(delay * 1.35), 4_000);
      }
      return false;
    } finally {
      setWarming(false);
      inflight = null;
    }
  })();

  return inflight;
}

/** Fire-and-forget warm used on login / dashboard mount. */
export function kickApiWarm(): void {
  void ensureApiReady();
}
