import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ResizeMode, Video } from "expo-av";
import React from "react";
import {
  ActivityIndicator,
  // @ts-ignore
  createElement,
  Image,
  Platform,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native";
import {
  Divider,
  IconButton,
  SegmentedButtons,
  Surface,
  Text,
  Tooltip,
  useTheme,
} from "react-native-paper";
import { WebView } from "react-native-webview";
import YoutubePlayer from "react-native-youtube-iframe"; // <--- NEW IMPORT
import JsonPdfViewer from "../JsonPdfViewer";
import { CustomAlert as Alert } from "../ui/CustomAlert";

// --- NEW HELPER: Extract YouTube ID from various URL formats ---
const getYouTubeId = (url: string | null) => {
  if (!url) return null; // Safety check for null/undefined

  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);

  // YouTube IDs are always 11 characters
  if (match && match[2].length === 11) {
    return match[2];
  }
  return null;
};

export default function ResourceViewer(props: any) {
  const { width: screenWidth } = useWindowDimensions();
  const videoHeight = (screenWidth * 9) / 16;
  const {
    activeResource,
    setActiveResource,
    signedResourceUrl,
    loadingContent,
    pdfViewMode,
    setPdfViewMode,
    jsonContent,
    t,
  } = props;

  const theme = useTheme();

  // Expiry banner logic... (keep as is)
  let expiryBanner = null;
  if (activeResource?.expires_at) {
    const expDate = new Date(activeResource.expires_at);
    const daysLeft = Math.ceil(
      (expDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24),
    );
    if (daysLeft > 0) {
      expiryBanner = (
        <Surface
          style={{
            backgroundColor: "#fff3cd",
            padding: 8,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
          }}
          elevation={1}
        >
          <MaterialCommunityIcons
            name="clock-outline"
            size={20}
            color="#856404"
          />
          <Text style={{ color: "#856404", marginLeft: 8 }}>
            {t("content_expires_in")} {daysLeft} {t("days")} (
            {expDate.toLocaleDateString()})
          </Text>
        </Surface>
      );
    }
  }

  // --- SAFETY CHECK: If no URL is present yet, show loader instead of crashing ---
  if (activeResource?.type === "youtube" && !signedResourceUrl) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#000",
        }}
      >
        <ActivityIndicator color="white" />
      </View>
    );
  }

  const needsSigning =
    activeResource?.type !== "pdf" &&
    activeResource?.type !== "text" &&
    activeResource?.type !== "youtube";

  if (loadingContent || (needsSigning && !signedResourceUrl)) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        {expiryBanner}
        <ActivityIndicator size="large" />
      </View>
    );
  }

  // --- NEW: YOUTUBE PLAYER RENDERING ---
  if (activeResource?.type === "youtube") {
    const videoId = getYouTubeId(signedResourceUrl!);
    const isWeb = Platform.OS === "web";

    // FALLBACK UI: If the URL is not a valid YouTube link
    if (!videoId) {
      return (
        <View
          style={{
            flex: 1,
            backgroundColor: "#1a1a1a",
            justifyContent: "center",
            alignItems: "center",
            padding: 20,
          }}
        >
          <View
            style={{ position: "absolute", top: 15, right: 15, zIndex: 10 }}
          >
            <IconButton
              icon="close"
              mode="contained"
              containerColor="red"
              iconColor="white"
              onPress={() => setActiveResource(null)}
            />
          </View>

          <MaterialCommunityIcons
            name="video-off-outline"
            size={80}
            color="#666"
          />
          <Surface
            style={{
              padding: 20,
              borderRadius: 12,
              marginTop: 20,
              backgroundColor: "#333",
              alignItems: "center",
            }}
            elevation={2}
          >
            <Text
              variant="titleMedium"
              style={{ color: "white", textAlign: "center" }}
            >
              {t("invalid_youtube_link") || "Not a valid YouTube video link"}
            </Text>
            <Text
              variant="bodySmall"
              style={{ color: "#aaa", marginTop: 8, textAlign: "center" }}
            >
              {signedResourceUrl}
            </Text>
          </Surface>
        </View>
      );
    }

    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "black",
          justifyContent: "center",
          position: "relative",
        }}
      >
        <View
          style={{
            position: "absolute",
            top: 15,
            right: 15,
            zIndex: 9999,
            elevation: 10,
          }}
        >
          <Tooltip title={t("close_viewer")}>
            <IconButton
              icon="close"
              mode="contained"
              containerColor="rgba(255, 50, 50, 0.8)"
              iconColor="white"
              size={30}
              style={{ margin: 0 }}
              onPress={() => setActiveResource(null)}
            />
          </Tooltip>
        </View>

        {isWeb ? (
          // Web natively supports iframes perfectly
          <iframe
            src={`https://www.youtube.com/embed/${videoId}?autoplay=1`}
            style={{ width: "100%", height: "100%", border: "none" }}
            allowFullScreen
            allow="autoplay; encrypted-media"
          />
        ) : (
          // Mobile uses the library
          <View style={{ width: screenWidth, height: videoHeight }}>
            <YoutubePlayer
              height={videoHeight}
              width={screenWidth}
              play={true}
              videoId={videoId}
              // --- ADDED PLAYER PARAMS ---
              initialPlayerParams={{
                controls: true, // Force controls to show
                showClosedCaptions: true,
                rel: false, // Don't show related videos from other channels
                preventFullScreen: false, // Allow full screen mode
              }}
              //onError={(e) => Alert.alert(t("error"), "YouTube Playback Error")}
            />
          </View>
        )}
      </View>
    );
  }

  // AUDIO / VIDEO
  if (activeResource?.type === "video" || activeResource?.type === "audio") {
    const isWeb = Platform.OS === "web";
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "black",
          justifyContent: "center",
          alignItems: "center",
          width: "100%",
          height: "100%",
          position: "relative",
        }}
      >
        <View
          style={{
            position: "absolute",
            top: 15,
            right: 15,
            zIndex: 9999,
            elevation: 10,
          }}
        >
          <Tooltip title={t("close_viewer")}>
            <IconButton
              icon="close"
              mode="contained"
              containerColor="rgba(255, 50, 50, 0.8)"
              iconColor="white"
              size={30}
              style={{ margin: 0 }}
              onPress={() => setActiveResource(null)}
            />
          </Tooltip>
        </View>
        {isWeb ? (
          createElement(activeResource.type === "video" ? "video" : "audio", {
            src: signedResourceUrl,
            controls: true,
            autoPlay: true,
            style: {
              width: activeResource.type === "video" ? "100%" : "60%",
              height: activeResource.type === "video" ? "100%" : "54px",
              maxHeight: "90vh",
              maxWidth: "1000px",
              outline: "none",
              borderRadius: "8px",
              boxShadow: "0px 4px 12px rgba(0,0,0,0.5)",
            },
          })
        ) : (
          <Video
            style={{
              width: "100%",
              height: activeResource.type === "audio" ? 120 : "100%",
              alignSelf: "center",
            }}
            source={{
              uri: signedResourceUrl!,
              overrideFileExtensionAndroid:
                activeResource.type === "video" ? "mp4" : "mp3",
            }}
            useNativeControls
            shouldPlay
            resizeMode={ResizeMode.CONTAIN}
            onError={() => Alert.alert(t("error"), t("error_try_again"))}
          />
        )}
      </View>
    );
  }

  // IMAGE
  if (activeResource?.type === "image") {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "black",
          justifyContent: "center",
          position: "relative",
        }}
      >
        <View
          style={{
            position: "absolute",
            top: 15,
            right: 15,
            zIndex: 9999,
            elevation: 10,
          }}
        >
          <Tooltip title={t("close_viewer")}>
            <IconButton
              icon="close"
              mode="contained"
              containerColor="rgba(255, 50, 50, 0.8)"
              iconColor="white"
              size={30}
              style={{ margin: 0 }}
              onPress={() => setActiveResource(null)}
            />
          </Tooltip>
        </View>
        <Image
          source={{ uri: signedResourceUrl! }}
          style={{ width: "100%", height: "100%" }}
          resizeMode="contain"
        />
      </View>
    );
  }

  // TEXT
  if (activeResource?.type === "text") {
    return (
      <View
        style={{ flex: 1, backgroundColor: "#f5f5f5", position: "relative" }}
      >
        <ScrollView contentContainerStyle={{ padding: 20 }}>
          <Surface
            style={{
              padding: 20,
              borderRadius: 8,
              minHeight: 200,
              backgroundColor: "white",
            }}
            elevation={2}
          >
            <Text
              variant="headlineSmall"
              style={{ marginBottom: 15, color: theme.colors.primary }}
            >
              {activeResource.title}
            </Text>
            <Divider style={{ marginBottom: 15 }} />
            <Text variant="bodyLarge" style={{ lineHeight: 24, fontSize: 16 }}>
              {activeResource.content}
            </Text>
          </Surface>
        </ScrollView>
        <Tooltip title={t("close_viewer")}>
          <IconButton
            icon="close"
            mode="contained"
            containerColor={theme.colors.primary}
            iconColor="white"
            size={30}
            style={{ position: "absolute", top: 20, right: 20, margin: 0 }}
            onPress={() => setActiveResource(null)}
          />
        </Tooltip>
      </View>
    );
  }

  // PDF
  if (activeResource?.type === "pdf") {
    return (
      <View style={{ flex: 1 }}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "flex-end",
            padding: 10,
            backgroundColor: "#f0f0f0",
          }}
        >
          <SegmentedButtons
            value={pdfViewMode}
            onValueChange={(val) => setPdfViewMode(val as "pdf" | "text")}
            buttons={[
              { value: "pdf", label: t("view_pdf"), icon: "file-pdf-box" },
              {
                value: "text",
                label: t("view_text"),
                icon: "text-box-outline",
              },
            ]}
            style={{ flex: 1, minWidth: 200 }}
            density="small"
          />
        </View>
        {pdfViewMode === "text" ? (
          <JsonPdfViewer data={jsonContent} fallbackUrl={signedResourceUrl!} />
        ) : (
          <View style={{ flex: 1, backgroundColor: "#eee" }}>
            {Platform.OS === "web" ? (
              <iframe
                src={signedResourceUrl!}
                width="100%"
                height="100%"
                style={{ border: "none" }}
              />
            ) : (
              <WebView
                source={{
                  uri:
                    Platform.OS === "android"
                      ? `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(signedResourceUrl!)}`
                      : signedResourceUrl!,
                }}
                style={{ flex: 1 }}
                startInLoadingState
                renderLoading={() => (
                  <ActivityIndicator
                    style={{ position: "absolute", top: "50%", left: "50%" }}
                  />
                )}
              />
            )}
          </View>
        )}
      </View>
    );
  }

  return null;
}
