import { useSmartRouter } from "@/hooks/useSmartRouter";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import {
  Appbar,
  Button,
  Dialog,
  HelperText,
  Portal,
  Surface,
  Text,
  TextInput,
  useTheme,
} from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { db, supabase } from "../../src/data_base/supabaseClient";
import { useTranslation } from "../../src/hooks/useTranslation";

// FIX: Hide native browser password eye icon on Web
if (Platform.OS === "web" && typeof document !== "undefined") {
  const style = document.createElement("style");
  style.textContent = `
    input::-ms-reveal, input::-ms-clear { display: none; }
    input::-webkit-contacts-auto-fill-button, 
    input::-webkit-credentials-auto-fill-button { 
      visibility: hidden; display: none !important; pointer-events: none; 
    }
  `;
  document.head.append(style);
}

export default function ResetPasswordScreen() {
  const router = useRouter();
  const routerFallback = useSmartRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();

  const isDesktop = width > 768;
  const cardWidth = isDesktop ? 480 : width;

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successVisible, setSuccessVisible] = useState(false);

  const handleCancel = async () => {
    await db.logout();
    router.replace("/screens/LoginScreen");
  };

  const handleUpdatePassword = async () => {
    setErrorMsg("");

    if (!password || !confirmPassword) {
      setErrorMsg(t("reset_password_fill_both"));
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg(t("reset_password_no_match"));
      return;
    }

    if (password.length < 12) {
      setErrorMsg(t("error_weak_password"));
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password: password });
    setLoading(false);

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("different") || msg.includes("same")) {
        setErrorMsg(t("reset_password_new_must_differ"));
      } else {
        setErrorMsg(error.message);
      }
    } else {
      setSuccessVisible(true);
    }
  };

  return (
    <SafeAreaView
      style={[
        styles.outerContainer,
        { backgroundColor: isDesktop ? "#f0f2f5" : "white" },
      ]}
    >
      <StatusBar
        barStyle="dark-content"
        backgroundColor={isDesktop ? "#f0f2f5" : "white"}
      />

      {!isDesktop && (
        <Appbar.Header style={{ backgroundColor: "white" }}>
          <Appbar.Content title={t("reset_password_title")} />
        </Appbar.Header>
      )}

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollArea,
            isDesktop && styles.desktopCenter,
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <Surface
            style={[styles.card, { width: cardWidth }]}
            elevation={isDesktop ? 2 : 0}
          >
            <Text variant="headlineSmall" style={styles.title}>
              {t("reset_password_create_new_password")}
            </Text>

            <Text variant="bodyMedium" style={styles.subtitle}>
              {t("reset_password_subtitle")}
            </Text>

            {/* NEW PASSWORD FIELD */}
            <TextInput
              label={t("reset_password_new")}
              mode="outlined"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                setErrorMsg("");
              }}
              secureTextEntry={!showPassword}
              autoComplete={Platform.OS === "web" ? "off" : "new-password"}
              right={
                <TextInput.Icon
                  icon={showPassword ? "eye-off" : "eye"}
                  onPress={() => setShowPassword(!showPassword)}
                  forceTextInputFocus={false}
                />
              }
              style={styles.input}
              error={!!errorMsg}
            />
            <HelperText type={errorMsg ? "error" : "info"} visible={true}>
              {errorMsg ? errorMsg : t("password_hint")}
            </HelperText>

            {/* CONFIRM PASSWORD FIELD */}
            <TextInput
              label={t("reset_password_confirm_new")}
              mode="outlined"
              value={confirmPassword}
              onChangeText={(text) => {
                setConfirmPassword(text);
                setErrorMsg("");
              }}
              secureTextEntry={!showConfirm}
              autoComplete={Platform.OS === "web" ? "off" : "new-password"}
              right={
                <TextInput.Icon
                  icon={showConfirm ? "eye-off" : "eye"}
                  onPress={() => setShowConfirm(!showConfirm)}
                  forceTextInputFocus={false}
                />
              }
              style={styles.input}
              error={!!errorMsg}
            />

            <Button
              mode="contained"
              onPress={handleUpdatePassword}
              loading={loading}
              disabled={loading}
              style={styles.mainBtn}
              contentStyle={{ height: 50 }}
            >
              {t("reset_password_update_btn")}
            </Button>

            <Button
              mode="text"
              onPress={handleCancel}
              disabled={loading}
              textColor={theme.colors.error}
              style={{ marginTop: 15 }}
            >
              {t("reset_password_cancel")}
            </Button>
          </Surface>
        </ScrollView>
      </KeyboardAvoidingView>

      <Portal>
        <Dialog
          visible={successVisible}
          onDismiss={() => {}}
          style={styles.responsiveDialog}
        >
          <Dialog.Title>{t("reset_password_success_title")}</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              {t("reset_password_success_message")}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => routerFallback.smartBack("/")}>
              {t("reset_password_go_home")}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
  },
  scrollArea: {
    flexGrow: 1,
  },
  desktopCenter: {
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 50,
  },
  card: {
    backgroundColor: "white",
    padding: 32,
    borderRadius: Platform.OS === "web" ? 24 : 0,
    alignSelf: "center",
  },
  title: {
    marginBottom: 8,
    textAlign: "center",
    fontWeight: "bold",
    color: "#333",
  },
  subtitle: {
    marginBottom: 30,
    textAlign: "center",
    color: "gray",
  },
  input: {
    backgroundColor: "white",
  },
  mainBtn: {
    marginTop: 20,
    borderRadius: 12,
  },
  responsiveDialog: {
    maxWidth: 500,
    width: "90%",
    alignSelf: "center",
    borderRadius: 20,
    backgroundColor: "white",
  },
});
