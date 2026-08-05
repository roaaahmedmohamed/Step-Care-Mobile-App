import { useMemo } from 'react';
import { ImageStyle, TextStyle, ViewStyle } from 'react-native';

import { Colors, legacyColorMap } from '@/constants/theme';
import { useAppTheme } from '@/hooks/use-app-theme';

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

function themedColor(value: unknown, colors: typeof Colors.light, propertyName?: string) {
  if (typeof value !== 'string') return value;
  const upperValue = value.toUpperCase();

  if (propertyName === 'backgroundColor' && upperValue === '#FFFFFF') {
    return colors.surface;
  }

  if (propertyName === 'color' && upperValue === '#FFFFFF') {
    return '#FFFFFF';
  }

  if (propertyName === 'color' && ['#FEE2E2', '#FECACA'].includes(upperValue)) {
    return colors.danger;
  }

  if (propertyName === 'backgroundColor' && ['#0E0A16', '#2B1117', '#171021'].includes(upperValue)) {
    return colors.dangerSoft;
  }

  const token = legacyColorMap[value] ?? legacyColorMap[upperValue];
  return token ? colors[token as keyof typeof colors] : value;
}

function themeValue(value: unknown, colors: typeof Colors.light, propertyName?: string): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => themeValue(item, colors, propertyName));
  }

  if (value && typeof value === 'object') {
    return themeStyle(value as Record<string, unknown>, colors);
  }

  return themedColor(value, colors, propertyName);
}

function themeStyle(style: Record<string, unknown>, colors: typeof Colors.light) {
  return Object.fromEntries(Object.entries(style).map(([key, value]) => [key, themeValue(value, colors, key)]));
}

export function useThemedStyles<T extends NamedStyles<T>>(styles: T): T {
  const { colors, themeName } = useAppTheme();

  return useMemo(() => themeStyle(styles, colors) as T, [colors, styles, themeName]);
}

export function useThemeValue<T>(light: T, dark: T): T {
  const { themeName } = useAppTheme();
  return themeName === 'dark' ? dark : light;
}
