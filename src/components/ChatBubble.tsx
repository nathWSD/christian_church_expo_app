import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AVPlaybackStatus, ResizeMode, Video } from "expo-av";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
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
}: {
  file: any;
  isMe: boolean;
  textColor: string;
  onPressAttachment: (url: string, type: string) => void;
  t: any;
}) {
  const { url: signedUrl, loading } = useSecureUrl(file.url);
  const theme = useTheme();

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const videoRef = useRef<Video>(null);

  // Toggle Playback for both Video and Audio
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
      <View style={styles.mediaPlaceholder}>
        <ActivityIndicator size="small" color={textColor} />
      </View>
    );
  }

  if (file.type === "image") {
    return (
      <View style={styles.mediaContainer}>
        <SecureImage
          path={file.url}
          style={styles.mediaPreview}
          resizeMode="cover"
        />
      </View>
    );
  }

  // --- UPDATED VIDEO RENDERER ---
  if (file.type === "video") {
    return (
      <View style={[styles.mediaContainer, { backgroundColor: "black" }]}>
        {signedUrl && (
          <Video
            ref={videoRef}
            source={{ uri: signedUrl, overrideFileExtensionAndroid: "mp4" }}
            style={styles.mediaPreview}
            // Use 'as any' to bypass the TypeScript error for objectFit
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

        {/* Play Overlay (Clicking this starts/stops the video) */}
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

  // --- AUDIO RENDERER ---
  if (file.type === "audio") {
    return (
      <View
        style={[
          styles.audioCard,
          {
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

  // --- FILE/PDF RENDERER ---
  return (
    <TouchableOpacity
      onPress={() => signedUrl && onPressAttachment(signedUrl, file.type)}
      style={[
        styles.documentCard,
        {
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

  const time = new Date(message.created_at).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  const bgColor = isMe ? theme.colors.primary : theme.colors.surfaceVariant;
  const textColor = isMe ? "white" : theme.colors.onSurface;

  let msgData =
    typeof message.content === "string"
      ? { text: message.content, attachments: [] }
      : message.content;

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
          style={[styles.bubble, { backgroundColor: bgColor }]}
          elevation={1}
        >
          {/* Reply Context */}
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
              <View style={{ marginLeft: 8 }}>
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

          {/* Attachments */}
          {msgData.attachments?.map((file: any, index: number) => (
            <AttachmentRenderer
              key={index}
              file={file}
              isMe={isMe}
              textColor={textColor}
              t={t}
              onPressAttachment={props.onPressAttachment}
            />
          ))}

          {/* Message Text */}
          {msgData.text ? (
            <Text style={[styles.messageText, { color: textColor }]}>
              {msgData.text}
            </Text>
          ) : null}

          {/* Time & Status */}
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
    padding: 6,
    maxWidth: Platform.OS === "web" ? 450 : "85%",
    minWidth: 80,
  },

  mediaPlaceholder: {
    width: 280,
    height: 200,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.05)",
    borderRadius: 12,
  },

  audioCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: 12,
    width: 250,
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
    width: 250,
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
    width: 300, // Fixed width ensures video doesn't "stretch" the bubble
    aspectRatio: 16 / 9, // Maintains a standard video shape
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#000",
    marginBottom: 4,
    position: "relative",
  },
  mediaPreview: {
    width: "100%",
    height: "100%",
    // Crucial for Web to prevent the "zoom"
    position: Platform.OS === "web" ? "absolute" : "relative",
    top: 0,
    left: 0,
  },
  videoOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.2)", // Dim background to make play button pop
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
    // Offset for the play icon's visual center
    paddingLeft: 4,
  },
});
