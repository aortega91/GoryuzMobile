/**
 * appVersion.ts — "hay una versión nueva" / "actualiza para seguir".
 *
 * zena (in production since 18 Dec 2026):
 *  - GET /api/app/version?platform=android — public, cached 5 min:
 *      { latestVersionCode, latestVersionName, minSupportedVersionCode,
 *        storeUrl, message?: { es?, en?, pt? } }
 *    installed < minSupportedVersionCode → blocking update screen;
 *    installed < latestVersionCode       → optional notice (dismissible, once per version).
 *    0 means "not configured": never notifies, never blocks.
 *  - Every API call carries `X-Goryuz-App-Version: android@1.1.3 (6)`; the
 *    backoffice shows active users per version.
 *  - An API call from a version below the minimum gets
 *      426 { error: "update_required", minSupportedVersionCode }
 *    and is treated exactly like the blocking case.
 *
 * The API client wires the base URL (configureAppVersion) and reports 426s
 * (markUpdateRequired), so this file doesn't import the client back.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import Config from 'react-native-config';

// ─── Installed version (BuildConfig via react-native-config) ─────────────────

const cfg = Config as unknown as Record<string, string | number | undefined>;
const codeNum = Number(cfg.VERSION_CODE);
export const INSTALLED_VERSION_CODE: number | null = Number.isFinite(codeNum) && codeNum > 0 ? codeNum : null;
const INSTALLED_VERSION_NAME = cfg.VERSION_NAME ? String(cfg.VERSION_NAME) : null;

/** Exactly the format the server accepts — omitted when the build doesn't expose its version. */
export const APP_VERSION_HEADER: string | null =
  INSTALLED_VERSION_CODE && INSTALLED_VERSION_NAME
    ? `${Platform.OS}@${INSTALLED_VERSION_NAME} (${INSTALLED_VERSION_CODE})`
    : null;

// ─── State ────────────────────────────────────────────────────────────────────

export interface AppVersionInfo {
  latestVersionCode: number;
  latestVersionName: string;
  minSupportedVersionCode: number;
  storeUrl: string;
  message?: Partial<Record<string, string>>;
}

export type UpdateState =
  | { kind: 'none' }
  | { kind: 'optional'; info: AppVersionInfo }
  | { kind: 'required'; info: AppVersionInfo | null };

const DISMISSED_KEY = 'goryuz.updateDismissedFor';
const CHECK_EVERY_MS = 5 * 60 * 1000;
export const DEFAULT_STORE_URL = 'https://play.google.com/store/apps/details?id=com.goryuz.app';

let baseUrl: string | null = null;
let state: UpdateState = { kind: 'none' };
let lastInfo: AppVersionInfo | null = null;
let lastCheck = 0;
const listeners = new Set<(s: UpdateState) => void>();

function setState(next: UpdateState) {
  // Once blocked, stay blocked: only a newer install clears it.
  if (state.kind === 'required' && next.kind !== 'required') return;
  state = next;
  listeners.forEach(l => l(state));
}

export function configureAppVersion(url: string): void {
  baseUrl = url;
}

export function subscribeUpdateState(listener: (s: UpdateState) => void): () => void {
  listeners.add(listener);
  listener(state);
  return () => {
    listeners.delete(listener);
  };
}

/** The API client calls this on a 426. */
export function markUpdateRequired(minSupportedVersionCode?: number): void {
  const info = lastInfo
    ? { ...lastInfo, minSupportedVersionCode: minSupportedVersionCode ?? lastInfo.minSupportedVersionCode }
    : null;
  setState({ kind: 'required', info });
}

/** Asks the server; throttled to once per 5 minutes unless forced. Never throws. */
export async function checkAppVersion(force = false): Promise<void> {
  if (!baseUrl || !INSTALLED_VERSION_CODE) return;
  const now = Date.now();
  if (!force && now - lastCheck < CHECK_EVERY_MS) return;
  lastCheck = now;
  try {
    const res = await fetch(`${baseUrl}/app/version?platform=${Platform.OS}`);
    if (!res.ok) return;
    const body = (await res.json()) as Partial<AppVersionInfo>;
    const info: AppVersionInfo = {
      latestVersionCode: Number(body.latestVersionCode) || 0,
      latestVersionName: String(body.latestVersionName ?? ''),
      minSupportedVersionCode: Number(body.minSupportedVersionCode) || 0,
      storeUrl: body.storeUrl || DEFAULT_STORE_URL,
      message: body.message,
    };
    lastInfo = info;
    if (info.minSupportedVersionCode > 0 && INSTALLED_VERSION_CODE < info.minSupportedVersionCode) {
      setState({ kind: 'required', info });
      return;
    }
    if (info.latestVersionCode > 0 && INSTALLED_VERSION_CODE < info.latestVersionCode) {
      const dismissed = Number(await AsyncStorage.getItem(DISMISSED_KEY).catch(() => null));
      setState(dismissed === info.latestVersionCode ? { kind: 'none' } : { kind: 'optional', info });
      return;
    }
    setState({ kind: 'none' });
  } catch {
    // Offline or server hiccup: no notice, try again later.
  }
}

/** "Ahora no" on the optional notice: not again for this same version. */
export function dismissOptionalUpdate(): void {
  if (state.kind !== 'optional') return;
  AsyncStorage.setItem(DISMISSED_KEY, String(state.info.latestVersionCode)).catch(() => {});
  setState({ kind: 'none' });
}
