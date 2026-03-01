import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform, // <--- Import Platform
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import {
  Appbar,
  Avatar,
  Button,
  Card,
  Chip,
  Divider,
  Text,
  TextInput,
  useTheme,
} from "react-native-paper";
import SecureImage from "../../src/components/SecureImage";
import { useAuth } from "../../src/context/AuthContext";
import { db } from "../../src/data_base/supabaseClient";
import { useTranslation } from "../../src/hooks/useTranslation";

export default function AccountScreen() {
  const theme = useTheme();
  const router = useRouter();

  // Get refreshUserProfile from context
  const { user, signOut, setUser, refreshUserProfile } = useAuth();

  const [fullName, setFullName] = useState(user?.full_name || "");
  const [username, setUsername] = useState(user?.username || "");

  const [textLoading, setTextLoading] = useState(false); // For text save
  const [avatarLoading, setAvatarLoading] = useState(false); // For image upload

  const { t } = useTranslation();

  // 2. RENDER GUARD: If user is null (even for a millisecond), show nothing.
  // This prevents the "Invalid State" where you see old names.
  if (!user) return null;

  // --- INSTANT IMAGE UPLOAD LOGIC ---
  const pickAndUploadImage = async () => {
    // 1. Pick Image
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1], // Square for avatars
      quality: 0.5,
    });

    if (result.canceled || !user) return;

    if (result.canceled || !user) return;

    setAvatarLoading(true);
    const localUri = result.assets[0].uri;

    try {
      // NOTE: Ensure your db.uploadUserAvatar function handles
      // Platform.OS === 'web' by converting URI to Blob!
      const uploadedUrl = await db.uploadUserAvatar(
        localUri,
        user.user_id,
        user.avatar_url,
      );

      if (uploadedUrl) {
        const success = await db.updateUserProfile(user.user_id, {
          avatar_url: uploadedUrl,
        });

        if (success) {
          await refreshUserProfile();
          // On Web, Alerts are boring, but they work.
          if (Platform.OS !== "web")
            Alert.alert(t("success"), "Profile picture updated!");
        } else {
          Alert.alert(t("error"), "Could not save profile picture URL.");
        }
      } else {
        Alert.alert(t("error"), "Failed to upload image.");
      }
    } catch (e) {
      console.error(e);
      Alert.alert(t("error"), "An unexpected error occurred.");
    } finally {
      setAvatarLoading(false);
    }
  };

  const handleSaveTextDetails = async () => {
    if (!user) return;
    setTextLoading(true);
    const updates = { full_name: fullName, username: username };
    const success = await db.updateUserProfile(user.user_id, updates);
    setTextLoading(false);

    if (success) {
      await refreshUserProfile();
      setUser({ ...user, ...updates });
      if (Platform.OS !== "web")
        Alert.alert(t("success"), t("profile_updated"));
    } else {
      Alert.alert(t("error"), t("update_failed"));
    }
  };

  const handleLogout = async () => {
    await signOut();
  };

  const handleDeleteAccount = () => {
    // Web browsers use confirm(), Mobile uses Alert
    if (Platform.OS === "web") {
      if (confirm(t("delete_confirm_message"))) {
        performDelete();
      }
    } else {
      Alert.alert(t("delete_confirm_title"), t("delete_confirm_message"), [
        { text: t("cancel"), style: "cancel" },
        { text: t("delete"), style: "destructive", onPress: performDelete },
      ]);
    }
  };

  const performDelete = async () => {
    if (!user) return;
    setTextLoading(true);
    const success = await db.deleteUserAccount(user.user_id);
    setTextLoading(false);
    if (success) await signOut();
    else Alert.alert(t("error"), "Could not delete account.");
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#f5f5f5" }}>
      <Appbar.Header style={{ backgroundColor: "white" }}>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title={t("my_account")} />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        {/* PC LAYOUT FIX: Wrap everything in a centered container */}
        <View style={styles.webContainer}>
          <View style={{ alignItems: "center", marginBottom: 20 }}>
            {user && (
              <TouchableOpacity
                onPress={pickAndUploadImage}
                disabled={avatarLoading}
              >
                <View>
                  {avatarLoading ? (
                    <View
                      style={[
                        styles.avatarPlaceholder,
                        { backgroundColor: "#eee" },
                      ]}
                    >
                      <ActivityIndicator />
                    </View>
                  ) : user.avatar_url ? (
                    <SecureImage
                      path={user.avatar_url}
                      style={styles.avatarImage}
                    />
                  ) : (
                    <Avatar.Text
                      size={100}
                      label={user.full_name?.substring(0, 2)}
                    />
                  )}
                  {!avatarLoading && (
                    <View style={styles.editBadge}>
                      <Avatar.Icon size={32} icon="camera" />
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            )}
            <Text
              variant="headlineSmall"
              style={{ marginTop: 10, fontWeight: "bold" }}
            >
              {user?.full_name}
            </Text>
            <Text variant="bodyMedium" style={{ color: "gray" }}>
              {user?.email}
            </Text>
          </View>

          <Card style={styles.card}>
            <Card.Content style={{ gap: 15 }}>
              <Text variant="titleMedium" style={{ fontWeight: "bold" }}>
                {t("personal_info")}
              </Text>
              <TextInput
                label={t("username")}
                value={username}
                onChangeText={setUsername}
                mode="outlined"
                left={<TextInput.Icon icon="at" />}
                style={{ backgroundColor: "white" }}
              />
              <TextInput
                label={t("full_name")}
                value={fullName}
                onChangeText={setFullName}
                mode="outlined"
                left={<TextInput.Icon icon="account" />}
                style={{ backgroundColor: "white" }}
              />
              <Button
                mode="contained"
                onPress={handleSaveTextDetails}
                loading={textLoading}
                disabled={textLoading}
                style={{ marginTop: 5 }}
              >
                {t("save_changes")}
              </Button>
            </Card.Content>
          </Card>

          <Card style={[styles.card, { marginTop: 15 }]}>
            <Card.Content style={{ gap: 10 }}>
              <Text variant="titleMedium" style={{ fontWeight: "bold" }}>
                {t("permissions")}
              </Text>
              <View style={styles.row}>
                <Text style={{ width: 80, fontWeight: "bold" }}>
                  {t("role")}:
                </Text>
                <Chip icon="shield-account">{user?.role?.toUpperCase()}</Chip>
              </View>
              <View style={styles.row}>
                <Text style={{ width: 80, fontWeight: "bold" }}>
                  {t("access")}:
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    gap: 5,
                    flex: 1,
                  }}
                >
                  {user?.domains?.map((d: string) => (
                    <Chip key={d} compact>
                      {d}
                    </Chip>
                  ))}
                </View>
              </View>
            </Card.Content>
          </Card>

          <View style={{ marginTop: 30, gap: 15 }}>
            <Button
              mode="outlined"
              icon="logout"
              onPress={handleLogout}
              style={{ borderColor: theme.colors.outline }}
            >
              {t("logout")}
            </Button>
            <Divider />
            <Button
              mode="text"
              textColor={theme.colors.error}
              onPress={handleDeleteAccount}
            >
              {t("delete_account")}
            </Button>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 50 },

  webContainer: {
    width: "100%",
    maxWidth: 600, // <--- Stops the input fields from being huge on PC
    alignSelf: "center", // <--- Centers the content
  },
  card: { backgroundColor: "white" },
  row: { flexDirection: "row", alignItems: "center" },
  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 2,
    borderColor: "white",
  },
  editBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ddd",
    elevation: 2,
  },
});
