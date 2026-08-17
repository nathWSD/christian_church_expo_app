import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { TouchableOpacity, View } from "react-native";
import { Badge, Surface, Text, useTheme } from "react-native-paper"; // Added Badge

interface MeetingCardProps {
  item: any;
  onPress: (item: any) => void;
  t: (key: string) => string;
  isNew?: boolean; // Add this
}

export const MeetingCard = ({ item, onPress, t, isNew }: MeetingCardProps) => {
  const theme = useTheme();
  const start = new Date(item.start_time);
  const dateStr = start.toLocaleDateString();
  const timeStr = start.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  const status = item.status || "scheduled";

  const isExpired = item.valid_until
    ? new Date(item.valid_until) < new Date()
    : false;

  let icon =
    item.type === "audio"
      ? "microphone"
      : item.type === "livestream"
        ? "broadcast"
        : "video";

  return (
    <TouchableOpacity onPress={() => onPress(item)} activeOpacity={0.8}>
      <Surface
        style={{
          marginVertical: 6,
          borderRadius: 8,
          overflow: "hidden",
          elevation: 2,
          backgroundColor: "white",
        }}
      >
        <View
          style={{ flexDirection: "row", alignItems: "center", padding: 12 }}
        >
          <View style={{ marginRight: 12, alignItems: "center", minWidth: 50 }}>
            <MaterialCommunityIcons
              name={icon as any}
              size={28}
              color={theme.colors.primary}
            />
            <Text variant="labelSmall" style={{ marginTop: 4, color: "#666" }}>
              {item.duration}m
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            {/* --- UPDATED TITLE AREA --- */}
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Text
                variant="titleMedium"
                numberOfLines={1}
                style={{
                  fontWeight: status === "active" || isNew ? "bold" : "normal",
                  color: status === "active" ? theme.colors.primary : "black",
                  flexShrink: 1,
                }}
              >
                {item.title}
              </Text>
              {isNew && (
                <Badge
                  size={16}
                  style={{
                    backgroundColor: "red",
                    marginLeft: 8,
                    alignSelf: "center",
                  }}
                >
                  {t("new")}
                </Badge>
              )}
            </View>

            <Text variant="bodySmall" style={{ color: "#666" }}>
              {dateStr} • {timeStr}
            </Text>

            {status === "active" && (
              <Text
                variant="labelSmall"
                style={{ color: "green", fontWeight: "bold", marginTop: 2 }}
              >
                ● {t("live_now")}
              </Text>
            )}

            {status === "ended" && (
              <Text
                variant="labelSmall"
                style={{
                  color: isExpired
                    ? "red"
                    : item.recording_url
                      ? theme.colors.primary
                      : "#f57c00",
                  fontWeight: "bold",
                  marginTop: 2,
                }}
              >
                {isExpired
                  ? t("video_expired")
                  : item.recording_url
                    ? t("video_ready")
                    : t("processing_video")}
              </Text>
            )}
          </View>
          <MaterialCommunityIcons name="chevron-right" size={20} color="#ccc" />
        </View>
      </Surface>
    </TouchableOpacity>
  );
};
