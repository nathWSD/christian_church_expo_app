import "dotenv/config";

export default {
  expo: {
    // create web deployment dist folder npx expo export --platform web
    name: "Christian Church", // for deploment testing independent apk no server --> eas build --platform android --profile preview // and web preview // npx expo export --platform web
    slug: "church_app_expo", // Make sure this matches your app.json slug --church_app_expo development --> eas build --platform android --profile development
    version: "6.0.0", // change versions every build to make sure users get the update message and update the app
    orientation: "portrait",

    // 1. GLOBAL ICON
    icon: "./assets/images/icon-web.png",
    scheme: "christianchurch",
    userInterfaceStyle: "automatic",
    newArchEnabled: true,

    notification: {
      icon: "./assets/images/notification-icon.png", // The silhouette version
      color: "#FF4500", // This will be the color of the continents in the "expanded" notification view
      vapidPublicKey: process.env.EXPO_PUBLIC_VAPID_KEY,
    },

    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.nath_wsd.christianchurch",
      infoPlist: {
        NSMicrophoneUsageDescription:
          "This application needs access to the microphone to record voice messages for chat.",
        NSCameraUsageDescription:
          "This application needs access to the camera to record video courses.",
        NSPhotoLibraryUsageDescription:
          "This application needs access to photos to select course materials and attachments.",
      },
    },

    android: {
      package: "com.nath_wsd.christianchurch",
      googleServicesFile: "./google-services.json",

      // 2. ANDROID SPECIFIC ICON
      adaptiveIcon: {
        foregroundImage: "./assets/images/icon-android.png",
        backgroundColor: "#FFFFFF",
      },

      edgeToEdgeEnabled: false,
      predictiveBackGestureEnabled: false,
      softwareKeyboardLayoutMode: "resize",
      permissions: [
        "android.permission.RECORD_AUDIO",
        "android.permission.CAMERA",
        "android.permission.READ_EXTERNAL_STORAGE",
        "android.permission.WRITE_EXTERNAL_STORAGE",
        "android.permission.MODIFY_AUDIO_SETTINGS",
        "android.permission.POST_NOTIFICATIONS",
      ],
    },

    web: {
      bundler: "metro",
      output: "export", //"export"
      favicon: "./assets/images/icon-web.png",
      serviceWorker: {
        src: "service-worker.js",
      },
      fonts: [
        "./assets/fonts/MaterialCommunityIcons.ttf",
        "./assets/fonts/MaterialIcons.ttf",
        "./assets/fonts/Ionicons.ttf",
      ],
    },

    plugins: [
      "expo-router",
      [
        "expo-notifications",
        {
          icon: "./assets/images/notification-icon.png",
          color: "#FF4500",
          //sounds: ["./assets/sounds/notification.wav"], if you want to add a custom sound, the file path must be corrected here a sound for notifcations
        },
      ],
      ["expo-document-picker", { icloudContainerEnvironment: "Production" }],
      [
        "expo-image-picker",
        {
          photosPermission:
            "The application accesses your photos to let you share them in chat or courses.",
        },
      ],
      [
        "expo-av",
        { microphonePermission: "Allow chat to access your microphone." },
      ],
      [
        "@stream-io/video-react-native-sdk",
        {
          cameraPermission:
            "Allow application to access your camera for video calls.",
          microphonePermission:
            "Allow application to access your microphone for audio calls.",
        },
      ],
      [
        "expo-splash-screen",
        {
          image: "./assets/images/splash-icon.png",
          imageWidth: 200,
          resizeMode: "contain",
          backgroundColor: "#ffffff",
        },
      ],
    ],

    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },

    extra: {
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY:
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY,
      STORAGE_BUCKET: process.env.STORAGE_BUCKET,
      STORAGE_BUCKET_COURSES: process.env.STORAGE_BUCKET_COURSES,
      STORAGE_BUCKET_BIBLES: process.env.STORAGE_BUCKET_BIBLES,
      STORAGE_BUCKET_CHATS: process.env.STORAGE_BUCKET_CHATS,
      STORAGE_BUCKET_MEETINGS: process.env.STORAGE_BUCKET_MEETINGS,
      YOUTUBE_API_KEY: process.env.YOUTUBE_API_KEY,
      YOUTUBE_CHANNEL_ID_1: process.env.YOUTUBE_CHANNEL_ID_1,
      YOUTUBE_CHANNEL_ID_2: process.env.YOUTUBE_CHANNEL_ID_2,
      CUSTOM_DOMAIN_NAME_URL: process.env.CUSTOM_DOMAIN_NAME_URL,
      eas: {
        projectId: "5d5f4f3b-6ec4-4e1e-90b4-635aac996635",
      },
    },
  },
};
