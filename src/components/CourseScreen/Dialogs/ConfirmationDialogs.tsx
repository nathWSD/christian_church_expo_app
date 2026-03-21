import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { ActivityIndicator, View } from "react-native";
import {
    Avatar,
    Button,
    Dialog,
    Portal,
    Surface,
    Text,
} from "react-native-paper";

export default function ConfirmationDialogs(props: any) {
  const {
    deleteConfirmVisible,
    setDeleteConfirmVisible,
    fileToDeleteIndex,
    tempFiles,
    handleConfirmDeleteExisting,
    deleteCourseDialogVisible,
    setDeleteCourseDialogVisible,
    editingCourseName,
    handleDeleteCourseConfirm,
    deleteSubmissionDialogVisible,
    setDeleteSubmissionDialogVisible,
    submissionToDelete,
    executeDeleteSubmission,
    deleteExConfirmationVisible,
    setDeleteExConfirmationVisible,
    handleDeleteExerciseConfirm,
    isUploading,
    theme,
    t,
  } = props;

  return (
    <>
      {/* 1. Delete File from Course Temp List */}
      <Portal>
        <Dialog
          visible={deleteConfirmVisible}
          onDismiss={() => setDeleteConfirmVisible(false)}
          style={{ alignSelf: "center", maxWidth: 400, width: "90%" }}
        >
          <Dialog.Title>{t("delete_file")}</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">{t("are_you_sure")}</Text>
            {fileToDeleteIndex !== null && tempFiles[fileToDeleteIndex] && (
              <Text
                variant="bodySmall"
                style={{ marginTop: 10, fontStyle: "italic", color: "gray" }}
              >
                "{tempFiles[fileToDeleteIndex].title}"
              </Text>
            )}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDeleteConfirmVisible(false)}>
              {t("cancel")}
            </Button>
            <Button onPress={handleConfirmDeleteExisting} textColor="red">
              {t("delete")}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {/* 2. Delete Entire Course */}
      <Portal>
        <Dialog
          visible={deleteCourseDialogVisible}
          onDismiss={() => setDeleteCourseDialogVisible(false)}
          style={{ alignSelf: "center", maxWidth: 400, width: "90%" }}
        >
          <Dialog.Title style={{ color: "red" }}>
            {t("delete_course")}
          </Dialog.Title>
          <Dialog.Content>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginBottom: 10,
              }}
            >
              <MaterialCommunityIcons
                name="alert-circle"
                size={30}
                color="red"
                style={{ marginRight: 10 }}
              />
              <Text variant="titleMedium" style={{ fontWeight: "bold" }}>
                {editingCourseName}
              </Text>
            </View>
            <Text variant="bodyMedium">{t("delete_confirm_message")}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDeleteCourseDialogVisible(false)}>
              {t("cancel")}
            </Button>
            <Button
              mode="contained"
              buttonColor="red"
              onPress={handleDeleteCourseConfirm}
            >
              {t("confirm_delete")}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {/* 3. Delete Exercise Submission */}
      <Portal>
        <Dialog
          visible={deleteSubmissionDialogVisible}
          onDismiss={() => {
            if (!isUploading) {
              setDeleteSubmissionDialogVisible(false);
            }
          }}
          style={{ alignSelf: "center", maxWidth: 400, width: "90%" }}
        >
          <Dialog.Title style={{ color: "red" }}>
            {t("delete_submission")}
          </Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">{t("are_you_sure")}</Text>
            {submissionToDelete && (
              <Surface
                style={{
                  marginTop: 15,
                  padding: 10,
                  backgroundColor: "#f5f5f5",
                  borderRadius: 8,
                  flexDirection: "row",
                  alignItems: "center",
                }}
                elevation={0}
              >
                <Avatar.Icon
                  size={36}
                  icon={
                    submissionToDelete.file_type === "text"
                      ? "text-box"
                      : "file"
                  }
                  style={{ backgroundColor: "#e0e0e0", marginRight: 10 }}
                  color="#555"
                />
                <View style={{ flex: 1 }}>
                  <Text variant="bodySmall" style={{ fontWeight: "bold" }}>
                    {submissionToDelete.file_type === "text"
                      ? t("text_response")
                      : t("file_upload")}
                  </Text>
                  <Text variant="labelSmall" style={{ color: "gray" }}>
                    {new Date(submissionToDelete.submitted_at).toLocaleString()}
                  </Text>
                </View>
              </Surface>
            )}
            {isUploading && (
              <View style={{ marginTop: 20, alignItems: "center" }}>
                <ActivityIndicator color={theme.colors.error} />
                <Text style={{ marginTop: 5, fontSize: 12, color: "gray" }}>
                  {t("deleting") || "Deleting..."}
                </Text>
              </View>
            )}
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              onPress={() => setDeleteSubmissionDialogVisible(false)}
              disabled={isUploading}
            >
              {t("cancel")}
            </Button>
            <Button
              onPress={executeDeleteSubmission}
              loading={isUploading}
              disabled={isUploading}
              textColor="red"
            >
              {t("delete")}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {/* 4. Delete Exercise */}
      <Portal>
        <Dialog
          visible={deleteExConfirmationVisible}
          onDismiss={() => {
            if (!isUploading) setDeleteExConfirmationVisible(false);
          }}
          style={{ alignSelf: "center", maxWidth: 400, width: "90%" }}
        >
          <Dialog.Title style={{ color: "red" }}>
            {t("delete_exercise")}
          </Dialog.Title>
          <Dialog.Content>
            {isUploading ? (
              <View style={{ alignItems: "center", padding: 20 }}>
                <ActivityIndicator size="large" />
                <Text style={{ marginTop: 10 }}>{t("please_wait")}</Text>
              </View>
            ) : (
              <Text variant="bodyMedium">{t("are_you_sure")}</Text>
            )}
          </Dialog.Content>
          <Dialog.Actions>
            {!isUploading && (
              <Button onPress={() => setDeleteExConfirmationVisible(false)}>
                {t("cancel")}
              </Button>
            )}
            {!isUploading && (
              <Button
                mode="contained"
                buttonColor="red"
                onPress={handleDeleteExerciseConfirm}
                disabled={isUploading}
                loading={isUploading}
              >
                {t("delete")}
              </Button>
            )}
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}
