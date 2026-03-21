import React from "react";
import { FlatList, Modal, Platform, StyleSheet, View } from "react-native";
import {
    ActivityIndicator,
    Appbar,
    Divider,
    List,
    Text,
} from "react-native-paper";
import SecureAvatar from "../../SecureAvatar";

export default function ChatParticipantsModal({
  visible,
  onClose,
  participants,
  loading,
  t,
  user,
}: any) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <Appbar.Header style={{ backgroundColor: "white", elevation: 0 }}>
            <Appbar.Action icon="close" onPress={onClose} />
            <Appbar.Content
              title={
                <View>
                  <Text variant="titleMedium">
                    {t("chat_participants_title")}
                  </Text>
                  <Text variant="bodySmall" style={{ opacity: 0.7 }}>
                    {participants.length} {t("chat_participants_count_suffix")}
                  </Text>
                </View>
              }
            />
          </Appbar.Header>
          <Divider />
          {loading ? (
            <View style={{ flex: 1, justifyContent: "center" }}>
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
                  right={() => (
                    <View
                      style={{ flexDirection: "row", alignItems: "center" }}
                    >
                      {item.role === "admin" && (
                        <Text style={styles.adminBadge}>ADMIN</Text>
                      )}
                      {item.user_id === user?.user_id && (
                        <Text style={{ color: "gray", fontSize: 12 }}>
                          {t("chat_you")}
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
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.3)",
    justifyContent: "center",
  },
  modalContent: {
    backgroundColor: "white",
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    height: Platform.OS === "web" ? "80%" : "100%",
    borderRadius: Platform.OS === "web" ? 8 : 0,
  },
  adminBadge: {
    color: "#2196F3",
    fontSize: 12,
    marginRight: 5,
    fontWeight: "bold",
  },
});
