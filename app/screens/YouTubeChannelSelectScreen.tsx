import { useSmartRouter } from "@/hooks/useSmartRouter";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { Appbar, Card, Text, useTheme } from "react-native-paper";
import { useTranslation } from "../../src/hooks/useTranslation";

// Access ENV vars
const env = Constants.expoConfig?.extra ?? {};
const API_KEY = env.YOUTUBE_API_KEY;
const CHANNELS = [env.YOUTUBE_CHANNEL_ID_1, env.YOUTUBE_CHANNEL_ID_2];

type ChannelInfo = {
  id: string;
  title: string;
  thumbnail: string;
  description: string;
};

export default function YouTubeChannelSelectScreen() {
  const theme = useTheme();
  const router = useRouter();
  const routerFallback = useSmartRouter();
  const { width } = useWindowDimensions();
  const [channelData, setChannelData] = useState<ChannelInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const { t } = useTranslation();

  // Desktop threshold
  const isDesktop = width > 768;

  useEffect(() => {
    const fetchChannelDetails = async () => {
      try {
        const promises = CHANNELS.map(async (id) => {
          const res = await fetch(
            `https://www.googleapis.com/youtube/v3/channels?part=snippet&id=${id}&key=${API_KEY}`,
          );
          const json = await res.json();
          const item = json.items?.[0]?.snippet;
          return {
            id: id,
            title: item?.title || "Unknown Channel",
            thumbnail: item?.thumbnails?.high?.url || "",
            description: item?.description || "",
          };
        });

        const results = await Promise.all(promises);
        setChannelData(results);
      } catch (e) {
        //console.error("Error fetching channels", e);
      } finally {
        setLoading(false);
      }
    };

    fetchChannelDetails();
  }, []);

  // Dynamic Styles based on screen size
  const logoSize = isDesktop ? 80 : 50; // Smaller on mobile (50px), Big on Desktop (80px)

  return (
    <View style={styles.outerContainer}>
      <Appbar.Header elevated style={{ backgroundColor: theme.colors.surface }}>
        <Appbar.BackAction onPress={() => routerFallback.smartBack()} />
        <Appbar.Content title={t("youtube_select_channel")} />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* CENTERED CONTENT BOX: Added alignSelf: center to fix left-lean on mobile */}
        <View style={styles.mainWrapper}>
          {loading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={theme.colors.primary} />
              <Text style={{ marginTop: 10, color: "gray" }}>
                {t("youtube_load_channels")}
              </Text>
            </View>
          ) : (
            <>
              <Text variant="headlineSmall" style={styles.instructionText}>
                {t("youtube_channel_choose") || "Choose a Channel"}
              </Text>

              <View style={styles.cardList}>
                {channelData.map((channel) => (
                  <Card
                    key={channel.id}
                    style={styles.card}
                    onPress={() =>
                      router.push({
                        pathname: "/screens/YouTubeVideoListScreen",
                        params: {
                          channelId: channel.id,
                          channelName: channel.title,
                        },
                      })
                    }
                  >
                    {/* Removed inner padding from styles.cardRow to save space on mobile */}
                    <View style={styles.cardRow}>
                      <Image
                        source={{ uri: channel.thumbnail }}
                        style={[
                          styles.logo,
                          {
                            width: logoSize,
                            height: logoSize,
                            borderRadius: logoSize / 2,
                          },
                        ]}
                      />
                      <View style={{ flex: 1, justifyContent: "center" }}>
                        <Text variant="titleLarge" style={styles.channelTitle}>
                          {channel.title}
                        </Text>
                        <Text
                          variant="bodyMedium"
                          numberOfLines={2}
                          style={styles.description}
                        >
                          {channel.description}
                        </Text>
                      </View>
                      <MaterialCommunityIcons
                        name="chevron-right"
                        size={24}
                        color={theme.colors.primary}
                      />
                    </View>
                  </Card>
                ))}
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: "#f4f7f9",
  },
  scrollContent: {
    paddingBottom: 40,
    paddingTop: 20,
  },
  mainWrapper: {
    // FIX 1: This ensures the 90% width is centered on the screen
    width: "90%",
    alignSelf: "center",
    maxWidth: 800,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 100,
  },
  instructionText: {
    textAlign: "center",
    marginBottom: 30,
    color: "#444",
    fontWeight: "bold",
  },
  cardList: {
    gap: 15,
  },
  card: {
    marginBottom: 10,
    backgroundColor: "white",
    borderRadius: 16,
    // FIX 2: Reduced padding inside the card so it feels less cramped on mobile
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderWidth: Platform.OS === "web" ? 1 : 0,
    borderColor: "#e0e6ed",
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    // Removed padding here because the Card already has padding
  },
  logo: {
    backgroundColor: "#eee",
    marginRight: 15, // Reduced slightly from 20 for mobile space
  },
  channelTitle: {
    fontWeight: "800",
    color: "#1a1a1a",
    marginBottom: 2,
  },
  description: {
    color: "#666",
    fontSize: 13,
  },
});
