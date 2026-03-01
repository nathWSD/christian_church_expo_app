import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { makeRedirectUri } from "expo-auth-session";
import Constants from "expo-constants";
import * as FileSystem from "expo-file-system/legacy";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import "react-native-url-polyfill/auto";

// --- ENV CONFIG ---
const env = Constants.expoConfig?.extra ?? {};

const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;
const CDN_URL = env.CUSTOM_DOMAIN_NAME_URL;

// Note: We no longer need BUCKET_MAIN for API calls, but we keep folder names
const FOLDER_COURSES = env.STORAGE_BUCKET_COURSES || "courses";
const FOLDER_CHATS = env.STORAGE_BUCKET_CHATS || "chats";
const FOLDER_ROOT_IMAGES =
  env.STORAGE_BUCKET_PROFILE_IMAGES || "profile_images";
const FOLDER_PROJECT_LOGOS =
  env.STORAGE_BUCKET_PROJECT_LOGOS || "project_logos";
const FOLDER_USER_AVATARS =
  env.STORAGE_BUCKET_USERSAVATAR_IMAGES || "user_avatar_images";

const browserSafeStorage = {
  getItem: (key: string) => {
    if (Platform.OS === "web" && typeof window === "undefined") return null;
    return AsyncStorage.getItem(key);
  },
  setItem: (key: string, value: string) => {
    if (Platform.OS === "web" && typeof window === "undefined") return;
    return AsyncStorage.setItem(key, value);
  },
  removeItem: (key: string) => {
    if (Platform.OS === "web" && typeof window === "undefined") return;
    return AsyncStorage.removeItem(key);
  },
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: browserSafeStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === "web",
  },
});

// --- R2 STORAGE MANAGER ---
const R2 = {
  // 1. Get Signed URL (Read or Upload)
  getSignedUrl: async (
    key: string,
    action: "upload" | "read",
    contentType?: string,
  ): Promise<string | null> => {
    try {
      // Get the current session token
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        console.error("No active session - user not logged in");
        return null;
      }

      const { data, error } = await supabase.functions.invoke("storage-proxy", {
        body: { key, action, contentType },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error || !data?.url) {
        console.error("R2 Signing Error:", error);
        return null;
      }
      return data.url;
    } catch (e) {
      console.error("R2 Exception:", e);
      return null;
    }
  },

  // 2. Upload File (Client -> Cloudflare directly)
  upload: async (localUri: string, path: string, contentType: string) => {
    try {
      // A. Get Signed PUT URL
      const signedUrl = await R2.getSignedUrl(path, "upload", contentType);
      if (!signedUrl) throw new Error("Could not get upload permission");

      // B. Upload Logic
      if (Platform.OS === "web") {
        // --- WEB UPLOAD ---
        // 1. Fetch the blob from the local blob URL (created by picker)
        const response = await fetch(localUri);
        const blob = await response.blob();

        // 2. PUT directly to R2
        const uploadResponse = await fetch(signedUrl, {
          method: "PUT",
          headers: { "Content-Type": contentType },
          body: blob,
        });

        if (!uploadResponse.ok) {
          throw new Error(`R2 Web Upload failed: ${uploadResponse.statusText}`);
        }
      } else {
        // --- MOBILE UPLOAD (FileSystem) ---
        const result = await FileSystem.uploadAsync(signedUrl, localUri, {
          httpMethod: "PUT",
          headers: { "Content-Type": contentType },
        });

        if (result.status !== 200) {
          throw new Error(`R2 Native Upload failed: ${result.status}`);
        }
      }

      return path; // Return the key to save in DB
    } catch (e) {
      console.error("R2 Upload Error:", e);
      return null;
    }
  },

  // 3. Delete File
  delete: async (key: string) => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        console.error("No active session");
        return;
      }

      const cleanKey = _extractKey(key);
      await supabase.functions.invoke("storage-proxy", {
        body: { key: cleanKey, action: "delete" },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });
    } catch (e) {
      console.error("R2 Delete Error:", e);
    }
  },
  // 4. List Files (For folder cleanup)
  list: async (prefix: string): Promise<{ key: string }[]> => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        console.error("No active session");
        return [];
      }

      const { data, error } = await supabase.functions.invoke("storage-proxy", {
        body: { prefix, action: "list" },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error || !data?.files) return [];
      return data.files;
    } catch (e) {
      console.error("R2 List Error:", e);
      return [];
    }
  },
};

// --- DB MANAGER OBJECT ---
export const db = {
  // GET VIEWABLE URL (Call this before <Image>)
  getSecureImageUrl: async (path: string | null) => {
    if (!path) return null;

    // A. Handle standard web links
    if (path.startsWith("http") && !path.includes("r2.cloudflarestorage")) {
      return path;
    }

    const cleanKey = _extractKey(path);

    /**
     * B. THE FAST PATH (Public Assets)
     * Check if the path belongs to your public folders.
     * We use the constants you defined at the top of your file.
     */
    if (
      path.includes("project_logos") ||
      path.includes("user_avatar_images") ||
      path.includes("profile_images")
    ) {
      // No waiting for Supabase, no signing. Instant return.
      return `${CDN_URL}/${cleanKey}`;
    }

    /**
     * C. THE SECURE PATH (Private Assets)
     * Only for things like 'chats' or 'courses'.
     */
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return null;

      // Keep using your R2.getSignedUrl (the Edge Function) for privacy
      return await R2.getSignedUrl(cleanKey, "read");
    } catch (e) {
      console.error("getSecureImageUrl Error:", e);
      return null;
    }
  },

  // ==========================
  // AUTHENTICATION
  // ==========================

  loginWithUsername: async (
    username: string,
    password: string,
  ): Promise<any | null> => {
    try {
      const cleanUsername = username.trim();
      const { data: userMetadata, error: lookupError } = await supabase
        .from("profiles")
        .select("email, user_id")
        .eq("username", cleanUsername)
        .maybeSingle();

      if (lookupError || !userMetadata) return null;

      const { data: authData, error: authError } =
        await supabase.auth.signInWithPassword({
          email: userMetadata.email,
          password: password,
        });

      if (authError || !authData.user) return null;

      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", authData.user.id)
        .single();

      return profile;
    } catch (e) {
      console.log("Login exception:", e);
      return null;
    }
  },

  checkAvailability: async (
    column: string,
    value: string,
  ): Promise<boolean> => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("user_id")
        .ilike(column, value)
        .maybeSingle();
      if (error) return false;
      return !!data;
    } catch (e) {
      return false;
    }
  },

  signUp: async (
    email: string,
    password: string,
    username: string,
    fullName: string,
  ) => {
    const emailTaken = await db.checkAvailability("email", email);
    if (emailTaken) return { success: false, errorType: "email_taken" };
    const usernameTaken = await db.checkAvailability("username", username);
    if (usernameTaken) return { success: false, errorType: "username_taken" };
    const nameTaken = await db.checkAvailability("full_name", fullName);
    if (nameTaken) return { success: false, errorType: "full_name_taken" };
    const redirectUrl = makeRedirectUri({
      path: "welcome",
    });
    const { error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: { username: username, full_name: fullName },
      },
    });
    if (authError) {
      console.error(
        "Supabase Auth Error Detail:",
        authError.message,
        authError.status,
      );

      let type = "generic";
      if (authError.message.includes("already registered"))
        type = "email_taken";
      if (authError.message.includes("Password")) type = "weak_password";
      if (authError.status === 429) {
        return {
          success: false,
          errorType: "rate_limit",
          message: "Too many attempts. Please try again in an hour.",
        };
      }
      return { success: false, errorType: type, message: authError.message };
    }

    return { success: true };
  },

  loginWithProvider: async (provider: "google" | "facebook" | "zoom") => {
    try {
      const redirectUrl = makeRedirectUri({
        scheme: "christianchurch",
        path: "auth/callback",
      });

      if (Platform.OS === "web") {
        // --- WEB (PC) FLOW ---
        const { error } = await supabase.auth.signInWithOAuth({
          provider,
          options: {
            redirectTo: redirectUrl,
            skipBrowserRedirect: false, // Browser handles the redirect
          },
        });
        if (error) throw error;
        return true;
      } else {
        // --- MOBILE FLOW ---
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider,
          options: {
            redirectTo: redirectUrl,
            skipBrowserRedirect: true,
          },
        });

        if (error || !data?.url) throw error || new Error("No URL");

        const result = await WebBrowser.openAuthSessionAsync(
          data.url,
          redirectUrl,
        );

        // Handle the session returned to the mobile app
        if (result.type === "success" && result.url) {
          // Supabase returns tokens after # in the URL
          const hash = result.url.split("#")[1];
          const params = new URLSearchParams(hash);
          const accessToken = params.get("access_token");
          const refreshToken = params.get("refresh_token");

          if (accessToken && refreshToken) {
            const { error: sessionError } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (sessionError) throw sessionError;
            return true;
          }
        }
      }
      return false;
    } catch (e) {
      console.error("OAuth Error:", e);
      return null;
    }
  },

  resetPassword: async (email: string) => {
    try {
      // Determine the redirect target based on the platform
      const redirectTo =
        Platform.OS === "web"
          ? "https://christian-church.netlify.app/screens/ResetPasswordScreen"
          : makeRedirectUri({
              scheme: "christianchurch",
              path: "reset-password",
            });

      console.log("Requesting reset with redirect to:", redirectTo);

      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: redirectTo,
      });

      if (error) throw error;
      return true;
    } catch (e) {
      console.error("Reset Password Error:", e);
      return false;
    }
  },

  logout: async () => await supabase.auth.signOut(),

  getCurrentUser: async () => (await supabase.auth.getUser()).data.user,

  updatePushToken: async (userId: string, token: string) => {
    await supabase
      .from("profiles")
      .update({ push_token: token })
      .eq("user_id", userId);
  },

  setSession: async (accessToken: string, refreshToken: string) => {
    const { error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    return !error;
  },

  deleteUserAccount: async (userId: string) => {
    const { error } = await supabase.rpc("delete_user_account", {
      target_user_id: userId,
    });
    return !error;
  },

  parsePdfOnServer: async (publicUrl: string) => {
    // Note: If publicUrl is a Key, this might fail unless your Python parser supports signing keys.
    // If your parser needs a public link, convert key to signed URL first.
    let targetUrl = publicUrl;
    if (!publicUrl.startsWith("http")) {
      const signed = await R2.getSignedUrl(publicUrl, "read");
      if (signed) targetUrl = signed;
    }

    try {
      const response = await fetch(
        "https://church-pdf-parser.onrender.com/parse-pdf",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ file_url: targetUrl }),
        },
      );
      if (!response.ok) return null;
      return await response.json();
    } catch (error) {
      console.log("the error we see ", error);
      return null;
    }
  },

  // ==========================
  // COURSES
  // ==========================

  getCourseContentJson: async (courseId: string) => {
    const { data } = await supabase
      .from("courses")
      .select("content_json")
      .eq("course_id", courseId)
      .single();
    return data ? data.content_json : null;
  },

  uploadCourseFile: async (
    localUri: string,
    courseName: string,
    domain: string,
    specificTitle?: string, // Pass file.title from the picker here!
  ) => {
    try {
      // 1. Get filename from title (Web) or URI (Mobile)
      let filename = specificTitle || localUri.split("/").pop() || "file.bin";

      // 2. Sanitize
      const cleanFilename = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
      const cleanFolder = courseName.replace(/[^a-zA-Z0-9._-]/g, "_");
      const cleanDomain = domain.replace(/[^a-zA-Z0-9._-]/g, "_");
      const timestamp = Math.floor(Date.now() / 1000);

      const path = `${FOLDER_COURSES}/${cleanDomain}/${cleanFolder}/${timestamp}_${cleanFilename}`;

      // 3. Determine Content-Type (CRITICAL for Web Parsing)
      let contentType = "application/octet-stream";
      const lowerName = cleanFilename.toLowerCase();
      if (lowerName.endsWith(".pdf")) contentType = "application/pdf";
      else if (lowerName.endsWith(".mp4")) contentType = "video/mp4";
      else if (lowerName.endsWith(".mp3")) contentType = "audio/mpeg";
      else if (lowerName.endsWith(".ogg")) contentType = "audio/ogg";
      else if (lowerName.endsWith(".jpg")) contentType = "image/jpeg";

      return await R2.upload(localUri, path, contentType);
    } catch (e) {
      console.error("Course Upload Error:", e);
      return null;
    }
  },

  addCourseEntry: async (
    adminUserId: string,
    courseName: string,
    title: string,
    fileType: string,
    fileUrl: string,
    domain: string,
    contentJson: any = null,
    expires_at: string | null = null,
  ) => {
    const { data, error } = await supabase
      .from("courses")
      .insert({
        admin_user_id: adminUserId,
        course_name: courseName,
        title,
        file_type: fileType,
        file_url: fileUrl,
        domain,
        content_json: contentJson,
        expires_at: expires_at ? expires_at : null,
      })
      .select()
      .single();
    return error ? null : data;
  },

  deleteCourseEntry: async (courseId: string) => {
    const { data } = await supabase
      .from("courses")
      .select("file_url")
      .eq("course_id", courseId)
      .single();

    if (data?.file_url) {
      await R2.delete(data.file_url);
    }
    await supabase.from("courses").delete().eq("course_id", courseId);
  },

  renameCourse: async (oldName: string, newName: string) => {
    const { error } = await supabase
      .from("courses")
      .update({ course_name: newName })
      .eq("course_name", oldName);
    return !error;
  },

  getCoursesFormatted: async (
    domain: string,
  ): Promise<Record<string, any[]>> => {
    const { data } = await supabase
      .from("courses")
      .select("course_id,course_name,title,file_type,file_url,expires_at")
      .eq("domain", domain)
      .order("course_name", { ascending: true })
      .order("created_at", { ascending: true });

    if (!data) return {};

    const formatted: Record<string, any[]> = {};
    data.forEach((row) => {
      const c = row.course_name || "Uncategorized";
      if (!formatted[c]) formatted[c] = [];
      formatted[c].push({
        id: row.course_id,
        title: row.title,
        type: row.file_type,
        path: row.file_url,
        expires_at: row.expires_at, // Ensure this is mapped!
      });
    });
    return formatted;
  },

  getCourseResourceById: async (resourceId: string) => {
    const { data } = await supabase
      .from("courses")
      .select("*")
      .eq("course_id", resourceId)
      .single();
    if (!data) return null;
    return {
      id: data.course_id,
      title: data.title,
      type: data.file_type,
      path: data.file_url,
      course_name: data.course_name,
      domain: data.domain,
    };
  },

  // ==========================
  // EXERCISES
  // ==========================

  getExerciseById: async (exerciseId: string) => {
    const { data } = await supabase
      .from("exercises")
      .select("*")
      .eq("id", exerciseId)
      .single();
    return data;
  },

  getExercises: async (courseName: string, domain: string) => {
    const { data } = await supabase
      .from("exercises")
      .select("*")
      .eq("course_name", courseName)
      .eq("domain", domain)
      .order("deadline", { ascending: true });
    return data || [];
  },

  createExercise: async (
    courseName: string,
    title: string,
    description: string,
    deadline: Date,
    domain: string,
  ) => {
    const { data, error } = await supabase
      .from("exercises")
      .insert({
        course_name: courseName,
        title,
        description,
        deadline: deadline.toISOString(),
        domain,
      })
      .select()
      .single();
    return error ? null : data;
  },

  updateExercise: async (
    exerciseId: string,
    title: string,
    description: string,
    deadline: Date,
  ) => {
    const { error } = await supabase
      .from("exercises")
      .update({ title, description, deadline: deadline.toISOString() })
      .eq("id", exerciseId);
    return !error;
  },

  deleteExercise: async (exerciseId: string) => {
    try {
      // 1. Get all submissions for this exercise to delete their files from R2
      const { data: subs } = await supabase
        .from("submissions")
        .select("file_url")
        .eq("exercise_id", exerciseId);

      if (subs && subs.length > 0) {
        for (const sub of subs) {
          if (sub.file_url) await R2.delete(sub.file_url);
        }
      }

      // 2. Delete Exercise (Submissions will be deleted via Cascade or manual logic)
      // Note: If you don't have CASCADE ON DELETE in your DB,
      // you must delete submissions manually here first.
      await supabase.from("submissions").delete().eq("exercise_id", exerciseId);

      const { error } = await supabase
        .from("exercises")
        .delete()
        .eq("id", exerciseId);

      return !error;
    } catch (e) {
      console.error("Delete Exercise error:", e);
      return false;
    }
  },

  submitExercise: async (
    exerciseId: string,
    userId: string,
    studentName: string,
    localUri: string,
    fileType: string,
  ) => {
    try {
      // 1. Determine Filename
      const filename = localUri.split("/").pop() || "submission";

      // 2. Upload to R2 (Cloudflare)
      // Path: submissions/{exerciseId}/{userId}_{timestamp}_{filename}
      const cleanName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `submissions/${exerciseId}/${userId}_${Date.now()}_${cleanName}`;

      // Determine Content Type
      let contentType = "image/jpeg";
      if (fileType === "pdf" || filename.toLowerCase().endsWith(".pdf")) {
        contentType = "application/pdf";
      }

      const publicUrl = await R2.upload(localUri, path, contentType);

      if (!publicUrl) return false;

      // 3. NEW: Parse PDF if applicable
      let parsedJson = null;
      if (fileType === "pdf" || contentType === "application/pdf") {
        // Call the existing parser function
        // Note: We might need to sign the URL first if the parser can't access private R2 links
        parsedJson = await db.parsePdfOnServer(publicUrl);
      }

      // 4. Save to Database (including content_json)
      const { error } = await supabase.from("submissions").insert({
        exercise_id: exerciseId,
        user_id: userId,
        student_name: studentName,
        file_url: publicUrl, // This is the R2 Key
        file_type: fileType,
        content_json: parsedJson, // <--- SAVING THE TEXT DATA
      });

      if (error) {
        console.error("Submit DB Error:", error);
        return false;
      }
      return true;
    } catch (e) {
      console.error("Submit Exception:", e);
      return false;
    }
  },

  getSubmissions: async (exerciseId: string, userId?: string) => {
    let query = supabase
      .from("submissions")
      // ADD content_json HERE:
      .select(
        "id, exercise_id, user_id, student_name, file_url, file_type, submitted_at, grade, feedback, content_json",
      )
      .eq("exercise_id", exerciseId)
      .order("submitted_at", { ascending: false });

    if (userId) {
      query = query.eq("user_id", userId);
    }

    const { data, error } = await query;
    if (error) {
      console.error("Error fetching submissions:", error);
      return [];
    }
    return data;
  },

  gradeSubmission: async (
    submissionId: string,
    grade: string,
    feedback: string,
  ) => {
    const { error } = await supabase
      .from("submissions")
      .update({ grade, feedback })
      .eq("id", submissionId);
    return !error;
  },

  deleteSubmission: async (submissionId: string) => {
    const { data } = await supabase
      .from("submissions")
      .select("file_url")
      .eq("id", submissionId)
      .single();
    if (data?.file_url) {
      await R2.delete(data.file_url);
    }
    const { error } = await supabase
      .from("submissions")
      .delete()
      .eq("id", submissionId);
    return !error;
  },

  // ==========================
  // MESSAGING (CHAT)
  // ==========================

  uploadChatFile: async (
    localUri: string,
    domain: string,
    fileName: string,
    mimeType: string,
  ): Promise<string | null> => {
    try {
      const timestamp = Math.floor(Date.now() / 1000);
      const uniqueName = `${timestamp}_${fileName.replace(/\s+/g, "_")}`;
      const path = `${FOLDER_CHATS}/${domain}/${uniqueName}`;

      return await R2.upload(localUri, path, mimeType);
    } catch (e) {
      console.error("Chat Upload Error:", e);
      return null;
    }
  },

  sendMessage: async (
    userId: string,
    senderName: string,
    text: string,
    attachments: any[],
    role: string,
    domain: string,
    targets: string[],
    replyTo: any = null,
  ) => {
    const messagePayload = { text, attachments, replyTo };
    let mainType = "text";
    if (attachments.length > 0) {
      mainType = text && text.trim().length > 0 ? "mixed" : attachments[0].type;
    }

    const { error } = await supabase.from("messages").insert({
      sender_id: userId,
      sender_name: senderName,
      content: messagePayload,
      role,
      domain,
      targets: JSON.stringify(targets),
      type: mainType,
    });
    return !error;
  },

  updateMessage: async (msgId: string, newContent: any) => {
    const { error } = await supabase
      .from("messages")
      .update({ content: newContent, updated_at: new Date().toISOString() })
      .eq("message_id", msgId);
    return !error;
  },

  getMessages: async (domain: string) => {
    const { data } = await supabase
      .from("messages")
      .select("*")
      .eq("domain", domain)
      .order("created_at", { ascending: true });
    return data || [];
  },

  deleteMessage: async (msgId: string) => {
    try {
      const { data } = await supabase
        .from("messages")
        .select("content")
        .eq("message_id", msgId)
        .single();
      if (data && data.content) {
        const content = data.content;
        const attachments =
          typeof content === "string"
            ? content.startsWith("http")
              ? [{ url: content }]
              : []
            : content.attachments || [];

        for (const att of attachments) {
          if (att.url) await R2.delete(att.url);
        }
      }
      const { error } = await supabase
        .from("messages")
        .delete()
        .eq("message_id", msgId);
      return !error;
    } catch (e) {
      return false;
    }
  },

  // ==========================
  // USER / BIBLE / MEETING (Standard DB Ops)
  // ==========================

  getAllUsers: async () => {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .neq("role", "admin")
      .order("username", { ascending: true });
    return data || [];
  },

  searchUsers: async (query: string) => {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .neq("role", "admin")
      .ilike("username", `${query}%`)
      .order("username", { ascending: true });
    return data || [];
  },

  updateUserDomains: async (userId: string, newDomainsList: string[]) => {
    const { error } = await supabase
      .from("profiles")
      .update({ domains: newDomainsList })
      .eq("user_id", userId);
    return !error;
  },

  updateUserProfile: async (userId: string, updatedData: any) => {
    const { error } = await supabase
      .from("profiles")
      .update(updatedData)
      .eq("user_id", userId);
    return !error;
  },

  getUsersByDomain: async (domain: string) => {
    const { data } = await supabase
      .from("profiles")
      .select("user_id, full_name, username, avatar_url, role")
      .contains("domains", [domain])
      .order("full_name", { ascending: true });
    return data || [];
  },

  getBibles: async () => {
    const { data } = await supabase
      .from("bibles")
      .select("bible_id,bible_name,language,description")
      .order("created_at", { ascending: true });
    return data || [];
  },

  getBibleContent: async (bibleId: string) => {
    const { data } = await supabase
      .from("bibles")
      .select("content_json")
      .eq("bible_id", bibleId)
      .single();
    return data ? data.content_json : null;
  },

  addBibleEntry: async (
    name: string,
    language: string,
    description: string,
    jsonContent: any,
  ) => {
    const { error } = await supabase.from("bibles").insert({
      bible_name: name,
      language,
      description,
      content_json: jsonContent,
    });
    return !error;
  },

  deleteBibleEntry: async (bibleId: string) => {
    const { error } = await supabase
      .from("bibles")
      .delete()
      .eq("bible_id", bibleId);
    return !error;
  },

  renameBibleEntry: async (bibleId: string, newName: string) => {
    const { error } = await supabase
      .from("bibles")
      .update({ bible_name: newName })
      .eq("bible_id", bibleId);
    return !error;
  },

  getStreamToken: async (userId: string, role: string) => {
    const { data, error } = await supabase.functions.invoke("stream-token", {
      body: { user_id: userId, role },
    });
    if (error) return null;
    return data;
  },

  getMeetings: async (domain: string) => {
    const now = new Date().toISOString();
    const { data } = await supabase
      .from("meetings")
      .select("*")
      .eq("domain", domain)
      .gte("start_time", now)
      .order("start_time", { ascending: true });
    return data || [];
  },

  createMeeting: async (
    title: string,
    domain: string,
    startTime: Date,
    type: string,
    userId: string,
    description: string,
  ) => {
    const callId = `${domain}_${Date.now()}`;
    const { error } = await supabase.from("meetings").insert({
      title,
      domain,
      description,
      start_time: startTime.toISOString(),
      type,
      call_id: callId,
      created_by: userId,
    });
    return !error;
  },

  updateMeeting: async (meetingId: string, updates: any) => {
    const { error } = await supabase
      .from("meetings")
      .update(updates)
      .eq("id", meetingId);
    return !error;
  },

  deleteMeeting: async (meetingId: string) => {
    const { error } = await supabase
      .from("meetings")
      .delete()
      .eq("id", meetingId);
    return !error;
  },

  sendNotification: async (
    title: string,
    body: string,
    domain: string,
    excludeUserId: string,
    targetRoles: string[] = [],
    specificUserIds: string[] = [],
    extraData: any = {},
  ) => {
    supabase.functions
      .invoke("send-push", {
        body: {
          title,
          body,
          domain,
          exclude_user_id: excludeUserId,
          target_roles: targetRoles,
          include_user_ids: specificUserIds,
          data: extraData,
        },
      })
      .catch((err) => console.error("Notification Error:", err));
  },

  // ==========================
  // PROJECTS MANAGEMENT
  // ==========================

  getAllProjects: async () => {
    const { data } = await supabase
      .from("projects")
      .select("*")
      .order("is_protected", { ascending: false })
      .order("title", { ascending: true });
    return data || [];
  },

  createProject: async (
    title: string,
    subtitle: string,
    type: string,
    domain: string,
    icon: string,
    color: string,
    logoUrl: string | null,
  ) => {
    const { error } = await supabase.from("projects").insert({
      title,
      subtitle,
      type,
      domain_slug: domain,
      icon,
      color,
      logo_url: logoUrl,
    });
    return !error;
  },

  updateProject: async (id: string, updates: any) => {
    const { error } = await supabase
      .from("projects")
      .update(updates)
      .eq("id", id);
    return !error;
  },

  deleteProject: async (id: string) => {
    try {
      const { data: project, error: fetchError } = await supabase
        .from("projects")
        .select("logo_url, domain_slug")
        .eq("id", id)
        .single();
      if (fetchError || !project) return false;

      // 1. Delete Logo
      if (project.logo_url) await R2.delete(project.logo_url);

      // 2. Delete Content (Listing recursively via R2 List logic)
      const domain = project.domain_slug;

      // Clean Courses
      const courseFiles = await R2.list(`${FOLDER_COURSES}/${domain}`);
      for (const file of courseFiles) await R2.delete(file.key);

      // Clean Chats
      const chatFiles = await R2.list(`${FOLDER_CHATS}/${domain}`);
      for (const file of chatFiles) await R2.delete(file.key);

      // 3. Delete DB Row
      const { error: deleteError } = await supabase
        .from("projects")
        .delete()
        .eq("id", id);
      return !deleteError;
    } catch (e) {
      console.error("Delete Project Exception:", e);
      return false;
    }
  },

  // ==========================
  // AVATARS / LOGOS
  // ==========================

  uploadUserAvatar: async (
    localUri: string,
    userId: string,
    oldUrl?: string | null,
  ): Promise<string | null> => {
    try {
      if (oldUrl) await R2.delete(oldUrl);

      const fileExt = localUri.split(".").pop() || "jpg";
      const timestamp = Math.floor(Date.now() / 1000);
      const fileName = `${userId}_${timestamp}.${fileExt}`;
      const path = `${FOLDER_ROOT_IMAGES}/${FOLDER_USER_AVATARS}/${fileName}`;

      return await R2.upload(localUri, path, _getContentType(fileName));
    } catch (e) {
      console.error("Avatar Upload Error:", e);
      return null;
    }
  },

  uploadProjectLogo: async (
    localUri: string,
    projectSlug: string,
    oldUrl?: string | null,
  ): Promise<string | null> => {
    try {
      if (oldUrl) await R2.delete(oldUrl);

      const fileExt = localUri.split(".").pop() || "jpg";
      const timestamp = Math.floor(Date.now() / 1000);
      const cleanSlug = projectSlug.replace(/[^a-zA-Z0-9._-]/g, "_");
      const fileName = `${cleanSlug}_${timestamp}.${fileExt}`;
      const path = `${FOLDER_ROOT_IMAGES}/${FOLDER_PROJECT_LOGOS}/${fileName}`;

      return await R2.upload(localUri, path, _getContentType(fileName));
    } catch (e) {
      console.error("Logo Upload Error:", e);
      return null;
    }
  },
};

// --- HELPER: Extract Key from URL or Return Key ---
function _extractKey(urlOrKey: string): string {
  if (!urlOrKey) return "";
  // If it's a full Supabase URL, strip it
  if (urlOrKey.startsWith("http")) {
    const marker = `/public/`;
    // Usually: https://xyz.supabase.co/storage/v1/object/public/BUCKET/path/to/file
    // OR R2: https://pub-xxx.r2.dev/path/to/file (If using public R2 links)

    // For Supabase Legacy Migration:
    if (urlOrKey.includes(marker)) {
      const parts = urlOrKey.split(marker);
      if (parts.length > 1) {
        // parts[1] is "BUCKET/path/to/file"
        // We usually want just "path/to/file" if our R2 bucket structure matches.
        // BUT, check your R2 bucket. If you migrated Supabase files directly,
        // the R2 root might be the Supabase Bucket name, or it might be the contents.

        // ASSUMPTION: You migrated contents of 'main_bucket' to R2 root.
        // So we remove the bucket name from the path.
        const pathWithBucket = parts[1];
        const firstSlash = pathWithBucket.indexOf("/");
        if (firstSlash > -1) {
          return decodeURIComponent(pathWithBucket.substring(firstSlash + 1));
        }
        return decodeURIComponent(pathWithBucket);
      }
    }
  }
  return urlOrKey;
}

function _getContentType(filename: string): string {
  if (!filename) return "application/octet-stream";
  const lower = filename.toLowerCase();
  if (lower.endsWith(".mp4")) return "video/mp4";
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (
    lower.endsWith(".mp3") ||
    lower.endsWith(".m4a") ||
    lower.endsWith(".wav")
  )
    return "audio/mpeg";
  return "application/octet-stream";
}
