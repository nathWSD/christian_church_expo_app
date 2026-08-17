import SecureImage from "@/src/components/SecureImage";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as Notifications from "expo-notifications";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  AppState,
  Image,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import {
  ActivityIndicator,
  Avatar,
  Badge,
  Button,
  Dialog,
  IconButton,
  List,
  Portal,
  RadioButton,
  Surface,
  Text,
  TextInput,
  Tooltip,
  useTheme,
} from "react-native-paper";

import Constants from "expo-constants";
import * as Linking from "expo-linking";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { CustomAlert as Alert } from "../src/components/ui/CustomAlert";
import { useAuth } from "../src/context/AuthContext";
import { db, supabase } from "../src/data_base/supabaseClient";
import { useTranslation } from "../src/hooks/useTranslation";

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

type Project = {
  id: string;
  title: string;
  subtitle: string;
  icon: IconName;
  color: string;
  type: "chat" | "course" | "static";
  domain_slug: string;
  is_protected: boolean;
  logo_url?: string;
};

// 1. Define the props the card needs
interface ProjectCardProps {
  project: Project;
  user: any;
  unreadCount: number;
  onPress: (project: Project) => void;
  onLongPress: (project: Project) => void;
}

// 2. Wrap the card in React.memo
const ProjectCard = React.memo(
  ({ project, user, unreadCount, onPress, onLongPress }: ProjectCardProps) => {
    const [isHovered, setIsHovered] = useState(false);
    const isWeb = Platform.OS === "web";

    // Access check logic stays here, but it's now stable
    const hasAccess =
      user?.role === "admin" ||
      !user?.domains ||
      user?.domains.includes(project.domain_slug) ||
      project.is_protected;

    if (!hasAccess) return null;

    // Determine path: logo or user avatar for "account"
    let imagePath = project.logo_url;
    if (project.domain_slug === "account" && user?.avatar_url) {
      imagePath = user.avatar_url;
    }

    return (
      <TouchableOpacity
        style={[
          styles.card,
          { backgroundColor: project.color },
          isWeb &&
            isHovered && {
              filter: "brightness(0.85)",
              transform: [{ scale: 1.02 }],
            },
        ]}
        onPress={() => onPress(project)}
        onLongPress={() => onLongPress(project)}
        activeOpacity={0.8}
        {...(isWeb
          ? {
              onMouseEnter: () => setIsHovered(true),
              onMouseLeave: () => setIsHovered(false),
            }
          : {})}
      >
        <View style={styles.cardContent}>
          {unreadCount > 0 && (
            <Badge
              visible={unreadCount > 0}
              size={24}
              style={{ position: "absolute", top: 5, right: 5, zIndex: 10 }}
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </Badge>
          )}

          {imagePath ? (
            /* Use a stable cacheKey so the image logic never resets */
            <SecureImage
              path={imagePath}
              style={styles.cardLogo}
              cacheKey={imagePath} // This keeps the logo static during re-renders
            />
          ) : (
            <MaterialCommunityIcons
              name={project.icon}
              size={48}
              color="white"
            />
          )}
          <Text
            variant="titleMedium"
            style={styles.cardTitle}
            numberOfLines={1}
          >
            {project.title}
          </Text>
        </View>
      </TouchableOpacity>
    );
  },
  (prev, next) => {
    // THIS IS THE MOST IMPORTANT PART:
    // We only allow the card to re-render if:
    // 1. The unread count changed
    // 2. The project data changed (title or logo)
    // 3. The user's avatar changed (for the account card)
    return (
      prev.unreadCount === next.unreadCount &&
      prev.project.id === next.project.id &&
      prev.project.logo_url === next.project.logo_url &&
      prev.project.title === next.project.title &&
      prev.user?.avatar_url === next.user?.avatar_url
    );
  },
);

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width > 1024; // PC Breakpoint
  const isTablet = width <= 1024 && width > 768;

  const theme = useTheme();
  const router = useRouter();
  const { user, signOut, refreshUserProfile } = useAuth();
  const { t } = useTranslation();

  const cardWidth = isDesktop ? "23.5%" : isTablet ? "31.5%" : "47.5%";
  const gridGap = isDesktop ? 20 : 12;
  const insets = useSafeAreaInsets();

  // --- DATA STATE ---
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false); // <--- For Pull-to-Refresh

  // --- CREATE STATE ---
  const [createDialogVisible, setCreateDialogVisible] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newSubtitle, setNewSubtitle] = useState("");
  const [newType, setNewType] = useState<"chat" | "course">("chat");
  const [newIcon, setNewIcon] = useState<string>("star");
  const [newColor, setNewColor] = useState<string>("#1976D2");
  const [newLogoUri, setNewLogoUri] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false); // Shared loading state for create/edit

  // --- EDIT STATE ---
  const [menuVisible, setMenuVisible] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [editDialogVisible, setEditDialogVisible] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editLogoUri, setEditLogoUri] = useState<string | null>(null); // New image selected for edit

  // --- QUICK ACTIONS STATE ---
  const [meetingSelectorVisible, setMeetingSelectorVisible] = useState(false);
  const [uploadSelectorVisible, setUploadSelectorVisible] = useState(false);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const currentAppVersion = Constants.expoConfig?.version || "1.0.0";

  const INTERNAL_VERSION_CODE = 6; // Increment this manually before building

  const [updateInfo, setUpdateInfo] = useState<{
    version: string;
    url: string;
  } | null>(null);

  const checkVersion = async () => {
    if (Platform.OS === "web") return;

    const { data, error } = await supabase
      .from("app_versions")
      .select("latest_version, version_code, download_url")
      .order("version_code", { ascending: false }) // Get the highest number
      .limit(1)
      .single();

    if (data && !error) {
      // Compare the DB version code to your internal hardcoded one
      if (data.version_code > INTERNAL_VERSION_CODE) {
        setUpdateInfo({ version: data.latest_version, url: data.download_url });
      } else {
        setUpdateInfo(null); // Hide if they are equal or newer
      }
    }
  };

  useEffect(() => {
    checkVersion();
  }, []);

  // --- LOAD DATA ---
  const loadProjects = async () => {
    const data = await db.getAllProjects();
    const formatted = data.map((p: any) => ({
      ...p,
      icon: p.icon as IconName,
    }));
    setProjects(formatted);
    setLoading(false);
  };

  // --- FETCH UNREAD COUNTS ---
  const loadUnreadCounts = async () => {
    if (!user) return;

    // 1. Fetch the numbers from the database
    const counts = await db.getUnreadCounts(user.user_id);
    setUnreadCounts(counts);

    // 2. ONLY update the native Badge count (No local notifications!)
    if (Platform.OS !== "web") {
      const totalUnread = Object.values(counts).reduce(
        (a, b) => (a as number) + (b as number),
        0,
      );
      const finalBadgeCount = Math.max(0, totalUnread);

      // This updates the number on your app icon silently
      await Notifications.setBadgeCountAsync(finalBadgeCount);
    }
  };

  // 1. REFRESH EVERY TIME THE SCREEN BECOMES VISIBLE (Navigating back)
  useFocusEffect(
    useCallback(() => {
      if (user) {
        loadProjects();
        loadUnreadCounts();
      }
    }, [user]),
  );

  // 2. REFRESH WHEN APP WAKES UP FROM BACKGROUND
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextAppState) => {
      if (nextAppState === "active" && user) {
        //console.log("App returned to foreground. Refreshing counts...");
        loadProjects();
        loadUnreadCounts();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [user]);

  useEffect(() => {
    loadProjects();
    if (user) loadUnreadCounts(); // Initial load of counts

    // Realtime listeners for projects
    const subProjects = supabase
      .channel("projects_list")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "projects" },
        () => loadProjects(),
      )
      .subscribe();

    // NEW: Realtime listeners to trigger unread count recalculation
    // Listens to any new inserts in messages, courses, or meetings
    const subActivity = supabase
      .channel("activity_monitor")
      // Messages
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        () => loadUnreadCounts(),
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "messages" },
        () => loadUnreadCounts(),
      )

      // Meetings
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "meetings" },
        () => loadUnreadCounts(),
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "meetings" },
        () => loadUnreadCounts(),
      )

      // Courses
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "courses" },
        () => loadUnreadCounts(),
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "courses" },
        () => loadUnreadCounts(),
      )

      // Certificates
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "certificates" },
        () => loadUnreadCounts(),
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "certificates" },
        () => loadUnreadCounts(),
      )

      // Exercises
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "exercises" },
        () => loadUnreadCounts(),
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "exercises" },
        () => loadUnreadCounts(),
      )

      // Submissions
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "submissions" },
        () => loadUnreadCounts(),
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "submissions" },
        () => loadUnreadCounts(),
      )

      .subscribe();

    return () => {
      supabase.removeChannel(subProjects);
      supabase.removeChannel(subActivity);
    };
  }, [user]); // Re-run if user changes

  useEffect(() => {
    loadProjects();
    const sub = supabase
      .channel("projects_list")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "projects" },
        () => loadProjects(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(sub);
    };
  }, []);

  useEffect(() => {
    if (user) {
      loadProjects();
    }
  }, [user]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshUserProfile(); // Check for profile updates
    await loadProjects(); // Check for project updates
    await loadUnreadCounts(); // Refresh counts on pull
    setRefreshing(false);
  }, []);

  // --- IMAGE PICKERS ---
  const pickCreateLogo = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.5,
    });
    if (!result.canceled) setNewLogoUri(result.assets[0].uri);
  };

  const pickEditLogo = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.5,
    });
    if (!result.canceled) setEditLogoUri(result.assets[0].uri);
  };

  // --- ACTIONS ---

  // 1. CREATE PROJECT
  const handleCreateProject = async () => {
    if (!newTitle.trim()) {
      Alert.alert(t("title_required"));
      return;
    }
    setIsProcessing(true);

    const slug =
      newTitle.toLowerCase().replace(/[^a-z0-9]/g, "_") +
      "_" +
      Math.floor(Math.random() * 1000);

    // Upload Logo if present
    let finalLogoUrl = null;
    if (newLogoUri) {
      finalLogoUrl = await db.uploadProjectLogo(newLogoUri, slug);
    }

    const success = await db.createProject(
      newTitle,
      newSubtitle || (newType === "chat" ? "Chat Group" : "Course Material"),
      newType,
      slug,
      newIcon,
      newColor,
      finalLogoUrl,
    );

    setIsProcessing(false);
    if (success) {
      setCreateDialogVisible(false);
      // Reset
      setNewTitle("");
      setNewSubtitle("");
      setNewLogoUri(null);
      loadProjects();
    } else {
      Alert.alert(t("error"), t("project_create_failed"));
    }
  };

  // 2. UPDATE PROJECT (Rename + Logo Change)
  const handleUpdateProject = async () => {
    if (!selectedProject || !editTitle.trim()) return;
    setIsProcessing(true);

    const updates: any = { title: editTitle };

    // If user picked a new logo, upload it AND delete the old one
    if (editLogoUri) {
      const newUrl = await db.uploadProjectLogo(
        editLogoUri,
        selectedProject.domain_slug,
        selectedProject.logo_url,
      );
      if (newUrl) {
        updates.logo_url = newUrl;
      } else {
        Alert.alert(t("error"), t("logo_error_upload"));
        setIsProcessing(false);
        return;
      }
    }

    const success = await db.updateProject(selectedProject.id, updates);
    setIsProcessing(false);

    if (success) {
      setEditDialogVisible(false);
      setMenuVisible(false);
      setEditLogoUri(null);
      loadProjects();
    } else {
      Alert.alert(t("error"), t("project_update_failed"));
    }
  };

  const handleDelete = async () => {
    if (selectedProject && !selectedProject.is_protected) {
      await db.deleteProject(selectedProject.id);
      setMenuVisible(false);
      loadProjects();
    }
  };

  // 3. NAVIGATION & MARK AS READ
  const handleCardPress = async (project: Project) => {
    if (!user) return;

    // 1. FETCH THE OLD TIMESTAMP BEFORE OVERWRITING
    let oldLastSeen = "1970-01-01T00:00:00Z";
    try {
      const { data } = await supabase
        .from("user_last_seen")
        .select("last_seen_at")
        .eq("user_id", user.user_id)
        .eq("domain_slug", project.domain_slug)
        .single();
      if (data && data.last_seen_at) {
        oldLastSeen = data.last_seen_at;
      }
    } catch (e) {
      //console.log("No previous last_seen_at found");
    }

    // 2. MARK AS READ
    if (project.domain_slug !== "private_messages") {
      await db.markDomainAsRead(user.user_id, project.domain_slug);

      setUnreadCounts((prev) => {
        const updated = { ...prev, [project.domain_slug]: 0 };
        if (Platform.OS !== "web") {
          const newTotal = Object.values(updated).reduce(
            (a, b) => (a as number) + (b as number),
            0,
          );
          Notifications.setBadgeCountAsync(newTotal);
        }
        return updated;
      });
    }

    // Handle routing as normal
    if (project.type === "static") {
      const staticRoutes: Record<string, string> = {
        bible: "/screens/BibleScreen",
        account: "/screens/AccountScreen",
        admin_panel: "/screens/UserManagementScreen",
        youtube_feed: "/screens/YouTubeChannelSelectScreen",
        meetings: "/screens/MeetingSchedulerScreen",
        private_messages: "/screens/PrivateMessagesScreen",
      };
      if (staticRoutes[project.domain_slug])
        router.push(staticRoutes[project.domain_slug] as any);
    } else if (project.type === "chat") {
      router.push({
        pathname: "/screens/DynamicChat",
        // Pass lastSeen param
        params: {
          domain: project.domain_slug,
          title: project.title,
          lastSeen: oldLastSeen,
        },
      });
    } else if (project.type === "course") {
      router.push({
        pathname: "/screens/DynamicCourse",
        // Pass lastSeen param
        params: {
          domain: project.domain_slug,
          title: project.title,
          lastSeen: oldLastSeen,
        },
      });
    }
  };

  const onLongPressCard = (project: Project) => {
    if (user?.role !== "admin") return;
    setSelectedProject(project);
    setMenuVisible(true);
  };

  if (!user) return null;

  return (
    <View style={styles.fullBleedContainer}>
      {/* --- RED UPDATE BANNER --- */}
      {updateInfo && Platform.OS !== "web" && (
        <TouchableOpacity
          style={styles.updateBanner}
          onPress={() => Linking.openURL(updateInfo.url)}
        >
          <MaterialCommunityIcons name="update" size={20} color="white" />
          <Text style={styles.updateText}>
            {t("new_version_available")} ({updateInfo.version}).{" "}
            {t("tap_here_update")}
          </Text>
        </TouchableOpacity>
      )}
      <SafeAreaView //edges={["top", "left", "right"]}
        style={{ flex: 1 }}
      >
        <StatusBar
          barStyle="light-content"
          backgroundColor={theme.colors.primary}
        />

        {/* 1. CURVED HEADER */}
        <View
          style={[
            styles.headerContainer,
            { backgroundColor: theme.colors.primary },
          ]}
        >
          <View style={styles.headerTopRow}>
            <View>
              <Text variant="headlineMedium" style={styles.welcomeText}>
                {t("index_hi")}
              </Text>
              <Text variant="titleLarge" style={styles.userNameText}>
                {user.full_name}
              </Text>
              {/* 3. CURRENT VERSION TAG (Always Visible on Mobile) */}

              <View style={styles.versionBadge}>
                <Text style={styles.versionBadgeText}>
                  version {currentAppVersion}
                </Text>
              </View>
            </View>
            <Tooltip title={t("my_account")}>
              <TouchableOpacity
                onPress={() => router.push("/screens/AccountScreen")}
              >
                {user.avatar_url ? (
                  <SecureImage
                    path={user.avatar_url}
                    style={[
                      styles.headerAvatar,
                      { width: 60, height: 60, borderRadius: 30 },
                    ]}
                  />
                ) : (
                  <Avatar.Text
                    size={60}
                    label={user.full_name?.substring(0, 2).toUpperCase()}
                    style={styles.headerAvatar}
                  />
                )}
              </TouchableOpacity>
            </Tooltip>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: 120 + insets.bottom },
          ]}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          <Text variant="titleMedium" style={styles.sectionTitle}>
            {t("index_select_project")}
          </Text>

          <View style={[styles.grid, { gap: gridGap }]}>
            {loading ? (
              <ActivityIndicator style={{ flex: 1, marginTop: 40 }} />
            ) : (
              projects.map((p) => (
                <View key={p.id} style={{ width: cardWidth }}>
                  <ProjectCard
                    project={p}
                    user={user}
                    unreadCount={unreadCounts[p.domain_slug] || 0}
                    onPress={handleCardPress} // Pass function reference
                    onLongPress={onLongPressCard} // Pass function reference
                  />
                </View>
              ))
            )}

            {/* ADD BUTTON */}
            {!loading && user.role === "admin" && (
              <View style={{ width: cardWidth }}>
                <TouchableOpacity
                  style={[styles.card, styles.addCard]}
                  onPress={() => setCreateDialogVisible(true)}
                >
                  <MaterialCommunityIcons name="plus" size={40} color="#aaa" />
                  <Text style={{ color: "#aaa", fontWeight: "bold" }}>
                    {t("panel_add_card")}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* QUICK ACTIONS */}
          {!loading && user.role === "admin" && (
            <View
              style={[
                styles.adminWrapper,
                isDesktop && {
                  maxWidth: 800,
                  alignSelf: "center",
                  width: "100%",
                },
              ]}
            >
              <Text
                variant="titleMedium"
                style={{ fontWeight: "bold", marginBottom: 10, marginLeft: 4 }}
              >
                {t("index_quick_actions")}
              </Text>
              <Surface style={styles.adminPanel} elevation={1}>
                <List.Item
                  title={t("meeting_dialog_create_title")}
                  left={(props) => (
                    <List.Icon
                      {...props}
                      icon="calendar-plus"
                      color={theme.colors.primary}
                    />
                  )}
                  onPress={() => setMeetingSelectorVisible(true)}
                />
                <View style={{ height: 1, backgroundColor: "#e0e0e0" }} />
                <List.Item
                  title={t("upload_course")}
                  left={(props) => (
                    <List.Icon
                      {...props}
                      icon="upload"
                      color={theme.colors.primary}
                    />
                  )}
                  onPress={() => setUploadSelectorVisible(true)}
                />
              </Surface>
            </View>
          )}
        </ScrollView>

        {/* 2. BOTTOM NAVIGATION BAR */}
        <Surface
          style={[
            styles.bottomNav,
            { width: isDesktop ? 500 : "90%", bottom: 25 + insets.bottom },
          ]}
          elevation={4}
        >
          <Tooltip title={t("my_account")}>
            <IconButton
              icon="account-outline"
              size={28}
              onPress={() => router.push("/screens/AccountScreen")}
            />
          </Tooltip>
          <Tooltip title={t("go_home")}>
            <IconButton
              icon="home"
              size={32}
              iconColor={theme.colors.primary}
              onPress={() => {}}
            />
          </Tooltip>
          <Tooltip title={t("logout")}>
            <IconButton
              icon="logout"
              size={28}
              iconColor={theme.colors.error}
              onPress={signOut}
            />
          </Tooltip>
        </Surface>

        {/* --- MENU DIALOG (Long Press) --- */}
        <Portal>
          <Dialog
            visible={menuVisible}
            onDismiss={() => setMenuVisible(false)}
            style={styles.responsiveDialog}
          >
            <Dialog.Title>
              {t("panel_manage_card")}: {selectedProject?.title}
            </Dialog.Title>
            <Dialog.Content>
              <List.Item
                title={t("panel_edit_details")} // Combined Rename + Logo
                left={(p) => <List.Icon {...p} icon="pencil" />}
                onPress={() => {
                  setEditTitle(selectedProject?.title || "");
                  setEditLogoUri(null); // Reset pending image
                  setEditDialogVisible(true);
                }}
              />
              {!selectedProject?.is_protected && (
                <List.Item
                  title={t("delete")}
                  titleStyle={{ color: "red" }}
                  left={(p) => <List.Icon {...p} icon="delete" color="red" />}
                  onPress={handleDelete}
                />
              )}
            </Dialog.Content>
          </Dialog>
        </Portal>

        {/* --- EDIT DIALOG (Title + Logo) --- */}
        <Portal>
          <Dialog
            visible={editDialogVisible}
            onDismiss={() => setEditDialogVisible(false)}
            style={styles.responsiveDialog}
          >
            <Dialog.Title>{t("panel_edit_card")}</Dialog.Title>
            <Dialog.ScrollArea>
              <ScrollView contentContainerStyle={{ paddingVertical: 10 }}>
                <TextInput
                  label="Title"
                  value={editTitle}
                  onChangeText={setEditTitle}
                  mode="outlined"
                />

                <Text style={{ fontWeight: "bold", marginTop: 15 }}>Logo</Text>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 15,
                    marginTop: 5,
                  }}
                >
                  {/* Show Current or New */}
                  <Image
                    source={{
                      uri:
                        editLogoUri ||
                        selectedProject?.logo_url ||
                        "https://via.placeholder.com/50",
                    }}
                    style={{
                      width: 60,
                      height: 60,
                      borderRadius: 8,
                      backgroundColor: "#eee",
                    }}
                  />
                  <Button mode="outlined" onPress={pickEditLogo}>
                    {t("panel_change_image")}
                  </Button>
                </View>
              </ScrollView>
            </Dialog.ScrollArea>
            <Dialog.Actions>
              <Button
                onPress={() => setEditDialogVisible(false)}
                disabled={isProcessing}
              >
                {t("cancel")}
              </Button>
              <Button
                onPress={handleUpdateProject}
                loading={isProcessing}
                disabled={isProcessing}
              >
                {t("save")}
              </Button>
            </Dialog.Actions>
          </Dialog>
        </Portal>

        {/* --- CREATE DIALOG --- */}
        <Portal>
          <Dialog
            visible={createDialogVisible}
            onDismiss={() => setCreateDialogVisible(false)}
            style={styles.responsiveDialog}
          >
            <Dialog.Title>{t("create_card_title")}</Dialog.Title>
            <Dialog.ScrollArea>
              <ScrollView contentContainerStyle={{ paddingVertical: 10 }}>
                <TextInput
                  label={t("create_card_field_title")}
                  value={newTitle}
                  onChangeText={setNewTitle}
                  mode="outlined"
                  style={{ marginBottom: 10 }}
                />
                <TextInput
                  label={t("create_card_field_subtitle")}
                  value={newSubtitle}
                  onChangeText={setNewSubtitle}
                  mode="outlined"
                  style={{ marginBottom: 10 }}
                />

                <Text style={{ fontWeight: "bold", marginTop: 10 }}>
                  {t("panel_logo_option")}
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                    marginTop: 5,
                  }}
                >
                  {newLogoUri && (
                    <Image
                      source={{ uri: newLogoUri }}
                      style={{ width: 50, height: 50, borderRadius: 5 }}
                    />
                  )}
                  <Button mode="outlined" onPress={pickCreateLogo} icon="image">
                    {t("panel_image_pick")}
                  </Button>
                </View>

                <Text style={{ fontWeight: "bold", marginTop: 10 }}>
                  {t("create_card_appearance")}
                </Text>
                <RadioButton.Group
                  onValueChange={(val) => setNewType(val as any)}
                  value={newType}
                >
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <RadioButton value="chat" />
                    <Text>{t("create_card_type_chat")}</Text>
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <RadioButton value="course" />
                    <Text>{t("create_card_type_course")}</Text>
                  </View>
                </RadioButton.Group>

                <Text style={{ fontWeight: "bold", marginTop: 10 }}>
                  {t("color_theme")}
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    gap: 10,
                    flexWrap: "wrap",
                    marginTop: 5,
                  }}
                >
                  {["#1976D2", "#388E3C", "#D84315", "#673AB7", "#E91E63"].map(
                    (c) => (
                      <TouchableOpacity
                        key={c}
                        style={{
                          width: 30,
                          height: 30,
                          borderRadius: 15,
                          backgroundColor: c,
                          borderWidth: newColor === c ? 2 : 0,
                          borderColor: "black",
                        }}
                        onPress={() => setNewColor(c)}
                      />
                    ),
                  )}
                </View>
                <TextInput
                  label="Fallback Icon (MCI)"
                  value={newIcon}
                  onChangeText={setNewIcon}
                  mode="outlined"
                  style={{ marginTop: 10 }}
                  placeholder="e.g. star"
                />
              </ScrollView>
            </Dialog.ScrollArea>
            <Dialog.Actions>
              <Button
                onPress={() => setCreateDialogVisible(false)}
                disabled={isProcessing}
              >
                {t("create_card_cancel")}
              </Button>
              <Button
                onPress={handleCreateProject}
                loading={isProcessing}
                disabled={isProcessing}
              >
                {t("create_card_create")}
              </Button>
            </Dialog.Actions>
          </Dialog>
        </Portal>

        {/* --- OTHER DIALOGS (Selectors) --- */}
        <Portal>
          <Dialog
            visible={meetingSelectorVisible}
            onDismiss={() => setMeetingSelectorVisible(false)}
            style={styles.responsiveDialog}
          >
            <Dialog.ScrollArea>
              <ScrollView>
                {projects
                  .filter((p) => !p.is_protected)
                  .map((p) => (
                    <List.Item
                      key={p.id}
                      title={p.title}
                      onPress={() => {
                        setMeetingSelectorVisible(false);
                        router.push({
                          pathname: "/screens/MeetingSchedulerScreen",
                          params: { domain: p.domain_slug },
                        });
                      }}
                    />
                  ))}
              </ScrollView>
            </Dialog.ScrollArea>
          </Dialog>
        </Portal>
        <Portal>
          <Dialog
            visible={uploadSelectorVisible}
            onDismiss={() => setUploadSelectorVisible(false)}
            style={styles.responsiveDialog} // Added this prop
          >
            <Dialog.ScrollArea>
              <ScrollView>
                {projects
                  .filter((p) => p.type === "course")
                  .map((p) => (
                    <List.Item
                      key={p.id}
                      title={p.title}
                      onPress={() => {
                        setUploadSelectorVisible(false);
                        router.push({
                          pathname: "/screens/DynamicCourse",
                          params: { domain: p.domain_slug, title: p.title },
                        });
                      }}
                    />
                  ))}
              </ScrollView>
            </Dialog.ScrollArea>
          </Dialog>
        </Portal>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  updateBanner: {
    backgroundColor: "#D32F2F", // Deep Red
    paddingVertical: 12,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    zIndex: 1000,
  },
  updateText: {
    color: "white",
    fontWeight: "bold",
    fontSize: 14,
    textAlign: "center",
  },
  versionBadge: {
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    alignSelf: "flex-start",
    marginTop: 5,
  },
  versionBadgeText: {
    color: "white",
    fontSize: 10,
    fontWeight: "bold",
    opacity: 0.9,
  },
  welcomeText: { color: "rgba(255,255,255,0.8)", fontWeight: "300" },
  userNameText: { color: "white", fontWeight: "bold", marginTop: -5 },
  headerAvatar: { borderWidth: 2, borderColor: "white" },

  sectionTitle: {
    marginBottom: 15,
    color: "#666",
    fontWeight: "600",
    marginLeft: 5,
  },

  cardContent: { alignItems: "center", padding: 10 },
  cardLogo: { width: 50, height: 50, borderRadius: 12, marginBottom: 10 },
  cardTitle: { color: "white", fontWeight: "bold", textAlign: "center" },

  // Root wrapper for Web to background-fill and center content
  outerContainer: {
    flex: 1,
    backgroundColor: "#f0f2f5", // Light gray background for the "outside" of the app on web
    alignItems: "center",
  },
  mainContainer: {
    flex: 1,
    backgroundColor: "#f8f9fa",
    width: "100%",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },

  headerContainer: {
    paddingHorizontal: 25,
    paddingTop: 20,
    paddingBottom: 40,
    borderBottomLeftRadius: 35,
    borderBottomRightRadius: 35,
  },
  headerTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 120, // Space for bottom nav
  },

  bottomNav: {
    position: "absolute",
    bottom: 25,
    height: 75,
    backgroundColor: "white",
    borderRadius: 38,
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    alignSelf: "center",
    paddingHorizontal: 20,
  },

  adminSection: {
    marginTop: 24,
    paddingBottom: 20,
  },
  adminTitle: {
    fontWeight: "bold",
    marginBottom: 10,
    marginLeft: 4,
  },
  adminPanel: {
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#fff",
  },
  adminWrapper: { marginTop: 30 },

  fullBleedContainer: {
    flex: 1,
    backgroundColor: "#f4f7f9",
  },
  navBtn: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 70,
  },

  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start", // Keeps everything on the left
    paddingBottom: 20,
    width: "100%",
  },

  card: {
    height: 170, // Slightly taller
    width: "100%",
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    // Smooth transition for hover on Web
    transitionProperty: "all",
    transitionDuration: "200ms",
  } as any, // Cast as any because transition props are web-only

  responsiveDialog: {
    maxWidth: 550, // Lock the width on PC
    width: "95%", // Allow mobile to be full width minus small margin
    alignSelf: "center",
    borderRadius: 28, // Modern rounded corners
    backgroundColor: "#fff",
    overflow: "hidden",
  },

  addCard: {
    backgroundColor: "transparent",
    borderWidth: 2,
    borderColor: "#ccc",
    borderStyle: "dashed",
    elevation: 0,
    // Also add hover effect to add card
    transitionProperty: "all",
    transitionDuration: "200ms",
  } as any,
});
