import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import React, { useEffect } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { supabase } from "../../src/data_base/supabaseClient";

export default function AuthCallback() {
  const router = useRouter();
  const url = Linking.useLinkingURL();

  useEffect(() => {
    let mounted = true;

    const handleAuth = async () => {
      let urlToParse = url;
      if (!urlToParse) urlToParse = await Linking.getInitialURL();
      if (!urlToParse) return;

      try {
        // 1. Parse Hash
        // Supabase URL: scheme://host/path#access_token=...&type=recovery...
        const parts = urlToParse.split("#");
        const hash = parts.length > 1 ? parts[1] : "";
        const params: Record<string, string> = {};

        hash.split("&").forEach((pair) => {
          const [key, value] = pair.split("=");
          if (key && value) params[key] = decodeURIComponent(value);
        });

        const accessToken = params["access_token"];
        const refreshToken = params["refresh_token"];
        const type = params["type"]; // <--- CHECK THIS

        if (accessToken && refreshToken) {
          // 2. Set Session
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (!error && mounted) {
            // 3. DECIDE WHERE TO GO
            if (type === "recovery") {
              console.log("Recovery detected. Going to Reset Password.");
              router.replace("/screens/ResetPasswordScreen");
            } else {
              console.log("Standard Login. Going Home.");
              router.replace("/");
            }
          } else if (mounted) {
            console.error("Session Error:", error);
            router.replace("/screens/LoginScreen");
          }
        }
      } catch (e) {
        if (mounted) router.replace("/screens/LoginScreen");
      }
    };

    handleAuth();
  }, [url]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#2196F3" />
      <Text style={{ marginTop: 20, color: "gray" }}>Processing...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },
});
