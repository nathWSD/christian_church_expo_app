import React, { useEffect, useState } from "react";
import {
  Dimensions,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import {
  ActivityIndicator,
  Button,
  Card,
  IconButton,
  Surface,
  Text,
} from "react-native-paper";
import { WebView } from "react-native-webview";
import { useTranslation } from "../hooks/useTranslation";

type Props = {
  data: any;
  fallbackUrl: string | null;
};

export default function JsonPdfViewer({ data, fallbackUrl }: Props) {
  const { t } = useTranslation();
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [viewMode, setViewMode] = useState<"json" | "pdf">("json");

  const pages = data?.pages || [];
  const currentPage = pages[currentPageIndex];

  useEffect(() => {
    if (!data || pages.length === 0) {
      setViewMode("pdf");
    } else {
      setViewMode("json");
      setCurrentPageIndex(0);
    }
  }, [data]);

  const goToNext = () => {
    if (currentPageIndex < pages.length - 1) setCurrentPageIndex((p) => p + 1);
  };

  const goToPrev = () => {
    if (currentPageIndex > 0) setCurrentPageIndex((p) => p - 1);
  };

  // --- RENDER ORIGINAL PDF ---
  if (viewMode === "pdf") {
    if (!fallbackUrl) {
      return (
        <View style={styles.center}>
          <Text>{t("pdf_view_no_content")}</Text>
        </View>
      );
    }

    return (
      <View style={{ flex: 1 }}>
        <Surface style={styles.controls} elevation={2}>
          <Text variant="labelLarge" style={{ flex: 1 }}>
            {t("viewing_original_pdf")}
          </Text>
          {pages.length > 0 && (
            <Button onPress={() => setViewMode("json")}>
              {t("switch_to_text")}
            </Button>
          )}
        </Surface>

        {/* PLATFORM SPECIFIC RENDERING */}
        {Platform.OS === "web" ? (
          // WEB: Use Iframe for PC browsers
          <iframe
            src={fallbackUrl}
            width="100%"
            height="100%"
            style={{ border: "none" }}
            title="PDF Viewer"
          />
        ) : (
          // MOBILE: Use WebView
          <WebView
            source={{
              uri:
                Platform.OS === "android"
                  ? `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(fallbackUrl)}`
                  : fallbackUrl,
            }}
            style={{ flex: 1 }}
            startInLoadingState
            renderLoading={() => (
              <ActivityIndicator style={StyleSheet.absoluteFill} size="large" />
            )}
          />
        )}
      </View>
    );
  }

  // --- RENDER JSON CONTENT (PAGINATED) ---
  const items = currentPage?.items || [
    { type: "text", value: currentPage?.text || "" },
  ];

  return (
    <View style={styles.container}>
      <Surface style={styles.controls} elevation={2}>
        <View style={styles.row}>
          <IconButton
            icon="chevron-left"
            onPress={goToPrev}
            disabled={currentPageIndex === 0}
          />
          <Text variant="labelLarge">
            {t("pdf_view_page")} {currentPage?.page || currentPageIndex + 1}{" "}
            {t("pdf_view_of")} {pages.length}
          </Text>
          <IconButton
            icon="chevron-right"
            onPress={goToNext}
            disabled={currentPageIndex === pages.length - 1}
          />
        </View>

        <Button
          mode="text"
          onPress={() => setViewMode("pdf")}
          icon="file-pdf-box"
        >
          {t("view_original")}
        </Button>
      </Surface>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Card style={styles.pageCard}>
          <Card.Content>
            {items.map((item: any, index: number) => {
              if (item.type === "image") {
                return (
                  <Image
                    key={index}
                    source={{ uri: `data:image/png;base64,${item.value}` }}
                    style={styles.image}
                    resizeMode="contain"
                  />
                );
              } else {
                return (
                  <Text key={index} style={styles.text}>
                    {item.value}
                  </Text>
                );
              }
            })}
          </Card.Content>
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F5F5F5" },
  row: { flexDirection: "row", alignItems: "center" },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  controls: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 10,
    height: 50,
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  scrollContent: { padding: 16 },
  pageCard: {
    backgroundColor: "white",
    minHeight: Dimensions.get("window").height * 0.7,
  },
  text: { fontSize: 16, lineHeight: 24, marginBottom: 10, color: "#333" },
  image: { width: "100%", height: 300, marginBottom: 10 },
});
