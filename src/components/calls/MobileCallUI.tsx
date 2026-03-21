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
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
  const insets = useSafeAreaInsets();

  const [chatOpen, setChatOpen] = useState(false);
  const [participantsOpen, setParticipantsOpen] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);

  // --- HOOKS ---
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

  // --- SAFE HARDWARE TOGGLES (Catches the Uncaught Promise Error!) ---
  const toggleCamera = async () => {
    try {
      if (call) await call.camera.toggle();
    } catch (e) {
      console.warn("Camera error suppressed", e);
    }
  };
  const toggleMic = async () => {
    try {
      if (call) await call.microphone.toggle();
    } catch (e) {
      console.warn("Mic error suppressed", e);
    }
  };
  const flipCamera = async () => {
    try {
      if (call) await call.camera.flip();
    } catch (e) {
      console.warn("Flip error suppressed", e);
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
    const safeParticipants = participants.filter((p) => p && p.sessionId);
    if (safeParticipants.length === 0) return null;
    if (safeParticipants.length === 1)
      return (
        <ParticipantView
          participant={safeParticipants[0]}
          style={{ flex: 1 }}
        />
      );

    return (
      <View style={styles.gridContainer}>
        {safeParticipants.map((p, index) => {
          const count = safeParticipants.length;
          let itemStyle: any = { width: "50%", height: "50%" };
          if (count === 2) itemStyle = { width: "100%", height: "50%" };
          else if (count === 3) {
            if (index === 0) itemStyle = { width: "100%", height: "50%" };
            else itemStyle = { width: "50%", height: "50%" };
          } else if (count >= 5) {
            itemStyle = { width: "50%", height: "33.33%" };
          }
          return (
            <View key={p.sessionId} style={[styles.gridItem, itemStyle]}>
              <ParticipantView participant={p} style={{ flex: 1 }} />
            </View>
          );
        })}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {renderVideoGrid()}

      <View style={[styles.topOverlay, { top: Math.max(insets.top, 20) }]}>
        <TouchableOpacity style={styles.topBtn} onPress={handleHangup}>
          <MaterialCommunityIcons name="chevron-left" size={28} color="white" />
          <Text style={styles.topBtnText}>{t("back") || "Back"}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.topBtn}
          onPress={() => setParticipantsOpen(true)}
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
      </View>

      <View style={[styles.bottomOverlay, { bottom: insets.bottom + 20 }]}>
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

          {/* CUSTOM BUTTONS (Replaces built-in ones) */}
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

      {/* 4. CHAT OVERLAY */}
      {chatOpen && (
        <View style={styles.chatOverlayWrapper} pointerEvents="box-none">
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={styles.keyboardAvoid}
            pointerEvents="box-none"
            keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
          >
            <View style={styles.chatContainer}>
              <View style={styles.chatHeader}>
                <Text style={styles.chatTitle}>
                  {t("chat") || "Meeting Chat"}
                </Text>
                <TouchableOpacity onPress={() => setChatOpen(false)}>
                  <MaterialCommunityIcons
                    name="close"
                    size={24}
                    color="black"
                  />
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

                        {/* TIMESTAMP ADDED HERE */}
                        <Text
                          style={[
                            {
                              fontSize: 9,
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
                />
                <TouchableOpacity onPress={sendMessage} style={styles.sendBtn}>
                  <MaterialCommunityIcons name="send" size={20} color="white" />
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      )}

      {/* 5. PARTICIPANTS MODAL */}
      <Modal
        visible={participantsOpen}
        animationType="slide"
        transparent={true}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.chatHeader}>
              <Text style={styles.chatTitle}>
                {t("participants") || "Participants"} ({participants.length})
              </Text>
              <TouchableOpacity onPress={() => setParticipantsOpen(false)}>
                <MaterialCommunityIcons name="close" size={24} color="black" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={participants}
              keyExtractor={(item) => item.sessionId}
              renderItem={({ item }) => (
                <View style={styles.participantRow}>
                  <Image source={{ uri: item.image }} style={styles.avatar} />
                  <Text style={styles.participantName}>
                    {item.name || item.userId}
                  </Text>
                </View>
              )}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "black" },
  gridContainer: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    alignContent: "flex-start",
  },
  gridItem: { padding: 1 }, // Slight padding for gap between screens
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
  badge: {
    position: "absolute",
    top: -5,
    right: -5,
    backgroundColor: "#007AFF",
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "white", fontSize: 10, fontWeight: "bold" },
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
  hangupBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#ff3b30",
    alignItems: "center",
    justifyContent: "center",
  },
  modalContainer: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  modalContent: {
    backgroundColor: "white",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: "60%",
    padding: 20,
  },
  participantRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  avatar: { width: 40, height: 40, borderRadius: 20, marginRight: 15 },
  participantName: { flex: 1, fontSize: 16, fontWeight: "500" },
  chatOverlayWrapper: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 999,
    backgroundColor: "rgba(0,0,0,0.4)", // Darken background to focus on chat
  },
  keyboardAvoid: {
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "center",
    paddingBottom: 85,
  },
  chatContainer: {
    width: "90%",
    height: "75%",
    borderRadius: 16,
    maxHeight: 600,
    // THE TRANSPARENCY: 0.85 allows you to see the video movement behind the text
    backgroundColor: "rgba(255, 255, 255, 0.85)",
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)", // Subtle border for glass effect
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 15,
    elevation: 5,
  },
  chatHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    paddingBottom: 12,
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
  },
  bubbleContainer: {
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  bubbleMe: { backgroundColor: "#007AFF", borderBottomRightRadius: 4 },
  bubbleOther: {
    // Make incoming bubbles slightly transparent too for consistency
    backgroundColor: "rgba(229, 229, 234, 0.9)",
    borderBottomLeftRadius: 4,
  },

  textMe: { color: "white", fontSize: 14 },
  textOther: { color: "black", fontSize: 14 },
});
