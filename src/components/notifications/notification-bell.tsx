"use client";

import { Bell, BellRing, Bike, ChefHat, CheckCheck, ReceiptText, Star, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/lib/auth/client";
import { cn } from "@/lib/cn";
import { onRealtime } from "@/lib/realtime/client";
import type { InboxItem } from "@/lib/realtime/events";

type Inbox = { unread: number; items: InboxItem[] };

const API = "/api/v1/notifications";
const ICONS: Record<string, typeof Bell> = { order: ReceiptText, delivery: Bike, kitchen: ChefHat, review: Star, payout: Wallet };

/** The bell in the header: a red dot and count for unread notices, and the latest ones in a menu. */
export function NotificationBell() {
  const { data: session } = useSession();
  if (!session) return null;
  return <BellMenu key={session.user.id} />;
}

function BellMenu() {
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [open, setOpen] = useState(false);
  const [ringing, setRinging] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetchInbox().then((d) => {
        if (alive && d) setInbox(d);
      });
    void load();
    const offNew = onRealtime("notification:new", (item) => {
      setInbox((d) => ({ unread: (d?.unread ?? 0) + 1, items: [item, ...(d?.items ?? []).filter((i) => i.id !== item.id)].slice(0, 20) }));
      setRinging(true);
      setTimeout(() => setRinging(false), 1200);
    });
    const offChange = onRealtime("data:changed", ({ topics }) => {
      if (topics.includes("notifications")) void load();
    });
    const offConnect = onRealtime("connect", () => void load());
    return () => {
      alive = false;
      offNew();
      offChange();
      offConnect();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const markRead = async (ids?: string[]) => {
    const now = new Date().toISOString();
    setInbox((d) => {
      if (!d) return d;
      const items = d.items.map((i) => (!i.readAt && (!ids || ids.includes(i.id)) ? { ...i, readAt: now } : i));
      const cleared = d.items.filter((i) => !i.readAt && (!ids || ids.includes(i.id))).length;
      return { items, unread: ids ? Math.max(0, d.unread - cleared) : 0 };
    });
    await fetch(`${API}/read`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(ids ? { ids } : {}),
    }).catch(() => null);
  };

  const openItem = (item: InboxItem) => {
    if (!item.readAt) void markRead([item.id]);
    setOpen(false);
    if (item.url) router.push(item.url);
  };

  const unread = inbox?.unread ?? 0;
  const Icon = ringing ? BellRing : Bell;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        className="relative grid size-11 place-items-center rounded-full text-ink transition hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-brand"
      >
        <Icon className={cn("size-6", ringing && "animate-[bell-ring_0.6s_ease-in-out_2] text-brand")} />
        {unread > 0 && (
          // The red dot with the unread count; it pulses when a new notice arrives.
          <span className="absolute -right-1.5 -top-1.5 isolate min-w-5 rounded-full bg-brand px-1 text-center text-[11px] font-bold leading-5 text-white ring-2 ring-white">
            {ringing && <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-brand/70" aria-hidden />}
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-2xl bg-white shadow-xl shadow-ink/10 ring-1 ring-line sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-semibold">
              Notifications{unread > 0 && <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-bold text-brand">{unread} new</span>}
            </p>
            {unread > 0 && (
              <button type="button" onClick={() => void markRead()} className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
                <CheckCheck className="size-4" /> Mark all read
              </button>
            )}
          </div>
          <ul className="max-h-[min(28rem,70vh)] overflow-y-auto">
            {!inbox && <li className="px-4 py-8 text-center text-sm text-muted">Loading…</li>}
            {inbox && inbox.items.length === 0 && (
              <li className="px-4 py-10 text-center text-sm text-muted">
                <Bell className="mx-auto mb-2 size-6 text-line" />
                Nothing yet. Updates about your orders will show up here.
              </li>
            )}
            {inbox?.items.map((item) => {
              const ItemIcon = ICONS[item.kind] ?? Bell;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => openItem(item)}
                    className={cn("flex w-full gap-3 px-4 py-3 text-left transition hover:bg-cream-soft", !item.readAt && "bg-brand-soft/70")}
                  >
                    <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full", item.readAt ? "bg-cream text-muted" : "bg-brand text-white")}>
                      <ItemIcon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block text-sm leading-snug", item.readAt ? "text-ink/80" : "font-semibold text-ink")}>{item.title}</span>
                      {item.body && <span className="mt-0.5 block truncate text-xs text-muted">{item.body}</span>}
                      <span className="mt-1 block text-[11px] text-muted">{timeAgo(item.createdAt)}</span>
                    </span>
                    {!item.readAt && <span className="mt-2 size-2 shrink-0 rounded-full bg-brand" aria-label="Unread" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

async function fetchInbox(): Promise<Inbox | null> {
  const res = await fetch(`${API}?take=20`, { credentials: "include", cache: "no-store" }).catch(() => null);
  return res?.ok ? ((await res.json()) as Inbox) : null;
}

function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "Just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
