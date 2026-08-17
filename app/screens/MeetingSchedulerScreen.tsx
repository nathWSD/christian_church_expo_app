import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  FlatList,
  Modal,
  Platform,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native";
import {
  Appbar,
  Button,
  Dialog,
  Divider,
  FAB,
  List,
  Portal,
  Text,
  Tooltip,
  useTheme,
} from "react-native-paper";

// --- EXISTING HOOKS & CONTEXTS ---
import { useSmartRouter } from "@/hooks/useSmartRouter";
import ResourceViewer from "@/src/components/CourseScreen/ResourceViewer";
import { CustomAlert as Alert } from "../../src/components/ui/CustomAlert";
import { useAuth } from "../../src/context/AuthContext";
import { db, supabase } from "../../src/data_base/supabaseClient";
import { useTranslation } from "../../src/hooks/useTranslation";

// --- NEW MODULAR COMPONENTS ---
import { MeetingCard } from "@/src/components/MeetingScheduler/MeetingCard";
import { MeetingDetailDialog } from "@/src/components/MeetingScheduler/MeetingDetailDialog";
import { MeetingFormDialog } from "@/src/components/MeetingScheduler/MeetingFormDialog";
import { ProjectDrawer } from "@/src/components/MeetingScheduler/ProjectDrawer";
import { ProjectSidebar } from "@/src/components/MeetingScheduler/ProjectSidebar";

// --- HELPER: Generate Call ID ---
const generateCallId = () => {
  return "call_" + Math.random().toString(36).substr(2, 9) + "_" + Date.now();
};

const consentedCalls = new Set<string>();

// --- TYPES ---
type MeetingStatus = "todo" | "in_progress" | "done";
export type DbStatus = "scheduled" | "active" | "ended";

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

  const [activeResource, setActiveResource] = useState<any>(null);
  const [signedResourceUrl, setSignedResourceUrl] = useState<string | null>(
    null,
  );
  const [loadingResource, setLoadingResource] = useState(false);
  const [isSyncingRecording, setIsSyncingRecording] = useState(false);

  // --- NEW: NOTIFICATION TRACKING FIX ---
  const [domainLastSeen, setDomainLastSeen] = useState<Record<string, string>>(
    {},
  );
  const [viewedMeetings, setViewedMeetings] = useState<Set<string>>(new Set());

  const markMeetingViewed = (id: string) => {
    setViewedMeetings((prev) => new Set(prev).add(id));
  };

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

  // ✅ Fetch specific project meetings Last Seen
  useEffect(() => {
    if (!user || !selectedDomain) return;
    let isMounted = true;

    // We add a prefix so it doesn't delete your chat notifications!
    const meetingDomainKey = `meetings_${selectedDomain}`;

    const fetchAndMark = async () => {
      let currentLastSeen = domainLastSeen[selectedDomain];

      // 1. Fetch the exact last seen for THIS specific project's meetings before we overwrite it
      if (!currentLastSeen) {
        try {
          const { data } = await supabase
            .from("user_last_seen")
            .select("last_seen_at")
            .eq("user_id", user.user_id)
            .eq("domain_slug", meetingDomainKey)
            .single();

          currentLastSeen = data?.last_seen_at || "1970-01-01T00:00:00.000Z";
        } catch (e) {
          currentLastSeen = "1970-01-01T00:00:00.000Z";
        }

        if (isMounted) {
          setDomainLastSeen((prev) => ({
            ...prev,
            [selectedDomain]: currentLastSeen,
          }));
        }
      }

      // 2. Mark ONLY this specific project's meetings as read
      db.markDomainAsRead(user.user_id, meetingDomainKey).catch(() => {});

      if (isMounted) loadCounts();
    };

    const timeoutId = setTimeout(fetchAndMark, 600);

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
    };
  }, [user, selectedDomain]);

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

    // Use dynamic name to prevent ghost channels crashing the network queue
    const channelName = `meetings_changes_${selectedDomain}`;
    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "meetings" },
        () => {
          // Instantly mark THIS project's meetings as read if we are looking at them
          db.markDomainAsRead(user.user_id, `meetings_${selectedDomain}`).catch(
            () => {},
          );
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
      //console.error("Error loading meetings:", err);
    }
    setLoading(false);
  };

  // --- AUTO-OPEN MEETING FROM NOTIFICATION ---
  useEffect(() => {
    const targetId = params.targetId || params.target_id || params.callId;

    if (targetId && meetings.length > 0 && !autoOpened) {
      const target = meetings.find(
        (m) => m.id === targetId || m.call_id === targetId,
      );
      if (target) {
        setDetailMeeting(target);
      } else {
        // If targetId was provided but not found in the list, it's deleted
        Alert.alert(
          t("meeting_notice") || "Notice",
          t("meeting_deleted") ||
            "This meeting has been deleted or no longer exists.",
        );
      }
      setAutoOpened(true);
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

  const handleUpdateExpiry = async (id: string, newDate: Date) => {
    try {
      await db.updateMeeting(id, { valid_until: newDate.toISOString() });

      // Update Local State so it reflects instantly
      setMeetings((prev) =>
        prev.map((m) =>
          m.id === id ? { ...m, valid_until: newDate.toISOString() } : m,
        ),
      );
      setDetailMeeting((prev: any) =>
        prev ? { ...prev, valid_until: newDate.toISOString() } : null,
      );

      Alert.alert(
        t("success"),
        t("expiry_updated") || "Video expiration date updated successfully.",
      );
    } catch (e) {
      //console.error("Failed to update expiry:", e);
    }
  };

  const handleEndMeeting = (id: string, meetingTitle: string) => {
    setMeetingToEnd({ id, title: meetingTitle });
    setEndMeetingVisible(true);
  };

  // --- DELETE ACTIONS ---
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

  // --- FALLBACK: Manual Sync ---
  const handleManualSync = async (meeting: any) => {
    setIsSyncingRecording(true);
    const success = await db.triggerCloudSync(meeting, user!.user_id);

    if (success) {
      Alert.alert(
        t("meeting_notice"),
        t("recording_sync_started") ||
          "Cloud sync started. You will be notified when it's ready!",
      );
    }
    setIsSyncingRecording(false);
  };

  // --- PRIMARY: End Meeting ---
  const confirmEndMeeting = async () => {
    if (!meetingToEnd || !user) return;

    const targetMeeting =
      meetings.find((m) => m.id === meetingToEnd.id) || detailMeeting;

    let streamCall = null;

    try {
      const tokenData = await db.getStreamToken(user.user_id, user.role);

      if (tokenData) {
        let ClientConstructor;

        if (Platform.OS === "web") {
          const {
            StreamVideoClient: WebClient,
          } = require("@stream-io/video-react-sdk");
          ClientConstructor = WebClient;
        } else {
          const {
            StreamVideoClient: NativeClient,
          } = require("@stream-io/video-react-native-sdk");
          ClientConstructor = NativeClient;
        }

        const client = new ClientConstructor({
          apiKey: tokenData.apiKey,
          token: tokenData.token,
        });

        const streamType =
          targetMeeting.type === "audio"
            ? "audio_room"
            : targetMeeting.type === "livestream"
              ? "livestream"
              : "default";

        streamCall = client.call(streamType, targetMeeting.call_id);

        // --- FIX: Force stream to natively close and kick everyone ---
        try {
          await streamCall.endCall();
        } catch (streamErr) {
          //console.log("Stream already ended or error ending:", streamErr);
        }
      }

      const success = await db.endMeetingAndTransfer(
        targetMeeting,
        user.user_id,
        streamCall,
      );

      if (success) {
        if (Platform.OS === "web") {
          Alert.alert(
            t("meeting_ended_sync_started") ||
              "Meeting ended and recording is processing.",
          );
        } else {
          Alert.alert(
            t("success"),
            t("meeting_ended_sync_started") ||
              "Meeting ended. Recording is processing!",
          );
        }
      }
    } catch (err) {
      //console.error("Error ending meeting:", err);
    } finally {
      setEndMeetingVisible(false);
      setMeetingToEnd(null);
    }
  };

  // --- ACTIONS ---
  const handleSave = async () => {
    if (!title.trim() || !targetDomain || !duration) {
      Alert.alert(
        t("notice") || "Notice",
        t("validation_error_body") ||
          "Not all values were set. Please provide a title, select a project, and set a duration, then try again.",
      );
      return;
    }
    if (!user) return;

    setIsSaving(true);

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
        // ⏳ FIX ISSUE 1: Wait 500ms for DB replica to sync before Edge Function calculates badge
        await new Promise((resolve) => setTimeout(resolve, 500));

        db.sendBroadcast(
          domainToUse,
          user.user_id,
          "meeting",
          `Update: ${notificationBody}`,
          editingId,
          "update",
          [], // targetUserIds (Empty = All in domain)
          [], // excludedUserIds (Add IDs here to silence specific people)
        ).catch(() => {});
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
        // ⏳ FIX ISSUE 1: Wait 500ms for DB replica to sync
        await new Promise((resolve) => setTimeout(resolve, 500));

        db.sendBroadcast(
          domainToUse,
          user.user_id,
          "meeting",
          notificationBody,
          callId,
          "new",
          [], // targetUserIds (Empty = Everyone in the domain)
          [], // excludedUserIds
        ).catch(() => {});
      }

      setCreateVisible(false);
      loadMeetings();
      loadCounts();
    } catch (e: any) {
      //console.error(e.message);
    } finally {
      setIsSaving(false);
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

        db.sendBroadcast(
          selectedDomain,
          user?.user_id || "",
          "meeting",
          liveBody,
          id,
          "active", // extraDetails
          [], // targetUserIds (Pass a list of IDs to notify ONLY specific users)
          [], // excludedUserIds
        ).catch(() => {});

        // --- FIX: Automatically route the Admin to the Call Room immediately ---
        const meetingToJoin =
          meetings.find((m) => m.id === id) || detailMeeting;
        if (meetingToJoin) {
          if (consentedCalls.has(meetingToJoin.call_id)) {
            // Already consented, go straight in
            setDetailMeeting(null);
            router.push({
              pathname: "/screens/ActiveCallScreen",
              params: {
                callId: meetingToJoin.call_id,
                callType: meetingToJoin.type,
                domain: selectedDomain,
              },
            });
            return;
          }

          Alert.alert(
            t("recording_consent_title") || "Meeting Recording",
            t("recording_consent_body") ||
              "By joining, you agree that this meeting will be recorded and stored as a video resource. Do you wish to proceed?",
            [
              {
                text: t("cancel"),
                style: "cancel",
                onPress: () => updateStatus(id, "scheduled", meetingTitle),
              },
              {
                text: (
                  <Text
                    style={{ color: "white", fontWeight: "bold", fontSize: 16 }}
                  >
                    {t("accept")}
                  </Text>
                ) as any,
                onPress: () => {
                  consentedCalls.add(meetingToJoin.call_id);
                  setDetailMeeting(null);
                  router.push({
                    pathname: "/screens/ActiveCallScreen",
                    params: {
                      callId: meetingToJoin.call_id,
                      callType: meetingToJoin.type,
                      domain: selectedDomain,
                    },
                  });
                },
              },
            ],
          );
        }
      }
    } catch (e) {
      //console.error("Status update failed:", e);
    }
  };

  // --- HELPERS FOR BADGES ---
  const renderMeetingItem = (item: any) => {
    const referenceTime = domainLastSeen[selectedDomain];

    // STOP THE FLASH: Don't show badges until we know the DB timestamp
    if (!referenceTime) {
      return (
        <MeetingCard
          item={item}
          onPress={(m: any) => {
            markMeetingViewed(m.id);
            setDetailMeeting(m);
          }}
          t={t}
          isNew={false}
        />
      );
    }

    const itemTime = item.updated_at || item.created_at;

    const isNew =
      itemTime &&
      new Date(itemTime) > new Date(referenceTime) &&
      item.created_by !== user?.user_id &&
      !viewedMeetings.has(item.id);

    return (
      <MeetingCard
        item={item}
        onPress={(m: any) => {
          markMeetingViewed(m.id); // Removes "New" badge instantly upon clicking
          setDetailMeeting(m);
        }}
        t={t}
        isNew={isNew}
      />
    );
  };

  // --- RENDER ---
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
        {/* DESKTOP SIDEBAR MODULARIZED */}
        {isDesktop && (
          <ProjectSidebar
            projects={projects}
            selectedDomain={selectedDomain}
            onSelect={setSelectedDomain}
            counts={meetingCounts}
            t={t}
          />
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
                  renderItem={({ item }) => renderMeetingItem(item)}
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
                  renderItem={({ item }) => renderMeetingItem(item)}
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
                  renderItem={({ item }) => renderMeetingItem(item)}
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
                        {renderMeetingItem(m)}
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
                      {renderMeetingItem(m)}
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
                      {renderMeetingItem(m)}
                    </View>
                  ))}
                </List.Accordion>
              </List.Section>
            </ScrollView>
          )}
        </View>
      </View>

      {/* MOBILE DRAWER MODULARIZED */}
      {!isDesktop && (
        <ProjectDrawer
          visible={isDrawerOpen}
          onDismiss={() => setIsDrawerOpen(false)}
          projects={projects}
          selectedDomain={selectedDomain}
          onSelect={(dom: string) => {
            setSelectedDomain(dom);
            setIsDrawerOpen(false);
          }}
          counts={meetingCounts}
          t={t}
        />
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

      {/* MODULAR DIALOGS */}
      <Portal>
        <MeetingDetailDialog
          visible={!!detailMeeting}
          onDismiss={() => setDetailMeeting(null)}
          meeting={detailMeeting}
          user={user}
          t={t}
          now={now}
          onEdit={openEdit}
          onDelete={triggerDelete}
          onStatusUpdate={updateStatus}
          onUpdateExpiry={handleUpdateExpiry}
          onEndMeeting={handleEndMeeting}
          onManualSync={handleManualSync}
          onPlayRecording={async (meetingData) => {
            setLoadingResource(true);
            try {
              const secureUrl = await db.getSecureImageUrl(
                meetingData.recording_url,
              );
              if (secureUrl) {
                setSignedResourceUrl(secureUrl);
                setActiveResource({
                  type: meetingData.type === "audio" ? "audio" : "video",
                  title: meetingData.title,
                });
              }
            } finally {
              setLoadingResource(false);
            }
          }}
          onJoin={(meetingData) => {
            if (consentedCalls.has(meetingData.call_id)) {
              // Already consented, go straight in
              setDetailMeeting(null);
              router.push({
                pathname: "/screens/ActiveCallScreen",
                params: {
                  callId: meetingData.call_id,
                  callType: meetingData.type,
                  domain: selectedDomain,
                },
              });
              return;
            }

            Alert.alert(
              t("recording_consent_title") || "Meeting Recording",
              t("recording_consent_body") ||
                "By joining, you agree that this meeting will be recorded as a video resource. Do you wish to proceed?",
              [
                {
                  text: t("cancel"),
                  style: "cancel",
                },
                {
                  text: (
                    <Text
                      style={{
                        color: "white",
                        fontWeight: "bold",
                        fontSize: 16,
                      }}
                    >
                      {t("accept")}
                    </Text>
                  ) as any,
                  onPress: () => {
                    consentedCalls.add(meetingData.call_id);
                    setDetailMeeting(null);
                    router.push({
                      pathname: "/screens/ActiveCallScreen",
                      params: {
                        callId: meetingData.call_id,
                        callType: meetingData.type,
                        domain: selectedDomain,
                      },
                    });
                  },
                },
              ],
            );
          }}
          loadingResource={loadingResource}
          isSyncing={isSyncingRecording}
        />

        <MeetingFormDialog
          visible={createVisible}
          onDismiss={() => setCreateVisible(false)}
          onSave={handleSave}
          isSaving={isSaving}
          t={t}
          projects={projects}
          editingId={editingId}
          projectSelectorVisible={projectSelectorVisible}
          setProjectSelectorVisible={setProjectSelectorVisible}
          form={{
            title,
            setTitle,
            description,
            setDescription,
            type,
            setType,
            date,
            setDate,
            duration,
            setDuration,
            targetDomain,
            setTargetDomain,
          }}
        />

        {/* --- CONFIRM DELETE MEETING DIALOG --- */}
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

        {/* --- CONFIRM END MEETING DIALOG --- */}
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

      <Modal
        visible={!!activeResource}
        animationType="slide"
        transparent={false}
      >
        {activeResource && (
          <ResourceViewer
            activeResource={activeResource}
            setActiveResource={setActiveResource}
            signedResourceUrl={signedResourceUrl}
            loadingContent={loadingResource}
            t={t}
          />
        )}
      </Modal>
    </View>
  );
}
