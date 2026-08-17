import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import React, { createContext, useContext, useEffect, useState } from "react";
import { LogBox, Platform } from "react-native";
import { db, supabase } from "../data_base/supabaseClient";

LogBox.ignoreLogs([
  "AuthApiError: Invalid Refresh Token",
  "Refresh Token Not Found",
]);

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

type UserData = {
  user_id: string;
  username: string;
  full_name: string;
  role: string;
  domains: string[];
  email: string;
  avatar_url?: string;
};

type AuthContextType = {
  user: UserData | null;
  loading: boolean;
  setUser: (user: UserData | null) => void;
  signOut: () => void;
  refreshUserProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  setUser: () => {},
  signOut: () => {},
  refreshUserProfile: async () => {}, // Default empty
});

async function registerForPushNotificationsAsync(userId: string) {
  // ... (Keep existing notification logic)
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "default",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#FF231F7C",
    });
  }

  if (!Device.isDevice) return;

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") return;

  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    if (projectId) {
      const tokenData = await Notifications.getExpoPushTokenAsync({
        projectId,
      });
      const token = tokenData.data;
      if (token) {
        await supabase
          .from("profiles")
          .update({ push_token: token })
          .eq("user_id", userId);
      }
    }
  } catch (error) {
    //console.log("Push token error", error);
  }
}

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);

  // Function to fetch the latest profile from DB
  const refreshUserProfile = async () => {
    const currentUser = await db.getCurrentUser();
    if (currentUser) {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", currentUser.id)
        .single();

      if (data && !error) {
        setUser((prev) =>
          JSON.stringify(prev) !== JSON.stringify(data)
            ? (data as UserData)
            : prev,
        );
      }
    }
  };

  useEffect(() => {
    let profileSubscription: any = null;
    // --- 1. ROBUST INITIALIZATION ---
    const initialize = async () => {
      try {
        const {
          data: { session },
          error,
        } = await supabase.auth.getSession();

        // If the token is invalid/not found, catch it here before it bubbles up
        if (
          error &&
          (error.message.includes("Refresh Token Not Found") ||
            error.status === 400)
        ) {
          //console.log(
          //  "Auth: Stale session detected on this device. Resetting...",
          //);
          await supabase.auth.signOut(); // Clear local storage completely
          setUser(null);
          setLoading(false);
          return;
        }

        if (session?.user) {
          await refreshUserProfile();
        }
      } catch (e) {
        // Silently fail auth init
      } finally {
        setLoading(false);
      }
    };

    initialize();

    const {
      data: { subscription: authListener },
    } = supabase.auth.onAuthStateChange((event, session) => {
      //console.log("Auth Event Fired:", event);

      // If we see a refresh error during a state change, force a signout
      if (event === "TOKEN_REFRESHED" && !session) {
        setUser(null);
        setLoading(false);
        return;
      }

      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
        // CRITICAL FIX: Do NOT 'await' here.
        // Run this in the background so setSession() can finish immediately.
        void (async () => {
          await refreshUserProfile();

          const currentUser = session?.user;
          if (currentUser && !profileSubscription) {
            profileSubscription = supabase
              .channel(`public:profiles:${currentUser.id}`)
              .on(
                "postgres_changes",
                {
                  event: "UPDATE",
                  schema: "public",
                  table: "profiles",
                  filter: `user_id=eq.${currentUser.id}`,
                },
                () => refreshUserProfile(),
              )
              .subscribe();

            registerForPushNotificationsAsync(currentUser.id);
          }
        })();
      } else if (event === "SIGNED_OUT") {
        setUser(null);
        if (profileSubscription) supabase.removeChannel(profileSubscription);
        profileSubscription = null;
      }

      setLoading(false);
    });

    // Initial Load
    db.getCurrentUser().then((user) => {
      if (user) {
        refreshUserProfile();
      } else {
        setLoading(false);
      }
    });

    return () => {
      authListener.unsubscribe();
      if (profileSubscription) supabase.removeChannel(profileSubscription);
    };
  }, []);

  const signOut = async () => {
    await db.logout();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, setUser, signOut, refreshUserProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
