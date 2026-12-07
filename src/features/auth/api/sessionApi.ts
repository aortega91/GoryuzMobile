/**
 * sessionApi.ts — Auth feature API
 *
 * The app signs in with Firebase only, but zena keeps its own user record (D1)
 * and creates it on the web's first login: POST /api/firebase/session verifies
 * the Firebase ID token and runs /api/auth/sync-user, which creates the user
 * (with the free plan's gems) or links it to an existing one by email.
 *
 * Without this call, someone whose first sign-in is in the app has no zena
 * account and every endpoint answers 404 (GET /profile included). The response
 * also sets the web session cookie, which the app doesn't use.
 */
import { apiPost } from '@api/client';

export function syncUserSession(idToken: string): Promise<{ success: boolean }> {
  return apiPost<{ success: boolean }>('/firebase/session', { idToken });
}
