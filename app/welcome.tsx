import { useSmartRouter } from "@/hooks/useSmartRouter";
import { useAuth } from "@/src/context/AuthContext";
import React from "react";
import {
  Image,
  Platform,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { Button, Surface, Text, useTheme } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "../src/hooks/useTranslation";

export default function WelcomeScreen() {
  const routerFallback = useSmartRouter();
  const { t } = useTranslation();
  const { user } = useAuth();
  const theme = useTheme();

  // Platform Check
  const { width } = useWindowDimensions();
  const isDesktop = width > 768;
  const cardWidth = isDesktop ? 500 : "100%";

  return (
    <SafeAreaView
      style={[
        styles.container,
        { backgroundColor: isDesktop ? "#f0f2f5" : "#fff" },
      ]}
    >
      <View style={isDesktop ? styles.desktopCenter : styles.mobileFull}>
        <Surface
          style={[
            styles.content,
            { width: cardWidth, elevation: isDesktop ? 2 : 0 },
          ]}
        >
          <Image
            source={require("../assets/images/icon-web.png")}
            style={styles.logo}
          />

          <Text
            variant="headlineMedium"
            style={[styles.title, { color: theme.colors.primary }]}
          >
            {t("welcome_confirmed_title")}
          </Text>

          <View style={styles.textContainer}>
            <Text variant="bodyLarge" style={styles.subtitle}>
              {t("index_hi")}{" "}
              <Text style={styles.userName}>{user?.full_name}</Text>,{" "}
              {t("welcome_confirmed_message")}
            </Text>
          </View>

          <Button
            mode="contained"
            onPress={() => routerFallback.smartBack("/")}
            style={styles.button}
            contentStyle={{ height: 50 }}
            labelStyle={{ fontSize: 16, fontWeight: "bold" }}
          >
            {t("welcome_confirmed_go_home")}
          </Button>
        </Surface>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  desktopCenter: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  mobileFull: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
  },
  content: {
    padding: 40,
    borderRadius: 24,
    alignItems: "center",
    backgroundColor: "white",
    alignSelf: "center",
  },
  logo: {
    width: 120,
    height: 120,
    marginBottom: 30,
    borderRadius: 25,
    // Add shadow for web/ios
    ...Platform.select({
      web: { boxShadow: "0px 4px 10px rgba(0,0,0,0.1)" },
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
      },
    }),
  },
  title: {
    fontWeight: "900",
    textAlign: "center",
    marginBottom: 10,
  },
  textContainer: {
    marginVertical: 20,
  },
  subtitle: {
    textAlign: "center",
    color: "#666",
    lineHeight: 26,
  },
  userName: {
    fontWeight: "bold",
    color: "#000",
  },
  button: {
    width: "100%",
    borderRadius: 12,
    marginTop: 10,
  },
});
