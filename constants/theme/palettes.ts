import type { ThemeId } from '@folio/shared';

export interface Palette {
  /** Page background. */
  canvas: string;
  /** Cards and raised content that sits on the canvas. */
  surface: string;
  /** Secondary surfaces: chips, wells, metadata panels. */
  surfaceRaised: string;
  /** Primary text. */
  ink: string;
  /** Secondary text: authors, metadata, helper copy. */
  inkMuted: string;
  /** Tertiary text: placeholders only. Never below 16px. */
  inkSubtle: string;
  /** Hairlines and dividers. */
  line: string;
  /** Brand accent. Used sparingly: links, active states, primary actions. */
  accent: string;
  /** Text/icon colour on top of accent. */
  accentInk: string;
  /** Tinted accent background for selected chips and badges. */
  accentSoft: string;
  danger: string;
  /** Backing colour behind book covers while they load. */
  coverSurface: string;
  overlay: string;
  /** Inactive tab bar items. */
  tabInactive: string;
}

export type ThemeMode = 'light' | 'dark';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  description: string;
  displayFamily: 'serif' | 'sans';
  radiusScale: 'soft' | 'crisp' | 'round';
  light: Palette;
  dark: Palette;
}

const paperLight: Palette = {
  canvas: '#FAF7F1',
  surface: '#FFFFFF',
  surfaceRaised: '#F2ECE1',
  ink: '#1C1915',
  inkMuted: '#5C5449',
  inkSubtle: '#8A8175',
  line: '#E4DACB',
  accent: '#7A2E2A',
  accentInk: '#FFFFFF',
  accentSoft: '#F1E1DC',
  danger: '#9B2723',
  coverSurface: '#EFE7D9',
  overlay: 'rgba(28, 25, 21, 0.45)',
  tabInactive: '#7C7264',
};

const paperDark: Palette = {
  canvas: '#14110E',
  surface: '#1D1915',
  surfaceRaised: '#27211B',
  ink: '#F4EDE1',
  inkMuted: '#B5A897',
  inkSubtle: '#8A7E6F',
  line: '#342C24',
  accent: '#E4A79B',
  accentInk: '#2A1512',
  accentSoft: '#3B2823',
  danger: '#F0A09A',
  coverSurface: '#241F1A',
  overlay: 'rgba(0, 0, 0, 0.62)',
  tabInactive: '#9C9080',
};

const midnightLight: Palette = {
  canvas: '#F4F6FA',
  surface: '#FFFFFF',
  surfaceRaised: '#E9EDF5',
  ink: '#111722',
  inkMuted: '#4C5668',
  inkSubtle: '#7C8698',
  line: '#D9DFEA',
  accent: '#6E5220',
  accentInk: '#FFFFFF',
  accentSoft: '#F0E7D2',
  danger: '#9A252D',
  coverSurface: '#E7EBF3',
  overlay: 'rgba(17, 23, 34, 0.45)',
  tabInactive: '#6B7688',
};

const midnightDark: Palette = {
  canvas: '#0B0F14',
  surface: '#141A22',
  surfaceRaised: '#1C2430',
  ink: '#EAF0F8',
  inkMuted: '#A3B0C3',
  inkSubtle: '#78859A',
  line: '#28313E',
  accent: '#D8B76F',
  accentInk: '#1A1408',
  accentSoft: '#2F2716',
  danger: '#F0908F',
  coverSurface: '#182029',
  overlay: 'rgba(0, 0, 0, 0.65)',
  tabInactive: '#8D9AAD',
};

const editorialLight: Palette = {
  canvas: '#FFFFFF',
  surface: '#FAFAFB',
  surfaceRaised: '#F1F2F5',
  ink: '#111318',
  inkMuted: '#525866',
  inkSubtle: '#7E8492',
  line: '#E2E4E9',
  accent: '#1F4FD8',
  accentInk: '#FFFFFF',
  accentSoft: '#E7EDFC',
  danger: '#B3261E',
  coverSurface: '#ECEEF2',
  overlay: 'rgba(17, 19, 24, 0.45)',
  tabInactive: '#6A7180',
};

const editorialDark: Palette = {
  canvas: '#0D0F12',
  surface: '#15181D',
  surfaceRaised: '#1E2228',
  ink: '#F3F4F7',
  inkMuted: '#A9AFBA',
  inkSubtle: '#7C828E',
  line: '#2A2F37',
  accent: '#89A8FF',
  accentInk: '#08101F',
  accentSoft: '#1C2540',
  danger: '#FF9E96',
  coverSurface: '#1A1E24',
  overlay: 'rgba(0, 0, 0, 0.66)',
  tabInactive: '#8C929E',
};

const botanicalLight: Palette = {
  canvas: '#F4F6F0',
  surface: '#FFFFFF',
  surfaceRaised: '#E9EEE1',
  ink: '#1A231B',
  inkMuted: '#4E5C4C',
  inkSubtle: '#7A8778',
  line: '#DBE2D3',
  accent: '#2F5A3D',
  accentInk: '#FFFFFF',
  accentSoft: '#E1EBDC',
  danger: '#96302A',
  coverSurface: '#E6ECDD',
  overlay: 'rgba(26, 35, 27, 0.45)',
  tabInactive: '#6C7A69',
};

const botanicalDark: Palette = {
  canvas: '#101610',
  surface: '#182018',
  surfaceRaised: '#202A1F',
  ink: '#ECF2E9',
  inkMuted: '#A6B3A2',
  inkSubtle: '#7B8878',
  line: '#2B372B',
  accent: '#A3CBA0',
  accentInk: '#102010',
  accentSoft: '#243222',
  danger: '#F09A92',
  coverSurface: '#1B241B',
  overlay: 'rgba(0, 0, 0, 0.64)',
  tabInactive: '#8C998A',
};

export const THEMES: Record<ThemeId, ThemeDefinition> = {
  paper: {
    id: 'paper',
    name: 'Paper',
    description: 'Warm cream, oxblood accents, a serif that reads like a printed book.',
    displayFamily: 'serif',
    radiusScale: 'soft',
    light: paperLight,
    dark: paperDark,
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight',
    description: 'Deep blue-black with brass details for late reading.',
    displayFamily: 'serif',
    radiusScale: 'soft',
    light: midnightLight,
    dark: midnightDark,
  },
  editorial: {
    id: 'editorial',
    name: 'Editorial',
    description: 'Crisp white and charcoal, sans-serif headings, cobalt accents.',
    displayFamily: 'sans',
    radiusScale: 'crisp',
    light: editorialLight,
    dark: editorialDark,
  },
  botanical: {
    id: 'botanical',
    name: 'Botanical',
    description: 'Sage-tinted paper and forest green, calm and organic.',
    displayFamily: 'serif',
    radiusScale: 'round',
    light: botanicalLight,
    dark: botanicalDark,
  },
};

export const THEME_ORDER: ThemeId[] = ['paper', 'midnight', 'editorial', 'botanical'];
