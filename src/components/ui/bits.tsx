import { Star, UtensilsCrossed, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/money";
import { STATUS_LABEL, STATUS_TONE } from "@/lib/order-status";

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", STATUS_TONE[status] ?? "bg-zinc-100", className)}>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "brand" | "green" | "amber" | "zinc" | "danger" | "peach" }) {
  const tones = {
    neutral: "bg-cream text-brand-deep",
    brand: "bg-brand text-white",
    green: "bg-lime text-lime-deep",
    danger: "bg-danger-soft text-danger",
    peach: "bg-peach text-ink",
    amber: "bg-amber-100 text-amber-800",
    zinc: "bg-zinc-100 text-zinc-700",
  };
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", tones[tone])}>{children}</span>;
}

export function Money({ value, currency }: { value: number; currency?: string }) {
  return <span className="tabular-nums">{formatMoney(value, currency)}</span>;
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "brand" }) {
  return (
    <div className={cn("card p-5", tone === "brand" && "border-transparent bg-flame text-white")}>
      <p className={cn("text-xs font-semibold uppercase tracking-wider", tone === "brand" ? "text-white/80" : "text-muted")}>{label}</p>
      <p className="mt-2 font-display text-2xl font-semibold tabular-nums">{value}</p>
      {hint && <p className={cn("mt-1 text-xs", tone === "brand" ? "text-white/80" : "text-muted")}>{hint}</p>}
    </div>
  );
}

export function EmptyState({ title, children, icon: Icon = UtensilsCrossed }: { title: string; children?: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-cream text-brand" aria-hidden>
        <Icon className="size-7" strokeWidth={1.75} />
      </span>
      <p className="mt-4 font-display text-lg font-semibold">{title}</p>
      {children && <div className="mt-2 max-w-md text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} aria-hidden className={cn("size-[1em]", i <= Math.round(value) ? "fill-amber-400 text-amber-400" : "fill-zinc-200 text-zinc-200")} />
      ))}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-2xl bg-cream-soft", className)} aria-hidden />;
}
