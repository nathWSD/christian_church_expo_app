import * as DocumentPicker from "expo-document-picker";
import { useState } from "react";
import { Alert } from "react-native";
import { db } from "../data_base/supabaseClient";

export function useCourseSubmissions(user: any, activeExercise: any, refreshSubmissions: any, t: any,  domain: string) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const handleSubmitSolution = async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: ["*/*"], copyToCacheDirectory: true });
    if (result.canceled) return;
    const file = result.assets[0];

    let type = "file";
    const mime = file.mimeType?.toLowerCase() || "";
    const name = file.name.toLowerCase();
    if (mime.includes("pdf") || name.endsWith(".pdf")) type = "pdf";
    else if (mime.includes("image") || name.match(/\.(jpg|jpeg|png|gif|webp)$/)) type = "image";
    else if (mime.includes("video") || name.match(/\.(mp4|mov|avi|webm|mkv)$/)) type = "video";
    else if (mime.includes("audio") || name.match(/\.(mp3|ogg|wav|m4a|aac)$/)) type = "audio";

    if (!user || !activeExercise) return;
    setIsUploading(true);
    setUploadProgress(0.1);
    const interval = setInterval(() => setUploadProgress((prev) => (prev >= 0.9 ? 0.9 : prev + 0.1)), 300);

    try {
      const success = await db.submitExercise(activeExercise.id, user.user_id, user.full_name, file.uri, type, domain);
      clearInterval(interval);
      setUploadProgress(1.0);
      if (success) {
        Alert.alert(t("success"), t("file_uploaded_successfully"));
        refreshSubmissions();
      } else Alert.alert(t("error"), t("upload_failed"));
    } catch (e) {
      clearInterval(interval);
      Alert.alert(t("error"), "Upload error");
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleSubmitTextSolution = async (textSubmission: string, editingSubmissionId: string | null, onSuccess: () => void) => {
    if (!textSubmission.trim() || !user || !activeExercise) return;
    setIsUploading(true);
    setUploadProgress(0.2);

    try {
      let success = false;
      if (editingSubmissionId) {
        success = await db.updateSubmissionContent(editingSubmissionId, textSubmission);
      } else {
        success = await db.submitExercise(activeExercise.id, user.user_id, user.full_name, textSubmission, "text",  domain);
      }
      setUploadProgress(1.0);
      if (success) {
        Alert.alert(t("success"), editingSubmissionId ? t("answer_updated") : t("answer_posted"));
        
        if (refreshSubmissions) {
          await refreshSubmissions();
        }
        onSuccess();
        refreshSubmissions();
      } else Alert.alert(t("error"), t("submission_failed"));
    } catch (e) {
      Alert.alert(t("error"), t("error_try_again"));
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  return { isUploading, uploadProgress, setIsUploading, handleSubmitSolution, handleSubmitTextSolution };
}