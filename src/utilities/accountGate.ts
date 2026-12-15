/**
 * accountGate.ts — nothing asks the API for data before the zena account exists.
 *
 * Firebase signs the user in first and fires onAuthStateChanged right away;
 * the zena account (D1) is created a moment later by POST /api/firebase/session
 * (Login.tsx → syncOrSignOut). A request in between fails: the first report in
 * the backoffice "Errores" module was GET /api/onboarding one second before the
 * account was created ("User profile not found."). Login opens the gate before
 * signing in and closes it when the sync finishes (or fails); `apiRequest` and
 * the session listener wait on it.
 */

let pending: Promise<void> | null = null;
let release: (() => void) | null = null;

/** Login: call before signInWithCredential. Returns the function that ends the wait. */
export function beginAccountSync(): () => void {
  release?.();
  pending = new Promise<void>(resolve => {
    release = () => {
      resolve();
      if (release) release = null;
      pending = null;
    };
  });
  const done = release as unknown as () => void;
  return () => done();
}

/** Resolves once no account sync is in progress (at once when none is). */
export function waitForAccount(): Promise<void> {
  return pending ?? Promise.resolve();
}
