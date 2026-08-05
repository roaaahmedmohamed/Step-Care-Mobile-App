import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useThemedStyles } from '@/hooks/use-themed-styles';
import { useLanguage } from "@/hooks/use-language";
import { useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { collection, doc, onSnapshot, orderBy, query } from "firebase/firestore";
import { auth, firestore } from "@/firebase";
import { ChatMessage, ChatThread, markChatRead, resetUnreadCount, sendMessage } from "@/services/chat";

const getInitial = (value?: string) => (value?.trim()?.slice(0, 1)?.toUpperCase() || "S");

export default function ChatScreen() {
  const styles = useThemedStyles(baseStyles);
  const { t } = useLanguage();
  const params = useLocalSearchParams();
  const chatId = typeof params.chatId === "string" ? params.chatId : "";
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [thread, setThread] = useState<ChatThread | null>(null);
  const initialReadAtRef = useRef<number | null>(null);
  const lastHandledMessageRef = useRef<string | null>(null);
  const insets = useSafeAreaInsets();
  const [keyboardOffset, setKeyboardOffset] = useState(0);

  const currentUserId = auth.currentUser?.uid ?? "";

  useEffect(() => {
    const showSub = Keyboard.addListener("keyboardDidShow", (event) => {
      setKeyboardOffset(Math.max(0, event.endCoordinates.height));
    });
    const hideSub = Keyboard.addListener("keyboardDidHide", () => {
      setKeyboardOffset(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [insets.bottom]);

  useEffect(() => {
    if (!chatId) return;
    const q = query(collection(firestore, "chats", chatId, "messages"), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setError(null);
        const items = snap.docs.map((docSnap) => {
          return { id: docSnap.id, ...(docSnap.data() as any) } as ChatMessage;
        });
        setMessages(items);
      },
      () => {
        setError("Unable to load messages. Please check chat permissions.");
      }
    );

    return () => unsub();
  }, [chatId]);

  useEffect(() => {
    initialReadAtRef.current = null;
    lastHandledMessageRef.current = null;
  }, [chatId, currentUserId]);

  useEffect(() => {
    if (!chatId || !currentUserId) return;
    const chatRef = doc(firestore, "chats", chatId);
    const unsub = onSnapshot(
      chatRef,
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data() as any;
        setThread({ id: snap.id, ...data } as ChatThread);
        const lastRead = data?.lastReadAt?.[currentUserId]?.toMillis?.() ?? 0;
        if (initialReadAtRef.current === null) {
          initialReadAtRef.current = lastRead;
        }
      },
      () => {
        setError("Unable to open this chat.");
      }
    );
    return () => unsub();
  }, [chatId, currentUserId]);

  useEffect(() => {
    if (!chatId || !currentUserId) return;
    const latest = messages[0];
    if (!latest) return;
    if (lastHandledMessageRef.current === latest.id) return;
    if (latest.senderId === currentUserId) {
      lastHandledMessageRef.current = latest.id;
      return;
    }
    Promise.all([markChatRead(chatId, currentUserId), resetUnreadCount(chatId, currentUserId)])
      .then(() => {
        lastHandledMessageRef.current = latest.id;
      })
      .catch(() => null);
  }, [messages, chatId, currentUserId]);

  const onSend = async () => {
    if (!chatId || !currentUserId) return;
    if (!text.trim()) return;
    setSending(true);
    try {
      await sendMessage(chatId, currentUserId, text);
      setText("");
    } finally {
      setSending(false);
    }
  };

  const data = useMemo(() => messages, [messages]);
  const otherId = thread?.members?.find((id) => id !== currentUserId);
  const otherProfile = otherId ? thread?.memberProfiles?.[otherId] : undefined;
  const otherName = otherProfile?.name || otherProfile?.email || t("Conversation");
  const otherRole = otherProfile?.role === "doctor" ? t("Doctor") : otherProfile?.role === "patient" ? t("Patient") : t("StepCare member");

  return (
    <View style={styles.container}>
      <View style={styles.backgroundGlowTop} />
      <View style={styles.chatHeader}>
        <View style={styles.headerAvatar}>
          <Text style={styles.headerAvatarText}>{getInitial(otherName)}</Text>
        </View>
        <View style={styles.headerCopy}>
          <Text style={styles.headerEyebrow}>{otherRole}</Text>
          <Text style={styles.headerTitle} numberOfLines={1}>{otherName}</Text>
        </View>
        <View style={styles.headerBadge}>
          <Ionicons name="lock-closed-outline" size={15} color="#93C5FD" />
        </View>
      </View>

      <FlatList
        data={data}
        keyExtractor={(item) => item.id}
        inverted
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Ionicons name={error ? "alert-circle-outline" : "chatbubbles-outline"} size={24} color={error ? "#FCA5A5" : "#7EA6F7"} />
            </View>
            <Text style={styles.emptyTitle}>{error ? t("Chat unavailable") : t("No messages yet")}</Text>
            <Text style={styles.emptyText}>{error ?? t("Start the conversation.")}</Text>
          </View>
        }
        renderItem={({ item }) => {
          const isMine = item.senderId === currentUserId;
          const initialReadAt = initialReadAtRef.current ?? 0;
          const createdAt = item.createdAt?.toMillis?.() ?? 0;
          const isNewForReceiver = !isMine && createdAt > initialReadAt;
          const timeLabel = item.createdAt?.toDate
            ? item.createdAt.toDate().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            : t("Sending...");

          return (
            <View style={[styles.messageRow, isMine ? styles.rowRight : styles.rowLeft]}>
              <View
                style={[
                  styles.bubble,
                  isMine ? styles.bubbleRight : styles.bubbleLeft,
                  isNewForReceiver ? styles.bubbleNew : null,
                ]}
              >
                {isNewForReceiver && <Text style={styles.newTag}>{t("NEW")}</Text>}
                <Text style={[styles.messageText, isMine ? styles.textRight : styles.textLeft]}>
                  {item.text}
                </Text>
                <Text style={[styles.timeText, isMine ? styles.timeRight : styles.timeLeft]}>
                  {timeLabel}
                </Text>
              </View>
            </View>
          );
        }}
      />

      <View
        style={[
          styles.inputRow,
          {
            paddingBottom: keyboardOffset > 0 ? 8 : Math.max(insets.bottom + 8, 18),
            bottom: keyboardOffset,
          },
        ]}
      >
        <View style={styles.inputShell}>
          <TextInput
            style={styles.input}
            placeholder={t("Type your message...")}
            value={text}
            onChangeText={setText}
            placeholderTextColor="#667085"
            multiline
          />
        </View>
        <TouchableOpacity
          style={[styles.sendButton, (!text.trim() || sending) && styles.sendButtonDisabled]}
          onPress={onSend}
          disabled={sending || !text.trim()}
        >
          {sending ? (
            <ActivityIndicator size="small" color="#F8FBFF" />
          ) : (
            <Ionicons name="send" size={18} color="#F8FBFF" />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#111827",
  },
  backgroundGlowTop: {
    position: "absolute",
    top: 12,
    right: -90,
    width: 230,
    height: 230,
    borderRadius: 115,
    backgroundColor: "#1E3A8A",
    opacity: 0.28,
  },
  chatHeader: {
    marginHorizontal: 14,
    marginTop: 12,
    marginBottom: 4,
    backgroundColor: "#080D1C",
    borderWidth: 1,
    borderColor: "#1D2742",
    borderRadius: 22,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    shadowColor: "#3B82F6",
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  headerAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#123B88",
    borderWidth: 1,
    borderColor: "#60A5FA",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },
  headerAvatarText: {
    color: "#F8FAFC",
    fontSize: 17,
    fontWeight: "900",
  },
  headerCopy: {
    flex: 1,
    paddingRight: 10,
  },
  headerEyebrow: {
    color: "#7EA6F7",
    fontSize: 11,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  headerTitle: {
    color: "#F8FAFC",
    fontSize: 18,
    fontWeight: "900",
    marginTop: 3,
  },
  headerBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#111A31",
    borderWidth: 1,
    borderColor: "#25385F",
    alignItems: "center",
    justifyContent: "center",
  },
  listContent: {
    padding: 16,
    paddingBottom: 96,
    flexGrow: 1,
    justifyContent: "flex-end",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 28,
    paddingHorizontal: 18,
    backgroundColor: "#080D1C",
    borderWidth: 1,
    borderColor: "#1D2742",
    borderRadius: 20,
  },
  emptyIcon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: "#111A31",
    borderWidth: 1,
    borderColor: "#25385F",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  emptyTitle: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 5,
  },
  emptyText: {
    color: "#8D98AF",
    fontSize: 13,
    textAlign: "center",
  },
  messageRow: {
    marginBottom: 10,
    flexDirection: "row",
  },
  rowRight: {
    justifyContent: "flex-end",
  },
  rowLeft: {
    justifyContent: "flex-start",
  },
  bubble: {
    maxWidth: "82%",
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  bubbleRight: {
    backgroundColor: "#3B82F6",
    borderTopRightRadius: 6,
  },
  bubbleLeft: {
    backgroundColor: "#080D1C",
    borderTopLeftRadius: 6,
    borderWidth: 1,
    borderColor: "#1D2742",
  },
  bubbleNew: {
    borderColor: "#38BDF8",
    shadowColor: "#38BDF8",
    shadowOpacity: 0.2,
  },
  newTag: {
    alignSelf: "flex-start",
    backgroundColor: "#CFFAFE",
    color: "#082032",
    fontSize: 9,
    fontWeight: "800",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    marginBottom: 6,
    overflow: "hidden",
  },
  messageText: {
    fontSize: 14,
    lineHeight: 21,
  },
  textRight: {
    color: "#FFFFFF",
  },
  textLeft: {
    color: "#DCEBFF",
  },
  timeText: {
    marginTop: 6,
    fontSize: 10,
  },
  timeRight: {
    color: "#EAF2FF",
    textAlign: "right",
  },
  timeLeft: {
    color: "#8D98AF",
  },
  inputRow: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 8,
    borderTopWidth: 1,
    borderTopColor: "#1D2742",
    backgroundColor: "#080D1C",
  },
  inputShell: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#252E46",
    borderRadius: 18,
    backgroundColor: "#111728",
    marginRight: 10,
    minHeight: 44,
    maxHeight: 112,
    justifyContent: "center",
  },
  input: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: "#F8FAFC",
    maxHeight: 112,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#3B82F6",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#3B82F6",
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
});
