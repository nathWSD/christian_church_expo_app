// ActiveCallImplementation.web.tsx
import { useSmartRouter } from "@/hooks/useSmartRouter";
import {
  Call,
  StreamCall,
  StreamTheme,
  StreamVideo,
  StreamVideoClient,
} from "@stream-io/video-react-sdk";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  LogBox,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useAuth } from "../../src/context/AuthContext";
import { db } from "../../src/data_base/supabaseClient";
import { useTranslation } from "../../src/hooks/useTranslation";

import DesktopCallUI from "./calls/DesktopCallUI";
import MobileCallUI from "./calls/MobileCallUI";

// 1. SUPPRESS THE STRICT-MODE WEBRTC REDBOX ERROR
LogBox.ignoreLogs(["AddIceCandidate failed because the session was shut down"]);

export default function ActiveCallImplementation() {
  const { callId, callType } = useLocalSearchParams();
  const { user } = useAuth();
  const router = useRouter();
  const routerFallback = useSmartRouter();
  const { t } = useTranslation();

  const { width } = useWindowDimensions();

  const isSmallScreen = width > 0 && width < 768;

  const [client, setClient] = useState<StreamVideoClient | null>(null);
  const [call, setCall] = useState<Call | null>(null);
  const [isFullScreen, setIsFullScreen] = useState(false);

  const [chatText, setChatText] = useState("");
  const [messages, setMessages] = useState<
    { id: string; user: string; text: string; time: Date }[]
  >([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const isCleanedUp = useRef(false);

  // 2. CLEANER CSS INJECTION (Forces videos to fit perfectly inside our Views)
  useEffect(() => {
    if (!document.getElementById("stream-rn-web-fix")) {
      const style = document.createElement("style");
      style.id = "stream-rn-web-fix";
      style.innerHTML = `
        /* FIX: Use 100% instead of 100vh so mobile Safari doesn't cut off the bottom */
        html, body, #root { overflow: hidden; width: 100%; height: 100%; margin: 0; padding: 0; background: black; }
        .str-video, .str-video__theme { width: 100% !important; height: 100% !important; display: flex; flex: 1; flex-direction: column; }
        .str-video__participant-view { width: 100% !important; height: 100% !important; }
        .str-video__video { width: 100% !important; height: 100% !important; object-fit: contain !important; background: black !important; }
      `;
      document.head.appendChild(style);
    }
    if (!document.getElementById("stream-css")) {
      const link = document.createElement("link");
      link.id = "stream-css";
      link.rel = "stylesheet";
      link.href =
        "https://cdn.jsdelivr.net/npm/@stream-io/video-react-sdk/dist/css/styles.css";
      document.head.appendChild(link);
    }
  }, []);

  const toggleFullscreen = () => {
    const el = document.getElementById("video-container");
    if (!document.fullscreenElement && el) {
      el.requestFullscreen().catch(() => {});
      setIsFullScreen(true);
    } else if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
      setIsFullScreen(false);
    }
  };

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
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (router.canGoBack()) routerFallback.smartBack();
    else routerFallback.smartBack("/");
  };

  useEffect(() => {
    let isMounted = true;
    let myClient: StreamVideoClient | null = null;
    let myCall: Call | null = null;

    const initCall = async () => {
      if (!user) return;
      isCleanedUp.current = false;

      // --- APPLE WEBKIT CRASH FIX (The "Release" Primer) ---
      // This forces iOS/Mac Safari to populate the hardware list,
      // then instantly releases the camera so Stream doesn't get locked out.
      try {
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: true,
          });
          stream.getTracks().forEach((track) => track.stop()); // Instantly release it!
        }
      } catch (e) {
        //console.warn("Media permissions deferred or denied by user", e);
      }
      // -----------------------------------------------------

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
        <Text style={{ marginTop: 10, color: "white" }}>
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
    toggleFullscreen,
    isFullScreen,
  };

  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "black",
        overflow: "hidden",
      }}
      nativeID="video-container"
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StreamVideo client={client}>
        <StreamTheme>
          <View style={{ flex: 1 }}>
            <StreamCall call={call}>
              {isSmallScreen ? (
                <MobileCallUI {...uiProps} />
              ) : (
                <DesktopCallUI {...uiProps} />
              )}
            </StreamCall>
          </View>
        </StreamTheme>
      </StreamVideo>
    </View>
  );
}
