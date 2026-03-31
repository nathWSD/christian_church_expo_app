//DestokCallUI.web.tsx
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
  FlatList,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Tooltip } from "react-native-paper";
import { useAuth } from "../../context/AuthContext";
import { useTranslation } from "../../hooks/useTranslation";

const { height } = Dimensions.get("window");

const TopIndicators = ({ isRecording }: { isRecording: boolean }) => {
  const anim = useRef(new Animated.Value(1)).current;
  const [seconds, setSeconds] = useState(0);

  // Meeting Timer Logic
  useEffect(() => {
    const interval = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  // Blinking REC Logic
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

interface CallUIProps {
  callType: string;
  handleHangup: () => void;
  messages: { id: string; user: string; text: string; time: Date }[];
  chatText: string;
  setChatText: (text: string) => void;
  sendMessage: () => void;
  unreadCount: number;
  resetUnread: () => void;
  toggleFullscreen?: () => void;
  isFullScreen?: boolean;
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

export default function DesktopCallUI({
  handleHangup,
  messages,
  chatText,
  setChatText,
  sendMessage,
  unreadCount,
  resetUnread,
  toggleFullscreen,
  isFullScreen,
  raisedHands,
  toggleHand,
  emojis,
  sendEmoji,
  screenShareGrants,
  toggleScreenShareGrant,
  isRecording,
  adminToggleParticipant,
}: CallUIProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const scrollViewRef = useRef<ScrollView>(null);

  const [chatOpen, setChatOpen] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);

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

  const togglePanel = (panel: "chat" | "participants") => {
    if (panel === "chat") {
      setChatOpen(!chatOpen);
      setShowParticipants(false);
      if (!chatOpen) resetUnread();
    } else {
      setShowParticipants(!showParticipants);
      setChatOpen(false);
    }
  };

  const toggleCamera = async () => {
    try {
      if (call) await call.camera.toggle();
    } catch (e) {
      //console.warn(e);
    }
  };
  const toggleMic = async () => {
    try {
      if (call) await call.microphone.toggle();
    } catch (e) {
      //console.warn(e);
    }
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

    // Fixed screening identification!
    const screenShareParticipant = safeParticipants.find(
      (p) => p.publishedTracks?.includes(3 as any) || (p as any).hasScreenShare,
    );

    safeParticipants.sort((a, b) => {
      const aAdmin = (a.custom as any)?.role === "admin";
      const bAdmin = (b.custom as any)?.role === "admin";
      if (aAdmin && !bAdmin) return -1;
      if (bAdmin && !aAdmin) return 1;
      if (a.isLocalParticipant && !b.isLocalParticipant) return -1;
      if (b.isLocalParticipant && !a.isLocalParticipant) return 1;
      return 0;
    });

    const count = safeParticipants.length;
    if (count === 0) return null;

    if (screenShareParticipant) {
      return (
        <View
          style={{
            flex: 1,
            flexDirection: "column",
            paddingBottom: 100,
            width: "100%",
          }}
        >
          <View
            style={{
              flex: 4,
              padding: 10,
              borderRadius: 12,
              overflow: "hidden",
              backgroundColor: "#111",
            }}
          >
            <ParticipantView
              participant={screenShareParticipant}
              trackType={"screenShareTrack" as any}
            />
            <View style={styles.screenShareLabel}>
              <Text
                style={{ color: "white", fontSize: 12, fontWeight: "bold" }}
              >
                {screenShareParticipant.name || "User"} {t("user_is_sharing")}
              </Text>
            </View>
          </View>

          <View style={{ height: 160 }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 10, gap: 10 }}
            >
              {safeParticipants.map((p) => {
                const hasHandRaised = raisedHands.includes(p.userId);
                return (
                  <View
                    key={p.sessionId}
                    style={{
                      width: 200,
                      height: "100%",
                      borderRadius: 12,
                      overflow: "hidden",
                    }}
                  >
                    <ParticipantView participant={p} />
                    {hasHandRaised && (
                      <View style={styles.raisedHandIndicatorOverlay}>
                        <MaterialCommunityIcons
                          name="hand-back-right"
                          size={20}
                          color="#FFD700"
                        />
                      </View>
                    )}
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      );
    }

    return (
      <ScrollView contentContainerStyle={styles.gridContainer}>
        {safeParticipants.map((p) => {
          let itemStyle: any = { width: "48%", height: 350, margin: "1%" };
          if (count === 1)
            itemStyle = {
              width: "80%",
              height: 600,
              maxWidth: 1000,
              margin: "1%",
            };
          else if (count === 2)
            itemStyle = { width: "48%", height: 500, margin: "1%" };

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
              <ParticipantView participant={p} />
              {hasHandRaised && (
                <View style={styles.raisedHandIndicatorOverlay}>
                  <MaterialCommunityIcons
                    name="hand-back-right"
                    size={30}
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
      <View style={styles.mainVideoArea}>
        <TopIndicators isRecording={isRecording} />

        <View style={styles.gridWrapper}>{renderVideoGrid()}</View>

        <View style={styles.floatingEmojisContainer} pointerEvents="none">
          {emojis.map((e) => (
            <FloatingEmoji key={e.id} emoji={e.emoji} user={e.user} />
          ))}
        </View>

        {toggleFullscreen && (
          <View style={styles.floatingTopRight}>
            <Tooltip
              title={
                isFullScreen ? t("exit_fullscreen") : t("enter_fullscreen")
              }
            >
              <TouchableOpacity
                onPress={toggleFullscreen}
                style={styles.iconBtn}
              >
                <MaterialCommunityIcons
                  name={isFullScreen ? "fullscreen-exit" : "fullscreen"}
                  size={24}
                  color="white"
                />
              </TouchableOpacity>
            </Tooltip>
          </View>
        )}

        <View style={styles.bottomBar}>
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

          <TouchableOpacity style={styles.bottomBtn} onPress={toggleMic}>
            <MaterialCommunityIcons
              name={micStatus === "enabled" ? "microphone" : "microphone-off"}
              size={24}
              color={micStatus === "enabled" ? "white" : "red"}
            />
            <Text style={styles.btnText}>
              {micStatus === "enabled" ? "Mute" : "Unmute"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.bottomBtn} onPress={toggleCamera}>
            <MaterialCommunityIcons
              name={camStatus === "enabled" ? "video" : "video-off"}
              size={24}
              color={camStatus === "enabled" ? "white" : "red"}
            />
            <Text style={styles.btnText}>
              {camStatus === "enabled" ? "Stop Video" : "Start Video"}
            </Text>
          </TouchableOpacity>

          {canShareScreen && (
            <TouchableOpacity
              style={styles.bottomBtn}
              onPress={toggleScreenShare}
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
              <Text
                style={[
                  styles.btnText,
                  screenShareStatus === "enabled" && { color: "#007AFF" },
                ]}
              >
                {screenShareStatus === "enabled" ? "Stop Share" : "Share"}
              </Text>
            </TouchableOpacity>
          )}

          <View style={styles.divider} />

          <TouchableOpacity style={styles.bottomBtn} onPress={toggleHand}>
            <MaterialCommunityIcons
              name="hand-back-right"
              size={24}
              color={isMyHandRaised ? "#FFD700" : "white"}
            />
            <Text
              style={[styles.btnText, isMyHandRaised && { color: "#FFD700" }]}
            >
              {t("hand")}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.bottomBtn}
            onPress={() => setEmojiPickerOpen(!emojiPickerOpen)}
          >
            <MaterialCommunityIcons
              name="emoticon-outline"
              size={24}
              color={emojiPickerOpen ? "#007AFF" : "white"}
            />
            <Text
              style={[styles.btnText, emojiPickerOpen && { color: "#007AFF" }]}
            >
              {t("react")}
            </Text>
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.bottomBtn}
            onPress={() => togglePanel("participants")}
          >
            <View>
              <MaterialCommunityIcons
                name="account-group"
                size={24}
                color={showParticipants ? "#007AFF" : "white"}
              />
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{participants.length}</Text>
              </View>
            </View>
            <Text
              style={[styles.btnText, showParticipants && { color: "#007AFF" }]}
            >
              {t("participants")}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.bottomBtn}
            onPress={() => togglePanel("chat")}
          >
            <View>
              <MaterialCommunityIcons
                name="chat-processing"
                size={24}
                color={chatOpen ? "#007AFF" : "white"}
              />
              {unreadCount > 0 && !chatOpen && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unreadCount}</Text>
                </View>
              )}
            </View>
            <Text style={[styles.btnText, chatOpen && { color: "#007AFF" }]}>
              {t("chat_open")}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.endCallBtn} onPress={handleHangup}>
            <Text style={styles.endCallText}>
              {t("confirm_end_meeting_title")}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {(chatOpen || showParticipants) && (
        <View style={styles.sidePanel}>
          <View style={styles.chatHeader}>
            <Text style={styles.chatTitle}>
              {showParticipants ? "Participants" : "Meeting Chat"}
            </Text>
            <TouchableOpacity
              onPress={() => {
                setChatOpen(false);
                setShowParticipants(false);
              }}
            >
              <MaterialCommunityIcons name="close" size={24} color="black" />
            </TouchableOpacity>
          </View>

          {showParticipants ? (
            <FlatList
              data={participants}
              keyExtractor={(item) => item.sessionId}
              renderItem={({ item }) => {
                const hasHand = raisedHands.includes(item.userId);
                const isMe = item.userId === user?.user_id;

                // Look into item.user.custom for remote users, or fallback to local context for "Me"
                const userRole =
                  (item as any).user?.custom?.role ||
                  (item.custom as any)?.role;
                const isAdmin =
                  userRole === "admin" || (isMe && user?.role === "admin");

                const isGranted = screenShareGrants.includes(item.userId);
                const amIAdmin = user?.role === "admin";

                return (
                  <View style={styles.participantRow}>
                    <Image
                      source={{
                        uri:
                          item.image ||
                          `https://ui-avatars.com/api/?name=${item.name || item.userId}`,
                      }}
                      style={styles.avatar}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.participantName}>
                        {item.name || item.userId} {isMe ? "(You)" : ""}
                      </Text>
                      <Text
                        style={{
                          fontSize: 12,
                          color: isAdmin ? "#007AFF" : "#888",
                          fontWeight: "700",
                        }}
                      >
                        {isAdmin ? "Admin" : "Member"}
                      </Text>
                    </View>
                    {hasHand && (
                      <MaterialCommunityIcons
                        name="hand-back-right"
                        size={22}
                        color="#FFD700"
                        style={{ marginRight: 10 }}
                      />
                    )}
                    {/* Admin Mute/Unmute Controls */}
                    {amIAdmin && !isMe && (
                      <View
                        style={{
                          flexDirection: "row",
                          gap: 10,
                          marginRight: 10,
                        }}
                      >
                        <TouchableOpacity
                          onPress={() =>
                            adminToggleParticipant(
                              item.userId,
                              "audio",
                              item.publishedTracks?.includes("audio" as any) ||
                                item.publishedTracks?.includes(1 as any),
                            )
                          }
                        >
                          <MaterialCommunityIcons
                            name={
                              item.publishedTracks?.includes("audio" as any) ||
                              item.publishedTracks?.includes(1 as any)
                                ? "microphone"
                                : "microphone-off"
                            }
                            size={20}
                            color={
                              item.publishedTracks?.includes("audio" as any) ||
                              item.publishedTracks?.includes(1 as any)
                                ? "#333"
                                : "red"
                            }
                          />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() =>
                            adminToggleParticipant(
                              item.userId,
                              "video",
                              item.publishedTracks?.includes("video" as any) ||
                                item.publishedTracks?.includes(2 as any),
                            )
                          }
                        >
                          <MaterialCommunityIcons
                            name={
                              item.publishedTracks?.includes("video" as any) ||
                              item.publishedTracks?.includes(2 as any)
                                ? "video"
                                : "video-off"
                            }
                            size={20}
                            color={
                              item.publishedTracks?.includes("video" as any) ||
                              item.publishedTracks?.includes(2 as any)
                                ? "#333"
                                : "red"
                            }
                          />
                        </TouchableOpacity>
                      </View>
                    )}
                    {/* Hide button if target is an Admin OR target is Me */}
                    {amIAdmin && !isAdmin && !isMe && (
                      <TouchableOpacity
                        onPress={() => toggleScreenShareGrant(item.userId)}
                        style={{
                          backgroundColor: isGranted ? "#ff3b30" : "#007AFF",
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 6,
                          ...Platform.select({
                            web: { cursor: "pointer" } as any,
                          }),
                        }}
                      >
                        <Text
                          style={{
                            color: "white",
                            fontSize: 11,
                            fontWeight: "bold",
                          }}
                        >
                          {isGranted ? "Revoke Share" : "Grant Share"}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              }}
            />
          ) : (
            <>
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
                        <Text
                          style={[
                            {
                              fontSize: 10,
                              marginTop: 4,
                              alignSelf: "flex-end",
                            },
                            isMe
                              ? { color: "rgba(255,255,255,0.7)" }
                              : { color: "#888" },
                          ]}
                        >
                          {new Date(m.time).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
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
                  placeholder={t("type_message")}
                  placeholderTextColor="#999"
                  onSubmitEditing={sendMessage}
                />
                <TouchableOpacity onPress={sendMessage} style={styles.sendBtn}>
                  <MaterialCommunityIcons name="send" size={20} color="white" />
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  topIndicatorsContainer: {
    position: "absolute",
    top: 20,
    left: 20,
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
    top: 20,
    left: 20,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    zIndex: 999,
  },
  container: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    backgroundColor: "black",
  },
  mainVideoArea: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    height: "100%",
  },
  gridWrapper: {
    flex: 1,
    backgroundColor: "black",
    padding: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  gridContainer: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignContent: "flex-start",
    paddingBottom: 20,
  },
  gridItem: { padding: 4, borderRadius: 12, overflow: "hidden" },
  raisedHandIndicatorOverlay: {
    position: "absolute",
    top: 15,
    right: 15,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 20,
    padding: 8,
  },

  bottomBar: {
    height: 75,
    backgroundColor: "#111",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 30,
    borderTopWidth: 1,
    borderTopColor: "#333",
    zIndex: 100,
  },
  bottomBtn: {
    alignItems: "center",
    justifyContent: "center",
    width: 70,
    marginHorizontal: 5,
    ...Platform.select({ web: { cursor: "pointer" } as any }),
  },
  btnText: { color: "#bbb", fontSize: 11, marginTop: 5, fontWeight: "500" },
  divider: {
    height: 40,
    width: 1,
    backgroundColor: "#444",
    marginHorizontal: 15,
  },
  endCallBtn: {
    backgroundColor: "#ff3b30",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    marginLeft: "auto",
    ...Platform.select({ web: { cursor: "pointer" } as any }),
  },
  endCallText: { color: "white", fontWeight: "bold", fontSize: 14 },
  floatingTopRight: { position: "absolute", right: 20, top: 20, zIndex: 60 },
  iconBtn: {
    backgroundColor: "rgba(0,0,0,0.6)",
    padding: 10,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({ web: { cursor: "pointer" } as any }),
  },
  badge: {
    position: "absolute",
    top: -8,
    right: -12,
    backgroundColor: "red",
    paddingHorizontal: 5,
    height: 16,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "white", fontSize: 10, fontWeight: "bold" },

  emojiPicker: {
    position: "absolute",
    bottom: 85,
    left: "50%",
    transform: [{ translateX: "-50%" as any }],
    flexDirection: "row",
    backgroundColor: "rgba(30, 30, 30, 0.95)",
    padding: 15,
    borderRadius: 30,
    gap: 20,
    zIndex: 200,
    shadowColor: "#000",
    shadowOpacity: 0.5,
    shadowRadius: 10,
  },
  emojiTextBtn: { fontSize: 30, cursor: "pointer" as any },
  floatingEmojisContainer: {
    position: "absolute",
    bottom: 90,
    right: "40%",
    width: 80,
    height: 300,
    zIndex: 5,
  },
  floatingEmojiContainer: {
    position: "absolute",
    bottom: 0,
    alignItems: "center",
  },
  floatingEmojiText: { fontSize: 50 },
  floatingEmojiUser: {
    color: "white",
    fontSize: 12,
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 6,
    borderRadius: 4,
    marginTop: 4,
    overflow: "hidden",
  },
  screenShareLabel: {
    position: "absolute",
    bottom: 25,
    left: 25,
    backgroundColor: "rgba(0,0,0,0.7)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    zIndex: 10,
  },

  sidePanel: {
    width: 320,
    height: "100%",
    backgroundColor: "#fff",
    borderLeftWidth: 1,
    borderLeftColor: "#eee",
    display: "flex",
    flexDirection: "column",
    padding: 15,
  },
  chatHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    paddingBottom: 10,
    marginBottom: 10,
  },
  chatTitle: { fontWeight: "bold", fontSize: 18, color: "black" },
  inputArea: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 8,
    backgroundColor: "white",
    outlineStyle: "none" as any,
  },
  sendBtn: {
    backgroundColor: "#007bff",
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer" as any,
  },
  messageList: { flex: 1 },
  bubbleWrapper: { marginVertical: 4, maxWidth: "85%" },
  senderNameLabel: {
    fontSize: 10,
    color: "#666",
    marginBottom: 2,
    marginLeft: 4,
    fontWeight: "600",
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
  participantRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  avatar: { width: 36, height: 36, borderRadius: 18, marginRight: 12 },
  participantName: { fontSize: 15, fontWeight: "500", color: "#333" },
});
