"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { realtimeStatus } from "@/lib/realtime/client";

/**
 * Fallback for when the live connection is down: re-fetches the page's server data every few seconds
 * while the tab is visible. While the socket is connected, changes arrive by themselves.
 */
export function AutoRefresh({ seconds = 20 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible" && !realtimeStatus.connected()) router.refresh();
    }, seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return null;
}
