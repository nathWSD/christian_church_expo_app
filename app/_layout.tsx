import Constants from "expo-constants";
import * as Device from "expo-device";
import { useFonts } from "expo-font";
import * as Linking from "expo-linking";
import * as Notifications from "expo-notifications";
import {
  SplashScreen,
  Stack,
  useRootNavigationState,
  useRouter,
  useSegments,
} from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  LogBox,
  PanResponder,
  Platform,
  View,
} from "react-native";
import {
  MD3LightTheme,
  Provider as PaperProvider,
  ProgressBar,
  Text,
} from "react-native-paper";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { CustomAlertComponent } from "../src/components/ui/CustomAlertComponent";
import { AuthProvider, useAuth } from "../src/context/AuthContext";
import { db } from "../src/data_base/supabaseClient";
import { useTranslation } from "../src/hooks/useTranslation";

LogBox.ignoreLogs([
  "Looks like you have configured linking in multiple places",
]);

// Theme Configuration
const theme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: "#2196F3",
    secondary: "#009688",
  },
};

// 1. Keep native splash visible
if (Platform.OS !== "web") {
  SplashScreen.preventAutoHideAsync();
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

// --- CRITICAL FIX: Global Variable ---
// We track the processed URL here so it persists even if RootNavigator re-renders.
let globalLastProcessedUrl: string | null = null;

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    MaterialCommunityIcons:
      Platform.OS === "web"
        ? "https://cdn.jsdelivr.net/npm/@mdi/font@7.4.47/fonts/materialdesignicons-webfont.ttf"
        : require("@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/MaterialCommunityIcons.ttf"),
    "material-community":
      Platform.OS === "web"
        ? "https://cdn.jsdelivr.net/npm/@mdi/font@7.4.47/fonts/materialdesignicons-webfont.ttf"
        : require("@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/MaterialCommunityIcons.ttf"),
  });

  // Only render once fonts are loaded
  if (!fontsLoaded && Platform.OS !== "web") return null;
  return (
    <SafeAreaProvider>
      <PaperProvider theme={theme}>
        <AuthProvider>
          <RootNavigator fontsLoaded={fontsLoaded} />
          <CustomAlertComponent />
        </AuthProvider>
      </PaperProvider>
    </SafeAreaProvider>
  );
}

function RootNavigator({ fontsLoaded }: { fontsLoaded: boolean }) {
  const { user, loading: authLoading, signOut } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const navigationState = useRootNavigationState();
  const { t } = useTranslation();

  // Traffic Control
  const [isProcessingLink, setIsProcessingLink] = useState(false);
  const [pendingRedirect, setPendingRedirect] = useState<string | null>(null);

  // Mode Locks
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [isWelcomeMode, setIsWelcomeMode] = useState(false);
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);

  const url = Linking.useLinkingURL();
  const [appIsReady, setAppIsReady] = useState(false);
  const [progress, setProgress] = useState(0);

  // Notification References
  const notificationListener = useRef<Notifications.EventSubscription | null>(
    null,
  );
  const responseListener = useRef<Notifications.EventSubscription | null>(null);

  const INACTIVITY_TIMEOUT = 30 * 60 * 1000; // 20 Minutes 20 * 60 * 1000;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 1. Define screens where the timer should STOP (Calls, Videos)
  const isUserInActiveContent = useCallback(() => {
    const path = segments.join("/");
    return (
      path.includes("ActiveCallScreen") ||
      path.includes("YouTubePlayerScreen") ||
      path.includes("DynamicCourse") ||
      path.includes("MeetingSchedulerScreen")
    );
  }, [segments]);

  // 2. The Logout Action
  const handleAutoLogout = useCallback(async () => {
    if (user) {
      //console.log("Auto-logout triggered due to inactivity");
      await signOut(); // This calls your context signOut which calls db.logout
      router.replace("/screens/LoginScreen");
    }
  }, [user, signOut]);

  // 3. The Timer Reset function
  const resetInactivityTimer = useCallback(() => {
    // Clear existing timer
    if (timerRef.current) clearTimeout(timerRef.current);

    // If no user, or user is in a call/video, don't start the timer
    if (!user || isUserInActiveContent()) {
      return;
    }

    // Set a new timer
    timerRef.current = setTimeout(handleAutoLogout, INACTIVITY_TIMEOUT);
  }, [user, isUserInActiveContent, handleAutoLogout]);

  // --- 4. PLATFORM SPECIFIC LISTENERS ---

  // A. WEB: Listen for Mouse/Keyboard
  useEffect(() => {
    if (Platform.OS !== "web" || !user) return;

    const events = [
      "mousedown",
      "mousemove",
      "keydown",
      "scroll",
      "touchstart",
    ];

    const activityHandler = () => resetInactivityTimer();

    events.forEach((event) => window.addEventListener(event, activityHandler));
    resetInactivityTimer(); // Start initial timer

    return () => {
      events.forEach((event) =>
        window.removeEventListener(event, activityHandler),
      );
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [user, segments, resetInactivityTimer]);

  // B. MOBILE: PanResponder (Taps/Swipes)
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponderCapture: () => {
        resetInactivityTimer();
        return false; // Don't steal the touch, let buttons work
      },
      onMoveShouldSetPanResponderCapture: () => {
        resetInactivityTimer();
        return false;
      },
    }),
  ).current;

  // C. Reset timer when switching screens
  useEffect(() => {
    resetInactivityTimer();
  }, [segments, resetInactivityTimer]);

  useEffect(() => {
    if (Platform.OS === "web") {
      // 1. Stream Video CSS
      if (!document.getElementById("stream-video-css")) {
        const link = document.createElement("link");
        link.id = "stream-video-css";
        link.rel = "stylesheet";
        link.href =
          "https://cdn.jsdelivr.net/npm/@stream-io/video-react-sdk/dist/css/styles.css";
        document.head.appendChild(link);
      }
      // 2. Focus Reset
      if (!document.getElementById("expo-web-reset")) {
        const style = document.createElement("style");
        style.id = "expo-web-reset";
        style.textContent = `
        textarea:focus, input:focus { outline: none !important; box-shadow: none !important; }
        #root, body, html { height: 100%; margin: 0; padding: 0; }
      `;
        document.head.appendChild(style);
      }
    }
  }, []);

  // --- 1. NOTIFICATION LOGIC ---
  useEffect(() => {
    registerForPushNotificationsAsync().then(async (token) => {
      if (token && user) {
        await db.updatePushToken(user.user_id, token);
      }
    });

    notificationListener.current =
      Notifications.addNotificationReceivedListener((notification) => {
        //console.log("Notification Received:", notification);
      });

    responseListener.current =
      Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response.notification.request.content.data;
        const domainSlug = data?.domain;
        const type = data?.targetType;
        const title =
          response.notification.request.content.title || "Notification";

        if (domainSlug) {
          let targetPath = "";
          if (type === "chat") {
            targetPath = `/screens/DynamicChat?domain=${domainSlug}&title=${encodeURIComponent(title)}`;
          } else if (type === "course" || type === "exercise") {
            targetPath = `/screens/DynamicCourse?domain=${domainSlug}&title=${encodeURIComponent(title)}`;
            if (data?.targetId) {
              targetPath += `&targetType=${type}&targetId=${data.targetId}`;
            }
          } else if (type === "meeting") {
            // --- ADDED THIS TO HANDLE MEETINGS ---
            targetPath = `/screens/MeetingSchedulerScreen?domain=${domainSlug}&targetId=${data?.targetId || ""}`;
          } else if (domainSlug === "bible") {
            targetPath = "/screens/BibleScreen";
          } else if (domainSlug === "account") {
            targetPath = "/screens/AccountScreen";
          } else {
            targetPath = "/";
          }

          if (user && !authLoading) {
            router.push(targetPath as any);
          } else {
            setPendingRedirect(targetPath);
          }
        }
      });

    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, [user, authLoading]);

  // --- 2. DEEP LINK HANDLER (Fixed Loop) ---
  useEffect(() => {
    // Basic checks
    if (!url) return;

    // Stop the Infinite Loop:
    // If this specific URL string has already been handled globally, do not run again.
    if (url === globalLastProcessedUrl) return;

    const handleDeepLink = async () => {
      globalLastProcessedUrl = url; // Mark as handled immediately
      //console.log("Deep Link Detected & Processing:", url);

      const isResetUrl =
        url.includes("type=recovery") || url.includes("reset-password");
      const isWelcomeUrl =
        url.includes("welcome") || url.includes("type=signup");
      const hasTokens =
        url.includes("access_token") || url.includes("refresh_token");

      // 1. Block UI
      if (hasTokens || isResetUrl || isWelcomeUrl) {
        setIsProcessingLink(true);
      }

      try {
        // 2. Parse Tokens
        let accessToken = null;
        let refreshToken = null;
        try {
          const parts = url.split("#");
          const fullString = url.replace("#", "&").replace("?", "&");

          const params: Record<string, string> = {};
          fullString.split("&").forEach((pair) => {
            const [key, value] = pair.split("=");
            if (key && value) params[key] = decodeURIComponent(value);
          });
          accessToken = params["access_token"];
          refreshToken = params["refresh_token"];
        } catch (e) {
          //console.error("Token Parse Error", e);
        }

        // 3. Set Session (Only if we aren't already logged in with valid session to prevent extra re-renders)
        // Note: For Signup/Recovery we usually want to force the session from the link
        if (accessToken && refreshToken) {
          //console.log("Exchanging tokens...");
          const success = await db.setSession(accessToken, refreshToken);
          if (success) {
            // Give AuthContext a moment to react
            await new Promise((resolve) => setTimeout(resolve, 500));
          }
        }

        // 4. Navigate
        if (isResetUrl) {
          setIsRecoveryMode(true);
          router.replace("/screens/ResetPasswordScreen");
        } else if (isWelcomeUrl) {
          setIsWelcomeMode(true);
          router.replace("/welcome");
        }
      } catch (err) {
        //console.error("Deep Link Error:", err);
      } finally {
        // 5. Release UI Block (This runs no matter what)
        // We add a small delay to ensure the Navigation state has updated
        setTimeout(() => {
          setIsProcessingLink(false);
        }, 1000);
      }
    };

    handleDeepLink();
  }, [url]);

  // --- 3. AUTH GUARD ---
  useEffect(() => {
    // Added isProcessingLink here to hold off redirects while link is handling
    if (!appIsReady || !navigationState?.key || authLoading || isProcessingLink)
      return;

    const seg = (segments ?? []) as string[];
    const currentPath = seg.join("/");

    const inAuthGroup =
      currentPath.includes("screens/LoginScreen") ||
      currentPath.includes("screens/CreateAccountScreen");
    const onAuthCallback = currentPath === "auth/callback";
    const onResetScreen = currentPath.includes("ResetPasswordScreen");
    const onWelcomeScreen = currentPath.includes("WelcomeScreen");

    const isHome =
      seg.length === 0 || (seg.length === 1 && seg[0] === "(tabs)");

    // Cleanup Locks
    if ((!user || isHome) && isRecoveryMode) setIsRecoveryMode(false);
    if ((!user || isHome) && isWelcomeMode) setIsWelcomeMode(false);

    // If we are in special modes, don't auto-redirect
    if (isRecoveryMode || isWelcomeMode) return;
    if (onResetScreen || onWelcomeScreen) return;

    if (onAuthCallback) {
      if (user) router.replace("/");
      return;
    }

    if (!user && !inAuthGroup) {
      router.replace("/screens/LoginScreen");
    } else if (user && inAuthGroup) {
      if (pendingRedirect) {
        router.replace(pendingRedirect as any);
        setPendingRedirect(null);
      } else {
        router.replace("/");
      }
    }
  }, [
    user,
    appIsReady,
    segments,
    navigationState,
    pendingRedirect,
    authLoading,
    isRecoveryMode,
    isWelcomeMode,
    isProcessingLink,
  ]);

  // --- 4. SPLASH ANIMATION ---
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    const startAnimation = () => {
      interval = setInterval(() => {
        setProgress((old) => {
          // FIX: On Web, only let authLoading block the progress.
          // Don't let fontsLoaded block it because of the Netlify font error.
          const isBlocked =
            Platform.OS === "web" ? authLoading : authLoading || !fontsLoaded;

          if (isBlocked && old >= 0.8) return 0.8;

          if (old >= 1) {
            clearInterval(interval);
            setTimeout(() => setAppIsReady(true), 200);
            return 1;
          }
          return old + 0.05;
        });
      }, 50);
    };
    startAnimation();
    return () => clearInterval(interval);
  }, [authLoading, fontsLoaded]);

  const onLayoutRootView = useCallback(async () => {
    await SplashScreen.hideAsync();
  }, []);

  // --- RENDER ---
  // Show Loading if App not ready OR Processing Link
  if (!appIsReady || isProcessingLink) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#ffffff",
        }}
        onLayout={onLayoutRootView}
      >
        {/* WEB FIX: Limit width so splash doesn't look huge on PC */}
        <View style={{ alignItems: "center", maxWidth: 400, width: "100%" }}>
          <Image
            source={require("../assets/images/splash-icon.png")}
            style={{ width: 200, height: 200, resizeMode: "contain" }}
          />
          <View style={{ width: "70%", marginTop: 50 }}>
            {isProcessingLink ? (
              <ActivityIndicator size="large" color="#2196F3" />
            ) : (
              <ProgressBar
                progress={progress}
                color="#2196F3"
                style={{ height: 6, borderRadius: 3 }}
              />
            )}
            <Text style={{ textAlign: "center", marginTop: 10, color: "gray" }}>
              {isProcessingLink
                ? t("verifying_account_link")
                : progress < 0.8
                  ? t("info_layout")
                  : t("info_layout_verify_account")}
            </Text>
          </View>
        </View>
      </View>
    );
  }

  if (isResettingPassword) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#2196F3" />
        <Text style={{ marginTop: 10 }}>{t("layout_preparing_reset")}</Text>
      </View>
    );
  }

  return (
    <View
      //edges={[
      //  "top",
      //  //"bottom",
      //  "left",
      //  "right",
      //]}
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      {...(Platform.OS !== "web" ? panResponder.panHandlers : {})}
    >
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="screens/LoginScreen" />
        <Stack.Screen name="screens/CreateAccountScreen" />
        <Stack.Screen
          name="screens/ResetPasswordScreen"
          options={{ title: t("layout_reset_password") }}
        />
        <Stack.Screen name="welcome" />

        {/* 
         WEB NOTE: The screens below will auto-detect .web.tsx if you created them 
         (like ActiveCallScreen.web.tsx)
      */}
        <Stack.Screen
          name="screens/ActiveCallScreen"
          options={{
            headerShown: false, // Forcefully hide the header
            title: t("active_call") || "Active Call", // Clean fallback name
            gestureEnabled: false,
          }}
        />

        <Stack.Screen name="screens/BibleScreen" />
        <Stack.Screen name="screens/UserManagementScreen" />
        <Stack.Screen name="screens/AccountScreen" />
        <Stack.Screen name="screens/YouTubeChannelSelectScreen" />
        <Stack.Screen name="screens/YouTubeVideoListScreen" />
        <Stack.Screen name="screens/YouTubePlayerScreen" />
        <Stack.Screen name="screens/DynamicChat" />
        <Stack.Screen
          name="screens/PrivateMessagesScreen"
          options={{ title: t("private_messages") || "Messages" }}
        />
        <Stack.Screen name="screens/DynamicCourse" />
        <Stack.Screen
          name="screens/MeetingSchedulerScreen"
          options={{ title: t("layout_meetings") }}
        />
      </Stack>
    </View>
  );
}

// --- PUSH NOTIFICATION HELPER ---
async function registerForPushNotificationsAsync() {
  let token;

  if (Platform.OS === "web") {
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return null;

      const vapidKey = process.env.EXPO_PUBLIC_VAPID_KEY;

      // Register the service worker and get the raw browser subscription
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: vapidKey,
      });

      // We return the RAW JSON string to store in Supabase
      return JSON.stringify(subscription);
    } catch (e) {
      console.error("WEB SUBSCRIPTION ERROR:", e);
      return null;
    }
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Default",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#FF231F7C",
      showBadge: true,
    });
  }
  if (Device.isDevice) {
    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync({
        // Correct property names for Expo Notifications
        ios: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
        },
      });
      finalStatus = status;
    }
    if (finalStatus !== "granted") {
      //console.log("Failed to get push token!");
      return;
    }
    try {
      const projectId =
        Constants?.expoConfig?.extra?.eas?.projectId ??
        Constants?.easConfig?.projectId;
      token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    } catch (e) {
      //console.log("Error getting token:", e);
    }
  }
  return token;
}
