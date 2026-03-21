import React from "react";
import { StyleSheet } from "react-native";
import { Divider, List, Surface } from "react-native-paper";

interface Props {
  visible: boolean;
  t: any;
  onPickImage: () => void;
  onPickFile: () => void;
}

export default function ChatAttachmentSheet({
  visible,
  t,
  onPickImage,
  onPickFile,
}: Props) {
  if (!visible) return null;

  return (
    <Surface style={styles.attachmentSheet} elevation={5}>
      <List.Item
        title={t("chat_screen_image")}
        left={(props) => <List.Icon {...props} icon="image" />}
        onPress={onPickImage}
        style={{ paddingVertical: 4 }}
      />
      <Divider />
      <List.Item
        title={t("chat_screen_file")}
        left={(props) => <List.Icon {...props} icon="file-document" />}
        onPress={onPickFile}
        style={{ paddingVertical: 4 }}
      />
    </Surface>
  );
}

const styles = StyleSheet.create({
  attachmentSheet: {
    position: "absolute",
    bottom: 80,
    left: 10,
    width: 200,
    borderRadius: 12,
    backgroundColor: "white",
    zIndex: 999,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
});
