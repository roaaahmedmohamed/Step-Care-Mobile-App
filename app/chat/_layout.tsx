import React from "react";
import { Stack } from "expo-router";
import { useAppTheme } from "@/hooks/use-app-theme";

export default function ChatLayout() {
  const { colors } = useAppTheme();

  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerTitle: "Chat",
        headerStyle: {
          backgroundColor: colors.background,
        },
        headerTintColor: colors.text,
        headerTitleStyle: {
          color: colors.text,
          fontWeight: "900",
        },
        headerShadowVisible: false,
      }}
    />
  );
}
