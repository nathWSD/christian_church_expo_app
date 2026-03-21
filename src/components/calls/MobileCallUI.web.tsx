import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  ParticipantView,
  useCall,
  useCallStateHooks,
} from "@stream-io/video-react-sdk";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuth } from "../../context/AuthContext";
import { useTranslation } from "../../hooks/useTranslation";

interface MobileCallUIProps {
  handleHangup: () => void;
  messages: { id: string; user: string; text: string; time: Date }[];
  chatText: string;
  setChatText: (text: string) => void;
  sendMessage: () => void;
  unreadCount: number;
  resetUnread: () => void;
}

export default function MobileCallUI({
  handleHangup,
  messages,
  chatText,
  setChatText,
  sendMessage,
  unreadCount,
  resetUnread,
}: MobileCallUIProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [chatOpen, setChatOpen] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);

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
    const safeParticipants = participants.filter((p) => p && p.sessionId);
    if (safeParticipants.length === 0) return null;

    return (
      <View style={styles.gridContainer}>
        {safeParticipants.map((p, index) => {
          const count = safeParticipants.length;
          let itemStyle: any = { width: "50%", height: "50%" };
          if (count === 1) itemStyle = { width: "100%", height: "100%" };
          else if (count === 2) itemStyle = { width: "100%", height: "50%" };
          else if (count === 3) {
            if (index === 0) itemStyle = { width: "100%", height: "50%" };
            else itemStyle = { width: "50%", height: "50%" };
          }

          return (
            <View key={p.sessionId} style={[styles.gridItem, itemStyle]}>
              <ParticipantView participant={p} />
            </View>
          );
        })}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.videoGridFill}>{renderVideoGrid()}</View>

      <View style={[styles.topOverlay, { top: 20 }]}>
        <TouchableOpacity style={styles.topBtn} onPress={handleHangup}>
          <MaterialCommunityIcons name="chevron-left" size={28} color="white" />
          <Text style={styles.topBtnText}>{t("back") || "Back"}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.bottomOverlay}>
        <View style={styles.controlsPill}>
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
          <TouchableOpacity style={styles.hangupBtn} onPress={handleHangup}>
            <MaterialCommunityIcons
              name="phone-hangup"
              size={24}
              color="white"
            />
          </TouchableOpacity>
        </View>
      </View>

      {chatOpen && (
        <View style={styles.chatOverlayWrapper}>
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
                      {/* ADDED TIMESTAMPS */}
                      <Text
                        style={[
                          { fontSize: 9, marginTop: 4, alignSelf: "flex-end" },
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
                placeholder={"type_input_call"}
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
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    alignContent: "center",
    justifyContent: "center",
  },
  gridItem: { padding: 4 },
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
    bottom: 35, // HIGHER: Clears the Safari bottom navigation bar!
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

  chatOverlayWrapper: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 999,
    justifyContent: "center", // CENTERED: Hovers perfectly in the middle, away from notch/keyboard
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  chatContainer: {
    width: "90%",
    height: "70%",
    maxHeight: 450,
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 16,
    padding: 12,
  },
  chatHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    paddingBottom: 8,
    marginBottom: 8,
  },
  chatTitle: { fontWeight: "bold", fontSize: 16 },
  messageList: { flex: 1, marginBottom: 10 },
  inputArea: { flexDirection: "row", alignItems: "center", gap: 8 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 10,
    outlineStyle: "none" as any,
  },
  sendBtn: {
    backgroundColor: "#007bff",
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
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
