import { describe, expect, it } from 'vitest';

import {
  DEFAULT_THEME_PREFERENCES,
  mergeRemotePreferences,
  parseStoredPreferences,
  serializePreferences,
  shouldAdoptRemotePreferences,
} from './preferences';

describe('theme preferences', () => {
  it('round-trips valid preferences', () => {
    const value = { themeId: 'midnight' as const, appearance: 'dark' as const };
    expect(parseStoredPreferences(serializePreferences(value))).toEqual(value);
  });

  it('returns null for missing or unreadable storage', () => {
    expect(parseStoredPreferences(null)).toBeNull();
    expect(parseStoredPreferences('')).toBeNull();
    expect(parseStoredPreferences('not json')).toBeNull();
    expect(parseStoredPreferences('42')).toBeNull();
  });

  it('falls back per field when a stored value is unknown', () => {
    expect(parseStoredPreferences('{"themeId":"neon","appearance":"sepia"}')).toEqual(
      DEFAULT_THEME_PREFERENCES,
    );
    expect(parseStoredPreferences('{"themeId":"botanical"}')).toEqual({
      themeId: 'botanical',
      appearance: DEFAULT_THEME_PREFERENCES.appearance,
    });
  });
});

describe('remote theme hydration', () => {
  it('seeds a device with nothing saved', () => {
    expect(
      shouldAdoptRemotePreferences({ locallyChanged: false, hasStoredPreferences: false }),
    ).toBe(true);
  });

  it('never overwrites a device choice or a saved preference', () => {
    expect(
      shouldAdoptRemotePreferences({ locallyChanged: true, hasStoredPreferences: false }),
    ).toBe(false);
    expect(
      shouldAdoptRemotePreferences({ locallyChanged: false, hasStoredPreferences: true }),
    ).toBe(false);
    expect(
      shouldAdoptRemotePreferences({ locallyChanged: true, hasStoredPreferences: true }),
    ).toBe(false);
  });

  it('merges only the fields the account sent', () => {
    const current = { themeId: 'midnight' as const, appearance: 'dark' as const };

    expect(mergeRemotePreferences(current, {})).toEqual(current);
    expect(mergeRemotePreferences(current, { themeId: 'editorial' })).toEqual({
      themeId: 'editorial',
      appearance: 'dark',
    });
    expect(mergeRemotePreferences(current, { appearance: 'light' })).toEqual({
      themeId: 'midnight',
      appearance: 'light',
    });
  });
});
