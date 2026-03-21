import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { ScrollView, View } from "react-native";
import {
    Avatar,
    Button,
    Dialog,
    IconButton,
    List,
    Portal,
    ProgressBar,
    Surface,
    Text,
    TextInput,
} from "react-native-paper";

export default function AdminUploadDialog(props: any) {
  const {
    adminUploadDialog,
    setAdminUploadDialog,
    isUploading,
    userSearchQuery,
    handleUserSearch,
    userSearchResults,
    selectedStudentForUpload,
    setSelectedStudentForUpload,
    stagedFileForUpload,
    setStagedFileForUpload,
    progress,
    confirmUploadForStudent,
    pickFileForStudent,
    theme,
    t,
    dialogStyle,
  } = props;

  return (
    <Portal>
      <Dialog
        visible={adminUploadDialog}
        dismissable={!isUploading}
        onDismiss={() => {
          if (!isUploading) {
            setAdminUploadDialog(false);
            setStagedFileForUpload(null);
          }
        }}
        style={dialogStyle}
      >
        <Dialog.Title>{t("upload_for_student")}</Dialog.Title>
        <Dialog.ScrollArea>
          <ScrollView
            contentContainerStyle={{ paddingVertical: 10, minHeight: 250 }}
          >
            {!selectedStudentForUpload && (
              <>
                <TextInput
                  label={t("search_student")}
                  value={userSearchQuery}
                  onChangeText={handleUserSearch}
                  mode="outlined"
                  left={<TextInput.Icon icon="magnify" />}
                  placeholder="e.g. user1"
                />
                <View style={{ marginTop: 10 }}>
                  {userSearchResults.map(
                    (
                      u: any, //this is the user search result list which is a list of users
                    ) => (
                      <List.Item
                        key={u.user_id}
                        title={u.full_name}
                        description={`@${u.username}`}
                        left={(p) => (
                          <Avatar.Text
                            {...p}
                            size={40}
                            label={u.username.substring(0, 2).toUpperCase()}
                          />
                        )}
                        right={(p) => <List.Icon {...p} icon="chevron-right" />}
                        onPress={() => setSelectedStudentForUpload(u)}
                        style={{
                          backgroundColor: "#f5f5f5",
                          marginBottom: 5,
                          borderRadius: 8,
                        }}
                      />
                    ),
                  )}
                  {userSearchQuery.length > 0 &&
                    userSearchResults.length === 0 && (
                      <Text
                        style={{
                          textAlign: "center",
                          marginTop: 20,
                          color: "gray",
                        }}
                      >
                        {t("no_users_found")} "{userSearchQuery}"
                      </Text>
                    )}
                </View>
              </>
            )}
            {selectedStudentForUpload && (
              <View style={{ alignItems: "center", marginTop: 10 }}>
                {/* Student Card */}
                <Surface
                  style={{
                    padding: 15,
                    borderRadius: 10,
                    alignItems: "center",
                    width: "100%",
                    marginBottom: 20,
                    backgroundColor: theme.colors.elevation.level1,
                  }}
                  elevation={1}
                >
                  <Avatar.Text
                    size={50}
                    label={selectedStudentForUpload.username
                      .substring(0, 2)
                      .toUpperCase()}
                    style={{ backgroundColor: theme.colors.primary }}
                  />
                  <Text
                    variant="titleMedium"
                    style={{ marginTop: 10, fontWeight: "bold" }}
                  >
                    {selectedStudentForUpload.full_name}
                  </Text>
                  <Text style={{ color: "gray" }}>
                    @{selectedStudentForUpload.username}
                  </Text>
                </Surface>

                {/* FILE PREVIEW SECTION */}
                {stagedFileForUpload ? (
                  <View style={{ width: "100%", marginBottom: 20 }}>
                    <Text style={{ marginBottom: 5, fontWeight: "bold" }}>
                      {t("selected_file")}:
                    </Text>
                    <Surface
                      style={{
                        padding: 10,
                        borderRadius: 8,
                        flexDirection: "row",
                        alignItems: "center",
                        borderWidth: 1,
                        borderColor: theme.colors.primary,
                        backgroundColor: theme.colors.surface,
                      }}
                      elevation={2}
                    >
                      <MaterialCommunityIcons
                        name={
                          stagedFileForUpload.mimeType?.includes("pdf")
                            ? "file-pdf-box"
                            : "image"
                        }
                        size={30}
                        color={theme.colors.primary}
                      />
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text numberOfLines={1} style={{ fontWeight: "bold" }}>
                          {stagedFileForUpload.name}
                        </Text>
                        <Text variant="bodySmall" style={{ color: "gray" }}>
                          {(stagedFileForUpload.size / 1024).toFixed(1)} KB
                        </Text>
                      </View>
                      {!isUploading && (
                        <IconButton
                          icon="close"
                          iconColor="red"
                          onPress={() => setStagedFileForUpload(null)}
                        />
                      )}
                    </Surface>
                    {isUploading ? (
                      <View style={{ marginTop: 20 }}>
                        <Text
                          style={{
                            textAlign: "center",
                            marginBottom: 5,
                            fontSize: 12,
                          }}
                        >
                          {t("uploading_please_wait")}
                        </Text>
                        <ProgressBar
                          progress={progress}
                          color={theme.colors.primary}
                        />
                      </View>
                    ) : (
                      <Button
                        mode="contained"
                        icon="cloud-upload"
                        onPress={confirmUploadForStudent}
                        style={{ marginTop: 15 }}
                      >
                        {t("confirm_upload")}
                      </Button>
                    )}
                  </View>
                ) : (
                  /* NO FILE SELECTED YET */
                  <View style={{ width: "100%", gap: 10 }}>
                    <Button
                      mode="outlined"
                      icon="file-search"
                      contentStyle={{ height: 50 }}
                      onPress={pickFileForStudent} // Calls the picker only
                    >
                      {t("select_file_upload")}
                    </Button>
                  </View>
                )}

                {/* Change Student / Cancel Button */}
                {!isUploading && (
                  <Button
                    mode="text"
                    onPress={() => {
                      setSelectedStudentForUpload(null);
                      setStagedFileForUpload(null);
                    }}
                    textColor="gray"
                    style={{ marginTop: 10 }}
                  >
                    {t("change_student")}
                  </Button>
                )}
              </View>
            )}
          </ScrollView>
        </Dialog.ScrollArea>
        <Dialog.Actions>
          <Button
            onPress={() => {
              setAdminUploadDialog(false);
              setStagedFileForUpload(null);
            }}
            disabled={isUploading}
          >
            {t("close")}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
