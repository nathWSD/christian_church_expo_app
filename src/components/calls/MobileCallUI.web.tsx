import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  ParticipantView,
  useCall,
  useCallStateHooks,
} from "@stream-io/video-react-sdk";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { useAuth } from "../../context/AuthContext";
import { useTranslation } from "../../hooks/useTranslation";

const { height } = Dimensions.get("window");

const TopIndicators = ({ isRecording }: { isRecording: boolean }) => {
  const anim = useRef(new Animated.Value(1)).current;
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (isRecording) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(anim, {
            toValue: 0,
            duration: 800,
            useNativeDriver: false,
          }),
          Animated.timing(anim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: false,
          }),
        ]),
      ).start();
    } else {
      anim.setValue(1);
    }
  }, [isRecording]);

  const formatTime = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0)
      return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <View style={styles.topIndicatorsContainer}>
      {isRecording && (
        <View style={styles.recWrapper}>
          <Animated.View style={[styles.recDot, { opacity: anim }]} />
          <Text style={styles.recText}>REC</Text>
        </View>
      )}
      <Text style={styles.timerText}>{formatTime(seconds)}</Text>
    </View>
  );
};

const FloatingEmoji = ({ emoji, user }: { emoji: string; user: string }) => {
  const animatedValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(animatedValue, {
      toValue: 1,
      duration: 2500,
      useNativeDriver: false,
    }).start();
  }, []);

  const translateY = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -height - 100],
  });
  const opacity = animatedValue.interpolate({
    inputRange: [0, 0.8, 1],
    outputRange: [1, 1, 0],
  });

  return (
    <Animated.View
      style={[
        styles.floatingEmojiContainer,
        { opacity, transform: [{ translateY }] },
      ]}
    >
      <Text style={styles.floatingEmojiText}>{emoji}</Text>
      <Text style={styles.floatingEmojiUser}>{user}</Text>
    </Animated.View>
  );
};

interface MobileCallUIProps {
  handleHangup: () => void;
  messages: { id: string; user: string; text: string; time: Date }[];
  chatText: string;
  setChatText: (text: string) => void;
  sendMessage: () => void;
  unreadCount: number;
  resetUnread: () => void;
  raisedHands: string[];
  toggleHand: () => void;
  emojis: { id: string; emoji: string; user: string }[];
  sendEmoji: (emoji: string) => void;
  screenShareGrants: string[];
  toggleScreenShareGrant: (userId: string) => void;
  isRecording: boolean;
  adminToggleParticipant: (
    userId: string,
    track: "audio" | "video",
    mute: boolean,
  ) => void;
}

export default function MobileCallUI({
  handleHangup,
  messages,
  chatText,
  setChatText,
  sendMessage,
  unreadCount,
  resetUnread,
  raisedHands,
  toggleHand,
  emojis,
  sendEmoji,
  screenShareGrants,
  toggleScreenShareGrant,
  isRecording,
  adminToggleParticipant,
}: MobileCallUIProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [chatOpen, setChatOpen] = useState(false);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);

  const call = useCall();
  const {
    useCameraState,
    useMicrophoneState,
    useParticipants,
    useCallCallingState,
    useScreenShareState,
  } = useCallStateHooks();
  const { status: camStatus } = useCameraState();
  const { status: micStatus } = useMicrophoneState();
  const { status: screenShareStatus } = useScreenShareState();

  const participants = useParticipants();
  const callingState = useCallCallingState();

  const toggleScreenShare = async () => {
    try {
      if (call) await call.screenShare.toggle();
    } catch (e) {
      //console.warn("Screen share error:", e);
    }
  };

  const toggleChat = () => {
    setChatOpen(!chatOpen);
    if (!chatOpen) resetUnread();
  };
  const toggleCamera = async () => {
    try {
      if (call) await call.camera.toggle();
    } catch (e) {}
  };
  const toggleMic = async () => {
    try {
      if (call) await call.microphone.toggle();
    } catch (e) {}
  };

  if (callingState !== "joined" || !call) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "black",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ActivityIndicator size="large" color="white" />
        <Text style={{ color: "white", marginTop: 15 }}>{t("join_call")}</Text>
      </View>
    );
  }

  const renderVideoGrid = () => {
    let safeParticipants = participants.filter((p) => p && p.sessionId);

    const screenShareParticipant = safeParticipants.find((p) => {
      const tracks = p.publishedTracks || [];
      return (
        tracks.includes(3 as any) || tracks.includes("screenShareTrack" as any)
      );
    });

    if (screenShareParticipant) {
      return (
        <View
          style={{
            flex: 1,
            flexDirection: "column",
            width: "100%",
            paddingBottom: 100,
          }}
        >
          <View style={{ flex: 3, padding: 10 }}>
            <View
              style={{
                flex: 1,
                backgroundColor: "#111",
                borderRadius: 12,
                overflow: "hidden",
              }}
            >
              <ParticipantView
                key={`sharing-web-${screenShareParticipant.sessionId}-${screenShareParticipant.publishedTracks?.join("-")}`}
                participant={screenShareParticipant}
                trackType={"screenShareTrack" as any}
              />
            </View>
          </View>

          <View style={{ height: 150 }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 10, gap: 10 }}
            >
              {safeParticipants.map((p) => (
                <View
                  key={`mini-web-${p.sessionId}`}
                  style={{
                    width: 140,
                    height: "100%",
                    borderRadius: 12,
                    overflow: "hidden",
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <ParticipantView participant={p} />
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      );
    }

    const count = safeParticipants.length;
    if (count === 0) return null;

    return (
      <ScrollView contentContainerStyle={styles.gridContainer}>
        {safeParticipants.map((p) => {
          let itemStyle: any = { width: "48%", height: 250, margin: "1%" };
          if (count === 1)
            itemStyle = {
              width: "100%",
              height: height * 0.85,
              marginVertical: "1%",
            };
          else if (count === 2)
            itemStyle = {
              width: "100%",
              height: height * 0.4,
              marginVertical: "1%",
            };

          const hasHandRaised = raisedHands.includes(p.userId);

          return (
            <View
              key={p.sessionId}
              style={[
                styles.gridItem,
                itemStyle,
                { borderRadius: 12, overflow: "hidden" },
              ]}
            >
              <View style={{ flex: 1 }}>
                <ParticipantView participant={p} />
              </View>
              {user?.role === "admin" && p.userId !== user?.user_id && (
                <View style={styles.adminMobileControlsOverlay}>
                  <TouchableOpacity
                    style={styles.adminOverlayBtn}
                    onPress={() =>
                      adminToggleParticipant(
                        p.userId,
                        "audio",
                        p.publishedTracks?.includes("audio" as any) ||
                          p.publishedTracks?.includes(1 as any),
                      )
                    }
                  >
                    <MaterialCommunityIcons
                      name={
                        p.publishedTracks?.includes("audio" as any) ||
                        p.publishedTracks?.includes(1 as any)
                          ? "microphone"
                          : "microphone-off"
                      }
                      size={18}
                      color={
                        p.publishedTracks?.includes("audio" as any) ||
                        p.publishedTracks?.includes(1 as any)
                          ? "white"
                          : "red"
                      }
                    />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.adminOverlayBtn}
                    onPress={() =>
                      adminToggleParticipant(
                        p.userId,
                        "video",
                        p.publishedTracks?.includes("video" as any) ||
                          p.publishedTracks?.includes(2 as any),
                      )
                    }
                  >
                    <MaterialCommunityIcons
                      name={
                        p.publishedTracks?.includes("video" as any) ||
                        p.publishedTracks?.includes(2 as any)
                          ? "video"
                          : "video-off"
                      }
                      size={18}
                      color={
                        p.publishedTracks?.includes("video" as any) ||
                        p.publishedTracks?.includes(2 as any)
                          ? "white"
                          : "red"
                      }
                    />
                  </TouchableOpacity>
                </View>
              )}

              {hasHandRaised && (
                <View style={styles.raisedHandIndicatorOverlay}>
                  <MaterialCommunityIcons
                    name="hand-back-right"
                    size={24}
                    color="#FFD700"
                  />
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
    );
  };

  const isMyHandRaised = raisedHands.includes(user?.user_id || "");
  const canShareScreen =
    user?.role === "admin" || screenShareGrants.includes(user?.user_id || "");

  return (
    <View style={styles.container}>
      {" "}
      <TopIndicators isRecording={isRecording} />
      <View style={styles.videoGridFill}>{renderVideoGrid()}</View>
      <View style={styles.floatingEmojisContainer} pointerEvents="none">
        {emojis.map((e) => (
          <FloatingEmoji key={e.id} emoji={e.emoji} user={e.user} />
        ))}
      </View>
      <View style={[styles.topOverlay, { top: 20 }]}>
        <TouchableOpacity style={styles.topBtn} onPress={handleHangup}>
          <MaterialCommunityIcons name="chevron-left" size={28} color="white" />
          <Text style={styles.topBtnText}>{t("back") || "Back"}</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.bottomOverlay}>
        {emojiPickerOpen && (
          <View style={styles.emojiPicker}>
            {["👍", "❤️", "😂", "👏", "🎉"].map((emj) => (
              <TouchableOpacity
                key={emj}
                onPress={() => {
                  sendEmoji(emj);
                  setEmojiPickerOpen(false);
                }}
              >
                <Text style={styles.emojiTextBtn}>{emj}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.controlsPill}
        >
          <TouchableOpacity onPress={toggleChat} style={styles.controlBtn}>
            <MaterialCommunityIcons
              name="chat-processing"
              size={24}
              color="white"
            />
            {unreadCount > 0 && !chatOpen && (
              <View style={styles.unreadBadge}>
                <Text style={styles.badgeText}>{unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
          <TouchableOpacity onPress={toggleCamera} style={styles.controlBtn}>
            <MaterialCommunityIcons
              name={camStatus === "enabled" ? "video" : "video-off"}
              size={24}
              color={camStatus === "enabled" ? "white" : "red"}
            />
          </TouchableOpacity>
          <TouchableOpacity onPress={toggleMic} style={styles.controlBtn}>
            <MaterialCommunityIcons
              name={micStatus === "enabled" ? "microphone" : "microphone-off"}
              size={24}
              color={micStatus === "enabled" ? "white" : "red"}
            />
          </TouchableOpacity>

          {canShareScreen && (
            <TouchableOpacity
              onPress={toggleScreenShare}
              style={[
                styles.controlBtn,
                screenShareStatus === "enabled" && {
                  backgroundColor: "rgba(0, 122, 255, 0.4)",
                },
              ]}
            >
              <MaterialCommunityIcons
                name={
                  screenShareStatus === "enabled"
                    ? "monitor-share"
                    : "monitor-off"
                }
                size={24}
                color={screenShareStatus === "enabled" ? "#007AFF" : "white"}
              />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={toggleHand}
            style={[
              styles.controlBtn,
              isMyHandRaised && { backgroundColor: "rgba(255, 215, 0, 0.4)" },
            ]}
          >
            <MaterialCommunityIcons
              name="hand-back-right"
              size={24}
              color={isMyHandRaised ? "#FFD700" : "white"}
            />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setEmojiPickerOpen(!emojiPickerOpen)}
            style={styles.controlBtn}
          >
            <MaterialCommunityIcons
              name="emoticon-outline"
              size={24}
              color="white"
            />
          </TouchableOpacity>
          <TouchableOpacity style={styles.hangupBtn} onPress={handleHangup}>
            <MaterialCommunityIcons
              name="phone-hangup"
              size={24}
              color="white"
            />
          </TouchableOpacity>
        </ScrollView>
      </View>
      {/* FINAL RESPONSIVE CHAT UI */}
      {chatOpen && (
        <View style={styles.chatOverlayWrapper}>
          <TouchableWithoutFeedback onPress={() => setChatOpen(false)}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          <View style={styles.chatContainer}>
            <View style={styles.chatHeader}>
              <Text style={styles.chatTitle}>{t("chat_open")}</Text>
              <TouchableOpacity onPress={() => setChatOpen(false)}>
                <MaterialCommunityIcons name="close" size={24} color="black" />
              </TouchableOpacity>
            </View>
            <ScrollView
              style={styles.messageList}
              ref={scrollViewRef}
              onContentSizeChange={() =>
                scrollViewRef.current?.scrollToEnd({ animated: true })
              }
            >
              {messages.map((m, i) => {
                const isMe = m.user === (user?.full_name || "Me");
                return (
                  <View
                    key={i}
                    style={[
                      styles.bubbleWrapper,
                      { alignSelf: isMe ? "flex-end" : "flex-start" },
                    ]}
                  >
                    {!isMe && (
                      <Text style={styles.senderNameLabel}>{m.user}</Text>
                    )}
                    <View
                      style={[
                        styles.bubbleContainer,
                        isMe ? styles.bubbleMe : styles.bubbleOther,
                      ]}
                    >
                      <Text style={isMe ? styles.textMe : styles.textOther}>
                        {m.text}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
            <View style={styles.inputArea}>
              <TextInput
                style={styles.input}
                value={chatText}
                onChangeText={setChatText}
                placeholder={t("type_input_call")}
                onSubmitEditing={sendMessage}
                blurOnSubmit={false}
              />
              <TouchableOpacity onPress={sendMessage} style={styles.sendBtn}>
                <MaterialCommunityIcons name="send" size={20} color="white" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  topIndicatorsContainer: {
    position: "absolute",
    top: 25,
    right: 20,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    zIndex: 999,
    gap: 12,
  },
  recWrapper: { flexDirection: "row", alignItems: "center" },
  recDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "red",
    marginRight: 6,
  },
  recText: { color: "white", fontWeight: "bold", fontSize: 12 },
  timerText: {
    color: "white",
    fontWeight: "bold",
    fontSize: 14,
    fontVariant: ["tabular-nums"],
  },
  recContainer: {
    position: "absolute",
    top: 25,
    right: 25,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    zIndex: 999,
  },
  adminMobileControlsOverlay: {
    position: "absolute",
    bottom: 10,
    left: 10,
    flexDirection: "row",
    gap: 8,
    backgroundColor: "rgba(0,0,0,0.6)",
    padding: 6,
    borderRadius: 8,
  },
  adminOverlayBtn: {
    backgroundColor: "rgba(255,255,255,0.2)",
    padding: 4,
    borderRadius: 20,
  },
  container: { flex: 1, backgroundColor: "black" },
  videoGridFill: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1,
    paddingBottom: 80,
  },
  gridContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignContent: "flex-start",
    paddingBottom: 100,
  },
  gridItem: { padding: 4, borderRadius: 12, overflow: "hidden" },
  raisedHandIndicatorOverlay: {
    position: "absolute",
    top: 10,
    right: 10,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 20,
    padding: 6,
  },
  topOverlay: {
    position: "absolute",
    left: 20,
    right: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    zIndex: 10,
  },
  topBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  topBtnText: {
    color: "white",
    fontSize: 16,
    fontWeight: "600",
    marginLeft: 4,
  },
  bottomOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 35,
    alignItems: "center",
    zIndex: 10,
  },
  controlsPill: {
    flexDirection: "row",
    backgroundColor: "rgba(30, 30, 30, 0.85)",
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 35,
    gap: 10,
    alignItems: "center",
  },
  controlBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({ web: { cursor: "pointer" } as any }),
  },
  hangupBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#ff3b30",
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({ web: { cursor: "pointer" } as any }),
  },
  unreadBadge: {
    position: "absolute",
    top: 0,
    right: 0,
    backgroundColor: "red",
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "white", fontSize: 10, fontWeight: "bold" },
  emojiPicker: {
    flexDirection: "row",
    backgroundColor: "rgba(30, 30, 30, 0.95)",
    padding: 10,
    borderRadius: 25,
    marginBottom: 10,
    gap: 15,
  },
  emojiTextBtn: { fontSize: 28, cursor: "pointer" as any },
  floatingEmojisContainer: {
    position: "absolute",
    bottom: 120,
    right: 20,
    width: 60,
    height: 250,
    zIndex: 5,
  },
  floatingEmojiContainer: {
    position: "absolute",
    bottom: 0,
    alignItems: "center",
  },
  floatingEmojiText: { fontSize: 40 },
  floatingEmojiUser: {
    color: "white",
    fontSize: 10,
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 4,
    borderRadius: 4,
    marginTop: 2,
    overflow: "hidden",
  },

  // UPDATED RESPONSIVE CHAT OVERLAY
  chatOverlayWrapper: {
    // 1. On Web, 'fixed' locks it to the screen so the browser CANNOT scroll it away
    ...Platform.select({
      web: { position: "fixed" as any },
      default: { ...StyleSheet.absoluteFillObject },
    }),
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
    // 2. Change from flex-start to flex-end so it sits at the absolute bottom
    justifyContent: "flex-end",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.5)", // Darken the background slightly
  },
  chatContainer: {
    width: "100%",
    maxWidth: 500, // Keeps it from looking weird if the phone is landscape
    // 3. Make it small/collapsed as requested (e.g., 45% of the screen)
    height: "45%",
    backgroundColor: "#fff",
    borderTopLeftRadius: 20, // Curve the top edges like a bottom sheet
    borderTopRightRadius: 20,
    padding: 12,
    // 4. Ensure there is padding at the bottom so the input isn't cut off
    paddingBottom: Platform.OS === "web" ? 20 : 12,
    display: "flex",
    flexDirection: "column",
    shadowColor: "#000",
    shadowOpacity: 0.5,
    shadowRadius: 10,
  },
  chatHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    paddingBottom: 8,
    marginBottom: 8,
  },
  chatTitle: { fontWeight: "bold", fontSize: 16, color: "black" },
  messageList: { flex: 1 },
  inputArea: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
    paddingBottom: 5,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 10,
    outlineStyle: "none" as any,
    fontSize: 14,
  },
  sendBtn: {
    backgroundColor: "#007bff",
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer" as any,
  },
  bubbleWrapper: { marginVertical: 4, maxWidth: "85%" },
  senderNameLabel: {
    fontSize: 10,
    color: "#666",
    marginBottom: 2,
    marginLeft: 4,
    fontWeight: "bold",
  },
  bubbleContainer: {
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  bubbleMe: { backgroundColor: "#007AFF", borderBottomRightRadius: 4 },
  bubbleOther: { backgroundColor: "#E5E5EA", borderBottomLeftRadius: 4 },
  textMe: { color: "white", fontSize: 14 },
  textOther: { color: "black", fontSize: 14 },
});
