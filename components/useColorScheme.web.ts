import { useSyncExternalStore } from 'react';

import type { ColorSchemeName } from './useColorScheme';

const QUERY = '(prefers-color-scheme: dark)';

function canQuery(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function';
}

/**
 * Subscribes to the OS colour scheme. Web has no React Native appearance
 * module, so the media query is the only reliable source.
 */
function subscribe(onChange: () => void): () => void {
  if (!canQuery()) return () => {};
  const media = window.matchMedia(QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

function getSnapshot(): ColorSchemeName {
  return canQuery() && window.matchMedia(QUERY).matches ? 'dark' : 'light';
}

/**
 * Server and hydration render light, matching React Native Web's non-media
 * default, then React re-reads the snapshot after mount. Reading the media
 * query during hydration would produce a mismatch with the prerendered HTML.
 */
function getServerSnapshot(): ColorSchemeName {
  return 'light';
}

export function useColorScheme(): ColorSchemeName {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
