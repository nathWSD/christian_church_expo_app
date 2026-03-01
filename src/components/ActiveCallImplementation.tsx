import {
  Call,
  CallContent,
  StreamCall,
  StreamVideo,
  StreamVideoClient,
} from "@stream-io/video-react-native-sdk";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react"; // Added useRef
import { ActivityIndicator, Text, View } from "react-native";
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

  // 1. CLEANUP FLAG
  const isCleanedUp = useRef(false);

  const cleanupCall = async (
    currentCall: Call | null,
    currentClient: StreamVideoClient | null,
  ) => {
    if (isCleanedUp.current) return;
    isCleanedUp.current = true;

    try {
      if (currentCall) await currentCall.leave();
    } catch (e) {
      console.log("Leave error", e);
    }

    try {
      if (currentClient) await currentClient.disconnectUser();
    } catch (e) {
      console.log("Disconnect error", e);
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
      isCleanedUp.current = false; // Reset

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

    return () => {
      // 2. SAFE UNMOUNT
      if (myCall || myClient) {
        cleanupCall(myCall, myClient);
      }
    };
  }, []);

  if (!client || !call) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "black",
        }}
      >
        <ActivityIndicator color="white" size="large" />
        <Text style={{ color: "white", marginTop: 10 }}>
          {t("connecting_to_studio")}
        </Text>
      </View>
    );
  }

  return (
    <StreamVideo client={client}>
      <StreamCall call={call}>
        <CallContent
          onHangupCallHandler={handleHangup}
          layout={callType === "livestream" ? "spotlight" : "grid"}
        />
      </StreamCall>
    </StreamVideo>
  );
}
