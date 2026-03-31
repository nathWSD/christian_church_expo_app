//DestokCallUI.tsx
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  ParticipantView,
  useCall,
  useCallStateHooks,
} from "@stream-io/video-react-native-sdk";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
      useNativeDriver: true,
    }).start();
  }, []);

  const translateY = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -height - 100], // Moves dynamically all the way out of screen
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
  callType,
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
}: CallUIProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const scrollViewRef = useRef<ScrollView>(null);

  const [chatOpen, setChatOpen] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);

  const call = useCall();
  const {
    useParticipants,
    useCameraState,
    useMicrophoneState,
    useCallCallingState,
    useScreenShareState,
  } = useCallStateHooks();

  const participants = useParticipants();
  const { status: camStatus } = useCameraState();
  const { status: micStatus } = useMicrophoneState();
  const { status: screenShareStatus } = useScreenShareState();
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
  const flipCamera = async () => {
    try {
      if (call) await call.camera.flip();
    } catch (e) {}
  };

  if (callingState !== "joined" || !call) {
    return (
      <View
        style={[
          styles.container,
          { justifyContent: "center", alignItems: "center" },
        ]}
      >
        <ActivityIndicator size="large" color="white" />
        <Text style={{ color: "white", marginTop: 15 }}>{t("join_call")}</Text>
      </View>
    );
  }

  const renderVideoGrid = () => {
    let safeParticipants = participants.filter((p) => p && p.sessionId);

    // Fixed screen share logic detection!
    // New code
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
        <View style={{ flex: 1, flexDirection: "column", paddingBottom: 90 }}>
          <View style={{ flex: 5, padding: 5 }}>
            <ParticipantView
              participant={screenShareParticipant}
              trackType={"screenShare" as any} // Standard stream SDK track type
              style={{
                flex: 1,
                borderRadius: 12,
                overflow: "hidden",
                backgroundColor: "#111",
              }}
            />
            <View style={styles.screenShareLabel}>
              <Text
                style={{ color: "white", fontSize: 12, fontWeight: "bold" }}
              >
                {screenShareParticipant.name || "User"} {t("user_is_sharing")}
              </Text>
            </View>
          </View>

          <View style={{ height: 120 }}>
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
                      width: 100,
                      height: "100%",
                      borderRadius: 12,
                      overflow: "hidden",
                    }}
                  >
                    <ParticipantView participant={p} style={{ flex: 1 }} />
                    {hasHandRaised && (
                      <View style={styles.raisedHandIndicatorOverlay}>
                        <MaterialCommunityIcons
                          name="hand-back-right"
                          size={16}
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
        {safeParticipants.map((p, index) => {
          let itemStyle: any = { width: "48%", height: 250, margin: "1%" };
          if (count === 1)
            itemStyle = { width: "98%", height: "98%", minHeight: 600 };
          else if (count === 2)
            itemStyle = {
              width: "98%",
              height: "48%",
              minHeight: 400,
              margin: "1%",
            };

          const hasHandRaised = raisedHands.includes(p.userId);

          return (
            <View key={p.sessionId} style={[styles.gridItem, itemStyle]}>
              <ParticipantView
                participant={p}
                style={{ flex: 1, borderRadius: 12, overflow: "hidden" }}
              />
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
        {renderVideoGrid()}
      </View>

      <View style={styles.floatingEmojisContainer} pointerEvents="none">
        {emojis.map((e) => (
          <FloatingEmoji key={e.id} emoji={e.emoji} user={e.user} />
        ))}
      </View>

      <View
        style={[styles.bottomOverlay, { bottom: Math.max(insets.bottom, 20) }]}
      >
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

        <View style={styles.controlsPill}>
          <TouchableOpacity
            onPress={toggleChat}
            style={[styles.controlBtn, chatOpen && styles.activeBtn]}
          >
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
          <TouchableOpacity
            onPress={() => setShowParticipants(!showParticipants)}
            style={[styles.controlBtn, showParticipants && styles.activeBtn]}
          >
            <MaterialCommunityIcons
              name="account-group"
              size={24}
              color="white"
            />
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{participants.length}</Text>
            </View>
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
          <TouchableOpacity onPress={flipCamera} style={styles.controlBtn}>
            <MaterialCommunityIcons
              name="camera-flip"
              size={24}
              color="white"
            />
          </TouchableOpacity>

          {/* Secured Screen Share Button */}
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
        </View>
      </View>

      {(chatOpen || showParticipants) && (
        <View style={styles.floatingPanelWrapper} pointerEvents="box-none">
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={[StyleSheet.absoluteFill, { bottom: 120 }]} />
          </TouchableWithoutFeedback>

          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 40}
            style={styles.keyboardAvoid}
            pointerEvents="box-none"
          >
            <View
              style={[
                styles.panelContent,
                { marginTop: Math.max(insets.top, 30) },
              ]}
              pointerEvents="auto"
            >
              <View style={styles.chatHeader}>
                <Text style={styles.chatTitle}>
                  {showParticipants ? t("participants") : t("chat")}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setChatOpen(false);
                    setShowParticipants(false);
                    Keyboard.dismiss();
                  }}
                >
                  <MaterialCommunityIcons
                    name="close"
                    size={24}
                    color="black"
                  />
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
                                  item.publishedTracks?.includes(
                                    "audio" as any,
                                  ) || item.publishedTracks?.includes(1 as any),
                                )
                              }
                            >
                              <MaterialCommunityIcons
                                name={
                                  item.publishedTracks?.includes(
                                    "audio" as any,
                                  ) || item.publishedTracks?.includes(1 as any)
                                    ? "microphone"
                                    : "microphone-off"
                                }
                                size={20}
                                color={
                                  item.publishedTracks?.includes(
                                    "audio" as any,
                                  ) || item.publishedTracks?.includes(1 as any)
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
                                  item.publishedTracks?.includes(
                                    "video" as any,
                                  ) || item.publishedTracks?.includes(2 as any),
                                )
                              }
                            >
                              <MaterialCommunityIcons
                                name={
                                  item.publishedTracks?.includes(
                                    "video" as any,
                                  ) || item.publishedTracks?.includes(2 as any)
                                    ? "video"
                                    : "video-off"
                                }
                                size={20}
                                color={
                                  item.publishedTracks?.includes(
                                    "video" as any,
                                  ) || item.publishedTracks?.includes(2 as any)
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
                              backgroundColor: isGranted
                                ? "#ff3b30"
                                : "#007AFF",
                              paddingHorizontal: 8,
                              paddingVertical: 5,
                              borderRadius: 6,
                            }}
                          >
                            <Text
                              style={{
                                color: "white",
                                fontSize: 10,
                                fontWeight: "bold",
                              }}
                            >
                              {isGranted ? t("revoke_share") : t("Grant Share")}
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
                            <Text
                              style={isMe ? styles.textMe : styles.textOther}
                            >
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
                      onSubmitEditing={sendMessage}
                      blurOnSubmit={false}
                    />
                    <TouchableOpacity
                      onPress={sendMessage}
                      style={styles.sendBtn}
                    >
                      <MaterialCommunityIcons
                        name="send"
                        size={20}
                        color="white"
                      />
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          </KeyboardAvoidingView>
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
  container: { flex: 1, backgroundColor: "black" },
  mainVideoArea: { ...StyleSheet.absoluteFillObject, zIndex: 1 },
  gridContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignContent: "flex-start",
    padding: 10,
    paddingBottom: 150,
  },
  gridItem: { padding: 4 },
  raisedHandIndicatorOverlay: {
    position: "absolute",
    top: 15,
    right: 15,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 20,
    padding: 8,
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
  bottomOverlay: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 10,
  },
  controlsPill: {
    flexDirection: "row",
    backgroundColor: "rgba(30, 30, 30, 0.85)",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 40,
    gap: 15,
    alignItems: "center",
  },
  controlBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  activeBtn: { backgroundColor: "#007AFF" },
  hangupBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#ff3b30",
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: -2,
    right: -2,
    backgroundColor: "#007AFF",
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  unreadBadge: {
    position: "absolute",
    top: 0,
    right: 0,
    backgroundColor: "red",
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "white", fontSize: 10, fontWeight: "bold" },

  emojiPicker: {
    flexDirection: "row",
    backgroundColor: "rgba(30, 30, 30, 0.95)",
    padding: 15,
    borderRadius: 30,
    marginBottom: 15,
    gap: 20,
  },
  emojiTextBtn: { fontSize: 32 },
  floatingEmojisContainer: {
    position: "absolute",
    bottom: 150,
    right: 40,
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

  floatingPanelWrapper: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 999,
    alignItems: "flex-end",
    paddingRight: 20,
  },
  keyboardAvoid: {
    width: 380,
    height: "100%",
    justifyContent: "center",
    paddingBottom: 110,
  },
  panelContent: {
    flex: 1,
    maxHeight: "80%",
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 15,
  },
  chatHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    paddingBottom: 12,
    marginBottom: 12,
  },
  chatTitle: { fontWeight: "bold", fontSize: 18 },
  messageList: { flex: 1, marginBottom: 10 },
  inputArea: { flexDirection: "row", alignItems: "center", gap: 10 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 10,
    backgroundColor: "#f9f9f9",
  },
  sendBtn: {
    backgroundColor: "#007bff",
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  bubbleWrapper: { marginVertical: 4, maxWidth: "90%" },
  senderNameLabel: {
    fontSize: 11,
    color: "#666",
    marginBottom: 2,
    marginLeft: 4,
    fontWeight: "600",
  },
  bubbleContainer: {
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  bubbleMe: { backgroundColor: "#007AFF", borderBottomRightRadius: 4 },
  bubbleOther: { backgroundColor: "#E5E5EA", borderBottomLeftRadius: 4 },
  textMe: { color: "white", fontSize: 15 },
  textOther: { color: "black", fontSize: 15 },
  participantRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  avatar: { width: 44, height: 44, borderRadius: 22, marginRight: 15 },
  participantName: { fontSize: 16, fontWeight: "500" },
});
