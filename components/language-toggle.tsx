import { StyleSheet, Text, TouchableOpacity } from 'react-native';

import { useAppTheme } from '@/hooks/use-app-theme';
import { useLanguage } from '@/hooks/use-language';

export function LanguageToggle() {
  const { colors } = useAppTheme();
  const { language, toggleLanguage } = useLanguage();

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={toggleLanguage}
      style={[
        styles.button,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          shadowColor: colors.shadow,
        },
      ]}
    >
      <Text style={[styles.label, { color: colors.tint }]}>{language === 'ar' ? 'EN' : 'ع'}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    top: 138,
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
  label: {
    fontSize: 15,
    fontWeight: '900',
  },
});
