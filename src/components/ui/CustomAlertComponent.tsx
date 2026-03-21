import React, { useEffect, useState } from "react";
import {
    Dimensions,
    Modal,
    Platform, // <--- Core React Native Modal
    StyleSheet,
    TouchableOpacity,
    View,
} from "react-native";
import { Button, Card, Text, useTheme } from "react-native-paper";
import { AlertState, CustomAlert } from "./CustomAlert";

export const CustomAlertComponent = () => {
  const [state, setState] = useState<AlertState>({ visible: false, title: "" });
  const theme = useTheme();

  useEffect(() => {
    CustomAlert.setListener(setState);
    return () => CustomAlert.setListener(() => {});
  }, []);

  const handleAction = (onPress?: () => void) => {
    CustomAlert.close();
    if (onPress) {
      setTimeout(() => onPress(), 100);
    }
  };

  return (
    <Modal
      visible={state.visible}
      transparent={true} // Allows us to see the "Edit Solution" dialog behind it
      animationType="fade" // Smooth fade in/out
      onRequestClose={() =>
        state.options?.cancelable !== false && CustomAlert.close()
      } // Handles Android hardware back button
    >
      <View style={styles.overlay}>
        {/* 1. BACKDROP: Clicks outside the box will dismiss it if allowed */}
        <TouchableOpacity
          activeOpacity={1}
          onPress={() =>
            state.options?.cancelable !== false && CustomAlert.close()
          }
          style={styles.backdrop}
        />

        {/* 2. ALERT PANEL */}
        <View style={styles.container}>
          <Card style={styles.card} elevation={5}>
            <Card.Content>
              <Text variant="titleLarge" style={styles.title}>
                {state.title}
              </Text>
              {state.message && (
                <Text variant="bodyMedium" style={styles.message}>
                  {state.message}
                </Text>
              )}
            </Card.Content>
            <Card.Actions style={styles.actions}>
              {state.buttons?.map((btn, i) => (
                <Button
                  key={i}
                  onPress={() => handleAction(btn.onPress as any)}
                  textColor={
                    btn.style === "destructive"
                      ? theme.colors.error
                      : theme.colors.primary
                  }
                  labelStyle={{ fontWeight: "bold" }}
                >
                  {btn.text}
                </Button>
              ))}
            </Card.Actions>
          </Card>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.6)", // Darkens the screen behind the alert
  },
  container: {
    width: Platform.OS === "web" ? 450 : Dimensions.get("window").width * 0.85,
    maxWidth: "95%",
    // No absolute positioning needed here because Modal already handles it!
  },
  card: {
    backgroundColor: "white",
    borderRadius: 12,
    paddingVertical: 10,
  },
  title: {
    fontWeight: "bold",
    marginBottom: 10,
  },
  message: {
    color: "#444",
    marginBottom: 10,
  },
  actions: {
    justifyContent: "flex-end",
    paddingTop: 10,
  },
});
