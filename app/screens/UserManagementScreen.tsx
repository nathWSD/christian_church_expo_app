import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Dimensions,
  FlatList,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import {
  ActivityIndicator,
  Appbar,
  Button,
  Checkbox,
  Dialog,
  Divider,
  IconButton,
  Portal,
  Searchbar,
  Surface,
  Text,
  useTheme,
} from "react-native-paper";

import { useSmartRouter } from "@/hooks/useSmartRouter";
import SecureAvatar from "../../src/components/SecureAvatar";
import SecureImage from "../../src/components/SecureImage";
import { CustomAlert as Alert } from "../../src/components/ui/CustomAlert";
import { db } from "../../src/data_base/supabaseClient";
import { useTranslation } from "../../src/hooks/useTranslation";

type Project = {
  id: string;
  title: string;
  domain_slug: string;
  type: string;
  icon: string;
  color: string;
  logo_url?: string | null;
};

const isDesktop = Dimensions.get("window").width > 800;

const dialogStyle = {
  alignSelf: "center" as "center",
  width: isDesktop ? 500 : Dimensions.get("window").width * 0.9,
  maxHeight: Dimensions.get("window").height * 0.8,
};

const UserRow = ({
  item,
  onPress,
  onDeleteRequest,
  t,
}: {
  item: any;
  onPress: (u: any) => void;
  onDeleteRequest: (u: any) => void;
  t: any;
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const isWeb = Platform.OS === "web";
  const theme = useTheme();

  return (
    <Surface
      style={[
        styles.userRow,
        isWeb && isHovered && { backgroundColor: "#fff5f5" },
      ]}
      elevation={1}
      {...(isWeb
        ? {
            onMouseEnter: () => setIsHovered(true),
            onMouseLeave: () => setIsHovered(false),
          }
        : {})}
    >
      <View style={styles.rowClickableArea}>
        <TouchableOpacity
          onPress={() => onPress(item)}
          style={{ flex: 1, flexDirection: "row", alignItems: "center" }}
        >
          <SecureAvatar
            path={item.avatar_url}
            size={48}
            style={{ marginRight: 15 }}
          />
          <View style={{ flex: 1 }}>
            <Text variant="titleMedium" style={{ fontWeight: "bold" }}>
              {item.full_name}
            </Text>
            <Text variant="bodySmall" style={{ color: "gray" }}>
              @{item.username}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={styles.accessBadge}>
            <Text style={styles.accessBadgeText}>
              {(item.domains || []).length} {t("access")}
            </Text>
          </View>
          <IconButton
            icon="shield-key"
            size={20}
            mode="contained-tonal"
            onPress={() => onPress(item)}
          />
          <IconButton
            icon="trash-can-outline"
            iconColor={theme.colors.error}
            size={20}
            onPress={() => onDeleteRequest(item)}
          />
        </View>
      </View>
    </Surface>
  );
};

export default function UserManagementScreen() {
  const router = useRouter();
  const routerFallback = useSmartRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();

  const isDesktop = width > 800;
  const maxContentWidth = 900;

  const [users, setUsers] = useState<any[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [tempDomains, setTempDomains] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [userToDelete, setUserToDelete] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async (query = "") => {
    setLoading(true);
    const allProjects = await db.getAllProjects();
    setProjects(
      allProjects.filter((p: any) => p.type === "chat" || p.type === "course"),
    );
    const userData = query.trim()
      ? await db.searchUsers(query)
      : await db.getAllUsers();
    setUsers(userData);
    setLoading(false);
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    fetchData(query);
  };

  const openPermissionDialog = (user: any) => {
    setEditingUser(user);
    setTempDomains(user.domains || []);
  };

  const toggleDomain = (domainSlug: string) => {
    setTempDomains((prev) =>
      prev.includes(domainSlug)
        ? prev.filter((d) => d !== domainSlug)
        : [...prev, domainSlug],
    );
  };

  const savePermissions = async () => {
    if (!editingUser) return;
    setSaving(true);
    const success = await db.updateUserDomains(
      editingUser.user_id,
      tempDomains,
    );
    setSaving(false);

    if (success) {
      setUsers((prev) =>
        prev.map((u) =>
          u.user_id === editingUser.user_id
            ? { ...u, domains: tempDomains }
            : u,
        ),
      );
      setEditingUser(null);
      Alert.alert(t("success"), t("search_user_alert_success_msg"));
    } else {
      Alert.alert(t("error"), t("search_user_alert_error_msg"));
    }
  };

  const confirmAdminDelete = async () => {
    if (!userToDelete) return;
    setDeleting(true);

    const success = await db.adminDeleteUser(userToDelete.user_id);

    if (success) {
      // Refresh list and close dialog
      setUsers((prev) =>
        prev.filter((u) => u.user_id !== userToDelete.user_id),
      );
      setUserToDelete(null);
      // Optional: Toast/Snackbar for success
    } else {
      Alert.alert(t("error"), t("delete_user_error"));
    }
    setDeleting(false);
  };

  return (
    <View style={styles.outerContainer}>
      <Appbar.Header elevated style={{ backgroundColor: theme.colors.surface }}>
        <Appbar.BackAction onPress={() => routerFallback.smartBack()} />
        <Appbar.Content title={t("search_user_title") || "User Management"} />
        <Appbar.Action icon="refresh" onPress={() => fetchData(searchQuery)} />
      </Appbar.Header>

      <View
        style={[
          styles.mainWrapper,
          isDesktop && { maxWidth: maxContentWidth, alignSelf: "center" },
        ]}
      >
        <View style={styles.searchContainer}>
          <Searchbar
            placeholder={t("search_user_placeholder")}
            onChangeText={handleSearch}
            value={searchQuery}
            elevation={1}
            style={styles.searchBar}
          />
        </View>

        {loading ? (
          <ActivityIndicator style={{ marginTop: 40 }} size="large" />
        ) : (
          <FlatList
            data={users}
            keyExtractor={(item) => item.user_id}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => (
              <UserRow
                item={item}
                onPress={openPermissionDialog}
                onDeleteRequest={(u) => setUserToDelete(u)} // Trigger delete dialog
                t={t}
              />
            )}
          />
        )}
      </View>

      {/* --- PERMISSION DIALOG --- */}
      <Portal>
        <Dialog
          visible={!!editingUser}
          onDismiss={() => setEditingUser(null)}
          style={styles.responsiveDialog}
        >
          <Dialog.Title>
            {t("manage_access")}
            {editingUser && (
              <Text style={styles.dialogSubtitle}>
                {"\n"} {t("create_card_for")}: {editingUser.full_name}
              </Text>
            )}
          </Dialog.Title>

          <Dialog.ScrollArea>
            <ScrollView contentContainerStyle={{ paddingVertical: 10 }}>
              {projects.map((proj) => (
                <TouchableOpacity
                  key={proj.id}
                  onPress={() => toggleDomain(proj.domain_slug)}
                  activeOpacity={0.7}
                >
                  <View style={styles.permissionRow}>
                    {proj.logo_url ? (
                      <SecureImage
                        path={proj.logo_url}
                        style={styles.projectLogo}
                      />
                    ) : (
                      <MaterialCommunityIcons
                        name={proj.icon as any}
                        size={28}
                        color={proj.color}
                        style={{ marginRight: 15 }}
                      />
                    )}

                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: "bold" }}>{proj.title}</Text>
                      <Text style={styles.projectTypeText}>{proj.type}</Text>
                    </View>

                    <Checkbox
                      status={
                        tempDomains.includes(proj.domain_slug)
                          ? "checked"
                          : "unchecked"
                      }
                      onPress={() => toggleDomain(proj.domain_slug)}
                      color={theme.colors.primary}
                    />
                  </View>
                  <Divider />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Dialog.ScrollArea>

          <Dialog.Actions>
            <Button onPress={() => setEditingUser(null)}>{t("cancel")}</Button>
            <Button onPress={savePermissions} loading={saving} mode="contained">
              {t("save")}
            </Button>
          </Dialog.Actions>
        </Dialog>
        <Dialog
          visible={!!userToDelete}
          onDismiss={() => !deleting && setUserToDelete(null)}
          style={dialogStyle}
        >
          <Dialog.Icon icon="alert-octagon" color={theme.colors.error} />
          <Dialog.Title style={{ textAlign: "center" }}>
            {t("confirm_delete_title") || "Delete Account"}
          </Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium" style={{ textAlign: "center" }}>
              {t("confirm_delete_msg") ||
                "Are you sure you want to permanently delete"}{" "}
              <Text style={{ fontWeight: "bold" }}>
                {userToDelete?.full_name}
              </Text>
              ?{"\n"}
              {t("delete_warning_msg") ||
                "This user will lose all access immediately."}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setUserToDelete(null)} disabled={deleting}>
              {t("cancel")}
            </Button>
            <Button
              onPress={confirmAdminDelete}
              loading={deleting}
              mode="contained"
              buttonColor={theme.colors.error}
              textColor="white"
            >
              {t("delete")}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: { flex: 1, backgroundColor: "#f5f7fa" },
  mainWrapper: { flex: 1, width: "100%" },
  searchContainer: { padding: 16 },
  searchBar: { backgroundColor: "white", borderRadius: 12 },
  listContent: {
    paddingBottom: 40,
    paddingHorizontal: Platform.OS === "web" ? 0 : 16,
  },
  userRow: {
    backgroundColor: "white",
    marginBottom: 10,
    borderRadius: 12,
    overflow: "hidden",
    transitionProperty: "background-color",
    transitionDuration: "200ms",
  } as any,
  rowClickableArea: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
  },
  accessBadge: {
    backgroundColor: "#e0e6ed",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    marginRight: 10,
  },
  accessBadgeText: { fontSize: 11, fontWeight: "800", color: "#444" },
  responsiveDialog: {
    maxWidth: 500,
    width: "95%",
    alignSelf: "center",
    borderRadius: 24,
    maxHeight: "85%",
  },
  dialogSubtitle: { fontSize: 14, color: "gray", fontWeight: "400" },
  permissionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 5,
  },
  projectLogo: {
    width: 36,
    height: 36,
    borderRadius: 8,
    marginRight: 15,
  },
  projectTypeText: {
    fontSize: 10,
    color: "gray",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
});
