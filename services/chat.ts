import {
  addDoc,
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  increment,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { firestore } from "@/firebase";

export type UserProfile = {
  uid: string;
  name?: string;
  email?: string;
  role?: string;
  doctorId?: string;
  patientId?: string;
};

export type ChatMemberProfile = {
  name?: string;
  email?: string;
  role?: string;
  doctorId?: string;
};

export type ChatThread = {
  id: string;
  members: string[];
  pairKey: string;
  memberProfiles?: Record<string, ChatMemberProfile>;
  lastMessage?: string;
  lastMessageAt?: any;
  lastReadAt?: Record<string, any>;
  unreadCount?: Record<string, number>;
  updatedAt?: any;
  createdAt?: any;
};

export type ChatMessage = {
  id: string;
  senderId: string;
  text: string;
  createdAt?: any;
};

export const buildPairKey = (uidA: string, uidB: string) => {
  return [uidA, uidB].sort().join("_");
};

const toChatMemberProfile = (profile?: Partial<UserProfile>): ChatMemberProfile => ({
  ...(profile?.name ? { name: profile.name } : {}),
  ...(profile?.email ? { email: profile.email } : {}),
  ...(profile?.role ? { role: profile.role } : {}),
  ...(profile?.doctorId ? { doctorId: profile.doctorId } : {}),
});

export const loadUserProfile = async (uid: string, email?: string | null) => {
  const userRef = doc(firestore, "users", uid);
  const snap = await getDoc(userRef);
  if (snap.exists()) {
    const data = snap.data() as any;
    return { uid, ...data } as UserProfile;
  }

  if (email) {
    const q = query(collection(firestore, "users"), where("email", "==", email));
    const querySnap = await getDocs(q);
    if (!querySnap.empty) {
      const data = querySnap.docs[0].data() as any;
      return { uid, ...data } as UserProfile;
    }
  }

  return { uid, email: email ?? undefined, role: "patient" } as UserProfile;
};

export const loadAssignedDoctorProfile = async (profile: UserProfile) => {
  const patientId = profile.patientId?.trim();
  if (!patientId) return null;

  const patientSnap = await getDoc(doc(firestore, "patients", patientId));
  if (!patientSnap.exists()) return null;

  const patientData = patientSnap.data() as any;
  const doctorId = typeof patientData?.doctorId === "string" ? patientData.doctorId.trim() : "";
  if (!doctorId) return null;

  const doctorRegistrySnap = await getDoc(doc(firestore, "doctor_ids", doctorId));
  if (!doctorRegistrySnap.exists()) return null;

  const doctorRegistry = doctorRegistrySnap.data() as any;
  const uid = typeof doctorRegistry?.linkedUserUid === "string" ? doctorRegistry.linkedUserUid : "";
  if (!uid) return null;

  return {
    uid,
    role: "doctor",
    doctorId,
    name: doctorRegistry?.name || `Doctor ${doctorId}`,
    email: doctorRegistry?.email,
  } as UserProfile;
};

export const loadAssignedPatientsForDoctor = async (profile: UserProfile) => {
  const doctorId = profile.doctorId?.trim();
  if (!doctorId) return [] as UserProfile[];

  const q = query(collection(firestore, "patients"), where("doctorId", "==", doctorId));
  const snap = await getDocs(q);

  return snap.docs
    .map((docSnap) => {
      const data = docSnap.data() as any;
      const linkedUserUid = typeof data?.linkedUserUid === "string" ? data.linkedUserUid.trim() : "";
      if (!linkedUserUid) return null;

      return {
        uid: linkedUserUid,
        patientId: docSnap.id,
        role: "patient",
        name: data?.name || `Patient ${docSnap.id}`,
        email: data?.email,
        doctorId,
      } as UserProfile;
    })
    .filter((item): item is UserProfile => item !== null)
    .sort((a, b) => (a.name || "").localeCompare(b.name || ""));
};

export const fetchUsersByIds = async (uids: string[]) => {
  const unique = Array.from(new Set(uids.filter(Boolean)));
  if (!unique.length) return {} as Record<string, UserProfile>;

  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += 10) {
    chunks.push(unique.slice(i, i + 10));
  }

  const result: Record<string, UserProfile> = {};
  for (const chunk of chunks) {
    const q = query(collection(firestore, "users"), where(documentId(), "in", chunk));
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const data = docSnap.data() as any;
      result[docSnap.id] = { uid: docSnap.id, ...data };
    });
  }
  return result;
};

export const getOrCreateChat = async (
  memberA: string | UserProfile,
  memberB: string | UserProfile
) => {
  const userA = typeof memberA === "string" ? ({ uid: memberA } as UserProfile) : memberA;
  const userB = typeof memberB === "string" ? ({ uid: memberB } as UserProfile) : memberB;
  const uidA = userA.uid;
  const uidB = userB.uid;
  const pairKey = buildPairKey(uidA, uidB);
  const chatsRef = collection(firestore, "chats");
  const q = query(chatsRef, where("pairKey", "==", pairKey));
  const snap = await getDocs(q);

  if (!snap.empty) {
    const docSnap = snap.docs[0];
    const existing = { id: docSnap.id, ...(docSnap.data() as any) } as ChatThread;
    if (!existing.memberProfiles?.[uidA] || !existing.memberProfiles?.[uidB]) {
      await updateDoc(doc(firestore, "chats", docSnap.id), {
        [`memberProfiles.${uidA}`]: toChatMemberProfile(userA),
        [`memberProfiles.${uidB}`]: toChatMemberProfile(userB),
        updatedAt: serverTimestamp(),
      });
      return {
        ...existing,
        memberProfiles: {
          ...(existing.memberProfiles ?? {}),
          [uidA]: toChatMemberProfile(userA),
          [uidB]: toChatMemberProfile(userB),
        },
      };
    }
    return existing;
  }

  const payload = {
    members: [uidA, uidB],
    pairKey,
    memberProfiles: {
      [uidA]: toChatMemberProfile(userA),
      [uidB]: toChatMemberProfile(userB),
    },
    lastMessage: "",
    lastMessageAt: serverTimestamp(),
    lastReadAt: {},
    unreadCount: {},
    updatedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
  };

  const docRef = await addDoc(chatsRef, payload);
  return { id: docRef.id, ...payload } as ChatThread;
};

export const markChatRead = async (chatId: string, uid: string) => {
  if (!chatId || !uid) return;
  await updateDoc(doc(firestore, "chats", chatId), {
    [`lastReadAt.${uid}`]: serverTimestamp(),
  });
};

export const resetUnreadCount = async (chatId: string, uid: string) => {
  if (!chatId || !uid) return;
  await updateDoc(doc(firestore, "chats", chatId), {
    [`unreadCount.${uid}`]: 0,
  });
};

export const sendMessage = async (chatId: string, senderId: string, text: string) => {
  const trimmed = text.trim();
  if (!trimmed) return;

  const messagesRef = collection(firestore, "chats", chatId, "messages");
  await addDoc(messagesRef, {
    senderId,
    text: trimmed,
    createdAt: serverTimestamp(),
  });

  const chatRef = doc(firestore, "chats", chatId);
  const updates: Record<string, any> = {
    lastMessage: trimmed,
    lastMessageAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    [`lastReadAt.${senderId}`]: serverTimestamp(),
    [`unreadCount.${senderId}`]: 0,
  };

  const chatSnap = await getDoc(chatRef);
  if (chatSnap.exists()) {
    const data = chatSnap.data() as any;
    const members: string[] = Array.isArray(data?.members) ? data.members : [];
    members
      .filter((id) => id && id !== senderId)
      .forEach((id) => {
        updates[`unreadCount.${id}`] = increment(1);
      });
  }

  await updateDoc(chatRef, updates);
};
