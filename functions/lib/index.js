"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.notifyOnNewMessage = void 0;
const admin = __importStar(require("firebase-admin"));
const functions = __importStar(require("firebase-functions"));
admin.initializeApp();
exports.notifyOnNewMessage = functions.firestore
    .document("chats/{chatId}/messages/{messageId}")
    .onCreate(async (snap, context) => {
    var _a;
    const message = snap.data();
    if (!message)
        return;
    const chatId = context.params.chatId;
    const chatSnap = await admin.firestore().collection("chats").doc(chatId).get();
    if (!chatSnap.exists)
        return;
    const chatData = chatSnap.data();
    const members = Array.isArray(chatData === null || chatData === void 0 ? void 0 : chatData.members) ? chatData.members : [];
    const senderId = message.senderId;
    const receivers = members.filter((id) => id && id !== senderId);
    if (!receivers.length)
        return;
    const update = {};
    receivers.forEach((id) => {
        update[`unreadCount.${id}`] = admin.firestore.FieldValue.increment(1);
    });
    await admin.firestore().collection("chats").doc(chatId).update(update);
    const senderSnap = await admin.firestore().collection("users").doc(senderId).get();
    const senderName = senderSnap.exists ? (_a = senderSnap.data()) === null || _a === void 0 ? void 0 : _a.name : null;
    const receiverSnaps = await Promise.all(receivers.map((id) => admin.firestore().collection("users").doc(id).get()));
    const notifications = [];
    receiverSnaps.forEach((userSnap, index) => {
        var _a;
        if (!userSnap.exists)
            return;
        const data = userSnap.data();
        const tokens = Array.isArray(data === null || data === void 0 ? void 0 : data.expoPushTokens) ? data.expoPushTokens : [];
        if (!tokens.length)
            return;
        const title = senderName ? `New message from ${senderName}` : "New message";
        const body = ((_a = message.text) === null || _a === void 0 ? void 0 : _a.trim()) ? message.text : "You have a new message";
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
    if (!notifications.length)
        return;
    await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(notifications),
    });
});
