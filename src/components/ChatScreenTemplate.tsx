import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Audio } from "expo-av";
import * as Clipboard from "expo-clipboard";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  TextInput as NativeTextInput,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import {
  ActivityIndicator,
  Appbar,
  Button,
  Checkbox,
  Dialog,
  Divider,
  IconButton,
  List,
  Menu,
  Portal,
  Surface,
  Text,
  TextInput,
  useTheme,
} from "react-native-paper";

import FloatingMediaPlayer from "../../src/components/FloatingMediaPlayer";
import { useAuth } from "../../src/context/AuthContext";
import { db, supabase } from "../../src/data_base/supabaseClient";
import { useTranslation } from "../../src/hooks/useTranslation";
import ChatBubble from "./ChatBubble";
import SecureAvatar from "./SecureAvatar";

type Props = {
  domain: string;
  title: string;
};

export default function ChatScreenTemplate({ domain, title }: Props) {
  const theme = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useTranslation();
  const flatListRef = useRef<FlatList>(null);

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

  // --- ATTACHMENT MENU STATE (Web Compatible) ---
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

  const onReply = () => {
    setReplyingTo(selectedMsgForMenu);
    setMenuVisible(false);
  };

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
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `domain=eq.${domain}`,
        },
        (payload) => {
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
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [domain, isAtBottom]);

  const loadMessages = async () => {
    const data = await db.getMessages(domain);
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
        // Platform specific logic is handled inside db.uploadChatFile (SupabaseClient)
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

      const notifBody = attachmentToSend
        ? `${t("chat_screen_sent_a")} ${attachmentToSend.type}`
        : textToSend;

      db.sendNotification(
        `${title}`,
        `${user.full_name}: ${notifBody}`,
        domain,
        user.user_id,
        targets,
        [],
        { targetType: "chat", domain: domain, title: title },
      );
    } catch (e) {
      console.error(e);
      Alert.alert(t("error"), t("chat_screen_error_send"));
    }
    setIsUploading(false);
  };

  // ==========================================
  // 5. ATTACHMENT HANDLERS
  // ==========================================
  const handleAttachmentPress = () => {
    // Open Menu instead of Alert for Web compatibility
    setAttachmentMenuVisible(true);
  };

  const pickImage = async () => {
    setAttachmentMenuVisible(false);
    let result = await ImagePicker.launchImageLibraryAsync({
      // FIX: Use string array instead of deprecated MediaTypeOptions
      mediaTypes: ["images", "videos"],
      quality: 0.5,
    });

    if (!result.canceled) {
      const asset = result.assets[0];
      setTempAttachment({
        uri: asset.uri,
        type: asset.type === "video" ? "video" : "image", // Determine type correctly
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
          mimeType: asset.mimeType || "application/octet-stream", // Capture this
        });
      }
    } catch (e) {
      console.log("File pick error", e);
    }
  };

  // ==========================================
  // 6. AUDIO & EDIT ACTIONS
  // ==========================================
  const startRecording = async () => {
    if (Platform.OS === "web") {
      Alert.alert(t("info"), "Audio recording not supported on Web yet.");
      return;
    }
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
      const audioMime = "audio/mpeg"; // Standard for voice messages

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

      // FIX: Use hardcoded name and mimeType for the audio file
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

  // 1. Just opens the custom confirmation dialog
  const onDelete = () => {
    setMenuVisible(false); // Close the options menu
    setDeleteConfirmVisible(true); // Open the confirmation dialog
  };

  // 2. Performs the actual database/state update
  const confirmDeleteAction = async () => {
    if (!selectedMsgForMenu) return;

    // Optimistic UI update
    setMessages((prev) =>
      prev.filter((m) => m.message_id !== selectedMsgForMenu.message_id),
    );

    setDeleteConfirmVisible(false);

    // Database call
    await db.deleteMessage(selectedMsgForMenu.message_id);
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

  // ==========================================
  // RENDER
  // ==========================================
  return (
    // FULL SCREEN VIEW (Removes maxWidth constraint)
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Appbar.Header style={{ backgroundColor: theme.colors.surface }}>
        <Appbar.BackAction onPress={() => router.back()} />
        <TouchableOpacity
          style={{ flex: 1, justifyContent: "center", paddingHorizontal: 10 }}
          onPress={handleOpenParticipants}
        >
          <View>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Text variant="titleMedium" numberOfLines={1}>
                {title}
              </Text>
              <MaterialCommunityIcons
                name="chevron-right"
                size={20}
                color="gray"
              />
            </View>
            <Text
              variant="bodySmall"
              style={{ opacity: 0.7 }}
              numberOfLines={1}
            >
              {targets.length === 2
                ? t("chat_screen_everyone")
                : t("chat_screen_only_admins")}
            </Text>
          </View>
        </TouchableOpacity>

        {Platform.OS !== "web" && (
          <Appbar.Action
            icon="video"
            onPress={() =>
              router.push({
                pathname: "/screens/MeetingSchedulerScreen",
                params: { domain: domain },
              })
            }
          />
        )}
        <Appbar.Action
          icon="account-group"
          onPress={() => setIsAudienceDialogVisible(true)}
        />
      </Appbar.Header>

      <KeyboardAvoidingView
        behavior={
          Platform.OS === "ios"
            ? "padding"
            : Platform.OS === "web"
              ? "height"
              : undefined
        }
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
      >
        <View style={{ flex: 1 }}>
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.message_id}
            onScroll={handleScroll}
            scrollEventThrottle={16}
            onLayout={() => {
              if (messages.length > 0 && isAtBottom)
                flatListRef.current?.scrollToEnd({ animated: false });
            }}
            onContentSizeChange={() => {
              if (!loading && isAtBottom)
                flatListRef.current?.scrollToEnd({ animated: false });
            }}
            onScrollToIndexFailed={(info) => {
              setTimeout(
                () =>
                  flatListRef.current?.scrollToIndex({
                    index: info.index,
                    animated: true,
                  }),
                500,
              );
            }}
            renderItem={({ item }) => (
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
            )}
            contentContainerStyle={{ paddingBottom: 10, paddingTop: 10 }}
          />
          {showScrollBottomBtn ? (
            <IconButton
              icon="arrow-down"
              mode="contained"
              containerColor={theme.colors.primary}
              iconColor="white"
              size={24}
              style={styles.floatingButton}
              onPress={scrollToBottom}
            />
          ) : null}
        </View>

        {tempAttachment ? (
          <Surface style={styles.previewContainer} elevation={2}>
            <View style={styles.previewContent}>
              <MaterialCommunityIcons
                name={
                  tempAttachment.type === "image" ? "image" : "file-document"
                }
                size={24}
                color={theme.colors.primary}
              />
              <Text style={{ flex: 1, marginLeft: 10 }} numberOfLines={1}>
                {tempAttachment.name}
              </Text>
              <IconButton
                icon="close"
                size={20}
                onPress={() => setTempAttachment(null)}
              />
            </View>
            {tempAttachment.type === "image" ? (
              <Image
                source={{ uri: tempAttachment.uri }}
                style={styles.previewImage}
              />
            ) : null}
          </Surface>
        ) : null}

        {replyingTo ? (
          <Surface style={styles.replyBar} elevation={2}>
            <View
              style={{
                flex: 1,
                borderLeftWidth: 4,
                borderLeftColor: theme.colors.primary,
                paddingLeft: 8,
              }}
            >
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
            <IconButton
              icon="close"
              size={20}
              onPress={() => setReplyingTo(null)}
            />
          </Surface>
        ) : null}

        <Surface style={styles.inputBar} elevation={4}>
          {/* ATTACHMENT MENU (Replaces Alert for Web) */}
          <Menu
            visible={attachmentMenuVisible}
            onDismiss={() => setAttachmentMenuVisible(false)}
            anchor={
              <IconButton
                icon="paperclip"
                onPress={handleAttachmentPress}
                disabled={isUploading || isRecording}
              />
            }
          >
            <Menu.Item
              onPress={pickImage}
              title={t("chat_screen_image")}
              leadingIcon="image"
            />
            <Menu.Item
              onPress={pickFile}
              title={t("chat_screen_file")}
              leadingIcon="file-document"
            />
          </Menu>

          <View style={styles.textInputContainer}>
            {isRecording ? (
              <View style={styles.recordingIndicator}>
                <View style={styles.recordingDot} />
                <Text style={{ color: "red", fontWeight: "bold" }}>
                  {t("chat_screen_recording")}
                </Text>
              </View>
            ) : (
              <TextInput
                mode="outlined"
                placeholder={
                  tempAttachment
                    ? t("chat_screen_placeholder_caption")
                    : replyingTo
                      ? t("chat_screen_placeholder_reply")
                      : t("chat_screen_placeholder_msg")
                }
                value={inputText}
                onChangeText={setInputText}
                multiline={true}
                dense={true}
                cursorColor={theme.colors.primary}
                selectionColor={theme.colors.primary}
                textColor="black"
                outlineColor="transparent"
                activeOutlineColor="transparent"
                style={styles.textInput}
                render={(props) => (
                  <NativeTextInput
                    {...props}
                    scrollEnabled={true}
                    {...({
                      showsVerticalScrollIndicator: true,
                      persistentScrollbar: true,
                    } as any)}
                    textAlignVertical="top"
                  />
                )}
              />
            )}
          </View>

          {isRecording ? (
            <IconButton
              icon="stop"
              mode="contained"
              containerColor={theme.colors.error}
              iconColor="white"
              onPress={stopAndSendAudio}
            />
          ) : inputText.length > 0 || tempAttachment ? (
            <IconButton
              icon="send"
              mode="contained"
              containerColor={theme.colors.primary}
              iconColor="white"
              onPress={handleSend}
              disabled={isUploading}
            />
          ) : (
            <IconButton
              icon="microphone"
              onPress={startRecording}
              iconColor={theme.colors.primary}
              disabled={Platform.OS === "web"}
            />
          )}
        </Surface>
      </KeyboardAvoidingView>

      {/* PARTICIPANTS MODAL (Constrained Width for Web) */}
      <Modal
        visible={participantsVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setParticipantsVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.3)",
            justifyContent: "center",
          }}
        >
          <View
            style={{
              backgroundColor: "white",
              width: "100%",
              maxWidth: 600,
              alignSelf: "center",
              height: Platform.OS === "web" ? "80%" : "100%",
              borderRadius: Platform.OS === "web" ? 8 : 0,
            }}
          >
            <Appbar.Header style={{ backgroundColor: "white", elevation: 0 }}>
              <Appbar.Action
                icon="close"
                onPress={() => setParticipantsVisible(false)}
              />
              <Appbar.Content
                title={
                  <View>
                    <Text variant="titleMedium">
                      {t("chat_participants_title") || "Group Info"}
                    </Text>
                    <Text variant="bodySmall" style={{ opacity: 0.7 }}>
                      {participants.length}{" "}
                      {t("chat_participants_count_suffix") || "members"}
                    </Text>
                  </View>
                }
              />
            </Appbar.Header>
            <Divider />

            {loadingParticipants ? (
              <View
                style={{
                  flex: 1,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <ActivityIndicator size="large" />
              </View>
            ) : (
              <FlatList
                data={participants}
                keyExtractor={(item) => item.user_id}
                renderItem={({ item }) => (
                  <List.Item
                    title={item.full_name}
                    description={`@${item.username}`}
                    left={(props) => (
                      <SecureAvatar
                        path={item.avatar_url}
                        size={40}
                        fallbackIcon="account"
                        style={props.style}
                      />
                    )}
                    right={(props) => (
                      <View
                        style={{ flexDirection: "row", alignItems: "center" }}
                      >
                        {item.role === "admin" && (
                          <Text
                            style={{
                              color: theme.colors.primary,
                              fontSize: 12,
                              marginRight: 5,
                              fontWeight: "bold",
                            }}
                          >
                            ADMIN
                          </Text>
                        )}
                        {item.user_id === user?.user_id && (
                          <Text style={{ color: "gray", fontSize: 12 }}>
                            YOU
                          </Text>
                        )}
                      </View>
                    )}
                  />
                )}
              />
            )}
          </View>
        </View>
      </Modal>

      <Portal>
        {/* MESSAGE MENU */}
        <Dialog
          visible={menuVisible}
          onDismiss={() => setMenuVisible(false)}
          style={{ maxWidth: 400, width: "90%", alignSelf: "center" }}
        >
          <Dialog.Title>{t("chat_screen_menu_title")}</Dialog.Title>
          <Dialog.Content>
            <List.Item
              title={t("chat_screen_menu_reply")}
              left={(p) => <List.Icon {...p} icon="reply" />}
              onPress={onReply}
            />
            <List.Item
              title={t("chat_screen_menu_copy")}
              left={(p) => <List.Icon {...p} icon="content-copy" />}
              onPress={onCopy}
            />
            {selectedMsgForMenu?.sender_id === user?.user_id && (
              <List.Item
                title={t("chat_screen_menu_edit")}
                left={(p) => <List.Icon {...p} icon="pencil" />}
                onPress={onEdit}
              />
            )}
            {(selectedMsgForMenu?.sender_id === user?.user_id ||
              user?.role === "admin") && (
              <List.Item
                title={t("chat_screen_menu_delete")}
                titleStyle={{ color: "red" }}
                left={(p) => <List.Icon {...p} icon="delete" color="red" />}
                onPress={onDelete}
              />
            )}
          </Dialog.Content>
        </Dialog>
      </Portal>

      <Portal>
        {/* AUDIENCE DIALOG (Fixed Width) */}
        <Dialog
          visible={isAudienceDialogVisible}
          onDismiss={() => setIsAudienceDialogVisible(false)}
          style={{ maxWidth: 400, width: "90%", alignSelf: "center" }}
        >
          <Dialog.Title>{t("chat_screen_audience_title")}</Dialog.Title>
          <Dialog.Content>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginBottom: 10,
              }}
            >
              <Checkbox
                status={targets.includes("admin") ? "checked" : "unchecked"}
                onPress={() => {}}
                disabled
              />
              <Text>{t("chat_screen_audience_admins")}</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Checkbox
                status={targets.includes("member") ? "checked" : "unchecked"}
                onPress={() => {
                  setTargets((prev) =>
                    prev.includes("member") ? ["admin"] : ["admin", "member"],
                  );
                }}
              />
              <Text>{t("chat_screen_audience_members")}</Text>
            </View>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setIsAudienceDialogVisible(false)}>
              {t("chat_screen_audience_done")}
            </Button>
          </Dialog.Actions>
        </Dialog>
        <Dialog
          visible={deleteConfirmVisible}
          onDismiss={() => setDeleteConfirmVisible(false)}
          style={{ maxWidth: 400, width: "90%", alignSelf: "center" }}
        >
          <Dialog.Icon icon="alert-circle" color={theme.colors.error} />
          <Dialog.Title style={{ textAlign: "center" }}>
            {t("chat_screen_delete_confirm_title")}
          </Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium" style={{ textAlign: "center" }}>
              {t("chat_screen_delete_confirm_msg")}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDeleteConfirmVisible(false)}>
              {t("cancel")}
            </Button>
            <Button
              mode="contained"
              buttonColor={theme.colors.error}
              onPress={confirmDeleteAction}
            >
              {t("delete")}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {/* MEDIA VIEWER (Renders last to cover everything) */}
      <FloatingMediaPlayer
        url={viewerUrl}
        type={viewerType}
        onClose={() => setViewerUrl(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    padding: 8,
    backgroundColor: "white",
    borderTopWidth: 1,
    borderColor: "#eee",
  },
  textInputContainer: {
    flex: 1,
    backgroundColor: "#f0f0f0",
    borderRadius: 20,
    marginHorizontal: 5,
    minHeight: 40,
    maxHeight: 120,
    paddingVertical: 2,
  },
  textInput: { backgroundColor: "transparent", fontSize: 16, minHeight: 40 },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  previewContainer: {
    backgroundColor: "#f5f5f5",
    padding: 10,
    borderTopWidth: 1,
    borderColor: "#ddd",
  },
  replyBar: {
    backgroundColor: "#e3f2fd",
    padding: 10,
    borderTopWidth: 1,
    borderColor: "#ddd",
    flexDirection: "row",
    alignItems: "center",
  },
  previewContent: { flexDirection: "row", alignItems: "center" },
  previewImage: {
    width: 100,
    height: 100,
    borderRadius: 8,
    marginTop: 5,
    marginLeft: 35,
  },
  recordingIndicator: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingLeft: 10,
    height: 40,
  },
  recordingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "red",
  },
  floatingButton: {
    position: "absolute",
    right: 10,
    bottom: 20,
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
});
