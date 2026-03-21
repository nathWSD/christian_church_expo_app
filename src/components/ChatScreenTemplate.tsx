import { Audio } from "expo-av";
import * as Clipboard from "expo-clipboard";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
// Update this specific line in your imports:
import {
  Divider,
  IconButton,
  Portal,
  Surface,
  Text,
  useTheme,
} from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Hooks & Context
import { useSmartRouter } from "@/hooks/useSmartRouter";
import { useAuth } from "../../src/context/AuthContext";
import { db, supabase } from "../../src/data_base/supabaseClient";
import { useTranslation } from "../../src/hooks/useTranslation";

// Components
import FloatingMediaPlayer from "../../src/components/FloatingMediaPlayer";
import ChatBubble from "./ChatBubble";

// --- NEW MODULAR IMPORTS ---
import { useNavigation } from "expo-router";
import { CustomAlert as Alert } from "../../src/components/ui/CustomAlert";
import ChatAttachmentSheet from "./ChatScreen/ChatAttachmentSheet";
import ChatHeader from "./ChatScreen/ChatHeader";
import ChatInputBar from "./ChatScreen/ChatInputBar";
import ChatAudienceDialog from "./ChatScreen/Dialogs/ChatAudienceDialog";
import ChatDeleteConfirmDialog from "./ChatScreen/Dialogs/ChatDeleteConfirmDialog";
import ChatMessageMenuDialog from "./ChatScreen/Dialogs/ChatMessageMenuDialog";
import ChatParticipantsModal from "./ChatScreen/Dialogs/ChatParticipantsModal";

type Props = {
  domain: string;
  title: string;
};

export default function ChatScreenTemplate({ domain, title }: Props) {
  const routerFallback = useSmartRouter();
  const router = useRouter();

  const { user } = useAuth();
  const { t } = useTranslation();
  const flatListRef = useRef<FlatList>(null);
  const insets = useSafeAreaInsets();
  const theme = useTheme();

  // --- DATA STATE ---
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);

  // --- PARTICIPANTS STATE ---
  const [participantsVisible, setParticipantsVisible] = useState(false);
  const [participants, setParticipants] = useState<any[]>([]);
  const [loadingParticipants, setLoadingParticipants] = useState(false);

  // --- SCROLL STATE ---
  const [showScrollBottomBtn, setShowScrollBottomBtn] = useState(false);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const hideButtonTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // --- EDITING / MENU STATE ---
  const [editingMessage, setEditingMessage] = useState<any>(null);
  const [menuVisible, setMenuVisible] = useState(false);
  const [selectedMsgForMenu, setSelectedMsgForMenu] = useState<any>(null);

  // --- INPUT STATE ---
  const [inputText, setInputText] = useState("");
  const [tempAttachment, setTempAttachment] = useState<{
    uri: string;
    type: string;
    name: string;
    mimeType: string;
  } | null>(null);

  // --- ATTACHMENT MENU STATE ---
  const [attachmentMenuVisible, setAttachmentMenuVisible] = useState(false);

  // --- SETTINGS STATE ---
  const [targets, setTargets] = useState<string[]>(["admin", "member"]);
  const [isAudienceDialogVisible, setIsAudienceDialogVisible] = useState(false);

  // --- VIEWER STATE ---
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [viewerType, setViewerType] = useState<string>("image");

  // --- AUDIO RECORDING STATE ---
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [permissionResponse, requestPermission] = Audio.usePermissions();

  const [replyingTo, setReplyingTo] = useState<any>(null);

  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const navigation = useNavigation();

  // Add this to your ChatScreenTemplate
  useEffect(() => {
    // This runs when the Chat Screen is closed/unmounted
    return () => {
      Keyboard.dismiss();
    };
  }, []);

  // ==========================================
  // 1. REAL-TIME LOGIC
  // ==========================================
  useEffect(() => {
    loadMessages();

    const channel = supabase
      .channel(`chat:${domain}`)
      .on(
        "postgres_changes",
        {
          event: "*", // Listen to INSERT, UPDATE, and DELETE
          schema: "public",
          table: "messages",
          filter: `domain=eq.${domain}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const newMsg = payload.new;
            setMessages((prev) => {
              if (prev.some((m) => m.message_id === newMsg.message_id))
                return prev;

              const filtered = prev.filter((m) => {
                if (!m.isPending) return true;
                const tempText =
                  typeof m.content === "string" ? m.content : m.content.text;
                const newText =
                  typeof newMsg.content === "string"
                    ? newMsg.content
                    : newMsg.content.text;
                return tempText !== newText;
              });
              return [...filtered, newMsg];
            });

            if (isAtBottom || newMsg.sender_id === user?.user_id) {
              setTimeout(
                () => flatListRef.current?.scrollToEnd({ animated: true }),
                200,
              );
            }
          } else if (payload.eventType === "DELETE") {
            // A message was HARD DELETED (Delete for everyone)
            setMessages((prev) =>
              prev.filter((m) => m.message_id !== payload.old.message_id),
            );
          } else if (payload.eventType === "UPDATE") {
            const updatedMsg = payload.new;
            // Check if the message was SOFT DELETED for the current user
            const deletedBy = updatedMsg.deleted_by || [];
            if (deletedBy.includes(user?.user_id)) {
              // Remove it from the UI if it was deleted for me
              setMessages((prev) =>
                prev.filter((m) => m.message_id !== updatedMsg.message_id),
              );
            } else {
              // Otherwise, it was just a normal edit/update
              setMessages((prev) =>
                prev.map((m) =>
                  m.message_id === updatedMsg.message_id ? updatedMsg : m,
                ),
              );
            }
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [domain, isAtBottom, user?.user_id]);

  const loadMessages = async () => {
    if (!user?.user_id) return;
    // Pass user_id to filter out messages the user previously deleted for themselves
    const data = await db.getMessages(domain, user.user_id);
    setMessages(data);
    setLoading(false);
  };

  // ==========================================
  // 2. PARTICIPANTS LOGIC
  // ==========================================
  const handleOpenParticipants = async () => {
    setParticipantsVisible(true);
    setLoadingParticipants(true);
    const users = await db.getUsersByDomain(domain);
    setParticipants(users);
    setLoadingParticipants(false);
  };

  // ==========================================
  // 3. SCROLL HANDLERS
  // ==========================================
  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const paddingToBottom = 50;
    const isCloseToBottom =
      layoutMeasurement.height + contentOffset.y >=
      contentSize.height - paddingToBottom;
    setIsAtBottom(isCloseToBottom);

    if (isCloseToBottom) {
      setShowScrollBottomBtn(false);
      if (hideButtonTimer.current) clearTimeout(hideButtonTimer.current);
    } else {
      setShowScrollBottomBtn(true);
      if (hideButtonTimer.current) clearTimeout(hideButtonTimer.current);
      hideButtonTimer.current = setTimeout(() => {
        setShowScrollBottomBtn(false);
      }, 2500);
    }
  };

  const scrollToBottom = () => {
    flatListRef.current?.scrollToEnd({ animated: true });
    setShowScrollBottomBtn(false);
    setIsAtBottom(true);
  };

  // ==========================================
  // 4. SEND LOGIC
  // ==========================================
  const handleSend = async () => {
    if ((!inputText.trim() && !tempAttachment) || !user) return;

    if (editingMessage) {
      handleUpdateMessage();
      return;
    }

    const textToSend = inputText.trim();
    const attachmentToSend = tempAttachment;
    const replyContext = replyingTo;

    // Clear input immediately
    setInputText("");
    setTempAttachment(null);
    setIsUploading(true);
    setReplyingTo(null);
    setAttachmentMenuVisible(false); // Close menu
    scrollToBottom();

    // Optimistic UI Update
    const now = new Date().toISOString();
    const optimisticContent = {
      text: textToSend,
      attachments: attachmentToSend
        ? [
            {
              url: attachmentToSend.uri,
              type: attachmentToSend.type,
              name: attachmentToSend.name,
            },
          ]
        : [],
      replyTo: replyContext
        ? {
            id: replyContext.message_id,
            sender: replyContext.sender_name,
            text:
              typeof replyContext.content === "string"
                ? replyContext.content
                : replyContext.content.text ||
                  t("chat_screen_attachment_label"),
          }
        : null,
    };

    const tempMsg = {
      message_id: "temp_" + Date.now(),
      sender_id: user.user_id,
      sender_name: user.full_name,
      content: optimisticContent,
      created_at: now,
      type: attachmentToSend ? "mixed" : "text",
      isPending: true,
      targets: JSON.stringify(targets),
    };

    setMessages((prev) => [...prev, tempMsg]);
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);

    try {
      let uploadedAttachments = [];
      if (attachmentToSend) {
        const publicUrl = await db.uploadChatFile(
          attachmentToSend.uri,
          domain,
          attachmentToSend.name,
          attachmentToSend.mimeType,
        );
        if (publicUrl) {
          uploadedAttachments.push({
            url: publicUrl,
            type: attachmentToSend.type,
            name: attachmentToSend.name,
          });
        }
      }

      await db.sendMessage(
        user.user_id,
        user.full_name,
        textToSend,
        uploadedAttachments,
        user.role,
        domain,
        targets,
        replyContext
          ? {
              id: replyContext.message_id,
              sender: replyContext.sender_name,
              text:
                typeof replyContext.content === "string"
                  ? replyContext.content
                  : replyContext.content.text ||
                    t("chat_screen_attachment_label"),
            }
          : null,
      );

      const timeStr = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });

      // 2. Format what kind of message it is (Text vs Attachment)
      const messageContent = attachmentToSend
        ? `${t("chat_screen_sent_a")} ${attachmentToSend.type}`
        : textToSend;

      // 3. Build the new rich notification body
      // Example output:
      // [Youth Group] John Doe:
      // Hello everyone!
      // 🕒 10:30 AM
      const richNotificationBody = `[${title}] ${user.full_name}:\n${messageContent}\n🕒 ${timeStr}`;

      // 4. Send the broadcast
      await db.sendBroadcast(
        domain,
        user.user_id,
        "chat", // Type: chat
        richNotificationBody, // The newly formatted push notification body
        "", // target_id
        JSON.stringify(targets), // extra_details for role filtering
      );
    } catch (e) {
      //console.error(e);
      Alert.alert(t("error"), t("chat_screen_error_send"));
    }
    setIsUploading(false);
  };

  // ==========================================
  // 5. ATTACHMENT HANDLERS (Pop-up Logic)
  // ==========================================
  const handleAttachmentPress = () => {
    // Toggle: if open, close it; if closed, open it.
    if (attachmentMenuVisible) {
      setAttachmentMenuVisible(false);
    } else {
      Keyboard.dismiss(); // Close keyboard to make room
      setAttachmentMenuVisible(true);
    }
  };

  // 1. Logic to handle the Camera Icon click
  const onPressCameraIcon = () => {
    setAttachmentMenuVisible(false);

    if (Platform.OS === "web") return; // Double safety

    Alert.alert(
      t("choose_mode") || "Camera",
      t("choose_mode_msg") || "Select an option:",
      [
        {
          text: t("video") || "Record Video",
          onPress: () => launchNativeCamera("videos"),
        },
        {
          text: t("photo") || "Take Photo",
          onPress: () => launchNativeCamera("images"),
        },
        {
          text: t("cancel") || "Cancel",
          style: "cancel",
        },
      ],
      { cancelable: true },
    );
  };

  // 2. The specific launcher
  const launchNativeCamera = async (mode: "images" | "videos") => {
    // 1. Check Permission
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t("permission_needed"), t("camera_access_needed"));
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: [mode], // Forces the specific native app (Video Recorder OR Photo Camera)
      allowsEditing: false, // CRITICAL: Setting this to FALSE ensures the Back button works to cancel
      quality: 0.5,
    });

    // 3. Handle Cancellation (User pressed Back/Cancel)
    if (result.canceled) {
      // This block runs when user closes camera without taking pic
      return;
    }

    // 4. Handle Success
    const asset = result.assets[0];
    const isVideo = asset.type === "video" || mode === "videos";

    setTempAttachment({
      uri: asset.uri,
      type: isVideo ? "video" : "image",
      name:
        asset.fileName ||
        (isVideo ? `cam_vid_${Date.now()}.mp4` : `cam_img_${Date.now()}.jpg`),
      mimeType: asset.mimeType || (isVideo ? "video/mp4" : "image/jpeg"),
    });
  };

  const pickImage = async () => {
    setAttachmentMenuVisible(false);
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images", "videos"],
      quality: 0.5,
    });

    if (!result.canceled) {
      const asset = result.assets[0];
      setTempAttachment({
        uri: asset.uri,
        type: asset.type === "video" ? "video" : "image",
        name:
          asset.fileName ||
          (asset.type === "video" ? "video.mp4" : "image.jpg"),
        mimeType:
          asset.mimeType ||
          (asset.type === "video" ? "video/mp4" : "image/jpeg"),
      });
    }
  };

  const pickFile = async () => {
    setAttachmentMenuVisible(false);
    try {
      let result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: Platform.OS !== "web",
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        let type = "file";
        if (asset.mimeType?.includes("video")) type = "video";
        else if (asset.mimeType?.includes("pdf")) type = "pdf";
        else if (asset.mimeType?.includes("audio")) type = "audio";

        setTempAttachment({
          uri: asset.uri,
          type: type,
          name: asset.name,
          mimeType: asset.mimeType || "application/octet-stream",
        });
      }
    } catch (e) {
      //console.log("File pick error", e);
    }
  };

  // ==========================================
  // 6. AUDIO & EDIT ACTIONS
  // ==========================================
  const startRecording = async () => {
    if (Platform.OS === "web") {
      Alert.alert(
        t("info_record"),
        "Audio recording not supported on Web yet.",
      );
      return;
    }
    setAttachmentMenuVisible(false);
    try {
      if (permissionResponse?.status !== "granted") await requestPermission();
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
      );
      setRecording(recording);
      setIsRecording(true);
    } catch (err) {
      Alert.alert(t("error"), t("chat_screen_error_record"));
    }
  };

  const stopAndSendAudio = async () => {
    if (!recording) return;
    setIsRecording(false);
    await recording.stopAndUnloadAsync();
    const uri = recording.getURI();
    setRecording(null);

    if (uri) {
      const now = new Date().toISOString();
      const audioName = `voice_message_${Date.now()}.m4a`;
      const audioMime = "audio/mpeg";

      // Optimistic UI
      const tempMsg = {
        message_id: "temp_audio_" + Date.now(),
        sender_id: user!.user_id,
        sender_name: user!.full_name,
        content: {
          text: "",
          attachments: [
            { url: uri, type: "audio", name: t("bubble_voice_message") },
          ],
        },
        created_at: now,
        type: "audio",
        isPending: true,
      };
      setMessages((prev) => [...prev, tempMsg]);
      scrollToBottom();

      setIsUploading(true);

      const publicUrl = await db.uploadChatFile(
        uri,
        domain,
        audioName,
        audioMime,
      );

      if (publicUrl) {
        await db.sendMessage(
          user!.user_id,
          user!.full_name,
          "",
          [{ url: publicUrl, type: "audio", name: t("bubble_voice_message") }],
          user!.role,
          domain,
          targets,
        );
      }
      setIsUploading(false);
    }
  };

  const handleLongPress = (msg: any) => {
    setSelectedMsgForMenu(msg);
    setMenuVisible(true);
  };
  const onCopy = async () => {
    let text = "";
    if (typeof selectedMsgForMenu.content === "string")
      text = selectedMsgForMenu.content;
    else text = selectedMsgForMenu.content.text || "";
    await Clipboard.setStringAsync(text);
    setMenuVisible(false);
    if (Platform.OS !== "web") Alert.alert(t("chat_screen_copy_success"));
  };
  const onEdit = () => {
    if (selectedMsgForMenu.sender_id !== user?.user_id) {
      setMenuVisible(false);
      return;
    }
    let text =
      typeof selectedMsgForMenu.content === "string"
        ? selectedMsgForMenu.content
        : selectedMsgForMenu.content.text || "";
    setInputText(text);
    setEditingMessage(selectedMsgForMenu);
    setMenuVisible(false);
  };
  const handleUpdateMessage = async () => {
    let oldContent = editingMessage.content;
    if (typeof oldContent === "string")
      oldContent = { text: oldContent, attachments: [] };
    const newContent = { ...oldContent, text: inputText };
    setMessages((prev) =>
      prev.map((m) =>
        m.message_id === editingMessage.message_id
          ? { ...m, content: newContent, updated_at: new Date().toISOString() }
          : m,
      ),
    );
    setInputText("");
    setEditingMessage(null);
    await db.updateMessage(editingMessage.message_id, newContent);
  };

  const onDelete = () => {
    setMenuVisible(false);
    setDeleteConfirmVisible(true);
  };

  const confirmDeleteAction = async () => {
    if (!selectedMsgForMenu || !user) return;

    const msgId = selectedMsgForMenu.message_id;
    const isOwner = selectedMsgForMenu.sender_id === user.user_id;
    const isAdmin = user.role === "admin";

    // Optimistically remove from UI
    setMessages((prev) => prev.filter((m) => m.message_id !== msgId));
    setDeleteConfirmVisible(false);

    // Business Logic:
    // If Admin OR if it's the User's own message -> Delete for Everyone
    // If it's another member's message / admin's message -> Delete for Me
    if (isOwner || isAdmin) {
      await db.deleteMessageForEveryone(msgId);
    } else {
      await db.deleteMessageForMe(msgId, user.user_id);
    }
  };

  const scrollToMessage = (messageId: string) => {
    const index = messages.findIndex((m) => m.message_id === messageId);
    if (index !== -1 && flatListRef.current)
      flatListRef.current.scrollToIndex({
        index,
        animated: true,
        viewPosition: 0.5,
      });
  };

  // ... inside ChatScreenTemplate function ...

  const getDateLabel = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();

    // Reset time to compare strictly by calendar day
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    const startOfDate = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
    );

    const oneDay = 24 * 60 * 60 * 1000;
    const diffTime = startOfToday.getTime() - startOfDate.getTime();
    const diffDays = Math.round(diffTime / oneDay);

    if (diffDays === 0) {
      return t("today") || "Today";
    } else if (diffDays === 1) {
      return t("yesterday") || "Yesterday";
    } else if (diffDays < 7 && diffDays > 1) {
      // Create an array mapping getDay() (0-6) to your translation keys
      const days = [
        "day_sunday", // 0
        "day_monday", // 1
        "day_tuesday", // 2
        "day_wednesday", // 3
        "day_thursday", // 4
        "day_friday", // 5
        "day_saturday", // 6
      ];
      // Get the key based on the day index
      const dayKey = days[date.getDay()];
      // Return translated string (fallback to English if key missing)
      return (
        t(dayKey) || date.toLocaleDateString(undefined, { weekday: "long" })
      );
    } else {
      // Older than a week: Show full date
      return date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    }
  };

  const isSameDay = (dateStr1: string, dateStr2: string) => {
    const d1 = new Date(dateStr1);
    const d2 = new Date(dateStr2);
    return (
      d1.getFullYear() === d2.getFullYear() &&
      d1.getMonth() === d2.getMonth() &&
      d1.getDate() === d2.getDate()
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      {/* 1. MODULAR HEADER */}
      <ChatHeader
        title={title}
        targets={targets}
        t={t}
        onBack={() => {
          // 1. Force the keyboard to close
          Keyboard.dismiss();

          // 2. Wait 50-100ms for the keyboard animation to start going down
          // before triggering the screen transition
          setTimeout(() => {
            routerFallback.smartBack();
          }, 100);
        }}
        onParticipants={handleOpenParticipants}
        onMeeting={() =>
          router.push({
            pathname: "/screens/MeetingSchedulerScreen",
            params: { domain },
          })
        }
        onAudience={() => setIsAudienceDialogVisible(true)}
      />

      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <View style={{ flex: 1 }}>
          {attachmentMenuVisible && (
            <Pressable
              style={[StyleSheet.absoluteFill, { zIndex: 1 }]}
              onPress={() => setAttachmentMenuVisible(false)}
            />
          )}

          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.message_id}
            onScroll={handleScroll}
            // FIX: Keyboard dismisses smoothly when scrolling
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            // Allows the list to adjust smoothly when the container shrinks
            removeClippedSubviews={Platform.OS === "android"}
            maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
            renderItem={({ item, index }) => {
              // RESTORED: Date Separator Logic
              const showDateSeparator =
                index === 0 ||
                !isSameDay(item.created_at, messages[index - 1].created_at);
              const dateLabel = getDateLabel(item.created_at);

              return (
                <View>
                  {showDateSeparator && (
                    <View style={styles.dateSeparator}>
                      <Divider
                        style={{ flex: 1, backgroundColor: "#ccc" }}
                        bold
                      />
                      <Text
                        style={[
                          styles.dateLabel,
                          { backgroundColor: theme.colors.background },
                        ]}
                      >
                        {dateLabel}
                      </Text>
                      <Divider
                        style={{ flex: 1, backgroundColor: "#ccc" }}
                        bold
                      />
                    </View>
                  )}
                  <ChatBubble
                    message={item}
                    isMe={item.sender_id === user?.user_id}
                    onPressAttachment={(url, type) => {
                      setViewerUrl(url);
                      setViewerType(type);
                    }}
                    onLongPress={() => handleLongPress(item)}
                    onPressReply={scrollToMessage}
                  />
                </View>
              );
            }}
          />

          {showScrollBottomBtn && (
            <IconButton
              icon="arrow-down"
              mode="contained"
              style={styles.floatingButton}
              onPress={scrollToBottom}
            />
          )}
        </View>

        {/* RESTORED: Attachment Preview JSX */}
        {tempAttachment && (
          <Surface style={styles.previewContainer} elevation={2}>
            <View style={styles.previewContent}>
              <IconButton
                icon={
                  tempAttachment.type === "image" ? "image" : "file-document"
                }
              />
              <Text style={{ flex: 1 }} numberOfLines={1}>
                {tempAttachment.name}
              </Text>
              <IconButton
                icon="close"
                onPress={() => setTempAttachment(null)}
              />
            </View>
          </Surface>
        )}

        {/* RESTORED: ReplyingTo Preview JSX */}
        {replyingTo && (
          <Surface style={styles.replyBar} elevation={2}>
            <View style={styles.replyContent}>
              <Text style={{ color: theme.colors.primary, fontWeight: "bold" }}>
                {replyingTo.sender_name}
              </Text>
              <Text numberOfLines={1} style={{ color: "gray" }}>
                {typeof replyingTo.content === "string"
                  ? replyingTo.content
                  : replyingTo.content.text ||
                    t("chat_screen_attachment_label")}
              </Text>
            </View>
            <IconButton icon="close" onPress={() => setReplyingTo(null)} />
          </Surface>
        )}

        <ChatAttachmentSheet
          visible={attachmentMenuVisible}
          t={t}
          onPickImage={pickImage}
          onPickFile={pickFile}
        />

        <ChatInputBar
          inputText={inputText}
          setInputText={setInputText}
          onSend={handleSend}
          onAttachmentToggle={handleAttachmentPress}
          onCamera={onPressCameraIcon}
          onStartRecord={startRecording}
          onStopRecord={stopAndSendAudio}
          isRecording={isRecording}
          isUploading={isUploading}
          replyingTo={replyingTo}
          tempAttachment={tempAttachment}
          t={t}
          theme={theme}
          insets={insets}
        />
      </KeyboardAvoidingView>

      {/* 5. MODULAR DIALOGS & MODALS */}
      <Portal>
        <ChatParticipantsModal
          visible={participantsVisible}
          onClose={() => setParticipantsVisible(false)}
          participants={participants}
          loading={loadingParticipants}
          t={t}
          user={user}
        />

        <ChatMessageMenuDialog
          visible={menuVisible}
          onDismiss={() => setMenuVisible(false)}
          selectedMsg={selectedMsgForMenu}
          user={user}
          t={t}
          onReply={() => {
            setReplyingTo(selectedMsgForMenu);
            setMenuVisible(false);
          }}
          onCopy={onCopy}
          onEdit={onEdit}
          onDelete={onDelete}
        />

        <ChatAudienceDialog
          visible={isAudienceDialogVisible}
          onDismiss={() => setIsAudienceDialogVisible(false)}
          targets={targets}
          setTargets={setTargets}
          t={t}
        />

        <ChatDeleteConfirmDialog
          visible={deleteConfirmVisible}
          onDismiss={() => setDeleteConfirmVisible(false)}
          onConfirm={confirmDeleteAction}
          t={t}
          theme={theme}
        />
      </Portal>

      <FloatingMediaPlayer
        url={viewerUrl}
        type={viewerType}
        onClose={() => setViewerUrl(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  floatingButton: { position: "absolute", right: 10, bottom: 20, elevation: 5 },
  dateSeparator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 15,
    paddingHorizontal: 20,
    opacity: 0.8,
  },
  dateLabel: {
    marginHorizontal: 10,
    fontSize: 12,
    color: "#777",
    fontWeight: "bold",
    textTransform: "uppercase",
    paddingHorizontal: 8,
  },
  previewContainer: {
    backgroundColor: "#f5f5f5",
    padding: 5,
    borderTopWidth: 1,
    borderColor: "#ddd",
  },
  previewContent: { flexDirection: "row", alignItems: "center" },
  replyBar: {
    backgroundColor: "#e3f2fd",
    padding: 10,
    borderTopWidth: 1,
    borderColor: "#ddd",
    flexDirection: "row",
    alignItems: "center",
  },
  replyContent: {
    flex: 1,
    borderLeftWidth: 4,
    borderLeftColor: "#2196F3",
    paddingLeft: 8,
  },
});
