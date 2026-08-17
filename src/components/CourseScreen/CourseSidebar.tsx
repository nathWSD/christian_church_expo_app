import { db } from "@/src/data_base/supabaseClient";
import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import {
  Appbar,
  Badge,
  Button,
  IconButton,
  List,
  SegmentedButtons,
  Surface,
  Text,
  Tooltip,
} from "react-native-paper";
import { CustomAlert as Alert } from "../ui/CustomAlert";
import MarkFileDialog from "./Dialogs/MarkFileDialog";

export default function CourseSidebar(props: any) {
  const [markDialogVisible, setMarkDialogVisible] = useState(false);
  const [selectedFileForMarking, setSelectedFileForMarking] = useState(null);
  const [markingType, setMarkingType] = useState<"course" | "exercise">(
    "course",
  );

  const {
    isDrawerOpen,
    setDrawerOpen,
    isDesktop,
    title,
    sidebarMode,
    switchSidebarMode,
    courses,
    selectedCourse,
    toggleCourseAccordion,
    user,
    openEditor,
    handleResourceSelect,
    openExerciseDialog,
    exercises,
    handleExerciseClick,
    theme,
    t,
    domain,
    fetchCourses,
    handleReorderCourse,
    handleReorderExercise,
    loadExercisesForCourse,
    sessionLastSeen,
    viewedItems,
  } = props;

  if (!isDrawerOpen) return null;

  const openMarkingMenu = (file: any, type: "course" | "exercise") => {
    setSelectedFileForMarking(file);
    setMarkingType(type);
    setMarkDialogVisible(true);
  };
  const viewed = viewedItems || new Set();

  return (
    <Surface
      style={{
        borderRightWidth: 1,
        borderColor: "#ddd",
        height: "100%",
        width: isDesktop ? 300 : "100%",
      }}
      elevation={2}
    >
      <Appbar.Header
        style={{ height: 40, backgroundColor: theme.colors.surface }}
      >
        {!isDesktop && (
          <Appbar.BackAction onPress={() => setDrawerOpen(false)} />
        )}
        <Appbar.Content title={title} titleStyle={{ fontSize: 16 }} />
      </Appbar.Header>

      <View style={{ padding: 10 }}>
        <SegmentedButtons
          value={sidebarMode}
          onValueChange={switchSidebarMode}
          buttons={[
            { value: "files", label: t("materials"), icon: "book" },
            {
              value: "exercises",
              label: t("exercises"),
              icon: "clipboard-list",
            },
          ]}
        />
      </View>

      <ScrollView>
        {Object.keys(courses).map((courseName, index, array) => {
          const isFirst = index === 0;
          const isLast = index === array.length - 1;
          const currentFolderId = courses[courseName][0]?.folder_id; // Get the ID from the first file in this course

          return (
            <List.Accordion
              key={courseName}
              // 2. Added Tooltip for the Course Folder Name
              title={
                <Tooltip title={courseName}>
                  <Text style={{ fontWeight: "bold" }}>{courseName}</Text>
                </Tooltip>
              }
              expanded={selectedCourse === courseName}
              onPress={() => toggleCourseAccordion(courseName)}
              left={(p) => <List.Icon {...p} icon="folder" />}
            >
              {sidebarMode === "files" ? (
                <View>
                  {user?.role === "admin" && (
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "center",
                        paddingRight: 10,
                        backgroundColor: "#f9f9f9",
                        borderBottomWidth: 1,
                        borderColor: "#eee",
                      }}
                    >
                      <Button
                        mode="text"
                        icon="pencil"
                        onPress={() => openEditor(courseName)}
                      >
                        {t("edit_course")}
                      </Button>

                      <View style={{ flexDirection: "row" }}>
                        <IconButton
                          icon="arrow-up"
                          size={20}
                          iconColor={isFirst ? "#ccc" : theme.colors.primary}
                          disabled={isFirst}
                          onPress={() => handleReorderCourse(courseName, "up")}
                        />
                        <IconButton
                          icon="arrow-down"
                          size={20}
                          iconColor={isLast ? "#ccc" : theme.colors.primary}
                          disabled={isLast}
                          onPress={() =>
                            handleReorderCourse(courseName, "down")
                          }
                        />
                      </View>
                    </View>
                  )}

                  {courses[courseName].map((res: any) => {
                    const now = new Date();
                    const expiryDate = res.expires_at
                      ? new Date(res.expires_at)
                      : null;
                    const isExpired = expiryDate && expiryDate < now;
                    const isAdmin = user?.role === "admin";

                    // --- NEW: Calculate if File is unseen ---
                    const isAuthor = res.admin_user_id === user?.user_id;
                    const isNewFile =
                      !isAuthor && // 🛑 Do NOT show "new" to the person who uploaded it
                      sessionLastSeen &&
                      res.created_at &&
                      new Date(res.created_at) > new Date(sessionLastSeen) &&
                      !viewed.has(res.id);

                    return (
                      // 3. Wrap file item in Tooltip
                      <Tooltip title={res.title} key={res.id}>
                        <List.Item
                          title={
                            <View
                              style={{
                                flexDirection: "row",
                                alignItems: "center",
                                flexWrap: "wrap",
                              }}
                            >
                              <Text
                                style={
                                  isExpired
                                    ? {
                                        color: "gray",
                                        textDecorationLine: "line-through",
                                        fontStyle: "italic",
                                      }
                                    : {}
                                }
                              >
                                {res.title}
                              </Text>
                              {isNewFile && (
                                <Badge
                                  size={16}
                                  style={{
                                    backgroundColor: "red",
                                    marginLeft: 8,
                                    alignSelf: "center",
                                  }}
                                >
                                  {t("new")}
                                </Badge>
                              )}
                            </View>
                          }
                          style={[
                            isExpired ? { opacity: 0.7 } : {},
                            res.highlight_color
                              ? {
                                  backgroundColor: res.highlight_color,
                                  borderRadius: 8,
                                  marginHorizontal: 8,
                                  marginVertical: 2,
                                }
                              : {},
                          ]}
                          titleStyle={
                            isExpired
                              ? {
                                  color: "gray",
                                  textDecorationLine: "line-through",
                                  fontStyle: "italic",
                                }
                              : {}
                          }
                          description={
                            isExpired
                              ? `${t("expired")} ${expiryDate?.toLocaleDateString()}`
                              : expiryDate
                                ? `${t("expires")}: ${expiryDate.toLocaleDateString()}`
                                : res.type
                          }
                          descriptionStyle={
                            isExpired
                              ? { color: "red", fontSize: 12 }
                              : expiryDate
                                ? { color: "orange", fontSize: 11 }
                                : { color: "gray", fontSize: 12 }
                          }
                          onPress={() => {
                            if (isExpired && !isAdmin) {
                              Alert.alert(
                                t("expired"),
                                t("content_has_expired_message"),
                              );
                              return;
                            }
                            handleResourceSelect(res);
                          }}
                          left={(p) => (
                            <List.Icon
                              {...p}
                              icon={
                                isExpired
                                  ? "lock-clock"
                                  : res.type === "pdf"
                                    ? "file-pdf-box"
                                    : res.type === "video"
                                      ? "video"
                                      : res.type === "youtube"
                                        ? "youtube"
                                        : "file-music"
                              }
                              color={
                                isExpired
                                  ? "gray"
                                  : res.type === "youtube"
                                    ? "red"
                                    : theme.colors.primary
                              }
                            />
                          )}
                          right={(p) => (
                            <View
                              style={{
                                flexDirection: "row",
                                alignItems: "center",
                              }}
                            >
                              {isExpired && !isAdmin && (
                                <List.Icon {...p} icon="cancel" color="red" />
                              )}
                              <IconButton
                                icon="dots-vertical"
                                size={20}
                                onPress={() => openMarkingMenu(res, "course")}
                              />
                            </View>
                          )}
                        />
                      </Tooltip>
                    );
                  })}
                </View>
              ) : (
                <View>
                  {user?.role === "admin" && (
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "center",
                        paddingRight: 10,
                        backgroundColor: "#f9f9f9",
                        borderBottomWidth: 1,
                        borderColor: "#eee",
                      }}
                    >
                      <Button
                        mode="text"
                        icon="plus"
                        onPress={() => {
                          if (!currentFolderId) {
                            Alert.alert("Notice", t("exercise_no_course"));
                            return;
                          }
                          openExerciseDialog(null, currentFolderId);
                        }}
                      >
                        {t("add_exercise")}
                      </Button>

                      <View style={{ flexDirection: "row" }}>
                        <IconButton
                          icon="arrow-up"
                          size={20}
                          iconColor={isFirst ? "#ccc" : theme.colors.primary}
                          disabled={isFirst}
                          onPress={() => handleReorderCourse(courseName, "up")}
                        />
                        <IconButton
                          icon="arrow-down"
                          size={20}
                          iconColor={isLast ? "#ccc" : theme.colors.primary}
                          disabled={isLast}
                          onPress={() =>
                            handleReorderCourse(courseName, "down")
                          }
                        />
                      </View>
                    </View>
                  )}

                  {exercises.length === 0 ? (
                    <Text
                      style={{
                        padding: 20,
                        textAlign: "center",
                        color: "gray",
                      }}
                    >
                      {t("no_exercises")}
                    </Text>
                  ) : (
                    exercises.map((ex: any) => {
                      const isExAuthor = ex.admin_user_id === user?.user_id;
                      const isNewExercise =
                        !isExAuthor && // 🛑 Do NOT show "new" to the person who created the exercise
                        sessionLastSeen &&
                        !viewed.has(ex.id) &&
                        ((ex.created_at &&
                          new Date(ex.created_at) >
                            new Date(sessionLastSeen)) ||
                          (ex.solution_available_at &&
                            new Date(ex.solution_available_at) >
                              new Date(sessionLastSeen)));
                      // 4. Wrap Exercise item in Tooltip
                      return (
                        <Tooltip title={ex.title} key={ex.id}>
                          <List.Item
                            title={
                              <View
                                style={{
                                  flexDirection: "row",
                                  alignItems: "center",
                                  flexWrap: "wrap",
                                }}
                              >
                                <Text>{ex.title}</Text>
                                {isNewExercise && (
                                  <Badge
                                    size={16}
                                    style={{
                                      backgroundColor: "red",
                                      marginLeft: 8,
                                      alignSelf: "center",
                                    }}
                                  >
                                    {t("new")}
                                  </Badge>
                                )}
                              </View>
                            }
                            description={`${t("due")}: ${new Date(ex.deadline).toLocaleDateString()}`}
                            style={[
                              ex.highlight_color
                                ? {
                                    backgroundColor: ex.highlight_color,
                                    borderRadius: 8,
                                    marginHorizontal: 8,
                                    marginVertical: 2,
                                  }
                                : {},
                            ]}
                            left={(p) => (
                              <List.Icon
                                {...p}
                                icon="clipboard-text"
                                color={theme.colors.primary}
                              />
                            )}
                            onPress={() => handleExerciseClick(ex)}
                            right={() => (
                              <IconButton
                                icon="dots-vertical"
                                size={20}
                                onPress={() => openMarkingMenu(ex, "exercise")}
                              />
                            )}
                          />
                        </Tooltip>
                      );
                    })
                  )}
                </View>
              )}
            </List.Accordion>
          );
        })}
        {user?.role === "admin" && sidebarMode === "files" && (
          <Button
            mode="contained"
            icon="plus"
            style={{ margin: 10 }}
            onPress={() => openEditor(null)}
          >
            {t("new_course")}
          </Button>
        )}
      </ScrollView>

      <MarkFileDialog
        visible={markDialogVisible}
        file={selectedFileForMarking}
        domain={domain}
        onDismiss={() => setMarkDialogVisible(false)}
        t={t}
        isAdmin={user?.role === "admin"}
        itemType={markingType}
        onMark={async (id: string, color: string | null) => {
          let success = false;
          if (markingType === "course") {
            success = await db.updateFileHighlight(id, color);
          } else {
            success = await db.updateExerciseHighlight(id, color);
          }

          if (success) {
            setMarkDialogVisible(false);
            if (markingType === "course") {
              fetchCourses();
            } else if (selectedCourse) {
              loadExercisesForCourse(selectedCourse);
            }
          }
        }}
      />
    </Surface>
  );
}
