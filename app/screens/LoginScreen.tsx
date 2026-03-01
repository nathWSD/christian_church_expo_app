import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import React, { useEffect, useState } from "react";
import {
  Image,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import {
  Button,
  Dialog,
  HelperText,
  Portal,
  Surface,
  Text,
  TextInput,
  useTheme,
} from "react-native-paper";
import { useAuth } from "../../src/context/AuthContext";
import { db } from "../../src/data_base/supabaseClient";
import { useTranslation } from "../../src/hooks/useTranslation";

// FIX: Hide native browser password eye icon on Web
if (Platform.OS === "web" && typeof document !== "undefined") {
  const style = document.createElement("style");
  style.textContent = `
    input::-ms-reveal,
    input::-ms-clear {
      display: none;
    }
    input::-webkit-contacts-auto-fill-button,
    input::-webkit-credentials-auto-fill-button {
      visibility: hidden;
      display: none !important;
      pointer-events: none;
      position: absolute;
      right: 0;
    }
  `;
  document.head.append(style);
}

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { setUser } = useAuth();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();

  const isDesktop = width > 768;
  const cardWidth = isDesktop ? 480 : width;

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // --- UNIVERSAL ALERT DIALOG STATE ---
  const [infoDialog, setInfoDialog] = useState({
    visible: false,
    title: "",
    message: "",
  });

  const showUniversalAlert = (title: string, message: string) => {
    setInfoDialog({ visible: true, title, message });
  };

  // --- RATE LIMITING ---
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutTimer, setLockoutTimer] = useState(0);

  // --- FORGOT PASSWORD ---
  const [isForgotVisible, setForgotVisible] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);

  useEffect(() => {
    let interval: any;
    if (lockoutTimer > 0) {
      interval = setInterval(
        () => setLockoutTimer((prev: number) => prev - 1),
        1000,
      );
    }
    return () => clearInterval(interval);
  }, [lockoutTimer]);

  const handleLogin = async () => {
    if (lockoutTimer > 0) return;
    const cleanUsername = username.trim();
    if (!cleanUsername || !password) {
      showUniversalAlert(t("error"), t("fill_all_fields"));
      return;
    }
    setLoading(true);
    const profile = await db.loginWithUsername(cleanUsername, password);
    setLoading(false);

    if (profile) {
      setUser(profile);
    } else {
      const newAttempts = failedAttempts + 1;
      setFailedAttempts(newAttempts);
      if (newAttempts >= 3) {
        setLockoutTimer(30);
        setInfoDialog({ ...infoDialog, visible: false });
      } else {
        const remaining = 3 - newAttempts;
        showUniversalAlert(t("login_failed"), t("invalid_credentials_alert"));
        showUniversalAlert(
          t("login_failed"),
          `${t("invalid_credentials_alert")} ${remaining}`,
        );
      }
    }
  };
  const handleForgotPassword = async () => {
    if (!resetEmail) {
      // Use your universal alert instead of native Alert
      showUniversalAlert(t("error"), t("fill_all_fields"));
      return;
    }

    setResetLoading(true);
    const success = await db.resetPassword(resetEmail);
    setResetLoading(false);

    if (success) {
      // 1. Close the input dialog
      setForgotVisible(false);
      // 2. Show success message using your platform-independent dialog
      showUniversalAlert(
        t("check_email"),
        t("reset_link_sent") + " " + resetEmail,
      );
      // 3. Clear the field
      setResetEmail("");
    } else {
      showUniversalAlert(t("error"), t("technical_error"));
    }
  };

  const handleOAuth = async (provider: "google" | "facebook" | "zoom") => {
    setOauthLoading(true);
    await db.loginWithProvider(provider);
    setTimeout(() => setOauthLoading(false), 3000);
  };

  return (
    <View style={styles.outerContainer}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={theme.colors.primary}
      />

      {!isDesktop && (
        <Surface
          style={[
            styles.mobileHeader,
            { backgroundColor: theme.colors.primary },
          ]}
          elevation={4}
        >
          <MaterialCommunityIcons
            name="shield-account-variant"
            size={80}
            color="white"
          />
          <Text variant="headlineMedium" style={styles.headerTitle}>
            {t("welcome_back")}
          </Text>
        </Surface>
      )}

      <ScrollView
        contentContainerStyle={[
          styles.scrollArea,
          isDesktop && styles.desktopCenter,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Surface
          style={[styles.loginCard, { width: cardWidth }]}
          elevation={isDesktop ? 2 : 0}
        >
          {isDesktop && (
            <View style={styles.desktopLogoArea}>
              <MaterialCommunityIcons
                name="shield-account-variant"
                size={60}
                color={theme.colors.primary}
              />
              <Text variant="headlineSmall" style={styles.desktopWelcomeText}>
                {t("welcome_back")}
              </Text>
              <Text variant="bodySmall" style={{ color: "gray" }}>
                {t("login_page_message")}
              </Text>
            </View>
          )}

          <TextInput
            mode="outlined"
            label={t("username")}
            value={username}
            onChangeText={setUsername}
            left={<TextInput.Icon icon="account" />}
            style={styles.input}
            autoCapitalize="none"
          />

          <TextInput
            mode="outlined"
            label={t("password")}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            // Fix: setting autoComplete to current-password or off helps with double icons
            autoComplete={Platform.OS === "web" ? "off" : "password"}
            left={<TextInput.Icon icon="lock" />}
            right={
              <TextInput.Icon
                icon={showPassword ? "eye-off" : "eye"}
                onPress={() => setShowPassword(!showPassword)}
                forceTextInputFocus={false}
              />
            }
            style={styles.input}
          />

          {lockoutTimer > 0 && (
            <HelperText type="error" visible={true} style={styles.timerText}>
              {t("login_disabled_timer").replace(
                "{seconds}",
                lockoutTimer.toString(),
              )}
            </HelperText>
          )}

          <View style={{ alignItems: "flex-end" }}>
            <Button
              mode="text"
              compact
              onPress={() => setForgotVisible(true)}
              textColor={theme.colors.secondary}
            >
              {t("forgot_password")}
            </Button>
          </View>

          <Button
            mode="contained"
            onPress={handleLogin}
            loading={loading}
            disabled={lockoutTimer > 0 || oauthLoading}
            style={styles.mainBtn}
            contentStyle={{ height: 50 }}
          >
            {lockoutTimer > 0 ? `${t("wait")} ${lockoutTimer}s` : t("sign_in")}
          </Button>

          <View style={styles.dividerRow}>
            <View style={styles.line} />
            <Text style={styles.dividerText}>{t("or_continue_with")}</Text>
            <View style={styles.line} />
          </View>

          <View style={[styles.oauthRow, { gap: isDesktop ? 40 : 25 }]}>
            <TouchableOpacity
              onPress={() => handleOAuth("google")}
              style={styles.oauthItem}
            >
              <Image
                source={require("../../assets/images/google__logo.svg.webp")}
                style={styles.oauthIcon}
              />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() =>
                showUniversalAlert(
                  "Info",
                  t("login_facebook_not_ready") || "Facebook login coming soon",
                )
              }
              style={styles.oauthItem}
            >
              <Image
                source={require("../../assets/images/facebook_logo.png.webp")}
                style={[styles.oauthIcon, { opacity: 0.5 }]}
              />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => handleOAuth("zoom")}
              style={styles.oauthItem}
            >
              <Image
                source={require("../../assets/images/zoom_logo.png")}
                style={styles.oauthIcon}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.footer}>
            <Text variant="bodyMedium">{t("no_account")}</Text>
            <Button
              mode="text"
              onPress={() => router.push("/screens/CreateAccountScreen")}
            >
              {t("create_one")}
            </Button>
          </View>
        </Surface>
      </ScrollView>

      {/* PORTAL FOR ALL DIALOGS (Platform Independent Popups) */}
      <Portal>
        {/* Universal Alert Replacer */}
        <Dialog
          visible={infoDialog.visible}
          onDismiss={() => setInfoDialog({ ...infoDialog, visible: false })}
          style={styles.responsiveDialog}
        >
          <Dialog.Title>{infoDialog.title}</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">{infoDialog.message}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              onPress={() => setInfoDialog({ ...infoDialog, visible: false })}
            >
              OK
            </Button>
          </Dialog.Actions>
        </Dialog>

        {/* Forgot Password Dialog */}
        <Dialog
          visible={isForgotVisible}
          onDismiss={() => setForgotVisible(false)}
          style={styles.responsiveDialog}
        >
          <Dialog.Title>{t("reset_password")}</Dialog.Title>
          <Dialog.Content>
            <TextInput
              label={t("email_address")}
              mode="outlined"
              value={resetEmail}
              onChangeText={setResetEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setForgotVisible(false)}>
              {t("cancel")}
            </Button>
            <Button
              onPress={handleForgotPassword}
              loading={resetLoading}
              disabled={resetLoading}
            >
              {t("send")}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: Platform.OS === "web" ? "#f0f2f5" : "white",
  },
  desktopCenter: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 50,
  },
  scrollArea: {
    flexGrow: 1,
  },
  loginCard: {
    backgroundColor: "white",
    padding: 32,
    borderRadius: Platform.OS === "web" ? 24 : 0,
    gap: 12,
    alignSelf: "center",
  },
  mobileHeader: {
    height: "25%",
    justifyContent: "center",
    alignItems: "center",
    borderBottomLeftRadius: 45,
    borderBottomRightRadius: 45,
  },
  headerTitle: { color: "white", fontWeight: "bold", marginTop: 5 },
  desktopLogoArea: {
    alignItems: "center",
    marginBottom: 25,
    gap: 5,
  },
  desktopWelcomeText: { fontWeight: "900", color: "#1a73e8" },
  input: { backgroundColor: "white" },
  mainBtn: { marginTop: 10, borderRadius: 12 },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 25,
  },
  line: { flex: 1, height: 1, backgroundColor: "#eee" },
  dividerText: { marginHorizontal: 15, color: "#999", fontSize: 12 },
  oauthRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 5,
  },
  oauthItem: { padding: 5 },
  oauthIcon: { width: 42, height: 42, resizeMode: "contain" },
  footer: { alignItems: "center", marginTop: 30 },
  timerText: { fontSize: 13, fontWeight: "bold", textAlign: "center" },
  responsiveDialog: {
    maxWidth: 500,
    width: "90%",
    alignSelf: "center",
    borderRadius: 20,
    backgroundColor: "white",
  },
});
