import * as admin from "firebase-admin";
import * as functions from "firebase-functions";

admin.initializeApp();

type ChatMessage = {
  senderId: string;
  text?: string;
};

export const notifyOnNewMessage = functions.firestore
  .document("chats/{chatId}/messages/{messageId}")
  .onCreate(async (snap, context) => {
    const message = snap.data() as ChatMessage | undefined;
    if (!message) return;

    const chatId = context.params.chatId as string;
    const chatSnap = await admin.firestore().collection("chats").doc(chatId).get();
    if (!chatSnap.exists) return;

    const chatData = chatSnap.data() as any;
    const members: string[] = Array.isArray(chatData?.members) ? chatData.members : [];
    const senderId = message.senderId;
    const receivers = members.filter((id) => id && id !== senderId);
    if (!receivers.length) return;

    const update: Record<string, any> = {};
    receivers.forEach((id) => {
      update[`unreadCount.${id}`] = admin.firestore.FieldValue.increment(1);
    });
    await admin.firestore().collection("chats").doc(chatId).update(update);

    const senderSnap = await admin.firestore().collection("users").doc(senderId).get();
    const senderName = senderSnap.exists ? (senderSnap.data() as any)?.name : null;

    const receiverSnaps = await Promise.all(
      receivers.map((id) => admin.firestore().collection("users").doc(id).get())
    );

    const notifications: any[] = [];
    receiverSnaps.forEach((userSnap, index) => {
      if (!userSnap.exists) return;
      const data = userSnap.data() as any;
      const tokens: string[] = Array.isArray(data?.expoPushTokens) ? data.expoPushTokens : [];
      if (!tokens.length) return;

      const title = senderName ? `New message from ${senderName}` : "New message";
      const body = message.text?.trim() ? message.text : "You have a new message";
      const receiverId = receivers[index];

      tokens.forEach((token) => {
        notifications.push({
          to: token,
          title,
          body,
          data: { chatId, senderId, receiverId },
        });
      });
    });

    if (!notifications.length) return;

    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(notifications),
    });
  });
