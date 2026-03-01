import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ResizeMode, Video } from "expo-av";
import React, { useEffect, useState } from "react";
import {
  Dimensions,
  Image,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { ActivityIndicator, Portal } from "react-native-paper";
import { WebView } from "react-native-webview";

type Props = {
  url: string | null;
  type: string; // 'image' | 'video' | 'pdf' | 'audio'
  onClose: () => void;
};

export default function FloatingMediaPlayer({ url, type, onClose }: Props) {
  const [minimized, setMinimized] = useState(false);
  const [dimensions, setDimensions] = useState(Dimensions.get("window"));

  useEffect(() => {
    const subscription = Dimensions.addEventListener("change", ({ window }) => {
      setDimensions(window);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (url) setMinimized(false);
  }, [url]);

  if (!url) return null;

  const isWeb = Platform.OS === "web";

  const renderMedia = () => {
    // Force re-mount on mode switch to recalculate native control positions
    const mediaKey = `${url}-${minimized ? "mini" : "full"}`;

    if (type === "image") {
      return (
        <Image
          source={{ uri: url }}
          style={styles.mediaElement}
          resizeMode="contain"
        />
      );
    }

    if (type === "video" || type === "audio") {
      return (
        <View style={styles.mediaWrapper}>
          {/* BACKGROUND ICON (Behind the player) */}
          {type === "audio" && (
            <View style={styles.audioBackground} pointerEvents="none">
              <MaterialCommunityIcons
                name="music-note"
                size={minimized ? 60 : 120}
                color="rgba(255,255,255,0.2)"
              />
            </View>
          )}

          <Video
            key={mediaKey}
            source={{ uri: url, overrideFileExtensionAndroid: "mp4" }}
            style={[
              styles.mediaElement,
              // Audio controls on web sometimes need a specific height to appear
              type === "audio" && isWeb && { height: 60, marginTop: "auto" },
            ]}
            useNativeControls={true}
            resizeMode={ResizeMode.CONTAIN}
            shouldPlay={true}
            // Important for interaction
            pointerEvents="auto"
          />
        </View>
      );
    }

    if (type === "pdf" || type === "file") {
      if (isWeb) {
        return <iframe src={url} style={styles.webFrame} title="File Viewer" />;
      }
      return (
        <WebView
          source={{
            uri:
              Platform.OS === "android"
                ? `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(url)}`
                : url,
          }}
          style={styles.mediaElement}
          startInLoadingState
          renderLoading={() => (
            <ActivityIndicator color="white" style={StyleSheet.absoluteFill} />
          )}
        />
      );
    }
    return null;
  };

  return (
    <Portal>
      <View
        style={[
          minimized ? styles.miniContainer : styles.fullContainer,
          !minimized && { width: dimensions.width, height: dimensions.height },
        ]}
      >
        {/* MEDIA CONTENT - Ensure this is the base layer */}
        <View style={styles.contentArea}>{renderMedia()}</View>

        {/* CONTROLS OVERLAY - Top Buttons only */}
        <View style={styles.overlayWrapper} pointerEvents="box-none">
          <View style={styles.topBar} pointerEvents="box-none">
            {minimized ? (
              <View style={styles.miniHeader} pointerEvents="box-none">
                <TouchableOpacity
                  onPress={() => setMinimized(false)}
                  style={styles.iconBtn}
                >
                  <MaterialCommunityIcons
                    name="arrow-expand"
                    size={18}
                    color="white"
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={onClose}
                  style={[styles.iconBtn, { backgroundColor: "#ff4444" }]}
                >
                  <MaterialCommunityIcons
                    name="close"
                    size={18}
                    color="white"
                  />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.fullHeader} pointerEvents="box-none">
                <TouchableOpacity
                  onPress={() => setMinimized(true)}
                  style={styles.fullBtn}
                >
                  <MaterialCommunityIcons
                    name="chevron-down"
                    size={32}
                    color="white"
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={onClose}
                  style={[styles.fullBtn, { backgroundColor: "#ff4444" }]}
                >
                  <MaterialCommunityIcons
                    name="close"
                    size={24}
                    color="white"
                  />
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </View>
    </Portal>
  );
}

const styles = StyleSheet.create({
  fullContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    backgroundColor: "black",
    zIndex: 10000,
  },
  miniContainer: {
    position: "absolute",
    bottom: 100,
    right: 20,
    width: 320, // Slightly wider for better control bar fit
    height: 180,
    backgroundColor: "#1a1a1a",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    overflow: "hidden",
    zIndex: 10000,
    elevation: 10,
    shadowColor: "#000",
    shadowOpacity: 0.5,
    shadowRadius: 10,
  },
  contentArea: {
    flex: 1,
  },
  mediaWrapper: {
    flex: 1,
    backgroundColor: "transparent",
    justifyContent: "center",
  },
  mediaElement: {
    width: "100%",
    height: "100%",
    backgroundColor: "transparent",
  },
  audioBackground: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    zIndex: -1, // Ensure it stays behind the video/controls
  },
  webFrame: {
    width: "100%",
    height: "100%",
    borderWidth: 0,
  },
  overlayWrapper: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 11000,
  },
  topBar: {
    width: "100%",
  },
  fullHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "web" ? 20 : 40,
  },
  miniHeader: {
    flexDirection: "row",
    justifyContent: "flex-end",
    padding: 8,
    gap: 8,
    backgroundColor: "transparent",
  },
  fullBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
  },
});
