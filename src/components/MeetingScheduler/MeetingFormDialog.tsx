import PlatformDatePicker from "@/src/components/CourseScreen/PlatformDatePicker";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { ScrollView, View } from "react-native";
import {
  Button,
  Dialog,
  SegmentedButtons,
  Surface,
  Text,
  TextInput,
  TouchableRipple,
  useTheme,
} from "react-native-paper";

interface MeetingFormProps {
  visible: boolean;
  onDismiss: () => void;
  onSave: () => void;
  isSaving: boolean;
  t: any;
  projects: any[];
  form: {
    title: string;
    setTitle: (v: string) => void;
    description: string;
    setDescription: (v: string) => void;
    type: string;
    setType: (v: string) => void;
    date: Date;
    setDate: (v: Date) => void;
    duration: string;
    setDuration: (v: string) => void;
    targetDomain: string;
    setTargetDomain: (v: string) => void;
  };
  editingId: string | null;
  projectSelectorVisible: boolean;
  setProjectSelectorVisible: (v: boolean) => void;
}

export const MeetingFormDialog = ({
  visible,
  onDismiss,
  onSave,
  isSaving,
  t,
  projects,
  form,
  editingId,
  projectSelectorVisible,
  setProjectSelectorVisible,
}: MeetingFormProps) => {
  const theme = useTheme();

  return (
    <Dialog
      visible={visible}
      onDismiss={onDismiss}
      style={{
        width: "90%",
        maxWidth: 500,
        alignSelf: "center",
        backgroundColor: theme.colors.elevation.level3,
      }}
    >
      <Dialog.Title style={{ fontWeight: "bold" }}>
        {editingId ? t("edit_meeting") : t("schedule_meeting")}
      </Dialog.Title>

      <Dialog.ScrollArea style={{ paddingHorizontal: 0 }}>
        {/* Main Scroll Container */}
        <ScrollView
          contentContainerStyle={{ paddingVertical: 15, paddingHorizontal: 20 }}
          keyboardShouldPersistTaps="handled"
          // Important: Disable scroll if dropdown is open to prevent weird offset on some browsers
          scrollEnabled={true}
        >
          {/* PROJECT SELECTOR CONTAINER */}
          <View style={{ marginBottom: 15, zIndex: 999, elevation: 5 }}>
            <Text
              variant="labelMedium"
              style={{
                marginBottom: 6,
                color: theme.colors.onSurfaceVariant,
                fontWeight: "bold",
              }}
            >
              {t("select_project") || "Select Project"}
            </Text>

            {/* The Trigger Button */}
            <TouchableRipple
              onPress={() => setProjectSelectorVisible(!projectSelectorVisible)}
              style={{
                borderWidth: 1,
                borderColor: projectSelectorVisible
                  ? theme.colors.primary
                  : theme.colors.outline,
                borderRadius: 4,
                backgroundColor: theme.colors.elevation.level1,
                paddingHorizontal: 16,
                paddingVertical: 14,
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <>
                <Text
                  style={{
                    color: form.targetDomain
                      ? theme.colors.onSurface
                      : theme.colors.onSurfaceVariant,
                    fontSize: 16,
                  }}
                >
                  {projects.find((p) => p.domain_slug === form.targetDomain)
                    ?.title || t("choose_project")}
                </Text>
                <MaterialCommunityIcons
                  name={projectSelectorVisible ? "chevron-up" : "chevron-down"}
                  size={24}
                  color={theme.colors.onSurfaceVariant}
                />
              </>
            </TouchableRipple>

            {/* THE OVERLAY (PROJECTING LIST) */}
            {projectSelectorVisible && (
              <Surface
                elevation={5}
                style={{
                  position: "absolute",
                  top: 75, // Sits exactly under the label + button
                  left: 0,
                  right: 0,
                  backgroundColor: theme.colors.elevation.level5,
                  borderRadius: 4,
                  maxHeight: 200,
                  zIndex: 1000,
                  borderWidth: 1,
                  borderColor: theme.colors.outlineVariant,
                  shadowColor: "#000",
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.3,
                  shadowRadius: 4.65,
                }}
              >
                <ScrollView
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                >
                  {projects.map((project, index) => {
                    const isSelected =
                      form.targetDomain === project.domain_slug;
                    return (
                      <TouchableRipple
                        key={project.id}
                        onPress={() => {
                          form.setTargetDomain(project.domain_slug);
                          setProjectSelectorVisible(false);
                        }}
                        style={{
                          paddingVertical: 14,
                          paddingHorizontal: 16,
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          backgroundColor: isSelected
                            ? theme.colors.primaryContainer
                            : "transparent",
                        }}
                      >
                        <>
                          <Text
                            style={{
                              color: isSelected
                                ? theme.colors.onPrimaryContainer
                                : theme.colors.onSurface,
                              fontWeight: isSelected ? "bold" : "normal",
                            }}
                          >
                            {project.title}
                          </Text>
                          {isSelected && (
                            <MaterialCommunityIcons
                              name="check"
                              size={20}
                              color={theme.colors.primary}
                            />
                          )}
                        </>
                      </TouchableRipple>
                    );
                  })}
                </ScrollView>
              </Surface>
            )}
          </View>

          {/* FORM FIELDS - These will now be covered by the dropdown overlay when open */}
          <TextInput
            label={t("title")}
            value={form.title}
            onChangeText={form.setTitle}
            mode="outlined"
            style={{ marginBottom: 15 }}
          />

          <TextInput
            label={t("description")}
            value={form.description}
            onChangeText={form.setDescription}
            mode="outlined"
            multiline
            numberOfLines={4}
            style={{ marginBottom: 15 }}
            contentStyle={{ textAlignVertical: "top" }}
          />

          <View style={{ flexDirection: "row", gap: 10, marginBottom: 15 }}>
            <View style={{ flex: 1 }}>
              <PlatformDatePicker
                label={t("date")}
                value={form.date}
                mode="date"
                onChange={form.setDate}
              />
            </View>
            <View style={{ flex: 1 }}>
              <PlatformDatePicker
                label={t("time")}
                value={form.date}
                mode="time"
                onChange={form.setDate}
              />
            </View>
          </View>

          <TextInput
            label={`${t("duration")} (min)`}
            value={form.duration}
            onChangeText={form.setDuration}
            mode="outlined"
            keyboardType="numeric"
            style={{ marginBottom: 20 }}
          />

          <Text
            variant="labelMedium"
            style={{ marginBottom: 8, color: theme.colors.onSurfaceVariant }}
          >
            {t("meeting_type") || "Meeting Type"}
          </Text>
          <SegmentedButtons
            value={form.type}
            onValueChange={form.setType}
            style={{ marginBottom: 10 }}
            buttons={[
              { value: "video", label: t("video"), icon: "video" },
              { value: "audio", label: t("audio"), icon: "microphone" },
              { value: "livestream", label: t("stream"), icon: "broadcast" },
            ]}
          />
        </ScrollView>
      </Dialog.ScrollArea>

      <Dialog.Actions style={{ padding: 15 }}>
        <Button onPress={onDismiss} disabled={isSaving}>
          {t("cancel")}
        </Button>
        <Button
          onPress={onSave}
          mode="contained"
          loading={isSaving}
          disabled={isSaving}
        >
          {t("save")}
        </Button>
      </Dialog.Actions>
    </Dialog>
  );
};
