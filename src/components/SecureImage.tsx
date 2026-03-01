import { Image } from "expo-image";
import React, { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useSecureUrl } from "../hooks/useSecureUrl";

export default function SecureImage({ path, style, ...props }: any) {
  const { url } = useSecureUrl(path);
  const [isLoaded, setIsLoaded] = useState(false);

  return (
    <View style={style}>
      {/* 1. The Loader stays behind the image */}
      {!isLoaded && (
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          <ActivityIndicator size="small" color="#999" />
        </View>
      )}

      {/* 2. The Image sits on top */}
      <Image
        {...props}
        source={url}
        style={StyleSheet.absoluteFill} // Fills the container style
        contentFit="cover"
        transition={300} // Smooth fade-in
        cachePolicy="disk"
        onLoad={() => setIsLoaded(true)} // Hides the loader when done
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f0f0f0",
  },
});
