// --- REPLACE IN src/components/RenderCourseLinkText.tsx ---
import { useRouter } from "expo-router";
import React from "react";
import { Text } from "react-native-paper";

export default function RenderCourseLinkText({
  text,
  theme,
  domain,
  onLinkPress,
}: {
  text: string;
  theme: any;
  domain: string;
  onLinkPress?: () => void;
}) {
  const router = useRouter();
  if (!text) return null;

  const courseLinkRegex = /app-link:course:([\w-]+):([\w-]+):?([\w.-]+)?/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = courseLinkRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <Text key={`text-${lastIndex}`}>
          {text.substring(lastIndex, match.index)}
        </Text>,
      );
    }

    const linkDomain = match[1];
    const linkFileId = match[2];
    const linkTitle = match[3]
      ? match[3].replace(/_/g, " ")
      : "Shared Material";

    parts.push(
      <Text
        key={`link-${match.index}`}
        onPress={() => {
          if (onLinkPress) onLinkPress(); // <--- TRIGGER CLOSE DIALOG
          router.push({
            pathname: "/screens/DynamicCourse",
            params: {
              targetType: "course",
              targetId: linkFileId,
              domain: linkDomain,
              refresh: Date.now().toString(),
            },
          });
        }}
        style={{
          color: theme.colors.primary,
          textDecorationLine: "underline",
          fontWeight: "bold",
        }}
      >
        {linkTitle}
      </Text>,
    );
    lastIndex = courseLinkRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(
      <Text key={`text-${lastIndex}`}>{text.substring(lastIndex)}</Text>,
    );
  }

  return (
    <Text style={{ lineHeight: 22, color: "#333", fontSize: 15 }}>{parts}</Text>
  );
}
