import { useEffect, useRef, useState } from "react";
import { Alert } from "react-native";
import { db, supabase } from "../data_base/supabaseClient";

export function useCourseRealtime(
  domain: string,
  selectedCourse: string | null,
  activeExercise: any,
  user: any,
  t: any,
  setActiveResource: any,
  setActiveExercise: any
) {
  const [courses, setCourses] = useState<Record<string, any[]>>({});
  const [exercises, setExercises] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loadingContent, setLoadingContent] = useState(false);

  // Track if component is mounted to prevent memory leaks/errors
  const isMounted = useRef(true);

  const fetchCourses = async () => {
    const data = await db.getCoursesFormatted(domain);
    if (isMounted.current) setCourses(data);
  };

  const loadExercisesForCourse = async (folderId: string) => {
    if (!folderId || !folderId.includes("-")) return;
    
    setLoadingContent(true);
    try {
      const data = await db.getExercises(folderId, domain);
      if (data && isMounted.current) {
        // Ensure data is clean and IDs are strings
        const cleanData = data.map(ex => ({
          ...ex,
          course_folder_id: String(ex.course_folder_id).trim()
        }));
        setExercises([...cleanData]);
      }
    } finally {
      if (isMounted.current) setLoadingContent(false);
    }
  };

  const refreshSubmissions = async () => {
    if (!activeExercise) return;
    setLoadingContent(true);
    
    const userIdArg = user?.role === "admin" ? undefined : user?.user_id;
    const subs = await db.getSubmissions(activeExercise.id, userIdArg);

    // Using the timeout as originally designed to prevent UI flickering/race conditions
    setTimeout(() => {
      if (isMounted.current) {
        setSubmissions([...subs]);
        setLoadingContent(false);
      }
    }, 100);
  };

  useEffect(() => {
    isMounted.current = true;
    fetchCourses();

    // 1. LISTEN TO COURSES
    const courseChannel = supabase
      .channel(`public:courses:${domain}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "courses" }, (payload) => {
        fetchCourses();
        setActiveResource((prev: any) => {
          if (!prev) return prev;
          if (payload.eventType === "DELETE" && prev.id === payload.old.id) {
            Alert.alert(t("notice"), t("content_no_longer_available"));
            return null;
          }
          if (payload.eventType === "UPDATE" && prev.id === payload.new.id) return { ...prev, ...payload.new };
          return prev;
        });
      })
      .subscribe();

    // 2. LISTEN TO EXERCISES
    const exerciseChannel = supabase
      .channel(`public:exercises:${domain}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "exercises" }, async (payload) => {
        
        if (selectedCourse) {
          // Re-fetch courses first to get the latest folder structure
          const freshCourses = await db.getCoursesFormatted(domain);
          const folderId = freshCourses[selectedCourse]?.[0]?.folder_id;
          if (folderId) {
            loadExercisesForCourse(folderId);
          }
        }

        setActiveExercise((prev: any) => {
          if (!prev) return prev;
          if (payload.eventType === "DELETE" && prev.id === payload.old.id) {
            Alert.alert(t("notice"), t("exercise_no_longer_available"));
            return null;
          }
          if (payload.eventType === "UPDATE" && prev.id === payload.new.id) return { ...prev, ...payload.new };
          return prev;
        });
      })
      .subscribe();

    // 3. LISTEN TO SUBMISSIONS (Grading & Student Uploads)
    const submissionChannel = supabase
      .channel(`public:submissions:${domain}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "submissions" }, (payload) => {
        // If we are looking at an exercise, refresh its list of student submissions/grades
        if (activeExercise) refreshSubmissions();
        
        setActiveResource((prev: any) => {
          if (!prev) return prev;
          if (payload.eventType === "DELETE" && prev.id === payload.old.id) return null;
          if (payload.eventType === "UPDATE" && prev.id === payload.new.id) return { ...prev, ...payload.new };
          return prev;
        });
      })
      .subscribe();

    return () => {
      isMounted.current = false;
      supabase.removeChannel(courseChannel);
      supabase.removeChannel(exerciseChannel);
      supabase.removeChannel(submissionChannel);
    };
    // listening to the full objects as requested
  }, [domain, selectedCourse, activeExercise, user]);

  return { 
    courses, 
    exercises, 
    submissions, 
    loadingContent, 
    setLoadingContent, 
    setSubmissions, 
    fetchCourses, 
    loadExercisesForCourse, 
    refreshSubmissions 
  };
}