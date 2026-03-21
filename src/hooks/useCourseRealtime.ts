import { useEffect, useState } from "react";
import { Alert } from "react-native";
import { db, supabase } from "../data_base/supabaseClient";

export function useCourseRealtime(domain: string, selectedCourse: string | null, activeExercise: any, user: any, t: any, setActiveResource: any, setActiveExercise: any) {
  const [courses, setCourses] = useState<Record<string, any[]>>({});
  const [exercises, setExercises] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loadingContent, setLoadingContent] = useState(false);

  const fetchCourses = async () => {
    const data = await db.getCoursesFormatted(domain);
    setCourses(data);
  };

  const loadExercisesForCourse = async (courseName: string) => {
    setLoadingContent(true);
    const data = await db.getExercises(courseName, domain);
    setExercises(data);
    setLoadingContent(false);
  };

  const refreshSubmissions = async () => {
    if (!activeExercise) return;
    setLoadingContent(true);
    const userIdArg = user?.role === "admin" ? undefined : user?.user_id;
    const subs = await db.getSubmissions(activeExercise.id, userIdArg);
    setTimeout(() => {
      setSubmissions([...subs]);
      setLoadingContent(false);
    }, 100);
  };

  useEffect(() => {
    fetchCourses();

    const courseChannel = supabase.channel(`public:courses:${domain}`).on("postgres_changes", { event: "*", schema: "public", table: "courses" }, (payload) => {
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
    }).subscribe();

    const exerciseChannel = supabase.channel(`public:exercises:${domain}`).on("postgres_changes", { event: "*", schema: "public", table: "exercises" }, (payload) => {
      if (selectedCourse) loadExercisesForCourse(selectedCourse);
      setActiveExercise((prev: any) => {
        if (!prev) return prev;
        if (payload.eventType === "DELETE" && prev.id === payload.old.id) {
          Alert.alert(t("notice"), t("exercise_no_longer_available"));
          return null;
        }
        if (payload.eventType === "UPDATE" && prev.id === payload.new.id) return { ...prev, ...payload.new };
        return prev;
      });
    }).subscribe();

    const submissionChannel = supabase.channel(`public:submissions:${domain}`).on("postgres_changes", { event: "*", schema: "public", table: "submissions" }, (payload) => {
      if (activeExercise) refreshSubmissions();
      setActiveResource((prev: any) => {
        if (!prev) return prev;
        if (payload.eventType === "DELETE" && prev.id === payload.old.id) return null;
        if (payload.eventType === "UPDATE" && prev.id === payload.new.id) return { ...prev, ...payload.new };
        return prev;
      });
    }).subscribe();

    return () => {
      supabase.removeChannel(courseChannel);
      supabase.removeChannel(exerciseChannel);
      supabase.removeChannel(submissionChannel);
    };
  }, [domain, selectedCourse, activeExercise, user]);

  return { courses, exercises, submissions, loadingContent, setLoadingContent, setSubmissions, fetchCourses, loadExercisesForCourse, refreshSubmissions };
}