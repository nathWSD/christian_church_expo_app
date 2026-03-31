// ActiveCallImplementation.tsx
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
import { db, supabase } from "../../src/data_base/supabaseClient";
import { useTranslation } from "../../src/hooks/useTranslation";

import DesktopCallUI from "./calls/DesktopCallUI";
import MobileCallUI from "./calls/MobileCallUI";
import { CustomAlert as Alert } from "./ui/CustomAlert";

LogBox.ignoreLogs([
  "AddIceCandidate failed because the session was shut down",
  "Uncaught (in promise) Error: AddIceCandidate",
]);

export default function ActiveCallImplementation() {
  const { callId, callType, domain } = useLocalSearchParams();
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

  // --- NEW STATES FOR EMOJIS, HANDS, AND SCREEN SHARE PERMISSIONS ---
  const [raisedHands, setRaisedHands] = useState<string[]>([]);
  const [emojis, setEmojis] = useState<
    { id: string; emoji: string; user: string }[]
  >([]);
  const [screenShareGrants, setScreenShareGrants] = useState<string[]>([]);

  const [isRecording, setIsRecording] = useState(false);

  const adminToggleParticipant = async (
    targetUserId: string,
    track: "audio" | "video",
    mute: boolean,
  ) => {
    if (!call) return;
    try {
      await call.sendCustomEvent({
        type: "force-toggle",
        targetUserId,
        track,
        mute,
      });
    } catch (e) {}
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
    const fallbackPath = domain
      ? `/screens/MeetingSchedulerScreen?domain=${domain}`
      : "/screens/MeetingSchedulerScreen";
    routerFallback.smartBack(fallbackPath);
  };

  const handleEndCallForEveryone = async () => {
    try {
      if (call) await call.endCall();
      const { data } = await supabase
        .from("meetings")
        .select("id")
        .eq("call_id", callId)
        .single();
      if (data?.id) {
        await db.updateMeeting(data.id, { status: "ended" });
      }
    } catch (e) {
      //console.error("Error ending call globally:", e);
    }
    handleHangup();
  };

  const requestHangup = () => {
    if (user?.role !== "admin" || !call) {
      handleHangup();
      return;
    }

    const participants = call.state.participants;
    const adminCount = participants.filter((p: any) => {
      return p.custom?.role === "admin" || p.userId === user.user_id;
    }).length;

    if (adminCount > 1) {
      Alert.alert(
        t("leave_or_end") || "Leave or End Meeting?",
        t("leave_or_end_desc") ||
          "Other admins are present. Do you want to just leave, or end the meeting for everyone?",
        [
          { text: t("cancel") || "Cancel", style: "cancel" },
          { text: t("leave_call") || "Leave Only", onPress: handleHangup },
          {
            text: t("end_for_all") || "End for Everyone",
            onPress: handleEndCallForEveryone,
            style: "destructive",
          },
        ],
      );
    } else {
      Alert.alert(
        t("end_meeting") || "End Meeting",
        t("last_admin_end_desc") ||
          "You are the last admin in the call. Leaving will end the meeting for everyone.",
        [
          { text: t("cancel") || "Cancel", style: "cancel" },
          {
            text: t("end_for_all") || "End Meeting",
            onPress: handleEndCallForEveryone,
            style: "destructive",
          },
        ],
      );
    }
  };

  useEffect(() => {
    if (!callId) return;
    const channel = supabase
      .channel(`active_call_${callId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "meetings",
          filter: `call_id=eq.${callId}`,
        },
        (payload) => {
          if (payload.new.status === "ended") {
            Alert.alert(
              t("meeting_ended") || "Meeting Ended",
              t("meeting_ended_desc") ||
                "An admin has ended this meeting for everyone.",
            );
            handleHangup();
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [callId, call, client]);

  useEffect(() => {
    let isMounted = true;
    let myClient: StreamVideoClient | null = null;
    let myCall: Call | null = null;

    const initCall = async () => {
      if (!user) return;
      isCleanedUp.current = false;
      const data = await db.getStreamToken(user.user_id, user.role);
      if (!data) return;

      const userRole = user?.role?.toLowerCase() || "member";

      myClient = new StreamVideoClient({
        apiKey: data.apiKey,
        user: {
          id: user.user_id,
          name: user.full_name,
          image: `https://ui-avatars.com/api/?name=${user.full_name}`,
          custom: { role: userRole },
        },
        token: data.token,
      });

      myCall = myClient.call(
        callType === "audio" ? "audio_room" : "default",
        callId as string,
      );
      if (isMounted) {
        try {
          // Enter with camera and audio closed by Default for all users
          await myCall.camera.disable();
          await myCall.microphone.disable();
          await myCall.join({ create: true });

          setClient(myClient);
          setCall(myCall);

          if (user.role === "admin") {
            // Give Stream SDK enough time to sync the current active session state (4 seconds)
            setTimeout(async () => {
              try {
                // Check the live observable state.
                // If it is already recording (e.g. admin rejoined an ongoing meeting), do nothing.
                if (myCall && !myCall.state.recording) {
                  await myCall.startRecording();
                }
              } catch (e) {
                // ignore
              }
            }, 4000);
          }
        } catch (error: any) {
          if (error?.message?.includes("JoinBackstage")) {
            Alert.alert(t("meeting_not_started"), t("meeting_host_msg"));
          } else {
            Alert.alert(t("error"), t("meeting_connect_error"));
          }
          handleHangup();
        }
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
    // Check recording status immediately
    const checkRecording = async () => {
      try {
        const state = await call.get();
        setIsRecording(state.call.recording);
      } catch (e) {}
    };
    checkRecording();

    // Listen for recording status changes
    const unsubStart = call.on("call.recording_started", () =>
      setIsRecording(true),
    );
    const unsubStop = call.on("call.recording_stopped", () =>
      setIsRecording(false),
    );

    const unsubscribeCustom = call.on("custom", (event: any) => {
      // Force toggle hardware triggered by Admin
      if (
        event.custom?.type === "force-toggle" &&
        event.custom.targetUserId === user?.user_id
      ) {
        if (event.custom.mute) {
          if (event.custom.track === "audio") call.microphone.disable();
          if (event.custom.track === "video") call.camera.disable();
        } else {
          if (event.custom.track === "audio") call.microphone.enable();
          if (event.custom.track === "video") call.camera.enable();
        }
      }
      if (event.custom?.type === "chat") {
        // Prevent processing our own chat event (avoids double messages & self-unread count)
        if (event.user?.id === user?.user_id) return;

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

      if (event.custom?.type === "raise-hand") {
        setRaisedHands((prev) => Array.from(new Set([...prev, event.user.id])));
      }
      if (event.custom?.type === "lower-hand") {
        setRaisedHands((prev) => prev.filter((id) => id !== event.user.id));
      }

      // Screen Share Grants
      if (event.custom?.type === "grant-screenshare") {
        setScreenShareGrants((prev) =>
          Array.from(new Set([...prev, event.custom.userId])),
        );
      }
      if (event.custom?.type === "revoke-screenshare") {
        setScreenShareGrants((prev) =>
          prev.filter((id) => id !== event.custom.userId),
        );
      }

      if (event.custom?.type === "emoji") {
        // Prevent double emoji for the sender by ignoring our own event
        if (event.user?.id === user?.user_id) return;

        const newEmojiId = Date.now().toString() + Math.random();
        setEmojis((prev) => [
          ...prev,
          {
            id: newEmojiId,
            emoji: event.custom.emoji,
            user: event.user.name || "User",
          },
        ]);
        setTimeout(() => {
          setEmojis((prev) => prev.filter((e) => e.id !== newEmojiId));
        }, 3000);
      }
    });

    const unsubscribeEnded = call.on("call.ended", () => {
      Alert.alert(
        t("meeting_ended") || "Meeting Ended",
        t("meeting_ended_desc") || "An admin has ended this meeting.",
      );
      handleHangup();
    });

    return () => {
      unsubscribeCustom();
      unsubscribeEnded();
      unsubStart();
      unsubStop();
    };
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

  const toggleHand = async () => {
    if (!call || !user) return;
    const isRaised = raisedHands.includes(user.user_id);
    const type = isRaised ? "lower-hand" : "raise-hand";

    if (isRaised) {
      setRaisedHands((prev) => prev.filter((id) => id !== user.user_id));
    } else {
      setRaisedHands((prev) => Array.from(new Set([...prev, user.user_id])));
    }

    await call.sendCustomEvent({ type });
  };

  const sendEmoji = async (emojiString: string) => {
    if (!call || !user) return;
    const newEmojiId = Date.now().toString() + Math.random();
    setEmojis((prev) => [
      ...prev,
      { id: newEmojiId, emoji: emojiString, user: user.full_name || "Me" },
    ]);
    setTimeout(() => {
      setEmojis((prev) => prev.filter((e) => e.id !== newEmojiId));
    }, 3000);

    await call.sendCustomEvent({ type: "emoji", emoji: emojiString });
  };

  const toggleScreenShareGrant = async (targetUserId: string) => {
    if (!call) return;
    const isGranted = screenShareGrants.includes(targetUserId);
    const type = isGranted ? "revoke-screenshare" : "grant-screenshare";

    if (isGranted) {
      setScreenShareGrants((prev) => prev.filter((id) => id !== targetUserId));
    } else {
      setScreenShareGrants((prev) =>
        Array.from(new Set([...prev, targetUserId])),
      );
    }

    await call.sendCustomEvent({ type, userId: targetUserId });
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
    handleHangup: requestHangup,
    messages,
    chatText,
    setChatText,
    sendMessage,
    unreadCount,
    resetUnread: () => setUnreadCount(0),
    raisedHands,
    toggleHand,
    emojis,
    sendEmoji,
    screenShareGrants,
    toggleScreenShareGrant,
    isRecording,
    adminToggleParticipant,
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
