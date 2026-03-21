import { Stack, useNavigation } from "expo-router";
import React, { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import ActiveCallImplementation from "../../src/components/ActiveCallImplementation";

export default function ActiveCallScreen() {
  const navigation = useNavigation();

  useEffect(() => {
    // Forcefully disable the header at the Native Navigation level
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  return (
    <>
      {/* Fallback for Expo Router level */}
      <Stack.Screen options={{ headerShown: false }} />
      <GestureHandlerRootView style={{ flex: 1 }}>
        <ActiveCallImplementation />
      </GestureHandlerRootView>
    </>
  );
}
