/**
 * errorReport.ts — reports app errors to the backoffice "Errores" module
 * (zena `POST /api/errors`, in production since 14 Dec 2026).
 *
 * Fire-and-forget: events are batched (≤ 20 per request), never retried and
 * never shown to the user. Caps per session: 3 reports of the same error and 40
 * in total. The server groups by source, kind, route and message, so `message`
 * must be stable — the server's error or the exception's, never a timestamped text.
 *
 * What to report (zena note "App Android: chat con pase…"):
 *   handled    a screen catches an error and shows "Inténtalo de nuevo"
 *   network    an API call with no response (timeout, no connection)
 *   websocket  the chat can't open after 3 attempts, or a send fails
 *   crash      an uncaught exception (stored and sent on the next launch)
 * Never 401, 402 (gems) or 403 (plan): they have their own notice. A bare 5xx
 * is logged by the server already; report it as `handled` only to add what the
 * user saw.
 *
 * The API client wires the base URL and auth headers with
 * `configureErrorReport`, so this file doesn't import the client back.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import Config from 'react-native-config';

export type ErrorKind = 'handled' | 'network' | 'websocket' | 'crash' | 'http';

export interface ErrorEvent {
  kind: ErrorKind;
  message: string;
  userMessage?: string;
  route?: string;
  method?: string;
  status?: number;
  /** Tarifario action (generateFaceAvatar…) or friendChat, styleLook. */
  feature?: string;
  stack?: string;
  context?: Record<string, unknown>;
}

interface Wiring {
  baseUrl: string;
  getHeaders: () => Promise<Record<string, string>>;
}

let wiring: Wiring | null = null;

export function configureErrorReport(next: Wiring): void {
  wiring = next;
}

// ─── App and device ───────────────────────────────────────────────────────────

const constants = (Platform.constants ?? {}) as {
  Brand?: string;
  Manufacturer?: string;
  Model?: string;
  Release?: string;
};

/** "android@1.1.2 (5)". react-native-config exposes the app's BuildConfig fields. */
export const APP_VERSION = (() => {
  const cfg = Config as unknown as Record<string, string | undefined>;
  const name = cfg.VERSION_NAME ?? '?';
  const code = cfg.VERSION_CODE;
  return `${Platform.OS}@${name}${code ? ` (${code})` : ''}`;
})();

const DEVICE = (() => {
  const maker = constants.Manufacturer || constants.Brand || '';
  const model = constants.Model || '';
  const os = Platform.OS === 'android' ? `Android ${constants.Release ?? Platform.Version}` : `iOS ${Platform.Version}`;
  return [`${maker} ${model}`.trim(), os].filter(Boolean).join(' · ');
})();

// ─── Caps, queue and sending ─────────────────────────────────────────────────

const MAX_SAME = 3;
const MAX_TOTAL = 40;
const BATCH = 20;
const FLUSH_MS = 2000;
const CRASH_KEY = 'goryuz.pendingCrash';

const perFingerprint = new Map<string, number>();
let total = 0;
let queue: Record<string, unknown>[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

const fingerprint = (e: ErrorEvent) => `${e.kind}|${e.route ?? ''}|${e.message}`;

function toPayload(e: ErrorEvent): Record<string, unknown> {
  return { source: 'app', appVersion: APP_VERSION, device: DEVICE, ...e };
}

async function post(events: Record<string, unknown>[]): Promise<boolean> {
  if (!wiring || events.length === 0) return false;
  try {
    const auth = await wiring.getHeaders();
    const res = await fetch(`${wiring.baseUrl}/errors`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goryuz-Client': 'app',
        'X-Goryuz-Device': DEVICE,
        ...auth,
      },
      body: JSON.stringify({ events }),
    });
    return res.ok;
  } catch {
    return false; // never retried, never surfaced
  }
}

function flush(): void {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  while (queue.length) {
    const batch = queue.slice(0, BATCH);
    queue = queue.slice(BATCH);
    post(batch);
  }
}

/** Queues one event (respecting the caps); sent within ~2 s. */
export function reportError(event: ErrorEvent): void {
  try {
    if (!event.message) return;
    const fp = fingerprint(event);
    const seen = perFingerprint.get(fp) ?? 0;
    if (seen >= MAX_SAME || total >= MAX_TOTAL) return;
    perFingerprint.set(fp, seen + 1);
    total += 1;
    queue.push(toPayload(event));
    if (queue.length >= BATCH) flush();
    else if (!timer) timer = setTimeout(flush, FLUSH_MS);
  } catch {
    // The reporter must never break the app.
  }
}

// ─── Helpers for screens ─────────────────────────────────────────────────────

interface ApiErrorLike {
  status?: number;
  endpoint?: string;
  message?: string;
  body?: { error?: unknown; message?: unknown } | unknown;
  name?: string;
}

/** The server's own reason when there is one, else the exception's message. */
export function serverMessageOf(err: unknown): string {
  const e = (err ?? {}) as ApiErrorLike;
  const body = (e.body ?? {}) as { error?: unknown; message?: unknown };
  if (typeof body.error === 'string' && body.error) return body.error;
  if (typeof body.message === 'string' && body.message) return body.message;
  if (err instanceof Error && err.message) return err.message;
  return String(err ?? 'Unknown error');
}

const NOT_FAILURES = new Set([401, 402, 403]);

/**
 * For a catch that ends in "Inténtalo de nuevo": reports it as `handled` with
 * what the user saw, and returns that same text so the call reads
 * `setError(reportHandled(err, t('…'), 'feature'))`. Skips 401/402/403 and
 * cancellations, which aren't failures.
 */
export function reportHandled(
  err: unknown,
  userMessage: string,
  feature?: string,
  context?: Record<string, unknown>,
): string {
  const e = (err ?? {}) as ApiErrorLike;
  const status = typeof e.status === 'number' ? e.status : undefined;
  const cancelled = e.name === 'AbortError' || e.name === 'CanceledError';
  // status 0 (no response) was already reported as `network` by the API client.
  if (!cancelled && status !== 0 && !(status !== undefined && NOT_FAILURES.has(status))) {
    reportError({
      kind: 'handled',
      message: serverMessageOf(err),
      userMessage,
      route: e.endpoint ? `/api${e.endpoint}` : undefined,
      status: status || undefined,
      feature,
      context,
    });
  }
  return userMessage;
}

// ─── Crashes ─────────────────────────────────────────────────────────────────

/**
 * Installs the global handler: a fatal JS error is stored and sent on the next
 * launch (the app may die before a request finishes); it is also tried now.
 * Then hands over to React Native's own handler. Call once at startup.
 */
export function installCrashReporter(): void {
  const g = globalThis as unknown as {
    ErrorUtils?: {
      getGlobalHandler: () => (error: Error, isFatal?: boolean) => void;
      setGlobalHandler: (h: (error: Error, isFatal?: boolean) => void) => void;
    };
  };
  const utils = g.ErrorUtils;
  if (!utils) return;
  const previous = utils.getGlobalHandler();
  utils.setGlobalHandler((error, isFatal) => {
    try {
      const event: ErrorEvent = {
        kind: 'crash',
        message: error?.message || String(error),
        stack: error?.stack?.slice(0, 8000),
        context: { fatal: !!isFatal },
      };
      if (isFatal) AsyncStorage.setItem(CRASH_KEY, JSON.stringify(toPayload(event))).catch(() => {});
      else reportError(event);
    } catch {
      // ignore
    }
    previous(error, isFatal);
  });
}

/** Sends a crash stored by the previous run. Call after sign-in is known. */
export async function sendPendingCrash(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(CRASH_KEY);
    if (!raw) return;
    const sent = await post([{ ...JSON.parse(raw), context: { ...JSON.parse(raw).context, previousLaunch: true } }]);
    if (sent) await AsyncStorage.removeItem(CRASH_KEY);
  } catch {
    // ignore
  }
}
