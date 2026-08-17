// src/components/CourseScreen/RenderCourseLinkText.tsx
import { useRouter } from "expo-router";
import React from "react";
import { Linking } from "react-native";
import { Text } from "react-native-paper";
import { CustomAlert as Alert } from "../../src/components/ui/CustomAlert";
import { supabase } from "../data_base/supabaseClient"; // Import your DB client
import { useTranslation } from "../hooks/useTranslation";

export default function RenderCourseLinkText({
  text,
  theme,
  domain,
  textColor,
  onLinkPress,
  style,
  variant,
  numberOfLines,
}: {
  text: string;
  theme: any;
  domain: string;
  textColor?: string;
  onLinkPress?: () => void;
  style?: any;
  variant?: any;
  numberOfLines?: number;
}) {
  const router = useRouter();
  if (!text) return null;
  const { t } = useTranslation();

  // Detects course, meeting, exercise, update OR standard http(s) urls
  const combinedRegex =
    /(app-link:(course|meeting|exercise|update):([\w-]+):([\w-]+):?([\w.-]+)?)|(https?:\/\/[^\s]+)/g;

  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = combinedRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <Text
          key={`text-${lastIndex}`}
          style={textColor ? { color: textColor } : undefined}
        >
          {text.substring(lastIndex, match.index)}
        </Text>,
      );
    }

    const isAppLink = !!match[1];

    // Determine the highlight color based on whether the background is dark or light
    const linkColor =
      textColor === "white" ? "#a5f3bc" : theme?.colors?.primary || "#007BFF";

    if (isAppLink) {
      const linkType = match[2]; // "course", "meeting", "exercise" or "update"
      const linkDomain = match[3];
      const linkTargetId = match[4];
      const linkTitle = match[5]
        ? match[5].replace(/_/g, " ")
        : linkType === "meeting"
          ? t("meeting_link")
          : linkType === "update"
            ? t("update_app") // Default title for update
            : t("shared_material");

      parts.push(
        <Text
          key={`link-${match.index}`}
          onPress={async () => {
            if (onLinkPress) onLinkPress(); // Close any dialogs if needed
            // --- LOGIC FOR UPDATE ---
            if (linkType === "update") {
              try {
                // Fetch the latest APK download URL from your Supabase table
                const { data, error } = await supabase
                  .from("app_versions")
                  .select("download_url")
                  .order("updated_at", { ascending: false })
                  .limit(1)
                  .single();

                if (data?.download_url) {
                  // This opens the default browser on the phone and navigates to the URL
                  Linking.openURL(data.download_url);
                } else {
                  Alert.alert(t("error"), t("update_link_not_found"));
                }
              } catch (e) {
                Alert.alert(t("error"), t("unexpected_error"));
              }
              return; // Exit
            }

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
    } else {
      // It's a standard HTTP(S) URL
      let url = match[6];
      let trailingPunctuation = "";

      // Prevent typical trailing punctuations (.,;:?!) from being included in the URL
      const trailingMatch = url.match(/([.,;:?!]+)$/);
      if (trailingMatch) {
        trailingPunctuation = trailingMatch[1];
        url = url.slice(0, -trailingPunctuation.length);
        combinedRegex.lastIndex -= trailingPunctuation.length; // Rewind regex position
      }

      parts.push(
        <Text
          key={`url-${match.index}`}
          onPress={() => {
            if (onLinkPress) onLinkPress();
            Linking.openURL(url).catch((err) =>
              console.error("Failed to open URL:", err),
            );
          }}
          style={{
            color: linkColor,
            textDecorationLine: "underline",
          }}
        >
          {url}
        </Text>,
      );
    }

    lastIndex = combinedRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(
      <Text
        key={`text-${lastIndex}`}
        style={textColor ? { color: textColor } : undefined}
      >
        {text.substring(lastIndex)}
      </Text>,
    );
  }

  return (
    <Text
      variant={variant}
      numberOfLines={numberOfLines}
      style={[!variant && !style && { lineHeight: 22, fontSize: 15 }, style]}
    >
      {parts}
    </Text>
  );
}
