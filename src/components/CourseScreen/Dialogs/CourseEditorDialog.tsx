import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import {
  Button,
  Dialog,
  IconButton,
  Portal,
  ProgressBar,
  Surface,
  Switch,
  Text,
  TextInput,
} from "react-native-paper";
import { CustomAlert as Alert } from "../../ui/CustomAlert";
import PlatformDatePicker from "../PlatformDatePicker";

export default function CourseEditorDialog(props: any) {
  const {
    isDialogVisible,
    setDialogVisible,
    dialogStyle,
    isUploading,
    editingCourseName,
    newCourseName,
    setNewCourseName,
    enableExpiry,
    setEnableExpiry,
    expiryDate,
    setExpiryDate,
    tempFiles,
    setTempFiles,
    confirmRemoveFile,
    pickFiles,
    uploadStatus,
    progress,
    setDeleteCourseDialogVisible,
    handleSaveCourse,
    theme,
    t,
  } = props;

  const [expandedFileIndex, setExpandedFileIndex] = useState<number | null>(
    null,
  );

  // --- NEW: YouTube Input States ---
  const [ytUrl, setYtUrl] = useState("");
  const [ytTitle, setYtTitle] = useState("");

  const handleUpdateFileDate = (index: number, newDate: Date) => {
    const updated = [...tempFiles];
    updated[index].expiresAt = newDate.toISOString();
    setTempFiles(updated);
  };

  const handleClearFileDate = (index: number) => {
    const updated = [...tempFiles];
    updated[index].expiresAt = null;
    setTempFiles(updated);
    setExpandedFileIndex(null);
  };

  // --- NEW: Add YouTube Video to List ---
  const handleAddYouTube = () => {
    if (!ytUrl.trim() || !ytTitle.trim()) {
      Alert.alert(
        t("error") || "Error",
        t("name_required") || "Please provide both a Title and a URL.",
      );
      return;
    }
    const newYtFile = {
      uri: ytUrl.trim(),
      title: ytTitle.trim(),
      name: ytTitle.trim(),
      type: "youtube",
      isExisting: false,
      expiresAt: null,
    };
    setTempFiles([...tempFiles, newYtFile]);
    setYtUrl("");
    setYtTitle("");
  };

  return (
    <Portal>
      <Dialog
        visible={isDialogVisible}
        onDismiss={() => {
          if (!isUploading) setDialogVisible(false);
        }}
        style={dialogStyle}
      >
        <Dialog.Title>
          {editingCourseName ? t("edit_course") : t("new_course")}
        </Dialog.Title>

        <Dialog.ScrollArea style={{ paddingHorizontal: 0, maxHeight: 500 }}>
          <ScrollView
            contentContainerStyle={{
              paddingHorizontal: 24,
              paddingVertical: 10,
            }}
          >
            <TextInput
              label={t("course_name")}
              value={newCourseName}
              onChangeText={setNewCourseName}
              mode="outlined"
              disabled={isUploading}
              style={{ marginBottom: 15 }}
            />

            {/* GLOBAL EXPIRY SETTINGS (Same as before) */}
            <Surface
              style={{
                padding: 10,
                borderRadius: 8,
                backgroundColor: theme.colors.elevation.level1,
                marginBottom: 15,
              }}
              elevation={1}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    flex: 1,
                  }}
                >
                  <MaterialCommunityIcons
                    name={enableExpiry ? "clock-alert" : "eye"}
                    size={24}
                    color={theme.colors.primary}
                    style={{ marginRight: 10 }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text variant="labelLarge">
                      {t("global_course_expiry") || "Global Course Expiry"}
                    </Text>
                    <Text variant="bodySmall" style={{ color: "gray" }}>
                      {enableExpiry
                        ? t("overrides_individual_files") ||
                          "Overrides individual file dates"
                        : t("use_individual_file_dates") ||
                          "Use individual file dates"}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={enableExpiry}
                  onValueChange={setEnableExpiry}
                  color={theme.colors.primary}
                />
              </View>

              {enableExpiry && (
                <View
                  style={{
                    marginTop: 10,
                    paddingTop: 10,
                    borderTopWidth: 1,
                    borderColor: "#eee",
                    gap: 10,
                  }}
                >
                  <PlatformDatePicker
                    label={t("expires_on_day")}
                    value={expiryDate}
                    mode="date"
                    onChange={setExpiryDate}
                  />
                  <PlatformDatePicker
                    label={t("expires_at_time")}
                    value={expiryDate}
                    mode="time"
                    onChange={setExpiryDate}
                  />
                </View>
              )}
            </Surface>

            <Text variant="titleMedium" style={{ marginBottom: 5 }}>
              {t("files_to_upload")}:
            </Text>

            {/* FILE LIST */}
            <Surface
              style={{
                backgroundColor: "#f5f5f5",
                padding: 5,
                borderRadius: 5,
                marginBottom: 15,
              }}
              elevation={0}
            >
              {tempFiles.length === 0 && (
                <Text
                  style={{ color: "gray", padding: 20, textAlign: "center" }}
                >
                  {t("no_files_selected")}
                </Text>
              )}

              {tempFiles.map((f: any, i: number) => {
                const hasIndividualDate = !!f.expiresAt;
                const isExpanded = expandedFileIndex === i;

                // Determine icon based on type
                let fileIcon = "file";
                if (f.type === "pdf") fileIcon = "file-pdf-box";
                else if (f.type === "video") fileIcon = "video";
                else if (f.type === "audio") fileIcon = "file-music";
                else if (f.type === "youtube") fileIcon = "youtube"; // YouTube Icon

                return (
                  <View
                    key={i}
                    style={{
                      padding: 8,
                      borderBottomWidth: 1,
                      borderBottomColor: "#e0e0e0",
                      backgroundColor: "white",
                      marginBottom: 2,
                    }}
                  >
                    <View
                      style={{ flexDirection: "row", alignItems: "center" }}
                    >
                      <MaterialCommunityIcons
                        name={fileIcon as any}
                        size={24}
                        color={f.type === "youtube" ? "red" : "#555"}
                      />

                      <View
                        style={{
                          flex: 1,
                          marginLeft: 10,
                          justifyContent: "center",
                        }}
                      >
                        <Text
                          numberOfLines={1}
                          style={{ fontWeight: "500", fontSize: 14 }}
                        >
                          {f.title}
                        </Text>

                        {enableExpiry ? (
                          <Text
                            style={{
                              fontSize: 11,
                              color: "gray",
                              marginTop: 2,
                            }}
                          >
                            {t("global_expiry_active") ||
                              "Global Expiry Active"}
                          </Text>
                        ) : hasIndividualDate ? (
                          <Text
                            style={{
                              fontSize: 11,
                              color: "orange",
                              marginTop: 2,
                            }}
                          >
                            {t("expires")}:{" "}
                            {new Date(f.expiresAt).toLocaleString()}
                          </Text>
                        ) : (
                          <Text
                            style={{
                              fontSize: 11,
                              color: "green",
                              marginTop: 2,
                            }}
                          >
                            {t("visible_indefinitely")}
                          </Text>
                        )}
                      </View>

                      {!enableExpiry && (
                        <IconButton
                          icon={
                            hasIndividualDate
                              ? "calendar-edit"
                              : "calendar-plus"
                          }
                          size={20}
                          iconColor={theme.colors.primary}
                          onPress={() =>
                            setExpandedFileIndex(isExpanded ? null : i)
                          }
                          disabled={isUploading}
                        />
                      )}
                      <IconButton
                        icon="close-circle"
                        size={20}
                        iconColor="red"
                        onPress={() => confirmRemoveFile(i)}
                        disabled={isUploading}
                      />
                    </View>

                    {/* Expandable Date Picker */}
                    {isExpanded && !enableExpiry && (
                      <View
                        style={{
                          marginTop: 10,
                          padding: 10,
                          backgroundColor: "#fafafa",
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: "#eee",
                        }}
                      >
                        <Text
                          variant="labelMedium"
                          style={{
                            marginBottom: 5,
                            color: theme.colors.primary,
                          }}
                        >
                          {t("set_expiry_for") || "Set expiry for"}: {f.title}
                        </Text>
                        <PlatformDatePicker
                          label={t("expires_on_day")}
                          value={
                            f.expiresAt ? new Date(f.expiresAt) : new Date()
                          }
                          mode="date"
                          onChange={(date) => handleUpdateFileDate(i, date)}
                        />
                        <PlatformDatePicker
                          label={t("expires_at_time")}
                          value={
                            f.expiresAt ? new Date(f.expiresAt) : new Date()
                          }
                          mode="time"
                          onChange={(date) => handleUpdateFileDate(i, date)}
                        />
                        <View
                          style={{
                            flexDirection: "row",
                            justifyContent: "flex-end",
                            marginTop: 10,
                          }}
                        >
                          {hasIndividualDate && (
                            <Button
                              mode="text"
                              textColor="red"
                              onPress={() => handleClearFileDate(i)}
                            >
                              {t("clear_date") || "Clear Date"}
                            </Button>
                          )}
                          <Button
                            mode="contained"
                            onPress={() => setExpandedFileIndex(null)}
                          >
                            {t("done") || "Done"}
                          </Button>
                        </View>
                      </View>
                    )}
                  </View>
                );
              })}
            </Surface>

            {/* --- NEW: Add File & YouTube Action Buttons --- */}
            <View style={{ gap: 10 }}>
              <Button
                mode="outlined"
                icon="upload"
                onPress={pickFiles}
                disabled={isUploading}
              >
                {t("add_files_batch") || "Upload Files"}
              </Button>

              <Surface
                style={{
                  padding: 15,
                  borderRadius: 8,
                  backgroundColor: "#fefefe",
                  borderWidth: 1,
                  borderColor: "#ffebee",
                }}
                elevation={0}
              >
                <Text
                  variant="titleSmall"
                  style={{ color: "red", fontWeight: "bold", marginBottom: 10 }}
                >
                  <MaterialCommunityIcons name="youtube" size={16} />{" "}
                  {t("add_youtube_link") || "Add YouTube Link"}
                </Text>
                <TextInput
                  label={t("title")}
                  value={ytTitle}
                  onChangeText={setYtTitle}
                  mode="outlined"
                  dense
                  disabled={isUploading}
                  style={{ marginBottom: 10, backgroundColor: "white" }}
                />
                <TextInput
                  label={t("youtube_url") || "YouTube URL"}
                  value={ytUrl}
                  onChangeText={setYtUrl}
                  mode="outlined"
                  dense
                  disabled={isUploading}
                  placeholder="https://youtube.com/watch?v=..."
                  style={{ marginBottom: 10, backgroundColor: "white" }}
                />
                <Button
                  mode="contained"
                  buttonColor="red"
                  icon="plus"
                  onPress={handleAddYouTube}
                  disabled={isUploading || !ytUrl || !ytTitle}
                >
                  {t("add_video") || "Add Video"}
                </Button>
              </Surface>
            </View>

            {isUploading && (
              <View style={{ marginTop: 15 }}>
                <Text>{uploadStatus}</Text>
                <ProgressBar progress={progress} color={theme.colors.primary} />
              </View>
            )}
          </ScrollView>
        </Dialog.ScrollArea>

        <Dialog.Actions>
          {editingCourseName !== "" && (
            <Button
              onPress={() => setDeleteCourseDialogVisible(true)}
              textColor="red"
              disabled={isUploading}
            >
              {t("delete_course")}
            </Button>
          )}
          <Button
            onPress={() => setDialogVisible(false)}
            disabled={isUploading}
          >
            {t("cancel")}
          </Button>
          <Button onPress={handleSaveCourse} disabled={isUploading}>
            {t("save")}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
