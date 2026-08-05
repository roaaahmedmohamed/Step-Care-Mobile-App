import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../../firebase';
import { useRouter } from 'expo-router';
import Toast from 'react-native-toast-message';

import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';
import { Ionicons } from "@expo/vector-icons";
import { useThemedStyles } from '@/hooks/use-themed-styles';
import { useLanguage } from '@/hooks/use-language';

const db = getFirestore();


export default function Login() {
  const styles = useThemedStyles(baseStyles);
  const { t } = useLanguage();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({
    email: '',
    password: '',
  });

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  // ===== Validation =====
  const validate = (): boolean => {
    let valid = true;
    const newErrors = { email: '', password: '' };

    if (!emailRegex.test(email)) {
      newErrors.email = 'Enter a valid email';
      valid = false;
    }

    if (!password) {
      newErrors.password = 'Password is required';
      valid = false;
    }

    setErrors(newErrors);
    return valid;
  };

  // ===== Handle Login =====
  const handleLogin = async () => {
    if (!validate()) return;

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const userCredential = await signInWithEmailAndPassword(auth, normalizedEmail, password);

      // ===== Get user role from Firestore =====
      const userRef = doc(db, 'users', userCredential.user.uid);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        const userData = userSnap.data();
        const role = userData.role;

        if (role === 'doctor' && userData.doctorId) {
          await setDoc(
            doc(db, 'doctor_ids', userData.doctorId),
            {
              linkedUserUid: userCredential.user.uid,
              email: userData.email || normalizedEmail,
              name: userData.name || userCredential.user.displayName || 'Doctor',
              linkedAt: new Date(),
            },
            { merge: true }
          );
        }

        Toast.show({
          type: 'success',
          text1: 'Login Successful',
          text2: `Welcome back, ${role}!`,
          position: 'top',
          visibilityTime: 2000,
        });

        // Clear form
        setEmail('');
        setPassword('');
        setErrors({ email: '', password: '' });

        // Redirect based on role
        setTimeout(() => {
          if (role === 'doctor') {
            router.replace('/doctor-home');  // صفحة الدكتور
          } else {
            router.replace('/patient-home'); // صفحة المريض
          }
        }, 1500);

      } else {
        Toast.show({
          type: 'error',
          text1: 'Login Failed',
          text2: 'Account exists, but profile data is missing in Firestore.',
          position: 'top',
          visibilityTime: 3000,
        });
      }

    } catch (error: any) {
      let message = 'Email or password incorrect';
      if (error.code === 'auth/user-not-found') message = 'No user found with this email';
      else if (error.code === 'auth/wrong-password') message = 'Incorrect password';
      else if (error.code === 'auth/invalid-credential') message = 'Email or password incorrect';
      else if (error.code === 'permission-denied' || String(error.message ?? '').includes('insufficient permissions')) {
        message = 'Firestore rules blocked reading your profile after login.';
      }
      else if (error.message) message = error.message;

      Toast.show({
        type: 'error',
        text1: 'Login Failed',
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
        <View style={styles.previewCard}>
          <View style={styles.previewShine} />
          <Text style={styles.brand}>StepCare</Text>
          <View style={styles.previewCopy}>
            <Text style={styles.previewTitle}>{t("Walk smarter")}</Text>
            <Text style={styles.previewSubtitle}>{t("monitor progress better")}</Text>
          </View>
          <View style={styles.orbit}>
            <View style={styles.orbitInner}>
              <Ionicons name="pulse-outline" size={24} color="#EAF2FF" />
            </View>
          </View>
        </View>

        <View style={styles.formCard}>
          <View style={styles.formHeader}>
            <View>
              <Text style={styles.formEyebrow}>{t("Welcome back")}</Text>
              <Text style={styles.title}>{t("Log in")}</Text>
            </View>
            <View style={styles.lockBadge}>
              <Ionicons name="shield-checkmark-outline" size={20} color="#DCEBFF" />
            </View>
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.label}>{t("Email Address")}</Text>
            <TextInput
              style={styles.input}
              placeholder="name@example.com"
              value={email}
              onChangeText={setEmail}
              placeholderTextColor="#667085"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            {errors.email ? <Text style={styles.error}>{errors.email}</Text> : null}
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.label}>{t("Password")}</Text>
            <View style={styles.passwordWrap}>
              <TextInput
                style={[styles.input, styles.passwordInput]}
                placeholder="Enter password"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                placeholderTextColor="#667085"
              />

              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeButton}
              >
                <Ionicons
                  name={showPassword ? "eye-outline" : "eye-off-outline"}
                  size={20}
                  color="#A7B2C8"
                />
              </TouchableOpacity>
            </View>
            {errors.password ? (<Text style={styles.error}>{errors.password}</Text>) : null}
          </View>

          <TouchableOpacity
            style={[styles.button, !(email && password) && styles.buttonDisabled]}
            onPress={handleLogin}
            disabled={!(email && password)}
          >
            <Text style={styles.buttonText}>{t("Login")}</Text>
            <View style={styles.buttonIcon}>
              <Ionicons name="arrow-forward" size={18} color="#F8FBFF" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => router.push('/auth/forget-password')}>
            <Text style={styles.forgotText}>{t("Forgot Password?")}</Text>
          </TouchableOpacity>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>{t("Don't have an account?")}</Text>
            <TouchableOpacity onPress={() => router.push('/register')}>
              <Text style={styles.registerText}> {t("Register")}</Text>
            </TouchableOpacity>
          </View>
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
    left: -60,
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: '#1E3A8A',
    opacity: 0.45,
  },
  backgroundGlowBottom: {
    position: 'absolute',
    right: -80,
    bottom: 80,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: '#2563EB',
    opacity: 0.22,
  },
  previewCard: {
    minHeight: 235,
    backgroundColor: '#070B18',
    borderWidth: 1,
    borderColor: '#202943',
    borderRadius: 24,
    padding: 24,
    justifyContent: 'space-between',
    marginBottom: -28,
    marginHorizontal: 12,
    transform: [{ rotate: '-4deg' }],
    shadowColor: '#60A5FA',
    shadowOpacity: 0.28,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 18 },
    elevation: 12,
  },
  previewShine: {
    position: 'absolute',
    top: -30,
    left: 24,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#DCEBFF',
    opacity: 0.08,
  },
  brand: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
  },
  previewCopy: {
    alignItems: 'center',
  },
  previewTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
  },
  previewSubtitle: {
    color: '#AAB7D4',
    marginTop: 4,
    fontSize: 13,
  },
  orbit: {
    alignSelf: 'center',
    width: 92,
    height: 52,
    borderTopLeftRadius: 46,
    borderTopRightRadius: 46,
    backgroundColor: '#123B88',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  orbitInner: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  formCard: {
    backgroundColor: '#080D1C',
    borderWidth: 1,
    borderColor: '#1D2742',
    borderRadius: 24,
    padding: 20,
    paddingTop: 28,
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 16 },
    elevation: 14,
  },
  formHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  formEyebrow: {
    color: '#7EA6F7',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  title: {
    color: '#F8FAFC',
    fontSize: 30,
    fontWeight: '900',
    marginTop: 4,
  },
  lockBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#111A31',
    borderWidth: 1,
    borderColor: '#25385F',
    alignItems: 'center',
    justifyContent: 'center',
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
  passwordWrap: {
    position: 'relative',
  },
  passwordInput: {
    paddingRight: 46,
  },
  eyeButton: {
    position: 'absolute',
    right: 12,
    top: 14,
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
    marginTop: 10,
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
  forgotText: {
    textAlign: 'center',
    color: '#93C5FD',
    fontSize: 13,
    fontWeight: '700',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 18,
  },
  footerText: {
    color: '#8D98AF',
    fontSize: 14,
  },
  registerText: {
    color: '#DCEBFF',
    fontSize: 14,
    fontWeight: '900',
  },
});
