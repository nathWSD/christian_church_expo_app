// src/components/CourseScreen/RenderCourseLinkText.tsx (or wherever this file lives)
import { useRouter } from "expo-router";
import React from "react";
import { Text } from "react-native-paper";
import { useTranslation } from "../hooks/useTranslation";

export default function RenderCourseLinkText({
  text,
  theme,
  domain,
  textColor = "#333", // <-- Default text color, overridable by ChatBubble
  onLinkPress,
}: {
  text: string;
  theme: any;
  domain: string;
  textColor?: string;
  onLinkPress?: () => void;
}) {
  const router = useRouter();
  if (!text) return null;
  const { t } = useTranslation();

  // Detects course, meeting, OR exercise
  const appLinkRegex =
    /app-link:(course|meeting|exercise):([\w-]+):([\w-]+):?([\w.-]+)?/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = appLinkRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <Text key={`text-${lastIndex}`} style={{ color: textColor }}>
          {text.substring(lastIndex, match.index)}
        </Text>,
      );
    }

    const linkType = match[1]; // "course", "meeting", or "exercise"
    const linkDomain = match[2];
    const linkTargetId = match[3];
    const linkTitle = match[4]
      ? match[4].replace(/_/g, " ")
      : linkType === "meeting"
        ? t("meeting_link")
        : t("shared_material");

    // Determine the highlight color based on whether the background is dark or light
    const linkColor = textColor === "white" ? "#a5f3bc" : theme.colors.primary;

    parts.push(
      <Text
        key={`link-${match.index}`}
        onPress={() => {
          if (onLinkPress) onLinkPress(); // Close any dialogs if needed

          if (linkType === "course" || linkType === "exercise") {
            router.push({
              pathname: "/screens/DynamicCourse",
              params: {
                targetType: linkType,
                targetId: linkTargetId,
                domain: linkDomain,
                refresh: Date.now().toString(),
              },
            });
          } else if (linkType === "meeting") {
            router.push({
              pathname: "/screens/MeetingSchedulerScreen",
              params: {
                domain: linkDomain,
                targetId: linkTargetId,
              },
            });
          }
        }}
        style={{
          color: linkColor,
          textDecorationLine: "underline",
          fontWeight: "bold",
        }}
      >
        {linkTitle}
      </Text>,
    );
    lastIndex = appLinkRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(
      <Text key={`text-${lastIndex}`} style={{ color: textColor }}>
        {text.substring(lastIndex)}
      </Text>,
    );
  }

  return <Text style={{ lineHeight: 22, fontSize: 15 }}>{parts}</Text>;
}
