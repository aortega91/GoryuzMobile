/**
 * Inicio's "Tus atajos" — the same keys, defaults and cap as zena
 * `src/constants/homeShortcuts.ts`, so the shortcuts a user picks follow her
 * between the web and the app (they live in `users.home_shortcuts`).
 */
export const HOME_SHORTCUT_KEYS = [
  'avatar',
  'colorimetry',
  'newTrip',
  'sellItem',
  'myLooks',
  'closet',
  'createOutfit',
  'beauty',
  'stylistChat',
  'friends',
  'messages',
  'stylePrompt',
] as const;

export type HomeShortcutKey = (typeof HOME_SHORTCUT_KEYS)[number];

/** What someone who hasn't picked any yet sees (column in null). */
export const DEFAULT_HOME_SHORTCUTS: HomeShortcutKey[] = ['avatar', 'colorimetry', 'newTrip', 'sellItem', 'myLooks'];

/** So the grid doesn't turn into a second menu. */
export const MAX_HOME_SHORTCUTS = 8;

const isKey = (k: unknown): k is HomeShortcutKey => (HOME_SHORTCUT_KEYS as readonly unknown[]).includes(k);

/** zena `normalizeHomeShortcuts`: unknown or repeated keys are dropped. */
export function normalizeHomeShortcuts(value: unknown): HomeShortcutKey[] {
  if (!Array.isArray(value)) return DEFAULT_HOME_SHORTCUTS;
  return [...new Set(value.filter(isKey))].slice(0, MAX_HOME_SHORTCUTS);
}
