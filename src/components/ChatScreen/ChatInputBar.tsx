import React, { useEffect, useState } from "react";
import {
  Keyboard,
  Platform,
  StyleSheet,
  View
} from "react-native";
import { IconButton, Surface, Text, TextInput } from "react-native-paper";

export default function ChatInputBar({
  inputText,
  setInputText,
  onSend,
  onAttachmentToggle,
  onCamera,
  onStartRecord,
  onStopRecord,
  isRecording,
  isUploading,
  replyingTo,
  tempAttachment,
  t,
  theme,
  insets,
}: any) {
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);

  // Listen to keyboard state to remove bottom insets when keyboard covers the safe area
  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, () =>
      setKeyboardVisible(true),
    );
    const hideSub = Keyboard.addListener(hideEvent, () =>
      setKeyboardVisible(false),
    );

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // When keyboard is closed, respect the navigation bar / home indicator height.
  // When opened, the keyboard covers the navigation bar, so we just use 10px standard padding.
  const safeBottom = insets.bottom > 0 ? insets.bottom : 10;
  const dynamicPaddingBottom = isKeyboardVisible ? 10 : safeBottom;

  return (
    <Surface
      style={[styles.inputBar, { paddingBottom: dynamicPaddingBottom }]}
      elevation={4}
    >
      <View style={{ flexDirection: "row" }}>
        <IconButton
          icon="paperclip"
          onPress={onAttachmentToggle}
          disabled={isUploading || isRecording}
        />
        {Platform.OS !== "web" && (
          <IconButton
            icon="camera"
            onPress={onCamera}
            disabled={isUploading || isRecording}
          />
        )}
      </View>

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
            style={[styles.textInput, { textAlignVertical: "center" }]}
          />
        )}
      </View>

      {isRecording ? (
        <IconButton
          icon="stop"
          mode="contained"
          containerColor={theme.colors.error}
          iconColor="white"
          onPress={onStopRecord}
        />
      ) : inputText.length > 0 || tempAttachment ? (
        <IconButton
          icon="send"
          mode="contained"
          containerColor={theme.colors.primary}
          iconColor="white"
          onPress={onSend}
          disabled={isUploading}
        />
      ) : (
        <IconButton
          icon="microphone"
          onPress={onStartRecord}
          iconColor={theme.colors.primary}
          disabled={Platform.OS === "web"}
        />
      )}
    </Surface>
  );
}

const styles = StyleSheet.create({
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingTop: 8,
    paddingHorizontal: 8,
    backgroundColor: "white",
    borderTopWidth: 1,
    borderColor: "#eee",
    zIndex: 2,
  },
  textInputContainer: {
    flex: 1,
    backgroundColor: "#f0f0f0",
    borderRadius: 20,
    marginHorizontal: 5,
    minHeight: 40,
    maxHeight: 120,
    paddingVertical: 2,
    justifyContent: "center",
  },
  textInput: {
    backgroundColor: "transparent",
    fontSize: 16,
    minHeight: 40,
    maxHeight: 120,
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
});
