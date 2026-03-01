import { MaterialCommunityIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { createElement, useEffect, useState } from "react";
import {
  Alert,
  Dimensions,
  FlatList,
  TextInput as NativeTextInput,
  Platform,
  ScrollView,
  TouchableOpacity,
  View,
  ViewStyle,
} from "react-native";
import {
  Appbar,
  Button,
  Card,
  Chip,
  Dialog,
  FAB,
  IconButton,
  Portal,
  SegmentedButtons,
  Text,
  TextInput,
  useTheme,
} from "react-native-paper";
import { useAuth } from "../../src/context/AuthContext";
import { db } from "../../src/data_base/supabaseClient";
import { useTranslation } from "../../src/hooks/useTranslation";

const isDesktop = Dimensions.get("window").width > 800;

// --- REUSABLE PLATFORM DATE PICKER (With Web CSS Fix) ---
const PlatformDatePicker = ({
  label,
  value,
  mode = "date",
  onChange,
}: {
  label: string;
  value: Date;
  mode?: "date" | "time";
  onChange: (date: Date) => void;
}) => {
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
            display: "flex",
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
              paddingRight: 40,
              fontSize: 16,
              fontFamily: "System",
              cursor: "pointer",
              color: theme.colors.onSurface,
              appearance: "none",
              WebkitAppearance: "none",
            },
            onClick: (e: any) => {
              try {
                if (e.target.showPicker) e.target.showPicker();
              } catch (err) {}
            },
            onChange: (e: any) => {
              const newVal = e.target.value;
              if (!newVal) return;
              const newDate = new Date(value);
              if (mode === "date") {
                const [y, m, d] = newVal.split("-").map(Number);
                newDate.setFullYear(y, m - 1, d);
              } else {
                const [h, min] = newVal.split(":").map(Number);
                newDate.setHours(h, min);
              }
              onChange(newDate);
            },
          })}

          <View
            style={{
              position: "absolute",
              right: 12,
              height: "100%",
              justifyContent: "center",
              pointerEvents: "none",
            }}
          >
            <MaterialCommunityIcons
              name={mode === "date" ? "calendar" : "clock-outline"}
              size={22}
              color={theme.colors.primary}
            />
          </View>
        </View>
        <style
          dangerouslySetInnerHTML={{
            __html: `input::-webkit-calendar-picker-indicator { background: transparent; bottom: 0; color: transparent; cursor: pointer; height: auto; left: 0; position: absolute; right: 0; top: 0; width: auto; opacity: 0; }`,
          }}
        />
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
          style={{ backgroundColor: "white" }}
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
  const { user } = useAuth();
  const router = useRouter();
  const theme = useTheme();
  const { t } = useTranslation();

  const [availableDomains, setAvailableDomains] = useState<
    { label: string; value: string }[]
  >([]);
  const params = useLocalSearchParams();
  const initialDomain =
    typeof params.domain === "string" ? params.domain : "ecodis";

  const [meetings, setMeetings] = useState<any[]>([]);
  const [currentViewDomain, setCurrentViewDomain] = useState(initialDomain);
  const [loading, setLoading] = useState(false);

  const [visible, setVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // FORM STATE
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState("video");
  const [targetDomain, setTargetDomain] = useState(initialDomain);
  const [date, setDate] = useState(new Date());

  // Responsive Dialog Style
  const dialogStyle: ViewStyle = {
    alignSelf: "center",
    width: isDesktop ? 500 : Dimensions.get("window").width * 0.9,
    maxHeight: Dimensions.get("window").height * 0.8,
  };

  useEffect(() => {
    const fetchDomains = async () => {
      const projects = await db.getAllProjects();
      const domainsList = projects.map((p: any) => ({
        label: p.title,
        value: p.domain_slug,
      }));
      setAvailableDomains(
        domainsList.length > 0
          ? domainsList
          : [
              { label: t("ecodis"), value: "ecodis" },
              { label: t("christian_church"), value: "christian_church" },
              { label: "General", value: "general" },
            ],
      );
    };
    fetchDomains();
  }, []);

  useEffect(() => {
    loadMeetings();
  }, [currentViewDomain]);

  const loadMeetings = async () => {
    setLoading(true);
    const data = await db.getMeetings(currentViewDomain);
    setMeetings(data);
    setLoading(false);
  };

  const openCreateDialog = () => {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setType("video");
    setDate(new Date());
    setTargetDomain(currentViewDomain);
    setVisible(true);
  };

  const openEditDialog = (meeting: any) => {
    setEditingId(meeting.id);
    setTitle(meeting.title);
    setDescription(meeting.description || "");
    setType(meeting.type);
    setTargetDomain(meeting.domain);
    setDate(new Date(meeting.start_time));
    setVisible(true);
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/"); // Fallback to home if history is empty
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert(t("error"), t("meeting_alert_error_title"));
      return;
    }
    if (!editingId && date < new Date()) {
      Alert.alert(t("error"), t("meeting_alert_error_past"));
      return;
    }

    try {
      let success = false;
      if (editingId) {
        success = await db.updateMeeting(editingId, {
          title,
          description,
          type,
          domain: targetDomain,
          start_time: date.toISOString(),
        });
        if (user)
          db.sendNotification(
            t("meeting_notif_updated"),
            `${title}: ${description.substring(0, 50)}...`,
            targetDomain,
            user.user_id,
            ["member", "admin"],
            [],
            { targetType: "meeting", targetId: "MEETING_ID" },
          );
      } else {
        if (!user) return;
        success = await db.createMeeting(
          title,
          targetDomain,
          date,
          type,
          user.user_id,
          description,
        );
        db.sendNotification(
          t("meeting_notif_new"),
          `${title}: ${description.substring(0, 50)}...`,
          targetDomain,
          user.user_id,
          ["member", "admin"],
          [],
          { targetType: "meeting", targetId: "MEETING_ID" },
        );
      }

      if (success) {
        setVisible(false);
        Alert.alert(
          t("success"),
          editingId
            ? t("meeting_alert_success_update")
            : t("meeting_alert_success_create"),
        );
        if (targetDomain === currentViewDomain) loadMeetings();
      } else {
        Alert.alert(t("error"), t("meeting_error_db"));
      }
    } catch (e: any) {
      Alert.alert(t("error"), `${t("meeting_error_system")}: ${e.message}`);
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert(t("meeting_cancel_title"), t("meeting_cancel_confirm"), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("meeting_delete_btn"),
        style: "destructive",
        onPress: async () => {
          await db.deleteMeeting(id);
          loadMeetings();
        },
      },
    ]);
  };

  const joinMeeting = (meeting: any) => {
    router.push({
      pathname: "/screens/ActiveCallScreen",
      params: { callId: meeting.call_id, callType: meeting.type },
    });
  };

  const MeetingCard = ({ item }: { item: any }) => {
    const startTime = new Date(item.start_time);
    const now = new Date();
    const canJoin = now >= new Date(startTime.getTime() - 10 * 60000);
    const dateStr = startTime.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
    const timeStr = startTime.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      timeZoneName: "short",
    });
    const [expanded, setExpanded] = useState(false);
    const hasLongDesc = item.description && item.description.length > 80;
    let icon: any = "video";
    if (item.type === "audio") icon = "microphone";
    if (item.type === "livestream") icon = "broadcast";

    return (
      <Card
        style={{
          margin: 10,
          backgroundColor: "white",
          maxWidth: 800,
          alignSelf: "center",
          width: "95%",
        }}
      >
        <Card.Title
          title={item.title}
          subtitle={`${dateStr} @ ${timeStr}`}
          subtitleStyle={{ fontWeight: "600", color: theme.colors.primary }}
          left={(props) => (
            <MaterialCommunityIcons
              {...props}
              name={icon}
              size={24}
              color={theme.colors.primary}
            />
          )}
          right={(props) =>
            user?.role === "admin" ? (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  marginRight: 10,
                }}
              >
                <IconButton
                  icon="pencil"
                  iconColor="gray"
                  onPress={() => openEditDialog(item)}
                />
                <IconButton
                  icon="close-circle-outline"
                  iconColor="red"
                  onPress={() => handleDelete(item.id)}
                />
              </View>
            ) : null
          }
        />
        <Card.Content>
          <View
            style={{
              flexDirection: "row",
              gap: 10,
              alignItems: "center",
              marginBottom: 10,
            }}
          >
            <Chip icon="clock-outline" compact>
              {item.type.toUpperCase()}
            </Chip>
            {user?.role === "admin" && (
              <Chip icon="account-group" compact>
                {availableDomains.find((d) => d.value === item.domain)?.label ||
                  item.domain}
              </Chip>
            )}
          </View>
          {item.description ? (
            <View>
              <Text
                variant="bodyMedium"
                numberOfLines={expanded ? undefined : 2}
                style={{ color: "#444" }}
              >
                {item.description}
              </Text>
              {hasLongDesc && (
                <TouchableOpacity
                  onPress={() => setExpanded(!expanded)}
                  style={{ marginTop: 5 }}
                >
                  <Text
                    style={{ color: theme.colors.primary, fontWeight: "bold" }}
                  >
                    {expanded ? t("read_less") : t("read_more")}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ) : null}
        </Card.Content>
        <Card.Actions style={{ marginTop: 5 }}>
          <Button
            mode="contained"
            disabled={!canJoin}
            onPress={() => joinMeeting(item)}
            style={{ width: "100%" }}
          >
            {canJoin
              ? t("meeting_join_now")
              : `${t("meeting_starts_at")} ${startTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}
          </Button>
        </Card.Actions>
      </Card>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#f5f5f5" }}>
      <Appbar.Header>
        <Appbar.BackAction onPress={handleBack} />
        <Appbar.Content title={t("meeting_screen_title")} />
        {user?.role === "admin" && (
          <Appbar.Action
            icon="filter-variant"
            onPress={() => {
              if (availableDomains.length === 0) return;
              const currentIndex = availableDomains.findIndex(
                (d) => d.value === currentViewDomain,
              );
              const nextIndex = (currentIndex + 1) % availableDomains.length;
              setCurrentViewDomain(availableDomains[nextIndex].value);
            }}
          />
        )}
      </Appbar.Header>

      <FlatList
        data={meetings}
        renderItem={({ item }) => <MeetingCard item={item} />}
        keyExtractor={(item: any) => item.id}
        refreshing={loading}
        onRefresh={loadMeetings}
        contentContainerStyle={{ paddingBottom: 80 }}
        ListEmptyComponent={
          <View style={{ padding: 40, alignItems: "center" }}>
            <Text variant="titleMedium" style={{ color: "gray" }}>
              {t("meeting_no_meetings")}
            </Text>
          </View>
        }
      />

      {user?.role === "admin" && (
        <FAB
          icon="plus"
          label={t("meeting_schedule_fab")}
          style={{
            position: "absolute",
            margin: 16,
            right: 0,
            bottom: 0,
            backgroundColor: theme.colors.primary,
          }}
          onPress={openCreateDialog}
        />
      )}

      {/* --- UPDATED DIALOG WITH RESPONSIVE STYLE & NEW DATE PICKER --- */}
      <Portal>
        <Dialog
          visible={visible}
          onDismiss={() => setVisible(false)}
          style={dialogStyle}
        >
          <Dialog.Title>
            {editingId
              ? t("meeting_dialog_edit_title")
              : t("meeting_dialog_create_title")}
          </Dialog.Title>
          <Dialog.ScrollArea>
            <ScrollView contentContainerStyle={{ paddingVertical: 10 }}>
              {/* Domain Selector Chips */}
              <Text
                variant="bodyMedium"
                style={{ marginBottom: 8, fontWeight: "bold" }}
              >
                {t("meeting_dialog_for_group")}
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: 8,
                  marginBottom: 20,
                }}
              >
                {availableDomains.map((d) => (
                  <Chip
                    key={d.value}
                    selected={targetDomain === d.value}
                    showSelectedOverlay
                    onPress={() => setTargetDomain(d.value)}
                  >
                    {d.label}
                  </Chip>
                ))}
              </View>

              {/* Form Fields */}
              <TextInput
                label={t("meeting_dialog_input_title")}
                value={title}
                onChangeText={setTitle}
                mode="outlined"
                style={{ marginBottom: 15 }}
              />

              <TextInput
                label="Description"
                value={description}
                onChangeText={setDescription}
                mode="outlined"
                multiline
                numberOfLines={3}
                style={{ marginBottom: 15, maxHeight: 100 }}
                render={(props) => (
                  <NativeTextInput
                    {...props}
                    style={[
                      props.style,
                      {
                        paddingTop: 8,
                        paddingBottom: 8,
                        textAlignVertical: "top",
                      },
                    ]}
                  />
                )}
              />

              <SegmentedButtons
                value={type}
                onValueChange={setType}
                buttons={[
                  {
                    value: "video",
                    label: t("meeting_dialog_type_video"),
                    icon: "video",
                  },
                  {
                    value: "audio",
                    label: t("meeting_dialog_type_audio"),
                    icon: "microphone",
                  },
                  {
                    value: "livestream",
                    label: t("meeting_dialog_type_stream"),
                    icon: "broadcast",
                  },
                ]}
                style={{ marginBottom: 20 }}
                theme={{
                  colors: {
                    secondaryContainer: theme.colors.primary, // Background when selected (Blue)
                    onSecondaryContainer: "white", // Text/Icon when selected (White)
                  },
                }}
              />

              {/* UPDATED DATE/TIME SECTION */}
              <View style={{ gap: 10 }}>
                <PlatformDatePicker
                  label={t("date")}
                  value={date}
                  mode="date"
                  onChange={setDate}
                />
                <PlatformDatePicker
                  label={t("time")}
                  value={date}
                  mode="time"
                  onChange={setDate}
                />
              </View>
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setVisible(false)}>
              {t("meeting_dialog_btn_cancel")}
            </Button>
            <Button onPress={handleSave} mode="contained">
              {editingId
                ? t("meeting_dialog_btn_save")
                : t("meeting_dialog_btn_confirm")}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}
