import { cn } from "@/lib/cn";

type Props = {
  eyebrow?: string;
  title: string;
  tone?: "light" | "dark" | "brand";
  className?: string;
};

export function SectionHeading({ eyebrow, title, tone = "light", className }: Props) {
  return (
    <div className={className}>
      {eyebrow && (
        <p
          className={cn(
            "text-sm font-semibold uppercase tracking-wider",
            { light: "text-brand", dark: "text-peach", brand: "text-cream" }[tone],
          )}
        >
          {eyebrow}
        </p>
      )}
      <h2 className="mt-2 max-w-2xl font-display text-3xl font-semibold tracking-tight md:text-4xl">
        {title}
      </h2>
    </div>
  );
}
