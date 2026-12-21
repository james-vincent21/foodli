"use client";

import { Camera, ImagePlus, LoaderCircle, Trash2 } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { cn } from "@/lib/cn";
import type { ActionResult } from "@/server/actions/result";

/**
 * A photo thumbnail that is also its upload button: choose a photo and it is saved straight away.
 * Shows the new photo while it uploads, and a remove button when there is one. `action` gets
 * "photo" (the file) or "remove".
 */
export function PhotoPicker({
  action,
  image,
  name,
  size = "md",
  shape = "rounded",
}: {
  action: (form: FormData) => Promise<ActionResult>;
  image: string | null;
  name: string;
  size?: "md" | "lg";
  shape?: "rounded" | "circle";
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const shown = preview ?? image;

  function send(form: FormData) {
    setError(null);
    start(async () => {
      const res = await action(form);
      if (!res.ok) {
        setError(res.error);
        setPreview(null);
      }
    });
  }

  return (
    <div className={cn("shrink-0", size === "lg" ? "w-full" : "w-16")}>
      <div className={cn("group relative overflow-hidden bg-cream", shape === "circle" ? "rounded-full" : "rounded-xl", size === "lg" ? "aspect-[4/3] w-full" : "size-16")}>
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element -- Cloudinary URL with its own transforms
          <img src={shown} alt={name} className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center text-brand/70">
            <ImagePlus aria-hidden className={size === "lg" ? "size-9" : "size-6"} strokeWidth={1.5} />
          </span>
        )}
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={pending}
          aria-label={shown ? `Change photo of ${name}` : `Add a photo of ${name}`}
          className={cn(
            "absolute inset-0 grid place-items-center bg-ink/55 text-white transition",
            pending ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100",
          )}
        >
          {pending ? <LoaderCircle aria-hidden className="size-6 animate-spin" /> : (
            <span className="flex flex-col items-center gap-1 text-xs font-semibold">
              <Camera aria-hidden className="size-5" />
              {size === "lg" && (shown ? "Change photo" : "Add photo")}
            </span>
          )}
        </button>
        {size === "lg" && image && !pending && (
          <button
            type="button"
            onClick={() => {
              const f = new FormData();
              f.set("remove", "true");
              send(f);
            }}
            aria-label={`Remove photo of ${name}`}
            className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-white/90 text-danger opacity-0 shadow transition group-hover:opacity-100 focus-visible:opacity-100"
          >
            <Trash2 aria-hidden className="size-4" />
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setPreview(URL.createObjectURL(f));
          const form = new FormData();
          form.set("photo", f);
          send(form);
        }}
      />
      {error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}
