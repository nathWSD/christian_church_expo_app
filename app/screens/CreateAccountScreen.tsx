import { useSmartRouter } from "@/hooks/useSmartRouter";
import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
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
import { db } from "../../src/data_base/supabaseClient";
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

export default function CreateAccountScreen() {
  const router = useSmartRouter();
  const { t } = useTranslation();
  const theme = useTheme();
  const { width } = useWindowDimensions();

  const isDesktop = width > 768;
  const cardWidth = isDesktop ? 500 : width;

  // --- FORM DATA ---
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // --- SUCCESS DIALOG STATE ---
  const [successDialog, setSuccessDialog] = useState({
    visible: false,
    title: "",
    message: "",
  });

  // --- ERRORS STATE ---
  const [errors, setErrors] = useState({
    fullName: null as string | null,
    username: null as string | null,
    email: null as string | null,
    password: null as string | null,
    confirmPassword: null as string | null,
    general: null as string | null,
  });

  const handleSignUp = async () => {
    const cleanUsername = username.trim().replace(/\s+/g, " ");
    const cleanFullName = fullName.trim().replace(/\s+/g, " ");
    const cleanEmail = email.trim().toLowerCase();

    // Reset errors at start
    const newErrors = {
      fullName: null as string | null,
      username: null as string | null,
      email: null as string | null,
      password: null as string | null,
      confirmPassword: null as string | null,
      general: null as string | null,
    };

    let hasClientError = false;

    // 1. FULL NAME VALIDATION
    if (!cleanFullName) {
      newErrors.fullName = t("full_name_required") || "Full name is required";
      hasClientError = true;
    }

    // 2. USERNAME VALIDATION
    if (!cleanUsername) {
      newErrors.username = t("username_required");
      hasClientError = true;
    } else if (cleanUsername.length < 8) {
      newErrors.username = t("error_short_username");
      hasClientError = true;
    }

    // 3. EMAIL VALIDATION
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!cleanEmail) {
      newErrors.email = t("email_required") || "Email is required";
      hasClientError = true;
    } else if (!emailRegex.test(cleanEmail)) {
      newErrors.email = t("error_invalid_email");
      hasClientError = true;
    }

    // 4. PASSWORD VALIDATION
    if (!password) {
      newErrors.password = t("password_required");
      hasClientError = true;
    } else if (password.length < 12) {
      newErrors.password = t("error_weak_password");
      hasClientError = true;
    }

    // 5. CONFIRM PASSWORD VALIDATION
    if (!confirmPassword) {
      newErrors.confirmPassword =
        t("confirm_password_required") || "Please confirm your password";
      hasClientError = true;
    } else if (password !== confirmPassword) {
      newErrors.confirmPassword = t("passwords_no_match");
      hasClientError = true;
    }

    // If any errors were found, stop here and update UI
    if (hasClientError) {
      setErrors(newErrors);
      return;
    }

    // If we reach here, all fields are filled and valid
    setLoading(true);
    const result = await db.signUp(
      cleanEmail,
      password,
      cleanUsername,
      cleanFullName,
    );
    setLoading(false);

    if (result.success) {
      setSuccessDialog({
        visible: true,
        title: t("signup_success_title"),
        message:
          result.errorType === "verify_email_warning"
            ? t("account_created_verify")
            : t("signup_success_message"),
      });
    } else {
      // Map server-side errors back to our fields
      const serverErrors = { ...newErrors };
      switch (result.errorType) {
        case "email_taken":
          serverErrors.email = t("email_taken");
          break;
        case "username_taken":
          serverErrors.username = t("username_taken");
          break;
        case "full_name_taken":
          serverErrors.fullName = t("full_name_taken");
          break;
        case "weak_password":
          serverErrors.password = t("error_weak_password");
          break;
        case "invalid_email":
          serverErrors.email = t("error_invalid_email");
          break;
        default:
          serverErrors.general = t("technical_error");
      }
      setErrors(serverErrors);
    }
  };

  return (
    <SafeAreaView
      style={[
        styles.outerContainer,
        { backgroundColor: isDesktop ? "#f0f2f5" : "#fff" },
      ]}
    >
      <StatusBar
        barStyle="dark-content"
        backgroundColor={isDesktop ? "#f0f2f5" : "#fff"}
      />

      {!isDesktop && (
        <Appbar.Header elevated style={{ backgroundColor: "#fff" }}>
          <Appbar.BackAction onPress={() => router.smartBack()} />
          <Appbar.Content title={t("create_account")} />
        </Appbar.Header>
      )}

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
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
            {isDesktop && (
              <Button
                icon="arrow-left"
                mode="text"
                onPress={() => router.smartBack()}
                style={{ alignSelf: "flex-start" }}
              >
                {t("back")}
              </Button>
            )}

            <Text variant="headlineSmall" style={styles.title}>
              {t("join_community")}
            </Text>

            {errors.general && (
              <View style={styles.errorBanner}>
                <Text style={{ color: "white" }}>{errors.general}</Text>
              </View>
            )}

            {/* FULL NAME */}
            <TextInput
              label={t("full_name")}
              mode="outlined"
              value={fullName}
              onChangeText={(text) => {
                setFullName(text);
                if (errors.fullName)
                  setErrors((prev) => ({ ...prev, fullName: null }));
              }}
              left={<TextInput.Icon icon="badge-account" />}
              style={styles.input}
              error={!!errors.fullName}
            />
            <HelperText type="error" visible={!!errors.fullName}>
              {errors.fullName}
            </HelperText>

            {/* USERNAME */}
            <TextInput
              label={t("username")}
              mode="outlined"
              value={username}
              onChangeText={(text) => {
                setUsername(text);
                if (errors.username)
                  setErrors((prev) => ({ ...prev, username: null }));
              }}
              autoCapitalize="none"
              left={<TextInput.Icon icon="at" />}
              style={styles.input}
              error={!!errors.username}
            />
            <HelperText
              type={errors.username ? "error" : "info"}
              visible={true}
            >
              {errors.username ? errors.username : t("username_hint")}
            </HelperText>

            {/* EMAIL */}
            <TextInput
              label={t("email_address")}
              mode="outlined"
              value={email}
              onChangeText={(text) => {
                setEmail(text.replace(/\s/g, ""));
                if (errors.email)
                  setErrors((prev) => ({ ...prev, email: null }));
              }}
              autoCapitalize="none"
              keyboardType="email-address"
              left={<TextInput.Icon icon="email-outline" />}
              style={styles.input}
              error={!!errors.email}
            />
            <HelperText type="error" visible={!!errors.email}>
              {errors.email}
            </HelperText>

            {/* PASSWORD */}
            <TextInput
              label={t("password")}
              mode="outlined"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (errors.password)
                  setErrors((prev) => ({ ...prev, password: null }));
              }}
              secureTextEntry={!showPassword}
              autoComplete={Platform.OS === "web" ? "off" : "new-password"}
              left={<TextInput.Icon icon="lock-outline" />}
              right={
                <TextInput.Icon
                  icon={showPassword ? "eye-off" : "eye"}
                  onPress={() => setShowPassword(!showPassword)}
                  forceTextInputFocus={false}
                />
              }
              style={styles.input}
              error={!!errors.password}
            />
            <HelperText
              type={errors.password ? "error" : "info"}
              visible={true}
            >
              {errors.password ? errors.password : t("password_hint")}
            </HelperText>

            {/* CONFIRM PASSWORD */}
            <TextInput
              label={t("confirm_password")}
              mode="outlined"
              value={confirmPassword}
              onChangeText={(text) => {
                setConfirmPassword(text);
                if (errors.confirmPassword)
                  setErrors((prev) => ({ ...prev, confirmPassword: null }));
              }}
              secureTextEntry={!showConfirm}
              autoComplete={Platform.OS === "web" ? "off" : "new-password"}
              left={<TextInput.Icon icon="lock-check-outline" />}
              right={
                <TextInput.Icon
                  icon={showConfirm ? "eye-off" : "eye"}
                  onPress={() => setShowConfirm(!showConfirm)}
                  forceTextInputFocus={false}
                />
              }
              style={styles.input}
              error={!!errors.confirmPassword}
            />
            <HelperText type="error" visible={!!errors.confirmPassword}>
              {errors.confirmPassword}
            </HelperText>

            <View style={{ marginTop: 20, gap: 10 }}>
              <Button
                mode="contained"
                onPress={handleSignUp}
                loading={loading}
                contentStyle={{ height: 50 }}
                style={styles.mainBtn}
              >
                {t("create_account_btn")}
              </Button>
              <Button mode="text" onPress={() => router.smartBack()}>
                {t("already_have_account")}
              </Button>
            </View>
          </Surface>
        </ScrollView>
      </KeyboardAvoidingView>

      <Portal>
        <Dialog
          visible={successDialog.visible}
          onDismiss={() => {}} // Force user to click OK
          style={styles.responsiveDialog}
        >
          <Dialog.Title>{successDialog.title}</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">{successDialog.message}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              onPress={() => {
                setSuccessDialog({ ...successDialog, visible: false });
                router.smartBack();
              }}
            >
              OK
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  outerContainer: { flex: 1 },
  scrollArea: { flexGrow: 1 },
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
  input: { backgroundColor: "white" },
  errorBanner: {
    backgroundColor: "#B00020",
    padding: 10,
    borderRadius: 4,
    marginBottom: 20,
  },
  title: { color: "#333", fontWeight: "bold", marginBottom: 20, marginTop: 10 },
  mainBtn: { borderRadius: 12 },
  responsiveDialog: {
    maxWidth: 500,
    width: "90%",
    alignSelf: "center",
    borderRadius: 20,
    backgroundColor: "white",
  },
});
