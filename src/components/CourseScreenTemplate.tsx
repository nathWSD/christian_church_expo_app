import { MaterialCommunityIcons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { ResizeMode, Video } from "expo-av";
import * as DocumentPicker from "expo-document-picker";
import * as Linking from "expo-linking";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Dimensions,
  Image,
  TextInput as NativeTextInput,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewStyle,
  // createElement is needed to render HTML tags on Web
  // @ts-ignore
  createElement,
} from "react-native";
import {
  ActivityIndicator,
  Appbar,
  Avatar,
  Button,
  Chip,
  Dialog,
  Divider,
  IconButton,
  List,
  Portal,
  ProgressBar,
  SegmentedButtons,
  Surface,
  Switch,
  Text,
  TextInput,
  useTheme,
} from "react-native-paper";
import { WebView } from "react-native-webview";
import { useAuth } from "../context/AuthContext";
import { db, supabase } from "../data_base/supabaseClient";
import { useTranslation } from "../hooks/useTranslation";
import JsonPdfViewer from "./JsonPdfViewer";

const isDesktop = Dimensions.get("window").width > 800;

const PlatformDatePicker = ({
  label,
  value,
  mode = "date",
  onChange,
}: {
  label: string;
  value: Date;
  mode?: "date" | "time";
  onChange: (date: Date) => void;
}) => {
  const [showNativePicker, setShowNativePicker] = useState(false);
  const theme = useTheme();

  if (Platform.OS === "web") {
    const dateStr =
      mode === "date"
        ? value.toISOString().split("T")[0]
        : value.toTimeString().substring(0, 5);

    // --- FIX: CALCULATE MINIMUM DATE ---
    // This ensures the browser calendar blocks past dates
    const today = new Date();
    const minDateStr = today.toISOString().split("T")[0];

    return (
      <View style={{ width: "100%", marginTop: 8, marginBottom: 8 }}>
        <View
          style={{
            borderWidth: 1,
            borderColor: theme.colors.outline,
            borderRadius: 4,
            backgroundColor: theme.colors.surface,
            height: 50,
            position: "relative",
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          {/* Floating Label */}
          <Text
            style={{
              position: "absolute",
              top: -10,
              left: 10,
              backgroundColor: theme.colors.surface,
              paddingHorizontal: 4,
              fontSize: 12,
              color: theme.colors.primary,
              zIndex: 10,
            }}
          >
            {label}
          </Text>

          {/* HTML Input with CSS to hide native icon */}
          {createElement("input", {
            type: mode,
            value: dateStr,
            // --- ADDED MIN ATTRIBUTE HERE ---
            min: mode === "date" ? minDateStr : undefined,
            style: {
              border: "none",
              outline: "none",
              background: "transparent",
              width: "100%",
              height: "100%",
              paddingLeft: 14,
              paddingRight: 40,
              fontSize: 16,
              fontFamily: "System",
              cursor: "pointer",
              color: theme.colors.onSurface,
              appearance: "none",
              WebkitAppearance: "none",
            },
            onClick: (e: any) => {
              try {
                if (e.target.showPicker) e.target.showPicker();
              } catch (err) {}
            },
            onChange: (e: any) => {
              const newVal = e.target.value;
              if (!newVal) return;

              const newDate = new Date(value);
              if (mode === "date") {
                const [y, m, d] = newVal.split("-").map(Number);
                newDate.setFullYear(y, m - 1, d);
              } else {
                const [h, min] = newVal.split(":").map(Number);
                newDate.setHours(h, min);
              }

              // --- FINAL VALIDATION CHECK ---
              // In case the browser doesn't support 'min' or the user types it
              const now = new Date();
              // Reset time to start of day for date comparison
              const todayStart = new Date(
                now.getFullYear(),
                now.getMonth(),
                now.getDate(),
              );
              const selectedDateStart = new Date(
                newDate.getFullYear(),
                newDate.getMonth(),
                newDate.getDate(),
              );

              if (mode === "date" && selectedDateStart < todayStart) {
                // Reset to today if they tried to pick the past
                onChange(new Date());
              } else {
                onChange(newDate);
              }
            },
          })}

          {/* Custom Icon */}
          <View
            style={{
              position: "absolute",
              right: 12,
              height: "100%",
              justifyContent: "center",
              pointerEvents: "none",
            }}
          >
            <MaterialCommunityIcons
              name={mode === "date" ? "calendar" : "clock-outline"}
              size={22}
              color={theme.colors.primary}
            />
          </View>
        </View>

        {/* CSS Hack for Web */}
        <style
          dangerouslySetInnerHTML={{
            __html: `
          input::-webkit-calendar-picker-indicator {
            background: transparent;
            bottom: 0;
            color: transparent;
            cursor: pointer;
            height: auto;
            left: 0;
            position: absolute;
            right: 0;
            top: 0;
            width: auto;
            opacity: 0;
          }
        `,
          }}
        />
      </View>
    );
  }
  // --- MOBILE RENDERING ---
  return (
    <View style={{ width: "100%", marginTop: 8, marginBottom: 8 }}>
      <TouchableOpacity
        onPress={() => setShowNativePicker(true)}
        activeOpacity={0.7}
      >
        <TextInput
          mode="outlined"
          label={label}
          value={
            mode === "date"
              ? value.toLocaleDateString()
              : value.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })
          }
          editable={false}
          right={
            <TextInput.Icon
              icon={mode === "date" ? "calendar" : "clock-outline"}
              onPress={() => setShowNativePicker(true)}
            />
          }
          style={{ backgroundColor: "white" }}
          pointerEvents="none"
        />
      </TouchableOpacity>

      {showNativePicker && (
        <DateTimePicker
          value={value}
          mode={mode}
          display="default"
          minimumDate={new Date()}
          onChange={(event, selectedDate) => {
            setShowNativePicker(false);
            if (selectedDate) onChange(selectedDate);
          }}
        />
      )}
    </View>
  );
};

type Props = {
  domain: string;
  title: string;
};

export default function CourseScreenTemplate({ domain, title }: Props) {
  const router = useRouter();
  const theme = useTheme();
  const { user } = useAuth();
  const params = useLocalSearchParams();
  const { t } = useTranslation();

  // --- VIEW STATE ---
  const [sidebarMode, setSidebarMode] = useState("files");
  const [isDrawerOpen, setDrawerOpen] = useState(true);

  // NEW: PDF vs Text View Mode
  const [pdfViewMode, setPdfViewMode] = useState<"pdf" | "text">("pdf");

  // --- DATA STATE ---
  const [courses, setCourses] = useState<Record<string, any[]>>({});
  const [exercises, setExercises] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);

  // --- SELECTION STATE ---
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);

  // 1. UPDATED: activeResource tracks the DB Object (with the Key)
  const [activeResource, setActiveResource] = useState<any>(null);
  // 2. NEW: signedResourceUrl tracks the actual playable link
  const [signedResourceUrl, setSignedResourceUrl] = useState<string | null>(
    null,
  );

  const [activeExercise, setActiveExercise] = useState<any>(null);

  // --- UI STATE FOR DETAILS ---
  const [isDescExpanded, setIsDescExpanded] = useState(false);

  // --- CONTENT LOADING ---
  const [jsonContent, setJsonContent] = useState<any>(null);
  const [loadingContent, setLoadingContent] = useState(false);

  // --- ADMIN DIALOGS ---
  const [isDialogVisible, setDialogVisible] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const [progress, setProgress] = useState(0);
  const [editingCourseName, setEditingCourseName] = useState("");
  const [newCourseName, setNewCourseName] = useState("");
  const [tempFiles, setTempFiles] = useState<any[]>([]);

  // NEW: Course Expiration State
  const [enableExpiry, setEnableExpiry] = useState(false);
  const [expiryDate, setExpiryDate] = useState(new Date());
  const [deleteCourseDialogVisible, setDeleteCourseDialogVisible] =
    useState(false);

  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [fileToDeleteIndex, setFileToDeleteIndex] = useState<number | null>(
    null,
  );

  const [exerciseDialogVisible, setExerciseDialogVisible] = useState(false);
  const [gradingDialog, setGradingDialog] = useState(false);
  const [adminUploadDialog, setAdminUploadDialog] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [userSearchResults, setUserSearchResults] = useState<any[]>([]);
  const [selectedStudentForUpload, setSelectedStudentForUpload] =
    useState<any>(null);
  const [stagedFileForUpload, setStagedFileForUpload] = useState<any>(null);

  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(
    null,
  );
  const [exTitle, setExTitle] = useState("");
  const [exDesc, setExDesc] = useState("");
  const [exDate, setExDate] = useState(new Date());
  // --- NEW: State for Submission Deletion ---
  const [deleteSubmissionDialogVisible, setDeleteSubmissionDialogVisible] =
    useState(false);
  const [submissionToDelete, setSubmissionToDelete] = useState<any>(null);

  const [selectedSubmission, setSelectedSubmission] = useState<any>(null);
  const [grade, setGrade] = useState("");
  const [feedback, setFeedback] = useState("");
  const [deleteExConfirmationVisible, setDeleteExConfirmationVisible] =
    useState(false);

  // --- 2. RESPONSIVE DIALOG STYLE ---
  // Constrains width on PC so it doesn't look stretched

  const dialogStyle: ViewStyle = {
    alignSelf: "center",
    width: isDesktop ? 500 : Dimensions.get("window").width * 0.9,
    maxHeight: Dimensions.get("window").height * 0.8,
  };

  // --- 3. NEW: EFFECT TO SIGN URLS WHEN RESOURCE CHANGES ---
  useEffect(() => {
    let isMounted = true;
    const signUrl = async () => {
      if (!activeResource || !activeResource.path) {
        setSignedResourceUrl(null);
        return;
      }
      // If it's a JSON PDF, we don't need a signed URL for the viewer (it uses text data)
      // But if we fallback to Linking, we do.
      setLoadingContent(true);
      try {
        const url = await db.getSecureImageUrl(activeResource.path);
        if (isMounted) setSignedResourceUrl(url);
      } catch (e) {
        console.error("Error signing resource:", e);
      } finally {
        if (isMounted) setLoadingContent(false);
      }
    };
    signUrl();
    return () => {
      isMounted = false;
    };
  }, [activeResource]);

  // --- INITIAL LOAD ---
  useEffect(() => {
    fetchCourses();
    const courseChannel = supabase
      .channel(`public:courses:${domain}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "courses",
          filter: `domain=eq.${domain}`,
        },
        () => fetchCourses(),
      )
      .subscribe();

    const exerciseChannel = supabase
      .channel(`public:exercises:${domain}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "exercises",
          filter: `domain=eq.${domain}`,
        },
        () => {
          if (selectedCourse) loadExercisesForCourse(selectedCourse);
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(courseChannel);
      supabase.removeChannel(exerciseChannel);
    };
  }, [domain, selectedCourse]);

  const fetchCourses = async () => {
    const data = await db.getCoursesFormatted(domain);
    setCourses(data);
  };

  const confirmRemoveFile = (index: number) => {
    const file = tempFiles[index];
    if (file.isExisting) {
      // Open the custom dialog
      setFileToDeleteIndex(index);
      setDeleteConfirmVisible(true);
    } else {
      // If it's a new file (not uploaded yet), just remove it immediately
      setTempFiles((prev) => prev.filter((_, i) => i !== index));
    }
  };

  // Logic executed when user clicks "Delete" in the custom dialog
  const handleConfirmDeleteExisting = async () => {
    if (fileToDeleteIndex === null) return;

    const file = tempFiles[fileToDeleteIndex];

    // Close dialog immediately so the UI feels responsive
    setDeleteConfirmVisible(false);

    setIsUploading(true);
    setUploadStatus(t("deleting"));

    try {
      await db.deleteCourseEntry(file.id);

      // --- FIX FOR WEB UI LAG ---
      // 1. Force a clean re-fetch from DB
      await fetchCourses();

      // 2. Use setTimeout to ensure this state update happens in the next event loop tick
      // This forces React Native Web to recognize the change and repaint.
      setTimeout(() => {
        setTempFiles((prev) => {
          const updated = [...prev]; // Create a hard copy
          updated.splice(fileToDeleteIndex, 1);
          return updated;
        });

        // If the deleted file was the one currently open, close it
        if (activeResource && activeResource.id === file.id) {
          setActiveResource(null);
        }

        // Stop loading spinner
        setIsUploading(false);
        setFileToDeleteIndex(null);
      }, 100); // 100ms delay is imperceptible to user but sufficient for browser renderer
    } catch (error) {
      console.error("Delete failed", error);
      setIsUploading(false);
      setFileToDeleteIndex(null);
      Alert.alert("Error", "Failed to delete file");
    }
  };

  const loadExercisesForCourse = async (courseName: string) => {
    setLoadingContent(true);
    const data = await db.getExercises(courseName, domain);
    setExercises(data);
    setLoadingContent(false);
  };

  // --- DEEP LINK HANDLER ---
  const deepLinkProcessed = useRef<string | null>(null);
  useEffect(() => {
    if (params.targetType && params.targetId && !loadingContent) {
      if (deepLinkProcessed.current !== params.targetId) handleDeepLink();
    }
  }, [params]);

  const handleDeepLink = async () => {
    const type = params.targetType as string;
    const id = params.targetId as string;
    deepLinkProcessed.current = id;
    setLoadingContent(true);

    try {
      const listPromise = fetchCourses();
      let resource = null;
      let exercise = null;
      let attempts = 0;

      while (attempts < 3) {
        if (type === "course") {
          resource = await db.getCourseResourceById(id);
          if (resource) break;
        } else if (type === "exercise") {
          exercise = await db.getExerciseById(id);
          if (exercise) break;
        }
        await new Promise((resolve) => setTimeout(resolve, 1500));
        attempts++;
      }
      await listPromise;

      if (type === "course" && resource) {
        setSidebarMode("files");
        setSelectedCourse(resource.course_name);
        // activeResource triggers the signing Effect
        setActiveResource(resource);
        setActiveExercise(null);
        if (resource.type === "pdf") {
          const content = await db.getCourseContentJson(resource.id);
          if (content) setJsonContent(normalizeJson(content));
        }
      } else if (type === "exercise" && exercise) {
        setSidebarMode("exercises");
        setSelectedCourse(exercise.course_name);
        await loadExercisesForCourse(exercise.course_name);
        handleExerciseClick(exercise);
      } else {
        Alert.alert(t("error"), t("content_no_longer_available"));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingContent(false);
    }
  };

  const handleUserSearch = async (query: string) => {
    setUserSearchQuery(query);
    if (query.length > 2) {
      const results = await db.searchUsers(query);
      setUserSearchResults(results);
    } else {
      setUserSearchResults([]);
    }
  };

  const toggleCourseAccordion = (courseName: string) => {
    if (selectedCourse === courseName) setSelectedCourse(null);
    else {
      setSelectedCourse(courseName);
      if (sidebarMode === "exercises") loadExercisesForCourse(courseName);
    }
  };

  const switchSidebarMode = (val: string) => {
    setSidebarMode(val);
    if (selectedCourse && val === "exercises")
      loadExercisesForCourse(selectedCourse);
  };

  const handleResourceSelect = async (res: any) => {
    setActiveResource(res); // Triggers useEffect to sign URL
    setActiveExercise(null);
    setJsonContent(null);
    setPdfViewMode("pdf"); // Default to PDF view when opening new file
    if (!isDesktop) setDrawerOpen(false);

    if (res.type === "pdf") {
      try {
        const content = await db.getCourseContentJson(res.id);
        if (content) setJsonContent(normalizeJson(content));
        // If no JSON content, the renderer will use signedResourceUrl fallback
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleExerciseClick = async (ex: any) => {
    setActiveExercise(ex);
    setIsDescExpanded(false);
    setActiveResource(null);
    if (!isDesktop) setDrawerOpen(false);
    const userIdArg = user?.role === "admin" ? undefined : user?.user_id;
    const subs = await db.getSubmissions(ex.id, userIdArg);
    setSubmissions(subs);
  };

  const normalizeJson = (raw: any) => {
    if (typeof raw === "string") {
      try {
        return JSON.parse(raw);
      } catch {
        return { pages: [] };
      }
    }
    return raw;
  };

  const refreshSubmissions = async () => {
    if (!activeExercise) return;
    setLoadingContent(true);
    const subs = await db.getSubmissions(activeExercise.id);

    // Use a small timeout to force React to "see" the change on Web
    setTimeout(() => {
      setSubmissions([...subs]);
      setLoadingContent(false);
    }, 100);
  };
  // --- SUBMISSIONS HELPER ---
  const handleViewSubmission = async (sub: any) => {
    try {
      const signedUrl = await db.getSecureImageUrl(sub.file_url);
      if (!signedUrl) return;

      if (sub.file_type === "pdf") {
        // 1. Set the raw JSON content immediately (if available)
        if (sub.content_json) {
          setJsonContent(sub.content_json);
        } else {
          setJsonContent(null);
        }

        // 2. Open the viewer
        setActiveResource({
          id: sub.id,
          title: `${sub.student_name} - ${t("submission_title")}`,

          type: "pdf",
          path: sub.file_url,
        });

        // 3. Reset view mode to PDF default
        setPdfViewMode("pdf");
      } else {
        // Images/Videos
        Linking.openURL(signedUrl);
      }
    } catch (e) {
      console.error("Error viewing submission", e);
    }
  };

  const openExerciseDialog = (exerciseToEdit: any = null) => {
    if (exerciseToEdit) {
      setEditingExerciseId(exerciseToEdit.id);
      setExTitle(exerciseToEdit.title);
      setExDesc(exerciseToEdit.description);
      setExDate(new Date(exerciseToEdit.deadline));
    } else {
      setEditingExerciseId(null);
      setExTitle("");
      setExDesc("");
      setExDate(new Date());
    }
    setExerciseDialogVisible(true);
  };

  const handleSaveExercise = async () => {
    if (!exTitle || !selectedCourse) return;
    if (editingExerciseId) {
      const success = await db.updateExercise(
        editingExerciseId,
        exTitle,
        exDesc,
        exDate,
      );
      if (success) Alert.alert(t("success"), t("exercise_updated"));
    } else {
      const newEx = await db.createExercise(
        selectedCourse,
        exTitle,
        exDesc,
        exDate,
        domain,
      );
      if (newEx && user) {
        const deadlineStr = exDate.toLocaleDateString();
        db.sendNotification(
          `${title}: ${t("new_exercise")}`,
          `${exTitle}. ${t("due")}: ${deadlineStr}`,
          domain,
          user.user_id,
          ["member", "admin"],
          [],
          { targetType: "exercise", targetId: newEx.id },
        );
        Alert.alert(t("success"), t("exercise_posted"));
      }
    }
    setExerciseDialogVisible(false);
  };

  const handleDeleteExerciseConfirm = async () => {
    if (!activeExercise) return;

    // 1. START LOADING (Keep dialog open)
    setIsUploading(true);
    setUploadStatus(t("deleting"));

    try {
      const success = await db.deleteExercise(activeExercise.id);

      if (success) {
        // 2. REFRESH DATA FIRST
        if (selectedCourse) {
          await loadExercisesForCourse(selectedCourse);
        }

        // 3. FORCE STATE UPDATE
        setTimeout(() => {
          setActiveExercise(null);
          setIsUploading(false);
          // 4. FINALLY CLOSE THE PANEL
          setDeleteExConfirmationVisible(false);
          Alert.alert(t("success"), t("exercise_deleted"));
        }, 100);
      }
    } catch (e) {
      console.error(e);
      setIsUploading(false);
      setDeleteExConfirmationVisible(false);
    }
  };

  // 1. Open the confirmation panel
  const promptDeleteSubmission = (sub: any) => {
    setSubmissionToDelete(sub);
    setDeleteSubmissionDialogVisible(true);
  };

  // 2. Actually delete the file
  const executeDeleteSubmission = async () => {
    if (!submissionToDelete) return;

    setIsUploading(true); // Show loading in Dialog

    try {
      const success = await db.deleteSubmission(submissionToDelete.id);

      if (success) {
        // 1. Refresh list while dialog is still open
        const subs = await db.getSubmissions(activeExercise.id);

        setTimeout(() => {
          setSubmissions(subs);
          setIsUploading(false);
          // 2. Close panel only after state is refreshed
          setDeleteSubmissionDialogVisible(false);
          setSubmissionToDelete(null);
          Alert.alert(t("success"), t("submission_removed"));
        }, 150);
      }
    } catch (e) {
      setIsUploading(false);
    }
  };

  const handleSubmitSolution = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ["application/pdf", "image/*"],
    });
    if (result.canceled) return;
    const file = result.assets[0];
    const type = file.mimeType?.includes("pdf") ? "pdf" : "image";

    setLoadingContent(true);
    if (!user || !activeExercise) return;

    // Note: submitExercise uploads to R2 and saves Key to DB
    const success = await db.submitExercise(
      activeExercise.id,
      user.user_id,
      user.full_name,
      file.uri,
      type,
    );
    setLoadingContent(false);

    if (success) {
      Alert.alert(t("success"), t("solution_submitted"));
      if (user) {
        db.sendNotification(
          t("new_submission_title"),
          `${user.full_name} ${t("submitted_for")} ${activeExercise.title}`,
          domain,
          user.user_id,
          ["admin"],
          [],
          { targetType: "exercise", targetId: activeExercise.id },
        );
      }
      const subs = await db.getSubmissions(activeExercise.id, user.user_id);
      setSubmissions(subs);
    } else {
      Alert.alert(t("error"), t("upload_failed"));
    }
  };

  const handleDeleteSubmission = async (submissionId: string) => {
    Alert.alert(t("delete_submission"), t("are_you_sure"), [
      { text: t("cancel"), style: "cancel" },
      {
        text: t("delete"),
        style: "destructive",
        onPress: async () => {
          const success = await db.deleteSubmission(submissionId);
          if (success && user) {
            const subs = await db.getSubmissions(
              activeExercise.id,
              user.user_id,
            );
            setSubmissions(subs);
            Alert.alert(t("success"), t("submission_removed"));
          }
        },
      },
    ]);
  };

  const groupedSubmissions = useMemo(() => {
    const groups: Record<string, any[]> = {};
    submissions.forEach((sub) => {
      const name = sub.student_name || t("unknown_student");
      if (!groups[name]) {
        groups[name] = [];
      }
      groups[name].push(sub);
    });
    return groups;
  }, [submissions, t]);

  const openGrading = (sub: any) => {
    setSelectedSubmission(sub);
    setGrade(sub.grade || "");
    setFeedback(sub.feedback || "");
    setGradingDialog(true);
  };

  const handleSaveGrade = async () => {
    await db.gradeSubmission(selectedSubmission.id, grade, feedback);
    if (user && selectedSubmission) {
      db.sendNotification(
        t("grade_posted_title"),
        `${t("your_grade_for")} ${activeExercise.title}: ${grade}`,
        domain,
        user.user_id,
        [],
        [selectedSubmission.user_id],
        { targetType: "exercise", targetId: activeExercise.id },
      );
    }
    setGradingDialog(false);
    const subs = await db.getSubmissions(activeExercise.id);
    setSubmissions(subs);
  };

  const openEditor = (courseName: string | null) => {
    setEditingCourseName(courseName || "");
    setNewCourseName(courseName || "");

    if (courseName && courses[courseName]) {
      const existingFiles = courses[courseName];

      // 1. Check if ANY file in this course has an expiration date
      const fileWithExpiry = existingFiles.find((f) => f.expires_at);

      if (fileWithExpiry) {
        setEnableExpiry(true);
        // Set the picker to that date so the user sees it
        setExpiryDate(new Date(fileWithExpiry.expires_at));
      } else {
        setEnableExpiry(false);
        setExpiryDate(new Date());
      }

      // 2. Map existing files to tempFiles, preserving the expiresAt property
      const existingMapped = existingFiles.map((f) => ({
        ...f,
        isExisting: true,
        expiresAt: f.expires_at, // Map DB column to UI property
      }));
      setTempFiles(existingMapped);
    } else {
      // New Course
      setTempFiles([]);
      setEnableExpiry(false);
      setExpiryDate(new Date());
    }
    setDialogVisible(true);
  };

  const pickFiles = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "video/*", "audio/*"],
        multiple: true,
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets) {
        const newFiles = result.assets.map((asset) => {
          let type = "file";
          const mime = asset.mimeType?.toLowerCase() || "";
          const name = asset.name.toLowerCase();

          // ROBUST TYPE CHECKING FOR WEB
          if (mime.includes("pdf") || name.endsWith(".pdf")) type = "pdf";
          else if (mime.includes("video") || name.endsWith(".mp4"))
            type = "video";
          else if (
            mime.includes("audio") ||
            name.endsWith(".mp3") ||
            name.endsWith(".ogg")
          )
            type = "audio";
          else if (mime.includes("image")) type = "image";

          return {
            uri: asset.uri,
            title: asset.name, // Web relies on this title for the filename
            name: asset.name,
            type: type, // This MUST be "pdf" for the parser to trigger
            isExisting: false,
            mimeType: asset.mimeType, // Store mimeType to help the uploader
            expiresAt: enableExpiry ? expiryDate : null,
          };
        });
        setTempFiles((prev) => [...prev, ...newFiles]);
      }
    } catch (err) {
      console.error("Pick files error:", err);
    }
  };

  // Find this function in CourseScreenTemplate.tsx and replace it
  const handleDeleteCourseConfirm = async () => {
    setDeleteCourseDialogVisible(false);

    setIsUploading(true);
    setUploadStatus(t("deleting_course_files"));

    try {
      const filesToDelete = courses[editingCourseName] || [];
      for (const f of filesToDelete) {
        await db.deleteCourseEntry(f.id);
      }

      await fetchCourses();

      setTimeout(() => {
        setIsUploading(false);
        setDialogVisible(false); // Close the main dialog

        if (selectedCourse === editingCourseName) {
          setSelectedCourse(null);
        }

        // Force a layout refresh for Web
        if (Platform.OS === "web") {
          window.dispatchEvent(new Event("resize")); // Hack to force web layout recalc
        }

        Alert.alert(t("success"), t("course_deleted"));
      }, 100);
    } catch (e) {
      setIsUploading(false);
      Alert.alert(t("error"), "Failed to delete course");
    }
  };

  // 1. PICK THE FILE (Does not upload yet)
  const pickFileForStudent = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "image/*"],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        // Just save it to state for preview
        setStagedFileForUpload(result.assets[0]);
      }
    } catch (err) {
      console.error("Error picking file:", err);
    }
  };

  // 2. CONFIRM UPLOAD (Actually sends data)
  const confirmUploadForStudent = async () => {
    if (!selectedStudentForUpload || !stagedFileForUpload) return;

    setIsUploading(true);
    setProgress(0.1); // Start the bar

    const type =
      stagedFileForUpload.mimeType?.includes("pdf") ||
      stagedFileForUpload.name.toLowerCase().endsWith(".pdf")
        ? "pdf"
        : "image";

    try {
      const success = await db.submitExercise(
        activeExercise.id,
        selectedStudentForUpload.user_id,
        selectedStudentForUpload.full_name,
        stagedFileForUpload.uri,
        type,
      );

      if (success) {
        setProgress(1); // Finish the bar
        await refreshSubmissions();

        // ADD A SMALL DELAY before closing so the user sees the success
        setTimeout(() => {
          setIsUploading(false); // Unlock first
          setAdminUploadDialog(false); // Then close
          setStagedFileForUpload(null);
          setSelectedStudentForUpload(null);
          setUserSearchQuery("");
        }, 600);
      } else {
        setIsUploading(false);
        Alert.alert(t("error"), t("upload_failed"));
      }
    } catch (e) {
      setIsUploading(false);
      Alert.alert(t("error"), "An unexpected error occurred");
    }
  };

  const handleSaveCourse = async () => {
    const finalName = newCourseName.trim();
    if (!finalName) {
      Alert.alert(t("error"), t("name_required"));
      return;
    }
    setIsUploading(true);
    setProgress(0);
    const newFilesToUpload = tempFiles.filter((f) => !f.isExisting);
    const totalFiles = newFilesToUpload.length;

    for (let i = 0; i < totalFiles; i++) {
      const file = newFilesToUpload[i];
      setUploadStatus(`Uploading ${file.title} (${i + 1}/${totalFiles})...`);
      setProgress(0.1);
      const publicUrl = await db.uploadCourseFile(
        file.uri,
        finalName,
        domain,
        file.title,
      );
      setProgress(0.4);

      if (publicUrl) {
        let parsedData = null;
        if (file.type === "pdf") {
          setUploadStatus(t("processing_pdf"));
          const progressInterval = setInterval(() => {
            setProgress((prev) => (prev >= 0.9 ? 0.9 : prev + 0.01));
          }, 500);
          try {
            parsedData = await db.parsePdfOnServer(publicUrl);
          } finally {
            clearInterval(progressInterval);
          }
        }
        setUploadStatus(t("saving_info"));
        setProgress(0.95);
        const fileExpiration = file.expiresAt
          ? new Date(file.expiresAt).toISOString()
          : enableExpiry
            ? expiryDate.toISOString()
            : null;

        if (user) {
          const newEntry = await db.addCourseEntry(
            user.user_id,
            finalName,
            file.title,
            file.type,
            publicUrl,
            domain,
            parsedData,
            fileExpiration,
          );
          db.sendNotification(
            `${title}: ${t("new_material")}`,
            `${finalName}: ${file.title}`,
            domain,
            user.user_id,
            ["member", "admin"],
            [],
            {
              targetType: "course",
              domain: domain,
              title: title,
              targetId: newEntry.course_id,
            },
          );
        }
      }
    }
    setProgress(1.0);
    setUploadStatus("Done!");
    setTimeout(() => {
      setIsUploading(false);
      setDialogVisible(false);
      Alert.alert(t("success"), t("course_saved"));
    }, 500);
  };

  // --- RENDER HELPERS ---
  const renderMainContent = () => {
    let expiryBanner = null;
    if (activeResource?.expires_at) {
      const expDate = new Date(activeResource.expires_at);
      const now = new Date();
      const daysLeft = Math.ceil(
        (expDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
      );

      if (daysLeft > 0) {
        expiryBanner = (
          <Surface
            style={{
              backgroundColor: "#fff3cd",
              padding: 8,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
            }}
            elevation={1}
          >
            <MaterialCommunityIcons
              name="clock-outline"
              size={20}
              color="#856404"
            />
            <Text style={{ color: "#856404", marginLeft: 8 }}>
              {t("content_expires_in")} {daysLeft} {t("days")} (
              {expDate.toLocaleDateString()})
            </Text>
          </Surface>
        );
      }
    }

    if (activeResource) {
      const needsSigning = activeResource?.type !== "pdf";
      if (loadingContent || (needsSigning && !signedResourceUrl))
        return (
          <View style={styles.center}>
            {expiryBanner}
            <ActivityIndicator size="large" />
          </View>
        );

      // 4. UPDATED: Use signedResourceUrl instead of activeResource.path
      if (
        activeResource?.type === "video" ||
        activeResource?.type === "audio"
      ) {
        const isWeb = Platform.OS === "web";

        if (isWeb) {
          return (
            <View
              style={{
                flex: 1,
                backgroundColor: "black",
                justifyContent: "center",
                alignItems: "center",
                width: "100%",
                height: "100%",
              }}
            >
              {createElement(
                activeResource.type === "video" ? "video" : "audio",
                {
                  src: signedResourceUrl,
                  controls: true, // This enables the native play/pause/volume/timeline bar
                  autoPlay: true,
                  style: {
                    width: activeResource.type === "video" ? "80%" : "60%", // Video wider, Audio narrower
                    height: activeResource.type === "video" ? "auto" : "54px", // Video auto aspect, Audio just the bar
                    maxHeight: "90vh",
                    maxWidth: "1000px",
                    outline: "none",
                    borderRadius: "8px",
                    boxShadow: "0px 4px 12px rgba(0,0,0,0.5)",
                  },
                },
              )}
            </View>
          );
        } else
          return (
            <View
              style={{
                flex: 1,
                backgroundColor: "black",
                justifyContent: "center",
                alignItems: "center",
                overflow: "hidden",
              }}
            >
              <Video
                style={{
                  width: isDesktop ? "80%" : "100%",
                  height: isDesktop ? "80%" : 300,
                  alignSelf: "center",
                }}
                source={{
                  uri: signedResourceUrl!,
                  // 1. Tell Android explicitly this is an MP4, ignoring the ?Signature stuff
                  overrideFileExtensionAndroid: "mp4",
                }}
                useNativeControls
                shouldPlay
                resizeMode={ResizeMode.CONTAIN}
                // 2. Add error logging to see if it's a network/codec issue
                onError={(error) => console.log("Video Playback Error:", error)}
              />
            </View>
          );
      }
      if (activeResource?.type === "image") {
        return (
          <View
            style={{
              flex: 1,
              backgroundColor: "black",
              justifyContent: "center",
            }}
          >
            <Image
              source={{ uri: signedResourceUrl! }}
              style={{ width: "100%", height: "100%" }}
              resizeMode="contain"
            />
          </View>
        );
      }
      if (activeResource?.type === "pdf") {
        return (
          <View style={{ flex: 1 }}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "flex-end",
                padding: 10,
                backgroundColor: "#f0f0f0",
              }}
            >
              <SegmentedButtons
                value={pdfViewMode}
                onValueChange={(val) => setPdfViewMode(val as "pdf" | "text")}
                buttons={[
                  { value: "pdf", label: t("view_pdf"), icon: "file-pdf-box" },
                  {
                    value: "text",
                    label: t("view_text"),
                    icon: "text-box-outline",
                  },
                ]}
                style={{ flex: 1, minWidth: 200 }}
                density="small"
              />
            </View>

            {pdfViewMode === "text" ? (
              // Text/JSON View
              <JsonPdfViewer
                data={jsonContent}
                fallbackUrl={signedResourceUrl!}
              />
            ) : (
              // Platform Specific PDF View
              <View style={{ flex: 1, backgroundColor: "#eee" }}>
                {Platform.OS === "web" ? (
                  // WEB: Use Iframe
                  <iframe
                    src={signedResourceUrl!}
                    width="100%"
                    height="100%"
                    style={{ border: "none" }}
                  />
                ) : (
                  // MOBILE: Use WebView
                  <WebView
                    source={{
                      // Android needs Google Docs Viewer for remote PDFs
                      uri:
                        Platform.OS === "android"
                          ? `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(signedResourceUrl!)}`
                          : signedResourceUrl!,
                    }}
                    style={{ flex: 1 }}
                    startInLoadingState
                    renderLoading={() => (
                      <ActivityIndicator
                        style={{
                          position: "absolute",
                          top: "50%",
                          left: "50%",
                        }}
                      />
                    )}
                  />
                )}
              </View>
            )}
          </View>
        );
      }
    }
    // IMAGE
    if (activeResource?.type === "image") {
      return (
        <View style={{ flex: 1, backgroundColor: "black" }}>
          <Image
            source={{ uri: signedResourceUrl! }}
            style={{ width: "100%", height: "100%" }}
            resizeMode="contain"
          />
        </View>
      );
    }

    if (activeExercise) {
      const deadline = new Date(activeExercise.deadline);
      const now = new Date();
      const isExpired = now > deadline;
      const mySubmission = submissions.find((s) => s.user_id === user?.user_id);
      const isGraded = mySubmission && !!mySubmission.grade;

      return (
        <ScrollView contentContainerStyle={{ padding: 20 }}>
          <Surface style={{ padding: 20, borderRadius: 10 }} elevation={2}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "flex-start",
              }}
            >
              <View style={{ flex: 1 }}>
                <Text variant="headlineMedium" style={{ fontWeight: "bold" }}>
                  {activeExercise.title}
                </Text>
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
              </View>
              {user?.role === "admin" && (
                <View style={{ flexDirection: "row" }}>
                  <IconButton
                    icon="pencil"
                    mode="contained-tonal"
                    onPress={() => openExerciseDialog(activeExercise)}
                  />
                  <IconButton
                    icon="delete"
                    iconColor="red"
                    mode="contained-tonal"
                    onPress={() => setDeleteExConfirmationVisible(true)}
                  />
                </View>
              )}
            </View>

            <View style={{ marginBottom: 20 }}>
              <Text
                variant="bodyLarge"
                numberOfLines={isDescExpanded ? undefined : 4}
                style={{ lineHeight: 22 }}
              >
                {activeExercise.description}
              </Text>
              {activeExercise.description.length > 100 && (
                <TouchableOpacity
                  onPress={() => setIsDescExpanded(!isDescExpanded)}
                  style={{ marginTop: 5 }}
                >
                  <Text
                    style={{ color: theme.colors.primary, fontWeight: "bold" }}
                  >
                    {isDescExpanded ? t("read_less") : t("read_more")}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
            <Divider style={{ marginBottom: 20 }} />

            {user?.role !== "admin" && (
              <>
                {!isExpired && !isGraded && (
                  <Button
                    mode="contained"
                    icon={mySubmission ? "refresh" : "upload"}
                    onPress={handleSubmitSolution}
                    style={{ marginBottom: 10 }}
                  >
                    {mySubmission
                      ? t("replace_submission")
                      : t("upload_solution")}
                  </Button>
                )}
                {mySubmission ? (
                  <List.Item
                    title={`${t("submitted")}: ${new Date(mySubmission.submitted_at).toLocaleDateString()}`}
                    description={
                      mySubmission.grade
                        ? `${t("grade")}: ${mySubmission.grade}\n${t("feedback")}: ${mySubmission.feedback}`
                        : t("pending_grading")
                    }
                    left={(p) => (
                      <List.Icon
                        {...p}
                        icon={
                          mySubmission.grade ? "check-circle" : "file-check"
                        }
                        color={mySubmission.grade ? "green" : "blue"}
                      />
                    )}
                    // 5. UPDATED: Submission viewing logic
                    onPress={() => handleViewSubmission(mySubmission)}
                    right={(p) =>
                      !isExpired && !isGraded ? (
                        <IconButton
                          icon="delete"
                          iconColor="red"
                          onPress={() =>
                            handleDeleteSubmission(mySubmission.id)
                          }
                        />
                      ) : (
                        <List.Icon {...p} icon="eye" />
                      )
                    }
                  />
                ) : (
                  <Text
                    style={{
                      fontStyle: "italic",
                      color: "gray",
                      marginTop: 10,
                    }}
                  >
                    {t("no_submission")}
                  </Text>
                )}
                {isExpired && !mySubmission && (
                  <Text
                    style={{ color: "red", fontWeight: "bold", marginTop: 10 }}
                  >
                    {t("submission_closed")}
                  </Text>
                )}
              </>
            )}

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
                    {t("student_submissions")} ({submissions.length})
                  </Text>
                  <MaterialCommunityIcons name="sort" size={20} color="gray" />
                </View>

                {/* --- NEW GROUPED VIEW --- */}
                {Object.keys(groupedSubmissions).length === 0 && (
                  <Text style={{ fontStyle: "italic", color: "gray" }}>
                    {t("no_submissions_yet")}
                  </Text>
                )}

                {Object.keys(groupedSubmissions).map((studentName) => {
                  const studentSubs = groupedSubmissions[studentName];
                  // Sort by date (newest first)
                  studentSubs.sort(
                    (a, b) =>
                      new Date(b.submitted_at).getTime() -
                      new Date(a.submitted_at).getTime(),
                  );

                  // Check if any submission in this group needs grading
                  const needsGradingCount = studentSubs.filter(
                    (s) => !s.grade,
                  ).length;

                  return (
                    <List.Accordion
                      key={studentName}
                      title={studentName}
                      description={`${studentSubs.length} ${t("files")} ${needsGradingCount > 0 ? `• ${needsGradingCount} ${t("pending")}` : ""}`}
                      left={(props) => (
                        <Avatar.Text
                          {...props}
                          size={40}
                          label={studentName.substring(0, 2).toUpperCase()}
                          style={{
                            backgroundColor:
                              needsGradingCount > 0
                                ? theme.colors.primary
                                : "#ccc",
                          }}
                        />
                      )}
                      style={{
                        backgroundColor: "white",
                        borderBottomWidth: 1,
                        borderColor: "#eee",
                      }}
                    >
                      {studentSubs.map((sub) => (
                        <List.Item
                          key={sub.id}
                          title={
                            sub.grade
                              ? `${t("grade")}: ${sub.grade}`
                              : t("not_graded")
                          }
                          description={`${new Date(sub.submitted_at).toLocaleDateString()} • ${sub.file_type?.toUpperCase() || "FILE"}`}
                          left={(props) => (
                            <List.Icon
                              {...props}
                              icon={
                                sub.grade ? "check-circle" : "clock-outline"
                              }
                              color={sub.grade ? "green" : "orange"}
                            />
                          )}
                          right={(props) => (
                            <View
                              style={{
                                flexDirection: "row",
                                alignItems: "center",
                              }}
                            >
                              {/* VIEW FILE */}
                              <IconButton
                                icon="eye"
                                size={20}
                                onPress={() => handleViewSubmission(sub)}
                                //tooltip={t("view_file")}
                              />
                              {/* GRADE / EDIT */}
                              <IconButton
                                icon="pencil"
                                size={20}
                                mode={
                                  sub.grade ? "contained-tonal" : "contained"
                                }
                                containerColor={
                                  sub.grade
                                    ? undefined
                                    : theme.colors.primaryContainer
                                }
                                onPress={() => openGrading(sub)}
                                //tooltip={t("grade")}
                              />
                              {/* DELETE */}
                              <IconButton
                                icon="delete"
                                size={20}
                                iconColor="red"
                                onPress={() => promptDeleteSubmission(sub)}

                                //tooltip={t("delete")}
                              />
                            </View>
                          )}
                          style={{
                            paddingLeft: 10,
                            backgroundColor: "#f9f9f9",
                          }}
                        />
                      ))}
                    </List.Accordion>
                  );
                })}
              </>
            )}
          </Surface>
        </ScrollView>
      );
    }

    return (
      <View style={styles.center}>
        <MaterialCommunityIcons
          name="book-open-page-variant"
          size={60}
          color="#ddd"
        />
        <Text variant="headlineSmall" style={{ color: "gray", marginTop: 10 }}>
          {t("select_content")}
        </Text>
      </View>
    );
  };

  return (
    <View style={{ flex: 1, flexDirection: "row" }}>
      {isDrawerOpen && (
        <Surface
          style={[styles.drawer, { width: isDesktop ? 300 : "100%" }]}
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
            {Object.keys(courses).map((courseName) => (
              <List.Accordion
                key={courseName}
                title={courseName}
                expanded={selectedCourse === courseName}
                onPress={() => toggleCourseAccordion(courseName)}
                left={(p) => <List.Icon {...p} icon="folder" />}
              >
                {sidebarMode === "files" ? (
                  <View>
                    {user?.role === "admin" && (
                      <Button
                        mode="text"
                        icon="pencil"
                        onPress={() => openEditor(courseName)}
                      >
                        {t("edit_course")}
                      </Button>
                    )}

                    {courses[courseName].map((res: any) => {
                      // --- 1. CALCULATE EXPIRY ---
                      const now = new Date();
                      const expiryDate = res.expires_at
                        ? new Date(res.expires_at)
                        : null;

                      // Check if expired
                      const isExpired = expiryDate && expiryDate < now;
                      const isAdmin = user?.role === "admin";

                      // --- 2. RENDER LIST ITEM ---
                      return (
                        <List.Item
                          key={res.id}
                          title={res.title}
                          // VISUAL: Strikethrough and Gray if expired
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
                              ? `${t("expired")} ${expiryDate?.toLocaleDateString()}` // e.g. "Expired 10/20/2025"
                              : expiryDate
                                ? `${t("expires")}: ${expiryDate.toLocaleDateString()}` // e.g. "Expires: 12/25/2026"
                                : res.type // e.g. "pdf" (Default if no date)
                          }
                          descriptionStyle={
                            isExpired
                              ? { color: "red", fontSize: 12 }
                              : expiryDate
                                ? { color: "orange", fontSize: 11 } // Make it distinct (orange) if expiring soon
                                : { fontSize: 12 }
                          }
                          // ICON: Show lock or warning if expired
                          left={(p) => (
                            <List.Icon
                              {...p}
                              icon={
                                isExpired
                                  ? "lock-clock" // Shows it's locked due to time
                                  : res.type === "pdf"
                                    ? "file-pdf-box"
                                    : res.type === "video"
                                      ? "video"
                                      : "file-music"
                              }
                              color={isExpired ? "gray" : theme.colors.primary}
                            />
                          )}
                          // RIGHT ICON: Visual cue that interaction is disabled for users
                          right={
                            isExpired && !isAdmin
                              ? (p) => (
                                  <List.Icon {...p} icon="cancel" color="red" />
                                )
                              : undefined
                          }
                          // --- 3. INTERACTION LOGIC ---
                          onPress={() => {
                            // If expired and NOT admin -> Block access
                            if (isExpired && !isAdmin) {
                              Alert.alert(
                                t("expired"),
                                t("content_has_expired_message"), // "This content is no longer available."
                              );
                              return;
                            }
                            // Otherwise, open the file
                            handleResourceSelect(res);
                          }}
                          // Optional: Dim opacity for the whole row if expired
                          style={isExpired ? { opacity: 0.7 } : {}}
                        />
                      );
                    })}
                  </View>
                ) : (
                  <View>
                    {user?.role === "admin" && (
                      <Button
                        mode="text"
                        icon="plus"
                        onPress={() => openExerciseDialog(null)}
                      >
                        {t("add_exercise")}
                      </Button>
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
                      exercises.map((ex: any) => (
                        <List.Item
                          key={ex.id}
                          title={ex.title}
                          description={`${t("due")}: ${new Date(ex.deadline).toLocaleDateString()}`}
                          left={(p) => (
                            <List.Icon {...p} icon="clipboard-text" />
                          )}
                          onPress={() => handleExerciseClick(ex)}
                        />
                      ))
                    )}
                  </View>
                )}
              </List.Accordion>
            ))}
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
        </Surface>
      )}

      {(isDesktop || !isDrawerOpen) && (
        <View style={{ flex: 1, backgroundColor: "white" }}>
          <Appbar.Header
            style={{
              backgroundColor: "white",
              borderBottomWidth: 1,
              borderBottomColor: "#eee",
            }}
          >
            {activeResource ? (
              <Appbar.Action
                icon="arrow-left"
                onPress={() => setActiveResource(null)}
              />
            ) : (
              !isDrawerOpen && (
                <Appbar.Action
                  icon="menu"
                  onPress={() => setDrawerOpen(true)}
                />
              )
            )}
            <Appbar.Content
              title={
                activeResource?.title ||
                (activeExercise ? t("exercise_dashboard") : title)
              }
            />
            {activeExercise && (
              <Appbar.Action icon="refresh" onPress={refreshSubmissions} />
            )}
            <Appbar.Action
              icon="calendar-clock"
              onPress={() =>
                router.push({
                  pathname: "/screens/MeetingSchedulerScreen",
                  params: { domain: domain },
                })
              }
            />
            <Appbar.Action icon="home" onPress={() => router.replace("/")} />
          </Appbar.Header>
          {renderMainContent()}
        </View>
      )}

      {/* DIALOGS (Kept standard) */}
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
          {/* Inside the "Edit/New Course" Dialog */}
          <Dialog.Content>
            <TextInput
              label={t("course_name")}
              value={newCourseName}
              onChangeText={setNewCourseName}
              mode="outlined"
              disabled={isUploading}
              style={{ marginBottom: 15 }}
            />

            {/* --- NEW: VISIBILITY SETTINGS SECTION --- */}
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
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <MaterialCommunityIcons
                    name={enableExpiry ? "clock-alert" : "eye"}
                    size={24}
                    color={theme.colors.primary}
                    style={{ marginRight: 10 }}
                  />
                  <View>
                    <Text variant="labelLarge">
                      {t("limited_availability")}
                    </Text>
                    <Text variant="bodySmall" style={{ color: "gray" }}>
                      {enableExpiry
                        ? t("files_expire_on_date")
                        : t("visible_indefinitely")}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={enableExpiry}
                  onValueChange={setEnableExpiry}
                  color={theme.colors.primary}
                />
              </View>

              {/* Date Pickers - Only show if enabled */}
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

            <ScrollView
              style={{
                maxHeight: 200,
                backgroundColor: "#f5f5f5",
                padding: 5,
                borderRadius: 5,
              }}
            >
              {tempFiles.length === 0 && (
                <Text
                  style={{ color: "gray", padding: 20, textAlign: "center" }}
                >
                  {t("no_files_selected")}
                </Text>
              )}

              {tempFiles.map((f, i) => (
                // Inside the Edit Course Dialog ScrollView mapping: {tempFiles.map((f, i) => ( ...

                <View
                  key={i}
                  style={{
                    // Use 'column' on very small screens if needed, but 'row' usually works if we flex correctly
                    flexDirection: "row",
                    alignItems: "center",
                    padding: 8,
                    borderBottomWidth: 1,
                    borderBottomColor: "#e0e0e0",
                    backgroundColor: "white",
                    marginBottom: 2,
                  }}
                >
                  <MaterialCommunityIcons
                    name={
                      f.type === "pdf"
                        ? "file-pdf-box"
                        : f.type === "video"
                          ? "video"
                          : "file-music"
                    }
                    size={24}
                    color="#555"
                  />

                  {/* TEXT CONTAINER */}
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

                    {/* EXPIRATION TEXT - Ensure it renders conditionally */}
                    {f.expiresAt ? (
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          marginTop: 2,
                        }}
                      >
                        <MaterialCommunityIcons
                          name="clock-outline"
                          size={12}
                          color="orange"
                          style={{ marginRight: 4 }}
                        />
                        <Text style={{ fontSize: 11, color: "orange" }}>
                          {new Date(f.expiresAt).toLocaleDateString()}
                        </Text>
                      </View>
                    ) : (
                      <Text
                        style={{ fontSize: 11, color: "green", marginTop: 2 }}
                      >
                        {t("visible_indefinitely")}
                      </Text>
                    )}
                  </View>

                  <IconButton
                    icon="close-circle"
                    size={20}
                    iconColor="red"
                    onPress={() => confirmRemoveFile(i)}
                    disabled={isUploading}
                  />
                </View>
              ))}
            </ScrollView>

            <Button
              mode="outlined"
              icon="plus"
              onPress={pickFiles}
              disabled={isUploading}
              style={{ marginTop: 10 }}
            >
              {t("add_files_batch")}
            </Button>

            {isUploading && (
              <View style={{ marginTop: 15 }}>
                <Text>{uploadStatus}</Text>
                <ProgressBar progress={progress} color={theme.colors.primary} />
              </View>
            )}
          </Dialog.Content>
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

      <Portal>
        <Dialog
          visible={exerciseDialogVisible}
          onDismiss={() => setExerciseDialogVisible(false)}
          style={dialogStyle}
        >
          <Dialog.Title>
            {editingExerciseId ? t("edit_exercise") : t("new_exercise")}
          </Dialog.Title>
          <Dialog.Content>
            <TextInput
              label={t("title")}
              value={exTitle}
              onChangeText={setExTitle}
              mode="outlined"
              style={{ marginBottom: 15 }}
            />
            <TextInput
              label={t("instructions")}
              value={exDesc}
              onChangeText={setExDesc}
              mode="outlined"
              multiline
              numberOfLines={6}
              style={{ marginTop: 10, maxHeight: 150 }}
              render={(props) => (
                <NativeTextInput
                  {...props}
                  style={[
                    props.style,
                    {
                      paddingTop: 10,
                      paddingBottom: 10,
                      textAlignVertical: "top",
                    },
                  ]}
                />
              )}
            />
            <View style={{ width: "100%", marginTop: 20, gap: 10 }}>
              <Text variant="titleSmall" style={{ fontWeight: "bold" }}>
                {t("deadline")}
              </Text>
              <PlatformDatePicker
                label={t("due_date")}
                value={exDate}
                mode="date"
                onChange={setExDate}
              />
              <PlatformDatePicker
                label={t("due_time")}
                value={exDate}
                mode="time"
                onChange={setExDate}
              />
            </View>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setExerciseDialogVisible(false)}>
              {t("cancel")}
            </Button>
            <Button onPress={handleSaveExercise}>
              {editingExerciseId ? t("update") : t("create")}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Portal>
        <Dialog
          visible={gradingDialog}
          onDismiss={() => setGradingDialog(false)}
          style={dialogStyle}
        >
          <Dialog.Title>{t("grade_submission")}</Dialog.Title>
          <Dialog.Content>
            <TextInput
              label={t("grade")}
              value={grade}
              onChangeText={setGrade}
              mode="outlined"
              placeholder="e.g. A+"
            />
            <TextInput
              label={t("feedback")}
              value={feedback}
              onChangeText={setFeedback}
              mode="outlined"
              multiline
              style={{ marginTop: 10 }}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setGradingDialog(false)}>
              {t("cancel")}
            </Button>
            <Button onPress={handleSaveGrade}>{t("save")}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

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
                    {userSearchResults.map((u) => (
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
                    ))}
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
                          <Text
                            numberOfLines={1}
                            style={{ fontWeight: "bold" }}
                          >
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
      <Portal>
        <Dialog
          visible={deleteSubmissionDialogVisible}
          onDismiss={() => setDeleteSubmissionDialogVisible(false)}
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
                }}
                elevation={0}
              >
                <Text style={{ fontWeight: "bold" }}>
                  {t("student")}: {submissionToDelete.student_name}
                </Text>
                <Text style={{ fontSize: 12, color: "gray" }}>
                  {t("file")}: {submissionToDelete.file_type}
                </Text>
              </Surface>
            )}
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDeleteSubmissionDialogVisible(false)}>
              {t("cancel")}
            </Button>
            <Button onPress={executeDeleteSubmission} textColor="red">
              {t("delete")}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
      <Portal>
        <Dialog
          visible={deleteExConfirmationVisible}
          // Prevent user from dismissing by clicking outside during deletion
          onDismiss={() => {
            if (!isUploading) setDeleteExConfirmationVisible(false);
          }}
          style={dialogStyle}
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
              <>
                <Button onPress={() => setDeleteExConfirmationVisible(false)}>
                  {t("cancel")}
                </Button>
                <Button
                  mode="contained"
                  buttonColor="red"
                  onPress={handleDeleteExerciseConfirm}
                >
                  {t("delete")}
                </Button>
              </>
            )}
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  drawer: { borderRightWidth: 1, borderColor: "#ddd", height: "100%" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  fileRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
});
