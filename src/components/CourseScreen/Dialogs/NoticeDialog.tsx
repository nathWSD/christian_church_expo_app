import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { Button, Dialog, Portal, Surface, Text } from "react-native-paper";

export default function NoticeDialog({
  visible,
  title,
  message,
  icon,
  onDismiss,
  t,
  theme,
  dialogStyle,
}: any) {
  return (
    <Portal>
      <Dialog
        visible={visible}
        onDismiss={onDismiss}
        style={[dialogStyle, { borderRadius: 16 }]}
      >
        <Dialog.Content style={{ alignItems: "center", paddingBottom: 10 }}>
          <Surface
            style={{
              width: 60,
              height: 60,
              borderRadius: 30,
              backgroundColor: theme.colors.errorContainer,
              justifyContent: "center",
              alignItems: "center",
              marginBottom: 15,
            }}
            elevation={1}
          >
            <MaterialCommunityIcons
              name={icon || "alert-circle"}
              size={40}
              color={theme.colors.error}
            />
          </Surface>

          <Text
            variant="headlineSmall"
            style={{
              fontWeight: "bold",
              textAlign: "center",
              color: theme.colors.onSurface,
            }}
          >
            {title}
          </Text>

          <Text
            variant="bodyMedium"
            style={{
              textAlign: "center",
              marginTop: 10,
              color: "gray",
              lineHeight: 20,
            }}
          >
            {message}
          </Text>
        </Dialog.Content>
        <Dialog.Actions style={{ justifyContent: "center", paddingBottom: 15 }}>
          <Button mode="contained" onPress={onDismiss} style={{ width: "80%" }}>
            {t("close") || "Close"}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
