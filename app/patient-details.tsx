
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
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
import { BarChart, LineChart, ProgressChart } from "react-native-chart-kit";
import { useLocalSearchParams } from "expo-router";
import { usePatientData, PatientData } from "../hooks/usePatientData";
import { useAppTheme } from "@/hooks/use-app-theme";
import { useThemedStyles } from "@/hooks/use-themed-styles";
import { useLanguage } from "@/hooks/use-language";
import { addDoc, collection, serverTimestamp, query, onSnapshot, orderBy, doc, getDoc } from "firebase/firestore";
import { auth, firestore } from "@/firebase";
import {
  ChatMessage,
  getOrCreateChat,
  loadUserProfile,
  markChatRead,
  resetUnreadCount,
  sendMessage as sendChatMessage,
  UserProfile,
} from "@/services/chat";
//==================================





const screenWidth = Dimensions.get("window").width;
const chartWidth = screenWidth - 60;


const avg = (nums: number[]) => (nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0);

const chartConfig = {
  backgroundGradientFrom: "#080D1C",
  backgroundGradientTo: "#080D1C",
  decimalPlaces: 0,
  color: (opacity = 1) => `rgba(96,165,250,${opacity})`,
  labelColor: (opacity = 1) => `rgba(170,183,212,${opacity})`,
  propsForDots: { r: "2.5", strokeWidth: "1", stroke: "#60A5FA" },
  propsForBackgroundLines: { stroke: "#1D2742" },
};


export default function PatientDetails() {
  const styles = useThemedStyles(baseStyles);
  const { colors } = useAppTheme();
  const { t, isArabic } = useLanguage();
  const { patientId } = useLocalSearchParams<{ patientId: string }>();
  const { data: readings, loading, error } = usePatientData(patientId ?? "");
  const [alertTitle, setAlertTitle] = useState("");
  const [alertBody, setAlertBody] = useState("");
  const [alertLevel, setAlertLevel] = useState<"urgent" | "info">("urgent");
  const [sending, setSending] = useState(false);
  //==================================
  const [patientInfo, setPatientInfo] = useState<any>(null);
  //===================================

  const parsedReadings = useMemo(() => readings, [readings]);
const [showMenu, setShowMenu] = useState(false);
const [activeSection, setActiveSection] = useState<"sensor" | "history" | "chat" | "alert">("sensor");
const slideAnim = useState(new Animated.Value(-250))[0]; 
const [activeLeg, setActiveLeg] = useState<"left" | "right">("left");
const fadeAnim = useRef(new Animated.Value(0)).current;
const sectionTranslateY = useRef(new Animated.Value(18)).current;
const cardScale = useRef(new Animated.Value(0.97)).current;
const themedChartConfig = useMemo(
  () => ({
    ...chartConfig,
    backgroundGradientFrom: colors.surface,
    backgroundGradientTo: colors.surface,
    color: (opacity = 1) => `rgba(37,99,235,${opacity})`,
    labelColor: (opacity = 1) => (colors.textMuted === "#8D98AF" ? `rgba(170,183,212,${opacity})` : `rgba(93,112,133,${opacity})`),
    propsForDots: { r: "2.5", strokeWidth: "1", stroke: colors.accent },
    propsForBackgroundLines: { stroke: colors.border },
  }),
  [colors]
);

//----chat per patient----
const currentUserId = auth.currentUser?.uid ?? "";
const [chatId, setChatId] = useState<string | null>(null);
const [messages, setMessages] = useState<ChatMessage[]>([]);
const [loadingChat, setLoadingChat] = useState(true);
const [chatError, setChatError] = useState<string | null>(null);
const [input, setInput] = useState("");
const chatScrollRef = useRef<ScrollView>(null);
 //==========================
 
  useEffect(() => {
  const initChat = async () => {
    if (!currentUserId || !patientId) {
      setLoadingChat(false);
      setChatError(t("Please sign in to open this chat."));
      return;
    }

    const linkedPatientUid =
      typeof patientInfo?.linkedUserUid === "string" ? patientInfo.linkedUserUid.trim() : "";

    if (!linkedPatientUid) {
      setChatId(null);
      setLoadingChat(false);
      setChatError(t("This patient is not linked to a chat account yet."));
      return;
    }

    try {
      setLoadingChat(true);
      setChatError(null);

      const doctorProfile = await loadUserProfile(currentUserId, auth.currentUser?.email);
      const patientProfile: UserProfile = {
        uid: linkedPatientUid,
        role: "patient",
        patientId,
        name: patientInfo?.name || `${t("Patient")} ${patientId}`,
        email: patientInfo?.email,
        doctorId: patientInfo?.doctorId,
      };

      const chat = await getOrCreateChat(doctorProfile, patientProfile);
      setChatId(chat.id);
    } catch (error) {
      console.log("Error initializing patient chat:", error);
      setChatError(t("Unable to open this patient chat right now."));
    } finally {
      setLoadingChat(false);
    }
  };

  initChat();
  
}, [currentUserId, patientId, patientInfo, t]);

useEffect(() => {
  if (!chatId) return;

  const q = query(
    collection(firestore, "chats", chatId, "messages"),
    orderBy("createdAt", "asc")
  );

  const unsubscribe = onSnapshot(
    q,
    (snapshot) => {
      setChatError(null);
      const msgs = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as any),
      })) as ChatMessage[];

      setMessages(msgs);
    },
    () => {
      setChatError(t("Unable to load old messages for this patient."));
    }
  );

  return unsubscribe;
  
}, [chatId, t]);

useEffect(() => {
  if (activeSection !== "chat" || !chatId || !currentUserId || !messages.length) return;
  const latest = messages[messages.length - 1];
  if (!latest || latest.senderId === currentUserId) return;

  Promise.all([markChatRead(chatId, currentUserId), resetUnreadCount(chatId, currentUserId)]).catch(() => null);
}, [activeSection, chatId, currentUserId, messages]);

useEffect(() => {
  fadeAnim.setValue(0);
  sectionTranslateY.setValue(18);
  cardScale.setValue(0.97);

  Animated.parallel([
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }),
    Animated.timing(sectionTranslateY, {
      toValue: 0,
      duration: 280,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }),
    Animated.spring(cardScale, {
      toValue: 1,
      friction: 7,
      tension: 60,
      useNativeDriver: true,
    }),
  ]).start();
}, [activeSection, cardScale, fadeAnim, sectionTranslateY]);

const handleSendMessage = async () => {
  if (!input.trim() || !chatId || !currentUserId) return;

  try {
    await sendChatMessage(chatId, currentUserId, input);
    setInput("");
  } catch (error) {
    console.log("Error sending patient message:", error);
    setChatError(t("Unable to send the message right now."));
  }
};

const patientDisplayName = patientInfo?.name || patientId || t("Patient");

const formatMessageTime = (createdAt?: any) => {
  const date = createdAt?.toDate?.();
  if (!date) return "";

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};
//==========================================
const toggleMenu = () => {
  if (showMenu) {
    Animated.timing(slideAnim, {
      toValue: -250,
      duration: 260,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start(() => setShowMenu(false));
  } else {
    setShowMenu(true);
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 260,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start();
  }
};

const handleMenuSelect = (section: "sensor" | "history" | "chat" | "alert") => {
  Keyboard.dismiss();
  setActiveSection(section);  
  setShowMenu(false);         
};


//===================================
  useEffect(() => {
  const fetchPatientInfo = async () => {
    if (!patientId) return;

    try {
      const docRef = doc(firestore, "patients", patientId);
      const snapshot = await getDoc(docRef);

      if (snapshot.exists()) {
        setPatientInfo(snapshot.data());
      } else {
        console.log("Patient not found");
      }
    } catch (error) {
      console.log("Error fetching patient:", error);
    }
  };

  fetchPatientInfo();
}, [patientId]);
//======================================

  const leftReadings = parsedReadings.filter((d) => d.leg === "left");
const rightReadings = parsedReadings.filter((d) => d.leg === "right");
const selectedReadings =
  activeLeg === "left" ? leftReadings : rightReadings;
const selectedLegLabel = activeLeg === "left" ? t("Left Leg") : t("Right Leg");
  if (loading) return <ActivityIndicator style={styles.center} size="large" />;
  if (error || !parsedReadings.length)
    return (
      <View style={styles.center}>
        <Text>{error ?? t("No data available for this patient.")}</Text>
      </View>
    );

  const abnormalRate = selectedReadings.length
    ? (selectedReadings.filter((d) => d.abnormal_fsr === "YES" || d.abnormal_imu === "YES").length /
        selectedReadings.length) *
      100
    : 0;

  const meanRoll = avg(selectedReadings.map((d) => Math.abs(d.roll)));
  const meanPitch = avg(selectedReadings.map((d) => Math.abs(d.pitch)));


  const rollScore = Math.min(100, meanRoll * 5);
  const pitchScore = Math.min(100, meanPitch * 4);


  const stabilityScore = Math.max(
  0,
  Math.round(100 - (abnormalRate * 0.5 + rollScore * 0.25 + pitchScore * 0.25))
);

  const phaseStance = selectedReadings.filter((d) => d.phase === "STANCE").length;
  const phaseSwing = selectedReadings.length - phaseStance;

  const labels = selectedReadings.map((_, i) => `${i + 1}`);
  const half = Math.floor(selectedReadings.length / 2);
  const early = selectedReadings.slice(0, half);
  const late = selectedReadings.slice(half);

  const risk = (arr: PatientData[]) => {
    if (!arr.length) return 0;
    const abnormal = arr.filter((d) => d.abnormal_fsr === "YES" || d.abnormal_imu === "YES").length / arr.length;
    const roll = avg(arr.map((d) => Math.abs(d.roll)));
    const pitch = avg(arr.map((d) => Math.abs(d.pitch)));
    return abnormal * 60 + roll / 4 + pitch / 3;
  };

  const improvement = early.length && late.length
    ? Math.round(((risk(early) - risk(late)) / Math.max(1, risk(early))) * 100)
    : 0;
  const progressImprove = Math.max(0, Math.min(1, (improvement + 100) / 200));

  const severity =
    stabilityScore < 40 || abnormalRate > 60
      ? "critical"
      : stabilityScore < 70 || abnormalRate > 30
      ? "warning"
      : "stable";

  const severityColor = severity === "critical" ? "#DC2626" : severity === "warning" ? "#D97706" : "#16A34A";

  const latest = selectedReadings[selectedReadings.length - 1];

  const summary =
    severity === "critical"
      ? t("High risk gait profile .. Frequent abnormal signals.")
      : severity === "warning"
      ? t("Moderate instability .. Needs close follow-up.")
      : t("Relatively stable profile.");

  const plan =
    severity === "critical"
      ? t("Escalate rehab intensity and evaluate fall-prevention urgently.")
      : severity === "warning"
      ? t("Continue supervised gait training and weekly review.")
      : t("Maintain current plan with periodic monitoring.");

  const sendAlert = async () => {
    if (!patientId) return;
    if (!alertTitle.trim() || !alertBody.trim()) {
      Alert.alert(t("Missing info"), t("Please add a title and message."));
      return;
    }
    try {
      setSending(true);
      const doctorProfile = auth.currentUser
        ? await loadUserProfile(auth.currentUser.uid, auth.currentUser.email)
        : null;
      await addDoc(collection(firestore, `patients/${patientId}/alerts`), {
        title: alertTitle.trim(),
        body: alertBody.trim(),
        level: alertLevel,
        createdAt: serverTimestamp(),
        readAt: null,
        doctorId: auth.currentUser?.uid ?? null,
        doctorName: doctorProfile?.name ?? auth.currentUser?.displayName ?? t("Doctor"),
      });
      setAlertTitle("");
      setAlertBody("");
      setAlertLevel("urgent");
      Alert.alert(t("Alert sent"), t("The patient will see this in their alerts."));
    } catch (err: any) {
      const message =
        err?.code === "permission-denied" || String(err?.message ?? "").includes("insufficient permissions")
          ? t("Firestore rules are blocking doctor alerts. Allow the assigned doctor to write patient alerts.")
          : err?.message ?? t("Failed to send alert.");
      Alert.alert(t("Error"), message);
    } finally {
      setSending(false);
    }
  };
  
 

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 80 : 24}
      enabled={Platform.OS === "ios" && (activeSection === "chat" || activeSection === "alert")}
    >
    <View style={styles.screen}>
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* ***************** */}
      <TouchableOpacity
  onPress={toggleMenu}
  style={styles.menuButton}>
  <Ionicons name="menu-outline" size={30} color={colors.text} />
</TouchableOpacity>

<Text style={[styles.title, isArabic && styles.rtlText]}>{patientId ?? t("Unknown Patient")}</Text>

     
<Animated.View
  style={{
    opacity: fadeAnim,
    transform: [
      { translateY: sectionTranslateY },
      { scale: cardScale },
    ],
  }}
>
{activeSection === "sensor" && (
  
  <>
    {/*Personal Details*/}
     <View style={[styles.card,styles.personalDetailsCard]}>
     <Text style={[styles.cardTitle,styles.heroTitle, isArabic && styles.rtlText]}>{t("Patient Details")}</Text>

  {!patientInfo ? (
    <Text style={styles.text}>{t("Loading...")}</Text>
  ) : (
    <>
      <Text style={[styles.text,styles.heroSub, isArabic && styles.rtlText]}><Text style={styles.textStrong}>{t("Name")}: </Text>{patientInfo.name}</Text>
      <Text style={[styles.text,styles.heroSub, isArabic && styles.rtlText]}><Text style={styles.textStrong}>{t("Age")}: </Text>{patientInfo.age}</Text>
      <Text style={[styles.text,styles.heroSub, isArabic && styles.rtlText]}><Text style={styles.textStrong}>{t("Gender")}: </Text>{t(patientInfo.gender)}</Text>
      <Text style={[styles.text,styles.heroSub, isArabic && styles.rtlText]}><Text style={styles.textStrong}>{t("Blood Type")}: </Text>{patientInfo.bloodType}</Text>
      <Text style={[styles.text,styles.heroSub, isArabic && styles.rtlText]}><Text style={styles.textStrong}>{t("Phone")}: </Text>{patientInfo.phone}</Text>
    </>
  )}
</View>
    <View style={styles.legToggleContainer}>
      <TouchableOpacity
        style={[styles.legButton, activeLeg === "left" && styles.legButtonActive]}
        onPress={() => setActiveLeg("left")}
      >
        <Text style={[styles.legButtonText, activeLeg === "left" && styles.legButtonTextActive]}>{t("Left Leg")}</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.legButton, activeLeg === "right" && styles.legButtonActive]}
        onPress={() => setActiveLeg("right")}
      >
        <Text style={[styles.legButtonText, activeLeg === "right" && styles.legButtonTextActive]}>{t("Right Leg")}</Text>
      </TouchableOpacity>
    </View>
    {/* ÙƒÙ„ Ø§Ù„Ù€ sensor data charts Ùˆ stats Ù‡Ù†Ø§ */}
    {selectedReadings.length ? (
      <>
          {/* KPI */}
      <View style={styles.kpiRow}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>{t("Stability")}</Text>
          <Text style={[styles.kpiValue, { color: severityColor }]}>{stabilityScore}%</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>{t("Abnormal")}</Text>
          <Text style={styles.kpiValue}>{Math.round(abnormalRate)}%</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>{t("Improvement")}</Text>
          <Text style={[styles.kpiValue, { color: improvement >= 0 ? "#16A34A" : "#DC2626" }]}>{improvement}%</Text>
        </View>
      </View>

      {/* Summary */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{selectedLegLabel} {t("Summary")}</Text>
        <Text style={styles.text}>{summary}</Text>
        <Text style={styles.text}>{t("Current detection")}: {latest?.detection ?? t("N/A")}</Text>
        <Text style={styles.text}>{t("Current phase")}: {latest?.phase ?? t("N/A")}</Text>
        <Text style={styles.text}>{t("Plan")}: {plan}</Text>
      </View>


      {/* Global Indicators */}     
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{selectedLegLabel} {t("Indicators")}</Text>
        <ProgressChart
          data={{
            labels: [t("Stability"), t("Normal"), t("Improvement")],
            data: [stabilityScore / 100, (100 - abnormalRate) / 100, progressImprove],
          }}
          width={chartWidth}
          height={180}
          strokeWidth={12}
          radius={34}
          chartConfig={{ ...themedChartConfig, color: (o = 1) => `rgba(14,165,233,${o})` }}
        />
      </View>
      

      {/* Gait phase */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{selectedLegLabel} {t("Gait Phase")}</Text>
        <BarChart
          data={{ labels: [t("STANCE"), t("SWING")], datasets: [{ data: [phaseStance, phaseSwing] }] }}
          width={chartWidth}
          height={220}
           yAxisLabel=""
           yAxisSuffix=""
          fromZero
          showValuesOnTopOfBars
          chartConfig={{ ...themedChartConfig, color: (o = 1) => `rgba(5,150,105,${o})` }}
        />
      </View>
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{selectedLegLabel} {t("FSR Trend")}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <LineChart
        data={{ labels, datasets: [{ data: selectedReadings.map((d) => d.fsr) }] }}
        width={chartWidth}
        height={230}
        chartConfig={{ ...themedChartConfig, color: (o = 1) => `rgba(37,99,235,${o})` }}
        bezier
      />
</ScrollView>
    </View>

    <View style={styles.card}>
      <Text style={styles.cardTitle}>{selectedLegLabel} {t("Pitch vs Roll")}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <LineChart
        data={{
          labels,
          datasets: [
            { data: selectedReadings.map((d) => d.pitch), color: (o = 1) => `rgba(14,165,233,${o})` },
            { data: selectedReadings.map((d) => d.roll), color: (o = 1) => `rgba(168,85,247,${o})` },
          ],
          legend: [t("Pitch"), t("Roll")],
        }}
        width={chartWidth}
        height={230}
        chartConfig={themedChartConfig}
        bezier
      />
    </ScrollView>
    </View>
      </>
    ) : (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{selectedLegLabel}</Text>
        <Text style={styles.text}>{t("No analysis available for this leg yet.")}</Text>
      </View>
    )}
  </>
)}

{activeSection === "history" && (
  <>
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{t("Medical History")}</Text>

      {!patientInfo?.medicalHistory ? (
        <Text style={styles.emptyText}>{t("No medical history available.")}</Text>
      ) : (
        <>
          <View style={styles.historyItem}>
            <Text style={styles.historyLabel}>{t("Chronic Diseases")}</Text>
            <View style={styles.chipsContainer}>
              {patientInfo.medicalHistory.chronicDiseases?.length ? (
                patientInfo.medicalHistory.chronicDiseases.map((item: string, index: number) => (
                  <Text key={index} style={styles.chip}>
                    {item}
                  </Text>
                ))
              ) : (
                <Text style={styles.emptyText}>{t("None")}</Text>
              )}
            </View>
          </View>

          <View style={styles.historyItem}>
            <Text style={styles.historyLabel}>{t("Allergies")}</Text>
            <View style={styles.chipsContainer}>
              {patientInfo.medicalHistory.allergies?.length ? (
                patientInfo.medicalHistory.allergies.map((item: string, index: number) => (
                  <Text key={index} style={styles.chip}>
                    {item}
                  </Text>
                ))
              ) : (
                <Text style={styles.emptyText}>{t("None")}</Text>
              )}
            </View>
          </View>

          <View style={styles.historyItem}>
            <Text style={styles.historyLabel}>{t("Medications")}</Text>
            <View style={styles.chipsContainer}>
              {patientInfo.medicalHistory.currentMedications?.length ? (
                patientInfo.medicalHistory.currentMedications.map((item: string, index: number) => (
                  <Text key={index} style={styles.chip}>
                    {item}
                  </Text>
                ))
              ) : (
                <Text style={styles.emptyText}>{t("None")}</Text>
              )}
            </View>
          </View>

          <View style={styles.historyItem}>
            <Text style={styles.historyLabel}>{t("Surgeries")}</Text>
            <View style={styles.chipsContainer}>
              {patientInfo.medicalHistory.surgeries?.length ? (
                patientInfo.medicalHistory.surgeries.map((item: string, index: number) => (
                  <Text key={index} style={styles.chip}>
                    {item}
                  </Text>
                ))
              ) : (
                <Text style={styles.emptyText}>{t("None")}</Text>
              )}
            </View>
          </View>

          <View style={styles.historyItem}>
            <Text style={styles.historyLabel}>{t("Family History")}</Text>
            <View style={styles.chipsContainer}>
              {patientInfo.medicalHistory.familyHistory?.length ? (
                patientInfo.medicalHistory.familyHistory.map((item: string, index: number) => (
                  <Text key={index} style={styles.chip}>
                    {item}
                  </Text>
                ))
              ) : (
                <Text style={styles.emptyText}>{t("None")}</Text>
              )}
            </View>
          </View>

          <View style={styles.historyItem}>
            <Text style={styles.historyLabel}>{t("Smoking Status")}</Text>
            <Text style={styles.valueText}>
              {patientInfo.medicalHistory.smokingStatus ? t(patientInfo.medicalHistory.smokingStatus) : t("Not specified")}
            </Text>
          </View>

          <View style={[styles.historyItem, styles.historyItemLast]}>
            <Text style={styles.historyLabel}>{t("Notes")}</Text>
            <Text style={styles.valueText}>
              {patientInfo.medicalHistory.notes || t("No notes")}
            </Text>
          </View>
        </>
      )}
    </View>
  </>
)}

{activeSection === "chat" && (
  <View style={styles.chatPanel}>
    <View style={styles.chatHeader}>
      <View style={styles.chatAvatar}>
        <Text style={styles.chatAvatarText}>{String(patientDisplayName).slice(0, 1).toUpperCase()}</Text>
      </View>
      <View style={styles.chatHeaderText}>
        <Text style={styles.chatHeaderTitle}>{patientDisplayName}</Text>
        <Text style={styles.chatHeaderSubtitle}>{t("Patient conversation")}</Text>
      </View>
    </View>

    {loadingChat ? (
      <View style={styles.chatState}>
        <ActivityIndicator color="#2563EB" />
        <Text style={styles.chatStatusText}>{t("Loading chat...")}</Text>
      </View>
    ) : chatError ? (
      <View style={styles.chatState}>
        <Text style={styles.chatErrorTitle}>{t("Chat unavailable")}</Text>
        <Text style={styles.chatStatusText}>{chatError}</Text>
      </View>
    ) : (
      <>
        <ScrollView
          ref={chatScrollRef}
          style={styles.messagesList}
          contentContainerStyle={styles.messagesContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => chatScrollRef.current?.scrollToEnd({ animated: true })}
        >
          {messages.map((msg) => (
            <View key={msg.id} style={styles.messageRow}>
              {msg.senderId !== currentUserId && (
                <View style={styles.messageMiniAvatar}>
                  <Text style={styles.messageMiniAvatarText}>
                    {String(patientDisplayName).slice(0, 1).toUpperCase()}
                  </Text>
                </View>
              )}
            <View
              style={[
                styles.messageBubble,
                msg.senderId === currentUserId ? styles.messageBubbleMine : styles.messageBubblePatient,
              ]}
            >
              <Text
                style={[
                  styles.messageText,
                  msg.senderId === currentUserId ? styles.messageTextMine : styles.messageTextPatient,
                ]}
              >
                {msg.text}
              </Text>
              {!!formatMessageTime(msg.createdAt) && (
                <Text
                  style={[
                    styles.messageTime,
                    msg.senderId === currentUserId ? styles.messageTimeMine : styles.messageTimePatient,
                  ]}
                >
                  {formatMessageTime(msg.createdAt)}
                </Text>
              )}
            </View>
            </View>
          ))}
          {messages.length === 0 && (
            <View style={styles.emptyChatBox}>
              <Text style={styles.emptyChatTitle}>{t("No messages yet")}</Text>
              <Text style={styles.emptyChatText}>{t("Start the conversation with this patient.")}</Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.chatComposer}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={t("Write a message...")}
            placeholderTextColor="#94A3B8"
            style={styles.chatInput}
            multiline
          />

          <TouchableOpacity
            onPress={handleSendMessage}
            style={[styles.sendButton, !input.trim() && styles.sendButtonDisabled]}
            disabled={!input.trim()}
          >
            <Text style={styles.sendButtonText}>{t("Send")}</Text>
          </TouchableOpacity>
        </View>
      </>
    )}
  </View>
)}
{activeSection === "alert" && (
  <>
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{t("Send important instructions")}</Text>
      <View style={[styles.card, styles.alertComposer]}>
        <Text style={styles.cardTitle}>{t("Send Alert")}</Text>
        <TextInput
          style={styles.alertInput}
          placeholder={t("Alert title")}
          placeholderTextColor={colors.textMuted}
          value={alertTitle}
          onChangeText={setAlertTitle}
        />
        <TextInput
          style={[styles.alertInput, styles.alertTextArea]}
          placeholder={t("Alert message")}
          placeholderTextColor={colors.textMuted}
          value={alertBody}
          onChangeText={setAlertBody}
          multiline
        />
        <View style={styles.alertLevelRow}>
          <TouchableOpacity
            style={[styles.alertLevelBtn, alertLevel === "urgent" ? styles.alertLevelUrgent : styles.alertLevelGhost]}
            onPress={() => setAlertLevel("urgent")}
          >
            <Text style={[styles.alertLevelBtnText, alertLevel !== "urgent" && styles.alertLevelGhostText]}>{t("Urgent")}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.alertLevelBtn, alertLevel === "info" ? styles.alertLevelInfo : styles.alertLevelGhost]}
            onPress={() => setAlertLevel("info")}
          >
            <Text style={[styles.alertLevelBtnText, alertLevel !== "info" && styles.alertLevelGhostText]}>{t("Info")}</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={styles.alertSendBtn} onPress={sendAlert} disabled={sending}>
          <Text style={styles.alertSendText}>{sending ? t("Sending...") : t("Send Alert")}</Text>
        </TouchableOpacity>
      </View>
    </View>
  </>
  
)}
</Animated.View>
{/* ***************** */}
      

      


    </ScrollView>
    {showMenu && (
  <>
    <Pressable
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: colors.overlay,
      }}
      onPress={() => setShowMenu(false)}
    />

    <Animated.View
  style={[styles.menuSheet, {
    opacity: slideAnim.interpolate({
      inputRange: [-250, 0],
      outputRange: [0, 1],
    }),
    transform: [
      { translateX: slideAnim },
      {
        scale: slideAnim.interpolate({
          inputRange: [-250, 0],
          outputRange: [0.96, 1],
        }),
      },
    ],
  }]}
>
  <TouchableOpacity onPress={() => handleMenuSelect("sensor")}>
    <Text style={[styles.menuItemText, activeSection === "sensor" && styles.menuItemTextActive]}>{t("Sensor Data")}</Text>
  </TouchableOpacity>

  <TouchableOpacity onPress={() => handleMenuSelect("history")}>
    <Text style={[styles.menuItemText, activeSection === "history" && styles.menuItemTextActive]}>{t("Medical History")}</Text>
  </TouchableOpacity>

  <TouchableOpacity onPress={() => handleMenuSelect("chat")}>
    <Text style={[styles.menuItemText, activeSection === "chat" && styles.menuItemTextActive]}>{t("Chat")}</Text>
  </TouchableOpacity>

  <TouchableOpacity onPress={() => handleMenuSelect("alert")}>
    <Text style={[styles.menuItemText, activeSection === "alert" && styles.menuItemTextActive]}>{t("Alert")}</Text>
  </TouchableOpacity>
</Animated.View>
  </>
)}
</View>
    </KeyboardAvoidingView>
  );
}

const baseStyles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#111827",
  },
  container: { flex: 1, backgroundColor: "#111827", paddingTop: 28 },
  content: { flexGrow: 1, padding: 18, paddingBottom: 42, backgroundColor: "#111827" },
  menuButton: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: "#080D1C",
    borderWidth: 1,
    borderColor: "#1D2742",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
    marginBottom: 12,
  },
  menuSheet: {
    position: "absolute",
    left: 12,
    top: 70,
    width: 248,
    backgroundColor: "#080D1C",
    padding: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#1D2742",
    shadowColor: "#000000",
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  menuItemText: {
    minHeight: 42,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: "#DCEBFF",
    fontWeight: "800",
    overflow: "hidden",
  },
  menuItemTextActive: {
    backgroundColor: "#CFFAFE",
    color: "#082032",
  },
  title: { fontSize: 28, fontWeight: "900", marginBottom: 18, color: "#F8FAFC" },
  card: {
    backgroundColor: "#080D1C",
    borderRadius: 20,
    padding: 15,
    marginBottom: 14,
    width: "100%",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#1D2742",
  },
  cardTitle: { fontSize: 18, fontWeight: "900", marginBottom: 10, color: "#F8FAFC" },
  personalDetailsCard:{backgroundColor: "#080D1C", borderColor: "#25385F"},
  kpiRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  kpiCard: { flex: 1, backgroundColor: "#111728", borderRadius: 14, padding: 12, borderWidth: 1, borderColor: "#252E46" },
  kpiLabel: { fontSize: 12, color: "#8D98AF", fontWeight: "700" },
  kpiValue: { fontSize: 22, fontWeight: "900", marginTop: 4, color: "#F8FAFC" },
  textStrong: { fontWeight: "800", marginBottom: 6, color: "#DCEBFF" },
  text: { fontSize: 14, marginBottom: 4, color: "#AAB7D4", lineHeight: 20 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#111827" },
  rtlText: {
    textAlign: "right",
    writingDirection: "rtl",
  },
  heroTag: {
    color: "#67E8F9",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  heroTitle: {
    color: "#F8FAFC",
    fontSize: 28,
    fontWeight: "800",
    marginTop: 5,
  },
  heroSub: {
    color: "#AAB7D4",
    marginTop: 4,
    fontSize: 13,
  },
  alertComposer: {
    borderWidth: 1,
    borderColor: "#5B2634",
    backgroundColor: "#171021",
  },
  alertInput: {
    borderWidth: 1,
    borderColor: "#252E46",
    backgroundColor: "#111728",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    marginBottom: 8,
    color: "#F8FAFC",
  },
  alertTextArea: {
    minHeight: 80,
    textAlignVertical: "top",
  },
  alertLevelRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  alertLevelBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: "center",
  },
  alertLevelUrgent: {
    backgroundColor: "#DC2626",
  },
  alertLevelInfo: {
    backgroundColor: "#2563EB",
  },
  alertLevelGhost: {
    backgroundColor: "#111728",
    borderWidth: 1,
    borderColor: "#252E46",
  },
  alertLevelBtnText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  alertLevelGhostText: {
    color: "#DCEBFF",
  },
  alertSendBtn: {
    backgroundColor: "#3B82F6",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  alertSendText: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
  legToggleContainer: {
  flexDirection: "row",
  justifyContent: "center",
  marginVertical: 10,
  gap: 10,
},

legButton: {
  paddingVertical: 8,
  paddingHorizontal: 20,
  borderRadius: 14,
  backgroundColor: "#111728",
  borderWidth: 1,
  borderColor: "#252E46",
},

legButtonActive: {
  backgroundColor: "#CFFAFE",
  borderColor: "#67E8F9",
},

legButtonText: {
  color: "#9CA8C1",
  fontWeight: "800",
},
legButtonTextActive: {
  color: "#082032",
},
chatStatusText: {
  color: "#64748B",
  fontSize: 13,
  textAlign: "center",
  marginVertical: 12,
},
chatPanel: {
  backgroundColor: "#080D1C",
  borderRadius: 20,
  borderWidth: 1,
  borderColor: "#1D2742",
  overflow: "hidden",
  minHeight: 520,
  marginBottom: 14,
},
chatHeader: {
  flexDirection: "row",
  alignItems: "center",
  gap: 10,
  backgroundColor: "#080D1C",
  borderBottomWidth: 1,
  borderBottomColor: "#1D2742",
  paddingHorizontal: 14,
  paddingVertical: 12,
},
chatAvatar: {
  width: 42,
  height: 42,
  borderRadius: 21,
  backgroundColor: "#111A31",
  borderWidth: 1,
  borderColor: "#25385F",
  alignItems: "center",
  justifyContent: "center",
},
chatAvatarText: {
  color: "#DCEBFF",
  fontSize: 17,
  fontWeight: "800",
},
chatHeaderText: {
  flex: 1,
},
chatHeaderTitle: {
  color: "#F8FAFC",
  fontSize: 16,
  fontWeight: "800",
},
chatHeaderSubtitle: {
  color: "#8D98AF",
  fontSize: 12,
  marginTop: 2,
},
chatState: {
  minHeight: 360,
  alignItems: "center",
  justifyContent: "center",
  padding: 24,
},
chatErrorTitle: {
  color: "#991B1B",
  fontSize: 15,
  fontWeight: "800",
  marginBottom: 4,
},
messagesList: {
  height: 360,
},
messagesContent: {
  paddingHorizontal: 12,
  paddingVertical: 14,
  flexGrow: 1,
},
messageRow: {
  flexDirection: "row",
  alignItems: "flex-end",
  marginBottom: 10,
},
messageMiniAvatar: {
  width: 26,
  height: 26,
  borderRadius: 13,
  backgroundColor: "#111A31",
  borderWidth: 1,
  borderColor: "#25385F",
  alignItems: "center",
  justifyContent: "center",
  marginRight: 6,
},
messageMiniAvatarText: {
  color: "#DCEBFF",
  fontSize: 11,
  fontWeight: "800",
},
messageBubble: {
  maxWidth: "78%",
  paddingHorizontal: 12,
  paddingVertical: 9,
  borderRadius: 8,
},
messageBubbleMine: {
  marginLeft: "auto",
  backgroundColor: "#3B82F6",
  borderBottomRightRadius: 2,
},
messageBubblePatient: {
  backgroundColor: "#111728",
  borderWidth: 1,
  borderColor: "#252E46",
  borderBottomLeftRadius: 2,
},
messageText: {
  fontSize: 14,
  lineHeight: 20,
},
messageTextMine: {
  color: "#FFFFFF",
},
messageTextPatient: {
  color: "#F8FAFC",
},
messageTime: {
  alignSelf: "flex-end",
  fontSize: 10,
  marginTop: 5,
},
messageTimeMine: {
  color: "#BFDBFE",
},
messageTimePatient: {
  color: "#94A3B8",
},
emptyChatBox: {
  flex: 1,
  alignItems: "center",
  justifyContent: "center",
  padding: 24,
},
emptyChatTitle: {
  color: "#F8FAFC",
  fontSize: 16,
  fontWeight: "800",
  marginBottom: 4,
},
emptyChatText: {
  color: "#9CA8C1",
  fontSize: 13,
  textAlign: "center",
},
chatComposer: {
  flexDirection: "row",
  alignItems: "flex-end",
  gap: 8,
  backgroundColor: "#080D1C",
  borderTopWidth: 1,
  borderTopColor: "#1D2742",
  padding: 10,
},
chatInput: {
  flex: 1,
  maxHeight: 96,
  minHeight: 42,
  borderWidth: 1,
  borderColor: "#252E46",
  backgroundColor: "#111728",
  borderRadius: 8,
  paddingHorizontal: 12,
  paddingVertical: 10,
  color: "#F8FAFC",
  fontSize: 14,
  textAlignVertical: "top",
},
sendButton: {
  minHeight: 42,
  paddingHorizontal: 14,
  borderRadius: 8,
  backgroundColor: "#3B82F6",
  alignItems: "center",
  justifyContent: "center",
},
sendButtonDisabled: {
  backgroundColor: "#94A3B8",
},
sendButtonText: {
  color: "#FFFFFF",
  fontWeight: "800",
  fontSize: 13,
},
historyItem: {
  marginBottom: 12,
  paddingBottom: 10,
  borderBottomWidth: 1,
  borderBottomColor: "#1D2742",
},
historyItemLast: {
  marginBottom: 0,
  paddingBottom: 0,
  borderBottomWidth: 0,
},
historyLabel: {
  fontSize: 13,
  fontWeight: "800",
  color: "#F8FAFC",
  marginBottom: 6,
},
chipsContainer: {
  flexDirection: "row",
  flexWrap: "wrap",
},
chip: {
  backgroundColor: "#111A31",
  color: "#DCEBFF",
  borderWidth: 1,
  borderColor: "#25385F",
  paddingHorizontal: 10,
  paddingVertical: 4,
  borderRadius: 20,
  fontSize: 12,
  fontWeight: "600",
  marginRight: 6,
  marginBottom: 6,
},
valueText: {
  fontSize: 14,
  color: "#AAB7D4",
},
emptyText: {
  fontSize: 13,
  color: "#8D98AF",
  fontStyle: "italic",
},

});
