import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useThemedStyles } from '@/hooks/use-themed-styles';
import { useRouter } from "expo-router";
import { PatientProfileInput, usePatientPortalData } from "@/hooks/usePatientPortalData";
import { useLanguage } from "@/hooks/use-language";

const genderOptions = ["Female", "Male"];
const bloodTypeOptions = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const smokingOptions = ["No", "Yes", "Former smoker"];

const emptyForm: PatientProfileInput = {
  name: "",
  age: "",
  gender: "",
  phone: "",
  address: "",
  bloodType: "",
  emergencyContact: "",
  allergies: [],
  chronicDiseases: [],
  currentMedications: [],
  surgeries: [],
  familyHistory: [],
  smokingStatus: "",
  notes: "",
};

type OptionSelectorProps = {
  label: string;
  options: string[];
  value: string;
  onSelect: (value: string) => void;
  icon?: keyof typeof Ionicons.glyphMap;
};

function OptionSelector({ label, options, value, onSelect, icon }: OptionSelectorProps) {
  const { t } = useLanguage();

  return (
    <View style={styles.optionSection}>
      <View style={styles.labelRow}>
        {icon ? <Ionicons name={icon} size={15} color="#93C5FD" /> : null}
        <Text style={styles.optionLabel}>{t(label)}</Text>
      </View>
      <View style={styles.optionWrap}>
        {options.map((option) => {
          const active = value === option;
          return (
            <TouchableOpacity
              key={option}
              style={[styles.optionChip, active ? styles.optionChipActive : null]}
              onPress={() => onSelect(option)}
            >
              <Text style={[styles.optionChipText, active ? styles.optionChipTextActive : null]}>
                {t(option)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

type MultiValueFieldProps = {
  label: string;
  values: string[];
  placeholder: string;
  helperText?: string;
  onChange: (values: string[]) => void;
  icon?: keyof typeof Ionicons.glyphMap;
};

function MultiValueField({ label, values, placeholder, helperText, onChange, icon }: MultiValueFieldProps) {
  const { t } = useLanguage();
  const [draft, setDraft] = useState("");

  const addItem = () => {
    const cleaned = draft.trim();
    if (!cleaned) return;
    onChange([...values, cleaned]);
    setDraft("");
  };

  const removeItem = (item: string, index: number) => {
    onChange(values.filter((value, valueIndex) => !(value === item && valueIndex === index)));
  };

  return (
    <View style={styles.multiSection}>
      <View style={styles.labelRow}>
        {icon ? <Ionicons name={icon} size={15} color="#93C5FD" /> : null}
        <Text style={styles.optionLabel}>{t(label)}</Text>
      </View>
      {helperText ? <Text style={styles.helperText}>{t(helperText)}</Text> : null}
      <View style={styles.multiInputRow}>
        <TextInput
          style={[styles.input, styles.multiInput]}
          placeholder={t(placeholder)}
          placeholderTextColor="#667085"
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={addItem}
          returnKeyType="done"
        />
        <TouchableOpacity style={styles.addButton} onPress={addItem}>
          <Ionicons name="add" size={18} color="#F8FBFF" />
        </TouchableOpacity>
      </View>
      {values.length ? (
        <View style={styles.optionWrap}>
          {values.map((item, index) => (
            <TouchableOpacity
              key={`${item}-${index}`}
              style={styles.valueChip}
              onPress={() => removeItem(item, index)}
            >
              <Text style={styles.valueChipText}>{item}</Text>
              <Ionicons name="close" size={13} color="#082032" />
            </TouchableOpacity>
          ))}
        </View>
      ) : (
        <Text style={styles.helperText}>{t("No items added yet.")}</Text>
      )}
    </View>
  );
}

export default function PatientProfileScreen() {
  styles = useThemedStyles(baseStyles);
  const router = useRouter();
  const { t, isArabic } = useLanguage();
  const { data, loading, error, saveProfile, buildProfileInput } = usePatientPortalData();
  const entranceAnim = useRef(new Animated.Value(0)).current;
  const saveAnim = useRef(new Animated.Value(0)).current;
  const [form, setForm] = useState<PatientProfileInput>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [showSavedModal, setShowSavedModal] = useState(false);

  useEffect(() => {
    if (!data) return;
    setForm(buildProfileInput(data.profile));
  }, [data, buildProfileInput]);

  useEffect(() => {
    if (!data) return;

    entranceAnim.setValue(0);
    saveAnim.setValue(0);

    Animated.stagger(90, [
      Animated.timing(entranceAnim, {
        toValue: 1,
        duration: 620,
        useNativeDriver: true,
      }),
      Animated.timing(saveAnim, {
        toValue: 1,
        duration: 520,
        useNativeDriver: true,
      }),
    ]).start();
  }, [data, entranceAnim, saveAnim]);

  const updateField = (
    key: "name" | "age" | "gender" | "phone" | "address" | "bloodType" | "emergencyContact" | "smokingStatus" | "notes",
    value: string
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateListField = (
    key: "allergies" | "chronicDiseases" | "currentMedications" | "surgeries" | "familyHistory",
    value: string[]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await saveProfile(form);
      setShowSavedModal(true);
    } catch (err: any) {
      Alert.alert(t("Error"), err?.message ?? t("Failed to save your profile."));
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#60A5FA" />
        <Text style={styles.centerText}>{t("Loading profile...")}</Text>
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={styles.center}>
        <View style={styles.centerIcon}>
          <Ionicons name="alert-circle-outline" size={28} color="#FCA5A5" />
        </View>
        <Text style={styles.errorText}>{error ?? t("Unable to load profile.")}</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={styles.backgroundGlowTop} />
        <View style={styles.backgroundGlowBottom} />

        <Animated.View
          style={[
            styles.hero,
            {
              opacity: entranceAnim,
              transform: [
                {
                  translateY: entranceAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [24, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.heroIcon}>
            <Ionicons name="clipboard-outline" size={25} color="#F8FBFF" />
          </View>
          <Text style={styles.brand}>StepCare</Text>
          <Text style={[styles.heroTitle, isArabic && styles.rtlText]}>{t("Update your profile")}</Text>
          <Text style={[styles.heroSub, isArabic && styles.rtlText]}>{t("Keep your medical details ready for safer monitoring.")}</Text>
        </Animated.View>

        <Animated.View
          style={[
            styles.card,
            {
              opacity: entranceAnim,
              transform: [
                {
                  translateY: entranceAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [18, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.cardHeader}>
            <View>
              <Text style={[styles.cardEyebrow, isArabic && styles.rtlText]}>{t("Profile details")}</Text>
              <Text style={[styles.cardTitle, isArabic && styles.rtlText]}>{t("Personal Information")}</Text>
            </View>
            <View style={styles.cardIcon}>
              <Ionicons name="person-outline" size={19} color="#DCEBFF" />
            </View>
          </View>
          <View style={styles.fieldBlock}>
            <Text style={styles.label}>{t("Full Name")}</Text>
          <TextInput
            style={styles.input}
            placeholder={t("Full name")}
            placeholderTextColor="#667085"
            value={form.name}
            onChangeText={(value) => updateField("name", value)}
          />
          </View>
          <View style={styles.fieldBlock}>
            <Text style={styles.label}>{t("Age")}</Text>
          <TextInput
            style={styles.input}
            placeholder={t("Age")}
            placeholderTextColor="#667085"
            value={form.age}
            onChangeText={(value) => updateField("age", value)}
            keyboardType="number-pad"
          />
          </View>
          <OptionSelector
            label={t("Gender")}
            options={genderOptions}
            value={form.gender}
            onSelect={(value) => updateField("gender", value)}
            icon="male-female-outline"
          />
          <View style={styles.fieldBlock}>
            <Text style={styles.label}>{t("Phone Number")}</Text>
          <TextInput
            style={styles.input}
            placeholder={t("Phone number")}
            placeholderTextColor="#667085"
            value={form.phone}
            onChangeText={(value) => updateField("phone", value)}
            keyboardType="phone-pad"
          />
          </View>
          <View style={styles.fieldBlock}>
            <Text style={styles.label}>{t("Address")}</Text>
          <TextInput
            style={styles.input}
            placeholder={t("Address")}
            placeholderTextColor="#667085"
            value={form.address}
            onChangeText={(value) => updateField("address", value)}
          />
          </View>
          <OptionSelector
            label={t("Blood Type")}
            options={bloodTypeOptions}
            value={form.bloodType}
            onSelect={(value) => updateField("bloodType", value)}
            icon="water-outline"
          />
          <View style={styles.fieldBlock}>
            <Text style={styles.label}>{t("Emergency Contact")}</Text>
          <TextInput
            style={styles.input}
            placeholder={t("Emergency contact")}
            placeholderTextColor="#667085"
            value={form.emergencyContact}
            onChangeText={(value) => updateField("emergencyContact", value)}
            keyboardType="phone-pad"
          />
          </View>
        </Animated.View>

        <Animated.View
          style={[
            styles.card,
            {
              opacity: entranceAnim,
              transform: [
                {
                  translateY: entranceAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [22, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.cardHeader}>
            <View>
              <Text style={[styles.cardEyebrow, isArabic && styles.rtlText]}>{t("Health record")}</Text>
              <Text style={[styles.cardTitle, isArabic && styles.rtlText]}>{t("Medical History")}</Text>
            </View>
            <View style={styles.cardIcon}>
              <Ionicons name="medkit-outline" size={19} color="#DCEBFF" />
            </View>
          </View>
          <MultiValueField
            label={t("Allergies")}
            values={form.allergies}
            placeholder="Add allergy"
            helperText={t("You can add more than one allergy.")}
            onChange={(value) => updateListField("allergies", value)}
            icon="bandage-outline"
          />
          <MultiValueField
            label={t("Chronic Diseases")}
            values={form.chronicDiseases}
            placeholder="Add chronic disease"
            helperText={t("Example: diabetes, hypertension")}
            onChange={(value) => updateListField("chronicDiseases", value)}
            icon="fitness-outline"
          />
          <MultiValueField
            label={t("Current Medications")}
            values={form.currentMedications}
            placeholder="Add medication"
            onChange={(value) => updateListField("currentMedications", value)}
            icon="medical-outline"
          />
          <MultiValueField
            label={t("Surgeries or Operations")}
            values={form.surgeries}
            placeholder="Add surgery"
            onChange={(value) => updateListField("surgeries", value)}
            icon="pulse-outline"
          />
          <MultiValueField
            label={t("Family History")}
            values={form.familyHistory}
            placeholder="Add family history item"
            onChange={(value) => updateListField("familyHistory", value)}
            icon="people-outline"
          />
          <OptionSelector
            label={t("Smoking Status")}
            options={smokingOptions}
            value={form.smokingStatus}
            onSelect={(value) => updateField("smokingStatus", value)}
            icon="leaf-outline"
          />
          <View style={styles.fieldBlock}>
            <Text style={styles.label}>{t("Additional Notes")}</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder={t("Additional notes")}
            placeholderTextColor="#667085"
            value={form.notes}
            onChangeText={(value) => updateField("notes", value)}
            multiline
          />
          </View>
        </Animated.View>

        <Animated.View
          style={[
            {
              opacity: saveAnim,
              transform: [
                {
                  scale: saveAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.96, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <TouchableOpacity style={[styles.saveButton, saving && styles.saveButtonDisabled]} onPress={handleSave} disabled={saving}>
            {saving ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Text style={styles.saveText}>{t("Save Profile")}</Text>}
            {!saving && (
              <View style={styles.saveIcon}>
                <Ionicons name="checkmark" size={18} color="#F8FBFF" />
              </View>
            )}
          </TouchableOpacity>
        </Animated.View>

        <Modal
          visible={showSavedModal}
          transparent
          animationType="fade"
          onRequestClose={() => setShowSavedModal(false)}
        >
          <Pressable style={styles.modalOverlay} onPress={() => setShowSavedModal(false)}>
            <Pressable style={styles.savedModal}>
              <View style={styles.savedModalIcon}>
                <Ionicons name="checkmark-circle-outline" size={34} color="#CFFAFE" />
              </View>
              <Text style={styles.savedModalTitle}>{t("Profile saved")}</Text>
              <Text style={styles.savedModalText}>
                {t("Your profile and medical history were updated successfully.")}
              </Text>
              <TouchableOpacity
                style={styles.savedModalButton}
                onPress={() => {
                  setShowSavedModal(false);
                  router.back();
                }}
              >
                <Text style={styles.savedModalButtonText}>{t("Done")}</Text>
                <View style={styles.savedModalButtonIcon}>
                  <Ionicons name="arrow-forward" size={18} color="#F8FBFF" />
                </View>
              </TouchableOpacity>
            </Pressable>
          </Pressable>
        </Modal>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#111827",
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 34,
    paddingBottom: 36,
    gap: 12,
    overflow: "hidden",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#111827",
    padding: 24,
  },
  centerIcon: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: "#080D1C",
    borderWidth: 1,
    borderColor: "#1D2742",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  centerText: {
    color: "#AAB7D4",
    marginTop: 10,
    fontSize: 14,
  },
  errorText: {
    color: "#FCA5A5",
    fontSize: 16,
    textAlign: "center",
  },
  rtlText: {
    textAlign: "right",
    writingDirection: "rtl",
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
  hero: {
    backgroundColor: "#070B18",
    borderWidth: 1,
    borderColor: "#202943",
    borderRadius: 24,
    padding: 22,
    marginHorizontal: 8,
    marginBottom: -18,
    transform: [{ rotate: "2deg" }],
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
    fontSize: 24,
    fontWeight: "900",
  },
  heroSub: {
    color: "#AAB7D4",
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
  },
  card: {
    backgroundColor: "#080D1C",
    borderWidth: 1,
    borderColor: "#1D2742",
    borderRadius: 24,
    padding: 20,
    paddingTop: 28,
    gap: 13,
    shadowColor: "#000000",
    shadowOpacity: 0.35,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 16 },
    elevation: 14,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  cardEyebrow: {
    color: "#7EA6F7",
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  cardTitle: {
    color: "#F8FAFC",
    fontSize: 24,
    fontWeight: "900",
    marginTop: 4,
  },
  cardIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#111A31",
    borderWidth: 1,
    borderColor: "#25385F",
    alignItems: "center",
    justifyContent: "center",
  },
  optionSection: {
    gap: 8,
  },
  multiSection: {
    gap: 8,
  },
  fieldBlock: {
    gap: 7,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  label: {
    color: "#9CA8C1",
    fontSize: 12,
    fontWeight: "700",
  },
  optionLabel: {
    color: "#9CA8C1",
    fontSize: 12,
    fontWeight: "800",
  },
  helperText: {
    color: "#7E8AA3",
    fontSize: 12,
    lineHeight: 17,
  },
  optionWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  multiInputRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "stretch",
  },
  optionChip: {
    borderWidth: 1,
    borderColor: "#252E46",
    backgroundColor: "#111728",
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  optionChipActive: {
    backgroundColor: "#CFFAFE",
    borderColor: "#67E8F9",
  },
  optionChipText: {
    color: "#9CA8C1",
    fontWeight: "800",
    fontSize: 12,
  },
  optionChipTextActive: {
    color: "#082032",
  },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: "#252E46",
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 10,
    color: "#F8FAFC",
    backgroundColor: "#111728",
    fontSize: 14,
  },
  multiInput: {
    flex: 1,
  },
  addButton: {
    width: 50,
    minHeight: 50,
    backgroundColor: "#3B82F6",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#3B82F6",
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  valueChip: {
    backgroundColor: "#CFFAFE",
    borderWidth: 1,
    borderColor: "#67E8F9",
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  valueChipText: {
    color: "#082032",
    fontWeight: "900",
    fontSize: 12,
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: "top",
  },
  saveButton: {
    minHeight: 54,
    backgroundColor: "#3B82F6",
    borderRadius: 16,
    marginTop: 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#3B82F6",
    shadowOpacity: 0.5,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  saveButtonDisabled: {
    opacity: 0.65,
  },
  saveText: {
    color: "#FFFFFF",
    textAlign: "center",
    fontSize: 16,
    fontWeight: "900",
  },
  saveIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#60A5FA",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 10,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(3, 7, 18, 0.72)",
    alignItems: "center",
    justifyContent: "center",
    padding: 22,
  },
  savedModal: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#080D1C",
    borderWidth: 1,
    borderColor: "#2A3554",
    borderRadius: 24,
    padding: 22,
    alignItems: "center",
    shadowColor: "#3B82F6",
    shadowOpacity: 0.24,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 16 },
    elevation: 14,
  },
  savedModalIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#0F2A2F",
    borderWidth: 1,
    borderColor: "#67E8F9",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  savedModalTitle: {
    color: "#F8FAFC",
    fontSize: 22,
    fontWeight: "900",
    textAlign: "center",
  },
  savedModalText: {
    color: "#AAB7D4",
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 8,
    marginBottom: 20,
  },
  savedModalButton: {
    width: "100%",
    minHeight: 50,
    backgroundColor: "#3B82F6",
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#3B82F6",
    shadowOpacity: 0.42,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 9 },
    elevation: 9,
  },
  savedModalButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
  },
  savedModalButtonIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#60A5FA",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 10,
  },
});

let styles = baseStyles;
