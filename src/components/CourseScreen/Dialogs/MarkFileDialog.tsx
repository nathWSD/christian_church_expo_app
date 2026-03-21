import * as Clipboard from "expo-clipboard";
import React from "react";
import { TouchableOpacity, View } from "react-native";
import { Button, Dialog, Divider, Portal, Text } from "react-native-paper";
import { CustomAlert as Alert } from "../../ui/CustomAlert";

interface MarkFileDialogProps {
  visible: boolean;
  onDismiss: () => void;
  file: any;
  onMark: (id: string, color: string | null) => void;
  t: (key: string) => string;
  domain: string;
  isAdmin: boolean;
  itemType: "course" | "exercise";
}

// Only the actual colors here
const COLORS = ["#ffcccc", "#ccffcc", "#cce5ff", "#ffffcc", "#e5ccff"];

export default function MarkFileDialog({
  visible,
  onDismiss,
  file,
  onMark,
  t,
  domain,
  isAdmin,
  itemType,
}: MarkFileDialogProps) {
  if (!file) return null;

  const copyReference = async () => {
    const cleanTitle = file.title.replace(/ /g, "_");
    // --- USE itemType TO GENERATE THE CORRECT LINK ---
    const ref = `app-link:${itemType}:${domain}:${file.id}:${cleanTitle}`;

    await Clipboard.setStringAsync(ref);
    Alert.alert(t("success"), t("reference_copied"));
    onDismiss();
  };

  return (
    <Portal>
      <Dialog
        visible={visible}
        onDismiss={onDismiss}
        style={{ width: 320, alignSelf: "center", borderRadius: 12 }}
      >
        <Dialog.Title style={{ textAlign: "center" }}>
          {t("share_and_manage") || "Share & Manage"}
        </Dialog.Title>
        <Dialog.Content>
          <Text
            variant="titleMedium"
            style={{ marginBottom: 15, textAlign: "center", color: "gray" }}
          >
            {file.title}
          </Text>

          {/* --- ADMIN ONLY SECTION: MARKING --- */}
          {isAdmin && (
            <View style={{ marginBottom: 20 }}>
              <Divider style={{ marginBottom: 15 }} />
              <Text
                variant="labelLarge"
                style={{ marginBottom: 10, fontWeight: "bold" }}
              >
                {t("set_highlight_color") || "Set Highlight Color"}
              </Text>

              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: 12,
                  justifyContent: "center",
                  marginBottom: 15,
                }}
              >
                {COLORS.map((color, index) => (
                  <TouchableOpacity
                    key={index}
                    onPress={() => onMark(file.id, color)}
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 21,
                      backgroundColor: color,
                      elevation: 2,
                      shadowColor: "#000",
                      shadowOffset: { width: 0, height: 1 },
                      shadowOpacity: 0.2,
                      shadowRadius: 1,
                    }}
                  />
                ))}
              </View>

              {/* CLEAR MARKING BUTTON */}
              <Button
                mode="outlined"
                icon="format-color-off"
                onPress={() => onMark(file.id, null)}
                textColor="gray"
                style={{ borderColor: "#ccc" }}
              >
                {t("clear_marking") || "Clear Marking"}
              </Button>
            </View>
          )}

          <Divider style={{ marginBottom: 15 }} />
        </Dialog.Content>

        <Dialog.Actions
          style={{
            flexDirection: "column",
            alignItems: "stretch",
            padding: 15,
            paddingTop: 0,
          }}
        >
          <Button
            icon="share-variant"
            mode="contained"
            onPress={copyReference}
            style={{ marginBottom: 10 }}
          >
            {t("copy_reference") || "Copy Reference"}
          </Button>
          <Button onPress={onDismiss} mode="text">
            {t("cancel")}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
