import React, {
    createContext,
    useContext,
    useEffect,
    useRef
} from "react";
import { PanResponder, View } from "react-native";
import { useAuth } from "./AuthContext";

// AUTO-LOGOUT TIME (e.g., 15 Minutes)
const INACTIVITY_LIMIT_MS = 15 * 60 * 1000;
// const INACTIVITY_LIMIT_MS = 10 * 1000; // For testing (10 seconds)

type InactivityContextType = {
  setMediaPlaying: (playing: boolean) => void;
};

const InactivityContext = createContext<InactivityContextType>({
  setMediaPlaying: () => {},
});

export const InactivityProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const { user, signOut } = useAuth();
  const lastInteraction = useRef(Date.now());
  const isMediaPlaying = useRef(false); // Using Ref for instant access without re-renders

  // 1. Helper to expose to Video/Audio screens
  const setMediaPlaying = (playing: boolean) => {
    isMediaPlaying.current = playing;
    if (playing) {
      console.log("Activity Monitor: Media Playing - Auto-Logout Paused");
    } else {
      console.log("Activity Monitor: Media Stopped - Timer Resumed");
      lastInteraction.current = Date.now(); // Reset timer when media stops
    }
  };

  // 2. The Timer Logic
  useEffect(() => {
    if (!user) return; // Don't check if not logged in

    const interval = setInterval(() => {
      const now = Date.now();
      const timeSinceLastTouch = now - lastInteraction.current;

      // CHECK: Is time up AND is media NOT playing?
      if (timeSinceLastTouch > INACTIVITY_LIMIT_MS && !isMediaPlaying.current) {
        console.log("Auto-Logout triggered due to inactivity");
        signOut();
      }
    }, 5000); // Check every 5 seconds

    return () => clearInterval(interval);
  }, [user, signOut]);

  // 3. The Touch Listener (PanResponder)
  const panResponder = useRef(
    PanResponder.create({
      // Ask to capture every touch
      onStartShouldSetPanResponderCapture: () => {
        // Reset the timer on every touch
        lastInteraction.current = Date.now();
        return false; // Return false so the touch passes down to buttons/lists
      },
    }),
  ).current;

  return (
    <InactivityContext.Provider value={{ setMediaPlaying }}>
      {/* We wrap children in a View with the PanResponder attached */}
      <View style={{ flex: 1 }} {...panResponder.panHandlers}>
        {children}
      </View>
    </InactivityContext.Provider>
  );
};

export const useInactivity = () => useContext(InactivityContext);
