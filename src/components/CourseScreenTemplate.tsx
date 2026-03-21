import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Dimensions, Platform, StyleSheet, View } from "react-native";
import {
  ActivityIndicator,
  Appbar,
  Text,
  Tooltip,
  useTheme,
} from "react-native-paper";

// Context & DB
import { useAuth } from "../context/AuthContext";
import { db } from "../data_base/supabaseClient";
import { useTranslation } from "../hooks/useTranslation";

// --- NEW EXTRACTED HOOKS ---
import { useCourseRealtime } from "../hooks/useCourseRealtime";
import { useCourseSubmissions } from "../hooks/useCourseSubmissions";

// --- NEW EXTRACTED COMPONENTS ---
import CourseSidebar from "./CourseScreen/CourseSidebar";
import ExerciseDashboard from "./CourseScreen/ExerciseDashboard";
import ResourceViewer from "./CourseScreen/ResourceViewer";

// --- NEW EXTRACTED DIALOGS ---
import AdminUploadDialog from "./CourseScreen/Dialogs/AdminUploadDialog";
import ConfirmationDialogs from "./CourseScreen/Dialogs/ConfirmationDialogs";
import CourseEditorDialog from "./CourseScreen/Dialogs/CourseEditorDialog";
import GradingDialog from "./CourseScreen/Dialogs/GradingDialog";
// Assuming you extracted ExerciseEditorDialog too based on step 1
import { useSmartRouter } from "@/hooks/useSmartRouter";
import { CustomAlert as Alert } from "../../src/components/ui/CustomAlert";
import ExerciseEditorDialog from "./CourseScreen/Dialogs/ExerciseEditorDialog";
import ExerciseSolutionDialog from "./CourseScreen/Dialogs/ExerciseSolutionDialog";
import NoticeDialog from "./CourseScreen/Dialogs/NoticeDialog";

const isDesktop = Dimensions.get("window").width > 800;

const dialogStyle = {
  alignSelf: "center" as "center",
  width: isDesktop ? 500 : Dimensions.get("window").width * 0.9,
  maxHeight: Dimensions.get("window").height * 0.8,
};

type Props = {
  domain: string;
  title: string;
};

export default function CourseScreenTemplate({ domain, title }: Props) {
  const router = useRouter();
  const routerFallback = useSmartRouter(); // Fallback router for deep links and dialogs

  const theme = useTheme();
  const { user } = useAuth();
  const params = useLocalSearchParams();
  const { t } = useTranslation();

  // ==========================================
  // 1. STATE MANAGEMENT (Stays in Main File)
  // ==========================================
  const [sidebarMode, setSidebarMode] = useState("files");
  const [isDrawerOpen, setDrawerOpen] = useState(true);
  const [pdfViewMode, setPdfViewMode] = useState<"pdf" | "text">("pdf");

  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);
  const [activeResource, setActiveResource] = useState<any>(null);
  const [signedResourceUrl, setSignedResourceUrl] = useState<string | null>(
    null,
  );
  const [activeExercise, setActiveExercise] = useState<any>(null);

  const [isDescExpanded, setIsDescExpanded] = useState(false);
  const [jsonContent, setJsonContent] = useState<any>(null);

  // Dialog & Form States
  const [isDialogVisible, setDialogVisible] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const [editingCourseName, setEditingCourseName] = useState("");
  const [newCourseName, setNewCourseName] = useState("");
  const [tempFiles, setTempFiles] = useState<any[]>([]);
  const [enableExpiry, setEnableExpiry] = useState(false);
  const [expiryDate, setExpiryDate] = useState(new Date());

  const [deleteCourseDialogVisible, setDeleteCourseDialogVisible] =
    useState(false);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [fileToDeleteIndex, setFileToDeleteIndex] = useState<number | null>(
    null,
  );

  const [exerciseDialogVisible, setExerciseDialogVisible] = useState(false);
  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(
    null,
  );
  const [exTitle, setExTitle] = useState("");
  const [exDesc, setExDesc] = useState("");
  const [exDate, setExDate] = useState(new Date());
  const [exMaxScore, setExMaxScore] = useState("10");

  const [deleteExConfirmationVisible, setDeleteExConfirmationVisible] =
    useState(false);

  // Grading & Admin Submission States
  const [gradingDialog, setGradingDialog] = useState(false);
  const [gradingMode, setGradingMode] = useState<"single" | "bulk">("single");
  const [selectedSubmission, setSelectedSubmission] = useState<any>(null);
  const [bulkStudentId, setBulkStudentId] = useState<string | null>(null);
  const [grade, setGrade] = useState<number | string>(0);
  const [feedback, setFeedback] = useState("");

  const [adminUploadDialog, setAdminUploadDialog] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [userSearchResults, setUserSearchResults] = useState<any[]>([]);
  const [selectedStudentForUpload, setSelectedStudentForUpload] =
    useState<any>(null);
  const [stagedFileForUpload, setStagedFileForUpload] = useState<any>(null);

  // Student Submission States
  const [submissionType, setSubmissionType] = useState<"file" | "text">("file");
  const [textSubmission, setTextSubmission] = useState("");
  const [editingSubmissionId, setEditingSubmissionId] = useState<string | null>(
    null,
  );
  const [deleteSubmissionDialogVisible, setDeleteSubmissionDialogVisible] =
    useState(false);
  const [submissionToDelete, setSubmissionToDelete] = useState<any>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [solutionDialogVisible, setSolutionDialogVisible] = useState(false);
  // ==========================================
  // 2. EXTRACTED CUSTOM HOOKS
  // ==========================================
  const {
    courses,
    exercises,
    submissions,
    setSubmissions,
    loadingContent,
    setLoadingContent,
    fetchCourses,
    loadExercisesForCourse,
    refreshSubmissions,
  } = useCourseRealtime(
    domain,
    selectedCourse,
    activeExercise,
    user,
    t,
    setActiveResource,
    setActiveExercise,
  );

  const {
    isUploading,
    uploadProgress,
    setIsUploading,
    handleSubmitSolution,
    handleSubmitTextSolution,
  } = useCourseSubmissions(user, activeExercise, refreshSubmissions, t);

  // ==========================================
  // 3. EFFECTS (Deep Linking & URL Signing)
  // ==========================================
  const deepLinkProcessed = useRef<string | null>(null);
  const [notice, setNotice] = useState({
    visible: false,
    title: "",
    message: "",
    icon: "alert-circle",
  });

  const showNotice = (
    title: string,
    message: string,
    icon: string = "alert-circle",
  ) => {
    setNotice({ visible: true, title, message, icon });
  };

  useEffect(() => {
    if (params.targetType && params.targetId && !loadingContent) {
      if (deepLinkProcessed.current !== params.targetId) handleDeepLink();
    }
  }, [params]);

  useEffect(() => {
    let isMounted = true;
    const signUrl = async () => {
      if (!activeResource || !activeResource.path) {
        setSignedResourceUrl(null);
        return;
      }

      // --- NEW: Bypass signing for YouTube links ---
      if (activeResource.type === "youtube") {
        setSignedResourceUrl(activeResource.path); // Just use the raw URL
        return;
      }

      setLoadingContent(true);
      try {
        const url = await db.getSecureImageUrl(activeResource.path);
        if (isMounted) setSignedResourceUrl(url);
      } catch (e) {
        Alert.alert(t("error"), t("error_try_again"));
      } finally {
        if (isMounted) setLoadingContent(false);
      }
    };
    signUrl();
    return () => {
      isMounted = false;
    };
  }, [activeResource]);

  // ==========================================
  // 4. CORE FUNCTIONS (Preserved exactly as they were)
  // ==========================================
  const handleDeepLink = async () => {
    const type = params.targetType as string;
    const id = params.targetId as string;

    if (deepLinkProcessed.current === id) return;
    deepLinkProcessed.current = id;

    // --- FIX: CLOSE DRAWER IMMEDIATELY ---
    if (!isDesktop) {
      setDrawerOpen(false);
    }

    setLoadingContent(true);

    try {
      const listPromise = fetchCourses();
      let resource = null;
      let exercise = null;

      if (type === "course") {
        resource = await db.getCourseResourceById(id);
      } else if (type === "exercise") {
        exercise = await db.getExerciseById(id);
      }

      await listPromise;

      // --- SAFETY CHECK (REPLACED ALERT WITH SHOWNOTICE) ---
      if (!resource && !exercise) {
        setLoadingContent(false);
        showNotice(
          t("notice") || "Not Found",
          t("content_no_longer_available") ||
            "This material has been removed or deleted.",
          "delete-variant",
        );
        return;
      }

      // --- EXPIRY CHECK (REPLACED ALERT WITH SHOWNOTICE) ---
      if (type === "course" && resource) {
        const now = new Date();
        const expiryDate = resource.expires_at
          ? new Date(resource.expires_at)
          : null;
        const isAdmin = user?.role === "admin";

        if (expiryDate && expiryDate < now && !isAdmin) {
          setLoadingContent(false);
          showNotice(
            t("expired") || "Expired",
            t("content_has_expired_message") ||
              "This material is no longer available.",
            "clock-alert",
          );
          return;
        }

        // --- SUCCESS: LOAD CONTENT ---
        setSidebarMode("files");
        setSelectedCourse(resource.course_name);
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
      }
    } catch (e) {
      setLoadingContent(false);
      showNotice(t("error"), t("error_try_again"), "alert-circle");
    } finally {
      // Small delay ensures the UI is ready to render the document or notice
      setTimeout(() => setLoadingContent(false), 300);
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
        Alert.alert(t("error"), t("error_try_again"));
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

  const handleSaveSolution = async (
    items: any[],
    availableDate: Date,
    expiryDate: Date | null,
  ) => {
    if (!activeExercise || !user) return;
    setIsUploading(true);
    setProgress(0.1);

    try {
      const finalItems = [];
      const total = items.length;

      // Loop only processes files, does NOT send emails
      for (let i = 0; i < total; i++) {
        const item = items[i];

        if (item.type === "text" || item.isExisting) {
          finalItems.push(item);
        } else {
          setProgress((i / total) * 0.8);
          const publicUrl = await db.uploadCourseFile(
            item.uri,
            "Solutions",
            domain,
            item.name,
          );
          if (!publicUrl) throw new Error("Upload failed for " + item.name);

          let parsedData = null;
          if (item.type === "pdf") {
            parsedData = await db.parsePdfOnServer(publicUrl);
          }

          finalItems.push({
            id: item.id,
            type: item.type,
            title: item.name,
            path: publicUrl,
            parsedData: parsedData,
          });
        }
      }

      setProgress(0.9);
      const jsonStr = JSON.stringify(finalItems);
      const availStr = availableDate.toISOString();
      const expStr = expiryDate ? expiryDate.toISOString() : null;

      const success = await db.saveExerciseSolution(
        activeExercise.id,
        jsonStr,
        availStr,
        expStr,
      );

      if (success) {
        setProgress(1.0);

        // 1. Helper to format dates consistently
        const formatReadable = (d: Date) =>
          d.toLocaleDateString() +
          " " +
          d.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          });

        // 2. Prepare the date range string
        const startStr = formatReadable(availableDate);
        let dateContext = `${t("available_from") || "Available from"}: ${startStr}`;

        if (expiryDate) {
          const endStr = formatReadable(expiryDate);
          dateContext += `\n${t("closes_on") || "Closes on"}: ${endStr}`;
        }

        // 3. SEND BROADCAST
        await db.sendBroadcast(
          domain,
          user.user_id,
          "solution",
          activeExercise.title, // Title of the notification
          activeExercise.id,
          dateContext, // Body/Extra details showing the date range
        );

        Alert.alert(
          t("success") || "Success",
          t("solution_saved_success") || "Solution saved successfully",
        );
        setSolutionDialogVisible(false);
        handleManualRefresh();
      }
    } catch (e) {
      console.error(e);
      Alert.alert(t("error"), "Failed to save solution");
    } finally {
      setIsUploading(false);
      setProgress(0);
    }
  };

  const handleSolutionFileClick = (item: any) => {
    // Send it to the ResourceViewer
    setActiveResource({
      id: item.id,
      title: item.title,
      type: item.type,
      path: item.path,
    });

    // If it's a PDF with parsed data, feed it to the JSON viewer
    if (item.type === "pdf" && item.parsedData) {
      setJsonContent(normalizeJson(item.parsedData));
    } else {
      setJsonContent(null);
    }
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

  const handleViewSubmission = async (sub: any) => {
    // 1. Reset View State
    setActiveResource(null);
    setSignedResourceUrl(null);
    setJsonContent(null);

    // 2. HANDLE PLAIN TEXT (Fixing the Infinite Load)
    if (sub.file_type === "text") {
      // IMPORTANT: Ensure loading is FALSE immediately
      setLoadingContent(false);

      setActiveResource({
        id: sub.id,
        title: `${sub.student_name || "Student"} - ${t("response")}`,
        type: "text",
        // We use content_json for the text body. Fallback to file_url if legacy.
        content: sub.content_json || sub.file_url || "No content provided.",
      });
      return; // Stop here, do not proceed to URL signing
    }

    // 3. HANDLE FILES (PDF, Image, Video) - These need loading
    setLoadingContent(true);
    try {
      const signedUrl = await db.getSecureImageUrl(sub.file_url);

      if (!signedUrl) {
        setLoadingContent(false);
        Alert.alert(t("error"), t("file_not_found"));
        return;
      }

      // Handle PDF specific JSON extraction
      if (sub.file_type === "pdf") {
        if (sub.content_json) {
          setJsonContent(normalizeJson(sub.content_json));
        }
        setPdfViewMode("pdf");
      }

      // Set global URL and Resource
      setSignedResourceUrl(signedUrl);
      setActiveResource({
        id: sub.id,
        title: `${sub.student_name || "Student"} - ${sub.file_type.toUpperCase()}`,
        type: sub.file_type,
        path: sub.file_url,
      });
    } catch (e) {
      //console.error(e);
      Alert.alert(t("error"), t("error_try_again"));
    } finally {
      // ALWAYS Turn off loading for files
      setLoadingContent(false);
    }
  };

  const handleEditText = (sub: any) => {
    setSubmissionType("text");
    setTextSubmission(sub.content_json || "");
    setEditingSubmissionId(sub.id);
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
      //console.error("Pick files error:", err);
      Alert.alert(t("error"), t("file_selection_failed"));
    }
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

  const handleSaveCourse = async () => {
    const finalName = newCourseName.trim();
    if (!finalName) {
      Alert.alert(t("error"), t("name_required"));
      return;
    }

    setIsUploading(true);
    setProgress(0.1);
    setUploadStatus(t("saving_changes") || "Saving changes...");

    try {
      const globalExpiryStr = enableExpiry ? expiryDate.toISOString() : null;

      // --- STEP 1: Update Course Name (If Editing) ---
      if (editingCourseName && editingCourseName !== finalName) {
        const nameUpdated = await db.updateCourseName(
          editingCourseName,
          finalName,
          domain,
        );
        if (!nameUpdated) throw new Error("Failed to update course name");
        setSelectedCourse(finalName);
      }

      // --- STEP 2: Update EXISTING Files' Expiry Dates ---
      const existingFiles = tempFiles.filter((f) => f.isExisting);
      for (const f of existingFiles) {
        const fileExpiry = enableExpiry ? globalExpiryStr : f.expiresAt;
        await db.updateFileExpiry(f.id, fileExpiry);
      }

      // --- STEP 3: Upload NEW Files ---
      const newFilesToUpload = tempFiles.filter((f) => !f.isExisting);
      const totalFiles = newFilesToUpload.length;

      let uploadedCount = 0;
      let referenceId = ""; // To hold an ID for the deep link

      for (let i = 0; i < totalFiles; i++) {
        const file = newFilesToUpload[i];
        setUploadStatus(`Processing ${file.title} (${i + 1}/${totalFiles})...`);

        let publicUrl = null;

        if (file.type === "youtube") {
          publicUrl = file.uri;
        } else {
          publicUrl = await db.uploadCourseFile(
            file.uri,
            finalName,
            domain,
            file.title,
          );
        }

        if (!publicUrl) continue;

        let parsedData = null;
        if (file.type === "pdf") {
          setUploadStatus(t("processing_pdf"));
          parsedData = await db.parsePdfOnServer(publicUrl);
        }

        const fileExpiration = enableExpiry ? globalExpiryStr : file.expiresAt;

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
          if (newEntry) {
            uploadedCount++;
            if (!referenceId) referenceId = newEntry.course_id; // Grab the first uploaded ID for the link
          }
        }
      }

      // --- STEP 4: Finalize & SEND ONE BROADCAST ---
      setProgress(1.0);
      setUploadStatus("Done!");

      await fetchCourses();

      // IF files were actually uploaded, send ONE broadcast
      if (uploadedCount > 0 && user) {
        // 1. Helper to format dates cleanly (Added TS Types)
        const formatReadable = (dateStr: string | Date | null) => {
          if (!dateStr) return null;
          const d = new Date(dateStr);
          return (
            d.toLocaleDateString() +
            " " +
            d.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })
          );
        };

        // 2. Determine Expiry Context for the notification
        let expiryContext = "";

        if (enableExpiry && expiryDate) {
          expiryContext = `\n⏳ ${t("closes_on") || "Closes on"}: ${formatReadable(expiryDate)}`;
        } else {
          // Extract valid individual expiries
          const validExpiries = newFilesToUpload
            .map((f) => f.expiresAt)
            .filter(Boolean);

          const formattedExpiries = validExpiries.map(formatReadable);
          const uniqueExpiries = [...new Set(formattedExpiries)];

          if (uniqueExpiries.length === 1) {
            expiryContext = `\n⏳ ${t("closes_on") || "Closes on"}: ${uniqueExpiries[0]}`;
          } else if (uniqueExpiries.length > 1) {
            expiryContext = `\n⏳ ${t("various_closing_dates") || "Multiple closing dates apply"}`;
          }
        }

        // 3. Generate Dynamic Icons (Added TS Types)
        const getIconForType = (type: string) => {
          if (type === "pdf") return "📄";
          if (type === "video") return "🎥";
          if (type === "audio") return "🎧";
          if (type === "youtube") return "📺";
          if (type === "image") return "🖼️";
          return "📎";
        };

        // Map types to icons and remove duplicates
        const uniqueIcons = [
          ...new Set(newFilesToUpload.map((f) => getIconForType(f.type))),
        ].join("");

        // 4. Construct the rich notification body (Removed 'projects' error)
        // This combines the Course Name + Icons + Item Count + Expiry Date
        const richNotificationBody = `${finalName}\n${uniqueIcons} ${uploadedCount} ${t("new_items_added") || "new item(s) added"}${expiryContext}`;

        // 5. Send the broadcast
        await db.sendBroadcast(
          domain,
          user.user_id,
          "course",
          richNotificationBody, // 4th param: This becomes the actual Push Notification body on the phone
          referenceId,
          `${uploadedCount} new item(s) added.`, // 6th param: extra_details (kept for your DB records)
        );
      }

      setTimeout(() => {
        setIsUploading(false);
        setDialogVisible(false);
        Alert.alert(t("success"), t("course_saved"));
      }, 500);
    } catch (error) {
      console.error("Save failed:", error);
      setIsUploading(false);
      Alert.alert(t("error"), t("error_try_again"));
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

    const maxScoreNum = parseInt(exMaxScore);
    if (isNaN(maxScoreNum) || maxScoreNum <= 0) {
      Alert.alert(
        t("error"),
        t("enter_valid_max_score") || "Please enter a valid max score number",
      );
      return;
    }

    if (editingExerciseId) {
      const success = await db.updateExercise(
        editingExerciseId,
        exTitle,
        exDesc,
        exDate,
        maxScoreNum,
      );
      if (success) {
        Alert.alert(t("success"), t("exercise_updated"));
        if (activeExercise && activeExercise.id === editingExerciseId) {
          setActiveExercise({
            ...activeExercise,
            title: exTitle,
            description: exDesc,
            deadline: exDate.toISOString(),
            max_score: maxScoreNum,
          });
        }
        if (selectedCourse) loadExercisesForCourse(selectedCourse);
      }
    } else {
      const newEx = await db.createExercise(
        selectedCourse,
        exTitle,
        exDesc,
        exDate,
        domain,
        maxScoreNum,
      );
      if (newEx && user) {
        // --- SEND BROADCAST FOR NEW EXERCISE ---
        const deadlineStr = exDate.toLocaleDateString();
        await db.sendBroadcast(
          domain,
          user.user_id,
          "exercise",
          exTitle,
          newEx.id,
          `Due on: ${deadlineStr} (Max Score: ${maxScoreNum})`, // Context!
        );

        Alert.alert(t("success"), t("exercise_posted"));
        if (selectedCourse) loadExercisesForCourse(selectedCourse);
      }
    }
    setExerciseDialogVisible(false);
  };

  const handleSaveGrade = async () => {
    try {
      const gradeNum = parseInt(grade as any);
      if (isNaN(gradeNum)) {
        Alert.alert(
          t("error"),
          t("grade_must_be_number") || "Grade must be a number",
        );
        return;
      }

      if (
        activeExercise &&
        gradeNum > parseInt(activeExercise.max_score as any)
      ) {
        Alert.alert(
          t("error"),
          `${t("grade_cannot_exceed") || "Grade cannot exceed"} ${activeExercise.max_score}`,
        );
        return;
      }

      let success = false;

      // A. BULK GRADING (General Grade)
      if (gradingMode === "bulk" && bulkStudentId && activeExercise) {
        if (user) {
          success = await db.gradeStudentBulk(
            activeExercise.id,
            bulkStudentId,
            gradeNum,
            feedback,
          );
        }
      }
      // B. SINGLE FILE GRADING
      else if (selectedSubmission) {
        const result = await db.gradeSubmission(
          selectedSubmission.id,
          gradeNum,
          feedback,
        );
        success = result && result.success !== false;
      }

      if (success && user && activeExercise) {
        // --- SEND BROADCAST FOR GRADES ---
        // Note: As requested, this broadcasts that grades are out for this exercise.
        await db.sendBroadcast(
          domain,
          user.user_id,
          "grade",
          activeExercise.title,
          activeExercise.id,
          `${t("grade_feedback_available")}`, // Context
        );

        setGradingDialog(false);
        const subs = await db.getSubmissions(activeExercise.id);
        setSubmissions(subs);

        Alert.alert(t("success"), t("grading_saved"));
      } else {
        Alert.alert(t("error"), t("save_failed"));
      }
    } catch (error) {
      console.error("Grading error:", error);
      Alert.alert(t("error"), t("save_failed") || "An error occurred");
    }
  };

  const pickFileForStudent = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["*/*"],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        // Just save it to state for preview
        setStagedFileForUpload(result.assets[0]);
      }
    } catch (err) {
      //.error("Error picking file:", err);
      Alert.alert(t("error"), t("error_try_again"));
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

  const confirmUploadForStudent = async () => {
    if (!selectedStudentForUpload || !stagedFileForUpload) return;

    setIsUploading(true);
    setProgress(0.1);

    // FIX: Robust check instead of defaulting everything to "image"
    let type = "file";
    const mime = stagedFileForUpload.mimeType?.toLowerCase() || "";
    const name = stagedFileForUpload.name.toLowerCase();

    if (mime.includes("pdf") || name.endsWith(".pdf")) type = "pdf";
    else if (mime.includes("image") || name.match(/\.(jpg|jpeg|png|gif|webp)$/))
      type = "image";
    else if (mime.includes("video") || name.match(/\.(mp4|mov|avi|webm|mkv)$/))
      type = "video";
    else if (mime.includes("audio") || name.match(/\.(mp3|ogg|wav|m4a|aac)$/))
      type = "audio";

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

  const promptDeleteSubmission = (sub: any) => {
    setSubmissionToDelete(sub);
    setDeleteSubmissionDialogVisible(true);
  };

  const executeDeleteSubmission = async () => {
    if (!submissionToDelete) return;

    setIsUploading(true); // Show loading spinner

    try {
      const success = await db.deleteSubmission(submissionToDelete.id);

      if (success) {
        // Remove from local state immediately (Optimistic update)
        setSubmissions((prev) =>
          prev.filter((s) => s.id !== submissionToDelete.id),
        );

        // Close Dialog
        setDeleteSubmissionDialogVisible(false);
        setSubmissionToDelete(null);

        // If we were editing this specific text, exit edit mode
        if (editingSubmissionId === submissionToDelete.id) {
          setEditingSubmissionId(null);
          setTextSubmission("");
          setSubmissionType("file");
        }
      } else {
        Alert.alert(t("error"), "Failed to delete submission");
      }
    } catch (e) {
      //console.error(e);
      Alert.alert(t("error"), t("error_try_again"));
    } finally {
      setIsUploading(false);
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
      //console.error("Delete failed", error);
      setIsUploading(false);
      setFileToDeleteIndex(null);
      Alert.alert(t("error"), t("error_try_again"));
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

  const handleReorderCourse = async (
    courseName: string,
    direction: "up" | "down",
  ) => {
    // 1. Get current order of courses
    const courseNames = Object.keys(courses);
    const index = courseNames.indexOf(courseName);

    // 2. Swap positions based on direction
    if (direction === "up" && index > 0) {
      [courseNames[index - 1], courseNames[index]] = [
        courseNames[index],
        courseNames[index - 1],
      ];
    } else if (direction === "down" && index < courseNames.length - 1) {
      [courseNames[index + 1], courseNames[index]] = [
        courseNames[index],
        courseNames[index + 1],
      ];
    } else {
      return; // Already at top or bottom
    }

    // 3. Optimistically update UI so it feels instant
    const reorderedCourses: Record<string, any[]> = {};
    courseNames.forEach((name) => {
      reorderedCourses[name] = courses[name];
    });
    // If you extracted 'setCourses' from useCourseRealtime hook, use it here:
    // setCourses(reorderedCourses);

    // 4. Save to Database
    setIsUploading(true); // Reusing the top loader bar
    const success = await db.updateAllCourseOrders(courseNames, domain);

    if (success) {
      await fetchCourses(); // Sync with actual DB state
    } else {
      Alert.alert(t("error") || "Error", "Failed to reorder courses.");
    }
    setIsUploading(false);
  };

  const handleReorderExercise = async (
    exerciseId: string,
    direction: "up" | "down",
  ) => {
    const currentIds = exercises.map((ex: any) => ex.id);
    const index = currentIds.indexOf(exerciseId);

    // Swap positions based on direction
    if (direction === "up" && index > 0) {
      [currentIds[index - 1], currentIds[index]] = [
        currentIds[index],
        currentIds[index - 1],
      ];
    } else if (direction === "down" && index < currentIds.length - 1) {
      [currentIds[index + 1], currentIds[index]] = [
        currentIds[index],
        currentIds[index + 1],
      ];
    } else {
      return;
    }

    setIsUploading(true); // Show progress bar at top

    // Save to DB
    const success = await db.updateAllExerciseOrders(currentIds);

    if (success && selectedCourse) {
      await loadExercisesForCourse(selectedCourse); // Refresh the list from the hook
    } else {
      Alert.alert(t("error") || "Error", "Failed to reorder exercises.");
    }

    setIsUploading(false);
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
      Alert.alert(t("error"), t("error_try_again"));
      setIsUploading(false);
      setDeleteExConfirmationVisible(false);
    }
  };

  // --- MANUAL REFRESH ---
  const handleManualRefresh = useCallback(async () => {
    console.log("Refresh triggered!"); // You can add this to test in your console

    setIsRefreshing(true);
    try {
      // These functions are now guaranteed to be the latest versions from the hook
      await fetchCourses();

      if (selectedCourse) {
        await loadExercisesForCourse(selectedCourse);
      }

      if (activeExercise) {
        // We re-fetch the exercise directly to get the latest version
        const freshExercise = await db.getExerciseById(activeExercise.id);
        if (!freshExercise) {
          setActiveExercise(null);
          Alert.alert(t("notice"), t("exercise_no_longer_available"));
        } else {
          setActiveExercise(freshExercise);
          await refreshSubmissions(); // Then refresh its submissions
        }
      }
    } catch (e) {
      console.error("Manual refresh failed:", e);
      Alert.alert(t("error"), t("error_try_again"));
    } finally {
      console.log("Refresh triggered!-----"); // You can add this to test in your console
      setTimeout(() => setIsRefreshing(false), 500);
    }
  }, [
    fetchCourses,
    selectedCourse,
    loadExercisesForCourse,
    activeExercise,
    refreshSubmissions,
    setIsRefreshing,
    setActiveExercise,
    t,
  ]);

  const handleBack = () => {
    // 1. If a specific file/resource is open, close it first
    if (activeResource) {
      setActiveResource(null);
      setSignedResourceUrl(null);
      setJsonContent(null);
      return;
    }
    // 2. If an exercise dashboard is open, close it to go back to "Empty View"
    if (activeExercise) {
      setActiveExercise(null);
      return;
    }
  };

  const handleDeleteSolution = async (exerciseId: string) => {
    setIsUploading(true);
    try {
      const success = await db.deleteExerciseSolution(exerciseId);
      if (success) {
        setSolutionDialogVisible(false);
        Alert.alert(
          t("success"),
          t("solution_deleted_success") || "Solution deleted successfully",
        );
        handleManualRefresh(); // Refresh data to update UI
      } else {
        Alert.alert(t("error"), t("delete_failed"));
      }
    } catch (e) {
      Alert.alert(t("error"), t("error_try_again"));
    } finally {
      setIsUploading(false);
    }
  };

  // ==========================================
  // 5. RENDER HELPERS
  // ==========================================
  const renderMainContent = () => {
    if (isRefreshing) {
      return (
        <View style={[styles.center, { backgroundColor: "white" }]}>
          <ActivityIndicator
            size="large"
            animating={true}
            color={theme.colors.primary}
          />
          <Text style={{ marginTop: 15, color: "gray", fontWeight: "bold" }}>
            {t("refreshing_data") || "Refreshing data..."}
          </Text>
        </View>
      );
    }
    if (activeResource) {
      return (
        <ResourceViewer
          activeResource={activeResource}
          setActiveResource={setActiveResource}
          signedResourceUrl={signedResourceUrl}
          loadingContent={loadingContent}
          pdfViewMode={pdfViewMode}
          setPdfViewMode={setPdfViewMode}
          jsonContent={jsonContent}
          t={t}
        />
      );
    }

    if (activeExercise) {
      return (
        <ExerciseDashboard
          activeExercise={activeExercise}
          submissions={submissions}
          user={user}
          theme={theme}
          t={t}
          isUploading={isUploading}
          uploadProgress={uploadProgress}
          editingSubmissionId={editingSubmissionId}
          submissionType={submissionType}
          setSubmissionType={setSubmissionType}
          textSubmission={textSubmission}
          setTextSubmission={setTextSubmission}
          setEditingSubmissionId={setEditingSubmissionId}
          handleSubmitTextSolution={() =>
            handleSubmitTextSolution(
              textSubmission,
              editingSubmissionId,
              () => {
                setTextSubmission("");
                setEditingSubmissionId(null);
                setSubmissionType("file");
              },
            )
          }
          handleSubmitSolution={handleSubmitSolution}
          isDescExpanded={isDescExpanded}
          setIsDescExpanded={setIsDescExpanded}
          openExerciseDialog={openExerciseDialog}
          setDeleteExConfirmationVisible={setDeleteExConfirmationVisible}
          setAdminUploadDialog={setAdminUploadDialog}
          handleViewSubmission={handleViewSubmission}
          handleEditText={handleEditText}
          promptDeleteSubmission={promptDeleteSubmission}
          handleDeleteSubmission={promptDeleteSubmission}
          setGradingMode={setGradingMode}
          setBulkStudentId={setBulkStudentId}
          setGrade={setGrade}
          setFeedback={setFeedback}
          setGradingDialog={setGradingDialog}
          setSelectedSubmission={setSelectedSubmission}
          setSolutionDialogVisible={setSolutionDialogVisible}
          setActiveResource={setActiveResource} // So students can view the solution file
          domain={domain} // Needed for parsing links
          handleSolutionFileClick={handleSolutionFileClick} // <--- PASS THIS
        />
      );
    }

    // Default Empty State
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

  // ==========================================
  // 6. MAIN RENDER
  // ==========================================
  return (
    <View style={{ flex: 1, flexDirection: "row" }}>
      {/* 1. EXTRACTED SIDEBAR */}
      <CourseSidebar
        isDrawerOpen={isDrawerOpen}
        setDrawerOpen={setDrawerOpen}
        isDesktop={isDesktop}
        title={title}
        sidebarMode={sidebarMode}
        switchSidebarMode={switchSidebarMode}
        courses={courses}
        selectedCourse={selectedCourse}
        toggleCourseAccordion={toggleCourseAccordion}
        user={user}
        openEditor={openEditor}
        handleResourceSelect={handleResourceSelect}
        openExerciseDialog={openExerciseDialog}
        exercises={exercises}
        handleExerciseClick={handleExerciseClick}
        theme={theme}
        t={t}
        domain={domain}
        fetchCourses={fetchCourses}
        handleReorderCourse={handleReorderCourse}
        handleReorderExercise={handleReorderExercise}
        loadExercisesForCourse={loadExercisesForCourse}
      />

      {/* 2. MAIN CONTENT AREA */}
      {(isDesktop || !isDrawerOpen) && (
        <View style={{ flex: 1, backgroundColor: "white" }}>
          <Appbar.Header
            style={{
              backgroundColor: "white",
              borderBottomWidth: 1,
              borderBottomColor: "#eee",
            }}
          >
            {activeResource || activeExercise ? (
              <Appbar.Action icon="arrow-left" onPress={handleBack} />
            ) : (
              !isDesktop &&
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
                (activeExercise ? activeExercise.title : title)
              }
              titleStyle={{ fontSize: 18, fontWeight: "bold" }}
            />

            <Tooltip title={t("refresh_page") || "Refresh Data"}>
              <Appbar.Action icon="refresh" onPress={handleManualRefresh} />
            </Tooltip>
            <Tooltip title={t("index_schedule_meeting") || "Schedule Meeting"}>
              <Appbar.Action
                icon="calendar-clock"
                onPress={() =>
                  router.push({
                    pathname: "/screens/MeetingSchedulerScreen",
                    params: { domain: domain },
                  })
                }
              />
            </Tooltip>
            <Tooltip title={t("go_home") || "Go Home"}>
              <Appbar.Action
                icon="home"
                onPress={() => routerFallback.smartBack("/")}
              />
            </Tooltip>
          </Appbar.Header>

          {renderMainContent()}
        </View>
      )}

      {/* ========================================== */}
      {/* 3. EXTRACTED DIALOGS & PORTALS             */}
      {/* ========================================== */}
      <CourseEditorDialog
        isDialogVisible={isDialogVisible}
        setDialogVisible={setDialogVisible}
        isUploading={isUploading}
        editingCourseName={editingCourseName}
        newCourseName={newCourseName}
        setNewCourseName={setNewCourseName}
        enableExpiry={enableExpiry}
        setEnableExpiry={setEnableExpiry}
        expiryDate={expiryDate}
        setExpiryDate={setExpiryDate}
        tempFiles={tempFiles}
        setTempFiles={setTempFiles}
        confirmRemoveFile={confirmRemoveFile}
        pickFiles={pickFiles}
        uploadStatus={uploadStatus}
        progress={uploadProgress}
        setDeleteCourseDialogVisible={setDeleteCourseDialogVisible}
        handleSaveCourse={handleSaveCourse}
        theme={theme}
        t={t}
        dialogStyle={dialogStyle}
      />

      <ExerciseEditorDialog
        exerciseDialogVisible={exerciseDialogVisible}
        setExerciseDialogVisible={setExerciseDialogVisible}
        editingExerciseId={editingExerciseId}
        exTitle={exTitle}
        setExTitle={setExTitle}
        exDesc={exDesc}
        setExDesc={setExDesc}
        exMaxScore={exMaxScore}
        setExMaxScore={setExMaxScore}
        exDate={exDate}
        setExDate={setExDate}
        handleSaveExercise={handleSaveExercise}
        t={t}
        dialogStyle={dialogStyle}
      />

      <GradingDialog
        gradingDialog={gradingDialog}
        setGradingDialog={setGradingDialog}
        activeExercise={activeExercise}
        grade={grade}
        setGrade={setGrade}
        feedback={feedback}
        setFeedback={setFeedback}
        handleSaveGrade={handleSaveGrade}
        t={t}
        dialogStyle={dialogStyle}
      />

      <AdminUploadDialog
        adminUploadDialog={adminUploadDialog}
        setAdminUploadDialog={setAdminUploadDialog}
        isUploading={isUploading}
        userSearchQuery={userSearchQuery}
        handleUserSearch={handleUserSearch}
        userSearchResults={userSearchResults}
        selectedStudentForUpload={selectedStudentForUpload}
        setSelectedStudentForUpload={setSelectedStudentForUpload}
        stagedFileForUpload={stagedFileForUpload}
        setStagedFileForUpload={setStagedFileForUpload}
        progress={uploadProgress}
        confirmUploadForStudent={confirmUploadForStudent}
        pickFileForStudent={pickFileForStudent}
        theme={theme}
        t={t}
        dialogStyle={dialogStyle}
      />

      <ConfirmationDialogs
        deleteConfirmVisible={deleteConfirmVisible}
        setDeleteConfirmVisible={setDeleteConfirmVisible}
        fileToDeleteIndex={fileToDeleteIndex}
        tempFiles={tempFiles}
        handleConfirmDeleteExisting={handleConfirmDeleteExisting}
        deleteCourseDialogVisible={deleteCourseDialogVisible}
        setDeleteCourseDialogVisible={setDeleteCourseDialogVisible}
        editingCourseName={editingCourseName}
        handleDeleteCourseConfirm={handleDeleteCourseConfirm}
        deleteSubmissionDialogVisible={deleteSubmissionDialogVisible}
        setDeleteSubmissionDialogVisible={setDeleteSubmissionDialogVisible}
        submissionToDelete={submissionToDelete}
        executeDeleteSubmission={executeDeleteSubmission}
        deleteExConfirmationVisible={deleteExConfirmationVisible}
        setDeleteExConfirmationVisible={setDeleteExConfirmationVisible}
        handleDeleteExerciseConfirm={handleDeleteExerciseConfirm}
        isUploading={isUploading}
        theme={theme}
        t={t}
      />
      <NoticeDialog
        {...notice}
        onDismiss={() => setNotice({ ...notice, visible: false })}
        t={t}
        theme={theme}
        dialogStyle={dialogStyle}
      />
      <ExerciseSolutionDialog
        visible={solutionDialogVisible}
        onDismiss={() => setSolutionDialogVisible(false)}
        activeExercise={activeExercise}
        onSaveSolution={handleSaveSolution}
        onDeleteSolution={handleDeleteSolution}
        isUploading={isUploading}
        uploadProgress={progress}
        t={t}
        theme={theme}
        dialogStyle={dialogStyle}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
});
