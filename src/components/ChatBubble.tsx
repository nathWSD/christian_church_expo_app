import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AVPlaybackStatus, ResizeMode, Video } from "expo-av";
import { useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions, // <-- 1. IMPORT ADDED HERE
} from "react-native";
import { Surface, Text, useTheme } from "react-native-paper";
import { useTranslation } from "../../src/hooks/useTranslation";
import { useSecureUrl } from "../hooks/useSecureUrl";
import SecureImage from "./SecureImage";

type Props = {
  message: any;
  isMe: boolean;
  onPressAttachment: (url: string, type: string) => void;
  onLongPress: () => void;
  onPressReply: (replyId: string) => void;
};

// ==========================================
// 1. ATTACHMENT SUB-COMPONENT
// ==========================================
function AttachmentRenderer({
  file,
  isMe,
  textColor,
  onPressAttachment,
  t,
  maxInnerWidth, // <-- 2. ACCEPT NEW PROP HERE
}: {
  file: any;
  isMe: boolean;
  textColor: string;
  onPressAttachment: (url: string, type: string) => void;
  t: any;
  maxInnerWidth: number; // <-- 3. TYPE DEFINITION HERE
}) {
  const { url: signedUrl, loading } = useSecureUrl(file.url);
  const theme = useTheme();

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const videoRef = useRef<Video>(null);

  const handleTogglePlay = async () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      await videoRef.current.pauseAsync();
    } else {
      await videoRef.current.playAsync();
    }
  };

  if (loading) {
    return (
      <View
        style={[
          styles.mediaPlaceholder,
          { width: Math.min(280, maxInnerWidth) },
        ]}
      >
        <ActivityIndicator size="small" color={textColor} />
      </View>
    );
  }

  if (file.type === "image") {
    return (
      <View
        style={[styles.mediaContainer, { width: Math.min(300, maxInnerWidth) }]}
      >
        <SecureImage
          path={file.url}
          style={styles.mediaPreview}
          resizeMode="cover"
        />
      </View>
    );
  }

  if (file.type === "video") {
    return (
      // 4. APPLY DYNAMIC WIDTH TO PREVENT OVERFLOW ON SMALL PHONES
      <View
        style={[
          styles.mediaContainer,
          { width: Math.min(300, maxInnerWidth), backgroundColor: "black" },
        ]}
      >
        {signedUrl && (
          <Video
            ref={videoRef}
            source={{ uri: signedUrl, overrideFileExtensionAndroid: "mp4" }}
            style={styles.mediaPreview}
            videoStyle={
              {
                width: "100%",
                height: "100%",
                objectFit: "contain",
              } as any
            }
            resizeMode={ResizeMode.CONTAIN}
            useNativeControls={true}
            shouldPlay={false}
            onPlaybackStatusUpdate={(status: AVPlaybackStatus) => {
              if (status.isLoaded) {
                setIsPlaying(status.isPlaying);
                setIsBuffering(status.isBuffering);
              }
            }}
          />
        )}

        {!isPlaying && !isBuffering && (
          <TouchableOpacity
            style={styles.videoOverlay}
            onPress={handleTogglePlay}
            activeOpacity={0.8}
          >
            <View style={styles.playIconBackground}>
              <MaterialCommunityIcons name="play" size={42} color="white" />
            </View>
          </TouchableOpacity>
        )}

        {isBuffering && (
          <View style={styles.videoLoader} pointerEvents="none">
            <ActivityIndicator color="white" />
          </View>
        )}
      </View>
    );
  }

  if (file.type === "audio") {
    return (
      // DYNAMIC WIDTH FOR AUDIO
      <View
        style={[
          styles.audioCard,
          {
            width: Math.min(250, maxInnerWidth),
            backgroundColor: isMe
              ? "rgba(0,0,0,0.15)"
              : theme.colors.elevation.level2,
          },
        ]}
      >
        {signedUrl && (
          <Video
            ref={videoRef}
            source={{ uri: signedUrl }}
            shouldPlay={isPlaying}
            onPlaybackStatusUpdate={(status: AVPlaybackStatus) => {
              if (status.isLoaded) {
                setIsPlaying(status.isPlaying);
                if (status.didJustFinish) setIsPlaying(false);
              }
            }}
            style={{ width: 0, height: 0 }}
          />
        )}

        <TouchableOpacity
          onPress={handleTogglePlay}
          style={[
            styles.iconCircle,
            {
              backgroundColor: isMe
                ? "rgba(255,255,255,0.2)"
                : theme.colors.primaryContainer,
            },
          ]}
        >
          <MaterialCommunityIcons
            name={isPlaying ? "pause" : "play"}
            size={24}
            color={isMe ? "white" : theme.colors.primary}
          />
        </TouchableOpacity>

        <View style={{ flex: 1, marginLeft: 10 }}>
          <View style={styles.waveformPlaceholder}>
            {[...Array(12)].map((_, i) => (
              <View
                key={i}
                style={[
                  styles.waveBar,
                  {
                    height: isPlaying ? Math.random() * 14 + 4 : 6,
                    backgroundColor: textColor,
                    opacity: isPlaying ? 1 : 0.4,
                  },
                ]}
              />
            ))}
          </View>
          <Text
            style={{ color: textColor, fontSize: 10, marginTop: 4 }}
            numberOfLines={1}
          >
            {isPlaying ? "Playing..." : file.name || "Audio Message"}
          </Text>
        </View>
      </View>
    );
  }

  const isPdf =
    file.type === "pdf" || file.name?.toLowerCase().endsWith(".pdf");

  return (
    // DYNAMIC WIDTH FOR DOCUMENTS
    <TouchableOpacity
      onPress={() => signedUrl && onPressAttachment(signedUrl, file.type)}
      style={[
        styles.documentCard,
        {
          width: Math.min(250, maxInnerWidth),
          borderColor: isMe ? "rgba(255,255,255,0.3)" : "rgba(0,0,0,0.1)",
          backgroundColor: isMe ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.05)",
        },
      ]}
    >
      <View style={styles.docIconArea}>
        <MaterialCommunityIcons
          name={isPdf ? "file-pdf-box" : "file-document"}
          size={32}
          color={isPdf ? "#FF5252" : textColor}
        />
      </View>
      <View style={styles.docTextArea}>
        <Text
          style={{ color: textColor, fontWeight: "bold", fontSize: 13 }}
          numberOfLines={1}
        >
          {file.name || "Document"}
        </Text>
        <Text style={{ color: textColor, fontSize: 10, opacity: 0.7 }}>
          {file.size ? `${(file.size / 1024).toFixed(1)} KB • ` : ""}
          {file.type?.toUpperCase()}
        </Text>
      </View>
      <MaterialCommunityIcons
        name="download"
        size={20}
        color={textColor}
        style={{ opacity: 0.5 }}
      />
    </TouchableOpacity>
  );
}

// ==========================================
// 2. MAIN BUBBLE COMPONENT
// ==========================================
export default function ChatBubble(props: Props) {
  const { message, isMe, onLongPress, onPressReply } = props;
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();

  // 5. GET DYNAMIC SCREEN WIDTH
  const { width: screenWidth } = useWindowDimensions();

  const time = new Date(message.created_at).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  const bgColor = isMe ? theme.colors.primary : theme.colors.surfaceVariant;
  const textColor = isMe ? "white" : theme.colors.onSurface;

  // 6. CALCULATE DYNAMIC MAXIMUMS based on the user's specific screen size
  const isWeb = Platform.OS === "web";
  const bubbleMaxWidth = isWeb ? 450 : screenWidth * 0.8;

  // Subtracting 16px to account for the bubble's padding (8px left + 8px right)
  // so the video stays strictly inside the limits!
  const maxInnerWidth = bubbleMaxWidth - 16;

  let msgData =
    typeof message.content === "string"
      ? { text: message.content, attachments: [] }
      : message.content;

  const linkRegex = /app-link:(course|exercise):([\w-]+):([\w-]+):?([\w.-]+)?/;
  const match = msgData.text?.match(linkRegex);
  const linkType = match ? match[1] : null;
  const linkDomain = match ? match[2] : null;
  const linkFileId = match ? match[3] : null;
  const linkTitle =
    match && match[4] ? match[4].replace(/_/g, " ") : t("shared_material");

  const handleOpenSharedLink = () => {
    if (linkFileId && linkDomain) {
      router.push({
        pathname: "/screens/DynamicCourse",
        params: {
          targetType: linkType,
          targetId: linkFileId,
          domain: linkDomain,
          refresh: Date.now().toString(),
        },
      });
    }
  };

  const renderMessageText = () => {
    if (!msgData.text) return null;
    if (!match)
      return (
        <Text style={[styles.messageText, { color: textColor }]}>
          {msgData.text}
        </Text>
      );

    const fullLinkString = match[0];
    const startIndex = msgData.text.indexOf(fullLinkString);
    const prefix = msgData.text.substring(0, startIndex);
    const suffix = msgData.text.substring(startIndex + fullLinkString.length);

    return (
      <Text style={[styles.messageText, { color: textColor }]}>
        {prefix}
        <Text
          onPress={handleOpenSharedLink}
          style={{
            color: isMe ? "#a5f3bc" : "#2e7d32",
            textDecorationLine: "underline",
            fontWeight: "bold",
          }}
        >
          {linkTitle}
        </Text>
        {suffix}
      </Text>
    );
  };

  return (
    <View
      style={[
        styles.container,
        { alignItems: isMe ? "flex-end" : "flex-start" },
      ]}
    >
      {!isMe && (
        <Text variant="labelSmall" style={styles.senderName}>
          {message.sender_name}
        </Text>
      )}

      <TouchableOpacity activeOpacity={1} onLongPress={onLongPress}>
        <Surface
          // Apply the dynamic maxWidth here instead of stylesheet so it recalculates on screen rotate
          style={[
            styles.bubble,
            { backgroundColor: bgColor, maxWidth: bubbleMaxWidth },
          ]}
          elevation={1}
        >
          {msgData.replyTo && (
            <TouchableOpacity
              onPress={() => onPressReply(msgData.replyTo!.id)}
              style={styles.replyBox}
            >
              <View
                style={[
                  styles.replyBar,
                  { backgroundColor: isMe ? "white" : theme.colors.primary },
                ]}
              />
              <View style={{ marginLeft: 8, flex: 1 }}>
                <Text
                  style={[
                    styles.replySender,
                    { color: isMe ? "white" : theme.colors.primary },
                  ]}
                >
                  {msgData.replyTo.sender}
                </Text>
                <Text
                  style={{ color: textColor, fontSize: 11 }}
                  numberOfLines={1}
                >
                  {msgData.replyTo.text}
                </Text>
              </View>
            </TouchableOpacity>
          )}

          {msgData.attachments?.map((file: any, index: number) => (
            <AttachmentRenderer
              key={index}
              file={file}
              isMe={isMe}
              textColor={textColor}
              t={t}
              onPressAttachment={props.onPressAttachment}
              maxInnerWidth={maxInnerWidth} // 7. PASS CALCULATED PROP DOWN
            />
          ))}

          {renderMessageText()}

          {linkFileId && (
            <TouchableOpacity
              onPress={handleOpenSharedLink}
              activeOpacity={0.8}
              style={[
                styles.sharedCard,
                {
                  backgroundColor: isMe
                    ? "rgba(255,255,255,0.15)"
                    : "rgba(0,0,0,0.05)",
                },
              ]}
            >
              <View style={styles.sharedIconContainer}>
                <MaterialCommunityIcons
                  name={linkType === "exercise" ? "clipboard-text" : "file-eye"}
                  size={22}
                  color={textColor}
                />
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text
                  style={{ color: textColor, fontWeight: "bold", fontSize: 13 }}
                  numberOfLines={1}
                >
                  {linkTitle}
                </Text>
                <Text
                  style={{ color: textColor, fontSize: 10, opacity: 0.7 }}
                  numberOfLines={1}
                >
                  {linkType === "exercise"
                    ? t("click_to_view_exercise")
                    : t("click_to_view_in_courses")}
                </Text>
              </View>
              <MaterialCommunityIcons
                name="chevron-right"
                size={18}
                color={textColor}
              />
            </TouchableOpacity>
          )}

          <View style={styles.footer}>
            <Text style={[styles.metaText, { color: textColor }]}>{time}</Text>
            {isMe && (
              <MaterialCommunityIcons
                name={message.isPending ? "clock-outline" : "check-all"}
                size={12}
                color={textColor}
                style={{ marginLeft: 4 }}
              />
            )}
          </View>
        </Surface>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginVertical: 4, marginHorizontal: 12 },
  senderName: { marginLeft: 8, marginBottom: 2, color: "gray" },
  bubble: {
    borderRadius: 16,
    padding: 8,
    // maxWidth is now calculated dynamically in the component!
    minWidth: 100,
  },

  mediaPlaceholder: {
    // width is removed here, injected dynamically inline!
    height: 200,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.05)",
    borderRadius: 12,
  },
  sharedCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: 10,
    marginTop: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    width: "100%",
  },
  sharedIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  audioCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: 12,
    // width is removed here, injected dynamically inline!
    marginBottom: 4,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  waveformPlaceholder: {
    flexDirection: "row",
    alignItems: "center",
    height: 20,
    gap: 2,
  },
  waveBar: { width: 3, borderRadius: 1.5 },

  documentCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: "rgba(255,255,255,0.1)",
    // width is removed here, injected dynamically inline!
    marginBottom: 4,
  },
  docIconArea: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  docTextArea: { flex: 1 },

  messageText: {
    paddingHorizontal: 4,
    paddingVertical: 2,
    fontSize: 15,
    lineHeight: 20,
    marginBottom: 4,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    paddingRight: 4,
    marginTop: 2,
  },
  metaText: { fontSize: 10, opacity: 0.7 },

  replyBox: {
    flexDirection: "row",
    padding: 6,
    backgroundColor: "rgba(0,0,0,0.05)",
    borderRadius: 8,
    marginBottom: 8,
  },
  replyBar: { width: 4, borderRadius: 2 },
  replySender: { fontWeight: "bold", fontSize: 12 },

  mediaContainer: {
    // width is removed here, injected dynamically inline!
    aspectRatio: 16 / 9,
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 4,
    position: "relative",
  },
  mediaPreview: {
    width: "100%",
    height: "100%",
    position: Platform.OS === "web" ? "absolute" : "relative",
    top: 0,
    left: 0,
  },
  videoOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.2)",
    zIndex: 10,
  },
  videoLoader: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.3)",
    zIndex: 11,
  },
  playIconBackground: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    paddingLeft: 4,
  },
});
