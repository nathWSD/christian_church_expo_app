import { useSmartRouter } from "@/hooks/useSmartRouter";
import Constants from "expo-constants";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { Appbar, Divider, Text, useTheme } from "react-native-paper";
import YoutubePlayer from "react-native-youtube-iframe";
import { useTranslation } from "../../src/hooks/useTranslation";

const env = Constants.expoConfig?.extra ?? {};
const API_KEY = env.YOUTUBE_API_KEY;
const CHANNEL_IDS = [env.YOUTUBE_CHANNEL_ID_1, env.YOUTUBE_CHANNEL_ID_2];

// Types
type CommentItem = {
  id: string;
  authorName: string;
  authorAvatar: string;
  text: string;
  publishedAt: string;
};
type VideoItem = {
  id: string;
  title: string;
  thumbnail: string;
  channelTitle: string;
  description: string;
};

export default function YouTubePlayerScreen() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const routerFallback = useSmartRouter();
  const theme = useTheme();
  const { t } = useTranslation();

  // RESPONSIVE DIMENSIONS
  const { width: windowWidth } = useWindowDimensions();
  const isDesktop = windowWidth > 800;
  const contentWidth = isDesktop ? 1000 : windowWidth;
  const videoHeight = contentWidth * (9 / 16);

  const flatListRef = useRef<FlatList>(null);
  const [currentVideoId, setCurrentVideoId] = useState(
    params.videoId as string,
  );
  const [currentTitle, setCurrentTitle] = useState(params.title as string);
  const [currentDesc, setCurrentDesc] = useState(params.desc as string);
  const [playing, setPlaying] = useState(false);

  const [comments, setComments] = useState<CommentItem[]>([]);
  const [relatedVideos, setRelatedVideos] = useState<VideoItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(true);
  const [loadingRelated, setLoadingRelated] = useState(true);

  // --- FETCH RELATED ---
  useEffect(() => {
    const fetchRelated = async () => {
      try {
        setLoadingRelated(true);
        const promises = CHANNEL_IDS.map(async (id) => {
          if (!id) return [];
          const res = await fetch(
            `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${id}&maxResults=6&order=date&type=video&key=${API_KEY}`,
          );
          const data = await res.json();
          return data.items || [];
        });
        const results = await Promise.all(promises);
        const combined = results.flat().map((item: any) => ({
          id: item.id.videoId,
          title: item.snippet.title,
          thumbnail: item.snippet.thumbnails.medium.url,
          channelTitle: item.snippet.channelTitle,
          description: item.snippet.description,
        }));
        setRelatedVideos(
          combined.filter((v: VideoItem) => v.id !== currentVideoId),
        );
      } catch (e) {
        //console.error(e);
      } finally {
        setLoadingRelated(false);
      }
    };
    fetchRelated();
  }, [currentVideoId]);

  // --- FETCH COMMENTS ---
  useEffect(() => {
    const fetchComments = async () => {
      try {
        setLoadingComments(true);
        const res = await fetch(
          `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&videoId=${currentVideoId}&maxResults=20&key=${API_KEY}`,
        );
        const data = await res.json();
        setComments(
          data.items?.map((item: any) => ({
            id: item.id,
            authorName: item.snippet.topLevelComment.snippet.authorDisplayName,
            authorAvatar:
              item.snippet.topLevelComment.snippet.authorProfileImageUrl,
            text: item.snippet.topLevelComment.snippet.textDisplay,
            publishedAt: new Date(
              item.snippet.topLevelComment.snippet.publishedAt,
            ).toLocaleDateString(),
          })) || [],
        );
      } catch (error) {
        setComments([]);
      } finally {
        setLoadingComments(false);
      }
    };
    fetchComments();
  }, [currentVideoId]);

  const handleSwitchVideo = (video: VideoItem) => {
    setPlaying(false);
    setCurrentVideoId(video.id);
    setCurrentTitle(video.title);
    setCurrentDesc(video.description);
    flatListRef.current?.scrollToOffset({ animated: true, offset: 0 });
    setTimeout(() => setPlaying(true), 800);
  };

  const renderComment = ({ item }: { item: CommentItem }) => (
    <View style={styles.commentContainer}>
      <Image source={{ uri: item.authorAvatar }} style={styles.avatar} />
      <View style={{ flex: 1 }}>
        <View style={styles.commentHeader}>
          <Text variant="labelMedium" style={{ fontWeight: "bold" }}>
            {item.authorName}
          </Text>
          <Text variant="bodySmall" style={{ color: "gray", marginLeft: 8 }}>
            {item.publishedAt}
          </Text>
        </View>
        <Text variant="bodyMedium" style={{ marginTop: 2, color: "#333" }}>
          {item.text}
        </Text>
      </View>
    </View>
  );

  return (
    <View style={styles.screenContainer}>
      <Appbar.Header style={styles.header}>
        <Appbar.BackAction
          iconColor="white"
          onPress={() => routerFallback.smartBack()}
        />
        <Appbar.Content
          title={t("youtube_now_playing")}
          titleStyle={styles.headerTitle}
        />
      </Appbar.Header>

      <View style={styles.contentLayout}>
        <FlatList
          ref={flatListRef}
          data={comments}
          keyExtractor={(item) => item.id}
          renderItem={renderComment}
          contentContainerStyle={[
            styles.scrollContent,
            { width: contentWidth, alignSelf: "center" },
          ]}
          ListHeaderComponent={
            <View>
              {/* PLAYER AREA */}
              <View style={[styles.playerContainer, { height: videoHeight }]}>
                <YoutubePlayer
                  key={currentVideoId}
                  height={videoHeight}
                  width={contentWidth}
                  play={playing}
                  videoId={currentVideoId}
                  onChangeState={(s: string) => {
                    if (s === "ended") setPlaying(false);
                    if (s === "playing") setPlaying(true);
                  }}
                  webViewProps={{
                    androidLayerType: "hardware",
                    allowsFullscreenVideo: true,
                  }}
                />
              </View>

              {/* VIDEO INFO */}
              <View style={styles.infoArea}>
                <Text variant="headlineSmall" style={styles.videoTitle}>
                  {currentTitle}
                </Text>
                <Text
                  variant="bodyMedium"
                  style={styles.videoDesc}
                  numberOfLines={3}
                >
                  {currentDesc}
                </Text>

                <Divider style={styles.divider} />

                {/* UP NEXT */}
                <Text variant="titleMedium" style={styles.sectionTitle}>
                  {t("youtube_up_next") || "Up Next"}
                </Text>
                {loadingRelated ? (
                  <ActivityIndicator style={{ padding: 20 }} />
                ) : (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.relatedScroll}
                  >
                    {relatedVideos.map((video) => (
                      <TouchableOpacity
                        key={video.id}
                        style={styles.relatedCard}
                        onPress={() => handleSwitchVideo(video)}
                      >
                        <Image
                          source={{ uri: video.thumbnail }}
                          style={styles.relatedImage}
                        />
                        <Text
                          numberOfLines={2}
                          variant="labelSmall"
                          style={styles.relatedText}
                        >
                          {video.title}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                )}

                <Divider style={styles.divider} />
                <Text variant="titleSmall" style={styles.sectionTitle}>
                  {t("youtube_comments")} ({comments.length})
                </Text>
              </View>
            </View>
          }
          ListEmptyComponent={
            loadingComments ? (
              <ActivityIndicator style={{ marginTop: 40 }} />
            ) : (
              <Text style={styles.noComments}>
                {t("youtube_comments_none")}
              </Text>
            )
          }
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screenContainer: { flex: 1, backgroundColor: "#f9f9f9" },
  header: { backgroundColor: "#000", height: 56 },
  headerTitle: { color: "white", fontWeight: "bold" },
  contentLayout: { flex: 1 },
  scrollContent: { backgroundColor: "white", paddingBottom: 50 },
  playerContainer: {
    backgroundColor: "black",
    justifyContent: "center",
    alignItems: "center",
  },
  infoArea: { padding: 20 },
  videoTitle: { fontWeight: "900", color: "#000", marginBottom: 8 },
  videoDesc: { color: "#666", lineHeight: 20 },
  divider: { marginVertical: 15, height: 1 },
  sectionTitle: {
    fontWeight: "bold",
    marginBottom: 12,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  relatedScroll: { marginBottom: 10 },
  relatedCard: { marginRight: 15, width: 160 },
  relatedImage: {
    width: 160,
    height: 90,
    borderRadius: 12,
    backgroundColor: "#000",
  },
  relatedText: { marginTop: 6, fontWeight: "600", color: "#222" },
  commentContainer: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#eee",
    marginRight: 15,
  },
  commentHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  noComments: { textAlign: "center", color: "gray", padding: 40 },
});
