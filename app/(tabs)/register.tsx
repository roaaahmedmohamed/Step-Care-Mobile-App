

import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View, Text, TextInput, TouchableOpacity, StyleSheet } from "react-native";
import { createUserWithEmailAndPassword, deleteUser, fetchSignInMethodsForEmail } from "firebase/auth";
import { auth } from "../../firebase";
import { useRouter } from "expo-router";
import Toast from "react-native-toast-message";
import { Ionicons } from "@expo/vector-icons";
import { useThemedStyles } from '@/hooks/use-themed-styles';
import { useLanguage } from "@/hooks/use-language";

import { getFirestore, doc, getDoc, setDoc } from "firebase/firestore";
const db = getFirestore();

export default function Register() {
  const styles = useThemedStyles(baseStyles);
  const { t } = useLanguage();
  const router = useRouter();

  // ===== States =====
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState("patient");
  const [doctorId, setDoctorId] = useState("");
  const [patientId, setPatientId] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);


  const [errors, setErrors] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    doctorId: '',
    patientId: '',
  });

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

  // ===== Validation =====
  const validate = () => {
    let valid = true;
    const newErrors = {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
      doctorId: '',
      patientId: '',
    };

    if (!name.trim()) {
      newErrors.name = 'Name is required';
      valid = false;
    }

    if (!emailRegex.test(email)) {
      newErrors.email = 'Enter a valid email';
      valid = false;
    }

    if (!passwordRegex.test(password)) {
      newErrors.password =
        'Password must be at least 8 characters, include 1 uppercase, 1 lowercase, and 1 number';
      valid = false;
    }

    if (password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
      valid = false;
    }

    if (role === 'doctor' && !doctorId.trim()) {
      newErrors.doctorId = 'Doctor ID is required';
      valid = false;
    }

    if (role === 'patient' && !patientId.trim()) {
      newErrors.patientId = 'Patient ID is required';
      valid = false;
    }

    setErrors(newErrors);
    return valid;
  };

  // ===== Handle Register =====
  const handleRegister = async () => {
  setSubmitted(true);
    if (!validate()) return;

    let createdUser = null;
    let registrationCompleted = false;

    try {
      const trimmedName = name.trim();
      const trimmedEmail = email.trim().toLowerCase();
      const trimmedDoctorId = doctorId.trim();
      const trimmedPatientId = patientId.trim();

      const methods = await fetchSignInMethodsForEmail(auth, trimmedEmail);
      if (methods.length > 0) {
        Toast.show({ type: "error", text1: "Email already exists" });
        return;
      }

      const userCred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      createdUser = userCred.user;

      if (role === "doctor") {
        const idRef = doc(db, "doctor_ids", trimmedDoctorId);
        const idSnap = await getDoc(idRef);

        if (!idSnap.exists()) {
          await deleteUser(userCred.user);
          Toast.show({ type: "error", text1: "Invalid Doctor ID" });
          return;
        }

        const savedEmail = idSnap.data()?.email;
        if (savedEmail && savedEmail !== trimmedEmail) {
          await deleteUser(userCred.user);
          Toast.show({ type: "error", text1: "Doctor ID already used" });
          return;
        }

        await setDoc(idRef, {
          name: trimmedName,
          email: trimmedEmail,
          linkedUserUid: createdUser.uid,
          linkedAt: new Date(),
        }, { merge: true });

        await setDoc(doc(db, "users", createdUser.uid), {
          name: trimmedName,
          email: trimmedEmail,
          role,
          doctorId: trimmedDoctorId,
          createdAt: new Date(),
        });

        Toast.show({ type: "success", text1: "Doctor Registered", text2: "Please log in to continue." });

      } else {
        const patientRef = doc(db, "patients", trimmedPatientId);
        const patientSnap = await getDoc(patientRef);

        if (!patientSnap.exists()) {
          await deleteUser(userCred.user);
          Toast.show({ type: "error", text1: "Invalid Patient ID" });
          return;
        }

        const patientData = patientSnap.data();

        if (patientData?.linkedUserUid) {
          await deleteUser(userCred.user);
          Toast.show({ type: "error", text1: "Patient ID already used" });
          return;
        }

        await setDoc(doc(db, "users", createdUser.uid), {
          name: trimmedName,
          email: trimmedEmail,
          role: "patient",
          patientId: trimmedPatientId,
          createdAt: new Date(),
        });

        await setDoc(patientRef, {
          linkedUserUid: createdUser.uid,
          linkedUserEmail: trimmedEmail,
          accountCreatedAt: new Date(),
        }, { merge: true });

        Toast.show({ type: "success", text1: "Patient Registered", text2: "Please log in to continue." });
      }

      registrationCompleted = true;

      // Clear form
      setName('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      setDoctorId('');
      setPatientId('');
      setErrors({ name: '', email: '', password: '', confirmPassword: '', doctorId: '', patientId: '' });

      router.replace("/");

    } catch (err:any) {
      if (createdUser && !registrationCompleted) {
        try {
          await deleteUser(createdUser);
        } catch {}
      }

      Toast.show({
        type: "error",
        text1: "Error",
        text2: err.message || "Registration failed"
      });
    }
  };

  // ===== live Validation =====
  const handleNameChange = (text: string) => {
  setName(text);

  if (submitted) {
    setErrors(prev => ({
      ...prev,
      name: text.trim() ? '' : 'Name is required'
    }));
  }
};

const handleEmailChange = (text: string) => {
  setEmail(text);

  if (submitted) {
    setErrors(prev => ({
      ...prev,
      email: emailRegex.test(text) ? '' : 'Enter a valid email'
    }));
  }
};

const handlePasswordChange = (text: string) => {
  setPassword(text);

  if (submitted) {
    setErrors(prev => ({
      ...prev,
      password: passwordRegex.test(text)
        ? ''
        : 'Password must be at least 8 chars, include uppercase, lowercase, number'
    }));

    // confirm password check
    if (confirmPassword && text !== confirmPassword) {
      setErrors(prev => ({
        ...prev,
        confirmPassword: 'Passwords do not match'
      }));
    } else {
      setErrors(prev => ({
        ...prev,
        confirmPassword: ''
      }));
    }
  }
};

const handleConfirmPasswordChange = (text: string) => {
  setConfirmPassword(text);

  if (submitted) {
    setErrors(prev => ({
      ...prev,
      confirmPassword: text === password ? '' : 'Passwords do not match'
    }));
  }
};

const handleDoctorIdChange = (text: string) => {
  setDoctorId(text);

  if (submitted) {
    setErrors(prev => ({
      ...prev,
      doctorId: text.trim() ? '' : 'Doctor ID is required'
    }));
  }
};

const handlePatientIdChange = (text: string) => {
  setPatientId(text);

  if (submitted) {
    setErrors(prev => ({
      ...prev,
      patientId: text.trim() ? '' : 'Patient ID is required'
    }));
  }
};

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.backgroundGlowTop} />
        <View style={styles.backgroundGlowBottom} />

        <View style={styles.heroCard}>
          <View style={styles.heroIcon}>
            <Ionicons name="footsteps-outline" size={26} color="#F8FBFF" />
          </View>
          <Text style={styles.brand}>StepCare</Text>
          <Text style={styles.heroTitle}>{t("Create your account")}</Text>
          <Text style={styles.heroSubtitle}>{t("Connect with your gait monitoring dashboard.")}</Text>
        </View>

        <View style={styles.formCard}>
          <View style={styles.formHeader}>
            <View>
              <Text style={styles.formEyebrow}>{t("Get started")}</Text>
              <Text style={styles.title}>{t("Register")}</Text>
            </View>
            <View style={styles.lockBadge}>
              <Ionicons name="person-add-outline" size={20} color="#DCEBFF" />
            </View>
          </View>

          <View style={styles.roleTabs}>
            <TouchableOpacity
              style={[styles.roleTab, role === "patient" && styles.roleTabActive]}
              onPress={() => setRole("patient")}
            >
              <Ionicons
                name="accessibility-outline"
                size={17}
                color={role === "patient" ? "#082032" : "#9CA8C1"}
              />
              <Text style={[styles.roleText, role === "patient" && styles.roleTextActive]}>{t("Patient")}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.roleTab, role === "doctor" && styles.roleTabActive]}
              onPress={() => setRole("doctor")}
            >
              <Ionicons
                name="medical-outline"
                size={17}
                color={role === "doctor" ? "#082032" : "#9CA8C1"}
              />
              <Text style={[styles.roleText, role === "doctor" && styles.roleTextActive]}>{t("Doctor")}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.label}>{t("Full Name")}</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your name"
              value={name}
              onChangeText={handleNameChange}
              placeholderTextColor="#667085"
            />
            {errors.name ? <Text style={styles.error}>{errors.name}</Text> : null}
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.label}>{t("Email Address")}</Text>
            <TextInput
              style={styles.input}
              placeholder="name@example.com"
              value={email}
              onChangeText={handleEmailChange}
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
                placeholder="Create password"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={handlePasswordChange}
                placeholderTextColor="#667085"
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeButton}
              >
                <Ionicons name={showPassword ? "eye-outline" : "eye-off-outline"} size={20} color="#A7B2C8" />
              </TouchableOpacity>
            </View>
            {errors.password ? <Text style={styles.error}>{errors.password}</Text> : null}
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.label}>{t("Confirm Password")}</Text>
            <View style={styles.passwordWrap}>
              <TextInput
                style={[styles.input, styles.passwordInput]}
                placeholder="Repeat password"
                secureTextEntry={!showConfirmPassword}
                value={confirmPassword}
                onChangeText={handleConfirmPasswordChange}
                placeholderTextColor="#667085"
              />
              <TouchableOpacity
                onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                style={styles.eyeButton}
              >
                <Ionicons name={showConfirmPassword ? "eye-outline" : "eye-off-outline"} size={20} color="#A7B2C8" />
              </TouchableOpacity>
            </View>
            {errors.confirmPassword ? <Text style={styles.error}>{errors.confirmPassword}</Text> : null}
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.label}>{role === "doctor" ? t("Doctor ID") : t("Patient ID")}</Text>
            <TextInput
              style={styles.input}
              placeholder={role === "doctor" ? "Enter Doctor ID" : "Enter Patient ID"}
              value={role === "doctor" ? doctorId : patientId}
              onChangeText={role === "doctor" ? handleDoctorIdChange : handlePatientIdChange}
              placeholderTextColor="#667085"
              autoCapitalize="none"
            />
            {role === "doctor" && errors.doctorId ? <Text style={styles.error}>{errors.doctorId}</Text> : null}
            {role === "patient" && errors.patientId ? <Text style={styles.error}>{errors.patientId}</Text> : null}
          </View>

          <TouchableOpacity
            style={[
              styles.button,
              !(name && email && password && confirmPassword && (role === "doctor" ? doctorId.trim() : patientId.trim())) &&
                styles.buttonDisabled,
            ]}
            onPress={handleRegister}
            disabled={!(name && email && password && confirmPassword && (role === "doctor" ? doctorId.trim() : patientId.trim()))}
          >
            <Text style={styles.buttonText}>{t("Create Account")}</Text>
            <View style={styles.buttonIcon}>
              <Ionicons name="arrow-forward" size={18} color="#F8FBFF" />
            </View>
          </TouchableOpacity>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>{t("Already have an account?")}</Text>
            <TouchableOpacity onPress={() => router.replace("/")}>
              <Text style={styles.loginText}> {t("Login")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}


// ===== Styles =====
const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#111827",
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
    paddingVertical: 34,
    overflow: "hidden",
  },
  backgroundGlowTop: {
    position: "absolute",
    top: 30,
    right: -80,
    width: 230,
    height: 230,
    borderRadius: 115,
    backgroundColor: "#1E3A8A",
    opacity: 0.42,
  },
  backgroundGlowBottom: {
    position: "absolute",
    left: -90,
    bottom: 80,
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: "#2563EB",
    opacity: 0.2,
  },
  heroCard: {
    backgroundColor: "#070B18",
    borderWidth: 1,
    borderColor: "#202943",
    borderRadius: 24,
    padding: 22,
    marginHorizontal: 12,
    marginBottom: -22,
    transform: [{ rotate: "3deg" }],
    shadowColor: "#60A5FA",
    shadowOpacity: 0.24,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 16 },
    elevation: 10,
  },
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  brand: {
    color: "#F8FAFC",
    fontSize: 17,
    fontWeight: "900",
    marginBottom: 18,
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "900",
  },
  heroSubtitle: {
    color: "#AAB7D4",
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
  },
  formCard: {
    backgroundColor: "#080D1C",
    borderWidth: 1,
    borderColor: "#1D2742",
    borderRadius: 24,
    padding: 20,
    paddingTop: 30,
    shadowColor: "#000000",
    shadowOpacity: 0.35,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 16 },
    elevation: 14,
  },
  formHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  formEyebrow: {
    color: "#7EA6F7",
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  title: {
    color: "#F8FAFC",
    fontSize: 30,
    fontWeight: "900",
    marginTop: 4,
  },
  lockBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#111A31",
    borderWidth: 1,
    borderColor: "#25385F",
    alignItems: "center",
    justifyContent: "center",
  },
  roleTabs: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 18,
  },
  roleTab: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#252E46",
    backgroundColor: "#111728",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  roleTabActive: {
    backgroundColor: "#CFFAFE",
    borderColor: "#67E8F9",
  },
  roleText: {
    color: "#9CA8C1",
    fontSize: 13,
    fontWeight: "800",
  },
  roleTextActive: {
    color: "#082032",
  },
  fieldBlock: {
    marginBottom: 13,
  },
  label: {
    color: "#9CA8C1",
    fontSize: 12,
    marginBottom: 7,
  },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: "#252E46",
    paddingHorizontal: 15,
    borderRadius: 10,
    color: "#F8FAFC",
    backgroundColor: "#111728",
    fontSize: 14,
  },
  passwordWrap: {
    position: "relative",
  },
  passwordInput: {
    paddingRight: 46,
  },
  eyeButton: {
    position: "absolute",
    right: 12,
    top: 14,
  },
  error: {
    color: "#FCA5A5",
    marginTop: 6,
    fontSize: 12,
  },
  button: {
    minHeight: 54,
    backgroundColor: "#3B82F6",
    borderRadius: 16,
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#3B82F6",
    shadowOpacity: 0.5,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonText: {
    color: "#FFFFFF",
    textAlign: "center",
    fontSize: 16,
    fontWeight: "900",
  },
  buttonIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#60A5FA",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 10,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 18,
  },
  footerText: {
    color: "#8D98AF",
    fontSize: 14,
  },
  loginText: {
    color: "#DCEBFF",
    fontSize: 14,
    fontWeight: "900",
  },
});
