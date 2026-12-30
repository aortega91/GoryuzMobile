/**
 * deepLink.ts — Notification → screen resolution
 *
 * A notification reaches the app by two routes that must land on the same
 * screen: the system notification (FCM `data.url`, tapped from background or a
 * killed app) and the row in the in-app bell (the `url` column of the history
 * table). Both carry the web deep link the worker built in
 * zena/workers/notifications/src/push/messages.ts, so both resolve through
 * here — mirroring `applyDeepLink` in zena's App.tsx.
 *
 * The links are web-shaped (`/?view=messages&friendId=…`) because the same
 * push is delivered to the browser. The `view` is what maps to a module; the
 * remaining params say what to open inside it.
 */

import { ORIGIN } from '@api/client';
import { ActiveModule } from '@features/home/types';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface PendingDeepLink {
  module: ActiveModule;
  /** Community only — open Messages on this conversation. */
  friendId?: string;
  friendName?: string;
  /** Closet only — open the review of this bulk upload. */
  ingestJobId?: string;
}

/** What the notification carried, from an FCM `data` block or a history row. */
export interface DeepLinkSource {
  /** Web deep link, e.g. `/?view=messages&friendId=…`. */
  url?: string;
  /** Push category, the fallback when a push arrives with no usable url. */
  kind?: string;
  /** Sender name for a chat push — the push title is the sender. */
  title?: string;
  /** Sender id, sent in the FCM data block alongside the url. */
  senderId?: string;
}

// ─── View → module ────────────────────────────────────────────────────────────

/**
 * Only views that map to a module a user can otherwise reach. `lookbook` and
 * `discover` are deliberately absent: they are hidden from the drawer, and a
 * push should not be the one way back into them. `home` is zena's Inicio
 * (HomeView) — where `onboarding_reward` lands.
 *
 * `closet` covers zena's `closet_ready`, whose `ingest` param opens the review
 * of that bulk upload.
 */
const VIEW_TO_MODULE: Partial<Record<string, ActiveModule>> = {
  home: 'home',
  profile: 'profile',
  messages: 'community',
  community: 'community',
  // friend_request / friend_accepted: the friends list lives in Community.
  friends: 'community',
  closet: 'closet',
  schedule: 'schedule',
  styles: 'styles',
  second_life: 'second_life',
  support: 'support',
  subscription: 'subscription',
};

/** Kind → view, for a push whose url is missing or not one we understand. */
const KIND_TO_VIEW: Partial<Record<string, string>> = {
  chat_message: 'messages',
  closet_ready: 'closet',
  closet_failed: 'closet',
  friend_request: 'friends',
  friend_accepted: 'friends',
  onboarding_reward: 'home',
  gems_renewed: 'subscription',
  // Old bell rows from before `gems_renewed` replaced it.
  gems: 'profile',
};

// ─── Resolution ───────────────────────────────────────────────────────────────

/**
 * The two sources spell the same link differently: FCM's `data.url` is made
 * absolute by the worker (`https://…/?view=…`), while the history row keeps
 * the relative form. Reading from the `?` onwards handles both.
 */
function paramsOf(url: string): URLSearchParams {
  const query = url.slice(url.indexOf('?') + 1);
  return new URLSearchParams(url.includes('?') ? query : '');
}

/**
 * Works out which screen a notification should open, or null when it maps
 * nowhere — a plain notice with no destination, which should just be marked
 * read where it sits.
 */
export function resolveDeepLink(source: DeepLinkSource): PendingDeepLink | null {
  const params = source.url ? paramsOf(source.url) : new URLSearchParams();
  const view = params.get('view') ?? (source.kind ? KIND_TO_VIEW[source.kind] : undefined);
  const module = view ? VIEW_TO_MODULE[view] : undefined;
  if (!module) return null;

  if (view === 'messages') {
    return {
      module,
      // The url is authoritative; `senderId` is what an older push carries.
      friendId: params.get('friendId') ?? source.senderId,
      friendName: source.title,
    };
  }

  const ingestJobId = params.get('ingest');
  if (view === 'closet' && ingestJobId) {
    return { module, ingestJobId };
  }

  return { module };
}

/**
 * A link that isn't an app screen but a web page — zena's `app_error` push to
 * admins points at `/backoffice?module=appErrors&error=…` (the backoffice is
 * web-only). Returned absolute, to open in the system browser; null for app
 * views (`/?view=…`) and notices with no link. A kind the app doesn't know
 * falls here too: if it carries a web link, that link opens.
 */
export function externalUrlOf(source: DeepLinkSource): string | null {
  const url = source.url?.trim();
  if (!url) return null;
  const path = url.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
  if (path === '' || path === '/') return null;
  return url.startsWith('http') ? url : `${ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
}
