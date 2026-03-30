import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
// 1. Import useWindowDimensions
import { ScrollView, View, useWindowDimensions } from "react-native";
import {
  Avatar,
  Button,
  Dialog,
  Divider,
  IconButton,
  List,
  Portal,
  ProgressBar,
  Searchbar,
  Surface,
  Text,
} from "react-native-paper";
import { db } from "../../../data_base/supabaseClient";

export default function StudentProgressDashboard(props: any) {
  const { visible, onDismiss, domain, user, theme, t, dialogStyle } = props;

  // 2. Get device screen dimensions
  const { height: screenHeight } = useWindowDimensions();

  const isAdmin = user?.role === "admin";

  const [viewMode, setViewMode] = useState<"list" | "detail">(
    isAdmin ? "list" : "detail",
  );
  const [searchQuery, setSearchQuery] = useState("");

  const [loading, setLoading] = useState(false);
  const [studentsData, setStudentsData] = useState<any[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [domainStats, setDomainStats] = useState<any>({
    totalMax: 0,
    totalExercises: 0,
  });

  useEffect(() => {
    if (visible) {
      fetchAndCalculateRankings();
      if (!isAdmin) {
        setViewMode("detail");
      } else {
        setViewMode("list");
        setSelectedStudent(null);
      }
    }
  }, [visible]);

  const fetchAndCalculateRankings = async () => {
    setLoading(true);
    try {
      const users = await db.getDomainUsersWithCerts(domain);
      const exercises = await db.getAllExercisesForDomain(domain);
      const exIds = exercises.map((e: any) => e.id);
      const allSubmissions = await db.getAllDomainSubmissions(exIds);

      let totalMaxDomainScore = 0;
      const coursesMap: Record<string, { maxScore: number; exercises: any[] }> =
        {};

      exercises.forEach((ex: any) => {
        totalMaxDomainScore += Number(ex.max_score || 0);
        const cName = ex.course_name || "Uncategorized";
        if (!coursesMap[cName])
          coursesMap[cName] = { maxScore: 0, exercises: [] };
        coursesMap[cName].maxScore += Number(ex.max_score || 0);
        coursesMap[cName].exercises.push(ex);
      });

      setDomainStats({
        totalMax: totalMaxDomainScore,
        totalExercises: exercises.length,
        coursesMap,
      });

      let mappedStudents = users.map((u: any) => {
        let totalScore = 0;
        let courseScores: Record<string, number> = {};
        let exerciseScores: Record<string, number> = {};

        // ADD THESE TWO TRACKERS
        let exerciseSubCount: Record<string, number> = {}; // Total entries
        let exerciseGradedCount: Record<string, number> = {}; // Entries with a grade

        Object.keys(coursesMap).forEach((c) => (courseScores[c] = 0));
        exercises.forEach((ex: any) => {
          exerciseScores[ex.id] = 0;
          exerciseSubCount[ex.id] = 0;
          exerciseGradedCount[ex.id] = 0;
        });

        const userSubs = allSubmissions.filter(
          (s: any) => s.user_id === u.user_id,
        );

        userSubs.forEach((sub: any) => {
          const ex = exercises.find((e: any) => e.id === sub.exercise_id);
          if (ex) {
            // 1. Mark that a submission exists
            exerciseSubCount[ex.id] += 1;

            // 2. Check if this specific entry is graded (not null/undefined)
            if (sub.grade !== null && sub.grade !== undefined) {
              exerciseGradedCount[ex.id] += 1;
              const grade = Number(sub.grade || 0);
              exerciseScores[ex.id] += grade;

              const cName = ex.course_name || "Uncategorized";
              courseScores[cName] += grade;
              totalScore += grade;
            }
          }
        });

        return {
          ...u,
          totalScore,
          courseScores,
          exerciseScores,
          exerciseSubCount, // Pass to UI
          exerciseGradedCount, // Pass to UI
          overallRank: 0,
          courseRanks: {} as Record<string, number>,
          exerciseRanks: {} as Record<string, number>,
        };
      });
      const assignRanks = (
        arr: any[],
        scoreExtractor: (item: any) => number,
        rankSetter: (item: any, rank: number | null) => void,
      ) => {
        arr.sort((a, b) => scoreExtractor(b) - scoreExtractor(a));

        let lastScore = -1;
        let lastRank = 0;

        for (let i = 0; i < arr.length; i++) {
          const score = scoreExtractor(arr[i]);
          if (score <= 0) {
            rankSetter(arr[i], null);
            continue;
          }
          if (score !== lastScore) {
            lastRank = i + 1;
            lastScore = score;
          }
          rankSetter(arr[i], lastRank);
        }
      };

      assignRanks(
        mappedStudents,
        (s) => s.totalScore,
        (s, r) => (s.overallRank = r),
      );

      Object.keys(coursesMap).forEach((cName) => {
        assignRanks(
          mappedStudents,
          (s) => s.courseScores[cName],
          (s, r) => (s.courseRanks[cName] = r),
        );
      });

      exercises.forEach((ex: any) => {
        assignRanks(
          mappedStudents,
          (s) => s.exerciseScores[ex.id],
          (s, r) => (s.exerciseRanks[ex.id] = r),
        );
      });

      mappedStudents.sort((a, b) => a.overallRank - b.overallRank);
      setStudentsData(mappedStudents);

      if (!isAdmin) {
        const me = mappedStudents.find((s: any) => s.user_id === user.user_id);
        setSelectedStudent(me);
      }
    } catch (e) {
      //console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const renderRankBadge = (
    rank: number | null,
    size: number = 24,
    fontSize: number = 12,
  ) => {
    if (rank === null || rank === undefined) {
      return (
        <View
          style={{
            backgroundColor: "#F7FAFC",
            borderRadius: size / 2,
            width: size,
            height: size,
            justifyContent: "center",
            alignItems: "center",
            borderWidth: 1,
            borderColor: "#E2E8F0",
          }}
        >
          <Text style={{ color: "#A0AEC0", fontWeight: "bold", fontSize }}>
            -
          </Text>
        </View>
      );
    }

    let color = "#4A5568";
    let bgColor = "#EDF2F7";
    let borderColor = "#CBD5E0";

    if (rank === 1) {
      color = "#975A16";
      bgColor = "#FEFCBF";
      borderColor = "#D69E2E";
    } else if (rank === 2) {
      color = "#4A5568";
      bgColor = "#E2E8F0";
      borderColor = "#A0AEC0";
    } else if (rank === 3) {
      color = "#7B341E";
      bgColor = "#FFFAF0";
      borderColor = "#DD6B20";
    }

    return (
      <View
        style={{
          backgroundColor: bgColor,
          borderRadius: size / 2,
          width: size,
          height: size,
          justifyContent: "center",
          alignItems: "center",
          borderWidth: 1,
          borderColor: borderColor,
        }}
      >
        <Text style={{ color: color, fontWeight: "bold", fontSize }}>
          #{rank}
        </Text>
      </View>
    );
  };

  const filteredStudents = studentsData.filter((s) =>
    s.full_name.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <Portal>
      <Dialog
        visible={visible}
        onDismiss={onDismiss}
        // Keep the maxHeight guardrail so it never exceeds the mobile screen
        style={[{ maxHeight: screenHeight * 0.85 }, dialogStyle]}
      >
        <Dialog.Title>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            {isAdmin && viewMode === "detail" && (
              <IconButton
                icon="arrow-left"
                onPress={() => setViewMode("list")}
                size={20}
              />
            )}
            <Text
              variant="headlineSmall"
              style={{ fontWeight: "bold", color: theme.colors.primary }}
            >
              <MaterialCommunityIcons name="trophy-outline" size={24} />{" "}
              {viewMode === "list"
                ? t("leaderboard") || "Student Leaderboard"
                : isAdmin
                  ? t("student_details") || "Student Details"
                  : t("my_progress") || "My Progress"}
            </Text>
          </View>
        </Dialog.Title>

        {/* FIX: Use Dialog.Content with flexShrink: 1 instead of ScrollArea */}
        <Dialog.Content style={{ paddingHorizontal: 0, flexShrink: 1 }}>
          {loading ? (
            <View style={{ padding: 40, alignItems: "center" }}>
              <ProgressBar
                indeterminate
                color={theme.colors.primary}
                style={{ width: 150, height: 4, borderRadius: 2 }}
              />
              <Text style={{ marginTop: 10, color: "gray" }}>
                {t("calculating_ranks") || "Calculating rankings and stats..."}
              </Text>
            </View>
          ) : viewMode === "list" && isAdmin ? (
            // CRITICAL: Wrapper needs flexShrink: 1
            <View style={{ flexShrink: 1 }}>
              {/* Static Header Elements (Searchbar & Overview) - Won't scroll away */}
              <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>
                <Searchbar
                  placeholder={t("search_students") || "Search students..."}
                  onChangeText={setSearchQuery}
                  value={searchQuery}
                  style={{
                    marginBottom: 15,
                    elevation: 0,
                    backgroundColor: "#f5f5f5",
                  }}
                />
                <Surface
                  style={{
                    padding: 10,
                    backgroundColor: "#e6fffa",
                    borderRadius: 8,
                    marginBottom: 5,
                  }}
                  elevation={0}
                >
                  <Text
                    style={{
                      color: "#234e52",
                      textAlign: "center",
                      fontWeight: "bold",
                    }}
                  >
                    {t("domain_overview") || "Domain Overview"}:{" "}
                    {studentsData.length} {t("students")} |{" "}
                    {domainStats.totalExercises} {t("exercises")}
                  </Text>
                </Surface>
              </View>

              {/* Scrollable List - CRITICAL: Needs flexShrink: 1 */}
              <ScrollView
                style={{ flexShrink: 1, paddingHorizontal: 20 }}
                contentContainerStyle={{ paddingBottom: 20 }}
              >
                {filteredStudents.map((s) => (
                  <Surface
                    key={s.user_id}
                    style={{
                      marginBottom: 8,
                      borderRadius: 8,
                      backgroundColor: "white",
                    }}
                    elevation={1}
                  >
                    <List.Item
                      title={s.full_name}
                      description={`${t("total_score") || "Total Score"}: ${s.totalScore} / ${domainStats.totalMax}`}
                      onPress={() => {
                        setSelectedStudent(s);
                        setViewMode("detail");
                      }}
                      left={(p) => (
                        <Avatar.Text
                          {...p}
                          size={40}
                          label={s.full_name.substring(0, 2).toUpperCase()}
                          style={{
                            backgroundColor: theme.colors.primaryContainer,
                          }}
                        />
                      )}
                      right={() => (
                        <View
                          style={{
                            justifyContent: "center",
                            alignItems: "center",
                            paddingRight: 10,
                          }}
                        >
                          {renderRankBadge(s.overallRank, 32, 14)}
                        </View>
                      )}
                    />
                  </Surface>
                ))}
              </ScrollView>
            </View>
          ) : selectedStudent ? (
            // Detail View - CRITICAL: Needs flexShrink: 1
            <ScrollView
              style={{ flexShrink: 1 }}
              contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
            >
              <Surface
                style={{
                  padding: 20,
                  borderRadius: 15,
                  backgroundColor: theme.colors.elevation.level2,
                  alignItems: "center",
                  marginBottom: 20,
                }}
                elevation={2}
              >
                <Avatar.Text
                  size={70}
                  label={selectedStudent.full_name
                    .substring(0, 2)
                    .toUpperCase()}
                  style={{
                    backgroundColor: theme.colors.primary,
                    marginBottom: 10,
                  }}
                />
                <Text
                  variant="headlineSmall"
                  style={{
                    fontWeight: "bold",
                    textAlign: "center",
                    color: theme.colors.onSurface,
                  }}
                >
                  {selectedStudent.full_name}
                </Text>

                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-around",
                    width: "100%",
                    marginTop: 20,
                    padding: 15,
                    borderRadius: 12,
                    backgroundColor: theme.colors.elevation.level5,
                  }}
                >
                  <View style={{ alignItems: "center" }}>
                    <Text
                      style={{
                        color: theme.colors.secondary,
                        fontSize: 12,
                        marginBottom: 5,
                      }}
                    >
                      {t("overall_rank") || "Rank"}
                    </Text>
                    {renderRankBadge(selectedStudent.overallRank, 45, 20)}
                  </View>
                  <View
                    style={{
                      width: 1,
                      backgroundColor: theme.colors.outlineVariant,
                    }}
                  />
                  <View style={{ alignItems: "center" }}>
                    <Text
                      style={{
                        color: theme.colors.secondary,
                        fontSize: 12,
                        marginBottom: 5,
                      }}
                    >
                      {t("total_points") || "Points"}
                    </Text>
                    <Text
                      style={{
                        fontSize: 26,
                        fontWeight: "bold",
                        color: theme.colors.primary,
                      }}
                    >
                      {selectedStudent.totalScore}
                    </Text>
                    <Text style={{ fontSize: 11, color: theme.colors.outline }}>
                      / {domainStats.totalMax}
                    </Text>
                  </View>
                </View>
              </Surface>

              <Divider style={{ marginBottom: 20 }} />

              <Text
                variant="titleMedium"
                style={{
                  fontWeight: "bold",
                  marginBottom: 15,
                  color: theme.colors.onSurface,
                }}
              >
                <MaterialCommunityIcons
                  name="bookshelf"
                  size={20}
                  color={theme.colors.primary}
                />{" "}
                {t("course_rankings") || "Course Rankings"}
              </Text>

              {Object.keys(domainStats.coursesMap).map((courseName) => {
                const cData = domainStats.coursesMap[courseName];
                const myCourseScore =
                  selectedStudent.courseScores[courseName] || 0;
                const myCourseRank =
                  selectedStudent.courseRanks[courseName] || 0;
                const progressPct =
                  cData.maxScore > 0 ? myCourseScore / cData.maxScore : 0;

                return (
                  <Surface
                    key={courseName}
                    style={{
                      marginBottom: 10,
                      borderRadius: 12,
                      backgroundColor: theme.colors.surfaceVariant,
                      overflow: "hidden",
                    }}
                    elevation={1}
                  >
                    <List.Accordion
                      title={courseName}
                      titleStyle={{
                        fontWeight: "bold",
                        color: theme.colors.onSurface,
                      }}
                      description={`${myCourseScore} / ${cData.maxScore} pts`}
                      descriptionStyle={{ color: theme.colors.secondary }}
                      left={(p) => (
                        <View
                          style={{ justifyContent: "center", marginLeft: 8 }}
                        >
                          {renderRankBadge(myCourseRank, 32, 14)}
                        </View>
                      )}
                      style={{ backgroundColor: "transparent" }}
                    >
                      <View
                        style={{
                          paddingHorizontal: 15,
                          paddingBottom: 20,
                          paddingTop: 10,
                          backgroundColor: "transparent",
                        }}
                      >
                        <View
                          style={{ marginBottom: 15, justifyContent: "center" }}
                        >
                          <ProgressBar
                            progress={progressPct}
                            color={theme.colors.primary}
                            style={{ height: 6, borderRadius: 3 }}
                          />
                        </View>

                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: "900",
                            color: theme.colors.primary,
                            marginBottom: 10,
                            letterSpacing: 1.5,
                          }}
                        >
                          {t("exercises")
                            ? t("exercises").toUpperCase()
                            : "EXERCISES"}
                        </Text>

                        {cData.exercises.map((ex: any) => {
                          const exScore =
                            selectedStudent.exerciseScores[ex.id] || 0;
                          const totalSubs =
                            selectedStudent.exerciseSubCount?.[ex.id] || 0;
                          const gradedSubs =
                            selectedStudent.exerciseGradedCount?.[ex.id] || 0;
                          const exRank =
                            selectedStudent.exerciseRanks[ex.id] || 0;

                          // --- LOGIC FOR STATUS & COLORS ---
                          let statusText = "";
                          let statusColor = "";
                          let iconName: any = "clock-outline";

                          if (totalSubs === 0) {
                            // 1. Not Submitted - RED
                            statusText = t("not_submitted") || "Not submitted";
                            statusColor = "#d32f2f"; // Red
                            iconName = "clock-outline";
                          } else if (gradedSubs === 0) {
                            // 2. Received but not yet corrected - ORANGE
                            statusText =
                              t("submitted_pending") ||
                              "Submitted (Pending Correction)";
                            statusColor = "#ef6c00"; // Orange
                            iconName = "clock-check-outline";
                          } else if (gradedSubs < totalSubs) {
                            // 3. Some files corrected, some not - BLUE
                            statusText = `${exScore} / ${ex.max_score} (${t("partial_correction") || "Partial Correction"})`;
                            statusColor = "#0288d1"; // Blue
                            iconName = "checkbox-intermediate";
                          } else {
                            // 4. Fully corrected - GREEN
                            statusText = `${exScore} / ${ex.max_score} pts`;
                            statusColor = "#2e7d32"; // Green
                            iconName = "check-circle-outline";
                          }

                          // Rank badge only shows if at least one part of the exercise was graded
                          const showRank = gradedSubs > 0;

                          return (
                            <View
                              key={ex.id}
                              style={{
                                flexDirection: "row",
                                justifyContent: "space-between",
                                alignItems: "center",
                                paddingVertical: 12,
                                borderTopWidth: 1,
                                borderTopColor: theme.colors.outlineVariant,
                              }}
                            >
                              <View style={{ flex: 1, paddingRight: 10 }}>
                                <Text
                                  style={{
                                    fontSize: 14,
                                    color: theme.colors.onSurface,
                                    fontWeight: "500",
                                  }}
                                >
                                  {ex.title}
                                </Text>
                                <Text
                                  style={{
                                    fontSize: 12,
                                    color: statusColor,
                                  }}
                                >
                                  {statusText}
                                </Text>
                              </View>

                              <View>
                                {showRank ? (
                                  renderRankBadge(exRank, 26, 11)
                                ) : (
                                  <MaterialCommunityIcons
                                    name={iconName}
                                    size={18}
                                    color={statusColor}
                                  />
                                )}
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    </List.Accordion>
                  </Surface>
                );
              })}
            </ScrollView>
          ) : (
            <View style={{ padding: 40, alignItems: "center" }}>
              <Text style={{ color: "gray" }}>
                {t("no_data") || "No data available."}
              </Text>
            </View>
          )}
        </Dialog.Content>

        <Dialog.Actions>
          <Button onPress={onDismiss}>{t("close") || "Close"}</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
