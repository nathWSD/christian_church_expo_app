import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Dimensions, Platform, StyleSheet, View } from "react-native";
import {
  ActivityIndicator,
  Appbar,
  Menu,
  Text,
  Tooltip,
  useTheme,
} from "react-native-paper";
// Context & DB
import { useAuth } from "../context/AuthContext";
import { db, supabase } from "../data_base/supabaseClient";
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
import CertificateGeneratorDialog from "./CourseScreen/Dialogs/CertificateGeneratorDialog";
import ExerciseEditorDialog from "./CourseScreen/Dialogs/ExerciseEditorDialog";
import ExerciseSolutionDialog from "./CourseScreen/Dialogs/ExerciseSolutionDialog";
import NoticeDialog from "./CourseScreen/Dialogs/NoticeDialog";
import StudentProgressDashboard from "./CourseScreen/Dialogs/StudentProgressDashboard";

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

  useFocusEffect(
    React.useCallback(() => {
      let isMounted = true;
      const initReadState = async () => {
        if (user && domain) {
          // 1. Capture the timestamp (from Home Screen params OR fetch if Deep Linked)
          if (params.lastSeen && !sessionLastSeen) {
            setSessionLastSeen(params.lastSeen as string);
          } else if (!sessionLastSeen) {
            try {
              const { data } = await supabase
                .from("user_last_seen")
                .select("last_seen_at")
                .eq("user_id", user.user_id)
                .eq("domain_slug", domain)
                .single();
              if (isMounted)
                setSessionLastSeen(
                  data?.last_seen_at || "1970-01-01T00:00:00Z",
                );
            } catch (e) {
              if (isMounted) setSessionLastSeen("1970-01-01T00:00:00Z");
            }
          }

          // 2. Mark this course domain as "seen" in the Database
          db.markDomainAsRead(user.user_id, domain).catch((err) => {
            //console.error("Failed to mark course as read:", err);
          });
        }
      };
      initReadState();
      return () => {
        isMounted = false;
      };
    }, [user, domain, params.lastSeen]),
  );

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
  const [enableVisibility, setEnableVisibility] = useState(false);
  const [visibilityDate, setVisibilityDate] = useState(new Date());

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
  const [certificateDialogVisible, setCertificateDialogVisible] =
    useState(false);
  const [myCertificateUrl, setMyCertificateUrl] = useState<string | null>(null);
  const [progressDialogVisible, setProgressDialogVisible] = useState(false);
  const [headerMenuVisible, setHeaderMenuVisible] = useState(false);
  const menuLock = useRef(false);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [sessionLastSeen, setSessionLastSeen] = useState<string | null>(null);
  const [viewedItems, setViewedItems] = useState<Set<string>>(new Set());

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
  } = useCourseSubmissions(user, activeExercise, refreshSubmissions, t, domain);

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
      if (
        !activeResource ||
        (!activeResource.path && !activeResource.content)
      ) {
        setSignedResourceUrl(null);
        return;
      }

      // --- NEW: BYPASS SIGNING FOR LOCAL PREVIEWS & YOUTUBE ---
      const path = activeResource.path || "";
      if (
        activeResource.type === "youtube" ||
        path.startsWith("blob:") ||
        path.startsWith("file:") ||
        path.startsWith("content:")
      ) {
        setSignedResourceUrl(path);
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

  useEffect(() => {
    const fetchCert = async () => {
      // Safely check if user exists and is a student
      if (user && user.role !== "admin") {
        const url = await db.getMyCertificate(
          user.user_id,
          "Full Curriculum",
          domain,
        );
        setMyCertificateUrl(url);
      } else {
        setMyCertificateUrl(null);
      }
    };
    fetchCert();
  }, [user, domain]); // Removed selectedCourse dependency

  const markItemViewed = useCallback((id: string) => {
    setViewedItems((prev) => {
      const updated = new Set(prev);
      updated.add(id);
      return updated;
    });
  }, []);

  // ==========================================
  // 4. CORE FUNCTIONS (Preserved exactly as they were)
  // ==========================================
  const handleDeepLink = async () => {
    const type = params.targetType as string;
    const id = params.targetId as string;

    if (deepLinkProcessed.current === id) return;
    deepLinkProcessed.current = id;

    if (!isDesktop) setDrawerOpen(false);
    setLoadingContent(true);

    try {
      const listPromise = fetchCourses();
      if (type === "certificate") {
        await listPromise;

        if (user) {
          const certUrl = await db.getMyCertificate(
            user.user_id,
            "Full Curriculum",
            domain,
          );

          if (certUrl) {
            setActiveResource({
              id: "certificate_view",
              title: `${t("my_certificate") || "My Certificate"} - ${title}`,
              type: "pdf",
              path: certUrl,
            });
            setPdfViewMode("pdf");
            setActiveExercise(null);
            setLoadingContent(false);
            return;
          }
        }
      }
      let resource = null;
      let exercise = null;

      if (type === "course") resource = await db.getCourseResourceById(id);
      else if (type === "exercise") exercise = await db.getExerciseById(id);

      await listPromise;

      if (!resource && !exercise) {
        setLoadingContent(false);
        showNotice(
          t("notice") || "Not Found",
          t("content_no_longer_available") || "This material has been removed.",
          "delete-variant",
        );
        return;
      }

      // --- VISIBILITY & EXPIRY CHECK ---
      if (type === "course" && resource) {
        const now = new Date();
        const isAdmin = user?.role === "admin";

        // NEW: Check if visible yet
        if (
          resource.visible_from &&
          new Date(resource.visible_from) > now &&
          !isAdmin
        ) {
          setLoadingContent(false);
          const dateStr = new Date(resource.visible_from).toLocaleString();
          showNotice(
            t("not_yet_visible") || "Not Yet Visible",
            `${t("course_visible_from") || "This material will be visible from"}: ${dateStr}`,
            "clock-outline",
          );
          return;
        }

        const expiryDate = resource.expires_at
          ? new Date(resource.expires_at)
          : null;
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
        // Use the ID from the database row, not the name
        const folderId = exercise.course_folder_id;
        if (folderId) {
          await loadExercisesForCourse(folderId);
          handleExerciseClick(exercise);
        }
      }
    } catch (e) {
      setLoadingContent(false);
      showNotice(t("error"), t("error_try_again"), "alert-circle");
    } finally {
      setTimeout(() => setLoadingContent(false), 300);
    }
  };

  const toggleCourseAccordion = (courseName: string) => {
    if (selectedCourse === courseName) {
      setSelectedCourse(null);
    } else {
      setSelectedCourse(courseName);

      // FIND THE FOLDER ID
      const folderId = courses[courseName]?.[0]?.folder_id;

      // Only load if we are in exercise mode and we have a valid folderId
      if (sidebarMode === "exercises" && folderId) {
        loadExercisesForCourse(folderId); // Pass the ID, not the Name
      }
    }
  };

  const switchSidebarMode = (val: string) => {
    setSidebarMode(val);

    if (selectedCourse && val === "exercises") {
      const folderId = courses[selectedCourse]?.[0]?.folder_id;
      if (folderId) {
        // Prevent firing if we are already fetching
        loadExercisesForCourse(folderId);
      } else {
        //console.warn("Could not find folder ID for course:", selectedCourse);
      }
    }
  };
  const handleResourceSelect = async (res: any) => {
    markItemViewed(res.id);
    // --- NEW: VISIBILITY CHECK ---
    const now = new Date();
    const isAdmin = user?.role === "admin";

    if (res.visible_from && new Date(res.visible_from) > now && !isAdmin) {
      const dateStr = new Date(res.visible_from).toLocaleString();
      showNotice(
        t("not_yet_visible") || "Not Yet Visible",
        `${t("course_visible_from") || "This material will be visible from"}: ${dateStr}`,
        "clock-outline",
      );
      return; // Stop. Do not open file.
    }

    setActiveResource(res);
    setActiveExercise(null);
    setJsonContent(null);
    setPdfViewMode("pdf");
    if (!isDesktop) setDrawerOpen(false);

    if (res.type === "pdf") {
      try {
        const content = await db.getCourseContentJson(res.id);
        if (content) setJsonContent(normalizeJson(content));
      } catch (e) {
        Alert.alert(t("error"), t("error_try_again"));
      }
    }
  };

  const handleExerciseClick = async (ex: any) => {
    markItemViewed(ex.id);
    setActiveExercise(ex);
    setIsDescExpanded(false);
    setActiveResource(null);
    if (!isDesktop) setDrawerOpen(false);
    const userIdArg = user?.role === "admin" ? undefined : user?.user_id;
    const subs = await db.getSubmissions(ex.id, userIdArg);
    setSubmissions(subs);
  };

  const handleViewMyCertificate = () => {
    if (myCertificateUrl) {
      setActiveResource({
        id: "certificate_view",
        // FIX: Use 'title' (the prop) instead of 'selectedCourse' (the state)
        title: `${t("my_certificate") || "My Certificate"} - ${title}`,
        type: "pdf",
        path: myCertificateUrl,
      });
      setPdfViewMode("pdf");
    } else {
      Alert.alert(
        t("not_available") || "Not Available",
        t("cert_not_generated") ||
          "Your certificate has not been generated yet.",
      );
    }
  };

  const handleSaveSolution = async (
    items: any[],
    availableDate: Date,
    expiryDate: Date | null,
    excludeNonSubmitters: boolean,
    excludedUsers: any[],
  ) => {
    if (!activeExercise || !user) return;
    setIsUploading(true);
    setProgress(0.1);

    try {
      const finalItems = [];
      const total = items.length;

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
          if (item.type === "pdf")
            parsedData = await db.parsePdfOnServer(publicUrl);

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

      // Save to DB
      const success = await db.saveExerciseSolution(
        activeExercise.id,
        jsonStr,
        availStr,
        expStr,
        excludeNonSubmitters,
        excludedUsers,
      );

      if (success) {
        setProgress(1.0);

        // --- Calculate Target Audience for Broadcast ---
        let targetUserIds: string[] = [];
        let excludedUserIds = excludedUsers.map((u) => u.user_id);

        if (excludeNonSubmitters) {
          // If true, ONLY send to users who submitted something.
          const submitterIds = [...new Set(submissions.map((s) => s.user_id))];
          targetUserIds = submitterIds;
        }

        const formatReadable = (d: Date) =>
          d.toLocaleDateString() +
          " " +
          d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        const startStr = formatReadable(availableDate);
        let dateContext = `${t("available_from") || "Available from"}: ${startStr}`;
        if (expiryDate)
          dateContext += `\n${t("closes_on") || "Closes on"}: ${formatReadable(expiryDate)}`;

        // Send Broadcast
        db.sendBroadcast(
          domain,
          user.user_id,
          "solution",
          activeExercise.title,
          activeExercise.id,
          dateContext,
          targetUserIds,
          excludedUserIds,
        ).catch(() => {});

        Alert.alert(
          t("success") || "Success",
          t("solution_saved_success") || "Solution saved successfully",
        );
        setSolutionDialogVisible(false);
        handleManualRefresh();
      }
    } catch (e) {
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

    // FIX: Always default global settings to OFF when opening the dialog.
    // This prevents existing individual file dates from being overwritten accidentally.
    setEnableExpiry(false);
    setExpiryDate(new Date());
    setEnableVisibility(false);
    setVisibilityDate(new Date());

    if (courseName && courses[courseName]) {
      const existingFiles = courses[courseName];
      const existingMapped = existingFiles.map((f) => ({
        ...f,
        isExisting: true,
        expiresAt: f.expires_at, // Map existing expiry
        visibleFrom: f.visible_from, // Map existing visibility
      }));
      setTempFiles(existingMapped);
    } else {
      setTempFiles([]);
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
            title: asset.name,
            name: asset.name,
            type: type,
            isExisting: false,
            mimeType: asset.mimeType,
            expiresAt: enableExpiry ? expiryDate.toISOString() : null,
            visibleFrom: enableVisibility ? visibilityDate.toISOString() : null, // NEW
          };
        });
        setTempFiles((prev) => [...prev, ...newFiles]);
      }
    } catch (err) {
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
      const globalVisibilityStr = enableVisibility
        ? visibilityDate.toISOString()
        : null;

      // --- STEP 1: Update Course Name (If Editing) ---
      // This only updates the metadata string in the DB. Zero R2 files are moved!
      if (editingCourseName && editingCourseName !== finalName) {
        const nameUpdated = await db.updateCourseName(
          editingCourseName,
          finalName,
          domain,
        );
        if (!nameUpdated) throw new Error("Failed to update course name");
        setSelectedCourse(finalName);
      }

      // --- STEP 2: Update EXISTING Files' Expiry & Visibility Dates ---
      const existingFiles = tempFiles.filter((f) => f.isExisting);
      for (const f of existingFiles) {
        const fileExpiry = enableExpiry ? globalExpiryStr : f.expiresAt;
        const fileVisibility = enableVisibility
          ? globalVisibilityStr
          : f.visibleFrom;

        await db.updateFileDates(f.id, fileExpiry, fileVisibility);
      }

      // --- STEP 3: Upload NEW Files ---
      const newFilesToUpload = tempFiles.filter((f) => !f.isExisting);
      const totalFiles = newFilesToUpload.length;

      let uploadedCount = 0;
      let referenceId = "";

      if (totalFiles > 0) {
        // GET OR CREATE THE MOTHER FOLDER ID
        const targetCourseName = editingCourseName || finalName;
        const folderId = await db.getOrCreateFolderId(domain, targetCourseName);

        for (let i = 0; i < totalFiles; i++) {
          const file = newFilesToUpload[i];
          setUploadStatus(
            `${t("processing_no_dots")} ${file.title} (${i + 1}/${totalFiles})...`,
          );

          let publicUrl = null;

          if (file.type === "youtube") {
            publicUrl = file.uri;
          } else {
            // UPLOAD TO THE FOLDER ID IN R2
            publicUrl = await db.uploadCourseFile(
              file.uri,
              folderId, // <--- Passing the UUID instead of the display name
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

          const fileExpiration = enableExpiry
            ? globalExpiryStr
            : file.expiresAt;
          const fileVisibility = enableVisibility
            ? globalVisibilityStr
            : file.visibleFrom;

          if (user) {
            // SAVE TO DB (Ensure addCourseEntry accepts the folder_id parameter!)
            const newEntry = await db.addCourseEntry(
              user.user_id,
              finalName,
              file.title,
              file.type,
              publicUrl,
              domain,
              parsedData,
              fileExpiration,
              fileVisibility,
              folderId, // <--- Save Mother ID to the database row
            );

            if (newEntry) {
              uploadedCount++;
              if (!referenceId) referenceId = newEntry.course_id;
            }
          }
        }
      }

      // --- STEP 4: Finalize & SEND BROADCAST ---
      setProgress(1.0);
      setUploadStatus("Done!");

      await fetchCourses();

      if (uploadedCount > 0 && user) {
        const formatReadable = (dateStr: string | Date | null) => {
          if (!dateStr) return null;
          const d = new Date(dateStr);
          return (
            d.toLocaleDateString() +
            " " +
            d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          );
        };

        let dateContext = "";
        if (enableExpiry && expiryDate) {
          dateContext = `\n⏳ ${t("closes_on") || "Closes on"}: ${formatReadable(expiryDate)}`;
        } else {
          const validExpiries = newFilesToUpload
            .map((f) => f.expiresAt)
            .filter(Boolean);
          const uniqueExpiries = [
            ...new Set(validExpiries.map(formatReadable)),
          ];
          if (uniqueExpiries.length === 1)
            dateContext = `\n⏳ ${t("closes_on") || "Closes on"}: ${uniqueExpiries[0]}`;
          else if (uniqueExpiries.length > 1)
            dateContext = `\n⏳ ${t("various_closing_dates") || "Multiple closing dates apply"}`;
        }

        let visibilityContext = "";
        if (
          enableVisibility &&
          visibilityDate &&
          new Date(visibilityDate) > new Date()
        ) {
          visibilityContext = `\n👁️ ${t("visible_from") || "Visible from"}: ${formatReadable(visibilityDate)}`;
        }

        const getIconForType = (type: string) => {
          if (type === "pdf") return "📄";
          if (type === "video") return "🎥";
          if (type === "audio") return "🎧";
          if (type === "youtube") return "📺";
          if (type === "image") return "🖼️";
          return "📎";
        };

        const uniqueIcons = [
          ...new Set(newFilesToUpload.map((f) => getIconForType(f.type))),
        ].join("");

        const richNotificationBody = `${finalName}\n${uniqueIcons} ${uploadedCount} ${t("new_items_added") || "new item(s) added"}${visibilityContext}${dateContext}`;

        db.sendBroadcast(
          domain,
          user.user_id,
          "course",
          richNotificationBody,
          referenceId,
          `${uploadedCount} ${t("new_items_added")}`,
        ).catch(() => {});
      }

      setTimeout(() => {
        setIsUploading(false);
        setDialogVisible(false);
        Alert.alert(t("success"), t("course_saved"));
      }, 500);
    } catch (error) {
      //console.error("Save failed:", error);
      setIsUploading(false);
      Alert.alert(t("error"), t("error_try_again"));
    }
  };

  const openExerciseDialog = (
    exerciseToEdit: any = null,
    folderId: string | null = null,
  ) => {
    if (exerciseToEdit) {
      setEditingExerciseId(exerciseToEdit.id);
      setExTitle(exerciseToEdit.title);
      setExDesc(exerciseToEdit.description);
      setExDate(new Date(exerciseToEdit.deadline));
      setActiveFolderId(exerciseToEdit.course_folder_id); // If editing, keep the existing link
    } else {
      setEditingExerciseId(null);
      setExTitle("");
      setExDesc("");
      setExDate(new Date());
      setActiveFolderId(folderId); // This comes from the sidebar click
    }
    setExerciseDialogVisible(true);
  };

  const handleSaveExercise = async () => {
    // 1. Validation & Type Guard
    if (!exTitle.trim() || !selectedCourse) {
      Alert.alert(t("error"), t("title_required"));
      return;
    }

    // 2. Ensure we have a folder ID (The TypeScript Fix)
    if (!activeFolderId) {
      Alert.alert(t("error"), t("system_error"));
      return;
    }

    // Now TypeScript knows activeFolderId is definitely a string
    const folderId: string = activeFolderId;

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
        if (activeFolderId) {
          await loadExercisesForCourse(activeFolderId);
        }
      }
    } else {
      if (user) {
        const newEx = await db.createExercise(
          selectedCourse,
          exTitle,
          exDesc,
          exDate,
          domain,
          maxScoreNum,
          folderId,
          user.user_id,
        );
        if (newEx && user) {
          // --- SEND BROADCAST FOR NEW EXERCISE ---
          const deadlineStr = exDate.toLocaleDateString();
          db.sendBroadcast(
            domain,
            user.user_id,
            "exercise",
            exTitle,
            newEx.id,
            `${t("due_on")} ${deadlineStr} ${t("max_score_")} ${maxScoreNum})`, // Context!
          ).catch(() => {});

          Alert.alert(t("success"), t("exercise_posted"));
          if (activeFolderId) {
            await loadExercisesForCourse(activeFolderId);
          }
        }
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
      let recipientId: string | null = null; // Track who should get the notification

      // A. BULK GRADING (General Grade)
      if (gradingMode === "bulk" && bulkStudentId && activeExercise) {
        if (user) {
          success = await db.gradeStudentBulk(
            activeExercise.id,
            bulkStudentId,
            gradeNum,
            feedback,
          );
          recipientId = bulkStudentId; // Set recipient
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
        recipientId = selectedSubmission.user_id; // Set recipient from submission data
      }

      if (success && user && activeExercise && recipientId) {
        // --- FIXED: ONLY SEND TO THE SPECIFIC STUDENT ---
        db.sendBroadcast(
          domain,
          user.user_id,
          "grade",
          activeExercise.title,
          activeExercise.id,
          `${t("grade_feedback_available")}`,
          [recipientId], // <--- Pass the ID in the targetUserIds array
        ).catch(() => {});

        setGradingDialog(false);
        const subs = await db.getSubmissions(activeExercise.id);
        setSubmissions(subs);

        Alert.alert(t("success"), t("grading_saved"));
      } else if (success) {
        // Fallback if success but no recipient found (shouldn't happen)
        setGradingDialog(false);
        Alert.alert(t("success"), t("grading_saved"));
      } else {
        Alert.alert(t("error"), t("save_failed"));
      }
    } catch (error) {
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
        domain,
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
      Alert.alert(t("error"), t("unexpected_error"));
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
        Alert.alert(t("error"), t("fail_delete_submission"));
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

  const handleDeleteCourseConfirm = async () => {
    setDeleteCourseDialogVisible(false);
    setIsUploading(true);
    setUploadStatus(t("deleting_course_files"));

    // Find the folderId from the local state before deleting
    const folderId = courses[editingCourseName]?.[0]?.folder_id;

    if (!folderId) {
      setIsUploading(false);
      Alert.alert(t("error"), t("folder_delete_not_found"));
      return;
    }

    try {
      // CALL THE NEW LINKED DELETION
      const success = await db.deleteWholeCourse(
        domain,
        editingCourseName,
        folderId,
      );

      if (success) {
        await fetchCourses();
        // Force a layout refresh for Web
        if (Platform.OS === "web") {
          window.dispatchEvent(new Event("resize")); // Hack to force web layout recalc
        }
        setTimeout(() => {
          setIsUploading(false);
          setDialogVisible(false);
          if (selectedCourse === editingCourseName) setSelectedCourse(null);
          Alert.alert(t("success"), t("course_deleted"));
        }, 100);
      }
    } catch (e) {
      setIsUploading(false);
      Alert.alert(t("error"), t("fail_delete_course"));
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
      Alert.alert(t("error") || "Error", t("fail_reoder"));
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
    const folderId = selectedCourse
      ? courses[selectedCourse]?.[0]?.folder_id
      : null;

    if (success && folderId) {
      await loadExercisesForCourse(folderId); // Refresh the list from the hook
    } else {
      Alert.alert(t("error") || "Error", t("fail_reoder"));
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
      const folderId = selectedCourse
        ? courses[selectedCourse]?.[0]?.folder_id
        : null;

      if (success) {
        // 2. REFRESH DATA FIRST
        if (folderId) {
          await loadExercisesForCourse(folderId);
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
    setIsRefreshing(true);
    try {
      // These functions are now guaranteed to be the latest versions from the hook
      await fetchCourses();

      if (selectedCourse) {
        // NOTE: We look inside the freshly fetched 'courses' object
        const freshCourses = await db.getCoursesFormatted(domain);
        const folderId = freshCourses[selectedCourse]?.[0]?.folder_id;

        if (folderId) {
          await loadExercisesForCourse(folderId);
        }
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
      //console.error("Manual refresh failed:", e);
      Alert.alert(t("error"), t("error_try_again"));
    } finally {
      //console.log("Refresh triggered!-----"); // You can add this to test in your console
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
      setActiveFolderId(null); // Reset the ID link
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
          setActiveResource={setActiveResource}
          domain={domain}
          handleSolutionFileClick={handleSolutionFileClick}
          sessionLastSeen={sessionLastSeen}
          viewedItems={viewedItems}
          markItemViewed={markItemViewed}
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
        sessionLastSeen={sessionLastSeen}
        viewedItems={viewedItems}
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

            {/* --- GROUPED TOOLS MENU --- */}
            <Menu
              // FIX 1: The key forces the Menu to be destroyed and rebuilt
              // from scratch every time it closes. This prevents the "dead" button state.
              key={headerMenuVisible ? "menu-open" : "menu-closed"}
              visible={headerMenuVisible}
              onDismiss={() => setHeaderMenuVisible(false)}
              anchorPosition="bottom"
              anchor={
                <View collapsable={false}>
                  <Appbar.Action
                    icon="dots-vertical"
                    onPress={() => {
                      // FIX 2: Only trigger if it's currently false.
                      // This prevents the double-triggering race condition on mobile.
                      if (!headerMenuVisible) {
                        setHeaderMenuVisible(true);
                      }
                    }}
                  />
                </View>
              }
            >
              <Menu.Item
                leadingIcon="chart-bar"
                onPress={() => {
                  setHeaderMenuVisible(false);
                  setProgressDialogVisible(true);
                }}
                title={t("view_progress") || "View Progress"}
              />

              <Menu.Item
                leadingIcon={
                  user?.role === "admin"
                    ? "certificate"
                    : myCertificateUrl
                      ? "certificate"
                      : "certificate-outline"
                }
                onPress={() => {
                  setHeaderMenuVisible(false);
                  if (user?.role === "admin") setCertificateDialogVisible(true);
                  else handleViewMyCertificate();
                }}
                title={
                  user?.role === "admin"
                    ? t("generate_certificate") || "Generate Certificate"
                    : t("view_certificate") || "View Certificate"
                }
              />

              <Menu.Item
                leadingIcon="calendar-clock"
                onPress={() => {
                  setHeaderMenuVisible(false);
                  router.push({
                    pathname: "/screens/MeetingSchedulerScreen",
                    params: { domain: domain },
                  });
                }}
                title={t("index_schedule_meeting") || "Schedule Meeting"}
              />
            </Menu>

            {/* Keep these two visible as they are high-frequency actions */}
            <Tooltip title={t("refresh_page") || "Refresh Data"}>
              <Appbar.Action icon="refresh" onPress={handleManualRefresh} />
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
        enableVisibility={enableVisibility}
        setEnableVisibility={setEnableVisibility}
        visibilityDate={visibilityDate}
        setVisibilityDate={setVisibilityDate}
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
      <CertificateGeneratorDialog
        visible={certificateDialogVisible}
        onDismiss={() => setCertificateDialogVisible(false)}
        domain={domain}
        title={title}
        theme={theme}
        t={t}
        dialogStyle={dialogStyle}
        user={user}
        setActiveResource={setActiveResource}
        setPdfViewMode={setPdfViewMode}
      />
      <StudentProgressDashboard
        visible={progressDialogVisible}
        onDismiss={() => setProgressDialogVisible(false)}
        domain={domain}
        user={user}
        theme={theme}
        t={t}
        dialogStyle={dialogStyle}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
});
