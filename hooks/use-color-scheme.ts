import { useAppTheme } from '@/hooks/use-app-theme';

export function useColorScheme() {
  return useAppTheme().themeName;
}
