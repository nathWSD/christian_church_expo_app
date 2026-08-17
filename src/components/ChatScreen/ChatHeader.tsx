import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { Platform, TouchableOpacity, View } from "react-native";
import { Appbar, Text, Tooltip, useTheme } from "react-native-paper";

export default function ChatHeader({
  title,
  targets,
  t,
  onBack,
  onParticipants,
  onMeeting,
  onAudience,
  isPrivateChat,
}: any) {
  const theme = useTheme();

  return (
    <Appbar.Header style={{ backgroundColor: theme.colors.surface }}>
      <Appbar.BackAction onPress={onBack} />

      <TouchableOpacity
        style={{ flex: 1, justifyContent: "center", paddingHorizontal: 10 }}
        onPress={onParticipants}
      >
        <View>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Text variant="titleMedium" numberOfLines={1}>
              {title}
            </Text>
            <MaterialCommunityIcons
              name="chevron-right"
              size={20}
              color="gray"
            />
          </View>
          <Text variant="bodySmall" style={{ opacity: 0.7 }} numberOfLines={1}>
            {/* Show "Private Message" for DMs, otherwise show Group Settings */}
            {isPrivateChat
              ? t("private_message") || "Message privé"
              : targets.length === 2
                ? t("chat_screen_everyone")
                : t("chat_screen_only_admins")}
          </Text>
        </View>
      </TouchableOpacity>

      {Platform.OS !== "web" && (
        <Appbar.Action icon="video" onPress={onMeeting} />
      )}

      {/* HIDE Audience Settings Button completely if it's a Private Chat */}
      {!isPrivateChat && (
        <Tooltip title={t("chat_visibility_settings")}>
          <Appbar.Action icon="account-group" onPress={onAudience} />
        </Tooltip>
      )}
    </Appbar.Header>
  );
}
