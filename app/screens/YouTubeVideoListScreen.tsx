import { useSmartRouter } from "@/hooks/useSmartRouter";
import Constants from "expo-constants";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { Appbar, Card, Searchbar, Text, useTheme } from "react-native-paper";
import { useTranslation } from "../../src/hooks/useTranslation";

const env = Constants.expoConfig?.extra ?? {};
const API_KEY = env.YOUTUBE_API_KEY;

type VideoItem = {
  id: string;
  title: string;
  thumbnail: string;
  publishedAt: string;
  description: string;
};

export default function YouTubeVideoListScreen() {
  const { channelId, channelName } = useLocalSearchParams();
  const theme = useTheme();
  const router = useRouter();
  const routerFallback = useSmartRouter();
  const { t } = useTranslation();

  // RESPONSIVE LOGIC
  const { width } = useWindowDimensions();
  const isDesktop = width > 1024;
  const isTablet = width <= 1024 && width > 600;

  // Decide how many columns to show
  const numColumns = isDesktop ? 3 : isTablet ? 2 : 1;
  const maxContentWidth = 1200; // Cap width for ultra-wide monitors

  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const fetchVideos = async (query = "") => {
    setLoading(true);
    try {
      let url = `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${channelId}&maxResults=30&order=date&type=video&key=${API_KEY}`;
      if (query) url += `&q=${encodeURIComponent(query)}`;

      const res = await fetch(url);
      const data = await res.json();

      if (data.items) {
        const formatted = data.items.map((item: any) => ({
          id: item.id.videoId,
          title: item.snippet.title,
          thumbnail: item.snippet.thumbnails.high.url,
          publishedAt: new Date(item.snippet.publishedAt).toLocaleDateString(),
          description: item.snippet.description,
        }));
        setVideos(formatted);
      }
    } catch (error) {
      //console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVideos();
  }, [channelId]);

  const handleSearch = () => fetchVideos(searchQuery);

  return (
    <View style={styles.outerContainer}>
      <Appbar.Header elevated>
        <Appbar.BackAction onPress={() => routerFallback.smartBack()} />
        <Appbar.Content title={(channelName as string) || "Videos"} />
      </Appbar.Header>

      <View
        style={[
          styles.mainWrapper,
          isDesktop && { maxWidth: maxContentWidth, alignSelf: "center" },
        ]}
      >
        <View style={styles.searchContainer}>
          <Searchbar
            placeholder={t("youtube_search_with_channel")}
            onChangeText={setSearchQuery}
            value={searchQuery}
            onSubmitEditing={handleSearch}
            onIconPress={handleSearch}
            style={styles.searchBar}
          />
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
          </View>
        ) : (
          <FlatList
            key={numColumns} // Forces re-render when switching columns (rotate/resize)
            numColumns={numColumns}
            data={videos}
            keyExtractor={(item) => item.id}
            refreshControl={
              <RefreshControl
                refreshing={loading}
                onRefresh={() => fetchVideos(searchQuery)}
              />
            }
            contentContainerStyle={styles.listContent}
            columnWrapperStyle={numColumns > 1 ? styles.columnWrapper : null}
            renderItem={({ item }) => (
              <Card
                style={[
                  styles.card,
                  { width: numColumns > 1 ? `${95 / numColumns}%` : "100%" },
                ]}
                onPress={() =>
                  router.push({
                    pathname: "/screens/YouTubePlayerScreen",
                    params: {
                      videoId: item.id,
                      title: item.title,
                      desc: item.description,
                    },
                  })
                }
              >
                <Image
                  source={{ uri: item.thumbnail }}
                  style={styles.thumbnail}
                  resizeMode="cover"
                />
                <Card.Content style={styles.cardInfo}>
                  <Text
                    variant="titleMedium"
                    style={styles.videoTitle}
                    numberOfLines={2}
                  >
                    {item.title}
                  </Text>
                  <Text variant="bodySmall" style={styles.dateText}>
                    {item.publishedAt}
                  </Text>
                </Card.Content>
              </Card>
            )}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: "#f0f2f5",
  },
  mainWrapper: {
    flex: 1,
    width: "100%",
  },
  searchContainer: {
    padding: 15,
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
  },
  searchBar: {
    backgroundColor: "#f0f2f5",
    elevation: 0,
    borderRadius: 10,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  listContent: {
    padding: 15,
    paddingBottom: 40,
  },
  columnWrapper: {
    justifyContent: "space-between",
  },
  card: {
    marginBottom: 20,
    backgroundColor: "white",
    borderRadius: 12,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 5,
    overflow: "hidden",
  },
  thumbnail: {
    width: "100%",
    aspectRatio: 16 / 9, // Standard YouTube Ratio - NO MORE CUTOFF
    backgroundColor: "#000",
  },
  cardInfo: {
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  videoTitle: {
    fontWeight: "bold",
    lineHeight: 20,
    color: "#1a1a1a",
  },
  dateText: {
    color: "gray",
    marginTop: 6,
  },
});
