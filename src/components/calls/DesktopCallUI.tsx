import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  ParticipantView,
  useCall,
  useCallStateHooks,
} from "@stream-io/video-react-native-sdk";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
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

interface CallUIProps {
  callType: string;
  handleHangup: () => void;
  messages: { id: string; user: string; text: string; time: Date }[];
  chatText: string;
  setChatText: (text: string) => void;
  sendMessage: () => void;
  unreadCount: number;
  resetUnread: () => void;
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
}: CallUIProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const scrollViewRef = useRef<ScrollView>(null);

  const [chatOpen, setChatOpen] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);

  const call = useCall();
  const {
    useParticipants,
    useCameraState,
    useMicrophoneState,
    useCallCallingState,
  } = useCallStateHooks();

  const participants = useParticipants();
  const { status: camStatus } = useCameraState();
  const { status: micStatus } = useMicrophoneState();
  const callingState = useCallCallingState();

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
    const safeParticipants = participants.filter((p) => p && p.sessionId);
    const count = safeParticipants.length;
    if (count === 0) return null;

    return (
      <View style={styles.gridContainer}>
        {safeParticipants.map((p, index) => {
          let itemStyle: any = { width: "48%", height: "48%", margin: "1%" };
          if (count === 1) itemStyle = { width: "98%", height: "98%" };
          else if (count === 2)
            itemStyle = { width: "98%", height: "48%", margin: "1%" };
          else if (count <= 4)
            itemStyle = { width: "48%", height: "48%", margin: "1%" };
          else itemStyle = { width: "31%", height: "31%", margin: "1%" };

          return (
            <View key={p.sessionId} style={[styles.gridItem, itemStyle]}>
              <ParticipantView
                participant={p}
                style={{ flex: 1, borderRadius: 12, overflow: "hidden" }}
              />
            </View>
          );
        })}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.mainVideoArea}>{renderVideoGrid()}</View>

      <View
        style={[styles.bottomOverlay, { bottom: Math.max(insets.bottom, 20) }]}
      >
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
          <TouchableOpacity style={styles.hangupBtn} onPress={handleHangup}>
            <MaterialCommunityIcons
              name="phone-hangup"
              size={24}
              color="white"
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* FIXED FLOATING PANEL LOGIC */}

      {(chatOpen || showParticipants) && (
        // pointerEvents="box-none" allows touches to pass through the empty areas
        // of this container to reach the video and bottom buttons.
        <View style={styles.floatingPanelWrapper} pointerEvents="box-none">
          {/* 1. The Backdrop: Only covers the area ABOVE the control pill */}
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View
              style={[
                StyleSheet.absoluteFill,
                { bottom: 120 }, // This leaves the bottom 120px "touchable" for call controls
              ]}
            />
          </TouchableWithoutFeedback>

          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 40}
            style={styles.keyboardAvoid}
            // This allows you to click the buttons even if the keyboard-avoid view is wide
            pointerEvents="box-none"
          >
            {/* pointerEvents="auto" ensures you can still click inside the chat */}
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
                  renderItem={({ item }) => (
                    <View style={styles.participantRow}>
                      <Image
                        source={{ uri: item.image }}
                        style={styles.avatar}
                      />
                      <Text style={styles.participantName}>
                        {item.name || item.userId}
                      </Text>
                    </View>
                  )}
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
  container: { flex: 1, backgroundColor: "black" },
  mainVideoArea: { ...StyleSheet.absoluteFillObject, zIndex: 1 },
  gridContainer: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignContent: "center",
    padding: 10,
  },
  gridItem: { padding: 4 },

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

  // --- FIXED TABLET PANEL STYLES ---
  floatingPanelWrapper: {
    ...StyleSheet.absoluteFillObject, // Now covers entire screen to detect "click away"
    zIndex: 999,
    alignItems: "flex-end",
    paddingRight: 20,
  },
  keyboardAvoid: {
    width: 380,
    height: "100%",
    justifyContent: "center", // Keeps panel centered or pushed by keyboard
    paddingBottom: 110, // Stays above bottom control pill
  },
  panelContent: {
    flex: 1,
    maxHeight: "80%", // Prevents the panel from taking the whole height and hitting the notch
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
  participantName: { flex: 1, fontSize: 16, fontWeight: "500" },
});
