import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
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
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { auth, firestore } from "@/firebase";
import {
  ChatThread,
  UserProfile,
  getOrCreateChat,
  loadAssignedDoctorProfile,
  loadAssignedPatientsForDoctor,
  loadUserProfile,
} from "@/services/chat";

const getInitial = (value?: string) => (value?.trim()?.slice(0, 1)?.toUpperCase() || "S");

export default function ChatIndex() {
  const styles = useThemedStyles(baseStyles);
  const { t } = useLanguage();
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [assignedDoctor, setAssignedDoctor] = useState<UserProfile | null>(null);
  const [assignedPatients, setAssignedPatients] = useState<UserProfile[]>([]);
  const [chats, setChats] = useState<ChatThread[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) {
      setError(t("Please sign in to use chat."));
      setLoading(false);
      return;
    }

    loadUserProfile(user.uid, user.email)
      .then((data) => {
        setProfile(data);
      })
      .catch(() => {
        setError(t("Failed to load profile."));
      })
      .finally(() => setLoading(false));
  }, [t]);

  useEffect(() => {
    if (!profile?.uid) return;
    const q = query(collection(firestore, "chats"), where("members", "array-contains", profile.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const items = snap.docs.map((docSnap) => {
          return { id: docSnap.id, ...(docSnap.data() as any) } as ChatThread;
        });
        items.sort((a, b) => {
          const aTime = a.updatedAt?.toMillis?.() ?? a.lastMessageAt?.toMillis?.() ?? 0;
          const bTime = b.updatedAt?.toMillis?.() ?? b.lastMessageAt?.toMillis?.() ?? 0;
          return bTime - aTime;
        });
        setChats(items);
      },
      () => {
        setError(t("Unable to load chats. Please check Firestore rules."));
      }
    );

    return () => unsub();
  }, [profile?.uid, t]);

  useEffect(() => {
    if (!profile) return;
    if (profile.role === "patient") {
      const loadDoctor = async () => {
        const doctor = await loadAssignedDoctorProfile(profile);
        setAssignedDoctor(doctor);
      };

      loadDoctor().catch(() => setAssignedDoctor(null));
      return;
    }

    if (profile.role === "doctor") {
      const loadPatients = async () => {
        const patients = await loadAssignedPatientsForDoctor(profile);
        setAssignedPatients(patients);
      };

      loadPatients().catch(() => setAssignedPatients([]));
    }
  }, [profile]);

  const openChatWithDoctor = async (doctor: UserProfile) => {
    if (!profile?.uid) return;
    setBusyId(doctor.uid);
    try {
      const chat = await getOrCreateChat(profile, doctor);
      router.push(`/chat/${chat.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const openChatWithPatient = async (patient: UserProfile) => {
    if (!profile?.uid) return;
    setBusyId(patient.uid);
    try {
      const chat = await getOrCreateChat(profile, patient);
      router.push(`/chat/${chat.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const chatByOtherUserId = useMemo(() => {
    const map: Record<string, ChatThread> = {};
    chats.forEach((chat) => {
      const otherId = chat.members?.find((id) => id !== profile?.uid);
      const hasMessage = Boolean(chat.lastMessage?.trim());
      if (otherId && (!map[otherId] || hasMessage)) {
        map[otherId] = chat;
      }
    });
    return map;
  }, [chats, profile?.uid]);

  const doctorPatientChats = useMemo(() => {
    if (profile?.role !== "doctor") return [];

    return assignedPatients.map((patient) => {
      const existingChat = chatByOtherUserId[patient.uid];
      const lastRead = existingChat?.lastReadAt?.[profile.uid]?.toMillis?.() ?? 0;
      const lastMessageAt = existingChat?.lastMessageAt?.toMillis?.() ?? 0;
      const unreadCount = existingChat?.unreadCount?.[profile.uid] ?? 0;
      const displayCount = unreadCount > 0 ? unreadCount : lastMessageAt > lastRead ? 1 : 0;
      const hasConversation = Boolean(existingChat?.lastMessage?.trim());

      return {
        patient,
        existingChat,
        displayCount,
        hasConversation,
      };
    });
  }, [assignedPatients, chatByOtherUserId, profile]);

  const activeDoctorChats = useMemo(
    () => doctorPatientChats.filter((item) => item.hasConversation),
    [doctorPatientChats]
  );

  const emptyDoctorChats = useMemo(
    () => doctorPatientChats.filter((item) => !item.hasConversation),
    [doctorPatientChats]
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#60A5FA" />
        <Text style={styles.centerText}>{t("Loading chats...")}</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <View style={styles.centerIcon}>
          <Ionicons name="alert-circle-outline" size={28} color="#FCA5A5" />
        </View>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.backgroundGlowTop} />
      <View style={styles.backgroundGlowBottom} />

      <View style={styles.heroCard}>
        <View style={styles.heroHeader}>
          <View>
            <Text style={styles.heroEyebrow}>{t("StepCare Chat")}</Text>
            <Text style={styles.title}>{t("Messages")}</Text>
          </View>
          <View style={styles.heroIcon}>
            <Ionicons name="chatbubble-ellipses-outline" size={22} color="#DCEBFF" />
          </View>
        </View>
        <Text style={styles.heroSubtitle}>
          {t("Keep doctor and patient conversations close to the monitoring flow.")}
        </Text>
      </View>

      {profile?.role === "patient" && (
        <>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t("Assigned doctor")}</Text>
          </View>
          {!assignedDoctor ? (
            <View style={styles.emptyCard}>
              <Ionicons name="medical-outline" size={22} color="#7EA6F7" />
              <Text style={styles.emptyTitle}>{t("No assigned doctor")}</Text>
              <Text style={styles.emptyText}>{t("No assigned doctor found for this patient.")}</Text>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.doctorCard}
              onPress={() => openChatWithDoctor(assignedDoctor)}
              disabled={busyId === assignedDoctor.uid}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{getInitial(assignedDoctor.name || assignedDoctor.doctorId)}</Text>
              </View>
              <View style={styles.chatBody}>
                <Text style={styles.chatTitle} numberOfLines={1}>{assignedDoctor.name || assignedDoctor.doctorId || t("Doctor")}</Text>
                <Text style={styles.chatSubtitle} numberOfLines={1}>
                  {assignedDoctor.email || assignedDoctor.doctorId || t("Assigned doctor")}
                </Text>
              </View>
              <View style={styles.actionPill}>
                {busyId === assignedDoctor.uid ? (
                  <ActivityIndicator size="small" color="#082032" />
                ) : (
                  <Ionicons name="send-outline" size={15} color="#082032" />
                )}
                <Text style={styles.actionPillText}>{busyId === assignedDoctor.uid ? t("Starting") : t("Chat")}</Text>
              </View>
            </TouchableOpacity>
          )}
        </>
      )}

      {profile?.role === "doctor" && (
        <>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t("Patient chats")}</Text>
            <Text style={styles.sectionMeta}>{assignedPatients.length} {t("linked")}</Text>
          </View>
          {assignedPatients.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="people-outline" size={22} color="#7EA6F7" />
              <Text style={styles.emptyTitle}>{t("No linked patients")}</Text>
              <Text style={styles.emptyText}>{t("No linked patients found for this doctor.")}</Text>
            </View>
          ) : (
            <>
              <Text style={styles.subSectionTitle}>{t("With conversation")}</Text>
              {activeDoctorChats.length === 0 ? (
                <View style={styles.emptyCardCompact}>
                  <Text style={styles.emptyText}>{t("No patient conversations yet.")}</Text>
                </View>
              ) : (
                activeDoctorChats.map(({ patient, existingChat, displayCount }) => (
                  <TouchableOpacity
                    key={patient.uid}
                    style={styles.doctorCard}
                    onPress={() => openChatWithPatient(patient)}
                    disabled={busyId === patient.uid}
                  >
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>{getInitial(patient.name || patient.patientId)}</Text>
                    </View>
                    <View style={styles.patientInfo}>
                      <Text style={styles.chatTitle} numberOfLines={1}>{patient.name || patient.patientId || t("Patient")}</Text>
                      <Text style={styles.chatSubtitle} numberOfLines={1}>
                        {existingChat?.lastMessage || patient.patientId || patient.email || t("Open chat")}
                      </Text>
                    </View>
                    <View style={styles.chatMeta}>
                      {displayCount > 0 && <Text style={styles.unreadBadge}>{displayCount}</Text>}
                      <View style={styles.arrowCircle}>
                        {busyId === patient.uid ? (
                          <ActivityIndicator size="small" color="#DCEBFF" />
                        ) : (
                          <Ionicons name="arrow-forward" size={16} color="#DCEBFF" />
                        )}
                      </View>
                    </View>
                  </TouchableOpacity>
                ))
              )}

              <Text style={styles.subSectionTitle}>{t("No conversation yet")}</Text>
              {emptyDoctorChats.length === 0 ? (
                <View style={styles.emptyCardCompact}>
                  <Text style={styles.emptyText}>{t("All linked patients already have chats.")}</Text>
                </View>
              ) : (
                emptyDoctorChats.map(({ patient }) => (
                  <TouchableOpacity
                    key={patient.uid}
                    style={styles.doctorCard}
                    onPress={() => openChatWithPatient(patient)}
                    disabled={busyId === patient.uid}
                  >
                    <View style={styles.avatarMuted}>
                      <Text style={styles.avatarText}>{getInitial(patient.name || patient.patientId)}</Text>
                    </View>
                    <View style={styles.patientInfo}>
                      <Text style={styles.chatTitle} numberOfLines={1}>{patient.name || patient.patientId || t("Patient")}</Text>
                      <Text style={styles.chatSubtitle} numberOfLines={1}>
                        {patient.patientId || patient.email || t("Start a new conversation")}
                      </Text>
                    </View>
                    <View style={styles.actionPill}>
                      {busyId === patient.uid ? (
                        <ActivityIndicator size="small" color="#082032" />
                      ) : (
                        <Ionicons name="chatbubble-outline" size={15} color="#082032" />
                      )}
                      <Text style={styles.actionPillText}>{busyId === patient.uid ? t("Opening") : t("Message")}</Text>
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </>
          )}
        </>
      )}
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
    paddingTop: 26,
    paddingBottom: 34,
    overflow: "hidden",
  },
  backgroundGlowTop: {
    position: "absolute",
    top: 18,
    right: -80,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: "#1E3A8A",
    opacity: 0.35,
  },
  backgroundGlowBottom: {
    position: "absolute",
    left: -100,
    bottom: 70,
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: "#2563EB",
    opacity: 0.18,
  },
  heroCard: {
    backgroundColor: "#080D1C",
    borderWidth: 1,
    borderColor: "#1D2742",
    borderRadius: 24,
    padding: 18,
    marginBottom: 20,
    shadowColor: "#3B82F6",
    shadowOpacity: 0.22,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 16 },
    elevation: 12,
  },
  heroHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  heroEyebrow: {
    color: "#7EA6F7",
    fontSize: 12,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  title: {
    color: "#F8FAFC",
    fontSize: 30,
    fontWeight: "900",
    marginTop: 4,
  },
  heroIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#111A31",
    borderWidth: 1,
    borderColor: "#25385F",
    alignItems: "center",
    justifyContent: "center",
  },
  heroSubtitle: {
    color: "#AAB7D4",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
    marginBottom: 10,
  },
  sectionTitle: {
    color: "#F8FAFC",
    fontSize: 17,
    fontWeight: "900",
  },
  sectionMeta: {
    color: "#8D98AF",
    fontSize: 12,
    fontWeight: "700",
  },
  subSectionTitle: {
    marginTop: 12,
    marginBottom: 8,
    fontSize: 13,
    fontWeight: "900",
    color: "#93C5FD",
    textTransform: "uppercase",
  },
  chatCard: {
    backgroundColor: "#080D1C",
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: "#1D2742",
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    shadowColor: "#000000",
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 7 },
    elevation: 6,
  },
  doctorCard: {
    backgroundColor: "#080D1C",
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: "#1D2742",
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#123B88",
    borderWidth: 1,
    borderColor: "#60A5FA",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  avatarMuted: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#111A31",
    borderWidth: 1,
    borderColor: "#25385F",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  avatarText: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "900",
  },
  chatBody: {
    flex: 1,
    paddingRight: 10,
  },
  patientInfo: {
    flex: 1,
    paddingRight: 10,
  },
  chatTitle: {
    color: "#F8FAFC",
    fontSize: 15,
    fontWeight: "900",
  },
  chatSubtitle: {
    marginTop: 4,
    fontSize: 12,
    color: "#8D98AF",
  },
  chatMeta: {
    alignItems: "flex-end",
    gap: 6,
  },
  unreadBadge: {
    backgroundColor: "#EF4444",
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: "hidden",
  },
  arrowCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#111A31",
    borderWidth: 1,
    borderColor: "#25385F",
    alignItems: "center",
    justifyContent: "center",
  },
  actionPill: {
    minHeight: 36,
    borderRadius: 18,
    backgroundColor: "#CFFAFE",
    borderWidth: 1,
    borderColor: "#67E8F9",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12,
  },
  actionPillText: {
    color: "#082032",
    fontSize: 12,
    fontWeight: "900",
  },
  emptyCard: {
    backgroundColor: "#080D1C",
    borderWidth: 1,
    borderColor: "#1D2742",
    borderRadius: 20,
    padding: 18,
    alignItems: "center",
    marginBottom: 12,
  },
  emptyCardCompact: {
    backgroundColor: "#080D1C",
    borderWidth: 1,
    borderColor: "#1D2742",
    borderRadius: 16,
    padding: 12,
    marginBottom: 8,
  },
  emptyTitle: {
    color: "#F8FAFC",
    fontSize: 15,
    fontWeight: "900",
    marginTop: 8,
    marginBottom: 4,
  },
  emptyText: {
    color: "#8D98AF",
    fontSize: 13,
    textAlign: "center",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#111827",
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
    marginTop: 10,
    color: "#AAB7D4",
  },
  errorText: {
    color: "#FCA5A5",
    fontSize: 14,
    textAlign: "center",
  },
});
