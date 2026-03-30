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

    // Expiry Props
    enableExpiry,
    setEnableExpiry,
    expiryDate,
    setExpiryDate,

    // Visibility Props
    enableVisibility,
    setEnableVisibility,
    visibilityDate,
    setVisibilityDate,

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
  };

  const handleUpdateFileVisibleDate = (index: number, newDate: Date) => {
    const updated = [...tempFiles];
    updated[index].visibleFrom = newDate.toISOString();
    setTempFiles(updated);
  };

  const handleClearFileVisibleDate = (index: number) => {
    const updated = [...tempFiles];
    updated[index].visibleFrom = null;
    setTempFiles(updated);
  };

  const handleAddYouTube = () => {
    if (!ytUrl.trim() || !ytTitle.trim()) {
      Alert.alert(
        t("error") || "Error",
        t("title_url_required") || "Please provide both a Title and a URL.",
      );
      return;
    }
    const newYtFile = {
      uri: ytUrl.trim(),
      title: ytTitle.trim(),
      name: ytTitle.trim(),
      type: "youtube",
      isExisting: false,
      expiresAt: enableExpiry ? expiryDate.toISOString() : null,
      visibleFrom: enableVisibility ? visibilityDate.toISOString() : null,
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

            {/* --- GLOBAL VISIBILITY SETTINGS --- */}
            <Surface
              style={{
                padding: 10,
                borderRadius: 8,
                backgroundColor: theme.colors.elevation.level1,
                marginBottom: 10,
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
                    name={enableVisibility ? "eye-check" : "eye-off"}
                    size={24}
                    color={theme.colors.primary}
                    style={{ marginRight: 10 }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text variant="labelLarge">
                      {t("global_course_visibility") || "Global Visible From"}
                    </Text>
                    <Text variant="bodySmall" style={{ color: "gray" }}>
                      {enableVisibility
                        ? t("overrides_individual_files") ||
                          "Overrides individual file dates"
                        : t("use_individual_file_dates") ||
                          "Use individual file dates"}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={enableVisibility}
                  onValueChange={setEnableVisibility}
                  color={theme.colors.primary}
                />
              </View>

              {enableVisibility && (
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
                    label={t("visible_from_day") || "Visible From Day"}
                    value={visibilityDate}
                    mode="date"
                    onChange={setVisibilityDate}
                  />
                  <PlatformDatePicker
                    label={t("visible_at_time") || "Visible At Time"}
                    value={visibilityDate}
                    mode="time"
                    onChange={setVisibilityDate}
                  />
                </View>
              )}
            </Surface>

            {/* --- GLOBAL EXPIRY SETTINGS --- */}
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
                    name={enableExpiry ? "clock-alert" : "clock-outline"}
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

            {/* --- FILE LIST --- */}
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
                const hasIndividualExpiryDate = !!f.expiresAt;
                const hasIndividualVisibleDate = !!f.visibleFrom;
                const isExpanded = expandedFileIndex === i;

                let fileIcon = "file";
                if (f.type === "pdf") fileIcon = "file-pdf-box";
                else if (f.type === "video") fileIcon = "video";
                else if (f.type === "audio") fileIcon = "file-music";
                else if (f.type === "youtube") fileIcon = "youtube";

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

                        {/* Visibility Status Label */}
                        {enableVisibility ? (
                          <Text
                            style={{
                              fontSize: 11,
                              color: "gray",
                              marginTop: 2,
                            }}
                          >
                            {t("global_visibility_active") ||
                              "Global Visibility Active"}
                          </Text>
                        ) : hasIndividualVisibleDate ? (
                          <Text
                            style={{
                              fontSize: 11,
                              color: theme.colors.primary,
                              marginTop: 2,
                            }}
                          >
                            {t("visible_from") || "Visible From"}:{" "}
                            {new Date(f.visibleFrom).toLocaleString()}
                          </Text>
                        ) : (
                          <Text
                            style={{
                              fontSize: 11,
                              color: "green",
                              marginTop: 2,
                            }}
                          >
                            {t("visible_immediately") || "Visible Immediately"}
                          </Text>
                        )}

                        {/* Expiry Status Label */}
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
                        ) : hasIndividualExpiryDate ? (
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
                            {t("no_expiry") || "No Expiry"}
                          </Text>
                        )}
                      </View>

                      {(!enableExpiry || !enableVisibility) && (
                        <IconButton
                          icon={
                            hasIndividualExpiryDate || hasIndividualVisibleDate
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

                    {/* Expandable Date Pickers for Individual File */}
                    {isExpanded && (!enableExpiry || !enableVisibility) && (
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
                            marginBottom: 10,
                            color: theme.colors.primary,
                          }}
                        >
                          {t("date_settings_for") || "Date settings for"}:{" "}
                          {f.title}
                        </Text>

                        {!enableVisibility && (
                          <View style={{ marginBottom: 15 }}>
                            <Text
                              variant="bodySmall"
                              style={{ fontWeight: "bold", marginBottom: 5 }}
                            >
                              {t("visible_from") || "Visible From"}:
                            </Text>
                            <PlatformDatePicker
                              label={t("visible_from_day") || "Start Date"}
                              value={
                                f.visibleFrom
                                  ? new Date(f.visibleFrom)
                                  : new Date()
                              }
                              mode="date"
                              onChange={(date) =>
                                handleUpdateFileVisibleDate(i, date)
                              }
                            />
                            <PlatformDatePicker
                              label={t("visible_at_time") || "Start Time"}
                              value={
                                f.visibleFrom
                                  ? new Date(f.visibleFrom)
                                  : new Date()
                              }
                              mode="time"
                              onChange={(date) =>
                                handleUpdateFileVisibleDate(i, date)
                              }
                            />
                            {hasIndividualVisibleDate && (
                              <Button
                                mode="text"
                                textColor="red"
                                onPress={() => handleClearFileVisibleDate(i)}
                              >
                                {t("clear_start_date") ||
                                  "Clear Visibility Date"}
                              </Button>
                            )}
                          </View>
                        )}

                        {!enableExpiry && (
                          <View>
                            <Text
                              variant="bodySmall"
                              style={{ fontWeight: "bold", marginBottom: 5 }}
                            >
                              {t("expires_at") || "Expires At"}:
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
                            {hasIndividualExpiryDate && (
                              <Button
                                mode="text"
                                textColor="red"
                                onPress={() => handleClearFileDate(i)}
                              >
                                {t("clear_expiry_date") || "Clear Expiry Date"}
                              </Button>
                            )}
                          </View>
                        )}

                        <View
                          style={{
                            flexDirection: "row",
                            justifyContent: "flex-end",
                            marginTop: 10,
                          }}
                        >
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
