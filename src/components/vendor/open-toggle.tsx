"use client";

import { useOptimistic, useTransition } from "react";
import { cn } from "@/lib/cn";
import { toggleOpenAction } from "@/server/actions/vendor";

export function OpenToggle({ isOpen }: { isOpen: boolean }) {
  const [optimistic, setOptimistic] = useOptimistic(isOpen);
  const [, start] = useTransition();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={optimistic}
      onClick={() =>
        start(async () => {
          setOptimistic(!optimistic);
          await toggleOpenAction(!optimistic);
        })
      }
      className={cn("flex items-center gap-3 rounded-full border px-4 py-2 text-sm font-semibold transition", optimistic ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-line bg-white text-muted")}
    >
      <span className={cn("relative h-6 w-11 rounded-full transition", optimistic ? "bg-emerald-500" : "bg-zinc-300")}>
        <span className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow transition-all", optimistic ? "left-5.5" : "left-0.5")} />
      </span>
      {optimistic ? "Taking orders" : "Closed for orders"}
    </button>
  );
}
