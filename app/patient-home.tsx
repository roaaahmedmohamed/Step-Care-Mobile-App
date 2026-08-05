import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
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
import { useAppTheme } from "@/hooks/use-app-theme";
import { useLanguage } from "@/hooks/use-language";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { signOut } from "firebase/auth";
import { LineChart } from "react-native-chart-kit";
import { auth } from "@/firebase";
import { usePatientPortalData } from "@/hooks/usePatientPortalData";
import { PatientData, usePatientData } from "@/hooks/usePatientData";

const screenWidth = Dimensions.get("window").width;
const chartWidth = Math.max(screenWidth - 72, 280);

const avg = (nums: number[]) => (nums.length ? nums.reduce((sum, value) => sum + value, 0) / nums.length : 0);

const calcStability = (readings: PatientData[]) => {
  if (!readings.length) return 0;

  const abnormalRate =
    (readings.filter((item) => item.abnormal_fsr === "YES" || item.abnormal_imu === "YES").length / readings.length) *
    100;
  const rollScore = Math.min(100, avg(readings.map((item) => Math.abs(item.roll))) * 5);
  const pitchScore = Math.min(100, avg(readings.map((item) => Math.abs(item.pitch))) * 4);

  return Math.max(0, Math.round(100 - (abnormalRate * 0.5 + rollScore * 0.25 + pitchScore * 0.25)));
};

const formatDayLabel = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value.slice(5).replace("-", "/") || value;
  }

  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

const patientTrendChartConfig = {
  backgroundGradientFrom: "#080D1C",
  backgroundGradientTo: "#080D1C",
  decimalPlaces: 0,
  color: (opacity = 1) => `rgba(96,165,250,${opacity})`,
  labelColor: (opacity = 1) => `rgba(170,183,212,${opacity})`,
  propsForDots: { r: "4", strokeWidth: "2", stroke: "#CFFAFE" },
  propsForBackgroundLines: { stroke: "#1D2742" },
};

const progressRangeLabels: Record<ProgressRange, string> = {
  week: "Last 7 days",
  month: "Last 30 days",
  all: "All data",
};

const formatList = (items: string[], empty = "Not added yet") => {
  const cleaned = items.map((item) => item.trim()).filter(Boolean);
  return cleaned.length ? cleaned.join(" • ") : empty;
};

type ProgressRange = "week" | "month" | "all";

export default function PatientHome() {
  const styles = useThemedStyles(baseStyles);
  const { colors } = useAppTheme();
  const { t, isArabic } = useLanguage();
  const router = useRouter();
  const entranceAnim = useRef(new Animated.Value(0)).current;
  const chartAnim = useRef(new Animated.Value(0)).current;
  const {
    data,
    loading,
    error,
    reload,
    markAlertRead,
  } = usePatientPortalData();
  const hasPromptedRef = useRef(false);
  const patientId = data?.patientId ?? "";
  const {
    data: sensorData,
    loading: sensorLoading,
    error: sensorError,
  } = usePatientData(patientId);
  const [progressRange, setProgressRange] = useState<ProgressRange>("week");
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const themedPatientTrendChartConfig = useMemo(
    () => ({
      ...patientTrendChartConfig,
      backgroundGradientFrom: colors.surface,
      backgroundGradientTo: colors.surface,
      labelColor: (opacity = 1) =>
        colors.textMuted === "#8D98AF" ? `rgba(170,183,212,${opacity})` : `rgba(93,112,133,${opacity})`,
      propsForDots: { r: "4", strokeWidth: "2", stroke: colors.accentSoft },
      propsForBackgroundLines: { stroke: colors.border },
    }),
    [colors]
  );

  useFocusEffect(
    React.useCallback(() => {
      reload();
    }, [reload])
  );

  const needsMedicalHistory = Boolean(data && !data.profile.medicalHistory.completed);

  useEffect(() => {
    if (!data || !needsMedicalHistory || hasPromptedRef.current) return;

    hasPromptedRef.current = true;
    Alert.alert(
      t("Complete Your Medical History"),
      t("We need your medical history before you continue using your account. Please complete your profile now."),
      [
        {
          text: t("Later"),
          style: "cancel",
        },
        {
          text: t("Complete Now"),
          onPress: () => router.push("/patient-profile"),
        },
      ]
    );
  }, [data, needsMedicalHistory, router, t]);

  useEffect(() => {
    if (!data) return;

    entranceAnim.setValue(0);
    chartAnim.setValue(0);

    Animated.parallel([
      Animated.timing(entranceAnim, {
        toValue: 1,
        duration: 620,
        useNativeDriver: true,
      }),
      Animated.timing(chartAnim, {
        toValue: 1,
        duration: 900,
        useNativeDriver: true,
      }),
    ]).start();
  }, [chartAnim, data, entranceAnim]);

  const handleLogout = () => {
    setShowLogoutModal(true);
  };

  const confirmLogout = async () => {
    setShowLogoutModal(false);
    await signOut(auth);
    router.replace("/");
  };

  const dailyProgress = useMemo(() => {
    const grouped = new Map<string, PatientData[]>();

    sensorData.forEach((reading) => {
      const dateKey =
        reading.dateKey ??
        (reading.timestamp ? new Date(reading.timestamp).toISOString().slice(0, 10) : "");

      if (!dateKey) return;

      const current = grouped.get(dateKey) ?? [];
      current.push(reading);
      grouped.set(dateKey, current);
    });

    return Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dateKey, readings]) => {
        const abnormalRate =
          (readings.filter((item) => item.abnormal_fsr === "YES" || item.abnormal_imu === "YES").length /
            readings.length) *
          100;

        return {
          dateKey,
          label: formatDayLabel(dateKey),
          stability: calcStability(readings),
          abnormalRate: Math.round(abnormalRate),
          meanFsr: Math.round(avg(readings.map((item) => item.fsr))),
        };
      });
  }, [sensorData]);
  const visibleDailyProgress = useMemo(() => {
    if (progressRange === "all") return dailyProgress;
    if (progressRange === "month") return dailyProgress.slice(-30);
    return dailyProgress.slice(-7);
  }, [dailyProgress, progressRange]);
  const latestDailyProgress = visibleDailyProgress[visibleDailyProgress.length - 1];

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#60A5FA" size="large" />
        <Text style={styles.centerText}>{t("Loading patient data...")}</Text>
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={styles.center}>
        <View style={styles.centerIcon}>
          <Ionicons name="alert-circle-outline" size={28} color="#FCA5A5" />
        </View>
        <Text style={styles.centerText}>{error ?? t("Unable to load patient data.")}</Text>
      </View>
    );
  }


  const unreadAlerts = data.alerts.filter((a) => !a.readAt);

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
                  outputRange: [24, 0],
                }),
              },
            ],
          },
        ]}
      >
        <View style={styles.heroShine} />
        <View style={styles.heroHeader}>
          <View style={styles.heroInfo}>
            <Text style={[styles.heroTag, isArabic && styles.rtlText]}>{t("Patient Portal")}</Text>
            <Text style={styles.heroTitle}>{data.profile.name}</Text>
            <Text style={[styles.heroSub, isArabic && styles.rtlText]}>
              {`${t("MRN")}: ${data.profile.mrn || t("Not added")} | ${t("Blood Type")}: ${data.profile.bloodType || t("Not added")}`}
            </Text>
          </View>
          <TouchableOpacity style={styles.logoutIconButton} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={21} color="#FCA5A5" />
          </TouchableOpacity>
        </View>

        <View style={styles.heroQuickInfo}>
          <View style={styles.heroChip}>
            <Ionicons name="bandage-outline" size={15} color="#93C5FD" />
            <Text style={[styles.heroChipText, isArabic && styles.rtlText]}>
              {`${t("Allergy")}: ${data.profile.allergy || t("Not added")}`}
            </Text>
          </View>
          <View style={styles.heroChip}>
            <Ionicons name="fitness-outline" size={15} color="#93C5FD" />
            <Text style={[styles.heroChipText, isArabic && styles.rtlText]}>
              {`${t("Chronic")}: ${data.profile.chronicDisease || t("Not added")}`}
            </Text>
          </View>
        </View>

        <View style={styles.heroActions}>
          <TouchableOpacity style={styles.primaryAction} onPress={() => router.push("/patient-profile")}>
            <Ionicons name="create-outline" size={18} color="#082032" />
            <Text style={styles.primaryActionText}>{t("Edit Profile")}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryAction} onPress={() => router.push("/chat")}>
            <Ionicons name="chatbubble-ellipses-outline" size={18} color="#DCEBFF" />
          </TouchableOpacity>
        </View>
      </Animated.View>

      {needsMedicalHistory && (
        <Animated.View
          style={[
            styles.warningCard,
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
          <Ionicons name="warning-outline" size={21} color="#FBBF24" />
          <Text style={[styles.warningTitle, isArabic && styles.rtlText]}>{t("Medical history still missing")}</Text>
          <Text style={styles.warningBody}>
            {t("Complete your medical profile once so your dashboard shows your real information and your doctor sees the right history.")}
          </Text>
          <TouchableOpacity style={styles.warningButton} onPress={() => router.push("/patient-profile")}>
            <Text style={styles.warningButtonText}>{t("Complete Medical History")}</Text>
          </TouchableOpacity>
        </Animated.View>
      )}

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
          <View style={styles.cardTitleRow}>
            <Ionicons name="person-outline" size={18} color="#93C5FD" />
            <Text style={styles.cardTitle}>{t("Personal Details")}</Text>
          </View>
          <TouchableOpacity style={styles.ctaButton} onPress={() => router.push("/patient-profile")}>
            <Text style={styles.ctaText}>{t("Edit")}</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.rowItem}>
          <View>
            <Text style={styles.rowTitle}>{t("Age")}</Text>
            <Text style={styles.rowSub}>{data.profile.age || t("Not added yet")}</Text>
          </View>
          <View>
            <Text style={styles.rowTitle}>{t("Gender")}</Text>
            <Text style={styles.rowSub}>{data.profile.gender || t("Not added yet")}</Text>
          </View>
        </View>
        <View style={styles.rowItem}>
          <View>
            <Text style={styles.rowTitle}>{t("Phone")}</Text>
            <Text style={styles.rowSub}>{data.profile.phone || t("Not added yet")}</Text>
          </View>
          <View>
            <Text style={styles.rowTitle}>{t("Emergency Contact")}</Text>
            <Text style={styles.rowSub}>{data.profile.emergencyContact || t("Not added yet")}</Text>
          </View>
        </View>
        <View style={styles.infoBlock}>
          <Text style={styles.rowTitle}>{t("Address")}</Text>
          <Text style={styles.rowSub}>{data.profile.address || t("Not added yet")}</Text>
        </View>
      </Animated.View>

      <Animated.View style={[styles.card, { opacity: entranceAnim }]}>
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleRow}>
            <Ionicons name="medkit-outline" size={18} color="#93C5FD" />
            <Text style={styles.cardTitle}>{t("Medical History")}</Text>
          </View>
          <TouchableOpacity style={styles.ctaButton} onPress={() => router.push("/patient-profile")}>
            <Text style={styles.ctaText}>{needsMedicalHistory ? t("Complete") : t("Update")}</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.infoBlock}>
          <Text style={styles.rowTitle}>{t("Current medications")}</Text>
          <Text style={styles.rowSub}>{formatList(data.profile.medicalHistory.currentMedications, t("Not added yet"))}</Text>
        </View>
        <View style={styles.infoBlock}>
          <Text style={styles.rowTitle}>{t("Surgeries")}</Text>
          <Text style={styles.rowSub}>{formatList(data.profile.medicalHistory.surgeries, t("Not added yet"))}</Text>
        </View>
        <View style={styles.infoBlock}>
          <Text style={styles.rowTitle}>{t("Family history")}</Text>
          <Text style={styles.rowSub}>{formatList(data.profile.medicalHistory.familyHistory, t("Not added yet"))}</Text>
        </View>
        <View style={styles.rowItem}>
          <View>
            <Text style={styles.rowTitle}>{t("Smoking status")}</Text>
            <Text style={styles.rowSub}>{data.profile.medicalHistory.smokingStatus || t("Not added yet")}</Text>
          </View>
          <View>
            <Text style={styles.rowTitle}>{t("Medical status")}</Text>
            <Text style={styles.rowSub}>{needsMedicalHistory ? t("Incomplete") : t("Completed")}</Text>
          </View>
        </View>
        <View style={styles.infoBlock}>
          <Text style={styles.rowTitle}>{t("Additional notes")}</Text>
          <Text style={styles.rowSub}>{data.profile.medicalHistory.notes || t("No notes added yet")}</Text>
        </View>
      </Animated.View>

      <Animated.View style={[styles.card, styles.messageCard, { opacity: entranceAnim }]}>
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleRow}>
            <Ionicons name="chatbubble-ellipses-outline" size={18} color="#93C5FD" />
            <Text style={styles.cardTitle}>{t("Messages")}</Text>
          </View>
          <TouchableOpacity style={styles.ctaButton} onPress={() => router.push("/chat")}>
            <Text style={styles.ctaText}>{t("Open Chat")}</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.rowSub}>{t("Chat with your doctor in real time.")}</Text>
      </Animated.View>

      <Animated.View
        style={[
          styles.card,
          {
            opacity: chartAnim,
            transform: [
              {
                scale: chartAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.96, 1],
                }),
              },
            ],
          },
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleRow}>
            <Ionicons name="analytics-outline" size={18} color="#93C5FD" />
            <Text style={styles.cardTitle}>{t("Daily Progress")}</Text>
          </View>
          <View style={styles.progressBadge}>
            <Text style={styles.progressBadgeText}>{t(progressRangeLabels[progressRange])}</Text>
          </View>
        </View>
        <View style={styles.rangeTabs}>
          <TouchableOpacity
            style={[styles.rangeTab, progressRange === "week" && styles.rangeTabActive]}
            onPress={() => setProgressRange("week")}
          >
            <Text style={[styles.rangeTabText, progressRange === "week" && styles.rangeTabTextActive]}>{t("Week")}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.rangeTab, progressRange === "month" && styles.rangeTabActive]}
            onPress={() => setProgressRange("month")}
          >
            <Text style={[styles.rangeTabText, progressRange === "month" && styles.rangeTabTextActive]}>{t("Month")}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.rangeTab, progressRange === "all" && styles.rangeTabActive]}
            onPress={() => setProgressRange("all")}
          >
            <Text style={[styles.rangeTabText, progressRange === "all" && styles.rangeTabTextActive]}>{t("All")}</Text>
          </TouchableOpacity>
        </View>
        {sensorLoading ? (
          <Text style={styles.rowSub}>{t("Loading your daily progress...")}</Text>
        ) : visibleDailyProgress.length === 0 ? (
          <Text style={styles.rowSub}>
            {sensorError ?? t("No daily sensor readings yet. Your chart will appear once new readings are recorded.")}
          </Text>
        ) : (
          <>
            <Text style={styles.progressIntro}>
              {t("Follow your daily stability score to see how your walking pattern changes over time.")}
            </Text>
           
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <LineChart
                data={{
                  labels: visibleDailyProgress.map((item) => item.label),
                  datasets: [{ data: visibleDailyProgress.map((item) => item.stability) }],
                }}
                width={Math.max(chartWidth, visibleDailyProgress.length * 64)}
                height={220}
                chartConfig={themedPatientTrendChartConfig}
                fromZero
                yAxisSuffix="%"
                bezier
                style={styles.chart}
              />
            </ScrollView>
            <View style={styles.progressFooter}>
              <Text style={styles.rowSub}>
                {t("Latest reading day")}: {latestDailyProgress?.label ?? "--"} 
              </Text>
            </View>
          </>
        )}
      </Animated.View>

      <Animated.View style={[styles.card, styles.alertCard, { opacity: entranceAnim }]}>
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleRow}>
            <Ionicons name="notifications-outline" size={18} color={colors.danger} />
            <Text style={styles.cardTitle}>{t("Doctor Alerts")}</Text>
          </View>
          {unreadAlerts.length > 0 && (
            <View style={styles.alertBadge}>
              <Text style={styles.alertBadgeText}>{unreadAlerts.length} {t("New")}</Text>
            </View>
          )}
        </View>
        {data.alerts.length === 0 ? (
          <Text style={styles.rowSub}>{t("No alerts yet.")}</Text>
        ) : (
          data.alerts.map((alert) => {
            const isUnread = !alert.readAt;
            return (
              <TouchableOpacity
                key={alert.id}
                style={[styles.alertItem, isUnread ? styles.alertUnread : styles.alertRead]}
                onPress={() => {
                  if (isUnread) {
                    markAlertRead(alert.id);
                  }
                }}
              >
                <View style={styles.alertHeader}>
                  <Text style={styles.alertTitle}>{alert.title || t("Doctor Alert")}</Text>
                  <View style={[styles.alertLevel, alert.level === "urgent" ? styles.alertUrgent : styles.alertInfo]}>
                    <Text style={styles.alertLevelText}>{alert.level === "urgent" ? t("URGENT") : t("INFO")}</Text>
                  </View>
                </View>
                <Text style={styles.alertBody}>{alert.body}</Text>
                {isUnread && <Text style={styles.alertNew}>{t("NEW")}</Text>}
              </TouchableOpacity>
            );
          })
        )}
      </Animated.View>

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
              {t("Are you sure you want to leave the patient dashboard?")}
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

     

        

      

      {/* <View style={[styles.card, styles.emergencyCard]}>
        <Text style={styles.cardTitle}>Emergency</Text>
        <Text style={styles.emergencyText}>Blood: {data.profile.bloodType} | Allergy: {data.profile.allergy}</Text>
        <Text style={styles.emergencyText}>Emergency Contact: {data.profile.emergencyContact}</Text>
        <TouchableOpacity
          style={styles.emergencyBtn}
          onPress={() => Alert.alert("Emergency Profile", "Critical information is ready to share.")}
        >
          <Text style={styles.emergencyBtnText}>Share Emergency Card</Text>
        </TouchableOpacity>
      </View> */}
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
    fontSize: 16,
    textAlign: "center",
    marginTop: 10,
  },
  rtlText: {
    textAlign: "right",
    writingDirection: "rtl",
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
  heroHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  heroInfo: {
    flex: 1,
  },
  heroTag: {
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
  heroSub: {
    color: "#AAB7D4",
    marginTop: 8,
    fontSize: 13,
    lineHeight: 19,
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
  heroQuickInfo: {
    gap: 8,
    marginTop: 16,
  },
  heroChip: {
    minHeight: 38,
    borderRadius: 12,
    backgroundColor: "#111728",
    borderWidth: 1,
    borderColor: "#252E46",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 11,
  },
  heroChipText: {
    color: "#DCEBFF",
    fontSize: 12,
    fontWeight: "700",
    flex: 1,
  },
  heroActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 18,
  },
  primaryAction: {
    alignSelf: "flex-start",
    minHeight: 46,
    backgroundColor: "#CFFAFE",
    borderRadius: 14,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryActionText: {
    color: "#082032",
    fontSize: 13,
    fontWeight: "900",
  },
  secondaryAction: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: "#111A31",
    borderWidth: 1,
    borderColor: "#25385F",
    alignItems: "center",
    justifyContent: "center",
  },
  warningCard: {
    backgroundColor: "#231707",
    borderWidth: 1,
    borderColor: "#92400E",
    borderRadius: 20,
    padding: 14,
    gap: 8,
  },
  warningTitle: {
    color: "#FDE68A",
    fontWeight: "900",
    fontSize: 16,
  },
  warningBody: {
    color: "#FCD9A4",
    fontSize: 13,
    lineHeight: 20,
  },
  warningButton: {
    alignSelf: "flex-start",
    backgroundColor: "#FBBF24",
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  warningButtonText: {
    color: "#422006",
    fontWeight: "900",
    fontSize: 12,
  },
  kpiRow: {
    flexDirection: "row",
    gap: 8,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D8E6ED",
    borderRadius: 14,
    padding: 10,
  },
  kpiLabel: {
    color: "#486273",
    fontSize: 12,
  },
  kpiValue: {
    color: "#0B2533",
    marginTop: 5,
    fontWeight: "800",
    fontSize: 19,
  },
  card: {
    backgroundColor: "#080D1C",
    borderWidth: 1,
    borderColor: "#1D2742",
    borderRadius: 20,
    padding: 14,
    gap: 8,
    shadowColor: "#000000",
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 7 },
    elevation: 6,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: "#F8FAFC",
  },
  ctaButton: {
    backgroundColor: "#111A31",
    borderWidth: 1,
    borderColor: "#25385F",
    borderRadius: 14,
    paddingVertical: 7,
    paddingHorizontal: 12,
  },
  ctaText: {
    color: "#DCEBFF",
    fontWeight: "900",
    fontSize: 12,
  },
  messageCard: {
    borderColor: "#25385F",
  },
  progressBadge: {
    backgroundColor: "#10253A",
    borderWidth: 1,
    borderColor: "#2563EB",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  progressBadgeText: {
    color: "#93C5FD",
    fontWeight: "900",
    fontSize: 11,
  },
  progressIntro: {
    color: "#AAB7D4",
    fontSize: 13,
    lineHeight: 19,
  },
  rangeTabs: {
    flexDirection: "row",
    gap: 8,
  },
  rangeTab: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: "#111728",
    borderWidth: 1,
    borderColor: "#252E46",
  },
  rangeTabActive: {
    backgroundColor: "#CFFAFE",
    borderColor: "#67E8F9",
  },
  rangeTabText: {
    color: "#9CA8C1",
    fontWeight: "800",
    fontSize: 12,
  },
  rangeTabTextActive: {
    color: "#082032",
  },
  chart: {
    marginLeft: -20,
    borderRadius: 12,
  },
  progressFooter: {
    borderTopWidth: 1,
    borderTopColor: "#1D2742",
    paddingTop: 8,
  },
  progressPositive: {
    color: "#15803D",
  },
  progressNegative: {
    color: "#DC2626",
  },
  rowItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderRadius: 12,
    backgroundColor: "#111728",
    borderWidth: 1,
    borderColor: "#252E46",
    padding: 10,
    gap: 8,
  },
  rowTitle: {
    fontWeight: "800",
    color: "#DCEBFF",
    fontSize: 13,
    flexShrink: 1,
  },
  rowSub: {
    color: "#8D98AF",
    marginTop: 2,
    fontSize: 12,
    flexShrink: 1,
    lineHeight: 18,
  },
  infoBlock: {
    borderRadius: 12,
    backgroundColor: "#111728",
    borderWidth: 1,
    borderColor: "#252E46",
    padding: 10,
    gap: 2,
  },
  badge: {
    fontSize: 11,
    fontWeight: "800",
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 999,
    overflow: "hidden",
  },
  ok: {
    color: "#14532D",
    backgroundColor: "#DCFCE7",
  },
  pending: {
    color: "#854D0E",
    backgroundColor: "#FEF3C7",
  },
  trend: {
    color: "#0E7490",
    fontWeight: "700",
    fontSize: 12,
  },
  visitItem: {
    borderRadius: 12,
    backgroundColor: "#F7FBFD",
    padding: 10,
    gap: 2,
  },
  summaryText: {
    color: "#334E5C",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 2,
  },
  messageItem: {
    borderLeftWidth: 3,
    borderLeftColor: "#0891B2",
    backgroundColor: "#F7FBFD",
    borderRadius: 10,
    padding: 10,
  },
  alertCard: {
    borderColor: "#5B2634",
    backgroundColor: "#0E0A16",
    marginBottom: 40,
  },
  alertBadge: {
    backgroundColor: "#7F1D1D",
    borderWidth: 1,
    borderColor: "#F87171",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  alertBadgeText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 11,
  },
  alertItem: {
    borderRadius: 12,
    padding: 10,
    gap: 6,
  },
  alertUnread: {
    backgroundColor: "#2B1117",
    borderWidth: 1,
    borderColor: "#F87171",
  },
  alertRead: {
    backgroundColor: "#111728",
    borderWidth: 1,
    borderColor: "#252E46",
  },
  alertHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    
  },
  alertTitle: {
    fontWeight: "900",
    color: "#FEE2E2",
    flex: 1,
  },
  alertBody: {
    color: "#FECACA",
    fontSize: 12,
    lineHeight: 18,
  },
  alertLevel: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  alertUrgent: {
    backgroundColor: "#B91C1C",
  },
  alertInfo: {
    backgroundColor: "#2563EB",
  },
  alertLevelText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
  },
  alertNew: {
    alignSelf: "flex-start",
    backgroundColor: "#FEE2E2",
    color: "#7F1D1D",
    fontSize: 9,
    fontWeight: "800",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: "hidden",
  },
  emergencyCard: {
    borderColor: "#FECACA",
    backgroundColor: "#FFF7F7",
  },
  emergencyText: {
    color: "#7F1D1D",
    fontWeight: "700",
  },
  emergencyBtn: {
    marginTop: 8,
    backgroundColor: "#B91C1C",
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  emergencyBtnText: {
    color: "#FFFFFF",
    fontWeight: "800",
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
