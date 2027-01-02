import { APPEARANCE, THEME_IDS, type Appearance, type ThemeId } from '@folio/shared';

export interface ThemePreferences {
  themeId: ThemeId;
  appearance: Appearance;
}

export const THEME_STORAGE_KEY = 'folio.theme.preferences.v1';

export const DEFAULT_THEME_PREFERENCES: ThemePreferences = {
  themeId: 'paper',
  appearance: 'dark',
};

function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (THEME_IDS as readonly string[]).includes(value);
}

function isAppearance(value: unknown): value is Appearance {
  return typeof value === 'string' && (APPEARANCE as readonly string[]).includes(value);
}

/**
 * Reads stored preferences defensively. A stale value from an older release is
 * dropped per field rather than discarding the whole preference set.
 */
export function parseStoredPreferences(raw: string | null | undefined): ThemePreferences | null {
  if (!raw) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (typeof parsed !== 'object' || parsed === null) return null;
  const record = parsed as Record<string, unknown>;

  const themeId = isThemeId(record.themeId) ? record.themeId : DEFAULT_THEME_PREFERENCES.themeId;
  const appearance = isAppearance(record.appearance)
    ? record.appearance
    : DEFAULT_THEME_PREFERENCES.appearance;

  return { themeId, appearance };
}

export function serializePreferences(preferences: ThemePreferences): string {
  return JSON.stringify(preferences);
}

/**
 * A device that already holds a choice keeps it. The account value only seeds a
 * device with nothing saved, otherwise signing in on a second device (or the
 * same one after a reload) would silently undo a deliberate theme change.
 */
export function shouldAdoptRemotePreferences(state: {
  locallyChanged: boolean;
  hasStoredPreferences: boolean;
}): boolean {
  return !state.locallyChanged && !state.hasStoredPreferences;
}

export function mergeRemotePreferences(
  current: ThemePreferences,
  remote: Partial<ThemePreferences>,
): ThemePreferences {
  return {
    themeId: remote.themeId ?? current.themeId,
    // 'system' is what the database gives every new account, so it is not a choice.
    appearance:
      remote.appearance && remote.appearance !== 'system' ? remote.appearance : current.appearance,
  };
}
