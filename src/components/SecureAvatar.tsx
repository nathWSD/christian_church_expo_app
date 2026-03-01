import { Image } from "expo-image"; // Use this
import { Avatar, useTheme } from "react-native-paper";
import { useSecureUrl } from "../hooks/useSecureUrl";

export default function SecureAvatar({ path, size = 40, style }: any) {
  const theme = useTheme();
  const { url } = useSecureUrl(path);

  if (url) {
    return (
      <Avatar.Image
        size={size}
        style={style}
        // We pass a custom render function to use the fast Image
        source={(props) => (
          <Image
            source={url}
            style={{ width: size, height: size, borderRadius: size / 2 }}
            cachePolicy="disk"
          />
        )}
      />
    );
  }

  return (
    <Avatar.Icon
      size={size}
      icon="account"
      style={[{ backgroundColor: theme.colors.primaryContainer }, style]}
    />
  );
}
