import React, { createContext, useContext, useMemo, useState } from 'react';
import { useColorScheme as useSystemColorScheme } from 'react-native';

import { AppThemeName, Colors } from '@/constants/theme';

type ThemeMode = AppThemeName | 'system';

type AppThemeContextValue = {
  mode: ThemeMode;
  themeName: AppThemeName;
  colors: typeof Colors.light;
  setMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
};

const AppThemeContext = createContext<AppThemeContextValue | null>(null);

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useSystemColorScheme();
  const [mode, setMode] = useState<ThemeMode>('system');
  const themeName: AppThemeName = mode === 'system' ? systemScheme ?? 'light' : mode;

  const value = useMemo<AppThemeContextValue>(
    () => ({
      mode,
      themeName,
      colors: Colors[themeName],
      setMode,
      toggleTheme: () => setMode((current) => (current === 'light' ? 'dark' : 'light')),
    }),
    [mode, themeName]
  );

  return <AppThemeContext.Provider value={value}>{children}</AppThemeContext.Provider>;
}

export function useAppTheme() {
  const context = useContext(AppThemeContext);
  if (!context) {
    const fallback = Colors.light;
    return {
      mode: 'light' as const,
      themeName: 'light' as const,
      colors: fallback,
      setMode: () => null,
      toggleTheme: () => null,
    };
  }

  return context;
}
