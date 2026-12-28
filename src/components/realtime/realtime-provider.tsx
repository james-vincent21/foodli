"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSession } from "@/lib/auth/client";
import { connectRealtime, disconnectRealtime, onRealtime } from "@/lib/realtime/client";

/**
 * Keeps a live connection open while someone is signed in. When data they can see changes,
 * the page's server data is fetched again in place: no reload, scroll and inputs stay as they are.
 */
export function RealtimeProvider() {
  const { data: session } = useSession();
  const userId = session?.user.id;
  const router = useRouter();

  useEffect(() => {
    if (!userId) {
      disconnectRealtime();
      return;
    }
    connectRealtime(userId);
  }, [userId]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stale = false;
    let first = true;
    const refresh = () => {
      if (document.visibilityState !== "visible") {
        stale = true; // catch up when the tab is looked at again
        return;
      }
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 250); // several changes at once make one refresh
    };
    const offChange = onRealtime("data:changed", ({ topics }) => {
      if (topics.every((t) => t === "notifications" || t === "location")) return; // only the bell and the app care
      refresh();
    });
    // After a dropped connection, changes may have been missed.
    const offConnect = onRealtime("connect", () => {
      if (first) first = false;
      else refresh();
    });
    const onVisible = () => {
      if (document.visibilityState === "visible" && stale) {
        stale = false;
        refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      offChange();
      offConnect();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router]);

  return null;
}
