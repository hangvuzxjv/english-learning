import * as SecureStore from 'expo-secure-store';
import { createContext, createElement, PropsWithChildren, useContext, useEffect, useMemo, useState } from 'react';
import { Platform, useColorScheme } from 'react-native';
import { AppColors } from '../types/theme';

export type ThemeMode = 'light' | 'dark' | 'system';

const preferenceKey = 'english-learning-theme';

const lightColors: AppColors = {
  green: '#58CC02',
  greenDark: '#46A302',
  greenPale: '#E8F8D9',
  blue: '#1CB0F6',
  bluePale: '#E5F6FF',
  purple: '#8B6CFF',
  yellow: '#FFC800',
  orange: '#FF9600',
  red: '#FF4B4B',
  redPale: '#FFF0EF',
  ink: '#263238',
  muted: '#87949A',
  line: '#E7EDF0',
  background: '#F6FAFB',
  white: '#FFFFFF',
  locked: '#B9C4C9',
  panel: '#FFFFFF',
  input: '#FFFFFF',
  soft: '#F0F4F5',
  overlay: 'rgba(27,38,43,0.42)',
};

const darkColors: AppColors = {
  ...lightColors,
  greenDark: '#83D944',
  greenPale: '#24391A',
  bluePale: '#182F3C',
  redPale: '#3A2528',
  ink: '#F1F5F7',
  muted: '#A8B4BA',
  line: '#344249',
  background: '#10191E',
  white: '#172329',
  locked: '#66767E',
  panel: '#19262D',
  input: '#1A2A32',
  soft: '#233239',
  overlay: 'rgba(0,0,0,0.68)',
};

export const spacing = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 20,
  xl: 28,
} as const;

export const typography = {
  content: 16,
  secondary: 14,
  cardTitle: 20,
  pageTitle: 32,
  tabLabel: 13,
  button: 18,
  tabIcon: 28,
} as const;

export const radii = {
  card: 20,
  control: 16,
  pill: 999,
} as const;

type ThemeContextValue = {
  mode: ThemeMode;
  colors: AppColors;
  setMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readPreference(): string | null {
  if (Platform.OS === 'web') {
    return typeof window === 'undefined' ? null : window.localStorage.getItem(preferenceKey);
  }
  return null;
}

async function loadPreference(): Promise<string | null> {
  if (Platform.OS === 'web') return readPreference();
  return SecureStore.getItemAsync(preferenceKey);
}

async function savePreference(mode: ThemeMode): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.localStorage.setItem(preferenceKey, mode);
    return;
  }
  await SecureStore.setItemAsync(preferenceKey, mode);
}

export function ThemeProvider({ children }: PropsWithChildren) {
  const systemScheme = useColorScheme();
  const [mode, setMode] = useState<ThemeMode>('system');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    loadPreference()
      .then((saved) => {
        if (active && (saved === 'light' || saved === 'dark' || saved === 'system')) setMode(saved);
      })
      .catch((error: unknown) => console.warn('Unable to load theme preference:', error))
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    savePreference(mode).catch((error: unknown) => console.warn('Unable to save theme preference:', error));
  }, [loaded, mode]);

  const value = useMemo<ThemeContextValue>(() => ({
    mode,
    colors: mode === 'dark' || (mode === 'system' && systemScheme === 'dark') ? darkColors : lightColors,
    setMode,
  }), [mode, systemScheme]);

  return createElement(ThemeContext.Provider, { value }, children);
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
}

export function useThemedStyles<T>(createStyles: (colors: AppColors) => T) {
  return function useStyles() {
    const { colors } = useTheme();
    return useMemo(() => createStyles(colors), [colors]);
  };
}

export { lightColors as colors };
