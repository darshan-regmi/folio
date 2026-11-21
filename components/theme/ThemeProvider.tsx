import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Appearance, ThemeId } from '@folio/shared';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Platform } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import { resolveMode, resolveTheme, type ResolvedTheme, type ThemeMode } from '@/constants/theme';
import {
  DEFAULT_THEME_PREFERENCES,
  THEME_STORAGE_KEY,
  mergeRemotePreferences,
  parseStoredPreferences,
  serializePreferences,
  shouldAdoptRemotePreferences,
  type ThemePreferences,
} from '@/lib/theme/preferences';

interface ThemeContextValue {
  /** Fully resolved palette, typography, and spacing for the active theme. */
  theme: ResolvedTheme;
  themeId: ThemeId;
  appearance: Appearance;
  mode: ThemeMode;
  /** False until stored preferences have been read, so splash can stay up. */
  ready: boolean;
  setThemeId: (themeId: ThemeId) => void;
  setAppearance: (appearance: Appearance) => void;
  /**
   * Applies preferences loaded from the signed-in profile. Local changes always
   * win afterwards; this is only used to hydrate a device from the account.
   */
  applyRemotePreferences: (preferences: Partial<ThemePreferences>) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function persist(preferences: ThemePreferences) {
  // Persistence is best effort: a storage failure must never block the UI, and
  // the in-memory theme still applies for this session.
  void AsyncStorage.setItem(THEME_STORAGE_KEY, serializePreferences(preferences)).catch(() => {});
}

export function FolioThemeProvider({ children }: { children: ReactNode }) {
  const systemMode = useColorScheme();
  const [preferences, setPreferences] = useState<ThemePreferences>(DEFAULT_THEME_PREFERENCES);
  const [ready, setReady] = useState(false);

  // Tracks whether the reader has changed the theme on this device. Once they
  // have, a late-arriving profile payload must not overwrite their choice.
  const locallyChanged = useRef(false);
  // True when this device already has a saved preference. It also wins over the
  // account value: the reader picked it here, and re-applying the server copy on
  // every mount would silently undo the choice after a reload.
  const hasStoredPreferences = useRef(false);

  useEffect(() => {
    let cancelled = false;

    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((raw) => {
        if (cancelled) return;
        const stored = parseStoredPreferences(raw);
        if (stored) {
          hasStoredPreferences.current = true;
          setPreferences(stored);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const update = useCallback((patch: Partial<ThemePreferences>) => {
    locallyChanged.current = true;
    setPreferences((current) => {
      const next = { ...current, ...patch };
      persist(next);
      return next;
    });
  }, []);

  const setThemeId = useCallback((themeId: ThemeId) => update({ themeId }), [update]);
  const setAppearance = useCallback(
    (appearance: Appearance) => update({ appearance }),
    [update],
  );

  const applyRemotePreferences = useCallback((remote: Partial<ThemePreferences>) => {
    if (
      !shouldAdoptRemotePreferences({
        locallyChanged: locallyChanged.current,
        hasStoredPreferences: hasStoredPreferences.current,
      })
    ) {
      return;
    }
    setPreferences((current) => {
      const next = mergeRemotePreferences(current, remote);
      if (next.themeId === current.themeId && next.appearance === current.appearance) {
        return current;
      }
      persist(next);
      return next;
    });
  }, []);

  const mode = resolveMode(preferences.appearance, systemMode);
  const theme = useMemo(
    () => resolveTheme(preferences.themeId, mode),
    [preferences.themeId, mode],
  );

  // Keeps browser chrome (form controls, scrollbars, overscroll) in step with
  // the app theme instead of flashing white on a dark theme.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const root = document.documentElement;
    root.style.colorScheme = mode;
    root.style.backgroundColor = theme.colors.canvas;
    document.body.style.backgroundColor = theme.colors.canvas;
  }, [mode, theme.colors.canvas]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      themeId: preferences.themeId,
      appearance: preferences.appearance,
      mode,
      ready,
      setThemeId,
      setAppearance,
      applyRemotePreferences,
    }),
    [
      theme,
      preferences.themeId,
      preferences.appearance,
      mode,
      ready,
      setThemeId,
      setAppearance,
      applyRemotePreferences,
    ],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) {
    throw new Error('useTheme must be used inside FolioThemeProvider.');
  }
  return value;
}

/** Convenience hook for the resolved theme alone. */
export function useResolvedTheme(): ResolvedTheme {
  return useTheme().theme;
}

export type { ThemeContextValue };
