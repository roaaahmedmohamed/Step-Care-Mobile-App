import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useThemedStyles } from '@/hooks/use-themed-styles';
import { useLanguage } from "@/hooks/use-language";
import { useRouter } from "expo-router";
import { signOut } from "firebase/auth";
import { doc, getDoc, getFirestore } from "firebase/firestore";

import { auth } from "@/firebase";
import useSensorData from "../hooks/useSensorData";
import { SensorData } from "./types/sensor";

const db = getFirestore();

type PatientGroup = {
  id: string;
  readings: SensorData[];
};

type Severity = "stable" | "warning" | "critical";

type PatientAnalysis = {
  abnormalRate: number;
  stabilityScore: number;
  severity: Severity;
};

const groupByPatient = (records: SensorData[]): PatientGroup[] => {
  const map: Record<string, SensorData[]> = {};

  records.forEach((record) => {
    const patientId = (record as any).patientId || "Unknown";
    if (!map[patientId]) map[patientId] = [];
    map[patientId].push(record);
  });

  return Object.entries(map).map(([id, readings]) => ({ id, readings }));
};

const avg = (nums: number[]) => (nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0);

const analyzePatient = (readings: SensorData[]): PatientAnalysis => {
  const abnormalRate =
    (readings.filter((d) => d.abnormal_fsr === "YES" || d.abnormal_imu === "YES").length / readings.length) *
    100;

  const meanRoll = avg(readings.map((d) => Math.abs(d.roll)));
  const meanPitch = avg(readings.map((d) => Math.abs(d.pitch)));

  const stabilityScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(100 - (abnormalRate * 0.7 + Math.min(35, meanRoll / 3) + Math.min(20, meanPitch / 2.5)))
    )
  );

  let severity: Severity = "stable";
  if (stabilityScore < 40 || abnormalRate > 60) severity = "critical";
  else if (stabilityScore < 70 || abnormalRate > 30) severity = "warning";

  return { abnormalRate: Math.round(abnormalRate), stabilityScore, severity };
};

const severityMeta: Record<Severity, { color: string; bg: string; label: string; icon: keyof typeof Ionicons.glyphMap }> = {
  stable: {
    color: "#22C55E",
    bg: "#052E1B",
    label: "Stable",
    icon: "checkmark-circle-outline",
  },
  warning: {
    color: "#FBBF24",
    bg: "#422006",
    label: "Watch",
    icon: "warning-outline",
  },
  critical: {
    color: "#F87171",
    bg: "#450A0A",
    label: "Critical",
    icon: "alert-circle-outline",
  },
};

export default function DoctorHome() {
  const styles = useThemedStyles(baseStyles);
  const { t } = useLanguage();
  const router = useRouter();
  const { data, loading, error } = useSensorData();
  const entranceAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const [patientNames, setPatientNames] = useState<Record<string, string>>({});
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const patients = useMemo(() => groupByPatient(data), [data]);

  const patientStats = useMemo(
    () =>
      patients.map((patient) => ({
        patient,
        analysis: analyzePatient(patient.readings),
      })),
    [patients]
  );

  const dashboardSummary = useMemo(() => {
    const critical = patientStats.filter((item) => item.analysis.severity === "critical").length;
    const warning = patientStats.filter((item) => item.analysis.severity === "warning").length;
    return {
      total: patientStats.length,
      critical,
      warning,
    };
  }, [patientStats]);

  useEffect(() => {
    const fetchNames = async () => {
      const namesMap: Record<string, string> = {};

      await Promise.all(
        patients.map(async (p) => {
          const snap = await getDoc(doc(db, "patients", p.id));
          namesMap[p.id] = snap.exists() ? snap.data()?.name || p.id : p.id;
        })
      );

      setPatientNames(namesMap);
    };

    if (patients.length) fetchNames();
  }, [patients]);

  useEffect(() => {
    entranceAnim.setValue(0);
    progressAnim.setValue(0);

    Animated.parallel([
      Animated.timing(entranceAnim, {
        toValue: 1,
        duration: 620,
        useNativeDriver: true,
      }),
      Animated.timing(progressAnim, {
        toValue: 1,
        duration: 900,
        useNativeDriver: false,
      }),
    ]).start();
  }, [entranceAnim, progressAnim, patientStats.length]);

  const handleLogout = () => {
    setShowLogoutModal(true);
  };

  const confirmLogout = async () => {
    setShowLogoutModal(false);
    await signOut(auth);
    router.replace("/");
  };

  if (loading) {
    return (
      <View style={styles.centerScreen}>
        <ActivityIndicator color="#60A5FA" size="large" />
        <Text style={styles.centerTitle}>{t("Loading patients")}</Text>
        <Text style={styles.centerText}>{t("Preparing your monitoring dashboard...")}</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centerScreen}>
        <View style={styles.centerIcon}>
          <Ionicons name="alert-circle-outline" size={28} color="#F87171" />
        </View>
        <Text style={styles.centerTitle}>{t("Unable to load data")}</Text>
        <Text style={styles.centerText}>{error}</Text>
      </View>
    );
  }

  if (!patients.length) {
    return (
      <View style={styles.centerScreen}>
        <View style={styles.centerIcon}>
          <Ionicons name="people-outline" size={28} color="#60A5FA" />
        </View>
        <Text style={styles.centerTitle}>{t("No patients yet")}</Text>
        <Text style={styles.centerText}>{t("Linked patients will appear here once sensor data is available.")}</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.ambientPanelTop} />
      <View style={styles.ambientPanelBottom} />

      <Animated.View
        style={[
          styles.hero,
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
        <View style={styles.heroShine} />
        <View style={styles.heroTopRow}>
          <View>
            <Text style={styles.heroLabel}>{t("Doctor Dashboard")}</Text>
            <Text style={styles.heroTitle}>{t("Patients Monitoring")}</Text>
          </View>
          <TouchableOpacity style={styles.logoutIconButton} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={21} color="#FCA5A5" />
          </TouchableOpacity>
        </View>

        <Text style={styles.heroSubtitle}>{t("Track stability, abnormal signals, and urgent gait risks in one place.")}</Text>

        <View style={styles.heroActions}>
          <TouchableOpacity style={styles.primaryAction} onPress={() => router.push("/chat")}>
            <Ionicons name="chatbubble-ellipses-outline" size={18} color="#082032" />
            <Text style={styles.primaryActionText}>{t("Messages")}</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>

      <Animated.View
        style={[
          styles.summaryGrid,
          {
            opacity: entranceAnim,
            transform: [
              {
                translateY: entranceAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [16, 0],
                }),
              },
            ],
          },
        ]}
      >
        <View style={styles.summaryCard}>
          <Ionicons name="people-outline" size={19} color="#60A5FA" />
          <Text style={styles.summaryLabel}>{t("Patients")}</Text>
          <Text style={styles.summaryValue}>{dashboardSummary.total}</Text>
        </View>
        <View style={styles.summaryCard}>
          <Ionicons name="warning-outline" size={19} color="#FBBF24" />
          <Text style={styles.summaryLabel}>{t("Need Review")}</Text>
          <Text style={styles.summaryValue}>{dashboardSummary.warning + dashboardSummary.critical}</Text>
        </View>
      </Animated.View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t("Patient List")}</Text>
        <Text style={styles.sectionMeta}>
          {dashboardSummary.critical} critical | {dashboardSummary.warning} watch
        </Text>
      </View>

      {patientStats.map(({ patient, analysis }, index) => {
        const meta = severityMeta[analysis.severity];
        const patientName = patientNames[patient.id] || patient.id;
        const cardProgress = entranceAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [18 + index * 4, 0],
        });

        return (
          <Animated.View
            key={patient.id}
            style={[
              {
                opacity: entranceAnim,
                transform: [{ translateY: cardProgress }],
              },
            ]}
          >
            <TouchableOpacity
              activeOpacity={0.86}
              style={[styles.patientCard, { borderColor: `${meta.color}55` }]}
              onPress={() =>
                router.push({
                  pathname: "/patient-details",
                  params: { patientId: patient.id },
                })
              }
            >
              <View style={[styles.severityRail, { backgroundColor: meta.color }]} />
              <View style={styles.patientTopRow}>
                <View style={[styles.avatar, { borderColor: `${meta.color}66` }]}>
                  <Text style={styles.avatarText}>{patientName.slice(0, 1).toUpperCase()}</Text>
                </View>
                <View style={styles.patientMain}>
                  <Text style={styles.patientName}>{patientName}</Text>
                  <Text style={styles.patientId}>ID: {patient.id}</Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: meta.bg, borderColor: meta.color }]}>
                  <Ionicons name={meta.icon} size={14} color={meta.color} />
                  <Text style={[styles.statusText, { color: meta.color }]}>{meta.label}</Text>
                </View>
              </View>

              <View style={styles.metricsRow}>
                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>{t("Stability")}</Text>
                  <Text style={styles.metricValue}>{analysis.stabilityScore}%</Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>{t("Abnormal")}</Text>
                  <Text style={styles.metricValue}>{analysis.abnormalRate}%</Text>
                </View>
              </View>

              <View style={styles.progressTrack}>
                <Animated.View
                  style={[
                    styles.progressFill,
                    {
                      width: progressAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: ["0%", `${analysis.stabilityScore}%`],
                      }),
                      backgroundColor: meta.color,
                    },
                  ]}
                />
              </View>

              <View style={styles.cardFooter}>
                <View style={styles.footerHint}>
                  <Ionicons name="analytics-outline" size={15} color="#93C5FD" />
                  <Text style={styles.cardFooterText}>{t("Open patient details")}</Text>
                </View>
                <View style={styles.arrowCircle}>
                  <Ionicons name="arrow-forward" size={17} color="#DCEBFF" />
                </View>
              </View>
            </TouchableOpacity>
          </Animated.View>
        );
      })}

      <Modal
        visible={showLogoutModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLogoutModal(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowLogoutModal(false)}>
          <Pressable style={styles.logoutModal}>
            <View style={styles.logoutModalIcon}>
              <Ionicons name="log-out-outline" size={28} color="#FCA5A5" />
            </View>
            <Text style={styles.logoutModalTitle}>{t("Log out?")}</Text>
            <Text style={styles.logoutModalText}>
              {t("Are you sure you want to leave the doctor dashboard?")}
            </Text>
            <View style={styles.logoutModalActions}>
              <TouchableOpacity style={styles.cancelButton} onPress={() => setShowLogoutModal(false)}>
                <Text style={styles.cancelButtonText}>{t("Cancel")}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmLogoutButton} onPress={confirmLogout}>
                <Text style={styles.confirmLogoutText}>{t("Log out")}</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#111827",
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 48,
    paddingBottom: 34,
    overflow: "hidden",
  },
  ambientPanelTop: {
    position: "absolute",
    top: 0,
    right: 0,
    left: 0,
    height: 190,
    backgroundColor: "#101B33",
    opacity: 0.82,
  },
  ambientPanelBottom: {
    position: "absolute",
    left: 18,
    right: 18,
    top: 178,
    height: 1,
    backgroundColor: "#243B66",
    opacity: 0.9,
  },
  hero: {
    backgroundColor: "#080D1C",
    borderWidth: 1,
    borderColor: "#1D2742",
    borderRadius: 24,
    padding: 18,
    overflow: "hidden",
    shadowColor: "#3B82F6",
    shadowOpacity: 0.22,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 16 },
    elevation: 12,
  },
  heroShine: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: "#93C5FD",
    opacity: 0.65,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  heroLabel: {
    color: "#7EA6F7",
    fontSize: 12,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  heroTitle: {
    color: "#F8FAFC",
    fontSize: 28,
    fontWeight: "900",
    marginTop: 4,
  },
  heroSubtitle: {
    color: "#AAB7D4",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
  },
  logoutIconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#111A31",
    borderWidth: 1,
    borderColor: "#3B2435",
    alignItems: "center",
    justifyContent: "center",
  },
  heroActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 18,
  },
  primaryAction: {
    alignSelf: "flex-start",
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: "#CFFAFE",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 18,
  },
  primaryActionText: {
    color: "#082032",
    fontSize: 13,
    fontWeight: "900",
  },
  summaryGrid: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: "#080D1C",
    borderWidth: 1,
    borderColor: "#1D2742",
    borderRadius: 16,
    padding: 12,
    minHeight: 96,
    justifyContent: "space-between",
  },
  summaryLabel: {
    color: "#8D98AF",
    fontSize: 11,
    fontWeight: "700",
  },
  summaryValue: {
    color: "#F8FAFC",
    fontSize: 20,
    fontWeight: "900",
    marginTop: 7,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 24,
    marginBottom: 10,
  },
  sectionTitle: {
    color: "#F8FAFC",
    fontSize: 18,
    fontWeight: "900",
  },
  sectionMeta: {
    color: "#8D98AF",
    fontSize: 12,
    fontWeight: "700",
  },
  patientCard: {
    backgroundColor: "#080D1C",
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
    marginBottom: 12,
    overflow: "hidden",
    shadowColor: "#000000",
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 7,
  },
  severityRail: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  patientTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#111A31",
    borderWidth: 1,
    borderColor: "#25385F",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: "#DCEBFF",
    fontSize: 17,
    fontWeight: "900",
  },
  patientMain: {
    flex: 1,
  },
  patientName: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "900",
  },
  patientId: {
    color: "#8D98AF",
    fontSize: 12,
    marginTop: 3,
  },
  statusBadge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "900",
  },
  metricsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 14,
  },
  metricBox: {
    flex: 1,
    backgroundColor: "#111728",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: "#252E46",
  },
  metricLabel: {
    color: "#8D98AF",
    fontSize: 11,
    fontWeight: "700",
  },
  metricValue: {
    color: "#F8FAFC",
    fontSize: 17,
    fontWeight: "900",
    marginTop: 5,
  },
  progressTrack: {
    height: 6,
    backgroundColor: "#111728",
    borderRadius: 999,
    overflow: "hidden",
    marginTop: 14,
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
  },
  footerHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  cardFooterText: {
    color: "#DCEBFF",
    fontSize: 12,
    fontWeight: "800",
  },
  arrowCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#111A31",
    borderWidth: 1,
    borderColor: "#25385F",
    alignItems: "center",
    justifyContent: "center",
  },
  centerScreen: {
    flex: 1,
    backgroundColor: "#111827",
    alignItems: "center",
    justifyContent: "center",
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
  centerTitle: {
    color: "#F8FAFC",
    fontSize: 18,
    fontWeight: "900",
    marginTop: 12,
    textAlign: "center",
  },
  centerText: {
    color: "#9CA8C1",
    fontSize: 13,
    lineHeight: 20,
    marginTop: 6,
    textAlign: "center",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(3, 7, 18, 0.72)",
    alignItems: "center",
    justifyContent: "center",
    padding: 22,
  },
  logoutModal: {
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
  logoutModalIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "#171021",
    borderWidth: 1,
    borderColor: "#5B2634",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  logoutModalTitle: {
    color: "#F8FAFC",
    fontSize: 22,
    fontWeight: "900",
    textAlign: "center",
  },
  logoutModalText: {
    color: "#AAB7D4",
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 8,
    marginBottom: 20,
  },
  logoutModalActions: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
  },
  cancelButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: "#111728",
    borderWidth: 1,
    borderColor: "#252E46",
    alignItems: "center",
    justifyContent: "center",
  },
  cancelButtonText: {
    color: "#DCEBFF",
    fontSize: 13,
    fontWeight: "900",
  },
  confirmLogoutButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: "#7F1D1D",
    borderWidth: 1,
    borderColor: "#F87171",
    alignItems: "center",
    justifyContent: "center",
  },
  confirmLogoutText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
  },
});
