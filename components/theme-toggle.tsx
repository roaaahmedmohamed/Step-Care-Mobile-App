import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, TouchableOpacity } from 'react-native';

import { useAppTheme } from '@/hooks/use-app-theme';

export function ThemeToggle() {
  const { colors, themeName, toggleTheme } = useAppTheme();
  const isDark = themeName === 'dark';

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={toggleTheme}
      style={[
        styles.button,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          shadowColor: colors.shadow,
        },
      ]}
    >
      <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={20} color={colors.tint} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    top: 86,
    right: 16,
    zIndex: 50,
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.16,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
});
