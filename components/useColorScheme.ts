import { useColorScheme as useColorSchemeCore } from 'react-native';

export type ColorSchemeName = 'light' | 'dark';

/**
 * Normalises React Native's colour scheme to the two modes the theme engine
 * supports. Anything unknown (including "unspecified") resolves to light.
 */
export function useColorScheme(): ColorSchemeName {
  const scheme = useColorSchemeCore();
  return scheme === 'dark' ? 'dark' : 'light';
}
