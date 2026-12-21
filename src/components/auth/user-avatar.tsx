import { cn } from "@/lib/cn";

export function UserAvatar({
  name,
  image,
  className,
}: {
  name?: string | null;
  image?: string | null;
  className?: string;
}) {
  const initial = (name?.trim()[0] ?? "?").toUpperCase();
  return image ? (
    // Provider avatars come from many hosts, so a plain img avoids an image-domain allowlist.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={image} alt="" referrerPolicy="no-referrer" className={cn("size-9 rounded-full object-cover", className)} />
  ) : (
    <span
      className={cn("grid size-9 place-items-center rounded-full bg-brand font-semibold text-white", /\btext-(xs|sm|base|lg|\d?xl)\b/.test(className ?? "") ? null : "text-sm", className)}
      aria-hidden
    >
      {initial}
    </span>
  );
}
