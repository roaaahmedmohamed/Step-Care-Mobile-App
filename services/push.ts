import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { arrayUnion, doc, setDoc } from "firebase/firestore";
import { firestore } from "@/firebase";

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

const getProjectId = () => {
  return (
    Constants.easConfig?.projectId ||
    (Constants.expoConfig as any)?.extra?.eas?.projectId ||
    (Constants.expoConfig as any)?.projectId ||
    undefined
  );
};

const isAndroidExpoGo = () => {
  return Platform.OS === "android" && Constants.executionEnvironment === "storeClient";
};

const registerForPushNotificationsAsync = async () => {
  if (Platform.OS === "web") return null;
  if (isAndroidExpoGo()) return null;

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== "granted") {
    const request = await Notifications.requestPermissionsAsync();
    status = request.status;
  }
  if (status !== "granted") return null;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "default",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#1D4ED8",
    });
  }

  const projectId = getProjectId();
  const tokenResponse = projectId
    ? await Notifications.getExpoPushTokenAsync({ projectId })
    : await Notifications.getExpoPushTokenAsync();

  return tokenResponse.data;
};

export const registerPushTokenForUser = async (uid: string) => {
  if (!uid) return null;
  const token = await registerForPushNotificationsAsync();
  if (!token) return null;

  await setDoc(
    doc(firestore, "users", uid),
    { expoPushTokens: arrayUnion(token), updatedAt: new Date() },
    { merge: true }
  );

  return token;
};
