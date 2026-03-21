// src/components/ActiveCallImplementation.tsx
import { useSmartRouter } from "@/hooks/useSmartRouter";
import {
  Call,
  StreamCall,
  StreamVideo,
  StreamVideoClient,
} from "@stream-io/video-react-native-sdk";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  LogBox,
  StatusBar,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useAuth } from "../../src/context/AuthContext";
import { db } from "../../src/data_base/supabaseClient";
import { useTranslation } from "../../src/hooks/useTranslation";

import DesktopCallUI from "./calls/DesktopCallUI";
import MobileCallUI from "./calls/MobileCallUI";

// --- 1. SUPPRESS NATIVE WEBRTC WARNINGS ---
LogBox.ignoreLogs([
  "AddIceCandidate failed because the session was shut down",
  "Uncaught (in promise) Error: AddIceCandidate",
]);

export default function ActiveCallImplementation() {
  const { callId, callType } = useLocalSearchParams();
  const { user } = useAuth();
  const router = useRouter();
  const routerFallback = useSmartRouter();
  const { t } = useTranslation();

  const { width } = useWindowDimensions();
  const isSmallScreen = width < 768;

  const [client, setClient] = useState<StreamVideoClient | null>(null);
  const [call, setCall] = useState<Call | null>(null);

  const [chatText, setChatText] = useState("");
  const [messages, setMessages] = useState<
    { id: string; user: string; text: string; time: Date }[]
  >([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const isCleanedUp = useRef(false);

  const cleanupCall = async (
    currentCall: Call | null,
    currentClient: StreamVideoClient | null,
  ) => {
    if (isCleanedUp.current) return;
    isCleanedUp.current = true;
    try {
      if (currentCall) await currentCall.leave();
    } catch (e) {}
    try {
      if (currentClient) await currentClient.disconnectUser();
    } catch (e) {}
  };

  const handleHangup = async () => {
    await cleanupCall(call, client);
    if (router.canGoBack()) routerFallback.smartBack();
    else routerFallback.smartBack("/");
  };

  useEffect(() => {
    let isMounted = true; // Prevents strict-mode unmount bugs
    let myClient: StreamVideoClient | null = null;
    let myCall: Call | null = null;

    const initCall = async () => {
      if (!user) return;
      isCleanedUp.current = false;
      const data = await db.getStreamToken(user.user_id, user.role);
      if (!data) return;

      myClient = new StreamVideoClient({
        apiKey: data.apiKey,
        user: {
          id: user.user_id,
          name: user.full_name,
          image: `https://ui-avatars.com/api/?name=${user.full_name}`,
        },
        token: data.token,
      });

      myCall = myClient.call(
        callType === "audio"
          ? "audio_room"
          : callType === "livestream"
            ? "livestream"
            : "default",
        callId as string,
      );

      if (isMounted) {
        await myCall.join({ create: true });
        setClient(myClient);
        setCall(myCall);
      }
    };

    initCall();
    return () => {
      isMounted = false;
      if (myCall || myClient) cleanupCall(myCall, myClient);
    };
  }, []);

  useEffect(() => {
    if (!call) return;
    const unsubscribe = call.on("custom", (event: any) => {
      if (event.custom?.type === "chat") {
        const incomingId = event.custom.msgId;
        setMessages((prev) => {
          if (prev.some((m) => m.id === incomingId)) return prev;
          return [
            ...prev,
            {
              id: incomingId,
              user: event.user?.name || event.user?.id || "Unknown",
              text: event.custom.text,
              time: new Date(),
            },
          ];
        });
        setUnreadCount((c) => c + 1);
      }
    });
    return () => unsubscribe();
  }, [call]);

  const sendMessage = async () => {
    if (!chatText.trim() || !call) return;
    const msgId = Date.now().toString() + Math.random().toString();
    const textToSend = chatText;
    try {
      setMessages((prev) => [
        ...prev,
        {
          id: msgId,
          user: user?.full_name || "Me",
          text: textToSend,
          time: new Date(),
        },
      ]);
      setChatText("");
      await call.sendCustomEvent({
        type: "chat",
        text: textToSend,
        msgId: msgId,
      });
    } catch (e) {}
  };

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

  const uiProps = {
    callType: callType as string,
    handleHangup,
    messages,
    chatText,
    setChatText,
    sendMessage,
    unreadCount,
    resetUnread: () => setUnreadCount(0),
  };

  return (
    <View style={{ flex: 1, backgroundColor: "black" }}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar hidden={true} />
      <StreamVideo client={client}>
        <StreamCall call={call}>
          {isSmallScreen ? (
            <MobileCallUI {...uiProps} />
          ) : (
            <DesktopCallUI {...uiProps} />
          )}
        </StreamCall>
      </StreamVideo>
    </View>
  );
}
