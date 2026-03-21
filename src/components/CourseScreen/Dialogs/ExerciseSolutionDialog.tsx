import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import React, { useEffect, useState } from "react";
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

export default function ExerciseSolutionDialog(props: any) {
  const {
    visible,
    onDismiss,
    activeExercise,
    onSaveSolution,
    onDeleteSolution,
    isUploading,
    uploadProgress,
    t,
    theme,
    dialogStyle,
  } = props;

  // State for the list of solution items
  const [items, setItems] = useState<any[]>([]);

  // Date States
  const [availableDate, setAvailableDate] = useState(new Date());
  const [enableExpiry, setEnableExpiry] = useState(false);
  const [expiryDate, setExpiryDate] = useState(new Date());

  useEffect(() => {
    if (activeExercise && activeExercise.deadline && visible) {
      const deadline = new Date(activeExercise.deadline);
      setAvailableDate(new Date(deadline.getTime() + 60 * 60 * 1000)); // Default: 1 hour after deadline
      setEnableExpiry(false);
      setExpiryDate(new Date(deadline.getTime() + 7 * 24 * 60 * 60 * 1000)); // Default expiry: 7 days later

      // Load existing items if they exist
      if (
        activeExercise.solution_type === "mixed" &&
        activeExercise.solution_content
      ) {
        try {
          const parsed = JSON.parse(activeExercise.solution_content);
          setItems(
            Array.isArray(parsed)
              ? parsed.map((p) => ({ ...p, isExisting: true }))
              : [],
          );
        } catch (e) {
          setItems([]);
        }
      } else {
        setItems([]);
      }

      if (activeExercise.solution_available_at)
        setAvailableDate(new Date(activeExercise.solution_available_at));
      if (activeExercise.solution_expires_at) {
        setEnableExpiry(true);
        setExpiryDate(new Date(activeExercise.solution_expires_at));
      }
    }
  }, [activeExercise, visible]);

  const addTextItem = () => {
    setItems([
      ...items,
      {
        id: Date.now().toString(),
        type: "text",
        content: "",
        isExisting: false,
      },
    ]);
  };

  const handleDeleteConfirm = () => {
    Alert.alert(
      t("confirm_delete") || "Confirm Delete",
      t("delete_solution_warning") ||
        "Are you sure? This will permanently remove all solution files and text.",
      [
        { text: t("cancel"), style: "cancel" },
        {
          text: t("delete"),
          style: "destructive",
          onPress: () => onDeleteSolution(activeExercise.id),
        },
      ],
    );
  };
  const pickFiles = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ["*/*"],
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (!result.canceled && result.assets) {
      const newFiles = result.assets.map((a) => {
        let t = "file";
        const mime = a.mimeType?.toLowerCase() || "";
        const name = a.name.toLowerCase();
        if (mime.includes("pdf") || name.endsWith(".pdf")) t = "pdf";
        else if (mime.includes("image") || name.match(/\.(jpg|jpeg|png|gif)$/))
          t = "image";
        else if (mime.includes("video") || name.match(/\.(mp4|mov)$/))
          t = "video";
        else if (mime.includes("audio") || name.match(/\.(mp3|ogg|wav)$/))
          t = "audio";

        return {
          id: Date.now().toString() + Math.random(),
          type: t,
          uri: a.uri,
          name: a.name,
          isExisting: false,
        };
      });
      setItems([...items, ...newFiles]);
    }
  };

  const updateTextItem = (index: number, text: string) => {
    const updated = [...items];
    updated[index].content = text;
    setItems(updated);
  };

  const removeItem = (index: number) => {
    const updated = [...items];
    updated.splice(index, 1);
    setItems(updated);
  };

  const handleSave = () => {
    if (!activeExercise) return;
    const deadline = new Date(activeExercise.deadline);
    if (availableDate <= deadline) {
      Alert.alert(t("error") || "Error", t("error_date_a"));
      return;
    }
    if (enableExpiry && expiryDate <= availableDate) {
      Alert.alert(t("error") || "Error", t("error_date_c"));
      return;
    }
    if (items.length === 0) {
      Alert.alert(t("error") || "Error", t("error_none"));
      return;
    }

    onSaveSolution(items, availableDate, enableExpiry ? expiryDate : null);
  };

  if (!activeExercise) return null;

  return (
    <Portal>
      <Dialog
        visible={visible}
        onDismiss={() => {
          if (!isUploading) onDismiss();
        }}
        style={dialogStyle}
      >
        <Dialog.Title>
          {activeExercise.solution_type
            ? t("solution_edit")
            : t("solution_update")}
        </Dialog.Title>
        <Dialog.ScrollArea
          style={{ maxHeight: Dimensions.get("window").height * 0.7 }}
        >
          <ScrollView contentContainerStyle={{ padding: 20 }}>
            <View style={{ flexDirection: "row", gap: 10, marginBottom: 20 }}>
              <Button
                mode="outlined"
                icon="text-box-plus"
                onPress={addTextItem}
                disabled={isUploading}
                style={{ flex: 1 }}
              >
                {t("add_text")}
              </Button>
              <Button
                mode="outlined"
                icon="file-plus"
                onPress={pickFiles}
                disabled={isUploading}
                style={{ flex: 1 }}
              >
                {t("add_files_sol")}
              </Button>
            </View>

            {/* ITEMS LIST */}
            {items.map((item, index) => (
              <Surface
                key={item.id}
                style={{
                  padding: 10,
                  marginBottom: 10,
                  borderRadius: 8,
                  backgroundColor: item.type === "text" ? "#fff" : "#f5f5f5",
                  borderWidth: 1,
                  borderColor: "#e0e0e0",
                }}
                elevation={0}
              >
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: item.type === "text" ? 10 : 0,
                  }}
                >
                  <Text
                    style={{ fontWeight: "bold", color: theme.colors.primary }}
                  >
                    <MaterialCommunityIcons
                      name={
                        item.type === "text"
                          ? "format-text"
                          : item.type === "pdf"
                            ? "file-pdf-box"
                            : item.type === "video"
                              ? "video"
                              : "file"
                      }
                      size={16}
                    />{" "}
                    {item.type === "text"
                      ? t("text_block")
                      : item.name || item.title}
                  </Text>
                  <IconButton
                    icon="close-circle"
                    size={20}
                    iconColor="red"
                    onPress={() => removeItem(index)}
                    disabled={isUploading}
                    style={{ margin: 0 }}
                  />
                </View>
                {item.type === "text" && (
                  <TextInput
                    mode="outlined"
                    multiline
                    numberOfLines={4}
                    placeholder={t("type_sol_here")}
                    value={item.content}
                    onChangeText={(txt) => updateTextItem(index, txt)}
                    disabled={isUploading}
                  />
                )}
              </Surface>
            ))}

            <Divider style={{ marginVertical: 20 }} />

            {/* DATES */}
            <View style={{ gap: 10 }}>
              <Text variant="titleSmall" style={{ fontWeight: "bold" }}>
                {t("avaliable_from")}
              </Text>
              <PlatformDatePicker
                label={t("date")}
                value={availableDate}
                mode="date"
                onChange={setAvailableDate}
              />
              <PlatformDatePicker
                label={t("time")}
                value={availableDate}
                mode="time"
                onChange={setAvailableDate}
              />

              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginTop: 15,
                  marginBottom: 5,
                }}
              >
                <Text
                  variant="titleSmall"
                  style={{
                    fontWeight: "bold",
                    color: enableExpiry ? theme.colors.error : "gray",
                  }}
                >
                  {t("set_closure_date")}
                </Text>
                <Switch
                  value={enableExpiry}
                  onValueChange={setEnableExpiry}
                  color={theme.colors.error}
                />
              </View>

              {enableExpiry && (
                <Surface
                  style={{
                    padding: 10,
                    backgroundColor: "#fff5f5",
                    borderRadius: 8,
                    borderColor: "#ffebee",
                    borderWidth: 1,
                  }}
                  elevation={0}
                >
                  <PlatformDatePicker
                    label={t("closure_date")}
                    value={expiryDate}
                    mode="date"
                    onChange={setExpiryDate}
                  />
                  <PlatformDatePicker
                    label={t("closure_time")}
                    value={expiryDate}
                    mode="time"
                    onChange={setExpiryDate}
                  />
                </Surface>
              )}
            </View>

            {isUploading && (
              <View style={{ marginTop: 20 }}>
                <Text style={{ textAlign: "center", marginBottom: 5 }}>
                  {t("processing")} {(uploadProgress * 100).toFixed(0)}%
                </Text>
                <ProgressBar
                  progress={uploadProgress}
                  color={theme.colors.primary}
                  style={{ height: 8, borderRadius: 4 }}
                />
              </View>
            )}
          </ScrollView>
        </Dialog.ScrollArea>
        <Dialog.Actions>
          {activeExercise.solution_type && (
            <Button
              onPress={handleDeleteConfirm}
              disabled={isUploading}
              textColor="red"
              style={{ marginRight: "auto" }} // Pushes it to the left side
              icon="delete"
            >
              {t("delete")}
            </Button>
          )}
          <Button onPress={onDismiss} disabled={isUploading}>
            {t("cancel")}
          </Button>
          <Button
            mode="contained"
            onPress={handleSave}
            disabled={isUploading}
            loading={isUploading}
          >
            {t("save")}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

// Quick helper import at the top of the file
import { Dimensions } from "react-native";

import { Divider } from "react-native-paper";

