import { ResizeMode, Video, VideoProps } from "expo-av";
import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useSecureUrl } from "../hooks/useSecureUrl";

interface Props extends VideoProps {
  path: string | null;
}

export default function SecureVideo({ path, style, ...props }: Props) {
  const { url, loading } = useSecureUrl(path);

  if (loading) {
    return (
      <View style={[style, styles.center]}>
        <ActivityIndicator size="large" color="#fff" />
      </View>
    );
  }

  if (!url) return null;

  return (
    <Video
      style={style}
      source={{ uri: url }}
      useNativeControls
      resizeMode={ResizeMode.CONTAIN}
      isLooping={false}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  center: {
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#000", // Videos usually look better with black background while loading
  },
});
