import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  ParticipantView,
  useCall,
  useCallStateHooks,
} from "@stream-io/video-react-sdk";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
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
}: CallUIProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const scrollViewRef = useRef<ScrollView>(null);

  const [chatOpen, setChatOpen] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);

  const call = useCall();
  const {
    useCameraState,
    useMicrophoneState,
    useParticipants,
    useCallCallingState,
  } = useCallStateHooks();
  const { status: camStatus } = useCameraState();
  const { status: micStatus } = useMicrophoneState();
  const participants = useParticipants();
  const callingState = useCallCallingState();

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

  // --- SAFETY WRAPPERS ---
  const toggleCamera = async () => {
    try {
      if (call) await call.camera.toggle();
    } catch (e) {
      console.warn(e);
    }
  };
  const toggleMic = async () => {
    try {
      if (call) await call.microphone.toggle();
    } catch (e) {
      console.warn(e);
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

  // --- ZOOM GRID WITH SAFETY FILTER ---
  const renderVideoGrid = () => {
    const safeParticipants = participants.filter((p) => p && p.sessionId);
    if (safeParticipants.length === 0) return null;

    return (
      <View style={styles.gridContainer}>
        {safeParticipants.map((p) => {
          let itemStyle: any = { width: "48%", height: "45%", margin: "1%" };

          // Single user alone: Zoom-style centered view
          if (safeParticipants.length === 1) {
            itemStyle = { width: "80%", height: "85%", maxWidth: 1000 };
          }
          // Two users: Vertical split to fill the screen
          else if (safeParticipants.length === 2) {
            itemStyle = { width: "48%", height: "85%" };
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
      <View style={styles.mainVideoArea}>
        <View style={styles.gridWrapper}>{renderVideoGrid()}</View>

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
              renderItem={({ item }) => (
                <View style={styles.participantRow}>
                  <Image source={{ uri: item.image }} style={styles.avatar} />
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
                  // Check if the message is from the current user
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

                        {/* --- TIMESTAMP UI SEGMENT --- */}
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
                          {/* Format the Date object into HH:MM */}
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

// src/components/call/DesktopCallUI.web.tsx

const styles = StyleSheet.create({
  container: {
    // THIS IS THE MAGIC FIX: Absolutely pin it to the edges of the window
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
    flex: 1, // Takes all vertical space above the bottom bar
    backgroundColor: "black",
    padding: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  gridContainer: {
    width: "100%",
    height: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignContent: "center",
  },
  gridItem: { padding: 4 },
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
  sidePanel: {
    width: 320,
    height: "100%", // Ensures chat panel stretches all the way down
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
  participantName: { flex: 1, fontSize: 15, fontWeight: "500", color: "#333" },
});
