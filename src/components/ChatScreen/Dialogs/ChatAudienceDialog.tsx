import React from "react";
import { View } from "react-native";
import { Button, Checkbox, Dialog, Text } from "react-native-paper";

interface Props {
  visible: boolean;
  onDismiss: () => void;
  targets: string[];
  setTargets: (targets: string[]) => void;
  t: any;
}

export default function ChatAudienceDialog({
  visible,
  onDismiss,
  targets,
  setTargets,
  t,
}: Props) {
  const toggleMember = () => {
    setTargets(targets.includes("member") ? ["admin"] : ["admin", "member"]);
  };

  return (
    <Dialog
      visible={visible}
      onDismiss={onDismiss}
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
            disabled
            onPress={() => {}}
          />
          <Text>{t("chat_screen_audience_admins")}</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Checkbox
            status={targets.includes("member") ? "checked" : "unchecked"}
            onPress={toggleMember}
          />
          <Text>{t("chat_screen_audience_members")}</Text>
        </View>
      </Dialog.Content>
      <Dialog.Actions>
        <Button onPress={onDismiss}>{t("chat_screen_audience_done")}</Button>
      </Dialog.Actions>
    </Dialog>
  );
}
