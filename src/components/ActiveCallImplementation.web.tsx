import {
  Call,
  CallControls,
  SpeakerLayout,
  StreamCall,
  StreamTheme,
  StreamVideo,
  StreamVideoClient,
} from "@stream-io/video-react-sdk";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useAuth } from "../../src/context/AuthContext";
import { db } from "../../src/data_base/supabaseClient";
import { useTranslation } from "../../src/hooks/useTranslation";

export default function ActiveCallImplementation() {
  const { callId, callType } = useLocalSearchParams();
  const { user } = useAuth();
  const router = useRouter();
  const [client, setClient] = useState<StreamVideoClient | null>(null);
  const [call, setCall] = useState<Call | null>(null);
  const { t } = useTranslation();

  // 1. REF TO PREVENT DOUBLE CLEANUP
  const isCleanedUp = useRef(false);

  useEffect(() => {
    if (Platform.OS === "web" && !document.getElementById("stream-css")) {
      const link = document.createElement("link");
      link.id = "stream-css";
      link.rel = "stylesheet";
      link.href =
        "https://cdn.jsdelivr.net/npm/@stream-io/video-react-sdk/dist/css/styles.css";
      document.head.appendChild(link);
    }
  }, []);

  // 2. SAFE CLEANUP FUNCTION
  const cleanupCall = async (
    currentCall: Call | null,
    currentClient: StreamVideoClient | null,
  ) => {
    if (isCleanedUp.current) return; // Stop if already done
    isCleanedUp.current = true;

    try {
      if (currentCall) await currentCall.leave();
    } catch (e) {
      // Ignore "Already left" errors
      console.log("Call already left or failed to leave:", e);
    }

    try {
      if (currentClient) await currentClient.disconnectUser();
    } catch (e) {
      console.log("Client disconnect error:", e);
    }
  };

  const handleHangup = async () => {
    await cleanupCall(call, client);
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  useEffect(() => {
    let myClient: StreamVideoClient | null = null;
    let myCall: Call | null = null;

    const initCall = async () => {
      if (!user) return;
      // Reset cleanup flag on new init
      isCleanedUp.current = false;

      const data = await db.getStreamToken(user.user_id, user.role);
      if (!data) return;

      const userObj = {
        id: user.user_id,
        name: user.full_name,
        image: `https://ui-avatars.com/api/?name=${user.full_name}`,
      };

      myClient = new StreamVideoClient({
        apiKey: data.apiKey,
        user: userObj,
        token: data.token,
      });

      let streamType = "default";
      if (callType === "audio") streamType = "audio_room";
      if (callType === "livestream") streamType = "livestream";

      myCall = myClient.call(streamType, callId as string);
      await myCall.join({ create: true });

      setClient(myClient);
      setCall(myCall);
    };

    initCall();

    // 3. CLEANUP ON UNMOUNT
    return () => {
      // Pass the local variables to ensure we clean up specific instances
      if (myCall || myClient) {
        cleanupCall(myCall, myClient);
      }
    };
  }, [user, callId, callType]);

  if (!client || !call) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color="black" size="large" />
        <Text style={{ marginTop: 10 }}>{t("connecting_to_studio")}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StreamVideo client={client}>
        <StreamTheme>
          <StreamCall call={call}>
            <View style={styles.videoWrapper}>
              <SpeakerLayout participantsBarPosition="bottom" />
              <View style={styles.controlsWrapper}>
                <CallControls onLeave={handleHangup} />
              </View>
            </View>
          </StreamCall>
        </StreamTheme>
      </StreamVideo>
    </View>
  );
}
const windowHeight = Dimensions.get("window").height;

const styles = StyleSheet.create({
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  container: {
    flex: 1,
    height: Platform.OS === "web" ? windowHeight : "100%",
    width: "100%",
  },
  videoWrapper: {
    flex: 1,
    width: "100%",
    height: "100%",
    position: "relative",
  },
  controlsWrapper: {
    position: "absolute",
    bottom: 20,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
});
