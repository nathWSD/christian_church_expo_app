import React from "react";
import { Button, Dialog, Text } from "react-native-paper";

interface Props {
  visible: boolean;
  onDismiss: () => void;
  onConfirm: () => void;
  t: any;
  theme: any;
}

export default function ChatDeleteConfirmDialog({
  visible,
  onDismiss,
  onConfirm,
  t,
  theme,
}: Props) {
  return (
    <Dialog
      visible={visible}
      onDismiss={onDismiss}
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
        <Button onPress={onDismiss}>{t("cancel")}</Button>
        <Button
          mode="contained"
          buttonColor={theme.colors.error}
          onPress={onConfirm}
        >
          {t("delete")}
        </Button>
      </Dialog.Actions>
    </Dialog>
  );
}
