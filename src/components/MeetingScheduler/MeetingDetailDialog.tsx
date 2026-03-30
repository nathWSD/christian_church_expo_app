// MeetingDetailDialog.tsx
import PlatformDatePicker from "@/src/components/CourseScreen/PlatformDatePicker";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import React, { useEffect, useState } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import {
  Button,
  Dialog,
  IconButton,
  Surface,
  Text,
  useTheme,
} from "react-native-paper";
import RenderCourseLinkText from "../RenderCourseLinkText";
import { CustomAlert as Alert } from "../ui/CustomAlert";

type DbStatus = "scheduled" | "active" | "ended";

interface MeetingDetailDialogProps {
  visible: boolean;
  onDismiss: () => void;
  meeting: any;
  user: any;
  t: any;
  now: Date;
  onEdit: (m: any) => void;
  onDelete: (id: string) => void;
  onStatusUpdate: (
    id: string,
    status: DbStatus,
    title: string,
  ) => void | Promise<void>;
  onUpdateExpiry: (id: string, newDate: Date) => void;
  onEndMeeting: (id: string, title: string) => void;
  onManualSync: (m: any) => void;
  onPlayRecording: (m: any) => void;
  onJoin: (m: any) => void;
  loadingResource: boolean;
  isSyncing: boolean;
}

export const MeetingDetailDialog = ({
  visible,
  onDismiss,
  meeting,
  user,
  t,
  now,
  onEdit,
  onDelete,
  onStatusUpdate,
  onUpdateExpiry, // <-- DESTRUCTURED
  onEndMeeting,
  onPlayRecording,
  onJoin,
  loadingResource,
}: MeetingDetailDialogProps) => {
  const theme = useTheme();
  const { height } = useWindowDimensions();

  // Local state for the expiry picker
  const [localExpiry, setLocalExpiry] = useState<Date>(new Date());
  const [isSavingExpiry, setIsSavingExpiry] = useState(false);

  useEffect(() => {
    if (meeting?.valid_until) {
      setLocalExpiry(new Date(meeting.valid_until));
    } else {
      setLocalExpiry(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)); // Default +3 days if not set yet
    }
  }, [meeting]);

  if (!meeting) return null;

  const start = new Date(meeting.start_time);
  const isAdmin = user?.role === "admin";
  const status = meeting.status || "scheduled";
  const isLive = status === "active";
  const isEnded = status === "ended";
  const hasRecording = Boolean(meeting.recording_url);
  const canStart = (start.getTime() - now.getTime()) / 60000 <= 15;

  const isExpired = meeting.valid_until
    ? new Date(meeting.valid_until) < now
    : false;

  const handleSaveExpiry = async () => {
    setIsSavingExpiry(true);
    await onUpdateExpiry(meeting.id, localExpiry);
    setIsSavingExpiry(false);
  };

  const copyReference = async () => {
    const cleanTitle = meeting.title.replace(/ /g, "_");
    // Format: app-link:meeting:domain:id:title
    const ref = `app-link:meeting:${meeting.domain}:${meeting.id}:${cleanTitle}`;
    await Clipboard.setStringAsync(ref);
    Alert.alert(t("success"), t("reference_copied") || "Reference copied!");
  };

  return (
    <Dialog
      visible={visible}
      onDismiss={onDismiss}
      style={{
        width: "90%",
        maxWidth: 500,
        alignSelf: "center",
        maxHeight: "90%",
      }}
    >
      <View style={{ maxHeight: height * 0.85, flexShrink: 1 }}>
        <Dialog.Title
          style={{
            borderBottomWidth: 1,
            borderBottomColor: "#eee",
            paddingBottom: 15,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <MaterialCommunityIcons
              name={meeting.type === "audio" ? "microphone" : "video"}
              size={28}
              color={theme.colors.primary}
            />
            <Text
              variant="headlineSmall"
              style={{ flex: 1, fontWeight: "bold" }}
              numberOfLines={2}
            >
              {meeting.title}
            </Text>
            <IconButton
              icon="share-variant"
              size={24}
              onPress={copyReference}
              iconColor={theme.colors.primary}
            />
          </View>
        </Dialog.Title>

        <Dialog.ScrollArea style={{ paddingHorizontal: 0, flexShrink: 1 }}>
          <ScrollView
            contentContainerStyle={{
              paddingHorizontal: 24,
              paddingVertical: 20,
            }}
          >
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
                  borderRadius: 8,
                  maxHeight: 200,
                  borderWidth: 1,
                  borderColor: "#eee",
                  overflow: "hidden",
                }}
                elevation={0}
              >
                <ScrollView
                  nestedScrollEnabled
                  persistentScrollbar
                  contentContainerStyle={{ padding: 12 }}
                >
                  <RenderCourseLinkText
                    text={meeting.description || t("no_description")}
                    theme={theme}
                    domain={meeting.domain}
                    onLinkPress={onDismiss}
                  />
                </ScrollView>
              </Surface>
            </View>
          </ScrollView>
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
          {isEnded && !isExpired && hasRecording && (
            <Button
              mode="contained"
              icon="play-circle"
              loading={loadingResource}
              onPress={() => onPlayRecording(meeting)}
            >
              {t("view_video_meeting") || "View Video Meeting"}
            </Button>
          )}

          {isEnded && !isExpired && !hasRecording && (
            <Button
              mode="contained"
              disabled
              buttonColor="#e0e0e0"
              textColor="#757575"
            >
              {t("waiting_for_video") || "Waiting for video to be ready..."}
            </Button>
          )}

          {isEnded && isExpired && (
            <Button
              mode="contained"
              disabled
              buttonColor="#ffebee"
              textColor="#c62828"
              icon="close-circle-outline"
            >
              {t("video_deleted_expired") || "Video deleted (Not available)"}
            </Button>
          )}

          {!isEnded && isLive && (
            <Button
              mode="contained"
              icon="login"
              onPress={() => onJoin(meeting)}
            >
              {t("join_meeting")}
            </Button>
          )}

          {isAdmin && (
            <Surface
              style={{
                backgroundColor: "#fff3e0",
                padding: 12,
                borderRadius: 8,
              }}
              elevation={0}
            >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  marginBottom: 10,
                }}
              >
                <Text
                  variant="labelSmall"
                  style={{ color: "#f57c00", fontWeight: "bold" }}
                >
                  {t("host_controls")}
                </Text>
                <View style={{ flexDirection: "row" }}>
                  {!isEnded && (
                    <IconButton
                      icon="pencil"
                      size={20}
                      onPress={() => onEdit(meeting)}
                    />
                  )}
                  <IconButton
                    icon="delete"
                    size={20}
                    iconColor="red"
                    onPress={() => onDelete(meeting.id)}
                  />
                </View>
              </View>

              {/* --- NEW: ADMIN EXPIRY CONTROLS FOR ENDED MEETINGS --- */}
              {status === "ended" && !isExpired && (
                <View
                  style={{
                    marginBottom: 10,
                    backgroundColor: "#fff",
                    padding: 8,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: "#ffe0b2",
                  }}
                >
                  <Text
                    variant="labelSmall"
                    style={{ color: theme.colors.primary, marginBottom: 5 }}
                  >
                    {t("set_recording_expiry") || "Set Recording Expiry"}
                  </Text>
                  <PlatformDatePicker
                    label={t("expiry_date") || "Expiry Date"}
                    value={localExpiry}
                    mode="date"
                    onChange={setLocalExpiry}
                  />
                  <Button
                    mode="text"
                    onPress={handleSaveExpiry}
                    loading={isSavingExpiry}
                    disabled={isSavingExpiry}
                    style={{ marginTop: 5 }}
                  >
                    {t("update_expiry") || "Update Expiry Date"}
                  </Button>
                </View>
              )}
              {/* --------------------------------------------------- */}

              {status === "scheduled" && (
                <Button
                  mode="contained"
                  buttonColor={canStart ? "#2e7d32" : "#ccc"}
                  disabled={!canStart}
                  onPress={() =>
                    onStatusUpdate(meeting.id, "active", meeting.title)
                  }
                >
                  {canStart ? t("start_meeting") : t("too_early_to_start")}
                </Button>
              )}
              {status === "active" && (
                <Button
                  mode="contained"
                  buttonColor="#c62828"
                  onPress={() => onEndMeeting(meeting.id, meeting.title)}
                >
                  {t("end_meeting")}
                </Button>
              )}
            </Surface>
          )}
          <Button onPress={onDismiss} textColor="#666">
            {t("close")}
          </Button>
        </Dialog.Actions>
      </View>
    </Dialog>
  );
};
