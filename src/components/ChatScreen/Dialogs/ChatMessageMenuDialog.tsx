import React from "react";
import { Dialog, List } from "react-native-paper";

interface Props {
  visible: boolean;
  onDismiss: () => void;
  selectedMsg: any;
  user: any;
  t: any;
  onReply: () => void;
  onCopy: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export default function ChatMessageMenuDialog({
  visible,
  onDismiss,
  selectedMsg,
  user,
  t,
  onReply,
  onCopy,
  onEdit,
  onDelete,
}: Props) {
  if (!selectedMsg) return null;

  const isMyMessage = selectedMsg.sender_id === user?.user_id;
  const isAdmin = user?.role === "admin";
  const hasText =
    typeof selectedMsg.content === "string" || selectedMsg.content?.text;

  return (
    <Dialog
      visible={visible}
      onDismiss={onDismiss}
      style={{ maxWidth: 400, width: "90%", alignSelf: "center" }}
    >
      <Dialog.Title>{t("chat_screen_menu_title")}</Dialog.Title>
      <Dialog.Content>
        <List.Item
          title={t("chat_screen_menu_reply")}
          left={(p) => <List.Icon {...p} icon="reply" />}
          onPress={onReply}
        />

        {hasText && (
          <List.Item
            title={t("chat_screen_menu_copy")}
            left={(p) => <List.Icon {...p} icon="content-copy" />}
            onPress={onCopy}
          />
        )}

        {isMyMessage && (
          <List.Item
            title={t("chat_screen_menu_edit")}
            left={(p) => <List.Icon {...p} icon="pencil" />}
            onPress={onEdit}
          />
        )}

        {(isMyMessage || isAdmin) && (
          <List.Item
            title={t("chat_screen_menu_delete")}
            titleStyle={{ color: "red" }}
            left={(p) => <List.Icon {...p} icon="delete" color="red" />}
            onPress={onDelete}
          />
        )}
      </Dialog.Content>
    </Dialog>
  );
}
