import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
import {
  Avatar,
  Badge,
  Button,
  Chip,
  Divider,
  IconButton,
  List,
  ProgressBar,
  SegmentedButtons,
  Surface,
  Text,
  TextInput,
  Tooltip,
} from "react-native-paper";
import RenderCourseLinkText from "../RenderCourseLinkText";

type MCIconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

export default function ExerciseDashboard(props: any) {
  const {
    activeExercise,
    submissions,
    user,
    theme,
    t,
    isUploading,
    uploadProgress,
    editingSubmissionId,
    submissionType,
    setSubmissionType,
    textSubmission,
    setTextSubmission,
    setEditingSubmissionId,
    handleSubmitTextSolution,
    handleSubmitSolution,
    isDescExpanded,
    setIsDescExpanded,
    openExerciseDialog,
    setDeleteExConfirmationVisible,
    setAdminUploadDialog,
    handleViewSubmission,
    handleEditText,
    handleDeleteSubmission,
    promptDeleteSubmission,
    setGradingMode,
    setBulkStudentId,
    setGrade,
    setFeedback,
    setGradingDialog,
    setSelectedSubmission,
    setSolutionDialogVisible,
    handleSolutionFileClick,
    domain,
    sessionLastSeen,
    viewedItems,
    markItemViewed,
  } = props;
  const [isLocalLoading, setIsLocalLoading] = useState(true);
  const viewed = viewedItems || new Set();

  useEffect(() => {
    setIsLocalLoading(true);
    const timer = setTimeout(() => {
      setIsLocalLoading(false);
    }, 400);

    return () => clearTimeout(timer);
  }, [activeExercise?.id]);

  const groupedSubmissions = useMemo(() => {
    const groups: Record<string, any[]> = {};
    submissions.forEach((sub: any) => {
      const name =
        sub.student_name || t("unknown_student") || "Unknown Student";
      if (!groups[name]) groups[name] = [];
      groups[name].push(sub);
    });
    return groups;
  }, [submissions, t]);

  const deadline = new Date(activeExercise.deadline);
  const now = new Date();

  const isExpired = now > deadline;
  const mySubmissions = submissions.filter(
    (s: any) => s.user_id === user?.user_id,
  );

  const hasBeenGraded = mySubmissions.some(
    (s: any) => s.grade !== null && s.grade !== undefined && s.grade !== "",
  );
  const isLocked = isExpired || hasBeenGraded;

  return (
    <ScrollView contentContainerStyle={{ padding: 20 }}>
      <Surface style={{ padding: 20, borderRadius: 10 }} elevation={2}>
        {/* --- HEADER --- */}
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <View style={{ flex: 1 }}>
            {/* UPDATED: USING CLICKABLE TEXT FOR TITLE */}
            <RenderCourseLinkText
              text={activeExercise.title || ""}
              theme={theme}
              domain={domain}
              variant="headlineMedium"
              style={{ fontWeight: "bold" }}
            />
            <Chip
              icon="clock-outline"
              style={{ alignSelf: "flex-start", marginVertical: 10 }}
              textStyle={{ color: isExpired ? "red" : "green" }}
            >
              {t("due")}: {deadline.toLocaleDateString()}{" "}
              {deadline.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </Chip>
            <Chip
              icon="star-circle-outline"
              style={{ backgroundColor: "#fff8e1" }}
            >
              {t("max_points") || "Max Points"}: {activeExercise.max_score}
            </Chip>
          </View>
          {user?.role === "admin" && (
            <View style={{ flexDirection: "row" }}>
              <Tooltip title={t("edit_exercise")}>
                <IconButton
                  icon="pencil"
                  mode="contained-tonal"
                  onPress={() => openExerciseDialog(activeExercise)}
                />
              </Tooltip>
              <Tooltip title={t("delete_exercise")}>
                <IconButton
                  icon="delete"
                  iconColor="red"
                  mode="contained-tonal"
                  onPress={() => setDeleteExConfirmationVisible(true)}
                />
              </Tooltip>
            </View>
          )}
        </View>

        {/* --- DESCRIPTION --- */}
        <View style={{ marginBottom: 20 }}>
          {/* UPDATED: USING CLICKABLE TEXT FOR DESCRIPTION */}
          <RenderCourseLinkText
            text={activeExercise.description || ""}
            theme={theme}
            domain={domain}
            variant="bodyLarge"
            numberOfLines={isDescExpanded ? undefined : 4}
            style={{ lineHeight: 22 }}
          />
          {activeExercise.description.length > 100 && (
            <TouchableOpacity
              onPress={() => setIsDescExpanded(!isDescExpanded)}
              style={{ marginTop: 5 }}
            >
              <Text style={{ color: theme.colors.primary, fontWeight: "bold" }}>
                {isDescExpanded ? t("read_less") : t("read_more")}
              </Text>
            </TouchableOpacity>
          )}
        </View>
        <Divider style={{ marginBottom: 20 }} />

        {/* ========================================== */}
        {/* STUDENT VIEW                               */}
        {/* ========================================== */}
        {user?.role !== "admin" && (
          <View style={{ marginTop: 10 }}>
            {isLocalLoading ? (
              <View style={{ padding: 30, alignItems: "center" }}>
                <ProgressBar
                  indeterminate
                  color={theme.colors.primary}
                  style={{ width: "100%", height: 2, borderRadius: 2 }}
                />
                <Text style={{ marginTop: 10, color: "gray", fontSize: 12 }}>
                  {t("loading") || "Syncing submission status..."}
                </Text>
              </View>
            ) : (
              <>
                {isUploading && (
                  <View style={{ marginBottom: 20 }}>
                    <Text
                      style={{
                        marginBottom: 5,
                        color: theme.colors.primary,
                        fontWeight: "bold",
                      }}
                    >
                      {editingSubmissionId
                        ? `${t("updating_answer")}... ${(uploadProgress * 100).toFixed(0)}%`
                        : `${t("uploading_file")}... ${(uploadProgress * 100).toFixed(0)}%`}
                    </Text>
                    <ProgressBar
                      progress={uploadProgress}
                      color={theme.colors.primary}
                      style={{ height: 8, borderRadius: 4 }}
                    />
                  </View>
                )}

                {!isLocked ? (
                  <Surface
                    style={{
                      padding: 15,
                      borderRadius: 8,
                      backgroundColor: "#f9f9f9",
                      marginBottom: 20,
                    }}
                    elevation={1}
                  >
                    <Text variant="titleMedium" style={{ marginBottom: 10 }}>
                      {editingSubmissionId
                        ? t("edit_your_response")
                        : t("add_submission")}
                    </Text>
                    <SegmentedButtons
                      value={submissionType}
                      onValueChange={(val) =>
                        setSubmissionType(val as "file" | "text")
                      }
                      buttons={[
                        {
                          value: "file",
                          label: t("file_upload"),
                          icon: "cloud-upload",
                          disabled: !!editingSubmissionId,
                        },
                        {
                          value: "text",
                          label: t("text_answer"),
                          icon: "text-box-outline",
                        },
                      ]}
                      style={{ marginBottom: 15 }}
                      density="small"
                    />
                    {submissionType === "text" ? (
                      <View>
                        <TextInput
                          mode="outlined"
                          multiline
                          numberOfLines={6}
                          placeholder={t("type_answer_placeholder")}
                          value={textSubmission}
                          onChangeText={setTextSubmission}
                          disabled={isUploading}
                          style={{
                            backgroundColor: "white",
                            marginBottom: 10,
                            minHeight: 100,
                          }}
                        />
                        <View style={{ flexDirection: "row", gap: 10 }}>
                          {editingSubmissionId && (
                            <Button
                              mode="outlined"
                              onPress={() => {
                                setEditingSubmissionId(null);
                                setTextSubmission("");
                              }}
                              disabled={isUploading}
                              style={{ flex: 1 }}
                            >
                              {t("cancel_edit")}
                            </Button>
                          )}
                          <Button
                            mode="contained"
                            icon={editingSubmissionId ? "content-save" : "send"}
                            onPress={handleSubmitTextSolution}
                            loading={isUploading}
                            disabled={isUploading || !textSubmission.trim()}
                            style={{ flex: 1 }}
                          >
                            {editingSubmissionId
                              ? t("save_changes")
                              : t("submit")}
                          </Button>
                        </View>
                      </View>
                    ) : (
                      <Button
                        mode="contained"
                        icon="cloud-upload"
                        onPress={handleSubmitSolution}
                        loading={isUploading}
                        disabled={isUploading}
                      >
                        {isUploading
                          ? t("please_wait")
                          : t("select_file_to_upload")}
                      </Button>
                    )}
                  </Surface>
                ) : (
                  <View
                    style={{
                      padding: 15,
                      backgroundColor: "#fff5f5",
                      borderRadius: 8,
                      marginBottom: 20,
                      borderWidth: 1,
                      borderColor: "#feb2b2",
                    }}
                  >
                    <Text
                      style={{
                        color: "#c53030",
                        textAlign: "center",
                        fontWeight: "bold",
                      }}
                    >
                      <MaterialCommunityIcons name="lock-outline" size={16} />{" "}
                      {hasBeenGraded
                        ? t("exercise_graded_locked") ||
                          "This exercise has been graded and can no longer be edited."
                        : t("submission_period_ended") ||
                          "Submission period ended"}
                    </Text>
                  </View>
                )}

                <Divider style={{ marginVertical: 15 }} />

                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 10,
                  }}
                >
                  <Text variant="titleMedium" style={{ fontWeight: "bold" }}>
                    {t("my_uploads")} ({mySubmissions.length})
                  </Text>
                </View>

                {mySubmissions.length === 0 ? (
                  <Text
                    style={{
                      fontStyle: "italic",
                      color: "gray",
                      padding: 20,
                      textAlign: "center",
                    }}
                  >
                    {t("no_files_uploaded_yet")}
                  </Text>
                ) : (
                  mySubmissions.map((sub: any) => {
                    const hasNewGrade =
                      sub.grade !== null &&
                      sub.grade !== undefined &&
                      sub.updated_at &&
                      sessionLastSeen &&
                      new Date(sub.updated_at) > new Date(sessionLastSeen) &&
                      !viewed.has(sub.id);
                    return (
                      <Surface
                        key={sub.id}
                        style={{
                          marginBottom: 10,
                          borderRadius: 8,
                          backgroundColor: "white",
                          overflow: "hidden",
                        }}
                        elevation={1}
                      >
                        <List.Item
                          onPress={() => {
                            if (markItemViewed) markItemViewed(sub.id);
                            handleViewSubmission(sub);
                          }}
                          title={
                            <View
                              style={{
                                flexDirection: "row",
                                alignItems: "center",
                              }}
                            >
                              <Text
                                style={{
                                  fontWeight: hasNewGrade ? "bold" : "normal",
                                }}
                              >
                                {sub.file_type === "text"
                                  ? t("text_response")
                                  : sub.file_type.toUpperCase()}
                              </Text>
                              {hasNewGrade && (
                                <Badge
                                  size={16}
                                  style={{
                                    backgroundColor: "red",
                                    marginLeft: 8,
                                  }}
                                >
                                  {t("new_grade")}
                                </Badge>
                              )}
                            </View>
                          }
                          description={`${new Date(sub.submitted_at).toLocaleString()}`}
                          left={(p) => (
                            <Avatar.Icon
                              {...p}
                              size={40}
                              icon={
                                sub.file_type === "text"
                                  ? "text-box"
                                  : sub.file_type === "pdf"
                                    ? "file-pdf-box"
                                    : sub.file_type === "video"
                                      ? "video"
                                      : sub.file_type === "audio"
                                        ? "microphone"
                                        : "image"
                              }
                              style={{
                                backgroundColor: sub.grade
                                  ? "#e6fffa"
                                  : "#f0f0f0",
                              }}
                              color={sub.grade ? "green" : theme.colors.primary}
                            />
                          )}
                          right={() => (
                            <View
                              style={{
                                flexDirection: "row",
                                alignItems: "center",
                              }}
                            >
                              {sub.grade !== null &&
                                sub.grade !== undefined && (
                                  <View style={{ marginRight: 10 }}>
                                    <Text
                                      style={{
                                        color: "green",
                                        fontWeight: "bold",
                                        fontSize: 16,
                                      }}
                                    >
                                      {sub.grade} / {activeExercise.max_score}
                                    </Text>
                                  </View>
                                )}
                              {sub.file_type === "text" && !isLocked && (
                                <Tooltip title={t("edit_text")}>
                                  <IconButton
                                    icon="pencil"
                                    size={20}
                                    onPress={() => handleEditText(sub)}
                                  />
                                </Tooltip>
                              )}
                              {!isLocked && (
                                <Tooltip title={t("delete_file")}>
                                  <IconButton
                                    icon="delete"
                                    iconColor="red"
                                    size={20}
                                    onPress={() => handleDeleteSubmission(sub)}
                                  />
                                </Tooltip>
                              )}
                            </View>
                          )}
                        />
                        {sub.feedback && (
                          <View
                            style={{
                              padding: 12,
                              backgroundColor: "#f0fdf4",
                              borderTopWidth: 1,
                              borderColor: "#c6f6d5",
                            }}
                          >
                            <View
                              style={{
                                flexDirection: "row",
                                alignItems: "center",
                                marginBottom: 4,
                              }}
                            >
                              <MaterialCommunityIcons
                                name="comment-quote"
                                size={16}
                                color="#276749"
                                style={{ marginRight: 6 }}
                              />
                              <Text
                                style={{
                                  fontWeight: "bold",
                                  fontSize: 12,
                                  color: "#276749",
                                }}
                              >
                                {t("teacher_feedback")}:
                              </Text>
                            </View>
                            <Text
                              style={{
                                fontSize: 14,
                                color: "#2f855a",
                                lineHeight: 20,
                              }}
                            >
                              {sub.feedback}
                            </Text>
                          </View>
                        )}
                      </Surface>
                    );
                  })
                )}
              </>
            )}
          </View>
        )}

        {/* ========================================== */}
        {/* ADMIN VIEW                                 */}
        {/* ========================================== */}
        {user?.role === "admin" && (
          <>
            <Button
              mode="outlined"
              icon="account-plus"
              onPress={() => setAdminUploadDialog(true)}
              style={{ marginTop: 10 }}
            >
              {t("upload_for_student")}
            </Button>
            <Divider style={{ marginVertical: 20 }} />

            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 10,
              }}
            >
              <Text variant="titleMedium">
                {t("student_submissions")} (
                {Object.keys(groupedSubmissions).length})
              </Text>
            </View>

            {Object.keys(groupedSubmissions).length === 0 && (
              <Text style={{ fontStyle: "italic", color: "gray" }}>
                {t("no_submissions_yet")}
              </Text>
            )}

            {Object.keys(groupedSubmissions).map((studentName) => {
              const studentSubs = groupedSubmissions[studentName];
              studentSubs.sort(
                (a: any, b: any) =>
                  new Date(b.submitted_at).getTime() -
                  new Date(a.submitted_at).getTime(),
              );
              const studentId = studentSubs[0]?.user_id;

              const totalSubs = studentSubs.length;
              const gradedSubmissions = studentSubs.filter(
                (s: any) =>
                  s.grade !== null && s.grade !== undefined && s.grade !== "",
              );
              const gradedSubsCount = gradedSubmissions.length;
              const gradingPct =
                totalSubs > 0 ? (gradedSubsCount / totalSubs) * 100 : 0;

              const totalScore = gradedSubmissions.reduce(
                (sum: number, sub: any) => sum + Number(sub.grade),
                0,
              );

              let progressColor = theme.colors.error;
              if (gradingPct === 100) progressColor = "green";
              else if (gradingPct >= 50) progressColor = "orange";

              return (
                <List.Accordion
                  key={studentName}
                  title={studentName}
                  description={
                    <View style={{ flexDirection: "column", marginTop: 4 }}>
                      <Text style={{ fontSize: 12, color: "gray" }}>
                        {totalSubs} {t("files")} •{" "}
                        <Text
                          style={{ color: progressColor, fontWeight: "bold" }}
                        >
                          {t("graded")}: {gradedSubsCount}/{totalSubs} (
                          {Math.round(gradingPct)}%)
                        </Text>
                      </Text>

                      {gradedSubsCount > 0 && (
                        <Text
                          style={{
                            fontSize: 12,
                            color: theme.colors.primary,
                            marginTop: 2,
                            fontWeight: "bold",
                          }}
                        >
                          {t("current_score")} {totalScore} /{" "}
                          {activeExercise.max_score}
                        </Text>
                      )}
                    </View>
                  }
                  left={(p) => (
                    <Avatar.Text
                      {...p}
                      size={40}
                      label={studentName.substring(0, 2).toUpperCase()}
                      style={{ backgroundColor: theme.colors.primaryContainer }}
                    />
                  )}
                  style={{
                    backgroundColor: "white",
                    borderBottomWidth: 1,
                    borderColor: "#eee",
                  }}
                >
                  <View
                    style={{
                      padding: 10,
                      backgroundColor: "#f0f0f0",
                      alignItems: "flex-start",
                    }}
                  >
                    <Button
                      mode="outlined"
                      icon="star"
                      onPress={() => {
                        setGradingMode("bulk");
                        setBulkStudentId(studentId);
                        setGrade(0);
                        setFeedback("");
                        setGradingDialog(true);
                      }}
                    >
                      {t("give_general_grade_to_all")}
                    </Button>
                  </View>

                  {studentSubs.map((sub: any) => (
                    <View
                      key={sub.id}
                      style={{
                        paddingLeft: 10,
                        backgroundColor: "#f9f9f9",
                        borderBottomWidth: 1,
                        borderColor: "white",
                      }}
                    >
                      <List.Item
                        onPress={() => handleViewSubmission(sub)}
                        title={
                          sub.grade !== null && sub.grade !== undefined
                            ? `${t("grade")}: ${sub.grade} / ${activeExercise.max_score}`
                            : t("not_graded")
                        }
                        description={`${new Date(sub.submitted_at).toLocaleDateString()} • ${sub.file_type?.toUpperCase()}`}
                        left={(p) => (
                          <List.Icon
                            {...p}
                            icon={
                              sub.grade !== null && sub.grade !== undefined
                                ? "check-circle"
                                : "clock-outline"
                            }
                            color={
                              sub.grade !== null && sub.grade !== undefined
                                ? "green"
                                : "orange"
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
                            <Tooltip
                              title={
                                sub.grade !== null && sub.grade !== undefined
                                  ? t("edit_grade")
                                  : t("grade_submission")
                              }
                            >
                              <IconButton
                                icon="pencil"
                                size={20}
                                mode={
                                  sub.grade !== null && sub.grade !== undefined
                                    ? "contained-tonal"
                                    : "contained"
                                }
                                containerColor={
                                  sub.grade !== null && sub.grade !== undefined
                                    ? undefined
                                    : theme.colors.primaryContainer
                                }
                                onPress={() => {
                                  setGradingMode("single");
                                  setSelectedSubmission(sub);
                                  setGrade(sub.grade || "");
                                  setFeedback(sub.feedback || "");
                                  setGradingDialog(true);
                                }}
                              />
                            </Tooltip>
                            <Tooltip title={t("delete_file") || "Delete File"}>
                              <IconButton
                                icon="delete"
                                size={20}
                                iconColor="red"
                                onPress={() => promptDeleteSubmission(sub)}
                              />
                            </Tooltip>
                          </View>
                        )}
                      />
                      {sub.feedback && (
                        <Text
                          style={{
                            marginLeft: 65,
                            marginBottom: 10,
                            fontSize: 12,
                            color: "gray",
                            fontStyle: "italic",
                          }}
                        >
                          💬 "{sub.feedback}"
                        </Text>
                      )}
                    </View>
                  ))}
                </List.Accordion>
              );
            })}
          </>
        )}

        {/* ========================================== */}
        {/* --- SOLUTION SECTION ---                   */}
        {/* ========================================== */}
        {activeExercise.solution_type === "mixed" &&
          activeExercise.solution_content && (
            <Surface
              style={{
                padding: 15,
                borderRadius: 8,
                backgroundColor: "#e6fffa",
                marginBottom: 20,
                marginTop: 20,
                borderWidth: 1,
                borderColor: "#b2f5ea",
              }}
              elevation={0}
            >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 15,
                }}
              >
                <Text
                  variant="titleMedium"
                  style={{ fontWeight: "bold", color: "#234e52" }}
                >
                  <MaterialCommunityIcons name="lightbulb-on" size={20} />{" "}
                  {t("exercise_solution") || "Exercise Solution"}
                </Text>
              </View>

              {(() => {
                const isAdmin = user?.role === "admin";
                const availDate = new Date(
                  activeExercise.solution_available_at,
                );
                const expDate = activeExercise.solution_expires_at
                  ? new Date(activeExercise.solution_expires_at)
                  : null;
                const isAvailable = now >= availDate;
                const isExpired = expDate && now > expDate;

                const hasSubmitted = mySubmissions.length > 0;

                let excludedUsersList: any[] = [];
                try {
                  if (typeof activeExercise.excluded_users === "string") {
                    excludedUsersList = JSON.parse(
                      activeExercise.excluded_users,
                    );
                  } else if (Array.isArray(activeExercise.excluded_users)) {
                    excludedUsersList = activeExercise.excluded_users;
                  }
                } catch (e) {}

                const isSpecificallyExcluded = excludedUsersList.some(
                  (u) => u.user_id === user?.user_id,
                );
                const isExcludedByNonSubmission =
                  activeExercise.exclude_non_submitters && !hasSubmitted;

                const hasAccessRight =
                  isAdmin ||
                  (!isSpecificallyExcluded && !isExcludedByNonSubmission);

                if (!hasAccessRight) {
                  return (
                    <View
                      style={{
                        backgroundColor: "#fff5f5",
                        padding: 15,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: "#fed7d7",
                      }}
                    >
                      <Text
                        style={{
                          color: "#c53030",
                          fontWeight: "bold",
                          fontSize: 15,
                        }}
                      >
                        <MaterialCommunityIcons name="shield-lock" size={18} />{" "}
                        {t("access_denied") || "Access Denied"}
                      </Text>
                      <Text
                        style={{
                          color: "#9b2c2c",
                          marginTop: 5,
                          lineHeight: 20,
                        }}
                      >
                        {isExcludedByNonSubmission
                          ? t("must_submit_to_view") ||
                            "You must submit your exercise to unlock the solution."
                          : t("instructor_restricted") ||
                            "The instructor has restricted your access to this solution."}
                      </Text>
                    </View>
                  );
                }

                if (!isAdmin && !isAvailable) {
                  return (
                    <View
                      style={{
                        backgroundColor: "#ebf8ff",
                        padding: 15,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: "#bee3f8",
                      }}
                    >
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          marginBottom: 5,
                        }}
                      >
                        <MaterialCommunityIcons
                          name="clock-fast"
                          size={20}
                          color="#2b6cb0"
                        />
                        <Text
                          style={{
                            color: "#2b6cb0",
                            fontWeight: "bold",
                            fontSize: 16,
                            marginLeft: 8,
                          }}
                        >
                          {t("solution_uploaded") || "Solution Uploaded"}
                        </Text>
                      </View>
                      <Text style={{ color: "#2c5282", lineHeight: 22 }}>
                        {t("solution_pending_message") ||
                          "The teacher has uploaded a solution. It will be available from"}
                        :{" "}
                        <Text style={{ fontWeight: "bold" }}>
                          {availDate.toLocaleDateString()}{" "}
                          {availDate.toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </Text>
                        .
                      </Text>
                    </View>
                  );
                }

                if (!isAdmin && isExpired) {
                  return (
                    <View
                      style={{
                        backgroundColor: "#fff5f5",
                        padding: 15,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: "#fed7d7",
                      }}
                    >
                      <Text style={{ color: "#c53030", fontWeight: "bold" }}>
                        <MaterialCommunityIcons
                          name="clock-alert-outline"
                          size={16}
                        />{" "}
                        {t("sol_period_end")}
                      </Text>
                      <Text style={{ color: "#9b2c2c", marginTop: 5 }}>
                        {t("sol_close_on")} {expDate.toLocaleString()}.
                      </Text>
                    </View>
                  );
                }

                let items = [];
                try {
                  items = JSON.parse(activeExercise.solution_content);
                } catch (e) {}

                return (
                  <View>
                    <View
                      style={{
                        backgroundColor: "rgba(255,255,255,0.6)",
                        padding: 8,
                        borderRadius: 6,
                        marginBottom: 15,
                      }}
                    >
                      <Text variant="labelSmall" style={{ color: "#285e61" }}>
                        {t("available_from")} {availDate.toLocaleString()}
                      </Text>
                      {expDate && (
                        <Text variant="labelSmall" style={{ color: "#c53030" }}>
                          {t("close_on")} {expDate.toLocaleString()}
                        </Text>
                      )}
                    </View>

                    {items.map((item: any, i: number) => {
                      if (item.type === "text") {
                        return (
                          <View
                            key={i}
                            style={{
                              backgroundColor: "rgba(255,255,255,0.9)",
                              padding: 12,
                              borderRadius: 8,
                              marginBottom: 10,
                            }}
                          >
                            {/* ALREADY USES OUR CLICKABLE TEXT EXTENSION */}
                            <RenderCourseLinkText
                              text={item.content}
                              theme={theme}
                              domain={domain}
                            />
                          </View>
                        );
                      } else {
                        return (
                          <List.Item
                            key={i}
                            title={item.title || item.name}
                            description={item.type.toUpperCase()}
                            onPress={() => handleSolutionFileClick(item)}
                            left={(p) => (
                              <List.Icon
                                {...p}
                                icon={
                                  item.type === "pdf"
                                    ? "file-pdf-box"
                                    : item.type === "video"
                                      ? "video"
                                      : "file"
                                }
                                color="#319795"
                              />
                            )}
                            right={(p) => (
                              <List.Icon
                                {...p}
                                icon="open-in-new"
                                color="gray"
                              />
                            )}
                            style={{
                              backgroundColor: "white",
                              borderRadius: 8,
                              marginBottom: 5,
                              borderWidth: 1,
                              borderColor: "#eee",
                            }}
                          />
                        );
                      }
                    })}
                  </View>
                );
              })()}
            </Surface>
          )}

        {/* --- ADMIN ACTIONS --- */}
        {user?.role === "admin" && (
          <Button
            mode="outlined"
            icon="lightbulb-outline"
            onPress={() => setSolutionDialogVisible(true)}
            style={{ marginBottom: 20 }}
          >
            {activeExercise.solution_type
              ? t("solution_edit")
              : t("solution_update")}
          </Button>
        )}
      </Surface>
    </ScrollView>
  );
}
