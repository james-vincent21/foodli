"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Button, type ButtonVariant } from "@/components/ui/button";

type Result = { ok: boolean; error?: string; message?: string };

/**
 * A button that runs a server action. Optional confirm text, and an optional prompt whose answer
 * is passed to the action (e.g. a rejection reason).
 */
export function ActionButton({
  action,
  children,
  variant = "outline",
  size = "sm",
  confirm,
  prompt,
  className,
}: {
  action: (input?: string) => Promise<Result>;
  children: ReactNode;
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
  confirm?: string;
  prompt?: string;
  className?: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button
        type="button"
        variant={variant}
        size={size}
        disabled={pending}
        className={className}
        onClick={() => {
          let input: string | undefined;
          if (prompt) {
            const answer = window.prompt(prompt);
            if (answer === null) return;
            input = answer;
          } else if (confirm && !window.confirm(confirm)) return;
          setError(null);
          start(async () => {
            const r = await action(input);
            if (!r.ok) setError(r.error ?? "Something went wrong.");
          });
        }}
      >
        {pending ? "…" : children}
      </Button>
      {error && <span role="alert" className="max-w-56 text-xs text-danger">{error}</span>}
    </span>
  );
}
