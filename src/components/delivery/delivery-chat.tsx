"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { MessageCircle, Send } from "lucide-react";
import type { ParceloMessage } from "@/server/delivery/parcelo";

export function DeliveryChat({ deliveryId, side }: { deliveryId: string; side: "customer" | "sender" }) {
  const [messages, setMessages] = useState<ParceloMessage[]>([]);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    const response = await fetch(`/api/v1/deliveries/${encodeURIComponent(deliveryId)}/messages`, { cache: "no-store" });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Could not load messages.");
    setMessages(Array.isArray(result) ? result : result.data ?? []);
    setError("");
  }, [deliveryId]);

  useEffect(() => {
    let active = true;
    const load = async () => { try { if (active) await refresh(); } catch (err) { if (active) setError((err as Error).message); } };
    void load();
    const timer = setInterval(() => { void load(); }, 5000);
    return () => { active = false; clearInterval(timer); };
  }, [refresh]);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [messages.length]);

  async function send(event: FormEvent) {
    event.preventDefault();
    const text = body.trim();
    if (!text || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/deliveries/${encodeURIComponent(deliveryId)}/messages`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Message could not be sent.");
      setBody("");
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-4 min-w-0 rounded-2xl border border-line bg-white p-3 sm:p-4" aria-label="Delivery chat">
      <h3 className="flex items-start gap-2 text-sm font-semibold sm:items-center sm:text-base"><MessageCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-brand sm:mt-0" /> <span>Chat with {side === "customer" ? "the kitchen and rider" : "the customer and rider"}</span></h3>
      <div className="mt-3 max-h-56 space-y-2 overflow-y-auto overscroll-contain rounded-xl bg-cream-soft p-2.5 sm:max-h-64 sm:p-3" aria-live="polite">
        {messages.length === 0 && <p className="py-3 text-center text-sm text-muted">No messages yet. Send a message to get started.</p>}
        {messages.map((message) => {
          const mine = message.from === side;
          return (
              <div key={message.id} className={`flex min-w-0 ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[90%] break-words rounded-2xl px-3 py-2 text-sm sm:max-w-[85%] ${mine ? "bg-brand text-white" : "bg-white text-ink"}`}>
                <p className={`mb-0.5 text-[11px] font-semibold ${mine ? "text-white/75" : "text-muted"}`}>{mine ? "You" : message.name}</p>
                <p className="whitespace-pre-wrap break-words">{message.body}</p>
                <time className={`mt-1 block text-right text-[10px] ${mine ? "text-white/70" : "text-muted"}`} dateTime={message.at}>
                  {new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(message.at))}
                </time>
              </div>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-brand-dark">{error}</p>}
      <form onSubmit={send} className="mt-3 flex min-w-0 gap-2">
        <label htmlFor={`chat-${deliveryId}`} className="sr-only">Message</label>
        <input id={`chat-${deliveryId}`} value={body} onChange={(event) => setBody(event.target.value)} maxLength={1000} placeholder="Write a message…" className="h-11 min-w-0 flex-1 rounded-xl border border-line px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15" />
        <button type="submit" aria-label="Send message" disabled={busy || !body.trim()} className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand px-3 text-sm font-semibold text-white disabled:opacity-50 sm:px-4">
          <Send aria-hidden className="size-4" /> <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </section>
  );
}
