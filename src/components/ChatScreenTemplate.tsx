import { Audio } from "expo-av";
import * as Clipboard from "expo-clipboard";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useNavigation, useRouter } from "expo-router";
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
import {
  Button,
  Dialog,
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

  useFocusEffect(
    React.useCallback(() => {
      if (user && domain) {
        // Fire and forget: update the last seen timestamp in the database
        db.markDomainAsRead(user.user_id, domain).catch(() => {});
      }
    }, [user, domain]),
  );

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
  const [cameraMenuVisible, setCameraMenuVisible] = useState(false);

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
  const isPrivateChat = domain?.startsWith("dm_");
  useEffect(() => {
    return () => {
      Keyboard.dismiss();
    };
  }, []);
  // ==========================================
  // 1. REAL-TIME LOGIC (UPDATED FOR INVERTED LIST)
  // ==========================================
  useEffect(() => {
    loadMessages();

    const channel = supabase
      .channel(`chat:${domain}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `domain=eq.${domain}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const newMsg = payload.new;
            // --- NEW: If I am currently in this chat, mark it as read immediately ---
            if (user?.user_id && domain) {
              db.markDomainAsRead(user.user_id, domain).catch(() => {});
            }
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

              // INVERTED: New messages go to the FRONT of the array
              return [newMsg, ...filtered];
            });
          } else if (payload.eventType === "DELETE") {
            setMessages((prev) =>
              prev.filter((m) => m.message_id !== payload.old.message_id),
            );
          } else if (payload.eventType === "UPDATE") {
            const updatedMsg = payload.new;
            const deletedBy = updatedMsg.deleted_by || [];
            if (deletedBy.includes(user?.user_id)) {
              setMessages((prev) =>
                prev.filter((m) => m.message_id !== updatedMsg.message_id),
              );
            } else {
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
  }, [domain, user?.user_id]);

  const loadMessages = async () => {
    if (!user?.user_id) return;
    const data = await db.getMessages(domain, user.user_id);

    // INVERTED: We must reverse the array so the newest message is at index 0.
    // db.getMessages returns old->new, we want new->old.
    const reversedData = [...data].reverse();
    setMessages(reversedData);
    setLoading(false);
  };

  // ==========================================
  // 2. PARTICIPANTS LOGIC
  // ==========================================
  const handleOpenParticipants = async () => {
    setParticipantsVisible(true);
    setLoadingParticipants(true);

    if (isPrivateChat) {
      // For private messages, extract the two User IDs from the domain string
      const ids = domain.replace("dm_", "").split("_");
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .in("user_id", ids);
      setParticipants(data || []);
    } else {
      // For standard group chats
      const users = await db.getUsersByDomain(domain);
      setParticipants(users);
    }

    setLoadingParticipants(false);
  };

  // ==========================================
  // 3. SCROLL HANDLERS (UPDATED FOR INVERTED LIST)
  // ==========================================
  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetY = event.nativeEvent.contentOffset.y;
    // Because the list is inverted, an offset of 0 means we are at the visual bottom!
    // If we scroll up past 100px, show the "Scroll to Bottom" button.
    if (offsetY > 100) {
      setShowScrollBottomBtn(true);
    } else {
      setShowScrollBottomBtn(false);
    }
  };

  const scrollToBottom = () => {
    // Offset 0 = bottom of an inverted list
    flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
    setShowScrollBottomBtn(false);
  };

  // ==========================================
  // 4. SEND LOGIC (UPDATED FOR INVERTED LIST)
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

    setInputText("");
    setTempAttachment(null);
    setIsUploading(true);
    setReplyingTo(null);
    setAttachmentMenuVisible(false);

    // If they aren't at the bottom, force them there when they send a message
    scrollToBottom();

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

    // INVERTED: Add to the front of the array!
    setMessages((prev) => [tempMsg, ...prev]);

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

      const messageContent = attachmentToSend
        ? `${t("chat_screen_sent_a")} ${attachmentToSend.type}`
        : textToSend;

      const richNotificationBody = `[${title}] ${user.full_name}:\n${messageContent}\n🕒 ${timeStr}`;

      db.sendBroadcast(
        domain,
        user.user_id,
        "chat",
        richNotificationBody,
        "",
        JSON.stringify(targets),
      ).catch(() => {});
    } catch (e) {
      Alert.alert(t("error"), t("chat_screen_error_send"));
    }
    setIsUploading(false);
  };

  // ==========================================
  // 5. ATTACHMENT HANDLERS
  // ==========================================
  const handleAttachmentPress = () => {
    if (attachmentMenuVisible) {
      setAttachmentMenuVisible(false);
    } else {
      Keyboard.dismiss();
      setAttachmentMenuVisible(true);
    }
  };

  const onPressCameraIcon = () => {
    setAttachmentMenuVisible(false);
    if (Platform.OS === "web") return;
    setCameraMenuVisible(true);
  };

  const launchNativeCamera = async (mode: "images" | "videos") => {
    setCameraMenuVisible(false);

    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t("permission_needed"), t("camera_access_needed"));
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: [mode],
      allowsEditing: false,
      quality: 0.5,
    });

    if (result.canceled) return;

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
    } catch (e) {}
  };

  // ==========================================
  // 6. AUDIO & EDIT ACTIONS
  // ==========================================
  const startRecording = async () => {
    if (Platform.OS === "web") {
      Alert.alert(t("info_record"), t("chat_audio_not_present"));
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

      // INVERTED
      setMessages((prev) => [tempMsg, ...prev]);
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

    setMessages((prev) => prev.filter((m) => m.message_id !== msgId));
    setDeleteConfirmVisible(false);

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

  const getDateLabel = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();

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

    if (diffDays === 0) return t("today") || "Today";
    else if (diffDays === 1) return t("yesterday") || "Yesterday";
    else if (diffDays < 7 && diffDays > 1) {
      const days = [
        "day_sunday",
        "day_monday",
        "day_tuesday",
        "day_wednesday",
        "day_thursday",
        "day_friday",
        "day_saturday",
      ];
      return (
        t(days[date.getDay()]) ||
        date.toLocaleDateString(undefined, { weekday: "long" })
      );
    } else {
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
      <ChatHeader
        title={title}
        targets={targets}
        t={t}
        onBack={() => {
          Keyboard.dismiss();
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
        isPrivateChat={isPrivateChat}
      />

      {/*<KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>*/}
      <KeyboardAvoidingView
        behavior="padding" //{Platform.OS === "ios" ? "padding" : undefined} // ❌ Change this
        //behavior={Platform.OS === "ios" ? "padding" : "height"} // ✅ Try "height" or undefined
        style={{ flex: 1 }}
        // On Android, set this to 0 if the system is already resizing the window
        //keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
      >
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
            // 🚨 THE CORE FIX: Renders the newest message instantly at the bottom
            inverted={true}
            // 🚨 PERFORMANCE OPTIMIZATIONS (Solves the VirtualizedList Warning)
            initialNumToRender={15}
            maxToRenderPerBatch={10}
            windowSize={10}
            removeClippedSubviews={Platform.OS === "android"}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            onScroll={handleScroll}
            scrollEventThrottle={16}
            renderItem={({ item, index }) => {
              // INVERTED LOGIC: The list is backwards.
              // messages[index + 1] is the chronologically OLDER message visually ABOVE it.
              const previousMessage = messages[index + 1];
              const showDateSeparator =
                !previousMessage ||
                !isSameDay(item.created_at, previousMessage.created_at);
              const dateLabel = getDateLabel(item.created_at);

              return (
                <View>
                  {/* Because the list builds upwards, putting the separator ABOVE the bubble in code 
                      actually places it chronologically ABOVE the bubble on screen */}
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
                    domain={domain}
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

      <Portal>
        <Dialog
          visible={cameraMenuVisible}
          onDismiss={() => setCameraMenuVisible(false)}
          style={{ backgroundColor: theme.colors.surface }}
        >
          <Dialog.Title style={{ textAlign: "center" }}>
            {t("choose_mode") || "Camera"}
          </Dialog.Title>
          <Dialog.Content>
            <Text style={{ textAlign: "center", marginBottom: 20 }}>
              {t("choose_mode_msg") || "Select an option:"}
            </Text>
            <View
              style={{
                flexDirection: "row",
                gap: 10,
                flexWrap: "wrap",
                justifyContent: "center",
              }}
            >
              <Button
                mode="contained"
                icon="video"
                onPress={() => launchNativeCamera("videos")}
                style={{ flexGrow: 1 }}
              >
                {t("video") || "Record Video"}
              </Button>
              <Button
                mode="contained"
                icon="camera"
                onPress={() => launchNativeCamera("images")}
                style={{ flexGrow: 1 }}
              >
                {t("photo") || "Take Photo"}
              </Button>
            </View>
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              onPress={() => setCameraMenuVisible(false)}
              textColor={theme.colors.error}
            >
              {t("cancel") || "Cancel"}
            </Button>
          </Dialog.Actions>
        </Dialog>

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
