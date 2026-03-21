import { useSmartRouter } from "@/hooks/useSmartRouter";
import RenderCourseLinkText from "@/src/components/RenderCourseLinkText";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { createElement, useEffect, useState } from "react";
import {
  FlatList,
  Modal,
  Platform,
  ScrollView,
  TouchableOpacity,
  TouchableWithoutFeedback,
  useWindowDimensions,
  View,
} from "react-native";
import {
  Appbar,
  Badge,
  Button,
  Chip,
  Dialog,
  Divider,
  FAB,
  IconButton,
  List,
  Portal,
  SegmentedButtons,
  Surface,
  Text,
  TextInput,
  Tooltip,
  useTheme,
} from "react-native-paper";
import { useAuth } from "../../src/context/AuthContext";
import { db, supabase } from "../../src/data_base/supabaseClient";
import { useTranslation } from "../../src/hooks/useTranslation";

// --- HELPER: Generate Call ID ---
const generateCallId = () => {
  return "call_" + Math.random().toString(36).substr(2, 9) + "_" + Date.now();
};

// --- TYPES ---
type MeetingStatus = "todo" | "in_progress" | "done";
type DbStatus = "scheduled" | "active" | "ended";

// --- DATE PICKER (Unchanged) ---
const PlatformDatePicker = ({ label, value, mode = "date", onChange }: any) => {
  const [showNativePicker, setShowNativePicker] = useState(false);
  const theme = useTheme();

  if (Platform.OS === "web") {
    const dateStr =
      mode === "date"
        ? value.toISOString().split("T")[0]
        : value.toTimeString().substring(0, 5);
    return (
      <View style={{ width: "100%", marginTop: 8, marginBottom: 8 }}>
        <View
          style={{
            borderWidth: 1,
            borderColor: theme.colors.outline,
            borderRadius: 4,
            backgroundColor: theme.colors.surface,
            height: 50,
            position: "relative",
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <Text
            style={{
              position: "absolute",
              top: -10,
              left: 10,
              backgroundColor: theme.colors.surface,
              paddingHorizontal: 4,
              fontSize: 12,
              color: theme.colors.primary,
              zIndex: 10,
            }}
          >
            {label}
          </Text>
          {createElement("input", {
            type: mode,
            value: dateStr,
            style: {
              border: "none",
              outline: "none",
              background: "transparent",
              width: "100%",
              height: "100%",
              paddingLeft: 14,
              fontSize: 16,
              color: theme.colors.onSurface,
            },
            onChange: (e: any) => {
              if (!e.target.value) return;
              const newDate = new Date(value);
              if (mode === "date") {
                const [y, m, d] = e.target.value.split("-").map(Number);
                newDate.setFullYear(y, m - 1, d);
              } else {
                const [h, min] = e.target.value.split(":").map(Number);
                newDate.setHours(h, min);
              }
              onChange(newDate);
            },
          })}
        </View>
      </View>
    );
  }
  return (
    <View style={{ width: "100%", marginTop: 8, marginBottom: 8 }}>
      <TouchableOpacity
        onPress={() => setShowNativePicker(true)}
        activeOpacity={0.7}
      >
        <TextInput
          mode="outlined"
          label={label}
          value={
            mode === "date"
              ? value.toLocaleDateString()
              : value.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })
          }
          editable={false}
          right={
            <TextInput.Icon
              icon={mode === "date" ? "calendar" : "clock-outline"}
              onPress={() => setShowNativePicker(true)}
            />
          }
          pointerEvents="none"
        />
      </TouchableOpacity>
      {showNativePicker && (
        <DateTimePicker
          value={value}
          mode={mode}
          display="default"
          minimumDate={new Date()}
          onChange={(event, selectedDate) => {
            setShowNativePicker(false);
            if (selectedDate) onChange(selectedDate);
          }}
        />
      )}
    </View>
  );
};

// --- MAIN SCREEN ---
export default function MeetingSchedulerScreen() {
  const { width, height } = useWindowDimensions();
  const isDesktop = width > 900;
  const { user } = useAuth();
  const router = useRouter();
  const routerFallback = useSmartRouter();
  const theme = useTheme();
  const { t } = useTranslation();
  const params = useLocalSearchParams();
  const [projectMenuVisible, setProjectMenuVisible] = useState(false);
  const [projectSelectorVisible, setProjectSelectorVisible] = useState(false);
  const initialDomain = typeof params.domain === "string" ? params.domain : "";

  // --- STATE ---
  const [projects, setProjects] = useState<
    { id: string; title: string; domain_slug: string }[]
  >([]);
  const [selectedDomain, setSelectedDomain] = useState(initialDomain);
  const [meetingCounts, setMeetingCounts] = useState<{ [key: string]: number }>(
    {},
  );
  const [meetings, setMeetings] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Time state
  const [now, setNow] = useState(new Date());

  // Detail & Form State
  const [detailMeeting, setDetailMeeting] = useState<any | null>(null);
  const [createVisible, setCreateVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState("video");
  const [date, setDate] = useState(new Date());
  const [duration, setDuration] = useState("60");
  const [targetDomain, setTargetDomain] = useState("");

  // --- DELETE MEETING CONFIRMATION STATE (Fix for Web) ---
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [meetingToDelete, setMeetingToDelete] = useState<string | null>(null);

  // --- END MEETING CONFIRMATION STATE ---
  const [endMeetingVisible, setEndMeetingVisible] = useState(false);
  const [meetingToEnd, setMeetingToEnd] = useState<{
    id: string;
    title: string;
  } | null>(null);

  // --- AUTO OPEN STATE (For Push Notifications) ---
  const [autoOpened, setAutoOpened] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // --- OPEN FORM TO EDIT EXISTING MEETING ---
  const openEdit = (m: any) => {
    setEditingId(m.id);
    setTitle(m.title);
    setDescription(m.description || "");
    setType(m.type);
    setDuration(m.duration?.toString() || "60");
    setDate(new Date(m.start_time));
    setTargetDomain(m.domain);

    setCreateVisible(true);
    setDetailMeeting(null);
  };

  // --- TIMER ---
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(interval);
  }, []);

  // --- FETCH PROJECTS & COUNTS ---
  useEffect(() => {
    const fetchProjectsAndCounts = async () => {
      const projData = await db.getAllProjects();
      const filtered = projData
        .filter((p: any) => p.type === "chat" || p.type === "course")
        .map((p: any) => ({
          id: p.id,
          title: p.title,
          domain_slug: p.domain_slug,
        }));
      setProjects(filtered);

      if (!selectedDomain && filtered.length > 0) {
        setSelectedDomain(filtered[0].domain_slug);
        setTargetDomain(filtered[0].domain_slug);
      }

      loadCounts();
    };
    fetchProjectsAndCounts();
  }, []);

  const loadCounts = async () => {
    const counts = await db.getMeetingCounts();
    setMeetingCounts(counts);
  };

  // --- FETCH MEETINGS ---
  useEffect(() => {
    if (!selectedDomain || !user) return;
    loadMeetings();

    const channel = supabase
      .channel("public:meetings")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "meetings",
          filter: `domain=eq.${selectedDomain}`,
        },
        () => {
          loadMeetings();
          loadCounts();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedDomain, user]);

  const loadMeetings = async () => {
    if (!selectedDomain) return;
    setLoading(true);
    try {
      const data = await db.getMeetings(selectedDomain);
      setMeetings(data || []);
    } catch (err) {
      console.error("Error loading meetings:", err);
    }
    setLoading(false);
  };

  // --- AUTO-OPEN MEETING FROM NOTIFICATION ---
  useEffect(() => {
    // If the URL/Push notification passed a targetId or callId, auto-open the meeting details
    const targetId = params.targetId || params.target_id || params.callId;

    if (targetId && meetings.length > 0 && !autoOpened) {
      const target = meetings.find(
        (m) => m.id === targetId || m.call_id === targetId,
      );
      if (target) {
        setDetailMeeting(target);
        setAutoOpened(true); // Prevent re-triggering on every render
      }
    }
  }, [meetings, params, autoOpened]);

  const categorizeMeetings = () => {
    const todo: any[] = [];
    const inProgress: any[] = [];
    const done: any[] = [];

    meetings.forEach((m) => {
      const status: DbStatus = m.status || "scheduled";

      if (status === "ended") {
        done.push(m);
        return;
      }

      const start = new Date(m.start_time);
      const tenMinutesBefore = new Date(start.getTime() - 10 * 60000);
      const isTimeArrived = now >= tenMinutesBefore;

      if (status === "active" || isTimeArrived) {
        inProgress.push(m);
      } else {
        todo.push(m);
      }
    });

    todo.sort(
      (a, b) =>
        new Date(a.start_time).getTime() - new Date(b.start_time).getTime(),
    );
    inProgress.sort(
      (a, b) =>
        new Date(a.start_time).getTime() - new Date(b.start_time).getTime(),
    );
    done.sort(
      (a, b) =>
        new Date(b.start_time).getTime() - new Date(a.start_time).getTime(),
    );

    return { todo, inProgress, done };
  };

  const handleEndMeeting = (id: string, meetingTitle: string) => {
    setMeetingToEnd({ id, title: meetingTitle });
    setEndMeetingVisible(true);
  };

  const confirmEndMeeting = () => {
    if (meetingToEnd) {
      updateStatus(meetingToEnd.id, "ended", meetingToEnd.title);
    }
    setEndMeetingVisible(false);
    setMeetingToEnd(null);
  };

  // --- DELETE ACTIONS (Fix for Web) ---
  const triggerDelete = (id: string) => {
    setMeetingToDelete(id);
    setDeleteConfirmVisible(true);
  };

  const confirmDelete = async () => {
    if (meetingToDelete) {
      await db.deleteMeeting(meetingToDelete);
      setDetailMeeting(null);
      loadMeetings();
      loadCounts();
    }
    setDeleteConfirmVisible(false);
    setMeetingToDelete(null);
  };

  const { todo, inProgress, done } = categorizeMeetings();

  // --- ACTIONS ---
  const handleSave = async () => {
    if (!title.trim()) return;
    if (!user) return;

    setIsSaving(true); // <--- Start loading

    const durationInt = parseInt(duration) || 60;
    const domainToUse = targetDomain || selectedDomain;
    const callId = editingId ? editingId : generateCallId();

    try {
      const readableDate =
        date.toLocaleDateString() +
        " " +
        date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

      const domainTitle =
        projects.find((p) => p.domain_slug === domainToUse)?.title ||
        domainToUse;
      const notificationBody = `${title}\n${t("projects") || "Project"}: ${domainTitle}\n${t("date") || "Date"}: ${readableDate}`;

      if (editingId) {
        await db.updateMeeting(editingId, {
          title,
          description,
          type,
          domain: domainToUse,
          start_time: date.toISOString(),
          duration: durationInt,
        });

        await db.sendBroadcast(
          domainToUse,
          user.user_id,
          "meeting",
          `Update: ${notificationBody}`,
          editingId,
          "update",
        );
      } else {
        await db.createMeeting(
          title,
          domainToUse,
          date,
          type,
          user.user_id,
          description,
          durationInt,
          callId,
        );
        await db.sendBroadcast(
          domainToUse,
          user.user_id,
          "meeting",
          notificationBody,
          callId,
          "new",
        );
      }

      setCreateVisible(false);
      loadMeetings();
      loadCounts();
    } catch (e: any) {
      console.error(e.message);
    } finally {
      setIsSaving(false); // <--- Stop loading whether it succeeds or fails
    }
  };

  const updateStatus = async (
    id: string,
    newStatus: DbStatus,
    meetingTitle: string,
  ) => {
    try {
      await db.updateMeeting(id, { status: newStatus });
      setMeetings((prev) =>
        prev.map((m) => (m.id === id ? { ...m, status: newStatus } : m)),
      );

      if (newStatus === "ended") {
        setDetailMeeting(null);
      } else if (newStatus === "active") {
        const domainTitle =
          projects.find((p) => p.domain_slug === selectedDomain)?.title ||
          selectedDomain;
        const liveBody = `${meetingTitle}\n${t("projects") || "Project"}: ${domainTitle}\n🔴 ${t("live_now") || "Live Now!"}`;

        await db.sendBroadcast(
          selectedDomain,
          user?.user_id || "",
          "meeting",
          liveBody,
          id,
          "active",
        );
      }
    } catch (e) {
      console.error("Status update failed:", e);
    }
  };

  // --- RENDER POPUP CONTENT ---
  const renderDetailContent = () => {
    if (!detailMeeting) return null;
    const start = new Date(detailMeeting.start_time);
    const isCreator = user?.user_id === detailMeeting.created_by;
    const status: DbStatus = detailMeeting.status || "scheduled";
    const isLive = status === "active";
    const isEnded = status === "ended";

    const maxHeight = height * 0.8;

    // --- LOGIC: Prevent starting too early ---
    const minutesUntilStart = (start.getTime() - now.getTime()) / 60000;
    const canStart = minutesUntilStart <= 15; // Allow starting 15 mins before

    return (
      <View style={{ maxHeight: maxHeight }}>
        <Dialog.Title
          style={{
            borderBottomWidth: 1,
            borderBottomColor: "#eee",
            paddingBottom: 15,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <MaterialCommunityIcons
              name={detailMeeting.type === "audio" ? "microphone" : "video"}
              size={28}
              color={theme.colors.primary}
            />
            <Text
              variant="headlineSmall"
              style={{ flex: 1, fontWeight: "bold" }}
              numberOfLines={2}
            >
              {detailMeeting.title}
            </Text>
          </View>
        </Dialog.Title>

        <Dialog.ScrollArea style={{ paddingHorizontal: 0, flexShrink: 1 }}>
          <View
            style={{
              paddingHorizontal: 24,
              paddingVertical: 20,
              flexShrink: 1,
            }}
          >
            <View style={{ flexDirection: "row", marginBottom: 20 }}>
              <View style={{ flex: 1 }}>
                <Text
                  variant="labelMedium"
                  style={{ fontWeight: "bold", color: "#555", marginBottom: 4 }}
                >
                  {t("date")}
                </Text>
                <Text variant="bodyLarge">{start.toLocaleDateString()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  variant="labelMedium"
                  style={{ fontWeight: "bold", color: "#555", marginBottom: 4 }}
                >
                  {t("time")}
                </Text>
                <Text variant="bodyLarge">
                  {start.toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: "row", marginBottom: 20 }}>
              <View style={{ flex: 1 }}>
                <Text
                  variant="labelMedium"
                  style={{ fontWeight: "bold", color: "#555", marginBottom: 4 }}
                >
                  {t("duration")}
                </Text>
                <Text variant="bodyLarge">
                  {detailMeeting.duration || 60} min
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  variant="labelMedium"
                  style={{ fontWeight: "bold", color: "#555", marginBottom: 4 }}
                >
                  {t("status")}
                </Text>
                <Chip
                  compact
                  icon={isLive ? "record-circle" : "clock-outline"}
                  style={{
                    alignSelf: "flex-start",
                    backgroundColor: isLive ? "#e8f5e9" : "#eee",
                  }}
                  textStyle={{
                    color: isLive ? "green" : "#666",
                    fontWeight: "bold",
                  }}
                >
                  {isLive
                    ? t("status_active")
                    : status === "scheduled"
                      ? t("status_scheduled")
                      : t("status_ended")}
                </Chip>
              </View>
            </View>

            <View style={{ flexShrink: 1 }}>
              <Text
                variant="labelMedium"
                style={{ fontWeight: "bold", color: "#555", marginBottom: 6 }}
              >
                {t("description")}
              </Text>
              <Surface
                style={{
                  backgroundColor: "#f9f9f9",
                  padding: 12,
                  borderRadius: 8,
                  flexShrink: 1,
                }}
                elevation={0}
              >
                <ScrollView nestedScrollEnabled bounces={false}>
                  <RenderCourseLinkText
                    text={detailMeeting.description || t("no_description")}
                    theme={theme}
                    domain={selectedDomain}
                    onLinkPress={() => setDetailMeeting(null)}
                  />
                </ScrollView>
              </Surface>
            </View>
          </View>
        </Dialog.ScrollArea>

        <Dialog.Actions
          style={{
            flexDirection: "column",
            alignItems: "stretch",
            gap: 10,
            padding: 20,
            borderTopWidth: 1,
            borderTopColor: "#eee",
          }}
        >
          {!isEnded && isLive && (
            <Button
              mode="contained"
              icon="login"
              contentStyle={{ height: 48 }}
              onPress={() => {
                setDetailMeeting(null);
                router.push({
                  pathname: "/screens/ActiveCallScreen",
                  params: {
                    callId: detailMeeting.call_id,
                    callType: detailMeeting.type,
                  },
                });
              }}
            >
              {t("join_meeting")}
            </Button>
          )}

          {!isEnded && !isLive && !isCreator && (
            <Button mode="outlined" disabled style={{ borderColor: "#ccc" }}>
              {t("waiting_for_host")}
            </Button>
          )}

          {isCreator && (
            <Surface
              style={{
                backgroundColor: "#fff3e0",
                padding: 10,
                borderRadius: 8,
                marginTop: 5,
              }}
              elevation={0}
            >
              <Text
                variant="labelSmall"
                style={{
                  color: "#f57c00",
                  fontWeight: "bold",
                  marginBottom: 10,
                }}
              >
                {t("host_controls")}
              </Text>
              <View style={{ flexDirection: "row", gap: 10 }}>
                {status === "scheduled" && (
                  <Button
                    mode="contained"
                    buttonColor={canStart ? "#2e7d32" : "#ccc"}
                    compact
                    disabled={!canStart}
                    style={{ flex: 1 }}
                    onPress={() =>
                      updateStatus(
                        detailMeeting.id,
                        "active",
                        detailMeeting.title,
                      )
                    }
                  >
                    {canStart
                      ? t("start_meeting")
                      : t("too_early_to_start") || "Too Early to Start"}
                  </Button>
                )}

                {status === "active" && (
                  <Button
                    mode="contained"
                    buttonColor="#c62828"
                    compact
                    style={{ flex: 1 }}
                    onPress={() =>
                      handleEndMeeting(detailMeeting.id, detailMeeting.title)
                    }
                  >
                    {t("end_meeting")}
                  </Button>
                )}

                {status === "ended" && (
                  <Button mode="outlined" disabled style={{ flex: 1 }}>
                    {t("meeting_terminated")}
                  </Button>
                )}
              </View>

              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "flex-end",
                  marginTop: 15,
                }}
              >
                {!isEnded && (
                  <IconButton
                    icon="pencil"
                    size={20}
                    onPress={() => openEdit(detailMeeting)}
                  />
                )}
                <IconButton
                  icon="delete"
                  size={20}
                  iconColor="red"
                  onPress={() => triggerDelete(detailMeeting.id)}
                />
              </View>
            </Surface>
          )}
          <Button
            onPress={() => setDetailMeeting(null)}
            textColor="#666"
            style={{ marginTop: 5 }}
          >
            {t("close")}
          </Button>
        </Dialog.Actions>
      </View>
    );
  };

  const MeetingCard = ({ item }: { item: any }) => {
    const start = new Date(item.start_time);
    const dateStr = start.toLocaleDateString();
    const timeStr = start.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    const status = item.status || "scheduled";
    let icon =
      item.type === "audio"
        ? "microphone"
        : item.type === "livestream"
          ? "broadcast"
          : "video";

    return (
      <TouchableOpacity
        onPress={() => setDetailMeeting(item)}
        activeOpacity={0.8}
      >
        <Surface
          style={{
            marginVertical: 6,
            borderRadius: 8,
            overflow: "hidden",
            elevation: 2,
            backgroundColor: "white",
          }}
        >
          <View
            style={{ flexDirection: "row", alignItems: "center", padding: 12 }}
          >
            <View
              style={{ marginRight: 12, alignItems: "center", minWidth: 50 }}
            >
              <MaterialCommunityIcons
                name={icon as any}
                size={28}
                color={theme.colors.primary}
              />
              <Text
                variant="labelSmall"
                style={{ marginTop: 4, color: "#666" }}
              >
                {item.duration}m
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text
                variant="titleMedium"
                numberOfLines={1}
                style={{
                  fontWeight: status === "active" ? "bold" : "normal",
                  color: status === "active" ? theme.colors.primary : "black",
                }}
              >
                {item.title}
              </Text>
              <Text variant="bodySmall" style={{ color: "#666" }}>
                {dateStr} • {timeStr}
              </Text>
              {status === "active" && (
                <Text
                  variant="labelSmall"
                  style={{ color: "green", fontWeight: "bold", marginTop: 2 }}
                >
                  ● {t("live_now")}
                </Text>
              )}
            </View>
            <MaterialCommunityIcons
              name="chevron-right"
              size={20}
              color="#ccc"
            />
          </View>
        </Surface>
      </TouchableOpacity>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#f4f7f9" }}>
      <Appbar.Header style={{ backgroundColor: theme.colors.surface }}>
        <Appbar.BackAction onPress={() => routerFallback.smartBack()} />
        {!isDesktop && (
          <Appbar.Action icon="menu" onPress={() => setIsDrawerOpen(true)} />
        )}
        <Appbar.Content
          title={
            projects.find((p) => p.domain_slug === selectedDomain)?.title ||
            t("meeting_screen_title")
          }
        />
      </Appbar.Header>

      <View style={{ flex: 1, flexDirection: "row" }}>
        {isDesktop && (
          <Surface
            style={{
              width: 280,
              borderRightWidth: 1,
              borderColor: "#e0e0e0",
              height: "100%",
            }}
          >
            <ScrollView contentContainerStyle={{ padding: 10 }}>
              <Text
                variant="titleMedium"
                style={{ fontWeight: "bold", marginBottom: 10, marginLeft: 8 }}
              >
                {t("projects")}
              </Text>
              {projects.map((p) => (
                <List.Item
                  key={p.id}
                  title={p.title}
                  right={() =>
                    meetingCounts[p.domain_slug] ? (
                      <Badge
                        size={22}
                        style={{
                          alignSelf: "center",
                          backgroundColor:
                            selectedDomain === p.domain_slug
                              ? theme.colors.primary
                              : "#ccc",
                        }}
                      >
                        {meetingCounts[p.domain_slug]}
                      </Badge>
                    ) : null
                  }
                  onPress={() => setSelectedDomain(p.domain_slug)}
                  style={{
                    borderRadius: 8,
                    backgroundColor:
                      selectedDomain === p.domain_slug
                        ? theme.colors.primaryContainer
                        : "transparent",
                    marginBottom: 5,
                  }}
                  titleStyle={{
                    color:
                      selectedDomain === p.domain_slug
                        ? theme.colors.primary
                        : "#333",
                    fontWeight:
                      selectedDomain === p.domain_slug ? "bold" : "normal",
                  }}
                />
              ))}
            </ScrollView>
          </Surface>
        )}

        <View style={{ flex: 1, padding: isDesktop ? 20 : 10 }}>
          {isDesktop ? (
            <View style={{ flexDirection: "row", gap: 20, height: "100%" }}>
              <View
                style={{
                  flex: 1,
                  backgroundColor: "#fff",
                  borderRadius: 12,
                  padding: 10,
                  elevation: 2,
                }}
              >
                <Text
                  variant="titleMedium"
                  style={{
                    textAlign: "center",
                    marginBottom: 10,
                    fontWeight: "bold",
                    color: "#555",
                  }}
                >
                  {t("planned")} ({todo.length})
                </Text>
                <Divider style={{ marginBottom: 10 }} />
                <FlatList
                  data={todo}
                  renderItem={({ item }) => <MeetingCard item={item} />}
                  ListEmptyComponent={
                    <Text
                      style={{
                        textAlign: "center",
                        marginTop: 20,
                        color: "#999",
                      }}
                    >
                      {t("no_planned_meetings")}
                    </Text>
                  }
                />
              </View>
              <View
                style={{
                  flex: 1,
                  backgroundColor: "#e8f5e9",
                  borderRadius: 12,
                  padding: 10,
                  borderWidth: 1,
                  borderColor: "#c8e6c9",
                  elevation: 2,
                }}
              >
                <Text
                  variant="titleMedium"
                  style={{
                    textAlign: "center",
                    color: "#2e7d32",
                    marginBottom: 10,
                    fontWeight: "bold",
                  }}
                >
                  {t("in_progress")} ({inProgress.length})
                </Text>
                <Divider
                  style={{ marginBottom: 10, backgroundColor: "#a5d6a7" }}
                />
                <FlatList
                  data={inProgress}
                  renderItem={({ item }) => <MeetingCard item={item} />}
                  ListEmptyComponent={
                    <Text
                      style={{
                        textAlign: "center",
                        marginTop: 20,
                        color: "#7cb342",
                      }}
                    >
                      {t("no_active_meetings")}
                    </Text>
                  }
                />
              </View>
              <View
                style={{
                  flex: 1,
                  backgroundColor: "#eeeeee",
                  borderRadius: 12,
                  padding: 10,
                  elevation: 1,
                }}
              >
                <Text
                  variant="titleMedium"
                  style={{
                    textAlign: "center",
                    color: "#666",
                    marginBottom: 10,
                    fontWeight: "bold",
                  }}
                >
                  {t("done")} ({done.length})
                </Text>
                <Divider style={{ marginBottom: 10 }} />
                <FlatList
                  data={done}
                  renderItem={({ item }) => <MeetingCard item={item} />}
                  ListEmptyComponent={
                    <Text
                      style={{
                        textAlign: "center",
                        marginTop: 20,
                        color: "#999",
                      }}
                    >
                      {t("no_past_meetings")}
                    </Text>
                  }
                />
              </View>
            </View>
          ) : (
            <ScrollView>
              <List.Section>
                <List.Accordion
                  title={`${t("in_progress")} (${inProgress.length})`}
                  left={(props) => (
                    <List.Icon {...props} icon="clock-fast" color="green" />
                  )}
                  expanded={true}
                  style={{ backgroundColor: "#e8f5e9" }}
                >
                  {inProgress.length === 0 ? (
                    <Text
                      style={{
                        padding: 20,
                        textAlign: "center",
                        color: "#666",
                      }}
                    >
                      {t("no_active_meetings")}
                    </Text>
                  ) : (
                    inProgress.map((m) => (
                      <View key={m.id} style={{ paddingHorizontal: 10 }}>
                        <MeetingCard item={m} />
                      </View>
                    ))
                  )}
                </List.Accordion>
                <List.Accordion
                  title={`${t("planned")} (${todo.length})`}
                  left={(props) => (
                    <List.Icon {...props} icon="calendar-clock" />
                  )}
                >
                  {todo.map((m) => (
                    <View key={m.id} style={{ paddingHorizontal: 10 }}>
                      <MeetingCard item={m} />
                    </View>
                  ))}
                </List.Accordion>
                <List.Accordion
                  title={`${t("done")} (${done.length})`}
                  left={(props) => (
                    <List.Icon {...props} icon="check-circle-outline" />
                  )}
                  style={{ backgroundColor: "#f5f5f5" }}
                >
                  {done.map((m) => (
                    <View key={m.id} style={{ paddingHorizontal: 10 }}>
                      <MeetingCard item={m} />
                    </View>
                  ))}
                </List.Accordion>
              </List.Section>
            </ScrollView>
          )}
        </View>
      </View>

      {!isDesktop && (
        <Modal
          visible={isDrawerOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setIsDrawerOpen(false)}
        >
          <TouchableWithoutFeedback onPress={() => setIsDrawerOpen(false)}>
            <View
              style={{
                flex: 1,
                backgroundColor: "rgba(0,0,0,0.5)",
                flexDirection: "row",
              }}
            >
              <TouchableWithoutFeedback>
                <Surface
                  style={{
                    width: "80%",
                    maxWidth: 300,
                    height: "100%",
                    backgroundColor: "white",
                  }}
                >
                  <View
                    style={{
                      padding: 20,
                      backgroundColor: theme.colors.primary,
                    }}
                  >
                    <Text variant="titleLarge" style={{ color: "white" }}>
                      {t("select_project")}
                    </Text>
                  </View>
                  <ScrollView>
                    {projects.map((p) => (
                      <List.Item
                        key={p.id}
                        title={p.title}
                        right={() =>
                          meetingCounts[p.domain_slug] ? (
                            <Badge
                              size={22}
                              style={{
                                alignSelf: "center",
                                backgroundColor:
                                  selectedDomain === p.domain_slug
                                    ? theme.colors.primary
                                    : "#ccc",
                              }}
                            >
                              {meetingCounts[p.domain_slug]}
                            </Badge>
                          ) : null
                        }
                        onPress={() => {
                          setSelectedDomain(p.domain_slug);
                          setIsDrawerOpen(false);
                        }}
                        left={(props) => (
                          <List.Icon
                            {...props}
                            icon={
                              selectedDomain === p.domain_slug
                                ? "check"
                                : "folder-outline"
                            }
                          />
                        )}
                      />
                    ))}
                  </ScrollView>
                </Surface>
              </TouchableWithoutFeedback>
            </View>
          </TouchableWithoutFeedback>
        </Modal>
      )}

      {user?.role === "admin" && (
        <Tooltip title={t("create_new_meeting") || "Create Meeting"}>
          <FAB
            icon="plus"
            style={{
              position: "absolute",
              margin: 16,
              right: 0,
              bottom: 0,
              backgroundColor: theme.colors.primary,
            }}
            onPress={() => {
              setEditingId(null);
              setTitle("");
              setDescription("");
              setType("video");
              setDuration("60");
              setDate(new Date());
              setTargetDomain(selectedDomain);
              setProjectMenuVisible(false);
              setCreateVisible(true);
            }}
          />
        </Tooltip>
      )}

      <Portal>
        <Dialog
          visible={!!detailMeeting}
          onDismiss={() => setDetailMeeting(null)}
          style={{
            width: isDesktop ? 500 : "90%",
            alignSelf: "center",
            maxHeight: "90%",
          }}
        >
          {renderDetailContent()}
        </Dialog>
      </Portal>

      <Portal>
        <Dialog
          visible={createVisible}
          onDismiss={() => setCreateVisible(false)}
          style={{ width: isDesktop ? 500 : "90%", alignSelf: "center" }}
        >
          <Dialog.Title>
            {editingId ? t("edit_meeting") : t("schedule_meeting")}
          </Dialog.Title>
          <Dialog.ScrollArea style={{ paddingHorizontal: 20 }}>
            <ScrollView contentContainerStyle={{ paddingVertical: 10 }}>
              <Text
                variant="labelMedium"
                style={{ fontWeight: "bold", marginBottom: 5 }}
              >
                {t("select_project")}
              </Text>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setProjectSelectorVisible(true)}
                style={{ marginBottom: 15 }}
              >
                <TextInput
                  mode="outlined"
                  value={
                    projects.find((p) => p.domain_slug === targetDomain)
                      ?.title || ""
                  }
                  editable={false}
                  pointerEvents="none"
                  right={<TextInput.Icon icon="chevron-down" />}
                />
              </TouchableOpacity>

              <Portal>
                <Dialog
                  visible={projectSelectorVisible}
                  onDismiss={() => setProjectSelectorVisible(false)}
                  style={{
                    maxHeight: height * 0.7,
                    width: isDesktop ? 500 : "90%",
                    alignSelf: "center",
                  }}
                >
                  <Dialog.Title>{t("select_project")}</Dialog.Title>
                  <Dialog.ScrollArea style={{ paddingHorizontal: 0 }}>
                    <ScrollView>
                      {projects.map((p) => {
                        const isSelected = targetDomain === p.domain_slug;
                        return (
                          <List.Item
                            key={p.id}
                            title={p.title}
                            onPress={() => {
                              setTargetDomain(p.domain_slug);
                              setProjectSelectorVisible(false);
                            }}
                            style={{
                              backgroundColor: isSelected
                                ? theme.colors.primaryContainer
                                : "transparent",
                              borderBottomWidth: 1,
                              borderBottomColor: "#eee",
                            }}
                            titleStyle={{
                              color: isSelected
                                ? theme.colors.primary
                                : theme.colors.onSurface,
                              fontWeight: isSelected ? "bold" : "normal",
                            }}
                            left={(props) => (
                              <List.Icon
                                {...props}
                                icon={
                                  isSelected ? "folder-check" : "folder-outline"
                                }
                                color={
                                  isSelected ? theme.colors.primary : "#757575"
                                }
                              />
                            )}
                            right={(props) =>
                              isSelected ? (
                                <List.Icon
                                  {...props}
                                  icon="check"
                                  color={theme.colors.primary}
                                />
                              ) : null
                            }
                          />
                        );
                      })}
                    </ScrollView>
                  </Dialog.ScrollArea>
                  <Dialog.Actions>
                    <Button onPress={() => setProjectSelectorVisible(false)}>
                      {t("close")}
                    </Button>
                  </Dialog.Actions>
                </Dialog>
              </Portal>

              <TextInput
                label={t("title")}
                value={title}
                onChangeText={setTitle}
                mode="outlined"
                style={{ marginBottom: 10 }}
              />

              <View style={{ marginBottom: 10 }}>
                <TextInput
                  label={t("description")}
                  value={description}
                  onChangeText={setDescription}
                  mode="outlined"
                  multiline
                  numberOfLines={5}
                  style={{ height: 120, backgroundColor: theme.colors.surface }}
                  contentStyle={{ textAlignVertical: "top", paddingTop: 10 }}
                />
              </View>

              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <PlatformDatePicker
                    label={t("date")}
                    value={date}
                    mode="date"
                    onChange={setDate}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <PlatformDatePicker
                    label={t("time")}
                    value={date}
                    mode="time"
                    onChange={setDate}
                  />
                </View>
              </View>

              <TextInput
                label={`${t("duration")} (min)`}
                value={duration}
                onChangeText={setDuration}
                mode="outlined"
                keyboardType="numeric"
                style={{ marginBottom: 15 }}
              />

              <SegmentedButtons
                value={type}
                onValueChange={setType}
                buttons={[
                  { value: "video", label: t("video") },
                  { value: "audio", label: t("audio") },
                  { value: "livestream", label: t("stream") },
                ]}
              />
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setCreateVisible(false)} disabled={isSaving}>
              {t("cancel")}
            </Button>
            <Button
              onPress={handleSave}
              mode="contained"
              loading={isSaving}
              disabled={isSaving}
            >
              {t("save")}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {/* --- CONFIRM DELETE MEETING DIALOG (Fix for Web) --- */}
      <Portal>
        <Dialog
          visible={deleteConfirmVisible}
          onDismiss={() => setDeleteConfirmVisible(false)}
          style={{ width: isDesktop ? 400 : "85%", alignSelf: "center" }}
        >
          <Dialog.Title style={{ color: theme.colors.error }}>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
            >
              <MaterialCommunityIcons
                name="alert-circle-outline"
                size={24}
                color={theme.colors.error}
              />
              <Text variant="titleLarge" style={{ color: theme.colors.error }}>
                {t("delete")}
              </Text>
            </View>
          </Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              {t("meeting_cancel_confirm") ||
                "Are you sure you want to delete this meeting?"}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDeleteConfirmVisible(false)}>
              {t("cancel")}
            </Button>
            <Button
              onPress={confirmDelete}
              textColor="white"
              buttonColor={theme.colors.error}
              mode="contained"
              style={{ marginLeft: 10 }}
            >
              {t("delete")}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {/* --- CONFIRM END MEETING DIALOG --- */}
      <Portal>
        <Dialog
          visible={endMeetingVisible}
          onDismiss={() => setEndMeetingVisible(false)}
          style={{ width: isDesktop ? 400 : "85%", alignSelf: "center" }}
        >
          <Dialog.Title style={{ color: theme.colors.error }}>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
            >
              <MaterialCommunityIcons
                name="alert-circle-outline"
                size={24}
                color={theme.colors.error}
              />
              <Text variant="titleLarge" style={{ color: theme.colors.error }}>
                {t("confirm_end_meeting_title")}
              </Text>
            </View>
          </Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">{t("confirm_end_meeting_body")}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setEndMeetingVisible(false)}>
              {t("cancel")}
            </Button>
            <Button
              onPress={confirmEndMeeting}
              textColor="white"
              buttonColor={theme.colors.error}
              mode="contained"
              style={{ marginLeft: 10 }}
            >
              {t("confirm_end")}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}
