import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemedStyles } from '@/hooks/use-themed-styles';
import { useLanguage } from '@/hooks/use-language';
import { useRouter } from 'expo-router';
import { sendPasswordResetEmail } from 'firebase/auth';
import Toast from 'react-native-toast-message';

import { auth } from '../../firebase';

export default function ForgetPassword() {
  const styles = useThemedStyles(baseStyles);
  const { t } = useLanguage();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const handleResetPassword = async () => {
    const normalizedEmail = email.trim().toLowerCase();

    if (!emailRegex.test(normalizedEmail)) {
      setError(t('Enter a valid email'));
      return;
    }

    try {
      await sendPasswordResetEmail(auth, normalizedEmail);

      Toast.show({
        type: 'success',
        text1: t('Email Sent'),
        text2: t('Check your email to reset your password'),
        position: 'top',
        visibilityTime: 3000,
      });

      setEmail('');
      setError('');

      setTimeout(() => {
        router.back();
      }, 1500);
    } catch (error: any) {
      let message = t('Something went wrong');

      if (error.code === 'auth/user-not-found') {
        message = t('No account found with this email');
      }

      Toast.show({
        type: 'error',
        text1: t('Reset Failed'),
        text2: message,
        position: 'top',
        visibilityTime: 3000,
      });
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.backgroundGlowTop} />
        <View style={styles.backgroundGlowBottom} />

        <View style={styles.resetCard}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.replace('/')}>
            <Ionicons name="chevron-back" size={20} color="#DCEBFF" />
          </TouchableOpacity>

          <View style={styles.iconHalo}>
            <Ionicons name="mail-open-outline" size={30} color="#F8FBFF" />
          </View>

          <Text style={styles.brand}>StepCare</Text>
          <Text style={styles.title}>{t('Forgot Password?')}</Text>
          <Text style={styles.subtitle}>
            {t('Enter your email and we will send you a secure reset link.')}
          </Text>

          <View style={styles.fieldBlock}>
            <Text style={styles.label}>{t('Email Address')}</Text>
            <TextInput
              style={styles.input}
              placeholder="name@example.com"
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                if (error) setError('');
              }}
              placeholderTextColor="#667085"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </View>

          <TouchableOpacity
            style={[styles.button, !email && styles.buttonDisabled]}
            onPress={handleResetPassword}
            disabled={!email}
          >
            <Text style={styles.buttonText}>{t('Send Reset Email')}</Text>
            <View style={styles.buttonIcon}>
              <Ionicons name="arrow-forward" size={18} color="#F8FBFF" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => router.replace('/')}>
            <Text style={styles.loginText}>{t('Back to Login')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111827',
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 42,
    overflow: 'hidden',
  },
  backgroundGlowTop: {
    position: 'absolute',
    top: 40,
    left: -80,
    width: 230,
    height: 230,
    borderRadius: 115,
    backgroundColor: '#1E3A8A',
    opacity: 0.42,
  },
  backgroundGlowBottom: {
    position: 'absolute',
    right: -90,
    bottom: 90,
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: '#2563EB',
    opacity: 0.2,
  },
  resetCard: {
    backgroundColor: '#080D1C',
    borderWidth: 1,
    borderColor: '#1D2742',
    borderRadius: 24,
    padding: 22,
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 16 },
    elevation: 14,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#111A31',
    borderWidth: 1,
    borderColor: '#25385F',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  iconHalo: {
    alignSelf: 'center',
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
    shadowColor: '#3B82F6',
    shadowOpacity: 0.5,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  brand: {
    color: '#7EA6F7',
    fontSize: 12,
    fontWeight: '900',
    textAlign: 'center',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 30,
    textAlign: 'center',
    fontWeight: '900',
  },
  subtitle: {
    color: '#9CA8C1',
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 10,
    marginBottom: 26,
  },
  fieldBlock: {
    marginBottom: 14,
  },
  label: {
    color: '#9CA8C1',
    fontSize: 12,
    marginBottom: 7,
  },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: '#252E46',
    paddingHorizontal: 15,
    borderRadius: 10,
    color: '#F8FAFC',
    backgroundColor: '#111728',
    fontSize: 14,
  },
  error: {
    color: '#FCA5A5',
    marginTop: 6,
    fontSize: 12,
  },
  button: {
    minHeight: 54,
    backgroundColor: '#3B82F6',
    borderRadius: 16,
    marginTop: 8,
    marginBottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#3B82F6',
    shadowOpacity: 0.5,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonText: {
    color: '#FFFFFF',
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '900',
  },
  buttonIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#60A5FA',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  loginText: {
    textAlign: 'center',
    color: '#DCEBFF',
    fontSize: 14,
    fontWeight: '900',
  },
});
