// src/hooks/useSmartRouter.ts
import { useRouter } from "expo-router";

export function useSmartRouter() {
  const router = useRouter();

  const smartBack = (fallbackPath: any = "/") => {
    // If the browser/app has history, go back normally
    if (router.canGoBack()) {
      router.back();
    } else {
      // If history is wiped (e.g. user refreshed the page), go to the fallback
      router.replace(fallbackPath);
    }
  };

  // Return the standard router, plus our new smart function
  return {
    ...router,
    smartBack,
  };
}