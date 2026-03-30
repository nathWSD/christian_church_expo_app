import { useEffect, useState } from "react";
import { db } from "../data_base/supabaseClient";

// This object lives outside the hook and persists while the app is open
const globalUrlCache: Record<string, string> = {};

export function useSecureUrl(path: string | null) {
  // 1. Initialize state with cached value if it exists (Instant load)
  const [url, setUrl] = useState<string | null>(path ? globalUrlCache[path] || null : null);
  const [loading, setLoading] = useState(!url && !!path);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!path) {
      setUrl(null);
      setLoading(false);
      return;
    }
    const currentPath = path;

    // 2. If already cached, don't fetch again
    if (globalUrlCache[path]) {
      setUrl(globalUrlCache[path]);
      setLoading(false);
      return;
    }

    // 3. Handle external links
    if (path.startsWith("http") && !path.includes("r2.cloudflarestorage")) {
      globalUrlCache[path] = path;
      setUrl(path);
      setLoading(false);
      return;
    }

    let isMounted = true;
    const fetchUrl = async () => {
      setLoading(true);
      try {
        // 4. CALL LOGIC: 
        // If it's a profile pic or project icon, use a Public URL instead of a Signed one
        // because Public URLs are 10x faster and cacheable by CDNs.
        const signedUrl = await db.getSecureImageUrl(currentPath);
        
         if (signedUrl && isMounted) {
          globalUrlCache[currentPath] = signedUrl;
          setUrl(signedUrl);
        }
      } catch (e) {
        //console.error("Error signing URL:", e);
        if (isMounted) setError(true);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchUrl();

    return () => {
      isMounted = false;
    };
  }, [path]);

  return { url, loading, error };
}